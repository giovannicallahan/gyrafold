/* Gyrafold notes: a private note per atlas structure, saved on this device.
   Fills #notes-mount (when the page has one) for the structure the atlas reports
   through the "gyrafold:structure" event or window.GyrafoldAtlas.current().
   Saved key neuroapp.notes.v1:
     {"version":1,"notes":{"<structure id>":{"title":"...","text":"...","updated":"ISO date"}}}
   No network calls. Notes never leave the device. */
(function () {
  "use strict";

  var KEY = "neuroapp.notes.v1";
  var EVENT = "gyrafold:structure";
  var MAX = 5000;
  var DEBOUNCE = 400;
  var HAS = Object.prototype.hasOwnProperty;

  /* ── Pure logic (no DOM) ── */

  function emptyStore() { return { version: 1, notes: {} }; }

  function okId(id) {
    return typeof id === "string" && id !== "" && id !== "__proto__";
  }

  // Read a stored string into a clean store. Anything odd gives an empty store.
  function parse(raw) {
    var store = emptyStore();
    if (typeof raw !== "string" || !raw) return store;
    var data;
    try { data = JSON.parse(raw); } catch (e) { return store; }
    if (!data || typeof data !== "object" || data.version !== 1) return store;
    var src = data.notes;
    if (!src || typeof src !== "object" || Array.isArray(src)) return store;
    Object.keys(src).forEach(function (id) {
      var n = src[id];
      if (!okId(id) || !n || typeof n !== "object" || typeof n.text !== "string" || !n.text) return;
      store.notes[id] = {
        title: typeof n.title === "string" ? n.title : id,
        text: n.text.slice(0, MAX),
        updated: typeof n.updated === "string" ? n.updated : ""
      };
    });
    return store;
  }

  function serialize(store) { return JSON.stringify(store); }

  // Save text for a structure. Empty text drops the entry. Returns the text kept.
  function setNote(store, id, title, text, iso) {
    if (!okId(id)) return "";
    var t = String(text == null ? "" : text).slice(0, MAX);
    if (t === "") {
      if (HAS.call(store.notes, id)) delete store.notes[id];
      return "";
    }
    store.notes[id] = { title: String(title || id), text: t, updated: iso || "" };
    return t;
  }

  function removeNote(store, id) {
    if (HAS.call(store.notes, id)) { delete store.notes[id]; return true; }
    return false;
  }

  function getText(store, id) {
    return okId(id) && HAS.call(store.notes, id) ? store.notes[id].text : "";
  }

  function count(store) { return Object.keys(store.notes).length; }

  // One heading per structure, sorted by title.
  function exportText(store) {
    var ids = Object.keys(store.notes).sort(function (a, b) {
      var x = store.notes[a].title.toLowerCase(), y = store.notes[b].title.toLowerCase();
      return x < y ? -1 : x > y ? 1 : 0;
    });
    var out = ["My Gyrafold notes", "Saved on this device. Exported from gyrafold.com.", ""];
    ids.forEach(function (id) {
      var n = store.notes[id];
      out.push(n.title);
      out.push(new Array(n.title.length + 1).join("-"));
      if (n.updated) out.push("Updated " + n.updated.slice(0, 10));
      out.push("");
      out.push(n.text);
      out.push("");
    });
    return out.join("\n");
  }

  var core = {
    KEY: KEY, MAX: MAX, parse: parse, serialize: serialize, setNote: setNote,
    removeNote: removeNote, getText: getText, count: count, exportText: exportText,
    emptyStore: emptyStore
  };
  if (typeof module !== "undefined" && module.exports) module.exports = core;
  if (typeof window === "undefined" || typeof document === "undefined") return;

  /* ── Storage (always in try/catch) ── */

  var store = emptyStore();
  var storageOk = true;

  function load() {
    try { store = parse(window.localStorage.getItem(KEY)); storageOk = true; }
    catch (e) { store = emptyStore(); storageOk = false; }
  }

  // Apply one change to a fresh read of the saved data, then write it back, so a save
  // in another tab is never overwritten by this tab's older copy. Returns true if written.
  // keepOnFail: on a failed write keep the change in memory (a save); otherwise drop it (a delete).
  function commit(change, keepOnFail) {
    var fresh = null;
    try { fresh = parse(window.localStorage.getItem(KEY)); } catch (e) { fresh = null; }
    var base = fresh || store;
    change(base);
    try {
      window.localStorage.setItem(KEY, serialize(base));
      store = base; storageOk = true;
    } catch (e) {
      storageOk = false;
      if (keepOnFail) store = base;
    }
    return storageOk;
  }

  /* ── Style ── */

  function addStyle() {
    if (document.getElementById("gf-notes-style")) return;
    var st = document.createElement("style");
    st.id = "gf-notes-style";
    st.textContent =
      ".gf-notes{margin:14px 0 4px;border:1px solid var(--border,rgba(148,163,209,.16));" +
      "border-radius:var(--radius-sm,10px);background:var(--surface,rgba(16,24,42,.72));color:var(--text,#e8ecf6)}" +
      ".gf-notes>summary{display:flex;align-items:center;min-height:44px;padding:0 14px;cursor:pointer;" +
      "font-weight:600;font-size:.95rem;list-style:none}" +
      ".gf-notes>summary::-webkit-details-marker{display:none}" +
      ".gf-notes>summary::after{content:'+';margin-left:auto;color:var(--muted,#9aa5bd);font-weight:400}" +
      ".gf-notes[open]>summary::after{content:'\\2212'}" +
      ".gf-notes>summary:focus-visible,.gf-notes button:focus-visible,.gf-notes textarea:focus-visible{" +
      "outline:2px solid var(--cyan,#22d3ee);outline-offset:2px}" +
      ".gf-notes-body{padding:0 14px 14px}" +
      ".gf-notes label{display:block;margin:0 0 6px;color:var(--muted,#9aa5bd);font-size:.85rem}" +
      ".gf-notes textarea{box-sizing:border-box;display:block;width:100%;min-height:120px;resize:vertical;" +
      "padding:10px;border:1px solid var(--border,rgba(148,163,209,.16));border-radius:var(--radius-sm,10px);" +
      "background:var(--bg-1,#0b1120);color:var(--text,#e8ecf6);font:inherit;font-size:1rem;line-height:1.45}" +
      ".gf-notes-status{margin:6px 0 0;min-height:1.2em;color:var(--faint,#6b7590);font-size:.8rem}" +
      ".gf-notes-status.warn{color:var(--amber,#fbbf24)}" +
      ".gf-notes-actions{display:flex;flex-wrap:wrap;gap:8px;margin-top:8px}" +
      ".gf-notes-actions button{min-height:44px;padding:0 14px;border-radius:999px;" +
      "border:1px solid var(--border,rgba(148,163,209,.16));background:transparent;" +
      "color:var(--muted,#9aa5bd);font:inherit;font-size:.88rem;cursor:pointer}" +
      ".gf-notes-actions button:hover{color:var(--text,#e8ecf6);border-color:rgba(139,108,255,.55)}" +
      ".gf-notes-actions button.danger{color:var(--red,#f87171)}" +
      ".gf-notes-actions [hidden]{display:none}" +
      ".gf-notes-ask{flex-basis:100%;margin:0;color:var(--text,#e8ecf6);font-size:.88rem}";
    (document.head || document.documentElement).appendChild(st);
  }

  /* ── UI ── */

  var ui = null;          // { root, area, status, actions, ... } for the shown structure
  var shown = null;       // { id, title } of the structure the UI is bound to
  var timer = null;
  var dirty = false;      // typed text not yet saved
  var wasOpen = false;
  var asking = false;

  function getMount() { return document.getElementById("notes-mount"); }

  function clear(el) { while (el.firstChild) el.removeChild(el.firstChild); }

  function iso() { try { return new Date().toISOString(); } catch (e) { return ""; } }

  function setStatus(text, warn) {
    if (!ui) return;
    ui.status.textContent = text;
    ui.status.className = "gf-notes-status" + (warn ? " warn" : "");
  }

  function statusFor(id) {
    if (!storageOk) return "Could not save: this browser is blocking storage. Download your notes to keep them.";
    return getText(store, id) ? "Saved on this device" : "Notes are saved on this device only.";
  }

  function flush() {
    if (timer) { clearTimeout(timer); timer = null; }
    if (!dirty || !ui || !shown) return;
    dirty = false;
    var id = shown.id, title = shown.title, text = ui.area.value, when = iso();
    commit(function (s) { setNote(s, id, title, text, when); }, true);
    setStatus(statusFor(id), !storageOk);
    renderActions();
  }

  function onInput() {
    dirty = true;
    asking = false;
    setStatus("Saving...", false);
    renderActions();
    if (timer) clearTimeout(timer);
    timer = setTimeout(flush, DEBOUNCE);
  }

  function download() {
    flush();
    if (!count(store)) return;
    var url = null;
    try {
      var blob = new Blob([exportText(store)], { type: "text/plain;charset=utf-8" });
      url = URL.createObjectURL(blob);
      var a = document.createElement("a");
      a.href = url;
      a.download = "gyrafold-notes.txt";
      a.style.display = "none";
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
    } catch (e) {
      setStatus("Could not create the download in this browser.", true);
    }
    if (url) setTimeout(function () { try { URL.revokeObjectURL(url); } catch (e) { /* ignore */ } }, 4000);
  }

  function doDelete() {
    if (!shown) return;
    if (timer) { clearTimeout(timer); timer = null; }
    dirty = false;
    var id = shown.id, before = ui.area.value;
    var ok = commit(function (s) { removeNote(s, id); }, false);
    asking = false;
    if (ok) {
      ui.area.value = "";
      setStatus("Note deleted.", false);
    } else {
      ui.area.value = getText(store, id) || before;   // the note is still saved: put it back
      setStatus("Could not delete: this browser is blocking storage. The note is still here.", true);
    }
    renderActions();
    try { ui.area.focus(); } catch (e) { /* ignore */ }
  }

  function btn(label, cls, fn) {
    var b = document.createElement("button");
    b.type = "button";
    b.textContent = label;
    if (cls) b.className = cls;
    b.addEventListener("click", fn);
    return b;
  }

  // The buttons stay mounted; only their visibility changes, so a click that starts a
  // blur-and-save is not lost and keyboard focus stays where it is.
  function renderActions() {
    if (!ui) return;
    var hasNote = !!(getText(store, shown.id) || ui.area.value);
    ui.ask.hidden = !asking;
    ui.yes.hidden = !asking;
    ui.keep.hidden = !asking;
    ui.del.hidden = asking || !hasNote;
    ui.dl.hidden = asking || !(count(store) || ui.area.value);
    var ae = document.activeElement;
    if (asking && ae !== ui.yes && ae !== ui.keep) { try { ui.yes.focus(); } catch (e) { /* ignore */ } }
    else if (!asking && ae && ui.actions.contains(ae) && ae.hidden) {
      try { (ui.del.hidden ? ui.area : ui.del).focus(); } catch (e) { /* ignore */ }
    }
  }

  function teardown(mount) {
    flush();
    if (ui && ui.root.parentNode) wasOpen = ui.root.open;
    if (mount) clear(mount);
    ui = null; shown = null; asking = false; dirty = false;
  }

  function build(mount, cur) {
    addStyle();
    clear(mount);
    var root = document.createElement("details");
    root.className = "gf-notes";
    if (wasOpen) root.open = true;
    var sum = document.createElement("summary");
    sum.textContent = "My notes";
    root.appendChild(sum);
    var body = document.createElement("div");
    body.className = "gf-notes-body";
    var area = document.createElement("textarea");
    area.id = "gf-notes-area";
    area.maxLength = MAX;
    area.rows = 5;
    area.value = getText(store, cur.id);
    area.addEventListener("input", onInput);
    area.addEventListener("blur", flush);
    var label = document.createElement("label");
    label.setAttribute("for", "gf-notes-area");
    label.textContent = "Your note on " + cur.title + " (private, stays on this device)";
    var status = document.createElement("p");
    status.className = "gf-notes-status";
    status.setAttribute("aria-live", "polite");
    var actions = document.createElement("div");
    actions.className = "gf-notes-actions";
    var ask = document.createElement("p");
    ask.className = "gf-notes-ask";
    ask.setAttribute("role", "alert");
    ask.textContent = "Delete this note? This cannot be undone.";
    var del = btn("Delete this note", "danger", function () { flush(); asking = true; renderActions(); });
    var yes = btn("Yes, delete", "danger", doDelete);
    var keep = btn("Keep it", "", function () { asking = false; renderActions(); try { del.focus(); } catch (e) { /* ignore */ } });
    var dl = btn("Download all notes", "", download);
    [ask, yes, keep, del, dl].forEach(function (el) { actions.appendChild(el); });
    body.appendChild(label); body.appendChild(area); body.appendChild(status); body.appendChild(actions);
    root.appendChild(body);
    root.addEventListener("toggle", function () { wasOpen = root.open; });
    mount.appendChild(root);
    ui = { root: root, area: area, status: status, actions: actions, ask: ask, yes: yes, keep: keep, del: del, dl: dl };
    shown = { id: cur.id, title: cur.title };
    setStatus(statusFor(cur.id), !storageOk);
    renderActions();
  }

  function normalize(d) {
    if (!d || typeof d !== "object" || d.id == null || d.id === "") return null;
    var id = String(d.id);
    if (!okId(id)) return null;
    return { id: id, title: d.title ? String(d.title) : id };
  }

  function currentFromAtlas() {
    try {
      if (window.GyrafoldAtlas && typeof window.GyrafoldAtlas.current === "function") {
        return normalize(window.GyrafoldAtlas.current());
      }
    } catch (e) { /* atlas not ready */ }
    return null;
  }

  // cur: a normalized structure, or null for "nothing selected"
  function show(cur) {
    var mount = getMount();
    if (!mount) return;
    if (!cur) { if (ui || mount.firstChild) teardown(mount); return; }
    if (ui && shown && shown.id === cur.id && mount.contains(ui.root)) {
      shown.title = cur.title;   // same structure: keep the text being typed
      return;
    }
    teardown(null);
    build(mount, cur);
  }

  function onStructure(e) {
    var d = e && e.detail;
    // the event carries the same object as current(); fall back to current() if it is empty
    var cur = d && d.id != null ? normalize(d) : currentFromAtlas();
    show(cur);
  }

  // The mount or the atlas may arrive late: look a few more times at load.
  // This only ever shows a structure; clearing happens on the event alone.
  var tries = 0;
  function refresh() {
    var cur = getMount() ? currentFromAtlas() : null;
    if (cur && !ui) show(cur);
    if (!(getMount() && window.GyrafoldAtlas) && tries++ < 20) setTimeout(refresh, 250);
  }

  function start() {
    load();
    window.addEventListener(EVENT, onStructure);
    window.addEventListener("pagehide", flush);
    window.addEventListener("storage", function (e) {
      if (e.key !== KEY && e.key !== null) return;
      load();
      if (ui && shown) {
        if (!dirty) {              // keep text being typed; its save merges into a fresh read
          ui.area.value = getText(store, shown.id);
          setStatus(statusFor(shown.id), !storageOk);
        }
        renderActions();
      }
    });
    refresh();
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", start);
  else start();
})();
