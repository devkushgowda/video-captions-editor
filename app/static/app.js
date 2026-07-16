/* Subtitle Studio — frontend. No build step, no dependencies. */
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
  pencil: '<svg viewBox="0 0 16 16" width="13" height="13" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><path d="M11.3 2.4a1.7 1.7 0 012.4 2.4L5 13.5l-3.2.8.8-3.2 8.7-8.7z"/></svg>',
  trash: '<svg viewBox="0 0 16 16" width="13" height="13" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><path d="M2.5 4.5h11M6 4V2.8h4V4M4 4.5l.6 9a1 1 0 001 .9h4.8a1 1 0 001-.9l.6-9"/></svg>',
  system: '<svg viewBox="0 0 20 20" width="19" height="19" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linejoin="round"><rect x="2.5" y="3.5" width="15" height="10" rx="1.5"/><path d="M7 16.5h6M10 13.5v3"/></svg>',
  sun: '<svg viewBox="0 0 20 20" width="19" height="19" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"><circle cx="10" cy="10" r="3.5"/><path d="M10 2v2M10 16v2M2 10h2M16 10h2M4.3 4.3l1.4 1.4M14.3 14.3l1.4 1.4M15.7 4.3l-1.4 1.4M5.7 14.3l-1.4 1.4"/></svg>',
  moon: '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8z"/></svg>',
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

/* ---------------- library (projects) view ---------------- */

const VIDEO_EXT = /\.(mp4|mov|mkv|webm|avi|m4v)$/i;

async function refreshJobs() {
  let jobs;
  try { jobs = await api("/api/jobs"); } catch (e) { return; }
  const list = $("jobs-list");
  list.innerHTML = "";
  $("jobs-empty").hidden = jobs.length > 0;
  const count = $("jobs-count");
  if (count) count.textContent = jobs.length ? `${jobs.length} project${jobs.length === 1 ? "" : "s"}` : "";

  for (const job of jobs) {
    const card = document.createElement("div");
    card.className = "job-card";
    card.tabIndex = 0;
    card.addEventListener("click", () => openEditor(job.id));
    card.addEventListener("keydown", (e) => {
      if ((e.key === "Enter" || e.key === " ") && e.target === card) {
        e.preventDefault(); openEditor(job.id);
      }
    });

    const top = document.createElement("div");
    top.className = "job-card-top";
    const thumb = document.createElement("div");
    thumb.className = "job-thumb";
    thumb.innerHTML = VIDEO_EXT.test(job.media_name || job.filename) ? ICONS.video : ICONS.audio;

    const main = document.createElement("div");
    main.className = "job-main";
    const name = document.createElement("div");
    name.className = "job-name";
    name.textContent = job.filename;
    name.title = job.filename;
    const sub = document.createElement("div");
    sub.className = "job-sub";
    const bits = [`${job.segment_count} caption${job.segment_count === 1 ? "" : "s"}`];
    if (job.duration) bits.unshift(fmtClock(job.duration));
    bits.forEach((b, k) => {
      if (k) { const d = document.createElement("span"); d.className = "dot"; d.textContent = "·"; sub.append(d); }
      const span = document.createElement("span"); span.textContent = b; sub.append(span);
    });
    if (job.track_count > 1) {
      const badge = document.createElement("span");
      badge.className = "job-badge";
      badge.textContent = `${job.track_count} tracks`;
      sub.append(badge);
    }
    if (job.media_ref) {
      const b = document.createElement("span");
      b.className = "job-badge"; b.textContent = "linked";
      b.title = "Media referenced by path (not stored in the project)";
      sub.append(b);
    }
    main.append(name, sub);
    top.append(thumb, main);

    const actions = document.createElement("div");
    actions.className = "job-actions";
    const rename = document.createElement("button");
    rename.className = "icon-btn"; rename.setAttribute("data-tip", "Rename");
    rename.setAttribute("aria-label", "Rename"); rename.innerHTML = ICONS.pencil;
    rename.addEventListener("click", async (e) => {
      e.stopPropagation();
      const nm = await uiPrompt("Rename project", { label: "Project name", value: job.filename, okLabel: "Rename" });
      if (nm == null || !nm.trim() || nm.trim() === job.filename) return;
      try {
        await api(`/api/jobs/${job.id}`, {
          method: "PATCH", headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ name: nm.trim() }),
        });
        refreshJobs();
      } catch (err) { toast(`Rename failed: ${err.message}`); }
    });
    const del = document.createElement("button");
    del.className = "icon-btn del"; del.setAttribute("data-tip", "Delete");
    del.setAttribute("aria-label", "Delete"); del.innerHTML = ICONS.trash;
    del.addEventListener("click", async (e) => {
      e.stopPropagation();
      if (!(await uiConfirm(`Delete “${job.filename}”?`,
        "Removes the media file and all of its subtitle tracks.", "Delete", true))) return;
      try {
        await api(`/api/jobs/${job.id}`, { method: "DELETE" });
        refreshJobs();
      } catch (err) { toast(`Delete failed: ${err.message}`); }
    });
    actions.append(rename, del);

    card.append(top, actions);
    list.append(card);
  }
}

/** Create a project from either a media File (copied) or a mediaRef path
    (referenced in place), plus optional subtitle files, then open it. */
async function createProject(media, subs = [], mediaRef = null) {
  // Reachable from the editor (sidebar "+"), so protect unsaved edits first.
  if (!(await confirmLeaveEditor())) return;
  const label = mediaRef ? mediaRef.split("/").pop() : media.name;
  const inLibrary = !viewLibrary.hidden;
  const status = $("upload-status");
  if (inLibrary) {
    status.hidden = false;
    status.textContent = mediaRef
      ? `Referencing “${label}”…`
      : subs.length
        ? `Loading “${label}” with ${subs.length === 1 ? `“${subs[0].name}”` : `${subs.length} subtitle files`}…`
        : `Setting up “${label}”…`;
  }
  const form = new FormData();
  if (mediaRef) form.append("media_ref", mediaRef);
  else form.append("file", media);
  for (const s of subs) form.append("subtitle", s);
  try {
    const job = await api("/api/jobs", { method: "POST", body: form });
    status.hidden = true;
    await refreshJobs();
    openEditor(job.id);
  } catch (err) {
    status.hidden = true;
    toast(`Couldn't create project: ${err.message}`); // visible from any view
  }
}

function setupNewProject() {
  const dz = $("dropzone");
  const input = $("file-input");
  const openMediaPicker = () => input.click();
  dz.addEventListener("click", openMediaPicker);
  dz.addEventListener("keydown", (e) => {
    if (e.key === "Enter" || e.key === " ") { e.preventDefault(); openMediaPicker(); }
  });
  $("browse-btn").addEventListener("click", (e) => { e.stopPropagation(); openMediaPicker(); });
  input.addEventListener("change", () => {
    if (input.files.length) { createProject(input.files[0]); input.value = ""; }
  });
  ["dragover", "dragenter"].forEach((ev) =>
    dz.addEventListener(ev, (e) => { e.preventDefault(); dz.classList.add("dragover"); }));
  ["dragleave", "drop"].forEach((ev) =>
    dz.addEventListener(ev, (e) => { e.preventDefault(); dz.classList.remove("dragover"); }));
  dz.addEventListener("drop", (e) => {
    const file = e.dataTransfer.files && e.dataTransfer.files[0];
    if (file) createProject(file);
  });

  $("new-project-btn").addEventListener("click", openNewProjectDialog);
  $("nav-new").addEventListener("click", openNewProjectDialog);
}

/** New-project dialog: media (required) + optional subtitle files. */
function openNewProjectDialog() {
  const dlg = document.createElement("dialog");
  dlg.className = "modal";
  let media = null, subs = [];
  dlg.innerHTML =
    '<div class="modal-title">New project</div>' +
    '<div class="modal-body">Choose a media file to copy into the project, or reference a file on disk by its path (not copied — best for large videos). Add subtitle files, or leave empty to caption from scratch.</div>' +
    '<div class="np-pick"><button type="button" class="file-pick-btn" id="np-media-btn">Choose media…</button>' +
    '<span class="file-pick-name" id="np-media-name">copy into project</span></div>' +
    '<div class="np-or">or reference by path — not copied</div>' +
    '<input type="text" class="np-path" id="np-path" placeholder="/absolute/path/to/video.mov">' +
    '<div class="np-pick np-subs"><button type="button" class="file-pick-btn" id="np-sub-btn">Add subtitles…</button>' +
    '<span class="file-pick-name" id="np-sub-name">optional · .srt / .vtt</span></div>' +
    '<div class="modal-actions"><button type="button" class="ghost-btn" id="np-cancel">Cancel</button>' +
    '<button type="button" class="primary-btn" id="np-create" disabled>Create project</button></div>';
  document.body.append(dlg);

  const nameEl = dlg.querySelector("#np-media-name");
  const subEl = dlg.querySelector("#np-sub-name");
  const pathEl = dlg.querySelector("#np-path");
  const createBtn = dlg.querySelector("#np-create");
  const close = () => { if (dlg.open) dlg.close(); dlg.remove(); };
  const refresh = () => { createBtn.disabled = !media && !pathEl.value.trim(); };

  dlg.querySelector("#np-media-btn").addEventListener("click", async () => {
    const f = await pickFiles("audio/*,video/*,.mp3,.m4a,.wav,.aac,.flac,.ogg,.mp4,.mov,.mkv,.webm", false);
    if (f.length) { media = f[0]; nameEl.textContent = media.name; refresh(); }
  });
  pathEl.addEventListener("input", refresh);
  dlg.querySelector("#np-sub-btn").addEventListener("click", async () => {
    const f = await pickFiles(".srt,.vtt", true);
    subs = f;
    subEl.textContent = !subs.length ? "optional · .srt / .vtt"
      : subs.length === 1 ? subs[0].name : `${subs.length} files`;
  });
  dlg.querySelector("#np-cancel").addEventListener("click", close);
  createBtn.addEventListener("click", () => {
    const path = pathEl.value.trim();
    if (!media && !path) return;
    close();
    // A typed path takes precedence (reference mode); otherwise copy the file.
    createProject(path ? null : media, subs, path || null);
  });
  dlg.addEventListener("cancel", (e) => { e.preventDefault(); close(); });
  dlg.showModal();
}

function pickFiles(accept, multiple) {
  return new Promise((resolve) => {
    const inp = document.createElement("input");
    inp.type = "file"; inp.accept = accept; inp.multiple = multiple;
    inp.addEventListener("change", () => resolve([...inp.files]));
    inp.addEventListener("cancel", () => resolve([]));
    inp.click();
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
  activeIndex: -1,
  speech: null, // voiced regions [{start,end}] detected from the media, or null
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
  clearFocus();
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
      "A project needs at least one subtitle track. To remove this project entirely, go back to Projects and delete its card, or add another track first.",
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
    if (ed.dirty && ed.jobId) saveSegments(true);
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

/** Save-or-discard guard before leaving the current project. Returns false if
    the user cancels. Shared by every path that abandons the open editor. */
async function confirmLeaveEditor() {
  if (!ed.jobId || !ed.dirty) return true;
  if ($("autosave-toggle").checked) {
    if (!(await flushEdits())
        && !(await uiConfirm("Could not save your edits",
          "Leave anyway and discard them?", "Discard & leave", true))) return false;
  } else if (!(await uiConfirm("Unsaved caption edits",
      "Auto-save is off. Discard the changes on this track?", "Discard", true))) {
    return false;
  }
  clearTimeout(autosaveTimer);
  setDirty(false);
  return true;
}

async function showLibrary() {
  if (!(await confirmLeaveEditor())) return;
  clearTimeout(autosaveTimer);
  setDirty(false);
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

  ed.jobId = jobId;
  ed.job = job;
  ed.trackId = job.tracks && job.tracks.length ? job.tracks[0].id : null;
  const tr0 = activeTrack();
  ed.segments = (tr0 ? tr0.segments : []).map((s) => ({ ...s }));
  ed.activeIndex = -1;
  ed.lastSavedAt = job.updated_at ? job.updated_at * 1000 : null;
  applyProjectSettings(job); // restore this project's toggles/typing/speed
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

  // Voice detection powers smart caption insertion; runs in the background.
  ed.speech = null;
  detectSpeechForJob(jobId, mediaUrl);

  renderEditorHeader();
  renderTrackBar();
  renderSegments();

  // Continue where review left off: jump to the first not-yet-reviewed caption.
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

function renderEditorHeader() {
  const job = ed.job;
  $("editor-filename").textContent = job.filename;
  const bits = [];
  if (job.duration) bits.push(fmtClock(job.duration));
  bits.push(`${ed.segments.length} caption${ed.segments.length === 1 ? "" : "s"}`);
  if (ed.segments.length) {
    const done = ed.segments.filter((s) => s.reviewed).length;
    bits.push(done === ed.segments.length ? `all reviewed ✓` : `${done}/${ed.segments.length} reviewed`);
  }
  if (job.media_ref) bits.push("referenced file");
  $("editor-meta").textContent = bits.join(" · ");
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

/* Audition focus: when you work on a caption (its ▶ or its trim bar), playback
   flows FREELY through that caption's local timeline — from the previous
   caption's end to the next caption's start — with NO auto-stop at the marker
   and NO gap-skipping. Whole-video review (main player / Space elsewhere) keeps
   skip-gaps. Focus clears once the playhead leaves that window. */
let focus = null; // { lo, hi, index } or null

function clearFocus() { focus = null; }

/** The caption's own stretch of timeline, bounded by its neighbors. */
function captionFocusWindow(i) {
  const seg = ed.segments[i];
  const prev = ed.segments[i - 1], next = ed.segments[i + 1];
  const md = $("player").duration;
  let lo = prev ? prev.end : Math.max(0, seg.start - 3);
  let hi = next ? next.start : (isFinite(md) && md > seg.end ? md : seg.end + 3);
  return { lo: Math.min(lo, seg.start), hi: Math.max(hi, seg.end), index: i };
}

function toggleClip(i) {
  const player = $("player");
  const seg = ed.segments[i];
  if (!seg) return;
  if (playBtnRow === i && !player.paused) { player.pause(); return; } // pause the playing caption
  focus = captionFocusWindow(i);
  // Start from the caption's start unless we're already inside its window.
  if (player.currentTime < seg.start - 0.02 || player.currentTime >= seg.end - 0.02) {
    player.currentTime = seg.start;
  }
  player.play();
}

/** Audition a caption's window without forcing playback to its start (used
    when the user seeks on a trim bar and then presses Space). */
function focusCaption(i) { focus = captionFocusWindow(i); }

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

/* The ▶/⏸ glyph lives on whichever row is audibly playing — clicked ▶,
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
    : "Drag the markers to set start/end · double-click a green voice zone to snap · shift-click a voice zone to extend into it · click to seek · ⌥-drag slides this + all following · striped = neighbor's space";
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
  const speechLayer = document.createElement("div");
  speechLayer.className = "trim-speech";
  el.append(speechLayer, blockL, blockR, sel, hStart, hEnd, ph, tip);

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
  const drawSpeech = () => {
    speechLayer.innerHTML = "";
    if (!ed.speech) return;
    for (const r of ed.speech) {
      if (r.end <= lo || r.start >= hi) continue;
      const a = Math.max(r.start, lo), b = Math.min(r.end, hi);
      const m = document.createElement("div");
      m.className = "trim-voice";
      m.style.left = pct(a);
      m.style.width = `${Math.max(0, pctNum(b) - pctNum(a)).toFixed(3)}%`;
      speechLayer.append(m);
    }
  };
  const refresh = () => { computeWindow(); layout(); drawSpeech(); };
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
  // Grow the caption to include a voiced region (extends end, or start if the
  // region sits before the caption), clamped so it never overlaps a neighbor.
  const extendToRegion = (r) => {
    const { aLo, aHi } = bounds();
    const s = Math.max(Math.min(seg.start, r.start), aLo);
    const en = Math.min(Math.max(seg.end, r.end), aHi);
    if (en - s < MIN_LEN) return;
    seg.start = Math.round(s * 1000) / 1000;
    seg.end = Math.round(en * 1000) / 1000;
    startIn.value = fmtTime(seg.start); startIn.classList.remove("invalid");
    endIn.value = fmtTime(seg.end); endIn.classList.remove("invalid");
    setDirty(true);
    refresh();
    const rows = $("segments").children;
    for (const n of [i - 1, i + 1]) if (rows[n] && rows[n]._trim) rows[n]._trim.refresh();
    $("player").currentTime = seg.end;
  };

  el.addEventListener("pointerdown", (e) => {
    // Shift-click a green voice bar → extend the caption to include it.
    if (!locked && e.shiftKey && ed.speech) {
      const t = timeAt(e.clientX);
      const r = ed.speech.find((z) => t >= z.start - 0.03 && t <= z.end + 0.03);
      if (r) { extendToRegion(r); e.preventDefault(); return; }
    }
    dragging = locked ? "seek"
      : e.altKey ? "ripple"
      : e.target === hStart ? "start" : e.target === hEnd ? "end" : "seek";
    trimDragRow = i;
    // Seeking on a caption's bar = "I want to listen here" → free play in its
    // window (no gap-skipping) until the playhead leaves it.
    if (dragging === "seek") focusCaption(i);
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

  // Double-click a voiced (green) region → snap start/end to that region,
  // clamped so it never overlaps a neighbor.
  el.addEventListener("dblclick", (e) => {
    if (locked || !ed.speech) return;
    const t = timeAt(e.clientX);
    const r = ed.speech.find((z) => t >= z.start - 0.03 && t <= z.end + 0.03);
    if (!r) return;
    e.preventDefault();
    const { aLo, aHi } = bounds();
    const s = Math.max(r.start, aLo), en = Math.min(r.end, aHi);
    if (en - s < MIN_LEN) return;
    seg.start = Math.round(s * 1000) / 1000;
    seg.end = Math.round(en * 1000) / 1000;
    startIn.value = fmtTime(seg.start); startIn.classList.remove("invalid");
    endIn.value = fmtTime(seg.end); endIn.classList.remove("invalid");
    setDirty(true);
    refresh();
    const rows = $("segments").children;
    for (const n of [i - 1, i + 1]) if (rows[n] && rows[n]._trim) rows[n]._trim.refresh();
    $("player").currentTime = seg.start;
  });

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
  // The wipe/rebuild momentarily shrinks the document; any forced layout in
  // that window clamps window.scrollY to the short page (= jump to top).
  const scrollYBefore = window.scrollY;
  const autosizeQueue = [];
  wrap.innerHTML = "";
  ed.activeIndex = -1; // rebuilt DOM has no .active row; let timeupdate re-apply it
  clearFocus();         // reset audition focus; rebuilt rows carry no state
  phIndex = -1;
  playBtnRow = -1;
  playBtnPlaying = null;
  closeSugg();         // popup would otherwise point at removed textareas
  $("segments-empty").hidden = ed.segments.length > 0;
  $("add-below-btn").hidden = ed.segments.length === 0;
  updateExportButtons();

  ed.segments.forEach((seg, i) => {
    const row = document.createElement("div");
    row.className = "seg-row";
    row.dataset.index = i;
    // A reviewed caption is locked: no edits of any kind until unmarked.
    const locked = !!seg.reviewed;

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
    playBtn.setAttribute("data-tip", "Play caption");
    playBtn.setAttribute("aria-label", "Play caption");
    playBtn.addEventListener("click", (e) => { e.stopPropagation(); toggleClip(i); });

    const check = document.createElement("button");
    check.className = "seg-check" + (seg.reviewed ? " done" : "");
    check.innerHTML = ICONS.check;
    const checkTip = () => (seg.reviewed ? "Reviewed — click to unmark" : "Mark reviewed");
    check.setAttribute("aria-label", checkTip());
    check.setAttribute("data-tip", checkTip());
    if (seg.reviewed) row.classList.add("reviewed");
    check.addEventListener("click", (e) => {
      e.stopPropagation();
      seg.reviewed = !seg.reviewed;
      check.classList.toggle("done", seg.reviewed);
      check.setAttribute("data-tip", checkTip());
      check.setAttribute("aria-label", checkTip());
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
    text.placeholder = "Type caption here…";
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
      segBtn(ICONS.shift, "Shift this + all after", () => shiftFromHere(i)),
      segBtn(ICONS.x, "Delete caption", () => deleteSegment(i), "del"),
    );
    if (locked) btns.querySelectorAll("button").forEach((b) => { b.disabled = true; });

    row.append(lead, times, playBtn, text, btns);
    row.append(buildTrim(seg, i, row, startIn, endIn, locked));
    row.addEventListener("click", (e) => {
      if (e.target === row || e.target === times) { focusCaption(i); seekTo(seg.start); }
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

function segBtn(iconSvg, tip, fn, extra = "") {
  const b = document.createElement("button");
  b.className = `icon-btn ${extra}`;
  b.setAttribute("data-tip", tip);
  b.setAttribute("aria-label", tip);
  b.innerHTML = iconSvg;
  b.addEventListener("click", (e) => { e.stopPropagation(); fn(); });
  return b;
}

function autosize(textarea) {
  textarea.style.height = "auto";
  textarea.style.height = `${textarea.scrollHeight}px`;
}

const round3 = (x) => Math.round(x * 1000) / 1000;

function insertAfter(i) {
  const cur = ed.segments[i];
  const next = ed.segments[i + 1];
  const base = cur ? cur.end : 0;
  let start = base;
  let end = next ? Math.min(base + 2, next.start) : base + 2;
  // Snap to the next voiced region if one fits before the following caption.
  const r = speechForInsert(base);
  if (r) {
    const rs = Math.max(r.start, base);
    const re = next ? Math.min(r.end, next.start) : r.end;
    if (re - rs >= 0.3) { start = rs; end = re; }
  }
  ed.segments.splice(i + 1, 0, { start: round3(start), end: round3(Math.max(end, start + 0.5)), text: "" });
  setDirty(true);
  renderSegments();
  const rows = $("segments").children;
  if (rows[i + 1]) rows[i + 1].querySelector(".seg-text").focus();
}

/** Append a caption after the last one (snaps to the next voiced region). */
function addCaptionBelow() {
  if (!ed.segments.length) { addFirstCaption(); return; }
  insertAfter(ed.segments.length - 1);
}

/** First caption on an empty track — snapped to the voiced region at the
    playhead if voice detection found one, else a 2s span at the playhead. */
function addFirstCaption() {
  const player = $("player");
  const t = player.currentTime || 0;
  let start = t, end;
  const r = speechForInsert(t);
  if (r) { start = r.start; end = r.end; }
  else { const dur = player.duration; end = isFinite(dur) ? Math.min(t + 2, dur) : t + 2; }
  end = Math.max(end, start + 0.5);
  ed.segments.push({ start: round3(start), end: round3(end), text: "" });
  setDirty(true);
  renderSegments();
  const row = $("segments").children[0];
  if (row) row.querySelector(".seg-text").focus();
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

/** Enable exports only when the current track has captions; otherwise disable
    them and say why in the tooltip (kept hoverable so the tip shows). */
function updateExportButtons() {
  const empty = ed.segments.length === 0;
  const labels = { "export-srt-btn": "Export SubRip subtitles (.srt)", "export-vtt-btn": "Export WebVTT subtitles (.vtt)" };
  for (const id of Object.keys(labels)) {
    const b = $(id);
    if (!b) continue;
    b.classList.toggle("btn-disabled", empty);
    b.setAttribute("aria-disabled", empty ? "true" : "false");
    b.setAttribute("data-tip", empty ? "No captions in this track to export" : labels[id]);
  }
}

async function exportCaptions(format) {
  if (ed.segments.length === 0) return; // buttons are disabled; nothing to export
  if (ed.dirty && !(await saveSegments())) return;
  const a = document.createElement("a");
  a.href = `/api/jobs/${ed.jobId}/export?format=${format}&track=${ed.trackId}`;
  a.download = "";
  document.body.append(a);
  a.click();
  a.remove();
}

/* ---------------- voice-activity detection ----------------
   Decode the media once (Web Audio), build an energy envelope, and derive
   voiced regions. Used to auto-select start/end when inserting a caption and
   drawn faintly on trim bars. Pure client-side; no server, no dependencies. */

const speechCache = new Map(); // jobId -> intervals | null (null = unavailable)

function computeSpeech(audio) {
  const sr = audio.sampleRate;
  const data = audio.getChannelData(0);
  const frame = Math.max(1, Math.round(sr * 0.02)); // 20ms frames
  const n = Math.floor(data.length / frame);
  if (n < 2) return [];
  // Cap total sample reads (~4M) so the RMS pass never freezes the main
  // thread on long media — subsample within each frame by `stride`.
  const stride = Math.max(1, Math.floor(data.length / 4_000_000));
  const rms = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    let sum = 0, cnt = 0; const base = i * frame;
    for (let j = 0; j < frame; j += stride) { const v = data[base + j]; sum += v * v; cnt++; }
    rms[i] = Math.sqrt(sum / cnt);
  }
  const sorted = Float32Array.from(rms).sort();
  const pct = (p) => sorted[Math.min(sorted.length - 1, Math.floor(p * sorted.length))] || 0;
  const floor = pct(0.2), loud = pct(0.95);
  const thr = Math.max(floor + (loud - floor) * 0.15, floor * 1.8, 1e-4);
  const dt = frame / sr;
  const raw = [];
  let start = -1;
  for (let i = 0; i < n; i++) {
    const voiced = rms[i] > thr;
    if (voiced && start < 0) start = i;
    else if (!voiced && start >= 0) { raw.push([start * dt, i * dt]); start = -1; }
  }
  if (start >= 0) raw.push([start * dt, n * dt]);
  // Bridge short gaps between voiced runs, drop tiny blips, pad the edges.
  const bridged = [];
  for (const iv of raw) {
    const last = bridged[bridged.length - 1];
    if (last && iv[0] - last[1] < 0.2) last[1] = iv[1];
    else bridged.push([iv[0], iv[1]]);
  }
  const dur = audio.duration;
  return bridged
    .filter((iv) => iv[1] - iv[0] >= 0.12)
    .map((iv) => ({ start: Math.max(0, iv[0] - 0.08), end: Math.min(dur, iv[1] + 0.08) }));
}

const VAD_MAX_BYTES = 200 * 1024 * 1024; // skip huge media to avoid a memory spike

async function detectSpeechForJob(jobId, url) {
  // Cache hit: just set it — openEditor's renderSegments draws from ed.speech.
  if (speechCache.has(jobId)) { ed.speech = speechCache.get(jobId); return; }
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) { speechCache.set(jobId, null); return; }
  try {
    const resp = await fetch(url);
    // Bail before buffering the whole file into memory when it's very large.
    const len = Number(resp.headers.get("content-length") || 0);
    if (len > VAD_MAX_BYTES) {
      try { resp.body && resp.body.cancel(); } catch (_) { /* noop */ }
      speechCache.set(jobId, null);
      return;
    }
    const buf = await resp.arrayBuffer();
    const ctx = new AC();
    const audio = await ctx.decodeAudioData(buf);
    ctx.close();
    if (audio.duration > 2 * 3600) { speechCache.set(jobId, null); return; } // sanity cap
    const intervals = computeSpeech(audio);
    speechCache.set(jobId, intervals);
    if (ed.jobId === jobId) { ed.speech = intervals; redrawSpeech(); }
  } catch (_) {
    speechCache.set(jobId, null); // unsupported codec / decode failure — feature just off
  }
}

/** Region to use when inserting at time t: the one containing t, else the
    next voiced region starting at/after t. */
function speechForInsert(t) {
  if (!ed.speech || !ed.speech.length) return null;
  let containing = null, next = null;
  for (const r of ed.speech) {
    if (t >= r.start - 0.05 && t < r.end) containing = r;
    if (r.start >= t - 0.05 && (!next || r.start < next.start)) next = r;
  }
  return containing || next;
}

/** Repaint the voiced overlay on every trim bar (cheap; called after
    detection resolves). */
function redrawSpeech() {
  const rows = $("segments").children;
  for (const row of rows) if (row._trim) row._trim.refresh();
}

/* Burn the active caption over the video during playback. */
function updateCaptionOverlay(idx) {
  const ov = $("caption-overlay");
  if (!ov) return;
  const player = $("player");
  const seg = idx >= 0 ? ed.segments[idx] : null;
  const txt = seg ? seg.text.trim() : "";
  if (ov.textContent !== txt) ov.textContent = txt;
  ov.classList.toggle("show", !!txt && !player.classList.contains("audio-only"));
}

/* ---------------- playback sync ---------------- */

function seekTo(sec) {
  const player = $("player");
  player.currentTime = Math.max(0, sec);
}

function togglePlayback() {
  const player = $("player");
  if (!player.getAttribute("src")) return;
  // Preserve any audition focus so free play continues; syncPlayback clears
  // it once the playhead leaves the window.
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

/* One sync pass: playhead, active row, focus-aware gap skipping.
   Driven at display refresh rate by requestAnimationFrame while playing
   (timeupdate only fires ~4×/s, which made the playhead visibly jump);
   while paused, seek events call it directly. */
function syncPlayback() {
  if (viewEditor.hidden) return;
  updateTransport();
  if (!ed.segments.length) return;
  const player = $("player");
  const t = player.currentTime;
  const idx = captionIndexAt(t);
  updateCaptionOverlay(idx);
  // The audition focus ends once the playhead leaves that caption's window.
  if (focus && (t < focus.lo - 0.1 || t > focus.hi + 0.1)) focus = null;
  // Playhead row priority: a trim bar being dragged (its padding overlaps
  // neighbors' windows), then the caption under the playhead, then the
  // focused/upcoming caption (so the marker stays visible in a gap).
  let liveRow;
  if (trimDragRow !== -1) liveRow = trimDragRow;
  else if (idx !== -1) liveRow = idx;
  else if (focus) liveRow = focus.index;
  else liveRow = nextCaptionIndexAfter(t);
  setPlayheadRow(liveRow, t);
  setPlayButtons(idx !== -1 ? idx : (focus ? focus.index : -1), !player.paused);
  if (idx !== -1) {
    setActive(idx, !player.paused);
  } else if (!player.paused && !focus && $("skip-gaps-toggle").checked) {
    // Whole-video review: skip a genuine silent gap. Suppressed while
    // auditioning a caption (focus), so the user can hear its lead-in/tail.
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
    localStorage.setItem("playRate", rate.value); // default for new projects
    setSetting("rate", rate.value);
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

/* Per-project editor settings — persisted WITH the project on the server, so
   auto-save / follow / skip-gaps / typing-language / speed stick per project.
   Global localStorage holds the last-used value as the default for NEW projects. */
let settingsSaveTimer = null;

function setSetting(key, value) {
  if (!ed.job) return;
  ed.job.settings = ed.job.settings || {};
  if (ed.job.settings[key] === value) return;
  ed.job.settings[key] = value;
  const jobId = ed.jobId;
  clearTimeout(settingsSaveTimer);
  settingsSaveTimer = setTimeout(() => {
    if (!ed.job || ed.jobId !== jobId) return;
    api(`/api/jobs/${jobId}/settings`, {
      method: "PUT", headers: { "Content-Type": "application/json" },
      body: JSON.stringify(ed.job.settings),
    }).catch(() => {});
  }, 400);
}

function reflectTypingWrap() {
  const sel = $("typing-lang");
  const wrap = sel.closest(".typing-wrap");
  if (wrap) wrap.classList.toggle("on", !!sel.value);
}

/** Apply a project's saved settings on open, falling back to the global
    last-used defaults for a fresh project. */
function applyProjectSettings(job) {
  const s = (job && job.settings) || {};
  const has = (k) => Object.prototype.hasOwnProperty.call(s, k);
  $("autosave-toggle").checked = has("autosave") ? s.autosave : localStorage.getItem("autoSave") !== "off";
  $("follow-toggle").checked = has("follow") ? s.follow : localStorage.getItem("follow") !== "off";
  $("skip-gaps-toggle").checked = has("skipGaps") ? s.skipGaps : localStorage.getItem("skipGaps") !== "off";
  const tsel = $("typing-lang");
  tsel.value = has("typingLang") ? s.typingLang : (localStorage.getItem("typingLang") || "");
  if (tsel.selectedIndex === -1) tsel.value = "";
  reflectTypingWrap();
  const rsel = $("tp-rate");
  rsel.value = String(has("rate") ? s.rate : (localStorage.getItem("playRate") || "1"));
  if (rsel.selectedIndex === -1) rsel.value = "1";
  $("player").playbackRate = Number(rsel.value) || 1;
}

function setupEditorControls() {
  const typingSel = $("typing-lang");
  typingSel.value = localStorage.getItem("typingLang") || "";
  if (typingSel.selectedIndex === -1) typingSel.value = "";
  reflectTypingWrap();
  typingSel.addEventListener("change", () => {
    localStorage.setItem("typingLang", typingSel.value); // default for new projects
    setSetting("typingLang", typingSel.value);
    reflectTypingWrap();
    typingSel.blur(); // give focus back so Space controls playback again
  });

  const autosave = $("autosave-toggle");
  autosave.checked = localStorage.getItem("autoSave") !== "off";
  autosave.addEventListener("change", () => {
    localStorage.setItem("autoSave", autosave.checked ? "on" : "off");
    setSetting("autosave", autosave.checked);
    if (autosave.checked && ed.dirty) scheduleAutosave();
    autosave.blur(); // hand focus back so Space controls playback
  });

  const follow = $("follow-toggle");
  follow.addEventListener("change", () => {
    localStorage.setItem("follow", follow.checked ? "on" : "off");
    setSetting("follow", follow.checked);
    follow.blur();
  });
  const skip = $("skip-gaps-toggle");
  skip.addEventListener("change", () => {
    localStorage.setItem("skipGaps", skip.checked ? "on" : "off");
    setSetting("skipGaps", skip.checked);
    skip.blur();
  });

  $("track-select").addEventListener("change", (e) => switchTrack(Number(e.target.value)));
  $("track-add-btn").addEventListener("click", addTrack);
  $("track-rename-btn").addEventListener("click", renameTrack);
  $("track-delete-btn").addEventListener("click", deleteTrack);

  $("back-btn").addEventListener("click", showLibrary);
  $("rename-job-btn").addEventListener("click", renameJob);
  $("save-btn").addEventListener("click", () => saveSegments());
  setInterval(updateSaveState, 30000); // keep "Saved Xm ago" honest
  $("export-srt-btn").addEventListener("click", () => exportCaptions("srt"));
  $("export-vtt-btn").addEventListener("click", () => exportCaptions("vtt"));
  $("seg-empty-add").addEventListener("click", addFirstCaption);
  $("add-below-btn").addEventListener("click", addCaptionBelow);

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

/* ---------------- app shell: sidebar + theme ---------------- */

const THEME_ORDER = ["system", "light", "dark"];
const THEME_ICON = { system: () => ICONS.system, light: () => ICONS.sun, dark: () => ICONS.moon };
const THEME_LABEL = { system: "System", light: "Light", dark: "Dark" };

function applyTheme(t) {
  const root = document.documentElement;
  if (t === "light" || t === "dark") root.setAttribute("data-theme", t);
  else root.removeAttribute("data-theme");
  const btn = $("theme-btn");
  btn.innerHTML = THEME_ICON[t]();
  btn.setAttribute("data-tip", `Theme: ${THEME_LABEL[t]}`);
}

function setupShell() {
  const home = () => { if (!viewEditor.hidden) showLibrary(); };
  $("brand-home").addEventListener("click", home);
  $("brand-home").addEventListener("keydown", (e) => {
    if (e.key === "Enter" || e.key === " ") { e.preventDefault(); home(); }
  });
  $("nav-projects").addEventListener("click", home);
  $("about-btn").addEventListener("click", () => {
    uiConfirm("Subtitle Studio",
      "A local subtitle editor. Import SRT/VTT or caption from scratch, edit against the media with multi-track review, ripple-shift timing, and phonetic Indic typing, then export SRT or VTT.\n\nEverything runs on this machine — only optional phonetic-typing lookups reach the internet.",
      "Close");
  });

  let t = localStorage.getItem("theme");
  if (!THEME_ORDER.includes(t)) t = "system";
  applyTheme(t);
  $("theme-btn").addEventListener("click", () => {
    t = THEME_ORDER[(THEME_ORDER.indexOf(t) + 1) % THEME_ORDER.length];
    localStorage.setItem("theme", t);
    applyTheme(t);
  });
}

function init() {
  setupShell();
  setupNewProject();
  setupPlayer();
  setupTransport();
  setupEditorControls();
  const m = location.hash.match(/^#job\/([a-f0-9]{32})$/);
  if (m) openEditor(m[1]); else refreshJobs();
}

init();
