"""Job store and background transcription worker.

Jobs are kept in memory and persisted as JSON files under data/jobs/ so the
history survives restarts. A single daemon thread processes the queue —
transcription is CPU-bound, so jobs run one at a time.
"""

from __future__ import annotations

import json
import logging
import queue
import re
import threading
import time
import uuid
from pathlib import Path

log = logging.getLogger("autocaption.jobs")

BASE_DIR = Path(__file__).resolve().parent.parent
DATA_DIR = BASE_DIR / "data"
UPLOADS_DIR = DATA_DIR / "uploads"
JOBS_DIR = DATA_DIR / "jobs"

JOB_ID_RE = re.compile(r"^[a-f0-9]{32}$")

_lock = threading.RLock()
_jobs: dict[str, dict] = {}
_queue: "queue.Queue[str]" = queue.Queue()
_cancel_requested: set[str] = set()
_worker_started = False

# Persist at most every PERSIST_INTERVAL seconds while segments stream in,
# so a long transcription doesn't rewrite the JSON file hundreds of times.
PERSIST_INTERVAL = 1.0


def _job_path(job_id: str) -> Path:
    if not JOB_ID_RE.match(job_id):
        raise ValueError(f"invalid job id: {job_id!r}")
    return JOBS_DIR / f"{job_id}.json"


def _persist(job: dict) -> None:
    path = _job_path(job["id"])
    tmp = path.with_suffix(".json.tmp")
    # allow_nan=False: non-finite floats must never reach disk — they produce
    # non-standard JSON and break export permanently.
    tmp.write_text(json.dumps(job, ensure_ascii=False, indent=1, allow_nan=False))
    tmp.replace(path)


def _delete_files(job_id: str) -> None:
    _job_path(job_id).unlink(missing_ok=True)
    upload_dir = UPLOADS_DIR / job_id
    if upload_dir.is_dir():
        for child in upload_dir.iterdir():
            child.unlink(missing_ok=True)
        upload_dir.rmdir()


def init() -> None:
    """Load persisted jobs and start the worker thread."""
    global _worker_started
    UPLOADS_DIR.mkdir(parents=True, exist_ok=True)
    JOBS_DIR.mkdir(parents=True, exist_ok=True)
    with _lock:
        for path in sorted(JOBS_DIR.glob("*.json")):
            try:
                job = json.loads(path.read_text())
            except (OSError, json.JSONDecodeError):
                log.warning("Skipping unreadable job file %s", path)
                continue
            if not isinstance(job, dict) or "id" not in job:
                continue
            _migrate(job)
            # Finish deletions that were pending when the server stopped.
            if job.get("delete_pending"):
                try:
                    _delete_files(job["id"])
                except (OSError, ValueError):
                    log.warning("Could not remove files for deleted job %s", job["id"])
                continue
            # A job that was mid-flight when the server stopped can't resume.
            if job.get("status") in ("processing", "queued"):
                job["status"] = "error"
                job["error"] = "Interrupted by server restart — upload again to retranscribe."
                job["message"] = None
                _persist(job)
            _jobs[job["id"]] = job
        if not _worker_started:
            threading.Thread(target=_worker_loop, name="transcribe-worker", daemon=True).start()
            _worker_started = True


def new_job_id() -> str:
    return uuid.uuid4().hex


def _default_track_name(job: dict) -> str:
    if job.get("model") == "import":
        return "Imported"
    lang = job.get("detected_language") or job.get("language")
    return f"Transcript ({lang.upper()})" if lang else "Transcript"


def _migrate(job: dict) -> None:
    """Older jobs stored a flat `segments` list; wrap it as track 1."""
    if "tracks" not in job:
        job["tracks"] = [{
            "id": 1,
            "name": _default_track_name(job),
            "segments": job.pop("segments", []) or [],
        }]
        job["next_track_id"] = 2


def create_job(job_id: str, filename: str, media_name: str, model: str, language: str | None) -> dict:
    if not JOB_ID_RE.match(job_id):
        raise ValueError(f"invalid job id: {job_id!r}")
    job = {
        "id": job_id,
        "filename": filename,
        "media_name": media_name,
        "model": model,
        "language": language,
        "detected_language": None,
        "status": "queued",
        "message": "Waiting in queue…",
        "progress": 0.0,
        "duration": None,
        "tracks": [{"id": 1, "name": "Transcript", "segments": []}],
        "next_track_id": 2,
        "error": None,
        "created_at": time.time(),
        "updated_at": time.time(),
    }
    with _lock:
        _jobs[job["id"]] = job
        _persist(job)
    _queue.put(job["id"])
    return job


def create_imported_job(job_id: str, filename: str, media_name: str,
                        tracks: list[dict]) -> dict:
    """Review mode: media paired with existing subtitle file(s) — no
    transcription. `tracks` is a list of {name, segments}."""
    if not JOB_ID_RE.match(job_id):
        raise ValueError(f"invalid job id: {job_id!r}")
    if not tracks:
        raise ValueError("at least one track required")
    duration = max((t["segments"][-1]["end"] for t in tracks if t["segments"]), default=None)
    job = {
        "id": job_id,
        "filename": filename,
        "media_name": media_name,
        "model": "import",
        "language": None,
        "detected_language": None,
        "status": "done",
        "message": None,
        "progress": 1.0,
        "duration": duration,
        "tracks": [
            {"id": i + 1, "name": t["name"] or f"Track {i + 1}", "segments": t["segments"]}
            for i, t in enumerate(tracks)
        ],
        "next_track_id": len(tracks) + 1,
        "error": None,
        "created_at": time.time(),
        "updated_at": time.time(),
    }
    with _lock:
        _jobs[job["id"]] = job
        _persist(job)
    return job


def list_jobs() -> list[dict]:
    with _lock:
        jobs = sorted(_jobs.values(), key=lambda j: j["created_at"], reverse=True)
        # Jobs awaiting deletion are already gone from the user's perspective.
        # The list view doesn't need full transcripts.
        return [
            {k: v for k, v in j.items() if k != "tracks"}
            | {"segment_count": len(j["tracks"][0]["segments"]), "track_count": len(j["tracks"])}
            for j in jobs
            if not j.get("delete_pending")
        ]


def get_job(job_id: str) -> dict | None:
    with _lock:
        job = _jobs.get(job_id)
        if job is None or job.get("delete_pending"):
            return None
        return dict(job)


def media_path_for(job: dict) -> Path:
    return UPLOADS_DIR / job["id"] / job["media_name"]


def update_segments(job_id: str, track_id: int, segments: list[dict]) -> dict | None:
    with _lock:
        job = _jobs.get(job_id)
        if job is None or job.get("delete_pending"):
            return None
        if job["status"] == "processing":
            raise RuntimeError("Job is still transcribing")
        track = next((t for t in job["tracks"] if t["id"] == track_id), None)
        if track is None:
            raise KeyError("track")
        track["segments"] = segments
        job["updated_at"] = time.time()
        _persist(job)
        return dict(job)


def _require_editable(job_id: str) -> dict:
    """Caller must hold _lock. Returns the job or raises."""
    job = _jobs.get(job_id)
    if job is None or job.get("delete_pending"):
        raise KeyError("job")
    if job["status"] in ("processing", "queued"):
        raise RuntimeError("Wait for the transcription to finish")
    return job


def add_track(job_id: str, name: str, copy_from: int | None = None,
              segments: list[dict] | None = None) -> dict:
    with _lock:
        job = _require_editable(job_id)
        if segments is None:
            segments = []
            if copy_from is not None:
                src = next((t for t in job["tracks"] if t["id"] == copy_from), None)
                if src is None:
                    raise KeyError("track")
                # Copies start their own review cycle.
                segments = [{**s, "reviewed": False} for s in src["segments"]]
        tid = job.get("next_track_id", len(job["tracks"]) + 1)
        job["next_track_id"] = tid + 1
        track = {"id": tid, "name": name or f"Track {len(job['tracks']) + 1}", "segments": segments}
        job["tracks"].append(track)
        job["updated_at"] = time.time()
        _persist(job)
        return dict(track)


def rename_job(job_id: str, name: str) -> dict:
    """Display-name rename; the media file on disk keeps its name."""
    with _lock:
        job = _jobs.get(job_id)
        if job is None or job.get("delete_pending"):
            raise KeyError("job")
        job["filename"] = name
        job["updated_at"] = time.time()
        _persist(job)
        return {"id": job["id"], "filename": job["filename"]}


def rename_track(job_id: str, track_id: int, name: str) -> dict:
    with _lock:
        job = _require_editable(job_id)
        track = next((t for t in job["tracks"] if t["id"] == track_id), None)
        if track is None:
            raise KeyError("track")
        track["name"] = name
        job["updated_at"] = time.time()
        _persist(job)
        return dict(track)


def delete_track(job_id: str, track_id: int) -> None:
    with _lock:
        job = _require_editable(job_id)
        if len(job["tracks"]) <= 1:
            raise RuntimeError("A job needs at least one subtitle track")
        before = len(job["tracks"])
        job["tracks"] = [t for t in job["tracks"] if t["id"] != track_id]
        if len(job["tracks"]) == before:
            raise KeyError("track")
        job["updated_at"] = time.time()
        _persist(job)


def request_cancel(job_id: str) -> bool:
    with _lock:
        job = _jobs.get(job_id)
        if job is None or job["status"] not in ("queued", "processing"):
            return False
        _cancel_requested.add(job_id)
        if job["status"] == "queued":
            job["status"] = "canceled"
            job["message"] = None
            job["updated_at"] = time.time()
            _persist(job)
        return True


def delete_job(job_id: str) -> bool:
    with _lock:
        job = _jobs.get(job_id)
        if job is None:
            return False
        if job["status"] == "processing":
            # Cancellation is asynchronous — the worker only notices between
            # captions. Accept the delete now; the worker finishes it when it
            # honors the cancel (or init() does, after a crash).
            job["delete_pending"] = True
            job["updated_at"] = time.time()
            _cancel_requested.add(job_id)
            _persist(job)
            return True
        _jobs.pop(job_id)
    _delete_files(job_id)
    return True


def _set(job_id: str, **fields) -> dict | None:
    """Update fields on a job under the lock and persist."""
    with _lock:
        job = _jobs.get(job_id)
        if job is None:
            return None
        job.update(fields)
        job["updated_at"] = time.time()
        _persist(job)
        return job


def _worker_loop() -> None:
    # Imported lazily so the web server starts instantly even though
    # faster_whisper takes a moment to import.
    from . import transcriber

    while True:
        job_id = _queue.get()
        with _lock:
            job = _jobs.get(job_id)
            if job is None or job["status"] != "queued":
                continue  # deleted or canceled while queued
            job["status"] = "processing"
            job["message"] = f"Loading model “{job['model']}”…"
            job["updated_at"] = time.time()
            _persist(job)
            media = media_path_for(job)
            model_name = job["model"]
            language = job["language"]

        try:
            _run_transcription(job_id, media, model_name, language)
        except Exception as exc:  # noqa: BLE001 — worker must never die
            log.exception("Transcription failed for job %s", job_id)
            with _lock:
                pending = job_id in _jobs and _jobs[job_id].get("delete_pending")
            if pending:
                _finish_cancel(job_id, [])
            else:
                _set(job_id, status="error", message=None, error=str(exc))
        finally:
            _cancel_requested.discard(job_id)


def _finish_cancel(job_id: str, segments: list[dict]) -> None:
    """Honor an accepted cancel: mark canceled, or complete a pending delete."""
    with _lock:
        job = _jobs.get(job_id)
        if job is None:
            return
        if job.get("delete_pending"):
            _jobs.pop(job_id)
        else:
            job["tracks"][0]["segments"] = segments
            job.update(status="canceled", message=None, progress=0.0)
            job["updated_at"] = time.time()
            _persist(job)
            return
    _delete_files(job_id)


def _set_transcript(job_id: str, segments: list[dict], **fields) -> dict | None:
    """Write streaming transcription output into track 1, plus job fields."""
    with _lock:
        job = _jobs.get(job_id)
        if job is None:
            return None
        job["tracks"][0]["segments"] = segments
        job.update(fields)
        job["updated_at"] = time.time()
        _persist(job)
        return job


def _run_transcription(job_id: str, media: Path, model_name: str, language: str | None) -> None:
    from . import transcriber

    model = transcriber.get_model(model_name)

    if job_id in _cancel_requested:
        _finish_cancel(job_id, [])
        return

    _set(job_id, message="Transcribing…")
    segments_iter, info = transcriber.start_transcription(model, media, language)

    duration = float(info.duration) if info.duration else None
    _set(
        job_id,
        duration=duration,
        detected_language=info.language,
    )

    collected: list[dict] = []
    last_persist = 0.0
    for caption in transcriber.captions_from_segments(segments_iter):
        if job_id in _cancel_requested:
            _finish_cancel(job_id, collected)
            return
        collected.append(caption)
        now = time.monotonic()
        if now - last_persist >= PERSIST_INTERVAL:
            last_persist = now
            progress = min(0.99, caption["end"] / duration) if duration else 0.0
            _set_transcript(job_id, list(collected), progress=progress,
                            message=f"Transcribing… {len(collected)} captions so far")

    # A cancel accepted after the last caption (or on a zero-caption file)
    # must still win — otherwise the job flips to "done" despite the 200
    # the user got for their cancel request.
    if job_id in _cancel_requested:
        _finish_cancel(job_id, collected)
        return

    for i, caption in enumerate(collected):
        caption["id"] = i + 1
    _set_transcript(job_id, collected, status="done", message=None, progress=1.0)
    # Now that the language is known, give track 1 its proper name.
    with _lock:
        job = _jobs.get(job_id)
        if job and job["tracks"] and job["tracks"][0]["name"] == "Transcript":
            job["tracks"][0]["name"] = _default_track_name(job)
            _persist(job)
