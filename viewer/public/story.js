/* The home page's two moving brains share this one engine:
     the hero:  a brain that turns slowly at the top of the page. Liquid metal on the anatomy path, a dense point
                cloud on the cognition path and before a path is picked. The flat picture shows until it is ready.
     the story: one cloud that changes shape as the visitor scrolls past four steps.
                cognition: brain -> neuron -> network -> signal, a point cloud drawn on the GPU (40,000 points on phones,
                up to 150,000 on desktop): assets/story-cog-a.bin and -b.bin, built by scripts/export_story_cloud.py.
                anatomy:   brain -> nervous system -> a pathway -> a scan, drawn as liquid metal (the points melt into one
                reflective surface), sampled from real data: assets/story-points.bin (scripts/export_story_points.py).
   Each canvas has its own WebGL2 context but the same shaders, shapes and data. Only the one more in view animates.
   WebGL2 when there is one, else plain dots on a 2D canvas. No libraries. */
(function () {
  "use strict";
  var root = document.documentElement;
  var sec = document.getElementById("story"), storyCv = document.getElementById("story-cloud");
  var heroCv = document.getElementById("hero-gpu"), heroWrap = heroCv && heroCv.parentNode;
  // one model for the top of the page: a fixed canvas behind the content draws the hero brain and the story as one
  // object, which travels from the hero to the story stage as the page scrolls
  var travelCv = document.getElementById("travel-cloud");
  if (travelCv && !(heroCv && sec && storyCv && typeof DecompressionStream !== "undefined")) travelCv = null;
  if (travelCv) root.classList.add("travel");
  if (!(sec && storyCv) && !heroCv) return;

  function path() { return root.getAttribute("data-path"); }
  function which() { return path() === "anatomy" ? "anat" : "cog"; }
  var still = window.matchMedia ? matchMedia("(prefers-reduced-motion: reduce)") : { matches: false };
  var phone = window.innerWidth < 700;
  var n = phone ? 3500 : 6000;   // points for the liquid metal and the 2D fallback

  function rng(a) { return function () { a |= 0; a = a + 0x6D2B79F5 | 0; var t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
  var R = rng(907);
  var DELAY = new Float32Array(n), PH = new Float32Array(n * 3);
  for (var i = 0; i < n; i++) DELAY[i] = R();
  for (i = 0; i < n * 3; i++) PH[i] = R() * 6.283;

  // a shape for the metal and the 2D dots: n points, each with a brightness and a colour (0 violet, 1 cyan)
  function shape(fill, opts) {
    var s = { pos: new Float32Array(n * 3), bright: new Float32Array(n), hue: new Uint8Array(n), spin: "none", wave: false, blob: 1, scale: 1, smooth: 1 };   // blob: drop size; smooth: how much the resting metal flows together
    for (var k in opts) s[k] = opts[k];
    for (var j = 0; j < n; j++) { s.bright[j] = 0.85; fill(j, s.pos, s.bright, s.hue); }
    return s;
  }
  function put(p, j, x, y, z) { p[j * 3] = x; p[j * 3 + 1] = y; p[j * 3 + 2] = z; }
  var r0 = rng(11);
  var egg = shape(function (j, pos) { var u = r0() * 6.283, v = Math.acos(2 * r0() - 1); put(pos, j, 0.95 * Math.sin(v) * Math.cos(u), 0.62 * Math.cos(v), 0.7 * Math.sin(v) * Math.sin(u)); }, { spin: "full", blob: 2.5 });   // stands in until the data loads

  // anatomy brain: random points on the site's own mesh (assets/brain-hero.bin)
  function brainFrom(tri) {
    var r = rng(11);
    return shape(function (j, pos) {
      var P = tri.P, I = tri.I, cum = tri.cum, a = r() * tri.total, lo = 0, hi = cum.length - 1;
      while (lo < hi) { var m = (lo + hi) >> 1; if (cum[m] < a) lo = m + 1; else hi = m; }
      var s = r(), t = r(); if (s + t > 1) { s = 1 - s; t = 1 - t; }
      function p(k) { var A = P[I[lo * 3] * 3 + k]; return A + s * (P[I[lo * 3 + 1] * 3 + k] - A) + t * (P[I[lo * 3 + 2] * 3 + k] - A); }
      put(pos, j, -p(1) * 0.95, p(2) * 0.95, p(0) * 0.95);   // seen from the left
    }, { spin: "full", blob: 2.5 });
  }
  // anatomy: real data, once assets/story-points.bin has loaded
  function fromData(view, nn, route, spin, blob, smooth) {
    var s = shape(function (j, pos, bright, hue) {
      var o = (j % nn) * 8;
      put(pos, j, view.getInt16(o, true) / 32767, view.getInt16(o + 2, true) / 32767, view.getInt16(o + 4, true) / 32767);
      hue[j] = view.getUint8(o + 6); bright[j] = view.getUint8(o + 7) / 255;
    }, { spin: spin, blob: blob, smooth: smooth, vary: spin === "none" && route.length > 0 });
    s.route = route;
    return s;
  }
  // cognition: an even sample of the GPU cloud, for the metal while the path changes and for the 2D fallback
  var COG_OPTS = [{ spin: "full", blob: 2.5 }, { spin: "sway" }, { spin: "sway", blob: 1.2 }, { wave: true, blob: 1.1 }];
  function fromCloud(c, k) {
    var p = c.shapes[k].pos, col = c.shapes[k].col, m = c.core;
    return shape(function (j, pos, bright, hue) {
      var i = Math.floor(j * m / n);
      put(pos, j, p[i * 3], p[i * 3 + 1], p[i * 3 + 2]); hue[j] = col[i] >> 7; bright[j] = (col[i] & 127) / 127;
    }, COG_OPTS[k]);
  }
  var SETS = { cog: [egg, egg, egg, egg], anat: [egg, egg, egg, egg] };

  // ── where each point is, for a shape at a moment (the GPU cloud does the same in its vertex shader) ──
  var SPIN = ["full", "sway", "sway", "none"], KG = [1, 0.4, 0.8, 0.55];   // per shape: spin, and how bright each point is (thin shapes pack points closer)
  function spinAt(s, now) { return s === "full" ? now * 0.00022 : s === "sway" ? Math.sin(now * 0.0004) * 0.4 : 0; }
  // ang: a turn set by the caller (the hero), in place of the shape's own
  function world(s, j, now, ang, out) {
    var x = s.pos[j * 3], y = s.pos[j * 3 + 1], z = s.pos[j * 3 + 2];
    if (s.wave) { var row = Math.round((0.72 - y) / 0.205), big = row >= 6; y += (big ? 0.06 : 0.025) * Math.sin(x * (big ? 26 : 13) + now * 0.004 + row * 1.7); }
    var a = ang === null ? spinAt(s.spin, now) : ang, c = Math.cos(a), si = Math.sin(a);
    var sc = s.scale;
    out[0] = (x * c + z * si) * sc; out[1] = y * sc; out[2] = (-x * si + z * c) * sc;
  }
  function css(v) { return getComputedStyle(root).getPropertyValue(v).trim(); }
  function rgbOf(v) { var p = css(v).split(",").map(Number); return p.length === 3 && p.every(isFinite) ? [p[0] / 255, p[1] / 255, p[2] / 255] : [0.6, 0.6, 0.7]; }
  function ease(p) { return p < 0.5 ? 4 * p * p * p : 1 - Math.pow(-2 * p + 2, 3) / 2; }
  var A = [0, 0, 0], B = [0, 0, 0];
  // one point of a story at a scroll position: x, y, z, brightness, colour (0 or 1), drop size
  var SPREAD = 0;   // extra break-up while the model travels from the hero to the stage (0 to 1)
  function pointAt(set, sh, j, calm, clock, ang, out) {
    var from = Math.min(set.length - 2, Math.floor(sh)), t = Math.max(0, Math.min(1, sh - from)), sa = set[from], sb = set[from + 1];
    world(sa, j, clock, ang, A); world(sb, j, clock, ang, B);
    // each point leaves and arrives on its own clock, so the shape streams rather than slides
    var u = ease(Math.max(0, Math.min(1, t * 1.3 - DELAY[j] * 0.3))), lq = calm ? 0 : Math.max(Math.sin(Math.PI * t) * 0.26, SPREAD * 0.55);
    out[0] = A[0] + (B[0] - A[0]) * u + lq * Math.sin(clock * 0.0013 + PH[j * 3]);
    out[1] = A[1] + (B[1] - A[1]) * u + lq * Math.cos(clock * 0.0011 + PH[j * 3 + 1]);
    out[2] = A[2] + (B[2] - A[2]) * u + lq * Math.sin(clock * 0.0009 + PH[j * 3 + 2]);
    out[3] = sa.bright[j] + (sb.bright[j] - sa.bright[j]) * u;
    out[4] = u > 0.5 ? sb.hue[j] : sa.hue[j];
    var da = sa.vary ? sa.blob * (0.45 + 0.85 * sa.bright[j]) : sa.blob, db = sb.vary ? sb.blob * (0.45 + 0.85 * sb.bright[j]) : sb.blob;
    out[5] = da + (db - da) * u;
  }

  // ── loading: each file once, shared by both canvases ──
  var DATA = { core: null }, asked = {}, views = [];
  var gen = 0;   // counts data arrivals, so a still view knows when to draw again
  function notify() { gen++; views.forEach(function (v) { v.data(); }); }   // each view looks its shapes up afresh
  function bin(url) { return fetch(url).then(function (r) { return r.ok ? r.arrayBuffer() : Promise.reject(); }); }
  // a cloud file: gzip, then "GSCL", version, shapes, points; per shape min and step; positions as delta-coded uint16 byte planes; colour bytes
  function readCloud(gz) {
    return new Response(new Blob([gz]).stream().pipeThrough(new DecompressionStream("gzip"))).arrayBuffer().then(function (buf) {
      var dv = new DataView(buf);
      if (buf.byteLength < 16 || dv.getUint32(0, true) !== 0x4C435347 || dv.getUint32(4, true) !== 1) return Promise.reject();
      var ns = dv.getUint32(8, true), np = dv.getUint32(12, true);
      if (ns !== 4 || !np || np > 200000 || buf.byteLength !== 16 + ns * (24 + 7 * np)) return Promise.reject();
      var o = 16 + ns * 24, by = new Uint8Array(buf), out = [];
      for (var s = 0; s < ns; s++) {
        var pos = new Float32Array(np * 3);
        for (var ax = 0; ax < 3; ax++) {
          var mn = dv.getFloat32(16 + s * 24 + ax * 4, true), st = dv.getFloat32(16 + s * 24 + 12 + ax * 4, true), qv = 0;
          for (var i = 0; i < np; i++) { qv = (qv + by[o + i] + (by[o + np + i] << 8)) & 65535; pos[i * 3 + ax] = mn + qv * st; }
          o += np * 2;
        }
        out.push({ pos: pos });
      }
      for (s = 0; s < ns; s++) { out[s].col = by.slice(o, o + np); o += np; }
      return { count: np, shapes: out };
    });
  }
  // each file is asked for once at a time; a failed load is forgotten, so a later visit to that path tries again
  function once(key, make) { return asked[key] || (asked[key] = make().catch(function () { delete asked[key]; })); }
  function loadCog() {
    return once("cog", function () {
      if (typeof DecompressionStream === "undefined") return Promise.reject();
      return bin("./assets/story-cog-a.bin").then(readCloud).then(function (c) {
        c.core = c.count; DATA.core = c;
        [0, 1, 2, 3].forEach(function (k) { SETS.cog[k] = fromCloud(c, k); });
        notify();
      });
    });
  }
  function loadBrain() {
    return once("brain", function () {
      return bin("./assets/brain-hero.bin").then(function (buf) {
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
        SETS.anat.forEach(function (s, k) { if (s === egg) SETS.anat[k] = nb; });   // the brain stands in until the anatomy data arrives
        notify();
      });
    });
  }
  function loadAnat() {
    return once("anat", function () {
      return bin("./assets/story-points.bin").then(function (buf) {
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
        notify();
      });
    });
  }
  function hasData(k) { return k === "anat" ? SETS.anat[0] !== egg : !!(DATA.core || SETS.cog[0] !== egg); }
  function loadFor(k) { return k === "anat" ? loadBrain() : loadCog(); }

  // ── only the canvas with more of itself on screen animates; the other keeps its last frame ──
  function seenArea(cv) {
    var r = cv.getBoundingClientRect(), w = Math.min(r.right, window.innerWidth) - Math.max(r.left, 0), h = Math.min(r.bottom, window.innerHeight) - Math.max(r.top, 0);
    return w > 0 && h > 0 ? w * h : 0;
  }
  function owner() {
    var best = null, ba = 0;
    views.forEach(function (v) { if (!v.seen()) return; var a = seenArea(v.canvas()); if (a > ba) { ba = a; best = v; } });
    return best;
  }

  // ── WebGL2: liquid metal for anatomy, a point cloud for cognition ──
  var EXTRA = 3;   // the moving beads on a pathway
  function initGL(cv, poke) {
    var g = cv.getContext("webgl2", { alpha: true, premultipliedAlpha: true, antialias: false, depth: false, stencil: false });
    if (!g || !g.getExtension("EXT_color_buffer_float")) return null;
    var V = "#version 300 es\n", F = V + "precision highp float;precision highp sampler2D;\n";
    function sh(type, src) { var s = g.createShader(type); g.shaderSource(s, src); g.compileShader(s); if (!g.getShaderParameter(s, g.COMPILE_STATUS)) throw new Error(g.getShaderInfoLog(s)); return s; }
    function prog(vs, fs) { var p = g.createProgram(); g.attachShader(p, sh(g.VERTEX_SHADER, vs)); g.attachShader(p, sh(g.FRAGMENT_SHADER, fs)); g.linkProgram(p); if (!g.getProgramParameter(p, g.LINK_STATUS)) throw new Error(g.getProgramInfoLog(p)); return p; }
    function U(p, names) { var o = {}; names.split(" ").forEach(function (nm) { o[nm] = g.getUniformLocation(p, nm); }); return o; }
    var FULL = V + "void main(){gl_Position=vec4(vec2(gl_VertexID&1,gl_VertexID>>1)*4.-1.,0.,1.);}";   // one triangle over the screen

    // ── liquid metal in true 3D: every point is drawn as a small sphere with its real depth, the depth is smoothed so
    //    the spheres flow into one surface (a little at rest, a lot while the shape is changing), and the surface is lit
    //    with a chrome reflection rendered in Blender (assets/story-matcap.webp, scripts/make_story_matcap.py) ──
    // 1. spheres: depth (css px, smaller is nearer), colour, brightness, coverage
    var splat = prog(
      V + "in vec2 aP;in vec4 aD;uniform vec2 res;uniform float q;out vec4 v;" +
      "void main(){gl_Position=vec4(aP.x/res.x*2.-1.,1.-aP.y/res.y*2.,0.,1.);gl_PointSize=aD.y*2.*q;v=aD;}",
      F + "in vec4 v;uniform float span;out vec4 o;" +
      "void main(){vec2 c=gl_PointCoord*2.-1.;float d=dot(c,c);if(d>1.)discard;float z=v.x-sqrt(1.-d)*v.y;" +
      "gl_FragDepth=clamp(.5+z/span,0.,1.);o=vec4(z,v.z,v.w,1.);}");
    // 2. smoothing, one direction at a time; it keeps apart what lies far apart in depth
    var blur = prog(FULL,
      F + "uniform sampler2D t;uniform vec2 dir;uniform float rad;uniform float sz;out vec4 o;" +
      "void main(){ivec2 p=ivec2(gl_FragCoord.xy),m=textureSize(t,0)-1;vec4 c=texelFetch(t,p,0);float zc=c.r/max(c.a,1e-4);" +
      "vec4 acc=vec4(0.);float ws=0.;for(int i=-10;i<=10;i++){float f=float(i)/10.;vec4 s=texelFetch(t,clamp(p+ivec2(round(dir*f*rad)),ivec2(0),m),0);" +
      "float w=exp(-f*f*2.5);if(c.a>.01&&s.a>.01){float dz=s.r/s.a-zc;w*=exp(-dz*dz/(2.*sz*sz));}acc+=w*s;ws+=w;}o=acc/ws;}");
    // 3. light the surface: its slope from the smoothed depth, its colour from the chrome ball
    var shade = prog(FULL,
      F + "uniform sampler2D t;uniform sampler2D mc;uniform float q;uniform float hasMc;uniform float fade;uniform vec3 c0;uniform vec3 c1;out vec4 o;" +
      "float Z(vec4 s,float z0){return s.a>.05?s.r/s.a:z0;}" +
      "void main(){ivec2 p=ivec2(gl_FragCoord.xy),m=textureSize(t,0)-1,X=ivec2(1,0),Y=ivec2(0,1);vec4 s=texelFetch(t,p,0);float a=s.a;if(a<.12){o=vec4(0.);return;}" +
      "float z=s.r/a,hue=clamp(s.g/a,0.,1.),br=clamp(s.b/a,0.,1.);" +
      "vec4 nr=texelFetch(t,min(p+X,m),0),nl=texelFetch(t,max(p-X,ivec2(0)),0),nu=texelFetch(t,min(p+Y,m),0),nd=texelFetch(t,max(p-Y,ivec2(0)),0);" +
      "float dx=(Z(nr,z)-Z(nl,z))*q*.5,dy=(Z(nu,z)-Z(nd,z))*q*.5,ax=nr.a-nl.a,ay=nu.a-nd.a;" +
      "vec3 n=normalize(vec3(dx-ax*1.6,-dy-ay*1.6,1.));" +   // the depth grows downward on screen, the texture rows upward
      "float l=hasMc>.5?texture(mc,n.xy*.49+.5).r:(.25+.75*pow(max(dot(n,normalize(vec3(-.4,.55,1.))),0.),3.));" +
      "vec3 tint=mix(c0,c1,hue);vec3 col=l*mix(vec3(1.),tint*1.55,.62)+pow(l,6.)*.35;col*=.4+.6*br;" +
      "float al=smoothstep(.12,.5,a)*fade;o=vec4(col*al,al);}");

    // ── the point cloud: every shape's positions sit in GPU buffers; the vertex shader blends the current shape into the
    //    next with each point's own delay, adds a curl-noise drift mid-change, and sizes and dims each point by depth.
    //    spin.x < -50 means "use the turn in ang" (the hero sets its own) ──
    var cloud = prog(
      V + "in vec3 aA;in vec3 aB;in float cA;in float cB;" +
      "uniform vec2 res;uniform vec2 cen;uniform float S;uniform float q;uniform float t;uniform float clock;uniform vec2 spin;uniform vec2 kind;uniform vec2 gk;" +
      "uniform float gain;uniform float fade;uniform float scatter;uniform float calm;uniform vec3 c0;uniform vec3 c1;out vec4 vC;" +
      "float h(float n){return fract(sin(n*.0137+1.7)*43758.5453);}" +
      "vec3 rot(vec3 p,float a){float c=cos(a),s=sin(a);return vec3(p.x*c+p.z*s,p.y,-p.x*s+p.z*c);}" +
      "vec3 wave(vec3 p,float k){if(k>2.5){float r=floor((.72-p.y)/.205+.5),b=step(5.5,r);p.y+=mix(.025,.06,b)*sin(p.x*mix(13.,26.,b)+clock*.004+r*1.7);}return p;}" +
      // two layers of a field with no divergence (the curl of sines), so the drift swirls instead of spreading
      "vec3 curl(vec3 p,float T){return -vec3(cos(1.7*p.z+T),cos(1.7*p.x+T*1.3+2.),cos(1.7*p.y+T*.7+4.))+.5*vec3(cos(3.3*p.y+T*1.1+1.),cos(3.3*p.z+T*.9+3.),cos(3.3*p.x+T*1.2+5.));}" +
      // signals: pulses run along the axon (neuron) and sweep through the layers (network)
      "float pulse(float k,vec3 p,float cy){if(k>.5&&k<1.5){float x=(p.x+.55)/1.5,s=0.;for(int i=0;i<3;i++){float d=x-fract(clock*.0004+float(i)/3.);s+=exp(-d*d*200.);}return s*cy;}" +
      "if(k>1.5&&k<2.5){float d=(p.x+.85)/1.7-fract(clock*.00025);return exp(-d*d*90.)*(.6+.4*cy);}return 0.;}" +
      "void main(){float id=float(gl_VertexID),d=h(id);" +
      "vec3 A=rot(wave(aA,kind.x),spin.x),B=rot(wave(aB,kind.y),spin.y);" +
      "float u=clamp(t*1.3-(d*.7+clamp(aA.x*.5+.5,0.,1.)*.3)*.3,0.,1.);u=u<.5?4.*u*u*u:1.-pow(-2.*u+2.,3.)/2.;" +
      "float mid=max(sin(3.14159*t)*(1.-calm),scatter);vec3 P=mix(A,B,u);" +
      "P+=curl(P*1.2,clock*.0006)*.07*mid+(vec3(h(id+1.),h(id+2.),h(id+3.))-.5)*.3*mid*mid;" +
      "float ps=1./(1.+P.z*.35);vec2 sp=cen+vec2(P.x,-P.y)*S*ps;gl_Position=vec4(sp.x/res.x*2.-1.,1.-sp.y/res.y*2.,0.,1.);" +
      "gl_PointSize=mix(1.,2.,clamp(.55-P.z*.6,0.,1.))*q;" +
      "float va=cA*255.,vb=cB*255.,ha=step(127.5,va),hb=step(127.5,vb),hue=mix(ha,hb,u),br=mix(mod(va,128.),mod(vb,128.),u)/127.;" +
      "float glow=(pulse(kind.x,aA,ha)*(1.-u)+pulse(kind.y,aB,hb)*u)*(1.-mid)*(1.-calm);" +
      "float a=gain*mix(gk.x,gk.y,u)*br*clamp(.8-P.z*.5,.3,1.1)*(1.+glow*2.5)*fade;vC=vec4(mix(c0,c1,clamp(hue+glow,0.,1.))*a,a);}",
      F + "in vec4 vC;out vec4 o;void main(){vec2 c=gl_PointCoord*2.-1.;float r=dot(c,c);if(r>1.)discard;o=vC*exp(-r*2.5);}");

    function tex() { var t = g.createTexture(); g.bindTexture(g.TEXTURE_2D, t); [g.TEXTURE_MIN_FILTER, g.TEXTURE_MAG_FILTER].forEach(function (k) { g.texParameteri(g.TEXTURE_2D, k, g.NEAREST); }); g.texParameteri(g.TEXTURE_2D, g.TEXTURE_WRAP_S, g.CLAMP_TO_EDGE); g.texParameteri(g.TEXTURE_2D, g.TEXTURE_WRAP_T, g.CLAMP_TO_EDGE); return t; }
    var T = [tex(), tex()], FB = [g.createFramebuffer(), g.createFramebuffer()], depth = g.createRenderbuffer(), fw = 0, fh = 0, dead = false;
    function size(W, H) {
      if (W === fw && H === fh) return;
      g.bindRenderbuffer(g.RENDERBUFFER, depth); g.renderbufferStorage(g.RENDERBUFFER, g.DEPTH_COMPONENT16, W, H);
      for (var k = 1; k >= 0; k--) {
        g.bindTexture(g.TEXTURE_2D, T[k]); g.texImage2D(g.TEXTURE_2D, 0, g.RGBA16F, W, H, 0, g.RGBA, g.HALF_FLOAT, null);
        g.bindFramebuffer(g.FRAMEBUFFER, FB[k]); g.framebufferTexture2D(g.FRAMEBUFFER, g.COLOR_ATTACHMENT0, g.TEXTURE_2D, T[k], 0);
        if (!k) g.framebufferRenderbuffer(g.FRAMEBUFFER, g.DEPTH_ATTACHMENT, g.RENDERBUFFER, depth);
        if (g.checkFramebufferStatus(g.FRAMEBUFFER) !== g.FRAMEBUFFER_COMPLETE) throw new Error("no float target");
      }
      fw = W; fh = H;
    }
    // the chrome ball, from Blender; until it has loaded, a plain highlight stands in
    var mc = g.createTexture(), hasMc = 0, img = new Image();
    g.bindTexture(g.TEXTURE_2D, mc); g.texImage2D(g.TEXTURE_2D, 0, g.RGBA, 1, 1, 0, g.RGBA, g.UNSIGNED_BYTE, new Uint8Array([128, 128, 128, 255]));
    img.onload = function () {
      if (dead || g.isContextLost()) return;
      g.activeTexture(g.TEXTURE1); g.bindTexture(g.TEXTURE_2D, mc); g.pixelStorei(g.UNPACK_FLIP_Y_WEBGL, true);
      g.texImage2D(g.TEXTURE_2D, 0, g.RGBA, g.RGBA, g.UNSIGNED_BYTE, img); g.pixelStorei(g.UNPACK_FLIP_Y_WEBGL, false);
      g.texParameteri(g.TEXTURE_2D, g.TEXTURE_MIN_FILTER, g.LINEAR); g.activeTexture(g.TEXTURE0);
      hasMc = 1; poke();
    };
    var uS = U(splat, "res q span"), uB = U(blur, "dir rad sz"), uH = U(shade, "q hasMc fade c0 c1");
    var uC = U(cloud, "res cen S q t clock spin kind gk gain fade scatter calm c0 c1");
    g.useProgram(shade); g.uniform1i(g.getUniformLocation(shade, "mc"), 1);   // the chrome ball on unit 1; the depth stays on unit 0
    g.activeTexture(g.TEXTURE1); g.bindTexture(g.TEXTURE_2D, mc); g.activeTexture(g.TEXTURE0);
    var vaoM = g.createVertexArray(), vaoC = g.createVertexArray();
    var buf = g.createBuffer(), aP = g.getAttribLocation(splat, "aP"), aD = g.getAttribLocation(splat, "aD");
    g.bindVertexArray(vaoM); g.bindBuffer(g.ARRAY_BUFFER, buf); g.enableVertexAttribArray(aP); g.enableVertexAttribArray(aD);
    g.vertexAttribPointer(aP, 2, g.FLOAT, false, 24, 0); g.vertexAttribPointer(aD, 4, g.FLOAT, false, 24, 8);
    var L = ["aA", "aB", "cA", "cB"].map(function (nm) { return g.getAttribLocation(cloud, nm); });
    g.bindVertexArray(vaoC); L.forEach(function (l) { g.enableVertexAttribArray(l); }); g.bindVertexArray(null);
    var CB = [];   // per shape: positions, colour bytes
    g.depthFunc(g.LESS);
    size(4, 4); img.src = "./assets/story-matcap.webp";   // fails here, before anything is shown, where float targets cannot be drawn to
    return {
      kill: function () { dead = true; var lose = !g.isContextLost() && g.getExtension("WEBGL_lose_context"); if (lose) lose.loseContext(); },
      // canvas sized and cleared for this frame
      begin: function (w, h, q) {
        var W = Math.max(1, Math.min(4096, Math.round(w * q))), H = Math.max(1, Math.min(4096, Math.round(h * q)));   // never larger than a texture can be
        if (cv.width !== W || cv.height !== H) { cv.width = W; cv.height = H; }
        g.bindFramebuffer(g.FRAMEBUFFER, null); g.viewport(0, 0, W, H); g.clearColor(0, 0, 0, 0); g.clear(g.COLOR_BUFFER_BIT);
      },
      // metal. data: per point x, y (css px), depth (css px), radius (css px), colour (0..1), brightness
      metal: function (data, count, w, h, q, span, u, melt, smooth, c0, c1, fade) {
        var W = cv.width, H = cv.height;
        g.activeTexture(g.TEXTURE0); size(W, H); g.viewport(0, 0, W, H); g.bindVertexArray(vaoM); g.bindBuffer(g.ARRAY_BUFFER, buf);
        g.bindFramebuffer(g.FRAMEBUFFER, FB[0]); g.enable(g.DEPTH_TEST); g.clear(g.COLOR_BUFFER_BIT | g.DEPTH_BUFFER_BIT);
        g.useProgram(splat); g.uniform2f(uS.res, w, h); g.uniform1f(uS.q, q); g.uniform1f(uS.span, span);
        g.bufferData(g.ARRAY_BUFFER, data.subarray(0, count * 6), g.DYNAMIC_DRAW);
        g.drawArrays(g.POINTS, 0, count); g.disable(g.DEPTH_TEST);
        g.useProgram(blur); g.uniform1f(uB.rad, (1.5 + 4 * smooth + 10 * melt) * u * q); g.uniform1f(uB.sz, (3 + 4 * smooth + 24 * melt) * u);
        g.bindFramebuffer(g.FRAMEBUFFER, FB[1]); g.bindTexture(g.TEXTURE_2D, T[0]); g.uniform2f(uB.dir, 1, 0); g.drawArrays(g.TRIANGLES, 0, 3);
        g.bindFramebuffer(g.FRAMEBUFFER, FB[0]); g.bindTexture(g.TEXTURE_2D, T[1]); g.uniform2f(uB.dir, 0, 1); g.drawArrays(g.TRIANGLES, 0, 3);
        g.bindFramebuffer(g.FRAMEBUFFER, null); g.useProgram(shade); g.bindTexture(g.TEXTURE_2D, T[0]);
        g.uniform1f(uH.q, q); g.uniform1f(uH.hasMc, hasMc); g.uniform1f(uH.fade, fade); g.uniform3fv(uH.c0, c0); g.uniform3fv(uH.c1, c1);
        g.drawArrays(g.TRIANGLES, 0, 3); g.bindVertexArray(null);
      },
      // the cloud's shapes, once loaded: Float32 positions and colour bytes per shape
      upload: function (shapes) {
        shapes.forEach(function (s, k) {
          if (!CB[k]) CB[k] = [g.createBuffer(), g.createBuffer()];
          g.bindBuffer(g.ARRAY_BUFFER, CB[k][0]); g.bufferData(g.ARRAY_BUFFER, s.pos, g.STATIC_DRAW);
          g.bindBuffer(g.ARRAY_BUFFER, CB[k][1]); g.bufferData(g.ARRAY_BUFFER, s.col, g.STATIC_DRAW);
        });
        if (g.isContextLost() || g.getError() === g.OUT_OF_MEMORY) throw new Error("no room for the cloud");
      },
      // p: from, t, count, w, h, q, S, cx, cy, spinA, spinB, gain, fade, scatter, calm, c0, c1
      cloud: function (p) {
        g.bindFramebuffer(g.FRAMEBUFFER, null); g.useProgram(cloud); g.bindVertexArray(vaoC);
        [[0, p.from, 0], [1, p.from + 1, 0], [2, p.from, 1], [3, p.from + 1, 1]].forEach(function (e) {
          g.bindBuffer(g.ARRAY_BUFFER, CB[e[1]][e[2]]);
          if (e[2]) g.vertexAttribPointer(L[e[0]], 1, g.UNSIGNED_BYTE, true, 0, 0); else g.vertexAttribPointer(L[e[0]], 3, g.FLOAT, false, 0, 0);
        });
        g.uniform2f(uC.res, p.w, p.h); g.uniform2f(uC.cen, p.cx, p.cy); g.uniform1f(uC.S, p.S); g.uniform1f(uC.q, p.q);
        g.uniform1f(uC.t, p.t); g.uniform1f(uC.clock, p.clock); g.uniform2f(uC.spin, p.spinA, p.spinB); g.uniform2f(uC.kind, p.from, p.from + 1); g.uniform2f(uC.gk, KG[p.from], KG[p.from + 1]);
        g.uniform1f(uC.gain, p.gain); g.uniform1f(uC.fade, p.fade); g.uniform1f(uC.scatter, p.scatter); g.uniform1f(uC.calm, p.calm);
        g.uniform3fv(uC.c0, p.c0); g.uniform3fv(uC.c1, p.c1);
        g.enable(g.BLEND); g.blendFunc(g.ONE, g.ONE);   // overlapping points add up to a soft glow
        g.drawArrays(g.POINTS, 0, p.count);
        g.disable(g.BLEND); g.bindVertexArray(null);
      }
    };
  }

  // ── one view: a canvas that draws the brain (hero) or the scroll story ──
  // cfg.hero: true for the hero; cfg.onReady(on): the hero has real data drawn (or lost it); cfg.onNoCanvas(): nothing can be drawn
  function View(cv, cfg) {
    var hero = !!cfg.hero, travel = !!cfg.place, self = {};
    var story = which(), SHAPES = SETS[story];
    var target = 0, shown = 0, inView = false, raf = 0, clock = 0, last = 0, stirred = 0, chained = false, ang = 0, ready = false;
    var SETTLE = 4000;   // the story's ambient motion stops this long after the last scroll, so nothing moves for long while someone reads
    var GL = null, ctx = null, CLOUD = null, calmUntil = 0;
    var TIERS = hero || phone ? [40000, 20000] : [150000, 100000, 60000, 40000, 20000], tier = 0, times = [];
    var VERTS = new Float32Array((n + EXTRA) * 6);   // per point: x, y, depth, radius (css px), colour, brightness
    var buckets = [0, 1].map(function () { return [0, 1, 2, 3, 4, 5].map(function () { return []; }); });
    var COLORS = null, P0 = [0, 0, 0, 0, 0, 1], P1 = [0, 0, 0, 0, 0, 1];
    var oldSet = null, oldShown = 0, swapAt = -1e9, SWAP = 1500, swapRev = false;
    var msN = 0, msSum = 0, oldReal = false, oldStory = story, stillKey = null;

    // plain dots on a 2D canvas: where WebGL2 is missing, its context is lost, or drawing fails.
    // A canvas that has had a WebGL context cannot draw in 2D, so a fresh one takes its place.
    function to2D() {
      if (ready) { ready = false; if (cfg.onReady) cfg.onReady(false); }   // the picture shows until the new canvas has drawn
      if (raf) { cancelAnimationFrame(raf); raf = 0; }
      if (GL) GL.kill();
      GL = null; CLOUD = null; stillKey = null; var fresh = cv.cloneNode(false); cv.parentNode.replaceChild(fresh, cv); cv = fresh;
      ctx = cv.getContext("2d");
      if (!ctx) { if (cfg.onNoCanvas) cfg.onNoCanvas(); return; }
      self.wake();
    }
    // a lazy view (the story, far down the page) makes its WebGL context only when it is about to be seen
    var started = false;
    function start() {
      if (started) return; started = true;
      try { GL = initGL(cv, function () { self.wake(); }); } catch (e) { GL = null; }
      if (GL) cv.addEventListener("webglcontextlost", function () { if (GL) to2D(); }, { once: true });
      if (!GL) to2D(); else self.data();
    }

    function govern(dt, now, drawn) {
      if (now < calmUntil || dt > 1000) { times = []; return; }   // loading and unpacking are not a fair test; over 1 s, the page was paused, not slow
      times.push(dt); if (times.length < 45) return;
      var avg = times.reduce(function (a, b) { return a + b; }, 0) / times.length; times = [];
      cv.dataset.ms = avg.toFixed(1);   // the measured frame time, for checks
      if (avg > 24) while (tier < TIERS.length - 1 && TIERS[tier] >= drawn) tier++;
    }
    function colors() {
      if (!COLORS) { var v = rgbOf("--violet-rgb"), c = rgbOf("--cyan-rgb"); COLORS = [v, c, [0.45 * v[0] + 0.55, 0.45 * v[1] + 0.55, 0.45 * v[2] + 0.55]]; }
      return COLORS;
    }
    // is what this view would draw made from real data (not the stand-in egg)?
    function real() { return story === "cog" ? (GL ? !!CLOUD : SETS.cog[0] !== egg) : SETS.anat[0] !== egg; }

    function frame(now) {
      raf = 0;
      if (!GL && !ctx) return;
      var calm = still.matches, dt = now - last, chain = chained; chained = false;
      var own = owner() === self;
      if (!own) {   // a view that is not animating jumps straight to where it should be, and draws only when that changes
        shown = target;
        var key = [target, story, gen, cv.clientWidth, cv.clientHeight, CLOUD ? CLOUD.count : 0, path(), still.matches, travel ? Math.round(window.scrollY) + "," + window.innerWidth + "," + window.innerHeight : ""].join("|");
        if (key === stillKey) return;
        stillKey = key;
      } else stillKey = null;
      var gliding = Math.abs(target - shown) > 0.0005;
      var active = !calm && own && (hero || gliding || now - stirred < SETTLE);
      if (active) clock += Math.min(100, Math.max(0, dt));
      last = now;
      // glide toward the scroll position at the same speed whatever the frame rate; catch up faster after a fast scroll
      var gap = Math.abs(target - shown), gk = 1 - Math.pow(gap > 0.35 ? 0.8 : 0.91, Math.min(100, Math.max(0, dt)) / 16.7);
      shown = calm ? target : shown + (target - shown) * gk;
      if (Math.abs(target - shown) < 0.0005) shown = target;
      var dpr = Math.min(window.devicePixelRatio || 1, 2), w = cv.clientWidth, h = cv.clientHeight;
      if (!w || !h) return;
      var swapT = calm || !own ? 1 : Math.max(0, Math.min(1, (now - swapAt) / SWAP)), swapping = swapT < 1 && oldSet;   // a view that is not animating shows the finished look
      if (swapping && own) active = !calm;
      if (hero || travel) {
        // the hero only shows real data; until then the flat picture stays
        // the picture gives way only once a frame from real data has been drawn (set after drawing, below)
        if (!(real() || (swapping && oldReal))) { if (ready) { ready = false; if (cfg.onReady) cfg.onReady(false); } return; }
        // a slow turn; before a path is picked, a gentle sway from the left, so the lobe labels stay close to their lobes
        var goal = path() ? null : Math.sin(clock * 0.0004) * 0.35;
        if (travel) {} else if (active) {
          if (goal === null) ang += Math.min(100, Math.max(0, dt)) * 0.00022;
          else { var d = goal - ang; d -= Math.round(d / 6.283) * 6.283; ang += d * 0.05; }
        } else if (calm) ang = 0;
      }
      if (ctx && (cv.width !== Math.round(w * dpr) || cv.height !== Math.round(h * dpr))) { cv.width = Math.round(w * dpr); cv.height = Math.round(h * dpr); }

      // the cloud draws cognition; the metal draws anatomy, and carries the shape while the path changes
      var useCloud = !!(GL && CLOUD), cloudA = 0, metalA = 1, scatter = 0;
      if (useCloud) {
        if (!swapping) { cloudA = story === "cog" ? 1 : 0; metalA = 1 - cloudA; }
        else if (story === "cog") { metalA = swapT < 0.5 ? 1 : 1 - (swapT - 0.5) * 2; cloudA = 1 - metalA; scatter = metalA; }   // the metal melts into the brain, then the cloud takes over
        else { cloudA = Math.max(0, 1 - swapT * 2); scatter = 1 - cloudA; metalA = Math.min(1, swapT * 2); }                   // the cloud scatters as the metal gathers
      }
      // how molten the metal is: most halfway between two shapes, solid at each one
      var fr = shown - Math.floor(shown), melt = calm ? 0 : Math.sin(Math.PI * fr);
      if (swapping) melt = Math.max(melt, Math.sin(Math.PI * swapT));
      // per shape: how much the resting metal flows together, and (story only) how large it is drawn; the neuron
      // reaches further than the other shapes, so the story draws it smaller. Both blend across a path change.
      function at(list, sh) { var i = Math.min(list.length - 2, Math.floor(sh)); return list[i] + (list[i + 1] - list[i]) * ease(Math.max(0, Math.min(1, sh - i))); }
      function smoothOf(set, sh) { return at(set.map(function (x) { return x.smooth; }), sh); }
      function fitOf(st, sh) { return hero || st !== "cog" ? 1 : at([1, 0.68, 1, 1], sh); }
      var smooth = smoothOf(SHAPES, shown), fit = fitOf(story, shown);
      if (swapping) { var sv2 = ease(swapT); smooth = smoothOf(oldSet, oldShown) + (smooth - smoothOf(oldSet, oldShown)) * sv2; fit = fitOf(oldStory, oldShown) + (fit - fitOf(oldStory, oldShown)) * sv2; }
      var S = (hero ? Math.min(w * 0.37, h * 0.5) : Math.min(w * 0.44, h * 0.6)) * fit, base = S * (phone ? 0.021 : 0.016) * (1 + 0.9 * melt), cx = w / 2, cy = h / 2, count = 0, b, k;
      if (travel) {   // where the model sits on the way from the hero to the stage, and how large; the canvas moves with it
        var pl = cfg.place(); S = pl.S * (1 + (fit - 1) * pl.t);
        cv.style.transform = "translate3d(" + Math.round(pl.cx - w / 2) + "px," + Math.round(pl.cy - h / 2) + "px,0)";
                var tm = calm ? 0 : Math.sin(Math.PI * pl.t); scatter = Math.max(scatter, tm); SPREAD = tm; if (metalA > 0) metalA *= 1 - 0.7 * tm;
        base = S * (phone ? 0.021 : 0.016) * (1 + 0.9 * melt);
      }
      var turn = hero ? ang : null, beads = [];
      if (metalA > 0 || ctx) {   // per-point work only for the metal and the 2D dots
        if (ctx) for (b = 0; b < 2; b++) for (k = 0; k < 6; k++) buckets[b][k].length = 0;
        for (var j = 0; j < n; j++) {
          pointAt(SHAPES, shown, j, calm, clock, turn, P1);
          if (swapping) {   // melting from the other story: the same stagger and swirl as a scroll step
            pointAt(oldSet, oldShown, j, calm, clock, turn, P0);
            var v = swapRev ? 1 - ease(Math.max(0, Math.min(1, (1 - swapT) * 1.5 - DELAY[j] * 0.5))) : ease(Math.max(0, Math.min(1, swapT * 1.5 - DELAY[j] * 0.5))), sw = Math.sin(Math.PI * v) * 0.3;
            for (var e = 0; e < 4; e++) P1[e] = P0[e] + (P1[e] - P0[e]) * v;
            P1[5] = P0[5] + (P1[5] - P0[5]) * v;
            P1[0] += sw * Math.sin(clock * 0.0013 + PH[j * 3]); P1[1] += sw * Math.cos(clock * 0.0011 + PH[j * 3 + 1]);
            if (v <= 0.5) P1[4] = P0[4];
          }
          var x = P1[0], y = P1[1], z = P1[2], br = P1[3];
          var ps = 1 / (1 + z * 0.35), X = cx + x * S * ps, Y = cy - y * S * ps;
          if (ctx) { buckets[P1[4]][Math.max(0, Math.min(5, Math.floor(br * Math.max(0.35, Math.min(1, 0.75 - z * 0.3)) * 6)))].push(X, Y); continue; }
          var o = count * 6; VERTS[o] = X; VERTS[o + 1] = Y; VERTS[o + 2] = z * S; VERTS[o + 3] = base * P1[5] * ps; VERTS[o + 4] = P1[4]; VERTS[o + 5] = br; count++;
        }
        // at rest on the pathway: three beads run along it, from start to end
        var rest = !swapping && !calm && active && shown === Math.round(shown) ? SHAPES[shown] : null;
        if (rest && rest.route && rest.route.length > 1) {
          var rt = rest.route, a = spinAt(rest.spin, clock), c = Math.cos(a) * rest.scale, s = Math.sin(a) * rest.scale;
          for (k = 0; k < EXTRA; k++) {
            var f = ((clock * 0.0004 + k / EXTRA) % 1) * (rt.length - 1), i0 = Math.floor(f), ft = f - i0, q0 = rt[i0], q1 = rt[i0 + 1];
            var bx = q0[0] + (q1[0] - q0[0]) * ft, by = (q0[1] + (q1[1] - q0[1]) * ft) * rest.scale, bz = q0[2] + (q1[2] - q0[2]) * ft;
            var wz = -bx * s + bz * c, bp = 1 / (1 + wz * 0.35);   // the same turn, size and perspective as the cloud
            beads.push(cx + (bx * c + bz * s) * S * bp, cy - by * S * bp, wz * S - 20);
          }
        }
      }
      if (GL) {
        var col = colors(), q = phone ? Math.min(dpr, 1.5) : dpr, cq = Math.min(window.devicePixelRatio || 1, 2);
        try {
          GL.begin(w, h, metalA > 0 ? q : cq);
          if (metalA > 0) {
            for (k = 0; k < beads.length; k += 3) { var ob = count * 6; VERTS[ob] = beads[k]; VERTS[ob + 1] = beads[k + 1]; VERTS[ob + 2] = beads[k + 2]; VERTS[ob + 3] = 7; VERTS[ob + 4] = 1; VERTS[ob + 5] = 1; count++; }
            GL.metal(VERTS, count, w, h, q, S * 4, S / 260, melt, smooth, col[0], col[1], metalA);
          }
          if (cloudA > 0) {
            var csh = story === "cog" ? shown : oldShown, cf = Math.min(2, Math.floor(csh)), N = Math.min(TIERS[tier], CLOUD.count);
            GL.cloud({ from: cf, t: Math.max(0, Math.min(1, csh - cf)), count: N, w: w, h: h, q: metalA > 0 ? q : cq, S: S, cx: cx, cy: cy,
              spinA: hero ? ang : spinAt(SPIN[cf], clock), spinB: hero ? ang : spinAt(SPIN[cf + 1], clock), clock: clock,
              gain: Math.max(0.1, Math.min(0.6, 1.1 * S * S / (N * 1.6))) * (1 + 1.6 * SPREAD), fade: cloudA, scatter: scatter, calm: calm ? 1 : 0, c0: col[2], c1: col[1] });
            cv.dataset.n = N;
            if (swapping) calmUntil = Math.max(calmUntil, now + 300);
            else if (chain && active) govern(dt, now, N);
          }
        } catch (err) { to2D(); return; }
      } else {
        if (!ctx) return;
        var g = ctx; g.setTransform(dpr, 0, 0, dpr, 0, 0); g.clearRect(0, 0, w, h);
        var sz = 1.6, rgb = [css("--violet-rgb"), css("--cyan-rgb")];
        for (b = 0; b < 2; b++) for (k = 0; k < 6; k++) {
          var pts = buckets[b][k]; if (!pts.length) continue;
          g.fillStyle = "rgba(" + rgb[b] + "," + (0.32 + k * 0.136) + ")"; g.beginPath();
          for (var qq = 0; qq < pts.length; qq += 2) g.rect(pts[qq], pts[qq + 1], sz, sz);
          g.fill();
        }
        g.fillStyle = css("--text");
        for (k = 0; k < beads.length; k += 3) { g.beginPath(); g.arc(beads[k], beads[k + 1], 2.6, 0, 6.283); g.fill(); }
      }
      if (chain && active && dt < 1000) { msN++; msSum += dt; if (msN >= 45) { cv.dataset.fm = (msSum / msN).toFixed(1); msN = 0; msSum = 0; } }   // measured frame time, any renderer, for checks
      if ((hero || travel) && !ready) { ready = true; if (cfg.onReady) cfg.onReady(true); }
      if ((hero || travel) && !cv.dataset.first) cv.dataset.first = Math.round(now);   // time to the first real frame, for checks
      if (!swapping) oldSet = null;
      // keep drawing while this view is the one in view and moving; otherwise one frame per change
      if (active && inView && !document.hidden) { chained = true; raf = requestAnimationFrame(frame); }
    }
    self.wake = function () { if (!raf && inView) { last = performance.now(); chained = false; raf = requestAnimationFrame(frame); } };
    self.seen = function () { return inView && !!(GL || ctx); };
    self.canvas = function () { return cv; };   // the 2D fallback swaps in a fresh canvas
    self.hasGL = function () { return !!GL; };
    self.canvas = function () { return cv; };
    self.setInView = function (on) {
      inView = on; if (on) { stillKey = null; self.wake(); return; }
      if (raf) { cancelAnimationFrame(raf); raf = 0; }
      if (travel) { if (GL) GL.begin(1, 1, 1); else if (ctx) ctx.clearRect(0, 0, cv.width, cv.height); }   // a fixed canvas leaves nothing behind
    };
    self.setTarget = function (t) { target = t; stirred = performance.now(); self.wake(); };
    self.snap = function () { shown = target; };
    self.story = function () { return story; };
    // new data arrived: put the cloud on this canvas's GPU
    self.data = function () {
      SHAPES = SETS[story];   // stand-ins are replaced as data arrives
      if (GL && !CLOUD && DATA.core) {
        try { GL.upload(DATA.core.shapes); CLOUD = { count: DATA.core.count }; calmUntil = performance.now() + 1500; } catch (e) { to2D(); return; }
      }
      if (cfg.onData) cfg.onData();
      self.wake();
    };
    // desktops on the story's cognition path add the rest of the cloud (assets/story-cog-b.bin)
    self.more = function (x) {
      if (!GL || !DATA.core || !x) return;
      var core = DATA.core, m = core.count + x.count;
      var merged = core.shapes.map(function (s, k) {
        var p = new Float32Array(m * 3), c = new Uint8Array(m);
        p.set(s.pos); p.set(x.shapes[k].pos, core.count * 3); c.set(s.col); c.set(x.shapes[k].col, core.count);
        return { pos: p, col: c };
      });
      try { GL.upload(merged); } catch (e) { to2D(); return; }
      CLOUD = { count: m }; calmUntil = performance.now() + 1500; self.wake();
    };
    // the path changed: one look melts into the other
    self.swap = function (k, after) {
      if (k === story) { COLORS = null; self.wake(); return; }
      COLORS = null;
      var now = performance.now(), p = (now - swapAt) / SWAP;
      if (oldSet && p < 1 && k === oldStory) {   // turned back mid-melt: run the same melt backwards from where it is, no jump
        var q = swapRev ? 1 - p : p, cur = story;
        oldReal = real(); story = k; SHAPES = SETS[k]; oldStory = cur; oldSet = SETS[cur]; oldShown = shown;
        swapRev = !swapRev; swapAt = now - (swapRev ? 1 - q : q) * SWAP;
        if (after) after();
        self.wake(); return;
      }
      swapRev = false;
      oldReal = real(); oldStory = story; oldSet = SHAPES; oldShown = shown; swapAt = now;
      story = k; SHAPES = SETS[k];
      if (after) after();
      self.wake();
    };
    self.prepare = start;
    views.push(self);
    if (!cfg.lazy) start();
    return self;
  }

  // ── the hero ──
  if (heroCv && !travelCv) {
    var hv = View(heroCv, {
      hero: true,
      onReady: function (on) { heroWrap.classList.toggle("gpu-on", on); },
      onNoCanvas: function () { heroWrap.classList.remove("gpu-on"); }
    });
    if ("IntersectionObserver" in window) {
      new IntersectionObserver(function (es) { hv.setInView(es[es.length - 1].isIntersecting); }).observe(heroWrap);
    } else hv.setInView(true);
    window.addEventListener("scroll", function () { hv.wake(); }, { passive: true });   // it may have become the one in view
    window.addEventListener("resize", function () { hv.wake(); });
    document.addEventListener("visibilitychange", function () { if (!document.hidden) hv.wake(); });
    if (still.addEventListener) still.addEventListener("change", function () { hv.wake(); });
    loadFor(which());   // only this path's brain; the other loads when a path is about to be picked
    var picker = document.getElementById("path-picker");
    if (picker) ["pointerover", "focusin", "touchstart"].forEach(function (ev) { picker.addEventListener(ev, function () { loadBrain(); loadCog(); }, { passive: true }); });
    // a new path: the hero waits (up to 1.5 s) for the new brain's data, then melts one look into the other
    window.addEventListener("gyrafold:path", function () {
      requestAnimationFrame(function () {
        var k = which(), done = false, go = function () { if (done || which() !== k) return; done = true; hv.swap(k); };
        loadFor(k).then(go); setTimeout(go, 1500);
      });
    });
  }

  // ── the story ──
  if (sec && storyCv) {
    var stage = sec.querySelector(".story-stage");
    function stepsOf(k) { return Array.prototype.slice.call(sec.querySelectorAll('.story-steps[data-story="' + k + '"] .story-step')); }
    var steps = stepsOf(which()), extraAsked = false, sv, heroOn = false, nearStory = !travelCv;
    function more() {
      if (!sv || !nearStory || extraAsked || phone || !sv.hasGL() || sv.story() !== "cog" || !DATA.core) return;
      extraAsked = true;
      bin("./assets/story-cog-b.bin").then(readCloud).then(function (x) { sv.more(x); }).catch(function () {});
    }
    // the travelling model: from the hero's slot (at the top of the page) to the stage, arriving as the stage pins.
    // The canvas is only as large as the model needs (the larger slot, plus room for the melt) and moves with it.
    var box = storyCv.parentNode.parentNode;   // .story: in the page flow, so its top is where the stage starts before it pins
    function measure() {
      var a = heroCv.getBoundingClientRect(), b = storyCv.getBoundingClientRect();
      var W = Math.ceil(Math.min(Math.max(a.width, b.width) * 1.6, window.innerWidth * 1.1)), H = Math.ceil(Math.min(Math.max(a.height, b.height) * 1.6, window.innerHeight * 1.1));
      var c = sv ? sv.canvas() : travelCv;
      if (c.style.width !== W + "px") c.style.width = W + "px";
      if (c.style.height !== H + "px") c.style.height = H + "px";
    }
    function travelT() {
      var pinAt = box.getBoundingClientRect().top + window.scrollY - (stage ? parseFloat(getComputedStyle(stage).top) || 60 : 60);
      // the travel starts once the hero's slot is centred on screen (at once on desktop; further down on phones, where the slot starts below the fold)
      var hr = heroCv.getBoundingClientRect(), from = Math.max(0, Math.min(pinAt - 1, hr.top + window.scrollY + hr.height / 2 - window.innerHeight / 2));
      return Math.max(0, Math.min(1, (window.scrollY - from) / Math.max(1, pinAt - from)));
    }
    function place() {
      var a = heroCv.getBoundingClientRect(), b = storyCv.getBoundingClientRect();
      // reduced motion: no travel; the model rests on the stage and the hero keeps its picture
      var t = travelT(), e = still.matches ? 1 : t * t * (3 - 2 * t);
      var aS = Math.min(a.width * 0.37, a.height * 0.5), bS = Math.min(b.width * 0.44, b.height * 0.6);
      var cx = a.left + a.width / 2 + (b.left + b.width / 2 - a.left - a.width / 2) * e, cy = a.top + a.height / 2 + (b.top + b.height / 2 - a.top - a.height / 2) * e;
      return { cx: cx, cy: cy, S: aS + (bS - aS) * e, t: e };
    }
    sv = View(travelCv || storyCv, travelCv ? {
      place: place,
      onData: more,
      onReady: function (on) { heroOn = on; heroWrap.classList.toggle("gpu-on", on && !still.matches); },
      onNoCanvas: function () { heroWrap.classList.remove("gpu-on"); root.classList.remove("travel"); if (stage) stage.hidden = true; }
    } : {
      lazy: true,
      onData: more,
      onNoCanvas: function () { if (stage) stage.hidden = true; }   // no canvas at all: the cards still read on their own
    });
    // scroll -> progress (0 .. 3): which two steps the reading line sits between, and how far
    function readLine() { return window.innerWidth < 760 ? window.innerHeight * 0.72 : window.innerHeight * 0.5; }
    function readScroll() {
      if (!steps.length || !steps[0].offsetParent) return;   // the steps are hidden while the path changes
      var phone = window.innerWidth < 760, card0 = steps[0].firstElementChild || steps[0];
      // phones: cards are sticky, so go by each step's top against the line where its card parks
      var line = phone ? parseFloat(getComputedStyle(card0).top) || readLine() : readLine();
      var c = steps.map(function (s) { var b = (phone ? s : (s.firstElementChild || s)).getBoundingClientRect(); return phone ? b.top : b.top + b.height / 2; });
      var t = 0;
      if (line <= c[0]) t = 0;
      else if (line >= c[c.length - 1]) t = c.length - 1;
      else for (var k = 0; k < c.length - 1; k++) if (line < c[k + 1]) { t = k + Math.max(0, ((line - c[k]) / (c[k + 1] - c[k]) - 0.2) / 0.8); break; }   // holds the shape just past its card, lands as the next card arrives
      if (travelCv && travelT() < 1) t = 0;   // the brain changes shape only once it has arrived on the stage
      if (still.matches) t = Math.round(t);   // reduced motion: one still picture per step
      steps.forEach(function (s, k) { s.classList.toggle("on", Math.round(t) === k); });
      // phones: a card slides under the model's space (a soft edge, no fade of the whole card), so the shape stays in view
      // and the card's link stays tappable until it reaches the model
      if (travelCv && stage && window.innerWidth < 760) {
        var sb = stage.getBoundingClientRect().bottom;
        steps.forEach(function (s) {
          var cd = s.firstElementChild || s, d = Math.round(sb - cd.getBoundingClientRect().top), ln = cd.querySelector("a");
          var m = d > -28 ? "linear-gradient(transparent " + d + "px,#000 " + (d + 28) + "px)" : "";
          if (cd.style.webkitMaskImage !== m) { cd.style.webkitMaskImage = m; cd.style.maskImage = m; }
          var off = ln ? ln.getBoundingClientRect().top < sb + 20 : d > 0;
          if ((cd.style.pointerEvents === "none") !== off) cd.style.pointerEvents = off ? "none" : "";
        });
      } else steps.forEach(function (s) { var cd = s.firstElementChild || s; if (cd.style.pointerEvents || cd.style.maskImage || cd.style.webkitMaskImage) { cd.style.webkitMaskImage = cd.style.maskImage = ""; cd.style.pointerEvents = ""; } });
      sv.setTarget(t);
    }
    // the pinned stage sits just under the top bar
    function placeStage() {
      var tb = document.getElementById("topbar"); sec.style.setProperty("--story-top", (tb ? tb.offsetHeight : 60) + "px");
      // phones: the pinned cloud lets go as the last card arrives, so that card is never left half under it
      var lastStep = steps[steps.length - 1], card = lastStep && lastStep.firstElementChild;
      if (!card) return;
      if (window.innerWidth < 760) {
        var pull = lastStep.offsetHeight + 12;   // the stage lets go just as the last card parks under it, and both scroll on together
        lastStep.style.marginBottom = -pull + "px"; sec.style.paddingBottom = (24 + pull) + "px";
      } else { lastStep.style.marginBottom = ""; sec.style.paddingBottom = ""; }
    }
    sec.addEventListener("focusin", function (e) {
      if (!stage || window.innerWidth >= 760) return;
      var under = stage.getBoundingClientRect().bottom + 12 - e.target.getBoundingClientRect().top;
      if (under > 0) window.scrollBy({ top: -under, behavior: "instant" });
    });
    if (travelCv && "IntersectionObserver" in window) {   // the travelling model is in view while the hero or the story is
      var seenNow = new Set(), io = new IntersectionObserver(function (es) {
        es.forEach(function (e) { if (e.isIntersecting) seenNow.add(e.target); else seenNow.delete(e.target); });
        sv.setInView(seenNow.size > 0); if (seenNow.size) readScroll();
      });
      io.observe(heroWrap); io.observe(sec);
      loadFor(which()); measure();
      new IntersectionObserver(function (es, ob) { if (es.some(function (e) { return e.isIntersecting; })) { nearStory = true; loadCog(); loadBrain(); loadAnat(); more(); ob.disconnect(); } }, { rootMargin: "800px 0px" }).observe(sec);
      if (still.addEventListener) still.addEventListener("change", function () { heroWrap.classList.toggle("gpu-on", heroOn && !still.matches); sv.wake(); });
      if ("ResizeObserver" in window) new ResizeObserver(function () { measure(); sv.wake(); }).observe(document.body);   // fonts, images, a late stats strip
      window.addEventListener("pageshow", function () { measure(); readScroll(); sv.wake(); });
      window.addEventListener("scroll", function () { sv.wake(); }, { passive: true });
      var pk = document.getElementById("path-picker");
      if (pk) ["pointerover", "focusin", "touchstart"].forEach(function (ev) { pk.addEventListener(ev, function () { loadBrain(); loadCog(); }, { passive: true }); });
    } else if ("IntersectionObserver" in window) {
      new IntersectionObserver(function (es) { var on = es[es.length - 1].isIntersecting; sv.setInView(on); if (on) readScroll(); }, { rootMargin: "100px 0px" }).observe(sec);
      new IntersectionObserver(function (es, ob) { if (es.some(function (e) { return e.isIntersecting; })) { sv.prepare(); loadCog(); loadBrain(); loadAnat(); ob.disconnect(); } }, { rootMargin: "800px 0px" }).observe(sec);
    } else { sv.prepare(); sv.setInView(true); loadCog(); loadBrain(); loadAnat(); }
    window.addEventListener("scroll", readScroll, { passive: true });
    window.addEventListener("resize", function () { placeStage(); if (travelCv) measure(); readScroll(); sv.wake(); });
    document.addEventListener("visibilitychange", function () { if (!document.hidden) sv.wake(); });
    if (still.addEventListener) still.addEventListener("change", readScroll);
    // a new path: the story melts into the other story at the same step
    window.addEventListener("gyrafold:path", function () {
      requestAnimationFrame(function () {
        var k = which(), done = false, go = function () {
          if (done || which() !== k) return; done = true;
          sv.swap(k, function () {
            steps.forEach(function (s) { s.classList.remove("on"); s.style.marginBottom = ""; });
            steps = stepsOf(k); more(); placeStage(); readScroll(); sv.snap();
          });
        };
        var cards = function () { steps.forEach(function (s) { s.classList.remove("on"); s.style.marginBottom = ""; }); steps = stepsOf(k); placeStage(); readScroll(); };
        var tries = 0, attempt = function () {
          (k === "anat" ? Promise.all([loadBrain(), loadAnat()]) : loadCog()).then(function () {
            if (which() !== k) return;
            if (hasData(k)) go();
            else if (!tries) cards();   // the data failed: the new cards show at once and the model keeps its current look
            var full = k === "anat" ? SETS.anat[0] !== egg && SETS.anat[1] !== SETS.anat[0] : hasData(k);
            if (!full && ++tries < 4) setTimeout(attempt, 3000 * tries);   // then try the missing data again
          });
        };
        if (travelCv) attempt(); else go();   // the model keeps its look until the new one has loaded
      });
    });
    placeStage(); readScroll(); sv.snap();
    window.addEventListener("load", function () { placeStage(); if (travelCv) { measure(); sv.wake(); } });
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(placeStage);
  }

})();
