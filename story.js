/* Scroll story on the home page: one cloud of points that turns brain -> neuron -> network -> signal
   as the visitor scrolls past the four steps. An illustration, not data. Plain canvas 2D, no libraries. */
(function () {
  "use strict";
  var sec = document.getElementById("story");
  var cv = document.getElementById("story-cloud");
  var ctx = cv.getContext ? cv.getContext("2d") : null;
  if (!sec) return;
  if (!ctx) { var stg = sec.querySelector(".story-stage"); if (stg) stg.hidden = true; return; }   // no canvas: the cards still read on their own
  // two stories: cognition (brain -> neuron -> network -> signal) and anatomy (brain -> nervous system -> a pathway -> a scan slice)
  function which() { return document.documentElement.getAttribute("data-path") === "anatomy" ? "anat" : "cog"; }
  function stepsOf(k) { return Array.prototype.slice.call(sec.querySelectorAll('.story-steps[data-story="' + k + '"] .story-step')); }
  var story = which(), steps = stepsOf(story);
  var still = window.matchMedia ? matchMedia("(prefers-reduced-motion: reduce)") : { matches: false };
  var n = window.innerWidth < 700 ? 1700 : 3200;

  function rng(a) { return function () { a |= 0; a = a + 0x6D2B79F5 | 0; var t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
  var R = rng(907);
  var DELAY = new Float32Array(n), PH = new Float32Array(n * 3);
  for (var i = 0; i < n; i++) DELAY[i] = R();
  for (i = 0; i < n * 3; i++) PH[i] = R() * 6.283;

  function shape(fill, opts) {
    var s = { pos: new Float32Array(n * 3), bright: new Float32Array(n), hue: new Uint8Array(n), spin: "none", wave: false };
    for (var k in opts) s[k] = opts[k];
    for (var j = 0; j < n; j++) { s.bright[j] = 0.85; fill(j, s.pos, s.bright, s.hue); }
    return s;
  }
  function put(p, j, x, y, z) { p[j * 3] = x; p[j * 3 + 1] = y; p[j * 3 + 2] = z; }

  // 1. brain: points on the site's own mesh (assets/brain-hero.bin); an egg shape until it loads
  function brainFrom(tri) {
    var r = rng(11);
    return shape(function (j, pos, bright, hue) {
      hue[j] = r() < 0.25 ? 1 : 0;
      if (!tri) { var u = r() * 6.283, v = Math.acos(2 * r() - 1); put(pos, j, 0.95 * Math.sin(v) * Math.cos(u), 0.62 * Math.cos(v), 0.7 * Math.sin(v) * Math.sin(u)); return; }
      var P = tri.P, I = tri.I, cum = tri.cum, a = r() * tri.total, lo = 0, hi = cum.length - 1;
      while (lo < hi) { var m = (lo + hi) >> 1; if (cum[m] < a) lo = m + 1; else hi = m; }
      var s = r(), t = r(); if (s + t > 1) { s = 1 - s; t = 1 - t; }
      function p(k) { var A = P[I[lo * 3] * 3 + k]; return A + s * (P[I[lo * 3 + 1] * 3 + k] - A) + t * (P[I[lo * 3 + 2] * 3 + k] - A); }
      put(pos, j, -p(1) * 0.95, p(2) * 0.95, p(0) * 0.95);   // seen from the left
    }, { spin: "full" });
  }
  var brain = brainFrom(null);

  // 2. one neuron: cell body, branching dendrites, a long axon with end branches (drawn, not measured)
  var neuron = (function () {
    var r = rng(23), segs = [], axon = [], soma = [-0.55, 0.02, 0];
    function branch(from, dir, len, depth) {
      var to = [from[0] + dir[0] * len, from[1] + dir[1] * len, from[2] + dir[2] * len];
      segs.push([from, to, 0.5 + depth * 0.25, 0]);
      if (depth < 2) [-1, 1].forEach(function (sg) {
        var a = sg * (0.45 + r() * 0.3), c = Math.cos(a), si = Math.sin(a);
        branch(to, [dir[0] * c - dir[1] * si, dir[0] * si + dir[1] * c, dir[2] + (r() - 0.5) * 0.4], len * 0.62, depth + 1);
      });
    }
    for (var k = 0; k < 6; k++) { var a = Math.PI * 0.55 + k / 5 * Math.PI * 0.9 + (r() - 0.5) * 0.3; branch(soma, [Math.cos(a), Math.sin(a), (r() - 0.5) * 0.6], 0.22 + r() * 0.08, 0); }
    for (k = 0; k <= 24; k++) { var t = k / 24; axon.push([soma[0] + 0.12 + t * 1.3, soma[1] + Math.sin(t * 3.2) * 0.07, 0]); }
    var end = axon[axon.length - 1];
    for (k = 0; k < 4; k++) { a = -0.7 + k * 0.47; segs.push([end, [end[0] + Math.cos(a) * 0.15, end[1] + Math.sin(a) * 0.15, (r() - 0.5) * 0.1], 1, 1]); }
    for (k = 0; k < axon.length - 1; k++) segs.push([axon[k], axon[k + 1], 0.9, 1]);
    var lens = segs.map(function (g) { return Math.hypot(g[1][0] - g[0][0], g[1][1] - g[0][1], g[1][2] - g[0][2]); });
    var tot = lens.reduce(function (x, y) { return x + y; }, 0);
    var s = shape(function (j, pos, bright, hue) {
      if (j < n * 0.2) {   // cell body
        var u = r() * 6.283, v = Math.acos(2 * r() - 1), rr = 0.12 * Math.cbrt(r());
        put(pos, j, soma[0] + rr * Math.sin(v) * Math.cos(u), soma[1] + rr * Math.cos(v), soma[2] + rr * Math.sin(v) * Math.sin(u)); bright[j] = 0.95; return;
      }
      var x = r() * tot, q = 0; while (x > lens[q] && q < segs.length - 1) x -= lens[q++];
      var g = segs[q], f = x / lens[q], jt = function () { return (r() - 0.5) * 0.02; };
      put(pos, j, g[0][0] + (g[1][0] - g[0][0]) * f + jt(), g[0][1] + (g[1][1] - g[0][1]) * f + jt(), g[0][2] + (g[1][2] - g[0][2]) * f + jt());
      bright[j] = g[2]; hue[j] = g[3];
    }, { spin: "sway" });
    s.axon = axon;
    return s;
  })();

  // 3. a small layered network: nodes in 4 layers, links between neighbouring layers
  var network = (function () {
    var r = rng(29), L = [4, 6, 6, 3], nodes = [], links = [];
    L.forEach(function (cnt, li) {
      for (var k = 0; k < cnt; k++) nodes.push([-0.85 + li * (1.7 / (L.length - 1)), (k - (cnt - 1) / 2) * 0.24, (r() - 0.5) * 0.25, li]);
    });
    nodes.forEach(function (a) { nodes.forEach(function (b) { if (b[3] === a[3] + 1) links.push([a, b]); }); });
    return shape(function (j, pos, bright, hue) {
      if (j < n * 0.3) {   // nodes: small round clusters
        var nd = nodes[j % nodes.length], u = r() * 6.283, rr = 0.045 * Math.sqrt(r());
        put(pos, j, nd[0] + Math.cos(u) * rr, nd[1] + Math.sin(u) * rr, nd[2]); bright[j] = 1; hue[j] = 1; return;
      }
      var lk = links[(r() * links.length) | 0], f = r();
      put(pos, j, lk[0][0] + (lk[1][0] - lk[0][0]) * f, lk[0][1] + (lk[1][1] - lk[0][1]) * f, lk[0][2] + (lk[1][2] - lk[0][2]) * f);
      bright[j] = 0.42;
    }, { spin: "sway" });
  })();

  // 4. the signal: 8 wavy lines; the bottom two carry a stronger, regular wave (as in the signal demo)
  var lines = (function () {
    var r = rng(31);
    return shape(function (j, pos, bright, hue) { var row = j % 8; put(pos, j, -1 + r() * 2, 0.72 - row * 0.205, 0); hue[j] = row >= 6 ? 1 : 0; bright[j] = row >= 6 ? 0.95 : 0.65; }, { wave: true });
  })();

  // points spread along a list of segments [[from, to, bright, hue], ...], in proportion to length
  function alongSegs(segs, r, jit) {
    var lens = segs.map(function (g) { return Math.hypot(g[1][0] - g[0][0], g[1][1] - g[0][1], g[1][2] - g[0][2]); });
    var tot = lens.reduce(function (x, y) { return x + y; }, 0);
    return function (j, pos, bright, hue) {
      var x = r() * tot, q = 0; while (x > lens[q] && q < segs.length - 1) x -= lens[q++];
      var g = segs[q], f = x / lens[q], jt = function () { return (r() - 0.5) * jit; };
      put(pos, j, g[0][0] + (g[1][0] - g[0][0]) * f + jt(), g[0][1] + (g[1][1] - g[0][1]) * f + jt(), g[0][2] + (g[1][2] - g[0][2]) * f + jt());
      bright[j] = g[2]; hue[j] = g[3];
    };
  }
  function chain(pts, b, h) { var out = []; for (var k = 0; k < pts.length - 1; k++) out.push([pts[k], pts[k + 1], b, h]); return out; }
  function mirror(pts) { return pts.map(function (p) { return [-p[0], p[1], p[2]]; }); }

  // A2. the nervous system, seen from the front: brain and spinal cord (bright), nerves out to the limbs,
  // inside a faint outline of the body
  var nervous = (function () {
    var r = rng(37), Z = 0.9, segs = [];
    var arm = [[0.02, 0.36, 0], [0.22, 0.34, 0.02], [0.33, 0.08, 0.04]];
    var leg = [[0.02, -0.16, 0], [0.11, -0.24, 0.02], [0.15, -0.52, 0.03]];
    [arm, mirror(arm), leg, mirror(leg)].forEach(function (c) { segs = segs.concat(chain(c, 0.75, 0)); });
    [-1, 1].forEach(function (sg) {   // forearm and lower-leg branches, fingers and toes
      [-0.03, 0.03].forEach(function (o) { segs.push([[sg * 0.33, 0.08, 0.04], [sg * (0.43 + o), -0.2, 0.05], 0.75, 0]); segs.push([[sg * 0.15, -0.52, 0.03], [sg * (0.17 + o), -0.83, 0.05], 0.75, 0]); });
      for (var k = 0; k < 3; k++) { var a = -1.25 - sg * 0.2 + (k - 1) * 0.3; segs.push([[sg * 0.43, -0.2, 0.05], [sg * 0.43 + Math.cos(a) * sg * 0.07, -0.2 + Math.sin(a) * 0.08, 0.05], 0.75, 0]); }
      segs.push([[sg * 0.17, -0.83, 0.05], [sg * 0.25, -0.87, 0.07], 0.75, 0]);
    });
    segs.push([[0, 0.48, 0], [0, -0.16, 0], 1, 1]);   // spinal cord
    var half = [[0, 0.88], [0.12, 0.85], [0.21, 0.74], [0.21, 0.56], [0.11, 0.46], [0.08, 0.41], [0.24, 0.38], [0.32, 0.31], [0.41, 0.08], [0.5, -0.2], [0.45, -0.29], [0.38, -0.2], [0.3, 0.05], [0.24, 0.2], [0.2, 0.0], [0.2, -0.18], [0.23, -0.52], [0.23, -0.85], [0.29, -0.92], [0.12, -0.92], [0.1, -0.55], [0.03, -0.27], [0, -0.27]];
    var out = chain(half.map(function (q) { return [q[0], q[1], 0]; }), 0.22, 0).concat(chain(mirror(half.map(function (q) { return [q[0], q[1], 0]; })), 0.22, 0));
    var nerves = alongSegs(segs, r, 0.014), body = alongSegs(out, r, 0.01);
    return shape(function (j, pos, bright, hue) {
      if (j < n * 0.22) {   // brain
        var u = r() * 6.283, v = Math.acos(2 * r() - 1), rr = Math.cbrt(r());
        put(pos, j, 0.17 * rr * Math.sin(v) * Math.cos(u) * Z, (0.66 + 0.13 * rr * Math.cos(v)) * Z, 0.15 * rr * Math.sin(v) * Math.sin(u) * Z); bright[j] = 0.95; hue[j] = 1; return;
      }
      if (j < n * 0.42) body(j, pos, bright, hue); else nerves(j, pos, bright, hue);
      pos[j * 3] *= Z; pos[j * 3 + 1] *= Z; pos[j * 3 + 2] *= Z;
    }, { spin: "sway" });
  })();

  // A3. one pathway: moving the right hand (nervous.json "move-hand"), seen from the front, so the body's
  // right is on the viewer's left. Left motor cortex, down the brainstem, across where the medulla meets the
  // spinal cord, down the cord, out through the arm. A schematic, not a tract map.
  var pathway = (function () {
    var r = rng(41);
    var route = [[0.24, 0.66, 0], [0.12, 0.42, 0], [0.05, 0.2, 0], [0.03, 0.02, 0], [-0.03, -0.07, 0], [-0.03, -0.18, 0], [-0.18, -0.21, 0], [-0.42, -0.36, 0], [-0.6, -0.6, 0]];
    var along = alongSegs(chain(route, 1, 1), r, 0.012), ctx2 = [];
    ctx2 = ctx2.concat(chain([[0.03, 0.2, 0], [0.03, 0.02, 0], [0, -0.07, 0], [0, -0.78, 0]], 0.35, 0));   // brainstem and cord
    ctx2 = ctx2.concat(chain([[0, -0.18, 0], [0.18, -0.21, 0], [0.42, -0.36, 0], [0.6, -0.6, 0]], 0.3, 0));  // the other arm
    var context = alongSegs(ctx2, r, 0.02);
    var s = shape(function (j, pos, bright, hue) {
      if (j < n * 0.34) { along(j, pos, bright, hue); return; }
      if (j < n * 0.8) {   // the brain seen face on: two hemispheres, the edge a little brighter
        var sg = r() < 0.5 ? -1 : 1, u = r() * 6.283, k = Math.sqrt(r()), rim = k > 0.85;
        put(pos, j, sg * (0.215 + Math.cos(u) * 0.2 * k), 0.47 + Math.sin(u) * 0.27 * k, (r() - 0.5) * 0.1); bright[j] = rim ? 0.42 : 0.26; hue[j] = 0; return;
      }
      context(j, pos, bright, hue);
    }, { spin: "none" });
    s.route = route;
    return s;
  })();

  // A4. a scan slice: one horizontal cut, front at the top; folded cortex around the edge, white matter
  // inside, the two lateral ventricles left empty in the middle
  var slice = (function () {
    var r = rng(43);
    function hole(x, y) { return Math.hypot((Math.abs(x) - 0.08) / 0.05, y / 0.24) < 1 || (Math.abs(x) < 0.014 && Math.abs(y) > 0.42); }
    return shape(function (j, pos, bright, hue) {
      for (var tries = 0; tries < 40; tries++) {
        var u = r() * 6.283, edge = j < n * 0.45, rr = edge ? 0.86 + r() * 0.14 : Math.sqrt(r()) * 0.86;
        var wob = 1 + 0.035 * Math.sin(u * 26 + 1.3) + 0.02 * Math.sin(u * 47);
        var x = Math.cos(u) * 0.6 * rr * wob, y = Math.sin(u) * 0.76 * rr * wob;
        if (!hole(x, y)) break;
      }
      put(pos, j, x, y, 0); bright[j] = edge ? 1 : 0.36; hue[j] = edge ? 1 : 0;   // a bright rim over a dimmer middle, so the slice's edge and its empty ventricles read
    }, { spin: "none" });
  })();

  var SETS = { cog: [brain, neuron, network, lines], anat: [brain, nervous, pathway, slice] };
  var SHAPES = SETS[story];

  // ── where each point is drawn, for a shape at a moment ──
  function spinAt(s, now) { return s.spin === "full" ? now * 0.00022 : s.spin === "sway" ? Math.sin(now * 0.0004) * 0.4 : 0; }
  function world(s, j, now, out) {
    var x = s.pos[j * 3], y = s.pos[j * 3 + 1], z = s.pos[j * 3 + 2];
    if (s.wave) { var row = j % 8, big = row >= 6; y += (big ? 0.06 : 0.025) * Math.sin(x * (big ? 26 : 13) + now * 0.004 + row * 1.7) + 0.012 * Math.sin(x * 61 + now * 0.009 + PH[j]); }
    var a = spinAt(s, now), c = Math.cos(a), si = Math.sin(a);
    out[0] = x * c + z * si; out[1] = y; out[2] = -x * si + z * c;
  }

  // ── scroll -> progress (0 .. 3): which two steps the reading line sits between, and how far ──
  var target = 0, shown = 0, visible = false, raf = 0, clock = 0, last = 0, stirred = 0;
  var SETTLE = 4000;   // ambient motion stops this long after the last scroll, so nothing moves for long while someone reads
  function readLine() { return window.innerWidth < 760 ? window.innerHeight * 0.72 : window.innerHeight * 0.5; }
  function readScroll() {
    var line = readLine(), c = steps.map(function (s) { var b = (s.firstElementChild || s).getBoundingClientRect(); return b.top + b.height / 2; });   // the card, not the tall step
    if (line <= c[0]) target = 0;
    else if (line >= c[c.length - 1]) target = c.length - 1;
    else for (var k = 0; k < c.length - 1; k++) if (line < c[k + 1]) { target = k + (line - c[k]) / (c[k + 1] - c[k]); break; }
    if (still.matches) target = Math.round(target);   // reduced motion: one still picture per step
    steps.forEach(function (s, k) { s.classList.toggle("on", Math.round(target) === k); });
    stirred = performance.now();
    wake();
  }

  function css(v) { return getComputedStyle(document.documentElement).getPropertyValue(v).trim(); }
  function ease(p) { return p < 0.5 ? 4 * p * p * p : 1 - Math.pow(-2 * p + 2, 3) / 2; }
  var A = [0, 0, 0], B = [0, 0, 0], P0 = [0, 0, 0, 0, 0], P1 = [0, 0, 0, 0, 0];
  // one point of a story at a scroll position: x, y, z, brightness, colour (0 or 1)
  function pointAt(set, sh, j, calm, out) {
    var from = Math.min(set.length - 2, Math.floor(sh)), t = Math.max(0, Math.min(1, sh - from)), sa = set[from], sb = set[from + 1];
    world(sa, j, clock, A); world(sb, j, clock, B);
    // each point leaves and arrives on its own clock, so the shape streams rather than slides
    var u = ease(Math.max(0, Math.min(1, t * 1.5 - DELAY[j] * 0.5))), lq = calm ? 0 : Math.sin(Math.PI * u) * 0.26;
    out[0] = A[0] + (B[0] - A[0]) * u + lq * Math.sin(clock * 0.0013 + PH[j * 3]);
    out[1] = A[1] + (B[1] - A[1]) * u + lq * Math.cos(clock * 0.0011 + PH[j * 3 + 1]);
    out[2] = A[2] + (B[2] - A[2]) * u + lq * Math.sin(clock * 0.0009 + PH[j * 3 + 2]);
    out[3] = sa.bright[j] + (sb.bright[j] - sa.bright[j]) * u;
    out[4] = u > 0.5 ? sb.hue[j] : sa.hue[j];
  }
  var buckets = [0, 1].map(function () { return [0, 1, 2, 3, 4, 5].map(function () { return []; }); });

  function frame(now) {
    raf = 0;
    var calm = still.matches;
    var gliding = Math.abs(target - shown) > 0.0005, active = !calm && (gliding || now - stirred < SETTLE);
    if (active) clock += Math.min(100, Math.max(0, now - last));
    last = now;
    shown = calm ? target : shown + (target - shown) * 0.09;
    if (Math.abs(target - shown) < 0.0005) shown = target;
    var dpr = Math.min(window.devicePixelRatio || 1, 2), w = cv.clientWidth, h = cv.clientHeight;
    if (!w || !h) return;
    if (cv.width !== Math.round(w * dpr) || cv.height !== Math.round(h * dpr)) { cv.width = Math.round(w * dpr); cv.height = Math.round(h * dpr); }
    var g = ctx; g.setTransform(dpr, 0, 0, dpr, 0, 0); g.clearRect(0, 0, w, h);

    var swapT = calm ? 1 : Math.min(1, (now - swapAt) / SWAP), swapping = swapT < 1 && oldSet;
    if (swapping) active = true;
    var S = Math.min(w * 0.44, h * 0.6), cx = w / 2, cy = h / 2;
    for (var b = 0; b < 2; b++) for (var k = 0; k < 6; k++) buckets[b][k].length = 0;
    for (var j = 0; j < n; j++) {
      pointAt(SHAPES, shown, j, calm, P1);
      if (swapping) {   // melting from the other story: the same stagger and swirl as a scroll step
        pointAt(oldSet, oldShown, j, calm, P0);
        var v = ease(Math.max(0, Math.min(1, swapT * 1.5 - DELAY[j] * 0.5))), sw = Math.sin(Math.PI * v) * 0.3;
        for (var e = 0; e < 4; e++) P1[e] = P0[e] + (P1[e] - P0[e]) * v;
        P1[0] += sw * Math.sin(clock * 0.0013 + PH[j * 3]); P1[1] += sw * Math.cos(clock * 0.0011 + PH[j * 3 + 1]);
        if (v <= 0.5) P1[4] = P0[4];
      }
      var x = P1[0], y = P1[1], z = P1[2], br = P1[3];
      var ps = 1 / (1 + z * 0.35), depth = Math.max(0.35, Math.min(1, 0.75 - z * 0.3));
      var lvl = Math.max(0, Math.min(5, Math.floor(br * depth * 6)));
      buckets[P1[4]][lvl].push(cx + x * S * ps, cy - y * S * ps);
    }
    if (!swapping) oldSet = null;
    var sz = n > 2000 ? 1.8 : 2, rgb = [css("--violet-rgb"), css("--cyan-rgb")];
    for (b = 0; b < 2; b++) for (k = 0; k < 6; k++) {
      var pts = buckets[b][k]; if (!pts.length) continue;
      g.fillStyle = "rgba(" + rgb[b] + "," + (0.32 + k * 0.136) + ")"; g.beginPath();
      for (var q = 0; q < pts.length; q += 2) g.rect(pts[q], pts[q + 1], sz, sz);
      g.fill();
    }
    // the neuron at rest: a few bright dots run down the axon
    if (story === "cog" && !swapping && shown === 1 && !calm && active) {
      var ax = neuron.axon, a = spinAt(neuron, clock), c = Math.cos(a);
      g.fillStyle = css("--text");
      for (k = 0; k < 3; k++) {
        var f = ((clock * 0.0005 + k / 3) % 1) * (ax.length - 1), i0 = Math.floor(f), ft = f - i0;
        var ax0 = ax[i0][0] + (ax[i0 + 1][0] - ax[i0][0]) * ft, ay0 = ax[i0][1] + (ax[i0 + 1][1] - ax[i0][1]) * ft;
        g.beginPath(); g.arc(cx + ax0 * c * S, cy - ay0 * S, 2.6, 0, 6.283); g.fill();
      }
    }
    // the pathway at rest: a few bright dots run along the route, from cortex to hand
    if (story === "anat" && !swapping && shown === 2 && !calm && active) {
      var rt = pathway.route; g.fillStyle = css("--text");
      for (k = 0; k < 3; k++) {
        var f2 = ((clock * 0.0004 + k / 3) % 1) * (rt.length - 1), j0 = Math.floor(f2), fr = f2 - j0;
        g.beginPath(); g.arc(cx + (rt[j0][0] + (rt[j0 + 1][0] - rt[j0][0]) * fr) * S, cy - (rt[j0][1] + (rt[j0 + 1][1] - rt[j0][1]) * fr) * S, 2.6, 0, 6.283); g.fill();
      }
    }
    // keep drawing while in view and moving; a still view is drawn once per scroll
    if (active && visible && !document.hidden) raf = requestAnimationFrame(frame);
  }
  function wake() { if (!raf && visible) { last = performance.now(); raf = requestAnimationFrame(frame); } }

  // the pinned stage sits just under the top bar
  function placeStage() {
    var tb = document.getElementById("topbar"); sec.style.setProperty("--story-top", (tb ? tb.offsetHeight : 60) + "px");
    // phones: the pinned cloud lets go as the last card arrives, so that card is never left half under it
    var last = steps[steps.length - 1], card = last && last.firstElementChild;
    if (!card) return;
    if (window.innerWidth < 760) {
      var pull = card.offsetHeight + parseFloat(getComputedStyle(last).paddingBottom || 0) + 16;
      last.style.marginBottom = -pull + "px"; sec.style.paddingBottom = (24 + pull) + "px";
    } else { last.style.marginBottom = ""; sec.style.paddingBottom = ""; }
  }

  sec.addEventListener("focusin", function (e) {
    var stg = sec.querySelector(".story-stage"); if (!stg || window.innerWidth >= 760) return;
    var under = stg.getBoundingClientRect().bottom + 12 - e.target.getBoundingClientRect().top;
    if (under > 0) window.scrollBy({ top: -under, behavior: "instant" });
  });

  if ("IntersectionObserver" in window) {
    new IntersectionObserver(function (es) { visible = es[0].isIntersecting; if (visible) { readScroll(); wake(); } }, { rootMargin: "100px 0px" }).observe(sec);
  } else visible = true;
  window.addEventListener("scroll", readScroll, { passive: true });
  window.addEventListener("resize", function () { placeStage(); readScroll(); });
  document.addEventListener("visibilitychange", function () { if (!document.hidden) wake(); });
  if (still.addEventListener) still.addEventListener("change", readScroll);
  // changing path swaps the story: the cloud melts from the old story's shape into the new one's
  var oldSet = null, oldShown = 0, swapAt = -1e9, SWAP = 1500;
  window.addEventListener("gyrafold:path", function () {
    requestAnimationFrame(function () {
      var k = which(); if (k === story) { wake(); return; }
      steps.forEach(function (s) { s.classList.remove("on"); s.style.marginBottom = ""; });
      oldSet = SHAPES; oldShown = shown; swapAt = performance.now();
      story = k; SHAPES = SETS[k]; steps = stepsOf(k);
      placeStage(); readScroll(); shown = target;
    });
  });

  // load the brain mesh (the same file the hero uses) once the section is near; keep the egg if it fails
  var loaded = false;
  function loadBrain() {
    if (loaded) return; loaded = true;
    fetch("./assets/brain-hero.bin").then(function (r) { return r.ok ? r.arrayBuffer() : Promise.reject(); }).then(function (buf) {
      var dv = new DataView(buf);
      if (dv.getUint32(0, true) !== 0x42484647) return;
      var nv = dv.getUint32(4, true), ni = dv.getUint32(8, true);
      var qd = new Int16Array(buf.slice(12, 12 + nv * 6)), o = 12 + nv * 6 + nv + ((4 - nv % 4) % 4);
      var I = new Uint16Array(buf.slice(o, o + ni * 2)), P = Float32Array.from(qd, function (v) { return v / 32767; });
      var cum = new Float32Array(ni / 3), total = 0;
      for (var tt = 0; tt < ni / 3; tt++) {
        var a = I[tt * 3] * 3, b2 = I[tt * 3 + 1] * 3, c2 = I[tt * 3 + 2] * 3;
        var ux = P[b2] - P[a], uy = P[b2 + 1] - P[a + 1], uz = P[b2 + 2] - P[a + 2], vx = P[c2] - P[a], vy = P[c2 + 1] - P[a + 1], vz = P[c2 + 2] - P[a + 2];
        total += Math.hypot(uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx) / 2; cum[tt] = total;
      }
      brain = SETS.cog[0] = SETS.anat[0] = brainFrom({ P: P, I: I, cum: cum, total: total });
      wake();
    }).catch(function () {});
  }
  if ("IntersectionObserver" in window) new IntersectionObserver(function (es, ob) { if (es[0].isIntersecting) { loadBrain(); ob.disconnect(); } }, { rootMargin: "800px 0px" }).observe(sec);
  else loadBrain();

  placeStage(); readScroll(); shown = target;
  window.addEventListener("load", placeStage);
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(placeStage);
})();
