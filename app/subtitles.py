"""Subtitle formatting and parsing: segments <-> SRT / WebVTT."""

from __future__ import annotations

import re

# Tolerant cue-timing matcher: hours optional (VTT), comma or dot decimals
# (SRT vs VTT), 1-3 fraction digits, trailing cue settings ignored.
TIMING_RE = re.compile(
    r"(?:(\d{1,3}):)?(\d{1,2}):(\d{1,2})[.,](\d{1,3})"
    r"\s*-->\s*"
    r"(?:(\d{1,3}):)?(\d{1,2}):(\d{1,2})[.,](\d{1,3})"
)


def _ts_seconds(h: str | None, m: str, s: str, frac: str) -> float:
    return int(h or 0) * 3600 + int(m) * 60 + int(s) + int(frac.ljust(3, "0")) / 1000


def parse_subtitles(text: str) -> list[dict]:
    """Parse SRT or WebVTT content into segment dicts.

    Scans for timing lines and collects the following non-blank lines as cue
    text — index lines, WEBVTT headers, NOTE/STYLE blocks and cue settings
    all fall out naturally because they never follow a timing line.
    """
    lines = text.lstrip("﻿").splitlines()
    segments: list[dict] = []
    i = 0
    while i < len(lines):
        m = TIMING_RE.search(lines[i])
        if not m:
            i += 1
            continue
        start = _ts_seconds(m.group(1), m.group(2), m.group(3), m.group(4))
        end = _ts_seconds(m.group(5), m.group(6), m.group(7), m.group(8))
        i += 1
        buf: list[str] = []
        while i < len(lines) and lines[i].strip() and not TIMING_RE.search(lines[i]):
            buf.append(lines[i].strip())
            i += 1
        cue_text = "\n".join(buf).strip()
        if cue_text and end >= start:
            segments.append({"start": round(start, 3), "end": round(end, 3), "text": cue_text})
    segments.sort(key=lambda s: (s["start"], s["end"]))
    for idx, seg in enumerate(segments):
        seg["id"] = idx + 1
    return segments


def _clamp(value: float) -> float:
    return max(0.0, float(value))


def srt_timestamp(seconds: float) -> str:
    ms = round(_clamp(seconds) * 1000)
    h, ms = divmod(ms, 3_600_000)
    m, ms = divmod(ms, 60_000)
    s, ms = divmod(ms, 1000)
    return f"{h:02d}:{m:02d}:{s:02d},{ms:03d}"


def vtt_timestamp(seconds: float) -> str:
    ms = round(_clamp(seconds) * 1000)
    h, ms = divmod(ms, 3_600_000)
    m, ms = divmod(ms, 60_000)
    s, ms = divmod(ms, 1000)
    return f"{h:02d}:{m:02d}:{s:02d}.{ms:03d}"


def _cue_text(seg: dict) -> str:
    """Cue-safe text: no interior blank lines (they terminate SRT cues) and
    no '-->' (it would parse as a timing line)."""
    lines = (line.strip().replace("-->", "→") for line in seg.get("text", "").splitlines())
    return "\n".join(line for line in lines if line)


def format_srt(segments: list[dict]) -> str:
    lines = []
    n = 0
    for seg in segments:
        text = _cue_text(seg)
        if not text:
            continue
        n += 1
        lines.append(str(n))
        lines.append(f"{srt_timestamp(seg['start'])} --> {srt_timestamp(seg['end'])}")
        lines.append(text)
        lines.append("")
    return "\n".join(lines) + ("\n" if lines else "")


def format_vtt(segments: list[dict]) -> str:
    lines = ["WEBVTT", ""]
    for seg in segments:
        text = _cue_text(seg)
        if not text:
            continue
        lines.append(f"{vtt_timestamp(seg['start'])} --> {vtt_timestamp(seg['end'])}")
        lines.append(text)
        lines.append("")
    return "\n".join(lines) + "\n"
