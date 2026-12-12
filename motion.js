/* Gyrafold motion (styles in motion.css), loaded in the <head> of every page.
   Page to page: the browser runs the transition; this only quietly ends one it had to abort.
   Liquid tabs: One pill per tab bar slides to the chosen tab, stretching across
   the gap and then pulling in, and the newly shown panel opens out from under that tab. Works on any
   [role="tablist"] / [role="tabpanel"] on the page, whatever script switches them; pages keep their own
   tab logic. The pill copies the selected tab's own look, so each page and both colour paths keep theirs.
   Reduced motion: the pill moves at once and panels appear without animation. */
(function () {
  "use strict";
  // a page shown in the background can abort its view transition; that is not an error worth reporting
  function quiet(e) { var vt = e.viewTransition; if (!vt) return; ["ready", "finished", "updateCallbackDone"].forEach(function (k) { if (vt[k] && vt[k].catch) vt[k].catch(function () {}); }); }
  window.addEventListener("pageswap", quiet);
  window.addEventListener("pagereveal", quiet);
  if (!window.MutationObserver) return;
  var mq = window.matchMedia ? window.matchMedia("(prefers-reduced-motion: reduce)") : { matches: false };
  var PROPS = ["backgroundColor", "backgroundImage", "borderTopWidth", "borderRightWidth", "borderBottomWidth", "borderLeftWidth",
    "borderTopStyle", "borderRightStyle", "borderBottomStyle", "borderLeftStyle", "borderTopColor",
    "borderRightColor", "borderBottomColor", "borderLeftColor", "borderRadius", "boxShadow"];
  var bars = [];

  function selected(list) { return list.querySelector(':scope > [role="tab"][aria-selected="true"]'); }
  function rect(tab) { return { l: tab.offsetLeft, t: tab.offsetTop, w: tab.offsetWidth, h: tab.offsetHeight }; }
  function copyLook(bar) {
    var tab = selected(bar.list);
    if (!tab) return;
    bar.list.classList.remove("tfx");                       // read the tab's own selected look
    var cs = getComputedStyle(tab);
    for (var i = 0; i < PROPS.length; i++) bar.blob.style[PROPS[i]] = cs[PROPS[i]];
    bar.list.classList.add("tfx");
  }
  function place(bar, r) {
    var s = bar.blob.style;
    s.transform = "translate(" + r.l + "px," + r.t + "px)"; s.width = r.w + "px"; s.height = r.h + "px";
    bar.at = r;
  }
  function setup(list) {
    for (var i = 0; i < bars.length; i++) if (bars[i].list === list) return bars[i];
    if (!selected(list)) return null;
    if (getComputedStyle(list).position === "static") list.style.position = "relative";   // the pill is placed inside the bar
    var blob = document.createElement("span");
    blob.className = "tab-blob"; blob.setAttribute("aria-hidden", "true");
    list.insertBefore(blob, list.firstChild);
    var bar = { list: list, blob: blob, at: null };
    bars.push(bar);
    copyLook(bar);
    place(bar, rect(selected(list)));
    if (window.ResizeObserver) {                    // tabs change width with the font (clinical look) or the window
      var ro = new ResizeObserver(function () { var t = selected(list); if (t && !bar.anim) place(bar, rect(t)); });
      ro.observe(list);
      Array.prototype.forEach.call(list.querySelectorAll(':scope > [role="tab"]'), function (t) { ro.observe(t); });
    }
    return bar;
  }
  function move(bar, tab) {
    var to = rect(tab), from = bar.at;
    if (bar.anim) { bar.anim.cancel(); bar.anim = null; }
    if (!from || mq.matches || !bar.blob.animate || !to.w || !from.w) { place(bar, to); return; }
    // the leading edge runs ahead and the trailing edge catches up: the pill stretches, then settles
    var l = Math.min(from.l, to.l), w = Math.max(from.l + from.w, to.l + to.w) - l;
    var k = function (r, sy, off, ease) { return { transform: "translate(" + r.l + "px," + r.t + "px) scaleY(" + sy + ")", width: r.w + "px", height: r.h + "px", offset: off, easing: ease }; };
    place(bar, to);
    bar.anim = bar.blob.animate([
      k(from, 1, 0, "cubic-bezier(.5,0,.3,1)"),                                    // stretch across to the new tab
      k({ l: l, t: (from.t + to.t) / 2, w: w, h: to.h }, 0.8, 0.45, "cubic-bezier(.3,0,.2,1)"),   // pull in behind it
      k(to, 1.05, 0.82, "ease-out"),                                                // small wobble, then rest
      k(to, 1, 1, "linear")
    ], { duration: 560, easing: "linear" });
    var done = function () { bar.anim = null; var t = selected(bar.list); if (t) place(bar, rect(t)); };   // the bar may have changed size meanwhile
    bar.anim.onfinish = done;
    bar.anim.oncancel = function () { bar.anim = null; };
  }
  function reveal(panel) {
    if (mq.matches || !panel.animate) return;
    var id = panel.id, tab = id && document.querySelector('[role="tab"][aria-controls="' + id + '"]');
    var x = 50;   // percent across the panel, under the tab
    if (tab) {
      var pr = panel.getBoundingClientRect(), tr = tab.getBoundingClientRect();
      if (pr.width) x = Math.max(0, Math.min(100, ((tr.left + tr.width / 2) - pr.left) / pr.width * 100));
    }
    panel.animate([
      { clipPath: "circle(0% at " + x + "% 0%)", opacity: 0.2, filter: "blur(6px)" },
      { clipPath: "circle(150% at " + x + "% 0%)", opacity: 1, filter: "blur(0)" }
    ], { duration: 520, easing: "cubic-bezier(.22,.8,.25,1)" });
  }

  function init() {
    var lists = document.querySelectorAll('[role="tablist"]');
    for (var i = 0; i < lists.length; i++) setup(lists[i]);
  }
  new MutationObserver(function (muts) {
    for (var i = 0; i < muts.length; i++) {
      var m = muts[i], el = m.target, role = el.getAttribute && el.getAttribute("role");
      if (m.attributeName === "aria-selected" && role === "tab" && el.getAttribute("aria-selected") === "true" && m.oldValue !== "true") {   // a real change, not a rewrite
        var list = el.parentNode && el.parentNode.getAttribute && el.parentNode.getAttribute("role") === "tablist" ? el.parentNode : null;
        if (!list) continue;
        var known = bars.some(function (b) { return b.list === list; }), bar = setup(list);
        if (!bar || !known) continue;              // the page's first selection: no animation
        move(bar, el);
        // the panel this tab controls opens out from under it, however the page shows it
        (function (tab) {
          requestAnimationFrame(function () {
            var panel = document.getElementById(tab.getAttribute("aria-controls") || "");
            if (panel && panel.getClientRects().length && tab.getAttribute("aria-selected") === "true") reveal(panel);
          });
        })(el);
      }
    }
  }).observe(document.documentElement, { subtree: true, attributes: true, attributeOldValue: true, attributeFilter: ["aria-selected"] });

  window.addEventListener("gyrafold:path", function () {
    setTimeout(function () { for (var i = 0; i < bars.length; i++) { copyLook(bars[i]); var t = selected(bars[i].list); if (t) place(bars[i], rect(t)); } }, 0);
  });
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init); else init();
  window.addEventListener("load", function () { for (var i = 0; i < bars.length; i++) { var t = selected(bars[i].list); if (t) place(bars[i], rect(t)); } });
})();
