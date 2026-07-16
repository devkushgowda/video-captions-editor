"""Project store.

Projects (a media file + one or more subtitle tracks) are kept in memory and
persisted as JSON files under data/jobs/ so they survive restarts. There is no
transcription — projects are created by importing subtitle files or starting a
blank track, then edited in the browser.
"""

from __future__ import annotations

import json
import logging
import re
import threading
import time
import uuid
from pathlib import Path

log = logging.getLogger("subtitlestudio.jobs")

BASE_DIR = Path(__file__).resolve().parent.parent
DATA_DIR = BASE_DIR / "data"
UPLOADS_DIR = DATA_DIR / "uploads"
JOBS_DIR = DATA_DIR / "jobs"

JOB_ID_RE = re.compile(r"^[a-f0-9]{32}$")

_lock = threading.RLock()
_jobs: dict[str, dict] = {}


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


def _migrate(job: dict) -> None:
    """Bring older persisted shapes forward: flat `segments` list → track 1,
    and any transient transcription status → a plain ready project."""
    if "tracks" not in job:
        job["tracks"] = [{
            "id": 1,
            "name": "Subtitles",
            "segments": job.pop("segments", []) or [],
        }]
        job["next_track_id"] = 2
    job["status"] = "ready"
    job.setdefault("settings", {})
    job.setdefault("media_ref", None)
    for stale in ("model", "language", "detected_language", "progress", "message", "error"):
        job.pop(stale, None)


def init() -> None:
    """Load persisted projects from disk."""
    UPLOADS_DIR.mkdir(parents=True, exist_ok=True)
    JOBS_DIR.mkdir(parents=True, exist_ok=True)
    with _lock:
        for path in sorted(JOBS_DIR.glob("*.json")):
            try:
                job = json.loads(path.read_text())
            except (OSError, json.JSONDecodeError):
                log.warning("Skipping unreadable project file %s", path)
                continue
            if not isinstance(job, dict) or "id" not in job:
                continue
            _migrate(job)
            # Finish deletions that were pending when the server stopped.
            if job.get("delete_pending"):
                try:
                    _delete_files(job["id"])
                except (OSError, ValueError):
                    log.warning("Could not remove files for deleted project %s", job["id"])
                continue
            _jobs[job["id"]] = job


def new_job_id() -> str:
    return uuid.uuid4().hex


def create_project(job_id: str, filename: str, media_name: str,
                   tracks: list[dict], media_ref: str | None = None) -> dict:
    """Create a project from media plus subtitle track(s). If `tracks` is
    empty, a single blank track is created to write captions from scratch.
    `media_ref` (an absolute path) references media in place instead of a
    stored copy under uploads/ — used for large files."""
    if not JOB_ID_RE.match(job_id):
        raise ValueError(f"invalid job id: {job_id!r}")
    if not tracks:
        tracks = [{"name": "Subtitles", "segments": []}]
    duration = max((t["segments"][-1]["end"] for t in tracks if t["segments"]), default=None)
    job = {
        "id": job_id,
        "filename": filename,
        "media_name": media_name,
        "media_ref": media_ref,  # None = stored copy under uploads/; else external path
        "status": "ready",
        "duration": duration,
        "settings": {},
        "tracks": [
            {"id": i + 1, "name": t["name"] or f"Track {i + 1}", "segments": t["segments"]}
            for i, t in enumerate(tracks)
        ],
        "next_track_id": len(tracks) + 1,
        "created_at": time.time(),
        "updated_at": time.time(),
    }
    with _lock:
        _jobs[job["id"]] = job
        _persist(job)
    return job


def list_jobs() -> list[dict]:
    with _lock:
        jobs = sorted(_jobs.values(), key=lambda j: j["updated_at"], reverse=True)
        # Projects awaiting deletion are already gone from the user's view.
        # The list doesn't need the full transcript payload.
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
    ref = job.get("media_ref")
    if ref:
        return Path(ref)  # referenced in place — not copied into the project
    return UPLOADS_DIR / job["id"] / job["media_name"]


def _require(job_id: str) -> dict:
    """Caller must hold _lock. Returns the job or raises KeyError."""
    job = _jobs.get(job_id)
    if job is None or job.get("delete_pending"):
        raise KeyError("job")
    return job


def update_segments(job_id: str, track_id: int, segments: list[dict]) -> dict | None:
    with _lock:
        job = _jobs.get(job_id)
        if job is None or job.get("delete_pending"):
            return None
        track = next((t for t in job["tracks"] if t["id"] == track_id), None)
        if track is None:
            raise KeyError("track")
        track["segments"] = segments
        job["updated_at"] = time.time()
        _persist(job)
        return dict(job)


def add_track(job_id: str, name: str, copy_from: int | None = None,
              segments: list[dict] | None = None) -> dict:
    with _lock:
        job = _require(job_id)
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


def set_settings(job_id: str, patch: dict) -> dict:
    """Merge per-project editor settings. Does NOT bump updated_at — toggling a
    preference isn't a content edit."""
    with _lock:
        job = _require(job_id)
        job.setdefault("settings", {}).update(patch)
        _persist(job)
        return dict(job["settings"])


def rename_job(job_id: str, name: str) -> dict:
    """Display-name rename; the media file on disk keeps its name."""
    with _lock:
        job = _require(job_id)
        job["filename"] = name
        job["updated_at"] = time.time()
        _persist(job)
        return {"id": job["id"], "filename": job["filename"]}


def rename_track(job_id: str, track_id: int, name: str) -> dict:
    with _lock:
        job = _require(job_id)
        track = next((t for t in job["tracks"] if t["id"] == track_id), None)
        if track is None:
            raise KeyError("track")
        track["name"] = name
        job["updated_at"] = time.time()
        _persist(job)
        return dict(track)


def delete_track(job_id: str, track_id: int) -> None:
    with _lock:
        job = _require(job_id)
        if len(job["tracks"]) <= 1:
            raise RuntimeError("A project needs at least one subtitle track")
        before = len(job["tracks"])
        job["tracks"] = [t for t in job["tracks"] if t["id"] != track_id]
        if len(job["tracks"]) == before:
            raise KeyError("track")
        job["updated_at"] = time.time()
        _persist(job)


def delete_job(job_id: str) -> bool:
    with _lock:
        job = _jobs.get(job_id)
        if job is None:
            return False
        _jobs.pop(job_id)
    _delete_files(job_id)
    return True
