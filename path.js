/* Gyrafold path: "anatomy" or "cognition", saved on this device.
   No choice (missing or any other value) leaves every page exactly as it was.
   Exposes window.GyrafoldPath = { get(), set(path) }.
   On load and on every change it sets <html data-path> and, when a
   path is chosen, adds one small switch button: inside
   #path-switch-mount when the page has one (the atlas), else at the end of the nav.
   The path applied on this page is kept in `current`; storage is read only on
   load and on the storage event, so a failed write never leaves the switch stuck. */
(function () {
  "use strict";

  var KEY = "neuroapp.path.v1";
  var EVENT = "gyrafold:path";
  var PATHS = { anatomy: true, cognition: true };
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
  var sw = null;         // the switch button, when a path is chosen

  function findNav() {
    return document.querySelector("nav.modes") ||
      document.querySelector('nav[aria-label="Site navigation"]');
  }

  // call-to-action buttons (.btn) stay last, after the switch
  function isBtn(el) { return !!(el.classList && el.classList.contains("btn")); }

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

  // On Anatomy the Nervous system tab comes right after Whole brain; otherwise it sits just before Signal demo.
  function placeNervous(path) {
    if (!nav) return;
    var link = function (file) { return nav.querySelector('a[href="./' + file + '.html"]:not(.btn)'); };
    var tab = link("nervous"), brain = link("atlas-viewer"), demo = link("signal-demo");
    if (!tab || !brain || !demo) return;
    var before = path === "anatomy" ? brain.nextElementSibling : demo;
    if (before === tab || tab.nextElementSibling === before) return;
    var hadFocus = document.activeElement === tab;
    nav.insertBefore(tab, before);
    if (hadFocus) tab.focus({ preventScroll: true });
  }

  // Every menu shows the page you are on. These pages have no tab of their own in the shared menu,
  // so they get one here, on that page only.
  var OWN = { "brainstem": "Brainstem", "print": "Print", "privacy": "Privacy", "open-scan": "Open your scan" };
  function addOwnTab() {
    if (!nav || nav.querySelector('a[aria-current="page"]')) return;
    var file = (location.pathname.split("/").pop() || "").replace(/\.html$/, "");
    if (!OWN.hasOwnProperty(file)) return;
    var a = document.createElement("a");
    a.href = "./" + file + ".html";
    a.textContent = OWN[file];
    a.setAttribute("aria-current", "page");
    nav.appendChild(a);
  }

  // Where the menu is a swipe strip (neuron page on phones), start with the current tab in view.
  function showCurrent() {
    var tab = nav && nav.scrollWidth > nav.clientWidth && nav.querySelector('a[aria-current="page"]');
    if (!tab) return;
    var n = nav.getBoundingClientRect(), t = tab.getBoundingClientRect();
    nav.scrollLeft += t.left - n.left - (n.width - t.width) / 2;
  }

  function apply(next) {
    current = valid(next);
    var root = document.documentElement;
    if (current) root.dataset.path = current;
    else delete root.dataset.path;
    if (!started) return;   // the DOM pieces are set up in start()

    updateSwitch(current);
    placeNervous(current);
    showCurrent();
  }

  function start() {
    started = true;
    mount = document.getElementById("path-switch-mount");
    nav = findNav();
    addOwnTab();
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
