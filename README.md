# 🎬 Auto Caption

A small local web app that generates subtitles for your vlogs — like Maestra,
but free and entirely on your Mac. Powered by [faster-whisper](https://github.com/SYSTRAN/faster-whisper)
(OpenAI Whisper); no API keys, nothing uploaded anywhere.

## Run it

```sh
./run.sh
```

Then open **http://localhost:8765**. First run creates a Python virtualenv and
each Whisper model downloads automatically the first time you use it.

## Use it

1. **Drop a video or audio file** (MP3, M4A, WAV, MP4, MOV, …) on the upload zone.
2. Pick a **model** — `small` is the sweet spot for vlogs; `base` is faster,
   `medium`/`large-v3` are more accurate but slower. Language auto-detects,
   or pin it in the dropdown.
3. Watch captions appear live while it transcribes.
4. **Review & edit**: every caption row has a sequence number, a ▶ that plays
   just that caption (auto-stops at its end), and a **trim bar** — drag the
   purple start/end markers to nudge the caption's timing (they snap flush to
   the neighboring caption, a tooltip shows the exact time, and the player
   follows the marker so you can trim by eye and ear); click anywhere on the
   bar to seek. The red line is the playhead. **⌥-drag** a bar (or use the
   row's ⇢ button for an exact value) to ripple-shift that caption *and every
   caption after it* — the classic fix when subtitles drift out of sync. Striped gray areas are the
   neighboring captions' territory: markers can't overlap into them — move
   the neighbor's marker first to free up space. The bar's window auto-sizes
   to the space actually available around the caption. Click a row to jump the main
   player there; edit text and timestamps inline; ✚ inserts a caption,
   ⇣ merges with the next, ✕ deletes. “Follow playback” keeps the active
   caption in view; “Skip gaps” (on by default) jumps straight to the next
   caption when the current one ends, skipping untranscribed audio. **Space** toggles play/pause wherever you are
   (**⇧Space** while typing in a caption, since plain Space types a space);
   ⌘S saves.
5. **Phonetic typing** (ಕನ್ನಡ/हिन्दी/தமிழ்/తెలుగు/മലയാളം): pick a script in
   the ⌨️ dropdown, then type words in English letters inside any caption —
   pressing Space converts the word (e.g. `namaskara` → ನಮಸ್ಕಾರ). Backspace
   right after a conversion brings the English word back. Uses Google Input
   Tools (the same engine as indiatyping.com), so it needs internet;
   conversions are cached.
6. **Export SRT** (YouTube Studio → Subtitles → Upload file) or **VTT**.

**Review mode**: already have a subtitle file? Use *“or review existing
subtitles”* on the home screen to pair any media file with an `.srt`/`.vtt` —
it opens straight in the editor (no transcription) so you can verify against
the audio, fix, and re-export.

Transcripts persist in `data/` across restarts.

## Layout

```
app/main.py         FastAPI routes (upload, jobs, media, export)
app/jobs.py         job store + background transcription worker
app/transcriber.py  faster-whisper wrapper + caption-length splitting
app/subtitles.py    SRT / WebVTT formatting
app/static/         the web UI (vanilla HTML/CSS/JS, no build step)
data/               uploads + job JSON (created at runtime, gitignore-able)
```

## Roadmap ideas

- AI cleanup pass (punctuation/filler-word fixes) via Claude
- Translation to other languages
- Burned-in caption preview
