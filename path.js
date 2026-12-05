/* Gyrafold path: "anatomy" or "cognition", saved on this device.
   No choice (missing or any other value) leaves every page exactly as it was.
   Exposes window.GyrafoldPath = { get(), set(path) }.
   On load and on every change it sets <html data-path>, reorders the top nav
   links (never removing one, never moving Site home from first place) and,
   when a path is chosen, adds one small switch button: inside
   #path-switch-mount when the page has one (the atlas), else at the end of the nav.
   The path applied on this page is kept in `current`; storage is read only on
   load and on the storage event, so a failed write never leaves the switch stuck. */
(function () {
  "use strict";

  var KEY = "neuroapp.path.v1";
  var EVENT = "gyrafold:path";
  var PATHS = { anatomy: true, cognition: true };
  var LEAD = {
    anatomy: ["atlas", "nervous"],
    cognition: ["artificial", "neuron", "imaging"]
  };
  var LABEL = { anatomy: "Path: Anatomy", cognition: "Path: Cognition" };
  var OTHER = { anatomy: "cognition", cognition: "anatomy" };

  function valid(p) { return typeof p === "string" && PATHS.hasOwnProperty(p) ? p : null; }

  function read() {
    try { return valid(window.localStorage.getItem(KEY)); } catch (e) { return null; }
  }

  var current = read();   // source of truth for this page

  function get() { return current; }

  function set(path) {
    var p = valid(path);
    try {
      if (p) window.localStorage.setItem(KEY, p);
      else window.localStorage.removeItem(KEY);
    } catch (e) { /* storage blocked: still update this page */ }
    apply(p);
    try {
      window.dispatchEvent(new CustomEvent(EVENT, { detail: { path: p } }));
    } catch (e) { /* old browser: this page is already updated */ }
    return p;
  }

  window.GyrafoldPath = { get: get, set: set };

  /* ── Nav ── */
  var started = false;
  var nav = null;
  var mount = null;      // #path-switch-mount, when the page has one
  var original = null;   // the nav's own items in their first order
  var sw = null;         // the switch button, when a path is chosen

  function findNav() {
    return document.querySelector("nav.modes") ||
      document.querySelector('nav[aria-label="Site navigation"]');
  }

  function kind(el) {
    var href = (el.getAttribute && el.getAttribute("href")) || "";
    var file = href.split(/[?#]/)[0].replace(/^\.\//, "");
    var text = (el.textContent || "").trim();
    if (file === "index.html" || text === "Site home") return "home";
    if (file === "atlas-viewer.html") return "atlas";
    if (file === "nervous.html") return "nervous";
    if (file === "artificial.html") return "artificial";
    if (file === "neuron.html") return "neuron";
    if (file === "imaging.html") return "imaging";
    return "other";
  }

  // call-to-action buttons (.btn) never move: they keep their own slot
  function isBtn(el) { return !!(el.classList && el.classList.contains("btn")); }

  function desiredOrder(path) {
    if (!path) return original.slice();
    var lead = LEAD[path];
    var home = [], picked = [], rest = [];
    original.forEach(function (el) {
      if (isBtn(el)) return;
      var k = kind(el);
      if (k === "home") home.push(el);
      else if (lead.indexOf(k) !== -1) picked.push(el);
      else rest.push(el);
    });
    picked.sort(function (a, b) { return lead.indexOf(kind(a)) - lead.indexOf(kind(b)); });
    var movable = home.concat(picked, rest);
    var j = 0;
    return original.map(function (el) { return isBtn(el) ? el : movable[j++]; });
  }

  // where the switch goes in the nav: before the trailing run of .btn items
  function switchAnchor() {
    var anchor = null;
    for (var el = nav.lastElementChild; el; el = el.previousElementSibling) {
      if (el === sw) continue;
      if (!isBtn(el)) break;
      anchor = el;
    }
    return anchor;
  }

  function links() {
    var have = [];
    for (var i = 0; i < nav.children.length; i++) {
      if (nav.children[i] !== sw && original.indexOf(nav.children[i]) !== -1) have.push(nav.children[i]);
    }
    return have;
  }

  function reorder(path) {
    var want = desiredOrder(path);
    var focused = document.activeElement;
    var moved = false;
    for (var i = 0; i < want.length; i++) {
      var have = links();
      if (have[i] === want[i]) continue;
      // move only the node that is out of place, to just before the one now at its slot
      nav.insertBefore(want[i], have[i] || (sw && sw.parentNode === nav ? sw : null));
      if (want[i] === focused) moved = true;
    }
    if (moved && document.activeElement !== focused && focused && focused.focus) {
      try { focused.focus({ preventScroll: true }); } catch (e) { focused.focus(); }
    }
  }

  function addStyle() {
    if (document.getElementById("gf-path-style")) return;
    var st = document.createElement("style");
    st.id = "gf-path-style";
    st.textContent =
      ".gf-path-switch{display:inline-flex;align-items:center;justify-content:center;flex:none;" +
      "min-height:44px;margin:0;padding:0 12px;border-radius:999px;" +
      "border:1px solid var(--border,rgba(148,163,209,.16));background:transparent;" +
      "color:var(--muted,#9aa5bd);font:inherit;font-size:.84rem;font-weight:500;line-height:1.2;" +
      "white-space:nowrap;cursor:pointer;transition:color .15s,border-color .15s,background .15s}" +
      ".gf-path-switch:hover{color:var(--text,#e8ecf6);border-color:rgba(139,108,255,.55);background:rgba(139,108,255,.08)}" +
      ".nav-links .gf-path-switch{min-height:36px;padding:0 14px;font-size:.82rem}" +
      /* home page on phones: the nav shows only Open the atlas, and the path
         picker sits in the hero, so the switch is not needed there */
      "@media(max-width:760px){.nav-links .gf-path-switch{display:none}}";
    (document.head || document.documentElement).appendChild(st);
  }

  function updateSwitch(path) {
    var host = mount || nav;
    if (!path || !host) {
      if (sw && sw.parentNode) sw.parentNode.removeChild(sw);
      sw = null;
      return;
    }
    if (!sw) {
      addStyle();
      sw = document.createElement("button");
      sw.type = "button";
      sw.className = "gf-path-switch";
      sw.addEventListener("click", function () {
        if (current && OTHER[current]) set(OTHER[current]);
      });
    }
    var anchor = host === nav ? switchAnchor() : null;
    if (sw.parentNode !== host || sw.nextElementSibling !== anchor) {
      var hadFocus = document.activeElement === sw;
      host.insertBefore(sw, anchor);
      if (hadFocus && document.activeElement !== sw) sw.focus();
    }
    sw.textContent = LABEL[path];
    // starts with the visible text (WCAG 2.5.3 label in name)
    sw.setAttribute("aria-label", LABEL[path] + ". Switch to the " + OTHER[path] + " path");
  }

  function apply(next) {
    current = valid(next);
    var root = document.documentElement;
    if (current) root.dataset.path = current;
    else delete root.dataset.path;
    if (!started) return;   // the DOM pieces are set up in start()

    updateSwitch(current);
    if (nav) reorder(current);
  }

  function start() {
    started = true;
    mount = document.getElementById("path-switch-mount");
    nav = findNav();
    if (nav) {
      original = [];
      for (var i = 0; i < nav.children.length; i++) original.push(nav.children[i]);
    }
    apply(current);
  }

  // set data-path at once so page styles can use it before first paint
  apply(current);

  // Another tab changed the path. Registered now, not in start(), so it runs
  // before any page script's own storage listener; it then announces the new
  // path with the same change event, so page widgets never read a stale value.
  window.addEventListener("storage", function (e) {
    if (e.key !== KEY && e.key !== null) return;
    var next = read();
    if (next === current) return;
    apply(next);
    try {
      window.dispatchEvent(new CustomEvent(EVENT, { detail: { path: next } }));
    } catch (err) { /* old browser: this page is already updated */ }
  });

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", start);
  else start();
})();
