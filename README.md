# Subtitle Studio

A local, no-build subtitle editor. Import SRT/VTT (or caption from scratch),
edit against the video or audio with multi-track review, fine-tune timing on
per-caption trim bars, type Indic scripts phonetically, and export SRT/VTT.
Everything runs on your machine — no accounts, no uploads.

## Run it

```sh
./run.sh
```

Then open **http://localhost:8770**. First run creates a small Python
virtualenv (FastAPI + uvicorn only — no heavyweight ML dependencies).

## Use it

1. **New project** — drop a video/audio file on the dropzone (or use
   **New project** to also attach subtitle files up front). Each subtitle file
   becomes its own **track**; with none, you get one blank track to write from
   scratch.
2. **Review & edit** — every caption row has a sequence number, a review ✓, a
   ▶ that plays just that caption (auto-stops at its end), and a **trim bar**:
   drag the start/end markers to nudge timing (they snap flush to the
   neighbor, a tooltip shows the exact time, and the player follows the marker
   so you can trim by eye and ear); click the bar to seek. The red line is the
   playhead. **⌥-drag** a bar (or the row's shift button, for an exact value or
   target timestamp) to **ripple-shift** that caption and every one after it —
   the classic fix for drift. Rows also have merge-up / merge-down / insert /
   delete. **Space** plays/pauses anywhere (**⇧Space** while typing);
   **⌘S** saves; auto-save is on by default.
3. **Tracks** — switch, rename, add (copy / empty / import files), or delete
   subtitle tracks; each exports independently. Mark captions **reviewed** to
   lock them and resume where you left off next time you open the project.
4. **Phonetic typing** (ಕನ್ನಡ / हिन्दी / தமிழ் / తెలుగు / മലയാളം) — pick a
   script, type in English letters, press Space to convert (`namaskara` →
   ನಮಸ್ಕಾರ); ↑/↓ cycle spelling variants; click a converted word to pick again.
   Uses Google Input Tools (needs internet; results are cached).
5. **Export SRT or VTT** per track.

**Themes**: light / dark / system — toggle in the sidebar (bottom).
Projects persist in `data/` across restarts.

## Layout

```
app/main.py         FastAPI routes (projects, tracks, media, export, transliterate)
app/jobs.py         project + track store (JSON-persisted, no worker)
app/subtitles.py    SRT / WebVTT parsing + formatting
app/static/         the web UI (vanilla HTML/CSS/JS, no build step)
data/               uploads + project JSON (created at runtime, gitignored)
```

## Roadmap ideas

- AI cleanup pass (punctuation / filler-word fixes)
- Translation between tracks
- Burned-in caption preview
