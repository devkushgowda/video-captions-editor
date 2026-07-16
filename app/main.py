"""Subtitle Studio — local subtitle editor.

Run with:  uvicorn app.main:app  (see run.sh)
"""

from __future__ import annotations

import json
import mimetypes
import re
import shutil
import unicodedata
import urllib.parse
import urllib.request
from pathlib import Path

from fastapi import FastAPI, File, Form, HTTPException, Request, UploadFile
from fastapi.exceptions import RequestValidationError
from fastapi.responses import FileResponse, JSONResponse, PlainTextResponse, Response
from fastapi.staticfiles import StaticFiles
from pydantic import BaseModel, Field

from . import jobs, subtitles

STATIC_DIR = Path(__file__).resolve().parent / "static"

# mimetypes on macOS maps .m4a to audio/mp4a-latm (from Apache's mime.types),
# which Firefox refuses to play; register correct media types explicitly.
MEDIA_TYPES = {
    ".mp3": "audio/mpeg",
    ".m4a": "audio/mp4",
    ".aac": "audio/aac",
    ".wav": "audio/wav",
    ".flac": "audio/flac",
    ".ogg": "audio/ogg",
    ".oga": "audio/ogg",
    ".opus": "audio/ogg",
    ".mp4": "video/mp4",
    ".mov": "video/quicktime",
    ".mkv": "video/x-matroska",
    ".webm": "video/webm",
}

app = FastAPI(title="Subtitle Studio")


@app.middleware("http")
async def _always_revalidate(request: Request, call_next):
    """The UI iterates fast; a stale cached app.js/style.css produces bizarre
    half-updated behavior. no-cache = browsers revalidate on every load
    (cheap 304s locally) instead of trusting heuristic freshness."""
    response = await call_next(request)
    path = request.url.path
    if path == "/" or path.startswith("/static"):
        response.headers["Cache-Control"] = "no-cache"
    return response


@app.on_event("startup")
def _startup() -> None:
    jobs.init()


@app.exception_handler(RequestValidationError)
async def _validation_error(request: Request, exc: RequestValidationError) -> JSONResponse:
    # The default handler echoes the offending input back; a non-finite float
    # (Infinity/NaN) in the body then crashes response serialization (500).
    detail = [
        {"loc": list(err.get("loc", [])), "msg": str(err.get("msg", "")), "type": str(err.get("type", ""))}
        for err in exc.errors()
    ]
    return JSONResponse(status_code=422, content={"detail": detail})


class SegmentIn(BaseModel):
    # allow_inf_nan=False: Infinity passes ge=0 and would permanently break
    # export (OverflowError) and persist as non-standard JSON.
    start: float = Field(ge=0, allow_inf_nan=False)
    end: float = Field(ge=0, allow_inf_nan=False)
    text: str
    reviewed: bool = False


class SegmentsIn(BaseModel):
    segments: list[SegmentIn]


class TranslitIn(BaseModel):
    text: str
    lang: str = "kn"


class TrackCreate(BaseModel):
    name: str = ""
    copy_from: int | None = None


class NameIn(BaseModel):
    name: str


class SettingsIn(BaseModel):
    autosave: bool | None = None
    follow: bool | None = None
    skipGaps: bool | None = None
    typingLang: str | None = None
    rate: str | None = None


# =====================================================================
# Phonetic typing (Latin → Indic script) via Google Input Tools — the same
# engine sites like indiatyping.com use. Word-level, cached in memory.
# =====================================================================

TRANSLIT_LANGS = {"kn", "hi", "ta", "te", "ml"}
TRANSLIT_WORD_RE = re.compile(r"^[A-Za-z']{1,64}$")
_translit_cache: dict[tuple[str, str], list[str]] = {}


def _input_tools(text: str, lang: str, num: int = 5) -> list[str]:
    url = "https://inputtools.google.com/request?" + urllib.parse.urlencode({
        "text": text,
        "itc": f"{lang}-t-i0-und",
        "num": num,
        "cp": 0, "cs": 1, "ie": "utf-8", "oe": "utf-8",
    })
    try:
        with urllib.request.urlopen(url, timeout=4) as resp:
            data = json.loads(resp.read().decode("utf-8"))
    except OSError as exc:
        raise HTTPException(status_code=502,
                            detail="Transliteration needs internet (Google Input Tools unreachable)") from exc
    if isinstance(data, list) and data and data[0] == "SUCCESS":
        try:
            return list(data[1][0][1])
        except (IndexError, TypeError):
            return []
    return []


@app.post("/api/transliterate")
def transliterate(body: TranslitIn) -> dict:
    if body.lang not in TRANSLIT_LANGS:
        raise HTTPException(status_code=400, detail=f"Unsupported language {body.lang!r}")
    word = body.text.strip()
    if not TRANSLIT_WORD_RE.match(word):
        return {"candidates": []}
    key = (body.lang, word.lower())
    if key not in _translit_cache:
        _translit_cache[key] = _input_tools(word, body.lang)
    return {"candidates": _translit_cache[key]}


# ---- spelling variants for words already in Indic script ----------------
# Google Input Tools only maps Latin → script, so we romanize locally first
# (Unicode names of Brahmic letters encode their phonetics: ನ = "KANNADA
# LETTER NA") and then ask the forward engine for variant spellings.

_INDEPENDENT_VOWELS = {
    "a", "aa", "i", "ii", "u", "uu", "e", "ee", "ai", "o", "oo", "au",
    "vocalicr", "vocalicrr", "vocalicl", "vocalicll", "candrae", "candrao",
    "shorte", "shorto",
}
_variants_cache: dict[tuple[str, str], list[str]] = {}


def romanize_indic(word: str) -> str:
    out: list[str] = []
    chars = list(word)
    for idx, ch in enumerate(chars):
        try:
            name = unicodedata.name(ch)
        except ValueError:
            continue
        parts = name.split()
        if "LETTER" in parts:
            phon = "".join(parts[parts.index("LETTER") + 1:]).lower()
            if phon in _INDEPENDENT_VOWELS:
                out.append("ru" if phon.startswith("vocalic") else phon)
                continue
            base = phon[:-1] if phon.endswith("a") else phon
            next_name = ""
            if idx + 1 < len(chars):
                try:
                    next_name = unicodedata.name(chars[idx + 1])
                except ValueError:
                    pass
            if "VOWEL SIGN" in next_name or next_name.endswith("VIRAMA"):
                out.append(base)  # the matra or virama supplies the vowel
            else:
                out.append(base + "a")
        elif "VOWEL SIGN" in name:
            matra = name.split("VOWEL SIGN", 1)[1].replace(" ", "").lower()
            out.append("ru" if matra.startswith("vocalic") else matra)
        elif name.endswith("VIRAMA"):
            continue
        elif name.endswith("ANUSVARA"):
            out.append("m")
        elif name.endswith("VISARGA"):
            out.append("h")
        elif name.endswith("CANDRABINDU"):
            out.append("n")
    return "".join(out)


@app.post("/api/variants")
def variants(body: TranslitIn) -> dict:
    if body.lang not in TRANSLIT_LANGS:
        raise HTTPException(status_code=400, detail=f"Unsupported language {body.lang!r}")
    word = body.text.strip()
    if not word or len(word) > 64 or any(ch.isspace() for ch in word):
        return {"candidates": []}
    key = (body.lang, word)
    if key not in _variants_cache:
        latin = romanize_indic(word)
        cands = _input_tools(latin, body.lang) if latin else []
        # The word the user clicked must be in the list (and first).
        cands = [word] + [c for c in cands if c != word]
        _variants_cache[key] = cands
    return {"candidates": _variants_cache[key]}


# =====================================================================
# Projects
# =====================================================================

def _get_job_or_404(job_id: str) -> dict:
    if not jobs.JOB_ID_RE.match(job_id):
        raise HTTPException(status_code=404, detail="Project not found")
    job = jobs.get_job(job_id)
    if job is None:
        raise HTTPException(status_code=404, detail="Project not found")
    return job


def _safe_filename(name: str) -> str:
    name = Path(name).name  # strip any directory components
    name = re.sub(r"[^\w.\- ()\[\]]", "_", name).strip() or "upload"
    return name[:200]


def _store_upload(file: UploadFile) -> tuple[str, str]:
    """Save an uploaded media file under a fresh project id; returns (id, filename)."""
    filename = _safe_filename(file.filename or "upload")
    job_id = jobs.new_job_id()
    upload_dir = jobs.UPLOADS_DIR / job_id
    upload_dir.mkdir(parents=True, exist_ok=True)
    dest = upload_dir / filename
    try:
        with dest.open("wb") as out:
            shutil.copyfileobj(file.file, out)
    except OSError as exc:
        raise HTTPException(status_code=500, detail=f"Could not store upload: {exc}") from exc
    finally:
        file.file.close()
    return job_id, filename


MAX_SUBTITLE_BYTES = 20 * 1024 * 1024
MAX_SUBTITLE_FILES = 20


def _parse_subtitle_uploads(uploads: list[UploadFile], *, require: bool) -> list[dict]:
    """Each parseable file becomes {name, segments}. Raises 400 if `require`
    and nothing parses; returns [] when no files were provided and not required."""
    parsed: list[dict] = []
    for sub in uploads[:MAX_SUBTITLE_FILES]:
        if not sub or not (sub.filename or "").strip():
            continue
        raw = sub.file.read(MAX_SUBTITLE_BYTES + 1)
        sub.file.close()
        if len(raw) > MAX_SUBTITLE_BYTES:
            raise HTTPException(status_code=400, detail="Subtitle file too large")
        try:
            text = raw.decode("utf-8-sig")
        except UnicodeDecodeError:
            text = raw.decode("latin-1", errors="replace")
        segments = subtitles.parse_subtitles(text)
        if segments:
            stem = Path(_safe_filename(sub.filename or "subtitles")).stem
            parsed.append({"name": stem[:60] or f"Track {len(parsed) + 1}", "segments": segments})
    if require and not parsed:
        raise HTTPException(
            status_code=400,
            detail="No captions found — are those valid SRT or VTT files?",
        )
    return parsed


@app.get("/")
def index() -> FileResponse:
    return FileResponse(STATIC_DIR / "index.html")


MEDIA_EXTS = set(MEDIA_TYPES)


def _resolve_media_ref(raw: str) -> Path:
    """Validate a user-supplied media path for reference-in-place."""
    p = Path(raw.strip()).expanduser()
    try:
        p = p.resolve()
    except OSError as exc:
        raise HTTPException(status_code=400, detail=f"Invalid path: {exc}") from exc
    if not p.is_file():
        raise HTTPException(status_code=400, detail=f"No file found at {raw!r}")
    if p.suffix.lower() not in MEDIA_EXTS:
        raise HTTPException(status_code=400, detail=f"{p.suffix} is not a supported media type")
    return p


@app.post("/api/jobs")
def create_project(
    file: UploadFile | None = File(default=None),
    media_ref: str = Form(default=""),
    subtitle: list[UploadFile] = File(default=[]),
) -> dict:
    """Create a project. Provide either an uploaded media `file` (copied into
    the project) or a `media_ref` absolute path (referenced in place — for large
    files). Subtitle files are optional; with none, a blank track is created."""
    tracks = _parse_subtitle_uploads(subtitle, require=False)
    if media_ref.strip():
        p = _resolve_media_ref(media_ref)
        job_id = jobs.new_job_id()
        job = jobs.create_project(job_id=job_id, filename=p.name, media_name=p.name,
                                  tracks=tracks, media_ref=str(p))
    elif file is not None and (file.filename or "").strip():
        job_id, filename = _store_upload(file)
        job = jobs.create_project(job_id=job_id, filename=filename, media_name=filename, tracks=tracks)
    else:
        raise HTTPException(status_code=400, detail="Provide a media file or a file path")
    return {k: v for k, v in job.items() if k != "tracks"} | {"tracks": job["tracks"]}


@app.post("/api/jobs/{job_id}/tracks/import")
def import_tracks(job_id: str, subtitle: list[UploadFile] = File(...)) -> dict:
    _get_job_or_404(job_id)
    parsed = _parse_subtitle_uploads(subtitle, require=True)
    created = []
    try:
        for t in parsed:
            created.append(jobs.add_track(job_id, t["name"], segments=t["segments"]))
    except KeyError:
        raise HTTPException(status_code=404, detail="Project not found") from None
    return {"tracks": created}


@app.get("/api/jobs")
def get_jobs() -> list[dict]:
    return jobs.list_jobs()


@app.get("/api/jobs/{job_id}")
def get_job(job_id: str) -> dict:
    return _get_job_or_404(job_id)


@app.patch("/api/jobs/{job_id}")
def rename_job(job_id: str, body: NameIn) -> dict:
    _get_job_or_404(job_id)
    name = re.sub(r"[\r\n\t]+", " ", body.name).strip()[:120]
    if not name:
        raise HTTPException(status_code=400, detail="Name can't be empty")
    try:
        return jobs.rename_job(job_id, name)
    except KeyError:
        raise HTTPException(status_code=404, detail="Project not found") from None


@app.delete("/api/jobs/{job_id}")
def delete_job(job_id: str) -> dict:
    _get_job_or_404(job_id)
    jobs.delete_job(job_id)
    return {"ok": True}


@app.put("/api/jobs/{job_id}/settings")
def put_settings(job_id: str, body: SettingsIn) -> dict:
    _get_job_or_404(job_id)
    incoming = body.model_dump(exclude_none=True)
    clean: dict = {}
    for k in ("autosave", "follow", "skipGaps"):
        if k in incoming:
            clean[k] = bool(incoming[k])
    if "typingLang" in incoming:
        tl = incoming["typingLang"]
        clean["typingLang"] = tl if tl in TRANSLIT_LANGS else ""
    if "rate" in incoming:
        try:
            if 0.25 <= float(incoming["rate"]) <= 4:
                clean["rate"] = str(incoming["rate"])
        except (ValueError, TypeError):
            pass
    try:
        settings = jobs.set_settings(job_id, clean)
    except KeyError:
        raise HTTPException(status_code=404, detail="Project not found") from None
    return {"ok": True, "settings": settings}


@app.put("/api/jobs/{job_id}/tracks/{track_id}/segments")
def put_segments(job_id: str, track_id: int, body: SegmentsIn) -> dict:
    _get_job_or_404(job_id)
    cleaned = []
    for seg in body.segments:
        if seg.end < seg.start:
            raise HTTPException(status_code=400, detail="Segment end must be after start")
        cleaned.append({"start": round(seg.start, 3), "end": round(seg.end, 3),
                        "text": seg.text, "reviewed": seg.reviewed})
    for i, seg in enumerate(cleaned):
        seg["id"] = i + 1
    try:
        job = jobs.update_segments(job_id, track_id, cleaned)
    except KeyError:
        raise HTTPException(status_code=404, detail="Track not found") from None
    if job is None:
        raise HTTPException(status_code=404, detail="Project not found")
    return {"ok": True, "segment_count": len(cleaned)}


def _track_name_or_default(name: str) -> str:
    return re.sub(r"\s+", " ", name).strip()[:60]


@app.post("/api/jobs/{job_id}/tracks")
def create_track(job_id: str, body: TrackCreate) -> dict:
    _get_job_or_404(job_id)
    try:
        track = jobs.add_track(job_id, _track_name_or_default(body.name), body.copy_from)
    except KeyError:
        raise HTTPException(status_code=404, detail="Source track not found") from None
    return track


@app.patch("/api/jobs/{job_id}/tracks/{track_id}")
def patch_track(job_id: str, track_id: int, body: NameIn) -> dict:
    _get_job_or_404(job_id)
    name = _track_name_or_default(body.name)
    if not name:
        raise HTTPException(status_code=400, detail="Track name can't be empty")
    try:
        track = jobs.rename_track(job_id, track_id, name)
    except KeyError:
        raise HTTPException(status_code=404, detail="Track not found") from None
    return {"id": track["id"], "name": track["name"]}


@app.delete("/api/jobs/{job_id}/tracks/{track_id}")
def remove_track(job_id: str, track_id: int) -> dict:
    _get_job_or_404(job_id)
    try:
        jobs.delete_track(job_id, track_id)
    except RuntimeError as exc:
        raise HTTPException(status_code=409, detail=str(exc)) from exc
    except KeyError:
        raise HTTPException(status_code=404, detail="Track not found") from None
    return {"ok": True}


@app.get("/api/jobs/{job_id}/media")
def get_media(job_id: str) -> FileResponse:
    job = _get_job_or_404(job_id)
    path = jobs.media_path_for(job)
    if not path.is_file():
        if job.get("media_ref"):
            raise HTTPException(status_code=404,
                                detail=f"Referenced media not found (moved or deleted): {job['media_ref']}")
        raise HTTPException(status_code=404, detail="Media file missing")
    media_type = (
        MEDIA_TYPES.get(path.suffix.lower())
        or mimetypes.guess_type(path.name)[0]
        or "application/octet-stream"
    )
    return FileResponse(path, media_type=media_type)


@app.get("/api/jobs/{job_id}/export")
def export_job(job_id: str, format: str = "srt", track: int | None = None) -> Response:
    job = _get_job_or_404(job_id)
    tracks = job.get("tracks") or []
    if not tracks:
        raise HTTPException(status_code=400, detail="No captions to export yet")
    if track is None:
        chosen = tracks[0]
    else:
        chosen = next((t for t in tracks if t["id"] == track), None)
        if chosen is None:
            raise HTTPException(status_code=404, detail="Track not found")
    segments = chosen["segments"]
    if not segments:
        raise HTTPException(status_code=400, detail="No captions to export yet")
    stem = Path(job["filename"]).stem or "captions"
    if len(tracks) > 1:
        slug = re.sub(r"[^\w\-]+", "_", chosen["name"]).strip("_")
        if slug:
            stem = f"{stem}.{slug}"
    if format == "srt":
        body, ext, mime = subtitles.format_srt(segments), "srt", "application/x-subrip"
    elif format == "vtt":
        body, ext, mime = subtitles.format_vtt(segments), "vtt", "text/vtt"
    else:
        raise HTTPException(status_code=400, detail="format must be srt or vtt")
    quoted = urllib.parse.quote(f"{stem}.{ext}")
    return PlainTextResponse(
        body,
        media_type=f"{mime}; charset=utf-8",
        headers={"Content-Disposition": f"attachment; filename*=UTF-8''{quoted}"},
    )


app.mount("/static", StaticFiles(directory=STATIC_DIR), name="static")
