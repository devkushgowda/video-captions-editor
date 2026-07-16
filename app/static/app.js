/* Auto Caption — frontend. No build step, no dependencies. */
"use strict";

const $ = (id) => document.getElementById(id);

/* Inline SVG icon set — stroke icons, currentColor, no dependencies. */
const ICONS = {
  play: '<svg viewBox="0 0 16 16" width="11" height="11" fill="currentColor"><path d="M4.5 2.9c0-.8.9-1.3 1.6-.9l6.8 4.1c.7.4.7 1.4 0 1.8L6.1 12c-.7.4-1.6-.1-1.6-.9V2.9z"/></svg>',
  pause: '<svg viewBox="0 0 16 16" width="11" height="11" fill="currentColor"><rect x="3.6" y="2.6" width="3.1" height="10.8" rx="1"/><rect x="9.3" y="2.6" width="3.1" height="10.8" rx="1"/></svg>',
  check: '<svg viewBox="0 0 16 16" width="11" height="11" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M2.8 8.6l3.3 3.3 7-8"/></svg>',
  plus: '<svg viewBox="0 0 16 16" width="14" height="14" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"><path d="M8 3.5v9M3.5 8h9"/></svg>',
  x: '<svg viewBox="0 0 16 16" width="13" height="13" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"><path d="M4 4l8 8M12 4l-8 8"/></svg>',
  mergeUp: '<svg viewBox="0 0 16 16" width="14" height="14" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M8 13.5V6M5 9l3-3 3 3M3.5 2.5h9"/></svg>',
  mergeDown: '<svg viewBox="0 0 16 16" width="14" height="14" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M8 2.5V10M5 7l3 3 3-3M3.5 13.5h9"/></svg>',
  shift: '<svg viewBox="0 0 16 16" width="14" height="14" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M2 5.5h8.5M8 2.5l3 3-3 3M14 10.5H5.5M8 7.5l-3 3 3 3"/></svg>',
  video: '<svg viewBox="0 0 20 20" width="17" height="17" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linejoin="round"><rect x="2" y="4.5" width="10.5" height="11" rx="2"/><path d="M12.5 9l5.5-3v8l-5.5-3z"/></svg>',
  audio: '<svg viewBox="0 0 20 20" width="17" height="17" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><path d="M7.2 15.5V5.2l9-1.8v10"/><circle cx="4.9" cy="15.5" r="2.3"/><circle cx="13.9" cy="13.4" r="2.3"/></svg>',
};

const viewLibrary = $("view-library");
const viewEditor = $("view-editor");

/* ---------------- utilities ---------------- */

function toast(msg, ms = 2600) {
  const el = $("toast");
  el.textContent = msg;
  el.hidden = false;
  clearTimeout(toast._t);
  toast._t = setTimeout(() => { el.hidden = true; }, ms);
}

/* In-app dialogs — the app never uses native prompt()/confirm().
   Built on <dialog>.showModal(): renders in the browser's top layer,
   always centered and above everything. Resolves to null on
   cancel/Esc/backdrop-click, else {action, fields}. */
function uiDialog({ title, body = "", fields = [], buttons }) {
  return new Promise((resolve) => {
    const dlg = document.createElement("dialog");
    dlg.className = "modal";
    const h = document.createElement("div");
    h.className = "modal-title";
    h.textContent = title;
    dlg.append(h);
    if (body) {
      const b = document.createElement("div");
      b.className = "modal-body";
      b.textContent = body;
      dlg.append(b);
    }
    const inputs = {};
    for (const f of fields) {
      const wrap = document.createElement("label");
      wrap.className = "modal-field";
      wrap.textContent = f.label;
      const input = document.createElement("input");
      input.type = "text";
      input.value = f.value || "";
      input.placeholder = f.placeholder || "";
      wrap.append(input);
      dlg.append(wrap);
      inputs[f.key] = input;
    }
    const values = () => {
      const out = {};
      for (const k of Object.keys(inputs)) out[k] = inputs[k].value;
      return out;
    };
    let settled = false;
    const done = (result) => {
      if (settled) return;
      settled = true;
      if (dlg.open) dlg.close();
      dlg.remove();
      resolve(result);
    };
    const finish = (btn) => done(btn.value == null ? null : { action: btn.value, fields: values() });
    const actions = document.createElement("div");
    actions.className = "modal-actions";
    for (const btn of buttons) {
      const b = document.createElement("button");
      b.type = "button";
      b.className = btn.danger ? "danger-btn" : btn.primary ? "primary-btn" : "ghost-btn";
      b.textContent = btn.label;
      b.addEventListener("click", () => finish(btn));
      actions.append(b);
    }
    dlg.append(actions);
    // Esc → the dialog's native cancel event.
    dlg.addEventListener("cancel", (e) => { e.preventDefault(); done(null); });
    // Click on the backdrop (target is the dialog itself, outside its box).
    dlg.addEventListener("mousedown", (e) => {
      if (e.target !== dlg) return;
      const r = dlg.getBoundingClientRect();
      const inside = e.clientX >= r.left && e.clientX <= r.right
        && e.clientY >= r.top && e.clientY <= r.bottom;
      if (!inside) done(null);
    });
    dlg.addEventListener("keydown", (e) => {
      if (e.key === "Enter" && !e.isComposing && e.target.tagName !== "BUTTON") {
        e.preventDefault(); e.stopPropagation();
        const main = buttons.find((x) => x.primary || x.danger);
        if (main) finish(main);
      }
      e.stopPropagation(); // keep editor shortcuts (Space etc.) out of dialogs
    });
    document.body.append(dlg);
    dlg.showModal();
    const first = Object.values(inputs)[0];
    if (first) { first.focus(); first.select(); }
  });
}

async function uiConfirm(title, body = "", okLabel = "OK", danger = false) {
  const res = await uiDialog({
    title, body,
    buttons: [
      { label: "Cancel", value: null },
      { label: okLabel, value: "ok", primary: !danger, danger },
    ],
  });
  return res != null;
}

async function uiPrompt(title, { body = "", label = "", value = "", placeholder = "", okLabel = "OK" } = {}) {
  const res = await uiDialog({
    title, body,
    fields: [{ key: "v", label, value, placeholder }],
    buttons: [
      { label: "Cancel", value: null },
      { label: okLabel, value: "ok", primary: true },
    ],
  });
  return res ? res.fields.v : null;
}

function fmtTime(sec) {
  sec = Math.max(0, Number(sec) || 0);
  const ms = Math.round(sec * 1000);
  const h = Math.floor(ms / 3600000);
  const m = Math.floor((ms % 3600000) / 60000);
  const s = Math.floor((ms % 60000) / 1000);
  const frac = String(ms % 1000).padStart(3, "0");
  const mm = String(m).padStart(2, "0");
  const ss = String(s).padStart(2, "0");
  return h > 0 ? `${h}:${mm}:${ss}.${frac}` : `${mm}:${ss}.${frac}`;
}

function fmtClock(sec) {
  if (sec == null || !isFinite(sec)) return "";
  const s = Math.round(sec);
  const h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), r = s % 60;
  return h ? `${h}h ${m}m` : m ? `${m}m ${String(r).padStart(2, "0")}s` : `${r}s`;
}

/** Parse "1:23:45.678", "23:45,678", "45.6", "90" → seconds, or null. */
function parseTime(str) {
  const t = String(str).trim().replace(",", ".");
  if (!/^\d{0,2}(:\d{1,2}){0,2}(\.\d{1,3})?$/.test(t) || t === "" || t === ".") return null;
  const parts = t.split(":").map(Number);
  if (parts.some((p) => !isFinite(p))) return null;
  let secs = 0;
  for (const p of parts) secs = secs * 60 + p;
  return secs;
}

async function api(path, opts = {}) {
  const res = await fetch(path, opts);
  if (!res.ok) {
    let detail = res.statusText;
    try { detail = (await res.json()).detail || detail; } catch (_) { /* noop */ }
    throw new Error(detail);
  }
  return res.status === 204 ? null : res.json();
}

const AUDIO_EXT = /\.(mp3|m4a|wav|aac|flac|ogg|oga|wma|aiff?|opus)$/i;

/* ---------------- library view ---------------- */

let libraryTimer = null;

async function refreshJobs() {
  let jobs;
  try { jobs = await api("/api/jobs"); } catch (e) { return; }
  const list = $("jobs-list");
  list.innerHTML = "";
  $("jobs-empty").hidden = jobs.length > 0;
  const count = $("jobs-count");
  if (count) count.textContent = jobs.length ? `${jobs.length} file${jobs.length === 1 ? "" : "s"}` : "";

  const VIDEO_EXT = /\.(mp4|mov|mkv|webm|avi|m4v)$/i;

  for (const job of jobs) {
    const row = document.createElement("div");
    row.className = "job-row";
    row.addEventListener("click", () => openEditor(job.id));

    const thumb = document.createElement("div");
    thumb.className = "job-thumb";
    thumb.innerHTML = VIDEO_EXT.test(job.media_name || job.filename) ? ICONS.video : ICONS.audio;

    const main = document.createElement("div");
    main.className = "job-main";
    const name = document.createElement("div");
    name.className = "job-name";
    name.textContent = job.filename;
    const sub = document.createElement("div");
    sub.className = "job-sub";
    const bits = [];
    if (job.duration) bits.push(fmtClock(job.duration));
    if (job.detected_language) bits.push(job.detected_language.toUpperCase());
    bits.push(`${job.segment_count} caption${job.segment_count === 1 ? "" : "s"}`);
    bits.push(job.model === "import" ? "imported" : job.model);
    if (job.error) bits.push(job.error);
    bits.forEach((b, k) => {
      if (k) { const d = document.createElement("span"); d.className = "dot"; d.textContent = "·"; sub.append(d); }
      const span = document.createElement("span");
      span.textContent = b;
      sub.append(span);
    });
    if (job.track_count > 1) {
      const badge = document.createElement("span");
      badge.className = "job-badge";
      badge.textContent = `${job.track_count} tracks`;
      sub.append(badge);
    }
    main.append(name, sub);

    const chip = document.createElement("span");
    chip.className = `status-chip status-${job.status}`;
    chip.textContent = job.status === "processing"
      ? `${Math.round((job.progress || 0) * 100)}%`
      : job.status;

    row.append(thumb, main);
    if (job.status === "processing") {
      const track = document.createElement("div");
      track.className = "progress-track job-progress";
      const fill = document.createElement("div");
      fill.className = "progress-fill";
      fill.style.width = `${Math.round((job.progress || 0) * 100)}%`;
      track.append(fill);
      row.append(track);
    }
    row.append(chip);

    const del = document.createElement("button");
    del.className = "icon-btn";
    del.title = "Delete";
    del.innerHTML = ICONS.x;
    del.addEventListener("click", async (e) => {
      e.stopPropagation();
      if (!(await uiConfirm(`Delete “${job.filename}”?`,
        "Removes the media file and all of its subtitle tracks.", "Delete", true))) return;
      try {
        await api(`/api/jobs/${job.id}`, { method: "DELETE" });
        refreshJobs();
      } catch (err) { toast(`Delete failed: ${err.message}`); }
    });
    row.append(del);
    list.append(row);
  }

  const active = jobs.some((j) => j.status === "processing" || j.status === "queued");
  clearTimeout(libraryTimer);
  if (active && !viewLibrary.hidden) libraryTimer = setTimeout(refreshJobs, 2000);
}

async function uploadFile(file) {
  const status = $("upload-status");
  status.hidden = false;
  status.textContent = `Uploading “${file.name}”…`;
  const form = new FormData();
  form.append("file", file);
  form.append("model", $("model-select").value);
  form.append("language", $("language-select").value);
  try {
    const job = await api("/api/jobs", { method: "POST", body: form });
    status.hidden = true;
    toast("Upload complete — transcribing now");
    await refreshJobs();
    openEditor(job.id);
  } catch (err) {
    status.textContent = `Upload failed: ${err.message}`;
  }
}

function setupImport() {
  const mediaIn = $("import-media");
  const subIn = $("import-sub");
  const nameOf = (input, el) => {
    input.addEventListener("change", () => {
      el.textContent = !input.files.length ? "none chosen"
        : input.files.length === 1 ? input.files[0].name
        : `${input.files.length} files`;
    });
  };
  nameOf(mediaIn, $("import-media-name"));
  nameOf(subIn, $("import-sub-name"));

  $("import-btn").addEventListener("click", async () => {
    const media = mediaIn.files[0];
    const subs = [...subIn.files];
    if (!media || !subs.length) { toast("Pick a media file and at least one subtitle file"); return; }
    const status = $("upload-status");
    status.hidden = false;
    status.textContent = `Loading “${media.name}” with ${subs.length === 1 ? `“${subs[0].name}”` : `${subs.length} subtitle files`}…`;
    const form = new FormData();
    form.append("file", media);
    for (const s of subs) form.append("subtitle", s);
    try {
      const job = await api("/api/jobs/import", { method: "POST", body: form });
      status.hidden = true;
      mediaIn.value = ""; subIn.value = "";
      $("import-media-name").textContent = "none chosen";
      $("import-sub-name").textContent = "none chosen";
      toast("Subtitles loaded — review away");
      openEditor(job.id);
    } catch (err) {
      status.textContent = `Import failed: ${err.message}`;
    }
  });
}

function setupUpload() {
  const dz = $("dropzone");
  const input = $("file-input");
  dz.addEventListener("click", () => input.click());
  $("browse-btn").addEventListener("click", (e) => { e.stopPropagation(); input.click(); });
  input.addEventListener("change", () => {
    if (input.files.length) { uploadFile(input.files[0]); input.value = ""; }
  });
  ["dragover", "dragenter"].forEach((ev) =>
    dz.addEventListener(ev, (e) => { e.preventDefault(); dz.classList.add("dragover"); }));
  ["dragleave", "drop"].forEach((ev) =>
    dz.addEventListener(ev, (e) => { e.preventDefault(); dz.classList.remove("dragover"); }));
  dz.addEventListener("drop", (e) => {
    const file = e.dataTransfer.files && e.dataTransfer.files[0];
    if (file) uploadFile(file);
  });
}

/* ---------------- editor view ---------------- */

const ed = {
  jobId: null,
  job: null,
  trackId: null,
  segments: [],
  dirty: false,
  editGen: 0, // bumped on every edit — lets an in-flight save detect newer edits
  lastSavedAt: null,
  pollTimer: null,
  activeIndex: -1,
};

function activeTrack() {
  return ed.job && ed.job.tracks
    ? ed.job.tracks.find((t) => t.id === ed.trackId) || null
    : null;
}

function renderTrackBar() {
  const tracks = (ed.job && ed.job.tracks) || [];
  $("track-bar").hidden = !tracks.length;
  const sel = $("track-select");
  sel.innerHTML = "";
  for (const t of tracks) {
    const opt = document.createElement("option");
    opt.value = t.id;
    opt.textContent = `${t.name} (${t.segments.length})`;
    sel.append(opt);
  }
  sel.value = String(ed.trackId);
  const busy = ed.job && (ed.job.status === "processing" || ed.job.status === "queued");
  sel.disabled = busy;
  $("track-add-btn").disabled = busy;
  $("track-rename-btn").disabled = busy;
  // Keep delete clickable even on the last track — it explains what to do
  // instead of looking broken as a greyed-out button.
  $("track-delete-btn").disabled = busy;
}

let trackSwitchSeq = 0;

async function switchTrack(id) {
  if (id === ed.trackId) return;
  // Arrow keys on the <select> can fire several switches in quick
  // succession — only the newest one may apply its result.
  const seq = ++trackSwitchSeq;
  if (ed.dirty) {
    if ($("autosave-toggle").checked) {
      if (!(await flushEdits())) { $("track-select").value = String(ed.trackId); return; }
    } else if (!(await uiConfirm("Discard unsaved edits?",
        "Auto-save is off and this track has unsaved changes.", "Discard", true))) {
      $("track-select").value = String(ed.trackId);
      return;
    }
    setDirty(false);
  }
  if (seq !== trackSwitchSeq) return; // superseded by a newer switch
  let job;
  try { job = await api(`/api/jobs/${ed.jobId}`); }
  catch (err) { toast(err.message); return; }
  if (seq !== trackSwitchSeq) return;
  ed.job = job;
  const tr = (job.tracks || []).find((t) => t.id === id) || (job.tracks || [])[0];
  if (!tr) return;
  ed.trackId = tr.id;
  ed.segments = tr.segments.map((s) => ({ ...s }));
  setDirty(false);
  clearClip();
  renderEditorHeader();
  renderTrackBar();
  renderSegments();
}

async function addTrack() {
  // The server copies its PERSISTED captions — unsaved edits must be flushed
  // first or the "copy" won't match what's on screen (and, with autosave
  // off, the follow-up discard prompt could destroy the edits entirely).
  if (ed.dirty) {
    if (!$("autosave-toggle").checked
        && !(await uiConfirm("Save edits first?",
          "The new track is created from the saved captions, so your unsaved edits need to be saved before copying.", "Save & continue"))) return;
    if (!(await flushEdits())) { toast("Couldn't save your edits — try again"); return; }
  }
  const res = await uiDialog({
    title: "Add subtitle track",
    body: "Copy the current track (review marks reset), start empty, or import existing .srt/.vtt files — each file becomes its own track.",
    fields: [{
      key: "name", label: "Track name (for copy / empty)",
      value: `Track ${((ed.job.tracks || []).length + 1)}`,
      placeholder: "e.g. English, ಕನ್ನಡ",
    }],
    buttons: [
      { label: "Cancel", value: null },
      { label: "Import files…", value: "import" },
      { label: "Start empty", value: "empty" },
      { label: "Copy current track", value: "copy", primary: true },
    ],
  });
  if (!res) return;
  if (res.action === "import") {
    const files = await pickSubtitleFiles();
    if (!files.length) return;
    try {
      const form = new FormData();
      for (const f of files) form.append("subtitle", f);
      const out = await api(`/api/jobs/${ed.jobId}/tracks/import`, { method: "POST", body: form });
      ed.job.tracks.push(...out.tracks);
      renderTrackBar();
      await switchTrack(out.tracks[0].id);
      toast(`Imported ${out.tracks.length} track${out.tracks.length === 1 ? "" : "s"}`);
    } catch (err) { toast(`Import failed: ${err.message}`); }
    return;
  }
  try {
    const track = await api(`/api/jobs/${ed.jobId}/tracks`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        name: res.fields.name.trim(),
        copy_from: res.action === "copy" ? ed.trackId : null,
      }),
    });
    ed.job.tracks.push(track);
    renderTrackBar(); // visible even if the switch below gets superseded
    await switchTrack(track.id);
    toast(`Track “${track.name}” added`);
  } catch (err) { toast(`Could not add track: ${err.message}`); }
}

async function renameJob() {
  if (!ed.job) return;
  const name = await uiPrompt("Rename project",
    { label: "Project name", value: ed.job.filename, okLabel: "Rename" });
  if (name == null || !name.trim() || name.trim() === ed.job.filename) return;
  try {
    const res = await api(`/api/jobs/${ed.jobId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name: name.trim() }),
    });
    ed.job.filename = res.filename;
    renderEditorHeader();
    toast("Project renamed");
  } catch (err) { toast(`Rename failed: ${err.message}`); }
}

function pickSubtitleFiles() {
  return new Promise((resolve) => {
    const inp = document.createElement("input");
    inp.type = "file";
    inp.accept = ".srt,.vtt";
    inp.multiple = true;
    inp.addEventListener("change", () => resolve([...inp.files]));
    inp.addEventListener("cancel", () => resolve([]));
    inp.click();
  });
}

async function renameTrack() {
  const tr = activeTrack();
  if (!tr) return;
  const name = await uiPrompt("Rename track", { label: "Track name", value: tr.name, okLabel: "Rename" });
  if (name == null || !name.trim() || name.trim() === tr.name) return;
  try {
    const res = await api(`/api/jobs/${ed.jobId}/tracks/${tr.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name: name.trim() }),
    });
    tr.name = res.name;
    renderTrackBar();
    toast("Track renamed");
  } catch (err) { toast(`Rename failed: ${err.message}`); }
}

async function deleteTrack() {
  const tr = activeTrack();
  if (!tr) return;
  if ((ed.job.tracks || []).length <= 1) {
    await uiConfirm("Can't delete the only track",
      "A transcript needs at least one subtitle track. To remove this transcript entirely, go back to the Library and delete its card (the ✕), or add another track first.",
      "Got it");
    return;
  }
  if (!(await uiConfirm(`Delete track “${tr.name}”?`,
    `Its ${ed.segments.length} captions will be lost. The other track(s) stay.`, "Delete track", true))) return;
  // Unsaved edits belong to the doomed track — drop them BEFORE the request
  // so a pending autosave can't fire mid-delete and 404.
  clearTimeout(autosaveTimer);
  setDirty(false);
  try {
    await api(`/api/jobs/${ed.jobId}/tracks/${tr.id}`, { method: "DELETE" });
    ed.job.tracks = ed.job.tracks.filter((t) => t.id !== tr.id);
    ed.trackId = null;
    await switchTrack(ed.job.tracks[0].id);
    toast("Track deleted");
  } catch (err) { toast(`Delete failed: ${err.message}`); }
}

let autosaveTimer = null;

function scheduleAutosave() {
  if (!$("autosave-toggle").checked) return;
  clearTimeout(autosaveTimer);
  autosaveTimer = setTimeout(() => {
    const busy = ed.job && (ed.job.status === "processing" || ed.job.status === "queued");
    if (ed.dirty && ed.jobId && !busy) saveSegments(true);
  }, 1200);
}

function fmtRel(ts) {
  if (!ts) return "";
  const d = Math.floor((Date.now() - ts) / 1000);
  if (d < 15) return "just now";
  if (d < 60) return `${d}s ago`;
  if (d < 3600) return `${Math.floor(d / 60)}m ago`;
  if (d < 86400) return `${Math.floor(d / 3600)}h ago`;
  return new Date(ts).toLocaleDateString();
}

function updateSaveState() {
  const el = $("save-state");
  if (el.hidden) return;
  const rel = fmtRel(ed.lastSavedAt);
  $("save-state-text").textContent = rel ? `Saved ${rel}` : "Saved";
  el.title = ed.lastSavedAt ? `Last saved ${new Date(ed.lastSavedAt).toLocaleString()}` : "";
}

function setDirty(v) {
  ed.dirty = v;
  if (v) ed.editGen++;
  $("save-btn").hidden = !v;
  $("save-btn").disabled = !v;
  $("save-state").hidden = v || !ed.jobId;
  if (!v) updateSaveState();
  if (v) scheduleAutosave();
}

async function showLibrary() {
  if (ed.dirty) {
    if ($("autosave-toggle").checked) {
      if (!(await flushEdits())
          && !(await uiConfirm("Could not save your edits",
            "Leave anyway and discard them?", "Discard & leave", true))) return;
    } else if (!(await uiConfirm("Unsaved caption edits",
        "Auto-save is off. Discard the changes on this track?", "Discard", true))) {
      return;
    }
  }
  clearTimeout(autosaveTimer);
  setDirty(false);
  clearTimeout(ed.pollTimer);
  ed.jobId = null;
  const player = $("player");
  player.pause();
  player.removeAttribute("src");
  player.removeAttribute("data-job");
  player.load();
  viewEditor.hidden = true;
  viewLibrary.hidden = false;
  if (location.hash) history.replaceState(null, "", location.pathname);
  refreshJobs();
}

async function openEditor(jobId) {
  let job;
  try { job = await api(`/api/jobs/${jobId}`); }
  catch (err) {
    toast(`Could not open: ${err.message}`);
    // A stale #job/<id> hash (job deleted elsewhere) must not leave an
    // unpopulated library behind — fall back to the library view.
    showLibrary();
    return;
  }

  clearTimeout(libraryTimer);
  ed.jobId = jobId;
  ed.job = job;
  ed.trackId = job.tracks && job.tracks.length ? job.tracks[0].id : null;
  const tr0 = activeTrack();
  ed.segments = (tr0 ? tr0.segments : []).map((s) => ({ ...s }));
  ed.activeIndex = -1;
  ed.lastSavedAt = job.updated_at ? job.updated_at * 1000 : null;
  setDirty(false);

  viewLibrary.hidden = true;
  viewEditor.hidden = false;
  history.replaceState(null, "", `#job/${jobId}`);

  const player = $("player");
  const isAudio = AUDIO_EXT.test(job.media_name || job.filename);
  player.classList.toggle("audio-only", isAudio);
  $("transport").hidden = !isAudio; // audio gets the custom transport bar
  const mediaUrl = `/api/jobs/${jobId}/media`;
  if (player.getAttribute("data-job") !== jobId) {
    player.setAttribute("data-job", jobId);
    player.src = mediaUrl;
    player.load(); // force the fetch even while visually hidden
  }

  renderEditorHeader();
  renderTrackBar();
  renderSegments();
  pollEditorIfNeeded();

  // Continue where the review left off: jump to the first pending caption.
  if (job.status === "done") {
    const pending = ed.segments.findIndex((s) => !s.reviewed);
    if (pending === -1 && ed.segments.length) {
      toast("All captions reviewed ✓");
    } else if (pending > 0) {
      seekTo(ed.segments[pending].start);
      setActive(pending, false);
      requestAnimationFrame(() => {
        const row = $("segments").children[pending];
        if (row) ensureRowVisible(row);
      });
    }
  }
}

function renderEditorHeader() {
  const job = ed.job;
  $("editor-filename").textContent = job.filename;
  const bits = [];
  if (job.duration) bits.push(fmtClock(job.duration));
  if (job.detected_language) bits.push(`language: ${job.detected_language.toUpperCase()}`);
  bits.push(job.model === "import" ? "imported subtitles" : `model: ${job.model}`);
  if (ed.segments.length) {
    const done = ed.segments.filter((s) => s.reviewed).length;
    bits.push(done === ed.segments.length
      ? `all ${done} reviewed ✓`
      : `${done}/${ed.segments.length} reviewed`);
  }
  $("editor-meta").textContent = bits.join(" · ");

  const busy = job.status === "processing" || job.status === "queued";
  $("editor-status").hidden = !busy && job.status !== "error";
  if (busy) {
    $("editor-status-text").textContent = job.message || "Working…";
    $("editor-progress").style.width = `${Math.round((job.progress || 0) * 100)}%`;
    $("cancel-btn").hidden = false;
    document.querySelector("#editor-status .spinner").style.display = "";
  } else if (job.status === "error") {
    $("editor-status-text").textContent = `Failed: ${job.error || "unknown error"}`;
    $("editor-progress").style.width = "0%";
    $("cancel-btn").hidden = true;
    document.querySelector("#editor-status .spinner").style.display = "none";
  }
}

function pollEditorIfNeeded() {
  clearTimeout(ed.pollTimer);
  const busy = ed.job && (ed.job.status === "processing" || ed.job.status === "queued");
  if (!busy || viewEditor.hidden) return;
  ed.pollTimer = setTimeout(async () => {
    if (!ed.jobId) return;
    try {
      const job = await api(`/api/jobs/${ed.jobId}`);
      // A slow response can land after the user switched jobs or views.
      if (job.id !== ed.jobId || viewEditor.hidden) return;
      ed.job = job;
      const tr = (job.tracks || []).find((t) => t.id === ed.trackId) || (job.tracks || [])[0];
      if (tr && tr.id !== ed.trackId) ed.trackId = tr.id;
      if (!ed.dirty && tr) ed.segments = tr.segments.map((s) => ({ ...s }));
      renderEditorHeader();
      renderTrackBar();
      renderSegments();
      if (job.status === "done") toast("Transcription complete ✓");
    } catch (_) { /* transient */ }
    pollEditorIfNeeded();
  }, 1500);
}

/* ---------------- phonetic typing (Latin → Kannada etc.) ---------------- */

const translitCache = new Map();
// Reverse index: any converted word → the full variant list it came from,
// so clicking a word later re-opens its spelling picker.
const wordVariants = new Map();
let translitWarned = false;
let translitTimer = null;
// Last conversion, so Backspace right after it restores the Latin word.
let lastConv = null; // { el, latin, converted, start }

function typingLang() {
  return $("typing-lang").value;
}

async function fetchTranslit(word, lang) {
  const key = `${lang}:${word.toLowerCase()}`;
  if (translitCache.has(key)) return translitCache.get(key);
  const res = await api("/api/transliterate", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ text: word, lang }),
  });
  const cands = res.candidates || [];
  translitCache.set(key, cands);
  for (const c of cands) wordVariants.set(c, cands);
  return cands;
}

/** Prefetch candidates for the word being typed so the Space-conversion
    is instant (the cache is warm by the time the word is finished). */
function prefetchTranslit(ta) {
  const lang = typingLang();
  if (!lang) return;
  clearTimeout(translitTimer);
  translitTimer = setTimeout(() => {
    const pos = ta.selectionStart;
    const m = ta.value.slice(0, pos).match(/([A-Za-z']+)$/);
    if (m && m[1].length >= 1) fetchTranslit(m[1], lang).catch(() => {});
  }, 120);
}

function applyConversion(ta, seg, wordStart, wordEnd, converted, latin, appendChar, cands) {
  const v = ta.value;
  ta.value = v.slice(0, wordStart) + converted + appendChar + v.slice(wordEnd);
  const caret = wordStart + converted.length + appendChar.length;
  ta.setSelectionRange(caret, caret);
  seg.text = ta.value;
  autosize(ta);
  setDirty(true);
  lastConv = { el: ta, latin, converted, start: wordStart };
  showSugg(ta, seg, wordStart, appendChar.length, cands || []);
}

/* ---- variant picker: ↑/↓ cycles the just-converted word's spellings ---- */

let sugg = null; // { el, seg, start, trail, cands, index, current }

function closeSugg() {
  const box = document.getElementById("sugg-box");
  if (box) box.remove();
  if (sugg) window.removeEventListener("scroll", closeSugg, true);
  sugg = null;
}

function pickSugg(k) {
  if (!sugg) return;
  const { el, seg, start, trail } = sugg;
  // The text may have changed under the popup (paste, cut, etc.) — never
  // splice a range that no longer holds the word we think it holds.
  if (el.value.slice(start, start + sugg.current.length) !== sugg.current) {
    closeSugg();
    return;
  }
  const cand = sugg.cands[k];
  const v = el.value;
  el.value = v.slice(0, start) + cand + v.slice(start + sugg.current.length);
  const caret = start + cand.length + trail;
  el.setSelectionRange(caret, caret);
  seg.text = el.value;
  autosize(el);
  setDirty(true);
  sugg.index = k;
  sugg.current = cand;
  // Backspace-revert should undo whichever variant is showing.
  if (lastConv && lastConv.el === el && lastConv.start === start) lastConv.converted = cand;
  const box = document.getElementById("sugg-box");
  if (box) box.querySelectorAll(".sugg-item").forEach((it, j) => it.classList.toggle("active", j === k));
}

/** Viewport coordinates of the character at `index` inside a textarea,
    via a hidden mirror element with identical text metrics. */
function caretCoords(ta, index) {
  const probe = document.createElement("div");
  const cs = getComputedStyle(ta);
  for (const p of ["fontFamily", "fontSize", "fontWeight", "fontStyle", "letterSpacing",
    "wordSpacing", "textIndent", "textTransform", "boxSizing", "paddingTop", "paddingRight",
    "paddingBottom", "paddingLeft", "borderTopWidth", "borderRightWidth", "borderBottomWidth",
    "borderLeftWidth", "lineHeight"]) {
    probe.style[p] = cs[p];
  }
  const r = ta.getBoundingClientRect();
  probe.style.position = "absolute";
  probe.style.left = "-9999px";
  probe.style.top = "0";
  probe.style.width = `${r.width}px`;
  probe.style.whiteSpace = "pre-wrap";
  probe.style.overflowWrap = "break-word";
  probe.style.visibility = "hidden";
  probe.textContent = ta.value.slice(0, index);
  const mark = document.createElement("span");
  mark.textContent = ta.value.slice(index, index + 1) || "​";
  probe.append(mark);
  document.body.append(probe);
  const lineH = mark.offsetHeight || parseFloat(cs.fontSize) * 1.4;
  const x = r.left + mark.offsetLeft - ta.scrollLeft;
  const y = r.top + mark.offsetTop - ta.scrollTop;
  probe.remove();
  return { x, y, bottom: y + lineH };
}

function showSugg(ta, seg, start, trail, cands, current) {
  closeSugg();
  if (cands.length < 2) return;
  const index = Math.max(0, cands.indexOf(current != null ? current : cands[0]));
  sugg = { el: ta, seg, start, trail, cands, index, current: cands[index] };
  const box = document.createElement("div");
  box.id = "sugg-box";
  box.className = "sugg-box";
  cands.forEach((c, k) => {
    const it = document.createElement("div");
    it.className = "sugg-item" + (k === index ? " active" : "");
    it.textContent = c;
    it.addEventListener("mousedown", (e) => { e.preventDefault(); pickSugg(k); closeSugg(); });
    box.append(it);
  });
  const hint = document.createElement("div");
  hint.className = "sugg-hint";
  hint.textContent = "↑↓ change spelling · Esc/keep typing";
  box.append(hint);
  document.body.append(box);
  // Anchor to the converted word itself, not the textarea corner.
  const at = caretCoords(ta, start);
  const bw = box.offsetWidth, bh = box.offsetHeight;
  const left = Math.max(8, Math.min(Math.round(at.x), window.innerWidth - bw - 8));
  let top = Math.round(at.bottom + 4);
  if (top + bh + 8 > window.innerHeight) top = Math.round(at.y - bh - 4); // flip above
  box.style.left = `${left + window.scrollX}px`;
  box.style.top = `${top + window.scrollY}px`;
  ta.addEventListener("blur", closeSugg, { once: true });
  window.addEventListener("scroll", closeSugg, true);
}

const TRIGGER_KEYS = new Set([" ", "Enter", ",", ".", "?", "!", ";", ":"]);

function handleTypingKeydown(e, ta, seg) {
  // Variant picker gets first claim on keys, whatever the language toggle says.
  if (sugg && sugg.el === ta) {
    if ((e.key === "ArrowDown" || e.key === "ArrowUp")
        && !e.shiftKey && !e.metaKey && !e.ctrlKey && !e.altKey) {
      e.preventDefault();
      const n = sugg.cands.length;
      pickSugg((sugg.index + (e.key === "ArrowDown" ? 1 : -1) + n) % n);
      return;
    }
    if (e.key === "Escape") { e.preventDefault(); closeSugg(); return; }
    // Everything else — including Enter — keeps the pick and falls through,
    // so the key still does its normal job (Enter must insert its newline).
    closeSugg();
  }

  const lang = typingLang();
  if (!lang) return;
  if (e.metaKey || e.ctrlKey || e.altKey) return;
  if (e.key === " " && e.shiftKey) return; // global play/pause shortcut

  // Backspace immediately after a conversion restores the Latin word.
  if (e.key === "Backspace" && lastConv && lastConv.el === ta) {
    const { latin, converted, start } = lastConv;
    const caret = ta.selectionStart;
    const after = ta.value.slice(start, start + converted.length);
    const trail = caret - (start + converted.length);
    if (after === converted && ta.selectionEnd === caret && trail >= 0 && trail <= 1) {
      e.preventDefault();
      const v = ta.value;
      ta.value = v.slice(0, start) + latin + v.slice(start + converted.length);
      const pos = start + latin.length + trail;
      ta.setSelectionRange(pos, pos);
      seg.text = ta.value;
      autosize(ta);
      setDirty(true);
      lastConv = null;
      return;
    }
  }
  if (!TRIGGER_KEYS.has(e.key)) {
    if (e.key.length === 1 || e.key === "Backspace") lastConv = null;
    return;
  }

  const pos = ta.selectionStart;
  if (pos !== ta.selectionEnd) return;
  const before = ta.value.slice(0, pos);
  const m = before.match(/([A-Za-z']+)$/);
  if (!m) { lastConv = null; return; }
  const word = m[1];
  const wordStart = pos - word.length;
  const appendChar = e.key === "Enter" ? "\n" : e.key;

  const key = `${lang}:${word.toLowerCase()}`;
  if (translitCache.has(key)) {
    const cands = translitCache.get(key);
    if (!cands.length || cands[0] === word) { lastConv = null; return; } // nothing useful — type on
    e.preventDefault();
    applyConversion(ta, seg, wordStart, pos, cands[0], word, appendChar, cands);
    return;
  }

  // Cache miss: NEVER hold the keystroke hostage — the trigger char types
  // natively right now, and when the response lands we splice the conversion
  // into the word's span (re-anchored, caret shifted by the length delta).
  const jobAtSend = ed.jobId;
  fetchTranslit(word, lang).then((cands) => {
    if (!cands.length || cands[0] === word) return;
    if (!ta.isConnected || ed.jobId !== jobAtSend) return;
    if (ta.value.slice(wordStart, pos) !== word) return; // text shifted — abandon
    const converted = cands[0];
    const delta = converted.length - word.length;
    const selS = ta.selectionStart, selE = ta.selectionEnd;
    const adj = (c) => (c >= pos ? c + delta
      : c > wordStart ? wordStart + converted.length : c);
    ta.value = ta.value.slice(0, wordStart) + converted + ta.value.slice(pos);
    ta.setSelectionRange(adj(selS), adj(selE));
    seg.text = ta.value;
    autosize(ta);
    setDirty(true);
    lastConv = { el: ta, latin: word, converted, start: wordStart };
    // Only surface the picker if the user is still right there.
    if (document.activeElement === ta
        && ta.selectionStart === wordStart + converted.length + 1) {
      showSugg(ta, seg, wordStart, 1, cands, converted);
    }
  }).catch((err) => {
    if (!translitWarned) {
      translitWarned = true;
      toast(`Phonetic typing unavailable: ${err.message}`);
    }
  });
}

const WORD_BREAK = /[\s.,?!;:"“”'()\[\]]/;

// Detect which Indic script a word is written in (Unicode block → lang code).
const SCRIPT_LANGS = [
  [/[ಀ-೿]/, "kn"], // Kannada
  [/[ऀ-ॿ]/, "hi"], // Devanagari
  [/[஀-௿]/, "ta"], // Tamil
  [/[ఀ-౿]/, "te"], // Telugu
  [/[ഀ-ൿ]/, "ml"], // Malayalam
];

function scriptLangOf(word) {
  for (const [re, lang] of SCRIPT_LANGS) if (re.test(word)) return lang;
  return null;
}

/** Clicking any word opens its spelling picker: session-converted words hit
    the local cache; other Indic words go through /api/variants (romanize →
    re-transliterate); English words offer conversion when a script is on. */
async function maybeShowVariantsAtCaret(ta, seg) {
  if (ta.selectionStart !== ta.selectionEnd) return;
  const v = ta.value;
  const pos = ta.selectionStart;
  let s = pos, e = pos;
  while (s > 0 && !WORD_BREAK.test(v[s - 1])) s--;
  while (e < v.length && !WORD_BREAK.test(v[e])) e++;
  if (e <= s) { closeSugg(); return; }
  const word = v.slice(s, e);

  const cached = wordVariants.get(word);
  if (cached && cached.includes(word)) {
    showSugg(ta, seg, s, 0, cached, word);
    return;
  }

  let cands = null;
  try {
    const scriptLang = scriptLangOf(word);
    if (scriptLang) {
      const res = await api("/api/variants", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ text: word, lang: scriptLang }),
      });
      cands = res.candidates || [];
    } else if (/^[A-Za-z']+$/.test(word) && typingLang()) {
      const forward = await fetchTranslit(word, typingLang());
      cands = [word, ...forward.filter((c) => c !== word)];
    } else {
      closeSugg();
      return;
    }
  } catch (_) {
    return; // offline etc. — just no popup
  }
  if (!cands || cands.length < 2) return;
  for (const c of cands) wordVariants.set(c, cands);
  // The click was a moment ago — only open if nothing moved underneath.
  if (ta.value.slice(s, e) !== word || document.activeElement !== ta) return;
  showSugg(ta, seg, s, 0, cands, word);
}

/* Caption-scoped playback: plays [seg.start, seg.end] through the shared
   player, auto-pausing at the caption's end. One clip can be armed at a time. */
const clip = { index: -1 };

function clearClip() {
  clip.index = -1;
}

function toggleClip(i) {
  const player = $("player");
  const seg = ed.segments[i];
  if (!seg) return;
  // Pause if this caption is the one audibly playing (clip or continuous).
  const playingRow = clip.index !== -1 ? clip.index : ed.activeIndex;
  if (playingRow === i && !player.paused) {
    player.pause();
    return;
  }
  clip.index = i;
  // Restart from the top unless we're paused mid-caption.
  if (player.currentTime < seg.start - 0.02 || player.currentTime >= seg.end - 0.02) {
    player.currentTime = seg.start;
  }
  player.play();
}

function updateMiniPlayer(t) {
  if (clip.index === -1) return;
  const seg = ed.segments[clip.index];
  const player = $("player");
  if (!seg) { clearClip(); return; }
  if (t >= seg.end - 0.02 && !player.paused) {
    player.pause();
    player.currentTime = seg.end;
  }
}

/* The playhead line is drawn on at most one trim bar at a time. */
let phIndex = -1;

function setPlayheadRow(index, t) {
  const rows = $("segments").children;
  if (phIndex !== -1 && phIndex !== index && rows[phIndex] && rows[phIndex]._trim) {
    rows[phIndex]._trim.hidePlayhead();
  }
  phIndex = index;
  if (index !== -1 && rows[index] && rows[index]._trim) rows[index]._trim.setPlayhead(t);
}

/* The ▶/⏸ glyph lives on whichever row is audibly playing — clicked clip,
   continuous playback, or skip-gaps auto-advance alike. */
let playBtnRow = -1;
let playBtnPlaying = null;

function setPlayButtons(index, playing) {
  // Called every frame — bail unless something actually changed.
  if (index === playBtnRow && playing === playBtnPlaying) return;
  const rows = $("segments").children;
  if (playBtnRow !== -1 && playBtnRow !== index) {
    const old = rows[playBtnRow] && rows[playBtnRow].querySelector(".seg-play");
    if (old) { old.innerHTML = ICONS.play; old.classList.remove("playing"); }
  }
  playBtnRow = index;
  playBtnPlaying = playing;
  if (index === -1) return;
  const btn = rows[index] && rows[index].querySelector(".seg-play");
  if (btn) {
    btn.innerHTML = playing ? ICONS.pause : ICONS.play;
    btn.classList.toggle("playing", playing);
  }
}

// While a trim bar is being dragged/scrubbed, the playhead stays on that
// row — its padded window overlaps neighbors, which used to steal the marker.
let trimDragRow = -1;

const SNAP = 0.08;      // snap distance (s) to the neighboring caption's edge
const MIN_LEN = 0.1;    // captions can't be dragged shorter than this
const TRIM_CTX = 0.6;   // grayed context shown beyond the reachable range (s)
const TRIM_REACH = 10;  // max reachable space shown per side per drag (s)

/** Trim bar: draggable start/end markers over the caption's neighborhood.
    Markers cannot cross into a neighboring caption (its territory is drawn
    striped/gray) — move the neighbor's marker first to free up space. The
    window auto-sizes to the actually-available space between neighbors. */
function buildTrim(seg, i, row, startIn, endIn, locked) {
  const el = document.createElement("div");
  el.className = "seg-trim" + (locked ? " locked" : "");
  el.title = locked
    ? "Reviewed — timing locked (click to seek)"
    : "Drag the purple markers to set start/end · click to seek · ⌥-drag slides this + all following captions · striped = neighboring caption's space";
  const blockL = document.createElement("div");
  const blockR = document.createElement("div");
  blockL.className = blockR.className = "trim-block";
  const sel = document.createElement("div");
  sel.className = "trim-sel";
  const hStart = document.createElement("div");
  const hEnd = document.createElement("div");
  hStart.className = hEnd.className = "trim-handle";
  hStart.title = "Drag: caption start"; hEnd.title = "Drag: caption end";
  const ph = document.createElement("div");
  ph.className = "trim-ph";
  ph.hidden = true;
  const tip = document.createElement("div");
  tip.className = "trim-tip";
  tip.hidden = true;
  el.append(blockL, blockR, sel, hStart, hEnd, ph, tip);

  // Free space is bounded by the neighbors — read them live so edits to the
  // rows above/below are respected immediately.
  const bounds = () => {
    const prev = ed.segments[i - 1], next = ed.segments[i + 1];
    const md = $("player").duration;
    return {
      aLo: prev ? prev.end : 0,
      aHi: next ? next.start
                : (isFinite(md) && md > seg.end ? md : seg.end + TRIM_REACH),
    };
  };

  let lo = 0, hi = 1;
  const computeWindow = () => {
    const { aLo, aHi } = bounds();
    lo = Math.max(0, Math.max(aLo - TRIM_CTX, seg.start - TRIM_REACH));
    hi = Math.min(aHi + TRIM_CTX, seg.end + TRIM_REACH);
    // Always keep the caption itself in frame, whatever the data looks like.
    lo = Math.min(lo, Math.max(0, seg.start - 0.15));
    hi = Math.max(hi, seg.end + 0.15);
    if (hi - lo < 0.3) hi = lo + 0.3;
  };
  const pctNum = (t) => ((t - lo) / (hi - lo)) * 100;
  const pct = (t) => `${pctNum(t).toFixed(3)}%`;
  const layout = () => {
    const { aLo, aHi } = bounds();
    sel.style.left = pct(seg.start);
    sel.style.width = `${Math.max(0, pctNum(seg.end) - pctNum(seg.start)).toFixed(3)}%`;
    hStart.style.left = pct(seg.start);
    hEnd.style.left = pct(seg.end);
    const lw = Math.max(0, Math.min(pctNum(aLo), 100));
    blockL.style.left = "0";
    blockL.style.width = `${lw.toFixed(3)}%`;
    const rs = Math.max(0, Math.min(pctNum(aHi), 100));
    blockR.style.left = `${rs.toFixed(3)}%`;
    blockR.style.width = `${(100 - rs).toFixed(3)}%`;
  };
  const refresh = () => { computeWindow(); layout(); };
  refresh();

  const timeAt = (clientX) => {
    const r = el.getBoundingClientRect();
    const f = Math.min(1, Math.max(0, (clientX - r.left) / r.width));
    return lo + f * (hi - lo);
  };
  const showTip = (t) => {
    tip.hidden = false;
    tip.textContent = fmtTime(t);
    tip.style.left = pct(Math.min(hi, Math.max(lo, t)));
  };

  let dragging = null; // "start" | "end" | "seek" | "ripple"
  let rippleOrig = null, rippleT0 = 0;
  const onDrag = (e) => {
    if (!dragging) return;
    if (e.buttons === 0) { endDrag(); return; } // released outside the bar
    let t = timeAt(e.clientX);
    const player = $("player");
    if (dragging === "seek") {
      player.currentTime = t;
      showTip(t);
      return;
    }
    if (dragging === "ripple") {
      // Slide this caption AND everything after it by the same delta,
      // preserving durations and gaps. Floor: previous caption's end / 0.
      const prevEnd = i > 0 ? ed.segments[i - 1].end : 0;
      const first = rippleOrig[0];
      let delta = t - rippleT0;
      const minDelta = Math.max(prevEnd - first.start, -first.start);
      if (delta < minDelta) delta = minDelta;
      for (const o of rippleOrig) {
        o.s.start = Math.round((o.start + delta) * 1000) / 1000;
        o.s.end = Math.round((o.end + delta) * 1000) / 1000;
      }
      startIn.value = fmtTime(seg.start);
      endIn.value = fmtTime(seg.end);
      setDirty(true);
      layout();
      tip.hidden = false;
      tip.textContent = `${delta >= 0 ? "+" : ""}${delta.toFixed(2)}s · ${rippleOrig.length} caption${rippleOrig.length === 1 ? "" : "s"}`;
      tip.style.left = pct(Math.min(hi, Math.max(lo, seg.start)));
      player.currentTime = seg.start;
      return;
    }
    if (dragging === "start") {
      const { aLo } = bounds();
      if (Math.abs(t - aLo) < SNAP) t = aLo;
      // Hard floor at the previous caption's end — no overlaps. To go
      // earlier, the user moves the previous caption's end marker first.
      t = Math.min(Math.max(t, Math.max(lo, aLo)), seg.end - MIN_LEN);
      seg.start = Math.round(t * 1000) / 1000;
      startIn.value = fmtTime(seg.start);
      startIn.classList.remove("invalid");
    } else {
      const { aHi } = bounds();
      if (Math.abs(t - aHi) < SNAP) t = aHi;
      t = Math.max(Math.min(t, Math.min(hi, aHi)), seg.start + MIN_LEN);
      seg.end = Math.round(t * 1000) / 1000;
      endIn.value = fmtTime(seg.end);
      endIn.classList.remove("invalid");
    }
    setDirty(true);
    layout();
    showTip(t);
    player.currentTime = t; // frame-accurate feedback while paused
  };
  const endDrag = () => {
    if (!dragging) return;
    const wasRipple = dragging === "ripple";
    dragging = null;
    trimDragRow = -1;
    rippleOrig = null;
    hStart.classList.remove("dragging");
    hEnd.classList.remove("dragging");
    tip.hidden = true;
    if (wasRipple) {
      renderSegments(); // every row's times and gray zones changed
      return;
    }
    refresh(); // re-center the window on the new bounds
    // Neighbors' gray zones depend on this caption's bounds — sync them.
    const rows = $("segments").children;
    for (const n of [i - 1, i + 1]) {
      if (rows[n] && rows[n]._trim) rows[n]._trim.refresh();
    }
  };
  el.addEventListener("pointerdown", (e) => {
    dragging = locked ? "seek"
      : e.altKey ? "ripple"
      : e.target === hStart ? "start" : e.target === hEnd ? "end" : "seek";
    trimDragRow = i;
    try { el.setPointerCapture(e.pointerId); } catch (_) { /* capture is best-effort */ }
    if (dragging !== "seek") {
      const player = $("player");
      if (!player.paused) player.pause(); // precise trimming fights live playback
      if (dragging === "ripple") {
        rippleT0 = timeAt(e.clientX);
        rippleOrig = ed.segments.slice(i).map((s) => ({ s, start: s.start, end: s.end }));
        hStart.classList.add("dragging");
        hEnd.classList.add("dragging");
      } else {
        (dragging === "start" ? hStart : hEnd).classList.add("dragging");
      }
    }
    onDrag(e);
    e.preventDefault();
  });
  el.addEventListener("pointermove", onDrag);
  el.addEventListener("pointerup", endDrag);
  el.addEventListener("pointercancel", endDrag);
  el.addEventListener("lostpointercapture", endDrag);

  row._trim = {
    refresh,
    setPlayhead(t) {
      if (t < lo || t > hi) { ph.hidden = true; return; }
      ph.hidden = false;
      ph.style.left = pct(t);
    },
    hidePlayhead() { ph.hidden = true; },
  };
  return el;
}

function renderSegments() {
  const wrap = $("segments");
  const readonly = ed.job.status === "processing" || ed.job.status === "queued";
  // The wipe/rebuild momentarily shrinks the document; any forced layout in
  // that window clamps window.scrollY to the short page (= jump to top).
  const scrollYBefore = window.scrollY;
  const autosizeQueue = [];
  wrap.innerHTML = "";
  ed.activeIndex = -1; // rebuilt DOM has no .active row; let timeupdate re-apply it
  clearClip();         // the row nodes the clip pointed at are gone
  phIndex = -1;
  playBtnRow = -1;
  playBtnPlaying = null;
  closeSugg();         // popup would otherwise point at removed textareas
  $("segments-empty").hidden = ed.segments.length > 0 || readonly;

  ed.segments.forEach((seg, i) => {
    const row = document.createElement("div");
    row.className = "seg-row";
    row.dataset.index = i;
    // A reviewed caption is locked: no edits of any kind until unmarked.
    const locked = readonly || !!seg.reviewed;

    // Left rail: reviewed-check on top, sequence number under it.
    const lead = document.createElement("div");
    lead.className = "seg-lead";
    const num = document.createElement("div");
    num.className = "seg-num";
    num.textContent = i + 1;
    num.title = `Caption #${i + 1}`;

    // Round play/pause (mirrors live playback), just left of the caption text.
    const playBtn = document.createElement("button");
    playBtn.className = "seg-play";
    playBtn.innerHTML = ICONS.play;
    playBtn.title = "Play this caption";
    playBtn.addEventListener("click", (e) => { e.stopPropagation(); toggleClip(i); });

    const check = document.createElement("button");
    check.className = "seg-check" + (seg.reviewed ? " done" : "");
    check.innerHTML = ICONS.check;
    check.title = seg.reviewed ? "Reviewed — click to unmark" : "Mark reviewed";
    check.disabled = readonly;
    if (seg.reviewed) row.classList.add("reviewed");
    check.addEventListener("click", (e) => {
      e.stopPropagation();
      seg.reviewed = !seg.reviewed;
      check.classList.toggle("done", seg.reviewed);
      row.classList.toggle("reviewed", seg.reviewed);
      setDirty(true);
      renderEditorHeader(); // keep the reviewed-count fresh
      renderSegments();     // re-render to lock/unlock the row's controls
    });
    lead.append(check, num);

    const times = document.createElement("div");
    times.className = "seg-times";
    const startIn = document.createElement("input");
    const endIn = document.createElement("input");
    startIn.value = fmtTime(seg.start);
    endIn.value = fmtTime(seg.end);
    startIn.title = "Start time"; endIn.title = "End time";
    for (const [input, key] of [[startIn, "start"], [endIn, "end"]]) {
      input.disabled = locked;
      input.addEventListener("change", () => {
        const v = parseTime(input.value);
        if (v == null) { input.classList.add("invalid"); return; }
        input.classList.remove("invalid");
        seg[key] = v;
        input.value = fmtTime(v);
        setDirty(true);
        // Typed times move this row's markers AND the neighbors' gray zones.
        const rows = $("segments").children;
        for (const n of [i - 1, i, i + 1]) {
          if (rows[n] && rows[n]._trim) rows[n]._trim.refresh();
        }
      });
    }
    times.append(startIn, endIn);

    const text = document.createElement("textarea");
    text.className = "seg-text";
    text.rows = 1;
    text.value = seg.text;
    text.disabled = readonly;
    text.readOnly = locked; // reviewed: text stays selectable but frozen
    if (!locked) {
      text.addEventListener("input", () => {
        seg.text = text.value;
        autosize(text);
        setDirty(true);
        prefetchTranslit(text);
        // A real user edit invalidates an open picker (its offsets are stale).
        // Picker/async writes assign .value directly and never fire `input`.
        if (sugg && sugg.el === text) closeSugg();
      });
      text.addEventListener("keydown", (e) => handleTypingKeydown(e, text, seg));
      text.addEventListener("click", () => maybeShowVariantsAtCaret(text, seg));
    }
    text.addEventListener("mousedown", () => { lastConv = null; });
    text.addEventListener("blur", () => { lastConv = null; });
    text.addEventListener("focus", () => setActive(i, false));

    const btns = document.createElement("div");
    btns.className = "seg-btns";
    btns.append(
      segBtn(ICONS.mergeUp, "Merge with previous", () => mergeWithPrev(i)),
      segBtn(ICONS.mergeDown, "Merge with next", () => mergeWithNext(i)),
      segBtn(ICONS.plus, "Insert caption after", () => insertAfter(i)),
      segBtn(ICONS.shift, "Shift this + all following captions earlier or later (or ⌥-drag the bar)", () => shiftFromHere(i)),
      segBtn(ICONS.x, "Delete caption", () => deleteSegment(i), "del"),
    );
    if (locked) btns.querySelectorAll("button").forEach((b) => { b.disabled = true; });

    row.append(lead, times, playBtn, text, btns);
    if (!readonly) row.append(buildTrim(seg, i, row, startIn, endIn, locked));
    row.addEventListener("click", (e) => {
      if (e.target === row || e.target === times) seekTo(seg.start);
    });
    wrap.append(row);
    autosizeQueue.push(text);
  });

  // Size textareas only after every row is in the DOM (full-height document),
  // then pin the scroll position back where the user had it.
  autosizeQueue.forEach(autosize);
  window.scrollTo(0, scrollYBefore);

  // Restore the active highlight in place, WITHOUT scrolling — a rebuild
  // (delete/merge/insert) used to reset the tracker, and the next playback
  // tick would "rediscover" the active row and yank the page to it.
  const t = $("player").currentTime;
  const activeNow = captionIndexAt(t);
  if (activeNow !== -1 && wrap.children[activeNow]) {
    ed.activeIndex = activeNow;
    wrap.children[activeNow].classList.add("active");
  }
}

function segBtn(iconSvg, title, fn, extra = "") {
  const b = document.createElement("button");
  b.className = `icon-btn ${extra}`;
  b.title = title;
  b.innerHTML = iconSvg;
  b.addEventListener("click", (e) => { e.stopPropagation(); fn(); });
  return b;
}

function autosize(textarea) {
  textarea.style.height = "auto";
  textarea.style.height = `${textarea.scrollHeight}px`;
}

function insertAfter(i) {
  const cur = ed.segments[i];
  const next = ed.segments[i + 1];
  const start = cur ? cur.end : 0;
  const end = next ? Math.min(start + 2, next.start) : start + 2;
  ed.segments.splice(i + 1, 0, { start, end: Math.max(end, start + 0.5), text: "" });
  setDirty(true);
  renderSegments();
  const rows = $("segments").children;
  if (rows[i + 1]) rows[i + 1].querySelector(".seg-text").focus();
}

const LOCKED_MSG = "Reviewed captions are locked — unmark the ✓ first";

/** Ripple shift with an exact value: this caption and all following ones. */
async function shiftFromHere(i) {
  const seg = ed.segments[i];
  if (!seg) return;
  if (seg.reviewed) { toast(LOCKED_MSG); return; }
  const count = ed.segments.length - i;
  const res = await uiDialog({
    title: `Shift captions #${i + 1}–${ed.segments.length}`,
    body: `Moves caption #${i + 1} and the ${count - 1} after it together, keeping all durations and gaps.\nFill in ONE of the two fields.`,
    fields: [
      { key: "seconds", label: "Shift by seconds (+ = later, − = earlier)", placeholder: "e.g. 1.5 or -2" },
      { key: "target", label: `…or move caption #${i + 1}'s start (now ${fmtTime(seg.start)}) to`, placeholder: "e.g. 02:13.500" },
    ],
    buttons: [
      { label: "Cancel", value: null },
      { label: "Shift", value: "shift", primary: true },
    ],
  });
  if (!res) return;
  const secRaw = res.fields.seconds.trim();
  const tgtRaw = res.fields.target.trim();
  let delta;
  if (tgtRaw) {
    const target = parseTime(tgtRaw);
    if (target == null) { toast("Couldn't read that timestamp — try MM:SS.mmm"); return; }
    delta = target - seg.start;
  } else if (secRaw) {
    delta = Number(secRaw.replace(",", "."));
    if (!isFinite(delta)) { toast("That's not a number"); return; }
  } else {
    return;
  }
  if (Math.abs(delta) < 0.0005) return;
  const prevEnd = i > 0 ? ed.segments[i - 1].end : 0;
  const minDelta = Math.max(prevEnd - seg.start, -seg.start);
  if (delta < minDelta - 1e-9) {
    toast(`Can shift left by at most ${Math.abs(minDelta).toFixed(2)}s here (blocked by ${i > 0 ? "the previous caption" : "0:00"})`);
    return;
  }
  for (let k = i; k < ed.segments.length; k++) {
    ed.segments[k].start = Math.round((ed.segments[k].start + delta) * 1000) / 1000;
    ed.segments[k].end = Math.round((ed.segments[k].end + delta) * 1000) / 1000;
  }
  setDirty(true);
  renderSegments();
  toast(`Shifted ${count} caption${count === 1 ? "" : "s"} by ${delta > 0 ? "+" : ""}${delta.toFixed(2)}s`);
}

function mergeWithPrev(i) {
  const prev = ed.segments[i - 1], cur = ed.segments[i];
  if (!prev) { toast("No caption above to merge with"); return; }
  if (prev.reviewed || cur.reviewed) { toast(LOCKED_MSG); return; }
  prev.text = `${prev.text.trim()} ${cur.text.trim()}`.trim();
  prev.end = cur.end;
  prev.reviewed = prev.reviewed && cur.reviewed;
  ed.segments.splice(i, 1);
  setDirty(true);
  renderSegments();
}

function mergeWithNext(i) {
  const cur = ed.segments[i], next = ed.segments[i + 1];
  if (!next) { toast("No caption below to merge with"); return; }
  if (cur.reviewed || next.reviewed) { toast(LOCKED_MSG); return; }
  cur.text = `${cur.text.trim()} ${next.text.trim()}`.trim();
  cur.end = next.end;
  cur.reviewed = cur.reviewed && next.reviewed;
  ed.segments.splice(i + 1, 1);
  setDirty(true);
  renderSegments();
}

function deleteSegment(i) {
  if (ed.segments[i] && ed.segments[i].reviewed) { toast(LOCKED_MSG); return; }
  ed.segments.splice(i, 1);
  setDirty(true);
  renderSegments();
}

async function saveSegments(silent = false) {
  if (!ed.jobId || !ed.dirty) return true;
  const bad = ed.segments.find((s) => s.end < s.start);
  if (bad) { toast(`A caption ends before it starts (${fmtTime(bad.start)})`); return false; }
  // Snapshot what we're saving and where — edits can land while the PUT is
  // in flight, and they must NOT have their dirty flag wiped by this save.
  const gen = ed.editGen;
  const jobIdAtSend = ed.jobId;
  const tidAtSend = ed.trackId;
  const payload = ed.segments.map(({ start, end, text, reviewed }) =>
    ({ start, end, text, reviewed: !!reviewed }));
  try {
    await api(`/api/jobs/${jobIdAtSend}/tracks/${tidAtSend}/segments`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ segments: payload }),
    });
    if (ed.jobId === jobIdAtSend && ed.job && ed.job.tracks) {
      const tr = ed.job.tracks.find((t) => t.id === tidAtSend);
      if (tr) tr.segments = payload; // cache exactly what the server now has
      ed.lastSavedAt = Date.now();
    }
    if (ed.jobId === jobIdAtSend && ed.trackId === tidAtSend && ed.editGen === gen) {
      setDirty(false);
      if (!silent) toast("Saved ✓");
    }
    // else: newer edits arrived mid-flight — leave dirty; their autosave
    // timer (or the caller's retry loop) flushes them.
    return true;
  } catch (err) {
    toast(`Save failed: ${err.message}`);
    return false;
  }
}

/** Flush edits until clean (bounded) — for leave/switch/copy flows where a
    keystroke can land while the previous save is still in flight. */
async function flushEdits() {
  for (let k = 0; k < 3 && ed.dirty; k++) {
    if (!(await saveSegments(true))) return false;
  }
  return !ed.dirty;
}

async function exportCaptions(format) {
  if (ed.dirty && !(await saveSegments())) return;
  if (!ed.segments.length) { toast("Nothing to export yet"); return; }
  const a = document.createElement("a");
  a.href = `/api/jobs/${ed.jobId}/export?format=${format}&track=${ed.trackId}`;
  a.download = "";
  document.body.append(a);
  a.click();
  a.remove();
}

/* ---------------- playback sync ---------------- */

function seekTo(sec) {
  const player = $("player");
  player.currentTime = Math.max(0, sec);
}

function togglePlayback() {
  const player = $("player");
  if (!player.getAttribute("src")) return;
  // Space is the global transport control: drop any caption-scoped auto-stop
  // so playback continues past the armed caption.
  clearClip();
  if (player.paused) player.play(); else player.pause();
}

function setActive(index, scroll) {
  if (index === ed.activeIndex) return;
  const rows = $("segments").children;
  if (rows[ed.activeIndex]) rows[ed.activeIndex].classList.remove("active");
  ed.activeIndex = index;
  const row = rows[index];
  if (row) {
    row.classList.add("active");
    if (scroll && $("follow-toggle").checked) ensureRowVisible(row);
  }
}

/* Follow-playback scrolling that keeps the page still: no scroll at all
   while the active row is comfortably in view (below the sticky player,
   above the fold). Only when it drifts out do we glide it up near the top,
   which then covers the next several captions without any page movement. */
function ensureRowVisible(row) {
  // Never yank the page (or the variant popup) out from under an edit.
  const ae = document.activeElement;
  if (ae && ae.classList && ae.classList.contains("seg-text")) return;
  const stickyBlock = document.querySelector(".editor-sticky");
  const topLimit = (stickyBlock ? stickyBlock.getBoundingClientRect().bottom : 0) + 8;
  const bottomLimit = window.innerHeight - 20;
  const r = row.getBoundingClientRect();
  if (r.top >= topLimit && r.bottom <= bottomLimit) return;
  const y = window.scrollY + r.top - topLimit - (bottomLimit - topLimit) * 0.12;
  window.scrollTo({ top: Math.max(0, y), behavior: "smooth" });
}

/** Earliest caption start after time t, or null. Scans all segments so it
    stays correct even when edited times are momentarily out of order. */
function nextCaptionStart(t) {
  let best = Infinity;
  for (const s of ed.segments) {
    if (s.start > t + 0.05 && s.start < best) best = s.start;
  }
  return isFinite(best) ? best : null;
}

function nextCaptionIndexAfter(t) {
  let best = -1, bestStart = Infinity;
  for (let i = 0; i < ed.segments.length; i++) {
    const s = ed.segments[i];
    if (s.start > t + 0.05 && s.start < bestStart) { bestStart = s.start; best = i; }
  }
  return best;
}

/** Caption containing time t; on overlapping captions the LATEST one wins
    (first-match used to light up the previous subtitle instead). */
function captionIndexAt(t) {
  let idx = -1;
  for (let i = 0; i < ed.segments.length; i++) {
    const s = ed.segments[i];
    if (s.start - 0.05 > t) break;
    if (t >= s.start - 0.05 && t < s.end) idx = i;
  }
  return idx;
}

/* One sync pass: playhead, active row, clip auto-stop, gap skipping.
   Driven at display refresh rate by requestAnimationFrame while playing
   (timeupdate only fires ~4×/s, which made the playhead visibly jump);
   while paused, seek events call it directly. */
function syncPlayback() {
  if (viewEditor.hidden) return;
  updateTransport();
  if (!ed.segments.length) return;
  const player = $("player");
  const t = player.currentTime;
  updateMiniPlayer(t);
  const idx = captionIndexAt(t);
  // Playhead row priority: the trim bar being dragged (its padding overlaps
  // neighbors' windows), then an armed clip, then the caption under the
  // playhead, then the upcoming caption (so the marker is visible in gaps).
  let liveRow;
  if (trimDragRow !== -1) liveRow = trimDragRow;
  else if (clip.index !== -1) liveRow = clip.index;
  else if (idx !== -1) liveRow = idx;
  else liveRow = nextCaptionIndexAfter(t);
  setPlayheadRow(liveRow, t);
  setPlayButtons(clip.index !== -1 ? clip.index : idx, !player.paused);
  if (idx !== -1) {
    setActive(idx, !player.paused);
  } else if (!player.paused && clip.index === -1 && $("skip-gaps-toggle").checked) {
    // Skip-gaps review mode: we're playing uncaptioned audio — jump ahead.
    // Gaps shorter than ~0.2s just play through (avoids seek stutter).
    const next = nextCaptionStart(t);
    if (next !== null && next - t > 0.2) player.currentTime = next;
  }
}

let rafId = null;

function rafStep() {
  rafId = null;
  syncPlayback();
  if (!$("player").paused) rafId = requestAnimationFrame(rafStep);
}

/* ---- custom audio transport ---- */

function fmtShort(sec) {
  if (!isFinite(sec)) return "–:––";
  const s = Math.floor(sec);
  const m = Math.floor(s / 60), h = Math.floor(m / 60);
  return h
    ? `${h}:${String(m % 60).padStart(2, "0")}:${String(s % 60).padStart(2, "0")}`
    : `${m}:${String(s % 60).padStart(2, "0")}`;
}

/* Runs every animation frame while playing — write to the DOM only when a
   value actually changed, or the constant SVG re-parsing makes the whole
   UI (and the play buttons especially) feel like it hangs. */
const tpState = { playing: null, time: "", dur: "", pct: "" };

function updateTransport() {
  if ($("transport").hidden) return;
  const player = $("player");
  const time = fmtShort(player.currentTime);
  if (time !== tpState.time) { tpState.time = time; $("tp-time").textContent = time; }
  const dur = fmtShort(player.duration);
  if (dur !== tpState.dur) { tpState.dur = dur; $("tp-dur").textContent = dur; }
  const f = isFinite(player.duration) && player.duration > 0
    ? Math.min(1, player.currentTime / player.duration) : 0;
  const pct = `${(f * 100).toFixed(2)}%`;
  if (pct !== tpState.pct) {
    tpState.pct = pct;
    $("tp-fill").style.width = pct;
    $("tp-knob").style.left = pct;
  }
  const playing = !player.paused;
  if (playing !== tpState.playing) {
    tpState.playing = playing;
    $("tp-play").innerHTML = playing ? ICONS.pause : ICONS.play;
  }
}

function setupTransport() {
  const player = $("player");
  $("tp-play").innerHTML = ICONS.play;
  $("tp-play").addEventListener("click", () => togglePlayback());

  const rate = $("tp-rate");
  const savedRate = localStorage.getItem("playRate") || "1";
  rate.value = savedRate;
  player.playbackRate = Number(savedRate);
  // Changing src can reset the rate — reapply once media is ready.
  player.addEventListener("loadedmetadata", () => {
    player.playbackRate = Number(rate.value);
    updateTransport();
  });
  rate.addEventListener("change", () => {
    player.playbackRate = Number(rate.value);
    localStorage.setItem("playRate", rate.value);
    rate.blur(); // give Space back to play/pause
  });

  const seek = $("tp-seek");
  let scrubbing = false;
  const seekFromEvent = (e) => {
    const r = seek.getBoundingClientRect();
    const f = Math.min(1, Math.max(0, (e.clientX - r.left) / r.width));
    if (isFinite(player.duration)) player.currentTime = f * player.duration;
    updateTransport();
  };
  seek.addEventListener("pointerdown", (e) => {
    scrubbing = true;
    try { seek.setPointerCapture(e.pointerId); } catch (_) { /* best-effort */ }
    seekFromEvent(e);
    e.preventDefault();
  });
  seek.addEventListener("pointermove", (e) => {
    if (!scrubbing) return;
    if (e.buttons === 0) { scrubbing = false; return; }
    seekFromEvent(e);
  });
  const stop = () => { scrubbing = false; };
  seek.addEventListener("pointerup", stop);
  seek.addEventListener("pointercancel", stop);
}

function setupPlayer() {
  const player = $("player");
  player.addEventListener("play", () => {
    if (rafId == null) rafId = requestAnimationFrame(rafStep);
  });
  player.addEventListener("pause", () => syncPlayback()); // flip ⏸ back to ▶
  // While paused, keep the playhead honest on seeks (row clicks, trim drags).
  player.addEventListener("seeked", () => { if (player.paused) syncPlayback(); });
  player.addEventListener("timeupdate", () => { if (player.paused) syncPlayback(); });
  player.addEventListener("error", () => {
    if (player.getAttribute("src")) toast("Could not load the media file");
  });
}

/* ---------------- wiring ---------------- */

function setupEditorControls() {
  const typingSel = $("typing-lang");
  typingSel.value = localStorage.getItem("typingLang") || "";
  if (typingSel.selectedIndex === -1) typingSel.value = "";
  const typingWrap = typingSel.closest(".typing-wrap");
  const reflectTyping = () => {
    if (typingWrap) typingWrap.classList.toggle("on", !!typingSel.value);
  };
  reflectTyping();
  typingSel.addEventListener("change", () => {
    localStorage.setItem("typingLang", typingSel.value);
    reflectTyping();
    typingSel.blur(); // give focus back so Space controls playback again
  });

  const autosave = $("autosave-toggle");
  autosave.checked = localStorage.getItem("autoSave") !== "off";
  autosave.addEventListener("change", () => {
    localStorage.setItem("autoSave", autosave.checked ? "on" : "off");
    if (autosave.checked && ed.dirty) scheduleAutosave();
    autosave.blur(); // hand focus back so Space controls playback
  });

  $("track-select").addEventListener("change", (e) => switchTrack(Number(e.target.value)));
  $("track-add-btn").addEventListener("click", addTrack);
  $("track-rename-btn").addEventListener("click", renameTrack);
  $("track-delete-btn").addEventListener("click", deleteTrack);

  $("back-btn").addEventListener("click", showLibrary);
  $("brand-home").addEventListener("click", () => { if (!viewEditor.hidden) showLibrary(); });
  $("rename-job-btn").addEventListener("click", renameJob);
  $("save-btn").addEventListener("click", () => saveSegments());
  setInterval(updateSaveState, 30000); // keep "Saved Xm ago" honest
  $("export-srt-btn").addEventListener("click", () => exportCaptions("srt"));
  $("export-vtt-btn").addEventListener("click", () => exportCaptions("vtt"));
  $("cancel-btn").addEventListener("click", async () => {
    if (!ed.jobId) return;
    try {
      await api(`/api/jobs/${ed.jobId}/cancel`, { method: "POST" });
      toast("Canceling…");
    } catch (err) { toast(err.message); }
  });

  document.addEventListener("keydown", (e) => {
    if (viewEditor.hidden) return;
    if ((e.metaKey || e.ctrlKey) && e.key === "s") {
      e.preventDefault();
      saveSegments();
      return;
    }
    // Space = play/pause wherever focus is, except plain Space while typing
    // in a text field (it must still insert a space); Shift+Space works there.
    if (e.code === "Space" && !e.metaKey && !e.ctrlKey && !e.altKey && !e.repeat) {
      const el = document.activeElement;
      const typing = el && (el.tagName === "TEXTAREA" ||
        (el.tagName === "INPUT" && !["range", "checkbox", "button", "file"].includes(el.type)));
      if (typing && !e.shiftKey) return;
      e.preventDefault();
      togglePlayback();
    }
  });

  window.addEventListener("beforeunload", (e) => {
    if (ed.dirty) { e.preventDefault(); e.returnValue = ""; }
  });
}

function init() {
  setupUpload();
  setupImport();
  setupPlayer();
  setupTransport();
  setupEditorControls();
  const m = location.hash.match(/^#job\/([a-f0-9]{32})$/);
  if (m) openEditor(m[1]); else refreshJobs();
}

init();
