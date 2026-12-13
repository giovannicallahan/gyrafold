/* Scroll story on the home page: one cloud of points that changes shape as the visitor scrolls past four steps,
   drawn as liquid metal (the points melt into one reflective surface). Two stories:
     cognition: brain -> neuron -> network -> signal          (brain from assets/brain-hero.bin, the rest drawn)
     anatomy:   brain -> nervous system -> a pathway -> a scan (sampled from real data: assets/story-points.bin,
                built by scripts/export_story_points.py from the Nervous system page's models and the atlas MRI)
   WebGL when there is one, else plain dots on a 2D canvas. No libraries. */
(function () {
  "use strict";
  var sec = document.getElementById("story");
  var cv = document.getElementById("story-cloud");
  if (!sec || !cv) return;
  var stage = sec.querySelector(".story-stage");

  function which() { return document.documentElement.getAttribute("data-path") === "anatomy" ? "anat" : "cog"; }
  function stepsOf(k) { return Array.prototype.slice.call(sec.querySelectorAll('.story-steps[data-story="' + k + '"] .story-step')); }
  var story = which(), steps = stepsOf(story);
  var still = window.matchMedia ? matchMedia("(prefers-reduced-motion: reduce)") : { matches: false };
  var phone = window.innerWidth < 700;
  var n = phone ? 3500 : 6000;

  function rng(a) { return function () { a |= 0; a = a + 0x6D2B79F5 | 0; var t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
  var R = rng(907);
  var DELAY = new Float32Array(n), PH = new Float32Array(n * 3);
  for (var i = 0; i < n; i++) DELAY[i] = R();
  for (i = 0; i < n * 3; i++) PH[i] = R() * 6.283;

  function shape(fill, opts) {
    var s = { pos: new Float32Array(n * 3), bright: new Float32Array(n), hue: new Uint8Array(n), spin: "none", wave: false, blob: 1, scale: 1, smooth: 1 };   // smooth: how much the resting metal flows together   // blob: how big each point's drop of metal is
    for (var k in opts) s[k] = opts[k];
    for (var j = 0; j < n; j++) { s.bright[j] = 0.85; fill(j, s.pos, s.bright, s.hue); }
    return s;
  }
  function put(p, j, x, y, z) { p[j * 3] = x; p[j * 3 + 1] = y; p[j * 3 + 2] = z; }

  // points on the surfaces of tubes [a, b, radius at a, radius at b, bright, hue] and balls [centre, radius, bright, hue],
  // spread by surface area, so every part reads as a solid once the points melt together
  function solids(tubes, balls, r) {
    var parts = [], tot = 0;
    tubes.forEach(function (t) { var L = Math.hypot(t[1][0] - t[0][0], t[1][1] - t[0][1], t[1][2] - t[0][2]); var w = L * (t[2] + t[3]) * Math.PI + 1e-6; parts.push([0, t, w, L || 1e-6]); tot += w; });
    balls.forEach(function (b) { var w = 4 * Math.PI * b[1] * b[1]; parts.push([1, b, w]); tot += w; });
    var cum = [], c = 0; parts.forEach(function (p) { c += p[2]; cum.push(c); });
    return function (j, pos, bright, hue) {
      var a = r() * tot, lo = 0, hi = cum.length - 1;
      while (lo < hi) { var m = (lo + hi) >> 1; if (cum[m] < a) lo = m + 1; else hi = m; }
      var p = parts[lo], g = p[1];
      if (p[0] === 1) {
        var u = r() * 6.283, v = Math.acos(2 * r() - 1);
        put(pos, j, g[0][0] + g[1] * Math.sin(v) * Math.cos(u), g[0][1] + g[1] * Math.cos(v), g[0][2] + g[1] * Math.sin(v) * Math.sin(u));
        bright[j] = g[2]; hue[j] = g[3]; return;
      }
      var f = r(), dx = (g[1][0] - g[0][0]) / p[3], dy = (g[1][1] - g[0][1]) / p[3], dz = (g[1][2] - g[0][2]) / p[3];
      var ax = Math.abs(dx) < 0.9 ? [1, 0, 0] : [0, 1, 0];                    // two directions across the tube
      var e1 = [dy * ax[2] - dz * ax[1], dz * ax[0] - dx * ax[2], dx * ax[1] - dy * ax[0]], l1 = Math.hypot(e1[0], e1[1], e1[2]) || 1;
      e1 = [e1[0] / l1, e1[1] / l1, e1[2] / l1];
      var e2 = [dy * e1[2] - dz * e1[1], dz * e1[0] - dx * e1[2], dx * e1[1] - dy * e1[0]];
      var th = r() * 6.283, rad = g[2] + (g[3] - g[2]) * f, cs = Math.cos(th) * rad, sn = Math.sin(th) * rad;
      put(pos, j, g[0][0] + (g[1][0] - g[0][0]) * f + e1[0] * cs + e2[0] * sn, g[0][1] + (g[1][1] - g[0][1]) * f + e1[1] * cs + e2[1] * sn, g[0][2] + (g[1][2] - g[0][2]) * f + e1[2] * cs + e2[2] * sn);
      bright[j] = g[4]; hue[j] = g[5];
    };
  }

  // 1. brain: points on the site's own mesh (assets/brain-hero.bin); an egg until it loads
  function brainFrom(tri) {
    var r = rng(11);
    return shape(function (j, pos, bright, hue) {
      hue[j] = 0;
      if (!tri) { var u = r() * 6.283, v = Math.acos(2 * r() - 1); put(pos, j, 0.95 * Math.sin(v) * Math.cos(u), 0.62 * Math.cos(v), 0.7 * Math.sin(v) * Math.sin(u)); return; }
      var P = tri.P, I = tri.I, cum = tri.cum, a = r() * tri.total, lo = 0, hi = cum.length - 1;
      while (lo < hi) { var m = (lo + hi) >> 1; if (cum[m] < a) lo = m + 1; else hi = m; }
      var s = r(), t = r(); if (s + t > 1) { s = 1 - s; t = 1 - t; }
      function p(k) { var A = P[I[lo * 3] * 3 + k]; return A + s * (P[I[lo * 3 + 1] * 3 + k] - A) + t * (P[I[lo * 3 + 2] * 3 + k] - A); }
      put(pos, j, -p(1) * 0.95, p(2) * 0.95, p(0) * 0.95);   // seen from the left
    }, { spin: "full", blob: 2.5 });
  }
  var brain = brainFrom(null);

  // 2. one neuron: a cell body, tapering dendrites that branch and bend, an axon in myelin with gaps between
  //    the sheaths, and end branches with small swellings. Drawn, not measured.
  var neuron = (function () {
    var r = rng(23), tubes = [], balls = [], soma = [-0.52, 0.04, 0];
    function grow(p, d, rad, depth, steps) {
      for (var k = 0; k < steps; k++) {
        var turn = (r() - 0.5) * 0.5, c = Math.cos(turn), s = Math.sin(turn);
        d = [d[0] * c - d[1] * s, d[0] * s + d[1] * c, d[2] + (r() - 0.5) * 0.25]; var l = Math.hypot(d[0], d[1], d[2]); d = [d[0] / l, d[1] / l, d[2] / l];
        var len = 0.028 + r() * 0.012, q = [p[0] + d[0] * len, p[1] + d[1] * len, p[2] + d[2] * len], r2 = Math.max(0.0045, rad * 0.9);
        tubes.push([p, q, rad, r2, 0.85, 0]); p = q; rad = r2;
        if (depth < 3 && k > 2 && r() < 0.22) {
          var a = (r() < 0.5 ? -1 : 1) * (0.45 + r() * 0.35), ca = Math.cos(a), sa = Math.sin(a);
          grow(p, [d[0] * ca - d[1] * sa, d[0] * sa + d[1] * ca, d[2]], rad * 0.75, depth + 1, Math.max(3, steps - k - 1));
        }
      }
    }
    for (var k = 0; k < 7; k++) {
      var a = Math.PI * 0.5 + k / 6 * Math.PI + (r() - 0.5) * 0.35, d = [Math.cos(a), Math.sin(a), (r() - 0.5) * 0.5];
      grow([soma[0] + d[0] * 0.07, soma[1] + d[1] * 0.07, soma[2]], d, 0.024, 0, 11 + (r() * 6 | 0));
    }
    balls.push([soma, 0.085, 0.95, 0]);
    var x = soma[0] + 0.07, y = soma[1], path = [];
    tubes.push([[x, y, 0], [x + 0.07, y, 0], 0.03, 0.011, 0.95, 1]);            // the axon hillock, tapering
    x += 0.07; path.push([x, y, 0]);
    for (k = 0; k < 9; k++) {                                                    // sheaths, each ending at a short bare node
      var x2 = x + 0.115, y2 = soma[1] + Math.sin((x2 + 0.5) * 3.2) * 0.07;
      tubes.push([[x, y, 0], [x + 0.008, y + (y2 - y) * 0.07, 0], 0.011, 0.02, 1, 1]);
      tubes.push([[x + 0.008, y + (y2 - y) * 0.07, 0], [x2 - 0.012, y2 - (y2 - y) * 0.1, 0], 0.02, 0.02, 1, 1]);
      tubes.push([[x2 - 0.012, y2 - (y2 - y) * 0.1, 0], [x2, y2, 0], 0.02, 0.009, 1, 1]);
      x = x2; y = y2; path.push([x, y, 0]);
    }
    for (k = 0; k < 5; k++) {                                                    // end branches and their swellings
      a = -0.8 + k * 0.4; var e = [x + Math.cos(a) * 0.12, y + Math.sin(a) * 0.12, (r() - 0.5) * 0.05];
      tubes.push([[x, y, 0], e, 0.009, 0.006, 1, 1]); balls.push([e, 0.018, 1, 1]);
    }
    var s = shape(solids(tubes, balls, r), { spin: "sway", scale: 1.22 });
    s.route = path;
    return s;
  })();

  // 3. a small network: balls in 4 layers, thin wires between neighbouring layers
  var network = (function () {
    var r = rng(29), L = [4, 6, 6, 3], nodes = [], tubes = [], balls = [];
    L.forEach(function (cnt, li) {
      for (var k = 0; k < cnt; k++) nodes.push([-0.85 + li * (1.7 / (L.length - 1)), (k - (cnt - 1) / 2) * 0.24, (r() - 0.5) * 0.25, li]);
    });
    nodes.forEach(function (a) { balls.push([[a[0], a[1], a[2]], 0.052, 1, 1]); nodes.forEach(function (b) { if (b[3] === a[3] + 1) tubes.push([a, b, 0.01, 0.01, 0.6, 0]); }); });
    return shape(solids(tubes, balls, r), { spin: "sway", blob: 1.2 });
  })();

  // 4. the signal: 8 wavy wires; the bottom two carry a stronger, regular wave (as in the signal demo)
  var lines = (function () {
    var r = rng(31);
    return shape(function (j, pos, bright, hue) {
      var row = j % 8, u = r() * 6.283, rad = row >= 6 ? 0.012 : 0.008;
      put(pos, j, -1 + r() * 2, 0.72 - row * 0.205 + Math.cos(u) * rad, Math.sin(u) * rad); hue[j] = row >= 6 ? 1 : 0; bright[j] = row >= 6 ? 0.95 : 0.7;
    }, { wave: true, blob: 1.1 });
  })();

  // anatomy: real data, once assets/story-points.bin has loaded; the brain stands in until then
  function fromData(view, nn, route, spin, blob, smooth) {
    var s = shape(function (j, pos, bright, hue) {
      var o = (j % nn) * 8;
      put(pos, j, view.getInt16(o, true) / 32767, view.getInt16(o + 2, true) / 32767, view.getInt16(o + 4, true) / 32767);
      hue[j] = view.getUint8(o + 6); bright[j] = view.getUint8(o + 7) / 255;
    }, { spin: spin, blob: blob, smooth: smooth, vary: spin === "none" && route.length > 0 });
    s.route = route;
    return s;
  }

  var SETS = { cog: [brain, neuron, network, lines], anat: [brain, brain, brain, brain] };
  var SHAPES = SETS[story];

  // ── where each point is, for a shape at a moment ──
  function spinAt(s, now) { return s.spin === "full" ? now * 0.00022 : s.spin === "sway" ? Math.sin(now * 0.0004) * 0.4 : 0; }
  function world(s, j, now, out) {
    var x = s.pos[j * 3], y = s.pos[j * 3 + 1], z = s.pos[j * 3 + 2];
    if (s.wave) { var row = j % 8, big = row >= 6; y += (big ? 0.06 : 0.025) * Math.sin(x * (big ? 26 : 13) + now * 0.004 + row * 1.7) + 0.006 * Math.sin(x * 61 + now * 0.009 + PH[j]); }
    var a = spinAt(s, now), c = Math.cos(a), si = Math.sin(a);
    var sc = s.scale;
    out[0] = (x * c + z * si) * sc; out[1] = y * sc; out[2] = (-x * si + z * c) * sc;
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
  function rgbOf(v) { var p = css(v).split(",").map(Number); return p.length === 3 && p.every(isFinite) ? [p[0] / 255, p[1] / 255, p[2] / 255] : [0.6, 0.6, 0.7]; }
  function ease(p) { return p < 0.5 ? 4 * p * p * p : 1 - Math.pow(-2 * p + 2, 3) / 2; }
  var A = [0, 0, 0], B = [0, 0, 0], P0 = [0, 0, 0, 0, 0, 1], P1 = [0, 0, 0, 0, 0, 1];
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
    var da = sa.vary ? sa.blob * (0.45 + 0.85 * sa.bright[j]) : sa.blob, db = sb.vary ? sb.blob * (0.45 + 0.85 * sb.bright[j]) : sb.blob;
    out[5] = da + (db - da) * u;
  }

  // ── liquid metal in true 3D (WebGL2): every point is drawn as a small sphere with its real depth, the depth is
  //    smoothed so the spheres flow into one surface (a little at rest, a lot while the shape is changing), and the
  //    surface is lit with a chrome reflection rendered in Blender (assets/story-matcap.webp, scripts/make_story_matcap.py) ──
  var EXTRA = 3;   // the moving beads on an axon or a pathway
  function initGL() {
    var g = cv.getContext("webgl2", { alpha: true, premultipliedAlpha: true, antialias: false, depth: false, stencil: false });
    if (!g || !g.getExtension("EXT_color_buffer_float")) return null;
    var V = "#version 300 es\n", F = V + "precision highp float;precision highp sampler2D;\n";
    function sh(type, src) { var s = g.createShader(type); g.shaderSource(s, src); g.compileShader(s); if (!g.getShaderParameter(s, g.COMPILE_STATUS)) throw new Error(g.getShaderInfoLog(s)); return s; }
    function prog(vs, fs) { var p = g.createProgram(); g.attachShader(p, sh(g.VERTEX_SHADER, vs)); g.attachShader(p, sh(g.FRAGMENT_SHADER, fs)); g.linkProgram(p); if (!g.getProgramParameter(p, g.LINK_STATUS)) throw new Error(g.getProgramInfoLog(p)); return p; }
    var QUAD = V + "in vec2 a;void main(){gl_Position=vec4(a,0.,1.);}";
    // 1. spheres: depth (css px, smaller is nearer), colour, brightness, coverage
    var splat = prog(
      V + "in vec2 aP;in vec4 aD;uniform vec2 res;uniform float q;out vec4 v;" +
      "void main(){gl_Position=vec4(aP.x/res.x*2.-1.,1.-aP.y/res.y*2.,0.,1.);gl_PointSize=aD.y*2.*q;v=aD;}",
      F + "in vec4 v;uniform float span;out vec4 o;" +
      "void main(){vec2 c=gl_PointCoord*2.-1.;float d=dot(c,c);if(d>1.)discard;float z=v.x-sqrt(1.-d)*v.y;" +
      "gl_FragDepth=clamp(.5+z/span,0.,1.);o=vec4(z,v.z,v.w,1.);}");
    // 2. smoothing, one direction at a time; it keeps apart what lies far apart in depth
    var blur = prog(QUAD,
      F + "uniform sampler2D t;uniform vec2 dir;uniform float rad;uniform float sz;out vec4 o;" +
      "void main(){ivec2 p=ivec2(gl_FragCoord.xy),m=textureSize(t,0)-1;vec4 c=texelFetch(t,p,0);float zc=c.r/max(c.a,1e-4);" +
      "vec4 acc=vec4(0.);float ws=0.;for(int i=-10;i<=10;i++){float f=float(i)/10.;vec4 s=texelFetch(t,clamp(p+ivec2(round(dir*f*rad)),ivec2(0),m),0);" +
      "float w=exp(-f*f*2.5);if(c.a>.01&&s.a>.01){float dz=s.r/s.a-zc;w*=exp(-dz*dz/(2.*sz*sz));}acc+=w*s;ws+=w;}o=acc/ws;}");
    // 3. light the surface: its slope from the smoothed depth, its colour from the chrome ball
    var shade = prog(QUAD,
      F + "uniform sampler2D t;uniform sampler2D mc;uniform float q;uniform float hasMc;uniform vec3 c0;uniform vec3 c1;out vec4 o;" +
      "float Z(ivec2 p,float z0){vec4 s=texelFetch(t,p,0);return s.a>.05?s.r/s.a:z0;}" +
      "void main(){ivec2 p=ivec2(gl_FragCoord.xy),m=textureSize(t,0)-1;vec4 s=texelFetch(t,p,0);float a=s.a;if(a<.03){o=vec4(0.);return;}" +
      "float z=s.r/a,hue=clamp(s.g/a,0.,1.),br=clamp(s.b/a,0.,1.);ivec2 X=ivec2(1,0),Y=ivec2(0,1);" +
      "float dx=(Z(min(p+X,m),z)-Z(max(p-X,ivec2(0)),z))*q*.5,dy=(Z(min(p+Y,m),z)-Z(max(p-Y,ivec2(0)),z))*q*.5;" +
      "float ax=texelFetch(t,min(p+X,m),0).a-texelFetch(t,max(p-X,ivec2(0)),0).a,ay=texelFetch(t,min(p+Y,m),0).a-texelFetch(t,max(p-Y,ivec2(0)),0).a;" +
      "vec3 n=normalize(vec3(dx-ax*1.6,-dy-ay*1.6,1.));" +   // the depth grows downward on screen, the texture rows upward
      "float l=hasMc>.5?texture(mc,n.xy*.49+.5).r:(.25+.75*pow(max(dot(n,normalize(vec3(-.4,.55,1.))),0.),3.));" +
      "vec3 tint=mix(c0,c1,hue);vec3 col=l*mix(vec3(1.),tint*1.55,.62)+pow(l,6.)*.35;col*=.4+.6*br;" +
      "float al=smoothstep(.12,.5,a);o=vec4(col*al,al);}");
    var buf = g.createBuffer(), quad = g.createBuffer();
    g.bindBuffer(g.ARRAY_BUFFER, quad); g.bufferData(g.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), g.STATIC_DRAW);
    function tex() { var t = g.createTexture(); g.bindTexture(g.TEXTURE_2D, t); [g.TEXTURE_MIN_FILTER, g.TEXTURE_MAG_FILTER].forEach(function (k) { g.texParameteri(g.TEXTURE_2D, k, g.NEAREST); }); g.texParameteri(g.TEXTURE_2D, g.TEXTURE_WRAP_S, g.CLAMP_TO_EDGE); g.texParameteri(g.TEXTURE_2D, g.TEXTURE_WRAP_T, g.CLAMP_TO_EDGE); return t; }
    var T = [tex(), tex()], FB = [g.createFramebuffer(), g.createFramebuffer()], depth = g.createRenderbuffer(), fw = 0, fh = 0;
    function size(W, H) {
      if (W === fw && H === fh) return; fw = W; fh = H;
      for (var k = 0; k < 2; k++) {
        g.bindTexture(g.TEXTURE_2D, T[k]); g.texImage2D(g.TEXTURE_2D, 0, g.RGBA16F, W, H, 0, g.RGBA, g.HALF_FLOAT, null);
        g.bindFramebuffer(g.FRAMEBUFFER, FB[k]); g.framebufferTexture2D(g.FRAMEBUFFER, g.COLOR_ATTACHMENT0, g.TEXTURE_2D, T[k], 0);
      }
      g.bindRenderbuffer(g.RENDERBUFFER, depth); g.renderbufferStorage(g.RENDERBUFFER, g.DEPTH_COMPONENT16, W, H);
      g.bindFramebuffer(g.FRAMEBUFFER, FB[0]); g.framebufferRenderbuffer(g.FRAMEBUFFER, g.DEPTH_ATTACHMENT, g.RENDERBUFFER, depth);
      if (g.checkFramebufferStatus(g.FRAMEBUFFER) !== g.FRAMEBUFFER_COMPLETE) throw new Error("no float target");
    }
    // the chrome ball, from Blender; until it has loaded, a plain highlight stands in
    var mc = g.createTexture(), hasMc = 0, img = new Image();
    g.bindTexture(g.TEXTURE_2D, mc); g.texImage2D(g.TEXTURE_2D, 0, g.RGBA, 1, 1, 0, g.RGBA, g.UNSIGNED_BYTE, new Uint8Array([128, 128, 128, 255]));
    img.onload = function () {
      g.bindTexture(g.TEXTURE_2D, mc); g.pixelStorei(g.UNPACK_FLIP_Y_WEBGL, true);
      g.texImage2D(g.TEXTURE_2D, 0, g.RGBA, g.RGBA, g.UNSIGNED_BYTE, img); g.pixelStorei(g.UNPACK_FLIP_Y_WEBGL, false);
      g.texParameteri(g.TEXTURE_2D, g.TEXTURE_MIN_FILTER, g.LINEAR); g.texParameteri(g.TEXTURE_2D, g.TEXTURE_WRAP_S, g.CLAMP_TO_EDGE); g.texParameteri(g.TEXTURE_2D, g.TEXTURE_WRAP_T, g.CLAMP_TO_EDGE);
      hasMc = 1; wake();
    };
    img.src = "./assets/story-matcap.webp";
    function U(p, nm) { return g.getUniformLocation(p, nm); }
    var aP = g.getAttribLocation(splat, "aP"), aD = g.getAttribLocation(splat, "aD");
    function quadPass(p) { var a = g.getAttribLocation(p, "a"); g.bindBuffer(g.ARRAY_BUFFER, quad); g.enableVertexAttribArray(a); g.vertexAttribPointer(a, 2, g.FLOAT, false, 0, 0); g.drawArrays(g.TRIANGLE_STRIP, 0, 4); g.disableVertexAttribArray(a); }
    size(4, 4);   // fails here, before anything is shown, where float targets cannot be drawn to
    return {
      // data: per point x, y (css px), depth (css px), radius (css px), colour (0..1), brightness
      draw: function (data, count, w, h, q, span, melt, smooth, c0, c1) {
        var W = Math.max(1, Math.round(w * q)), H = Math.max(1, Math.round(h * q));
        if (cv.width !== W || cv.height !== H) { cv.width = W; cv.height = H; }
        size(W, H); g.viewport(0, 0, W, H); g.disable(g.BLEND);
        g.bindFramebuffer(g.FRAMEBUFFER, FB[0]); g.clearColor(0, 0, 0, 0); g.clearDepth(1);
        g.enable(g.DEPTH_TEST); g.depthFunc(g.LESS); g.clear(g.COLOR_BUFFER_BIT | g.DEPTH_BUFFER_BIT);
        g.useProgram(splat); g.uniform2f(U(splat, "res"), w, h); g.uniform1f(U(splat, "q"), q); g.uniform1f(U(splat, "span"), span);
        g.bindBuffer(g.ARRAY_BUFFER, buf); g.bufferData(g.ARRAY_BUFFER, data.subarray(0, count * 6), g.DYNAMIC_DRAW);
        g.enableVertexAttribArray(aP); g.vertexAttribPointer(aP, 2, g.FLOAT, false, 24, 0);
        g.enableVertexAttribArray(aD); g.vertexAttribPointer(aD, 4, g.FLOAT, false, 24, 8);
        g.drawArrays(g.POINTS, 0, count); g.disableVertexAttribArray(aP); g.disableVertexAttribArray(aD); g.disable(g.DEPTH_TEST);
        g.useProgram(blur); g.uniform1i(U(blur, "t"), 0); g.activeTexture(g.TEXTURE0);
        g.uniform1f(U(blur, "rad"), (1.5 + 4 * smooth + 10 * melt) * q); g.uniform1f(U(blur, "sz"), 3 + 4 * smooth + 24 * melt);
        g.bindFramebuffer(g.FRAMEBUFFER, FB[1]); g.bindTexture(g.TEXTURE_2D, T[0]); g.uniform2f(U(blur, "dir"), 1, 0); quadPass(blur);
        g.bindFramebuffer(g.FRAMEBUFFER, FB[0]); g.bindTexture(g.TEXTURE_2D, T[1]); g.uniform2f(U(blur, "dir"), 0, 1); quadPass(blur);
        g.bindFramebuffer(g.FRAMEBUFFER, null); g.clear(g.COLOR_BUFFER_BIT);
        g.useProgram(shade); g.bindTexture(g.TEXTURE_2D, T[0]); g.uniform1i(U(shade, "t"), 0);
        g.activeTexture(g.TEXTURE1); g.bindTexture(g.TEXTURE_2D, mc); g.uniform1i(U(shade, "mc"), 1); g.activeTexture(g.TEXTURE0);
        g.uniform1f(U(shade, "q"), q); g.uniform1f(U(shade, "hasMc"), hasMc); g.uniform3fv(U(shade, "c0"), c0); g.uniform3fv(U(shade, "c1"), c1);
        quadPass(shade);
      }
    };
  }
  var GL = null;
  try { GL = initGL(); } catch (e) { GL = null; }
  if (!GL) { var fresh = cv.cloneNode(false); cv.parentNode.replaceChild(fresh, cv); cv = fresh; }   // a canvas that tried WebGL cannot draw in 2D
  var ctx = GL ? null : (cv.getContext ? cv.getContext("2d") : null);
  if (!GL && !ctx) { if (stage) stage.hidden = true; return; }   // no canvas: the cards still read on their own
  cv.addEventListener("webglcontextlost", function (e) { e.preventDefault(); if (stage) stage.hidden = true; });

  var VERTS = new Float32Array((n + EXTRA) * 6);
  var buckets = [0, 1].map(function () { return [0, 1, 2, 3, 4, 5].map(function () { return []; }); });
  var COLORS = null;
  function colors() { if (!COLORS) COLORS = [rgbOf("--violet-rgb"), rgbOf("--cyan-rgb")]; return COLORS; }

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
    if (ctx && (cv.width !== Math.round(w * dpr) || cv.height !== Math.round(h * dpr))) { cv.width = Math.round(w * dpr); cv.height = Math.round(h * dpr); }

    var swapT = calm ? 1 : Math.min(1, (now - swapAt) / SWAP), swapping = swapT < 1 && oldSet;
    if (swapping) active = true;
    // how molten the metal is: most halfway between two shapes, solid at each one
    var fr = shown - Math.floor(shown), melt = calm ? 0 : Math.sin(Math.PI * fr);
    if (swapping) melt = Math.max(melt, Math.sin(Math.PI * swapT));
    var base = (phone ? 3.4 : 4.2) * (1 + 0.9 * melt);
    var f0 = Math.min(SHAPES.length - 2, Math.floor(shown)), smooth = SHAPES[f0].smooth + (SHAPES[f0 + 1].smooth - SHAPES[f0].smooth) * ease(Math.max(0, Math.min(1, shown - f0)));
    var S = Math.min(w * 0.44, h * 0.6), cx = w / 2, cy = h / 2, count = 0, b, k;
    if (ctx) for (b = 0; b < 2; b++) for (k = 0; k < 6; k++) buckets[b][k].length = 0;
    for (var j = 0; j < n; j++) {
      pointAt(SHAPES, shown, j, calm, P1);
      if (swapping) {   // melting from the other story: the same stagger and swirl as a scroll step
        pointAt(oldSet, oldShown, j, calm, P0);
        var v = ease(Math.max(0, Math.min(1, swapT * 1.5 - DELAY[j] * 0.5))), sw = Math.sin(Math.PI * v) * 0.3;
        for (var e = 0; e < 4; e++) P1[e] = P0[e] + (P1[e] - P0[e]) * v;
        P1[5] = P0[5] + (P1[5] - P0[5]) * v;
        P1[0] += sw * Math.sin(clock * 0.0013 + PH[j * 3]); P1[1] += sw * Math.cos(clock * 0.0011 + PH[j * 3 + 1]);
        if (v <= 0.5) P1[4] = P0[4];
      }
      var x = P1[0], y = P1[1], z = P1[2], br = P1[3];
      var ps = 1 / (1 + z * 0.35), depth = Math.max(0.35, Math.min(1, 0.75 - z * 0.3));
      var X = cx + x * S * ps, Y = cy - y * S * ps;
      if (ctx) { buckets[P1[4]][Math.max(0, Math.min(5, Math.floor(br * depth * 6)))].push(X, Y); continue; }
      var o = count * 6; VERTS[o] = X; VERTS[o + 1] = Y; VERTS[o + 2] = z * S; VERTS[o + 3] = base * P1[5] * ps; VERTS[o + 4] = P1[4]; VERTS[o + 5] = br; count++;
    }
    // at rest on the neuron or the pathway: three beads run along it, from start to end
    var rest = !swapping && !calm && active && shown === Math.round(shown) ? SHAPES[shown] : null, beads = [];
    if (rest && rest.route && rest.route.length > 1) {
      var rt = rest.route, a = spinAt(rest, clock), c = Math.cos(a), s = Math.sin(a);
      for (k = 0; k < 3; k++) {
        var f = ((clock * (story === "anat" ? 0.0004 : 0.0005) + k / 3) % 1) * (rt.length - 1), i0 = Math.floor(f), ft = f - i0, q0 = rt[i0], q1 = rt[i0 + 1];
        var bx = q0[0] + (q1[0] - q0[0]) * ft, by = q0[1] + (q1[1] - q0[1]) * ft, bz = q0[2] + (q1[2] - q0[2]) * ft;
        beads.push(cx + (bx * c + bz * s) * S, cy - by * S, (-bx * s + bz * c) * S - 20);
      }
    }
    var col = colors();
    if (GL) {
      for (k = 0; k < beads.length; k += 3) { var ob = count * 6; VERTS[ob] = beads[k]; VERTS[ob + 1] = beads[k + 1]; VERTS[ob + 2] = beads[k + 2]; VERTS[ob + 3] = 7; VERTS[ob + 4] = 1; VERTS[ob + 5] = 1; count++; }
      GL.draw(VERTS, count, w, h, phone ? Math.min(dpr, 1.5) : dpr, S * 4, melt, smooth, col[0], col[1]);
    } else {
      var g = ctx; g.setTransform(dpr, 0, 0, dpr, 0, 0); g.clearRect(0, 0, w, h);
      var sz = n > 2000 ? 1.6 : 2, rgb = [css("--violet-rgb"), css("--cyan-rgb")];
      for (b = 0; b < 2; b++) for (k = 0; k < 6; k++) {
        var pts = buckets[b][k]; if (!pts.length) continue;
        g.fillStyle = "rgba(" + rgb[b] + "," + (0.32 + k * 0.136) + ")"; g.beginPath();
        for (var q = 0; q < pts.length; q += 2) g.rect(pts[q], pts[q + 1], sz, sz);
        g.fill();
      }
      g.fillStyle = css("--text");
      for (k = 0; k < beads.length; k += 3) { g.beginPath(); g.arc(beads[k], beads[k + 1], 2.6, 0, 6.283); g.fill(); }
    }
    if (!swapping) oldSet = null;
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
    if (!stage || window.innerWidth >= 760) return;
    var under = stage.getBoundingClientRect().bottom + 12 - e.target.getBoundingClientRect().top;
    if (under > 0) window.scrollBy({ top: -under, behavior: "instant" });
  });

  if ("IntersectionObserver" in window) {
    new IntersectionObserver(function (es) { visible = es[0].isIntersecting; if (visible) { readScroll(); wake(); } }, { rootMargin: "100px 0px" }).observe(sec);
  } else visible = true;
  window.addEventListener("scroll", readScroll, { passive: true });
  window.addEventListener("resize", function () { placeStage(); readScroll(); });
  document.addEventListener("visibilitychange", function () { if (!document.hidden) wake(); });
  if (still.addEventListener) still.addEventListener("change", readScroll);
  // changing path swaps the story: the metal melts from the old story's shape into the new one's
  var oldSet = null, oldShown = 0, swapAt = -1e9, SWAP = 1500;
  window.addEventListener("gyrafold:path", function () {
    requestAnimationFrame(function () {
      COLORS = null;   // the look's colours change with the path
      var k = which(); if (k === story) { wake(); return; }
      steps.forEach(function (s) { s.classList.remove("on"); s.style.marginBottom = ""; });
      oldSet = SHAPES; oldShown = shown; swapAt = performance.now();
      story = k; SHAPES = SETS[k]; steps = stepsOf(k);
      placeStage(); readScroll(); shown = target;
    });
  });

  // load the brain mesh (the same file the hero uses) and the anatomy points once the section is near
  var loaded = false;
  function load() {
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
      var nb = brainFrom({ P: P, I: I, cum: cum, total: total });
      SETS.cog[0] = nb;
      SETS.anat.forEach(function (s, k) { if (s === brain) SETS.anat[k] = nb; });   // stand-ins the real data has not replaced yet
      brain = nb; wake();
    }).catch(function () {});
    fetch("./assets/story-points.bin").then(function (r) { return r.ok ? r.arrayBuffer() : Promise.reject(); }).then(function (buf) {
      var dv = new DataView(buf);
      if (dv.getUint32(0, true) !== 0x50545347 || dv.getUint32(4, true) !== 1) return;   // "GSTP", version 1
      var ns = dv.getUint32(8, true), o = 12, head = [];
      for (var k = 0; k < ns; k++) {
        var name = ""; for (var c = 0; c < 8; c++) { var ch = dv.getUint8(o + c); if (ch) name += String.fromCharCode(ch); }
        head.push([name, dv.getUint32(o + 8, true), dv.getUint32(o + 12, true)]); o += 16;
      }
      var got = {};
      head.forEach(function (hd) {
        var view = new DataView(buf, o, hd[1] * 8); o += hd[1] * 8;
        var route = []; for (var r = 0; r < hd[2]; r++) { route.push([dv.getInt16(o, true) / 32767, dv.getInt16(o + 2, true) / 32767, dv.getInt16(o + 4, true) / 32767]); o += 6; }
        got[hd[0]] = fromData(view, hd[1], route, hd[0] === "nervous" ? "sway" : "none", { nervous: 0.45, pathway: 1, slice: 2 }[hd[0]] || 1, { nervous: 0.1, pathway: 0.45 }[hd[0]] || 1);
      });
      ["nervous", "pathway", "slice"].forEach(function (nm, k) { if (got[nm]) SETS.anat[k + 1] = got[nm]; });
      wake();
    }).catch(function () {});
  }
  if ("IntersectionObserver" in window) new IntersectionObserver(function (es, ob) { if (es[0].isIntersecting) { load(); ob.disconnect(); } }, { rootMargin: "800px 0px" }).observe(sec);
  else load();

  placeStage(); readScroll(); shown = target;
  window.addEventListener("load", placeStage);
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(placeStage);
})();
