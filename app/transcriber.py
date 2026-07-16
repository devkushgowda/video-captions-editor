"""faster-whisper wrapper: model cache and caption-friendly segmentation.

Whisper emits segments that are often too long to read as subtitles, so we
re-split them using word-level timestamps into captions of at most two
subtitle lines (~84 chars) and ~6 seconds, breaking at pauses and sentence
ends when possible.
"""

from __future__ import annotations

import threading
from pathlib import Path

_models: dict[str, object] = {}
_models_lock = threading.Lock()

MAX_CHARS = 84       # ~two 42-char subtitle lines
MAX_DURATION = 6.0   # seconds per caption
GAP_BREAK = 0.8      # a pause this long always starts a new caption
SENTENCE_END = (".", "?", "!", "。", "？", "！")


def get_model(name: str):
    from faster_whisper import WhisperModel

    with _models_lock:
        model = _models.get(name)
        if model is None:
            model = WhisperModel(name, device="cpu", compute_type="int8")
            _models[name] = model
        return model


def start_transcription(model, media: Path, language: str | None):
    """Returns (segments_generator, info)."""
    return model.transcribe(
        str(media),
        language=language,
        vad_filter=True,
        word_timestamps=True,
        beam_size=5,
    )


def captions_from_segments(segments_iter):
    """Yield caption dicts {start, end, text} as transcription progresses."""
    pending: list = []  # accumulated Word objects for the current caption

    def flush():
        nonlocal pending
        if not pending:
            return None
        text = "".join(w.word for w in pending).strip()
        caption = None
        if text:
            caption = {
                "start": round(float(pending[0].start), 3),
                "end": round(float(pending[-1].end), 3),
                "text": text,
            }
        pending = []
        return caption

    for segment in segments_iter:
        words = segment.words or []
        if not words:
            # Rare: no word timestamps for this segment — flush what we have
            # and emit the segment as a single caption.
            cap = flush()
            if cap:
                yield cap
            text = (segment.text or "").strip()
            if text:
                yield {
                    "start": round(float(segment.start), 3),
                    "end": round(float(segment.end), 3),
                    "text": text,
                }
            continue

        for word in words:
            if pending:
                gap = float(word.start) - float(pending[-1].end)
                new_len = sum(len(w.word) for w in pending) + len(word.word)
                duration = float(word.end) - float(pending[0].start)
                prev = pending[-1].word.rstrip()
                sentence_done = prev.endswith(SENTENCE_END)
                if (
                    gap >= GAP_BREAK
                    or new_len > MAX_CHARS
                    or duration > MAX_DURATION
                    or (sentence_done and new_len > MAX_CHARS * 0.5)
                ):
                    cap = flush()
                    if cap:
                        yield cap
            pending.append(word)

    cap = flush()
    if cap:
        yield cap
