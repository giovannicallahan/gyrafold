// Nothing on this page sends the scan anywhere. The file is read here, checked here, and handed to
// open-scan-worker.js, which runs brainchop and hands the labels back. The page displays dimensions without the filename.
// Scan data and results never go into an address or link.

const MODELS = {
  'mindmap-fast': { title: 'MindMap, fast version (17 regions)' },
  'mindsnap': { title: 'MindSnap (103 regions)' }
};
const MB = 1024 * 1024;
const MAX_FILE = 300 * MB, MAX_RAW = 400 * MB, MAX_VOXELS = 64e6, MAX_SIDE = 1024, MIN_SIDE = 16;
// A run ends by itself when it goes quiet for too long or takes too long in all. The older graphics path
// (WebGL2) says nothing at all while the model works, so there only the limit on the whole run applies.
const QUIET_MS = { load: 60e3, work: 90e3 }, RUN_MS = 5 * 60e3, OPEN_MS = 2 * 60e3;

const $ = id => document.getElementById(id);
const canvas = $('scan'), ctx = canvas.getContext('2d');
function el(tag, attrs, ...kids) {
  const n = document.createElement(tag);
  if (attrs) for (const [k, v] of Object.entries(attrs)) {
    if (v == null || v === false) continue;
    if (k === 'class') n.className = v;
    else if (k === 'text') n.textContent = v;
    else if (k.startsWith('on')) n.addEventListener(k.slice(2), v);
    else n.setAttribute(k, v === true ? '' : v);
  }
  for (const c of kids.flat()) if (c != null) n.append(c instanceof Node ? c : document.createTextNode(String(c)));
  return n;
}
class Refuse extends Error {}                 // a message meant for the visitor
const refuse = text => { throw new Refuse(text); };

// ── one step on screen at a time ──
const STEPS = { choose: ['s-choose', 'h-choose'], ready: ['s-ready', 'h-ready'], run: ['s-run', 'h-run'], failed: ['s-failed', 'h-failed'], look: ['s-look', 'h-look'] };
function show(step, focus = true) {
  for (const [k, [box]] of Object.entries(STEPS)) $(box).hidden = k !== step;
  if (focus) $(STEPS[step][1]).focus({ preventScroll: step === 'look' });
}

// ── reading the file ──
async function readAll(stream, cap, signal) {
  signal.throwIfAborted();
  const parts = []; let n = 0;
  const r = stream.getReader(), stop = () => { r.cancel().catch(() => {}); };
  signal.addEventListener('abort', stop);
  for (;;) {
    const { done, value } = await r.read();
    signal.throwIfAborted();
    if (done) break;
    n += value.byteLength;
    if (n > cap) { stop(); refuse('This scan is too large for this page: it unpacks to more than ' + cap / MB + ' MiB. ' + SMALLER); }
    parts.push(value);
  }
  const out = new Uint8Array(n); let o = 0;
  for (let i = 0; i < parts.length; i++) { out.set(parts[i], o); o += parts[i].byteLength; parts[i] = null; }
  return out.buffer;
}
const SMALLER = 'Choose a single T1 scan, or make a smaller copy with voxels of about 1 mm in an imaging program.';
const DICOM = 'This is a DICOM file, the kind hospitals use. This page cannot read DICOM. Convert the whole scan folder to NIfTI first, with a program such as the free dcm2niix, then choose the .nii or .nii.gz file it makes.';
async function readScanFile(file, signal) {
  const mark = new Uint8Array(await file.slice(128, 132).arrayBuffer());
  if (/\.(dcm|dicom|ima)$|^dicomdir$/i.test(file.name) || String.fromCharCode(...mark) === 'DICM') refuse(DICOM);
  if (/\.(hdr|img)(\.gz)?$/i.test(file.name)) refuse('This scan is split into two files (.hdr and .img), and this page needs one. Save it as a single .nii file in an imaging program, then choose that.');
  if (!/\.nii(\.gz)?$/i.test(file.name)) refuse('This is not a .nii or .nii.gz file, so this page cannot read it. Choose a file whose name ends that way. If your scan came from a hospital, it is probably DICOM and must be converted to NIfTI first, with a program such as the free dcm2niix.');
  if (file.size > MAX_FILE) refuse('This file is too large for this page. The limit is ' + MAX_FILE / MB + ' MiB. ' + SMALLER);
  signal.throwIfAborted();
  const first = new Uint8Array(await file.slice(0, 2).arrayBuffer());
  signal.throwIfAborted();
  const packed = first[0] === 0x1f && first[1] === 0x8b;
  if (!packed) return readAll(file.stream(), MAX_RAW, signal);
  try { return await readAll(file.stream().pipeThrough(new DecompressionStream('gzip')), MAX_RAW, signal); }
  catch (e) { signal.throwIfAborted(); if (e instanceof TypeError) refuse('This file could not be unpacked. It may be damaged. Try copying or downloading it again.'); throw e; }
}

const TYPES = { 2: Uint8Array, 4: Int16Array, 8: Int32Array, 16: Float32Array, 64: Float64Array, 256: Int8Array, 512: Uint16Array, 768: Uint32Array };
// Read a NIfTI-1 header. affine is 3 rows of 4: voxel index to millimeters, where +x is the person's
// right, +y the front and +z the top (the NIfTI standard).
function parseNifti(buf) {
  if (buf.byteLength < 352) refuse('This file is too short to be a NIfTI scan. Try copying or downloading it again.');
  const dv = new DataView(buf);
  const le = dv.getInt32(0, true) === 348;
  if (!le && dv.getInt32(0, false) !== 348) {
    if (dv.getInt32(0, true) === 540 || dv.getInt32(0, false) === 540) refuse('This is a NIfTI-2 file, and this page reads only the more common NIfTI-1. Save a copy as NIfTI-1 in an imaging program, then choose that copy.');
    refuse('This is not a NIfTI scan, even though its name ends like one. Renaming a file does not convert it. Choose a scan that was saved as NIfTI-1.');
  }
  const magic = String.fromCharCode(dv.getUint8(344), dv.getUint8(345), dv.getUint8(346), dv.getUint8(347));
  if (magic !== 'n+1\0') refuse('This is not a complete one-file NIfTI-1 scan. Save it as a single .nii file in an imaging program, then choose that.');
  const i16 = o => dv.getInt16(o, le), f32 = o => dv.getFloat32(o, le);
  const dim = Array.from({ length: 8 }, (_, i) => i16(40 + 2 * i));
  const pix = Array.from({ length: 8 }, (_, i) => f32(76 + 4 * i));
  const h = { le, dim, n: dim.slice(1, 4), intent: i16(68), type: i16(70), size: pix.slice(1, 4), offset: f32(108),
    slope: f32(112), inter: f32(116), units: dv.getUint8(123) & 7, qcode: i16(252), scode: i16(254) };
  if (dim[0] < 3 || dim[0] > 7) refuse('This file does not hold a 3D scan. Choose a T1 scan of the whole head.');
  if (dim.slice(4, dim[0] + 1).some(v => v < 1)) refuse('This file lists an invalid scan dimension. Choose the original 3D T1 scan.');
  for (let i = 4; i <= dim[0]; i++) if (dim[i] > 1) refuse('This file holds several scans in one (a 4D file), not one 3D scan. Functional and diffusion MRI files are like this. Choose the T1 scan from the same visit, or save one 3D scan out of this file.');
  if (h.n.some(v => v < MIN_SIDE)) refuse('This file holds only a few slices. Choose a 3D T1 scan that covers the whole head.');
  if (h.n.some(v => v > MAX_SIDE) || h.n[0] * h.n[1] * h.n[2] > MAX_VOXELS) refuse('This scan is too large for this page: it has too many voxels. ' + SMALLER);
  const T = TYPES[h.type];
  if (!T) refuse('This file stores its picture in a way this page cannot read (NIfTI data type ' + h.type + '). Save a copy with ordinary 16-bit or 32-bit numbers in an imaging program, then choose that copy.');
  if (i16(72) !== 8 * T.BYTES_PER_ELEMENT || !Number.isInteger(h.offset) || h.offset < 0) refuse('This file’s header does not make sense, so the page cannot be sure how to read the picture. Use the original file from the scanner or the dataset if you have it.');
  if (h.offset < 352) refuse('This file has an invalid start position for the image data. Choose another NIfTI-1 file.');
  h.count = h.n[0] * h.n[1] * h.n[2];
  if (h.offset + h.count * T.BYTES_PER_ELEMENT > buf.byteLength) refuse('This file is incomplete: part of the scan is missing. Try copying or downloading it again.');

  let b = f32(256), c = f32(260), d = f32(264), a = 1 - (b * b + c * c + d * d);
  // Check before normalization. Allow float32 rounding near a half turn.
  // NIfTI-1 treats qfac 0 as +1. Ignore these fields when qform is inactive.
  h.qgood = [-1, 0, 1].includes(pix[0]) && a >= -1e-5 &&
    [b, c, d, f32(268), f32(272), f32(276)].every(Number.isFinite);
  if (a < 1e-7) { const k = 1 / Math.hypot(b, c, d); b *= k; c *= k; d *= k; a = 0; } else a = Math.sqrt(a);   // the NIfTI library's own rule
  const [dx, dy] = h.size, dz = h.size[2] * (pix[0] < 0 ? -1 : 1);
  h.q = [
    [(a * a + b * b - c * c - d * d) * dx, 2 * (b * c - a * d) * dy, 2 * (b * d + a * c) * dz, f32(268)],
    [2 * (b * c + a * d) * dx, (a * a + c * c - b * b - d * d) * dy, 2 * (c * d - a * b) * dz, f32(272)],
    [2 * (b * d - a * c) * dx, 2 * (c * d + a * b) * dy, (a * a + d * d - c * c - b * b) * dz, f32(276)]];
  h.s = [0, 1, 2].map(r => [0, 1, 2, 3].map(k => f32(280 + 16 * r + 4 * k)));
  h.affine = h.scode > 0 ? h.s : h.qcode > 0 ? h.q : null;
  return h;
}

// Check the header's internal consistency. It cannot verify anatomical laterality.
// Giovanni's decision of 2026-12-16: warn above 10 degrees, refuse above 20.1 (the extra tenth allows for rounding in
// the file). It is a judgment from eight scans, not a proven safe angle. This measures the tilt of the image grid
// written in the file, not how the head was lying.
// Use hundredths of a degree so stored float32 values at the boundary are treated alike.
const MAX_TILT = 20.1, WARN_TILT = 10;
const TILTED = 'This scan is turned or tilted too far for this page, by more than about 20 degrees. The more a scan is tilted, the more regions become unreliable. Choose another scan, or make a straightened copy in an imaging program (look for “resample” or “deoblique”). Changing only the header can misplace labels.';
const NO_SIDES = 'This page cannot tell left from right in this scan, so it will not show it. ';
const ORIGINAL = ' Use the original file from the scanner or the dataset if you have it.';
function checkPosition(h) {
  // Accept ordinary scalar images (NONE or DIMLESS). A label map can also be a 3D integer file.
  if (h.intent !== 0 && h.intent !== 1011) refuse('This file is marked as another kind of data. Choose the original T1 image.');
  if (h.units !== 2) refuse('This page needs a file that specifies millimeters as its spatial units. It cannot determine the scale of this scan in millimeters.' + ORIGINAL);
  if (h.size.some(v => !(v >= 0.2 && v <= 10))) refuse('This scan’s voxel size is missing or unsupported.' + ORIGINAL);
  if ([h.qcode, h.scode].some(v => v < 0 || v > 5)) refuse(NO_SIDES + 'The file uses an unknown position code.' + ORIGINAL);
  if (!h.affine) refuse(NO_SIDES + 'The file has no position data.' + ORIGINAL);
  if (!h.affine.flat().every(Number.isFinite)) refuse(NO_SIDES + 'The file’s position data is damaged.' + ORIGINAL);
  if (h.qcode > 0 && !h.qgood) refuse(NO_SIDES + 'The file’s position data is damaged.' + ORIGINAL);
  if (h.scode > 0 && h.qcode > 0) {
    // NIfTI can store the position twice. Compare where the two put the corners of the scan.
    let worst = 0;
    for (let k = 0; k < 8; k++) {
      const p = h.n.map((n, j) => (k >> j & 1) * (n - 1));
      const at = m => m.map(r => r[0] * p[0] + r[1] * p[1] + r[2] * p[2] + r[3]);
      const A = at(h.s), B = at(h.q);
      worst = Math.max(worst, Math.hypot(A[0] - B[0], A[1] - B[1], A[2] - B[2]));
    }
    if (!(worst <= Math.max(1, Math.min(...h.size)))) refuse('This file stores the scan’s position twice, and the two do not agree. Labels could land in the wrong place, so the page will not use it. This can happen when a program has moved or aligned the scan.' + ORIGINAL);
  }
  // Which file axis runs left-right, front-back and top-bottom, and which way it counts.
  const cos = [], axes = [0, 1, 2].map(w => {
    const col = [0, 1, 2].map(j => {
      const len = Math.hypot(h.affine[0][j], h.affine[1][j], h.affine[2][j]);
      if (!(Math.abs(len - h.size[j]) <= 0.02 * h.size[j])) refuse('This scan’s voxel size and position data do not agree, so the image scale is uncertain.' + ORIGINAL);
      return h.affine[w][j] / len;
    });
    const j = col.reduce((b, v, i) => Math.abs(v) > Math.abs(col[b]) ? i : b, 0);
    cos.push(Math.abs(col[j]));
    return { j, up: col[j] > 0 };
  });
  if (new Set(axes.map(x => x.j)).size !== 3) refuse(TILTED);
  for (const [a, b] of [[0, 1], [0, 2], [1, 2]]) {
    const dot = h.affine.reduce((t, row) => t + row[a] * row[b], 0);
    if (Math.abs(dot) > 0.02 * h.size[a] * h.size[b]) refuse('This scan’s position data is skewed: it describes a slanted box, not a straight one, so the image shape is uncertain. This can happen when a program has aligned the scan to another brain.' + ORIGINAL);
  }
  const degrees = Math.acos(Math.max(-1, Math.min(1, (cos[0] + cos[1] + cos[2] - 1) / 2))) * 180 / Math.PI;
  h.tilt = Math.round(degrees * 100) / 100;
  if (h.tilt > MAX_TILT) refuse(TILTED);
  // the true size of a voxel in cubic millimeters, from the position data itself
  const [A, B, C] = h.affine;
  h.mm3 = Math.abs(A[0] * (B[1] * C[2] - B[2] * C[1]) - A[1] * (B[0] * C[2] - B[2] * C[0]) + A[2] * (B[0] * C[1] - B[1] * C[0]));
  return axes;
}

// Voxel values as numbers in this computer's byte order.
function voxels(buf, h) {
  const T = TYPES[h.type], w = T.BYTES_PER_ELEMENT;
  if (h.le && h.offset % w === 0) return new T(buf, h.offset, h.count);      // read in place, no copy
  const bytes = new Uint8Array(buf.slice(h.offset, h.offset + h.count * w));
  if (!h.le && w > 1) for (let i = 0; i < bytes.length; i += w) bytes.subarray(i, i + w).reverse();
  return new T(bytes.buffer);
}
// Put a volume in the page's own order: x from the person's right to left, y from front to back,
// z from top to bottom. The scan and the labels both go through here, so they cannot part ways.
function reorder(src, h, axes, f) {
  const step = [1, h.n[0], h.n[0] * h.n[1]];
  const N = axes.map(a => h.n[a.j]);
  const d = axes.map(a => a.up ? -step[a.j] : step[a.j]);
  let start = 0; axes.forEach(a => { if (a.up) start += (h.n[a.j] - 1) * step[a.j]; });
  const out = new Uint8Array(h.count);
  for (let z = 0, o = 0; z < N[2]; z++) for (let y = 0; y < N[1]; y++)
    for (let x = 0, i = start + z * d[2] + y * d[1]; x < N[0]; x++, i += d[0]) out[o++] = f ? f(src[i]) : src[i];
  return out;
}
function grayscale(v, h) {
  const slope = Number.isFinite(h.slope) && h.slope !== 0 ? h.slope : 1, sign = slope < 0 ? -1 : 1;
  const step = Math.max(1, Math.floor(v.length / 300000)), s = [];
  for (let i = 0; i < v.length; i += step) if (Number.isFinite(v[i])) s.push(v[i] * sign);
  s.sort((a, b) => a - b);
  const lo = s[Math.floor(s.length * 0.01)], top = s[s.length - 1];
  let hi = s[Math.floor(s.length * 0.995)];
  if (!s.length || !(top > s[0])) refuse('This scan is blank: every voxel has the same value. Try copying or downloading it again.');
  if (!(hi > lo)) hi = top;
  const k = 255 / (hi - lo);
  return x => { const g = (x * sign - lo) * k; return g > 0 ? (g < 255 ? g : 255) : 0; };
}

let scan = null;     // { raw, h, axes, gray, N, mm }
async function openFile(file, signal) {
  const raw = await readScanFile(file, signal);
  const h = parseNifti(raw), axes = checkPosition(h);
  const v = voxels(raw, h);
  const gray = reorder(v, h, axes, grayscale(v, h));
  return { raw, h, axes, gray, N: axes.map(a => h.n[a.j]), mm: axes.map(a => h.size[a.j]) };
}

// ── names for the model's labels ──
const CORTEX = { bankssts: 'Banks of the superior temporal sulcus', caudalanteriorcingulate: 'Caudal anterior cingulate cortex', caudalmiddlefrontal: 'Caudal middle frontal gyrus', cuneus: 'Cuneus', entorhinal: 'Entorhinal cortex', fusiform: 'Fusiform gyrus', inferiorparietal: 'Inferior parietal lobule', inferiortemporal: 'Inferior temporal gyrus', isthmuscingulate: 'Isthmus of the cingulate', lateraloccipital: 'Lateral occipital cortex', lateralorbitofrontal: 'Lateral orbitofrontal cortex', lingual: 'Lingual gyrus', medialorbitofrontal: 'Medial orbitofrontal cortex', middletemporal: 'Middle temporal gyrus', parahippocampal: 'Parahippocampal gyrus', paracentral: 'Paracentral lobule', parsopercularis: 'Pars opercularis', parsorbitalis: 'Pars orbitalis', parstriangularis: 'Pars triangularis', pericalcarine: 'Pericalcarine cortex', postcentral: 'Postcentral gyrus', posteriorcingulate: 'Posterior cingulate cortex', precentral: 'Precentral gyrus', precuneus: 'Precuneus', rostralanteriorcingulate: 'Rostral anterior cingulate cortex', rostralmiddlefrontal: 'Rostral middle frontal gyrus', superiorfrontal: 'Superior frontal gyrus', superiorparietal: 'Superior parietal lobule', superiortemporal: 'Superior temporal gyrus', supramarginal: 'Supramarginal gyrus', frontalpole: 'Frontal pole', temporalpole: 'Temporal pole', transversetemporal: 'Transverse temporal gyrus', insula: 'Insula' };
const DEEP = { 'Cerebral-White-Matter': 'Cerebral white matter', 'Cerebral-Cortex': 'Cerebral cortex', 'Lateral-Ventricle': 'Lateral ventricle', 'Inferior-Lateral-Ventricle': 'Inferior lateral ventricle', 'Inf-Lat-Vent': 'Inferior lateral ventricle', 'Cerebellum-White-Matter': 'Cerebellar white matter', 'Cerebellum-Cortex': 'Cerebellar cortex', 'Thalamus': 'Thalamus', 'Thalamus-Proper*': 'Thalamus', 'Caudate': 'Caudate', 'Putamen': 'Putamen', 'Pallidum': 'Pallidum', '3rd-Ventricle': 'Third ventricle', '4th-Ventricle': 'Fourth ventricle', 'Brain-Stem': 'Brainstem', 'Hippocampus': 'Hippocampus', 'Amygdala': 'Amygdala', 'Accumbens-area': 'Nucleus accumbens', 'VentralDC': 'Ventral diencephalon', 'CSF': 'Cerebrospinal fluid', 'CC_Posterior': 'Corpus callosum, back', 'CC_Mid_Posterior': 'Corpus callosum, middle back', 'CC_Central': 'Corpus callosum, center', 'CC_Mid_Anterior': 'Corpus callosum, middle front', 'CC_Anterior': 'Corpus callosum, front' };
// brainchop's own colors, except these six, which are too dark to see on a gray scan
const LIGHTER = { CSF: [0, 150, 136], CC_Posterior: [64, 96, 255], CC_Mid_Posterior: [92, 132, 255], CC_Central: [120, 166, 255], CC_Mid_Anterior: [150, 196, 255], CC_Anterior: [184, 222, 255] };
// Group comparisons only. The original mean Dice < 0.70 rule used any available
// cohort, side or backend. Separate the three MindSnap rows whose classification
// changed when we left out one participant at a time (paired across both backends).
// Inferiortemporal also crossed when we retained unmatched cortical predictions.
const BORDERLINE = new Set(['superiorfrontal', 'inferiortemporal', 'fusiform']);
const WEAK = {
  'mindmap-fast': new Set(['Amygdala', 'Inferior-Lateral-Ventricle']),
  'mindsnap': new Set(['Amygdala', 'Inf-Lat-Vent', 'CSF', 'caudalanteriorcingulate', 'rostralanteriorcingulate', 'rostralmiddlefrontal', 'parsorbitalis', 'parstriangularis', 'lateralorbitofrontal', 'medialorbitofrontal', 'entorhinal', 'cuneus', 'pericalcarine'])
};
// regions no hand-made labels were available for
const UNCHECKED = {
  'mindmap-fast': new Set(['Cerebral-White-Matter']),
  'mindsnap': new Set(['bankssts', 'frontalpole', 'temporalpole', 'Cerebral-White-Matter', 'CC_Posterior', 'CC_Mid_Posterior', 'CC_Central', 'CC_Mid_Anterior', 'CC_Anterior'])
};
function describeLabels(map, model) {
  return map.labels.map((code, i) => {
    if (!i) return null;                                         // 0 is "no region"
    const m = /^(?:ctx-(lh|rh)-|(Left|Right)-)?(.+)$/.exec(code);
    const side = m[1] === 'lh' || m[2] === 'Left' ? 'Left' : m[1] || m[2] ? 'Right' : '';
    const name = (m[1] ? CORTEX[m[3]] : DEEP[m[3]]) || m[3];
    const trust = model === 'mindsnap' && BORDERLINE.has(m[3]) ? 'borderline' :
      WEAK[model].has(m[3]) ? 'lower overlap' : UNCHECKED[model].has(m[3]) ? 'not checked' : '';
    return { i, code, side, name, full: side ? side + ': ' + name : name, trust, rgb: LIGHTER[code] || [map.R[i], map.G[i], map.B[i]] };
  });
}

// One Mac, 1 mm scans. These are historical observations, not a RAM requirement.
// Browser totals and growth are different quantities. Do not assign Chrome data to Edge.
const PEAK = {
  chrome: { webgpu: [1.8, 2.1], webgl2: [2.4, 3.0] },
  safari: { webgpu: [1.6, 1.9], webgl2: [1.8, 2.5] },
  firefox: { webgpu: [2.5, 2.8], webgl2: [3.1, 3.6] }
};
function memoryFor(name, path = ways[name][0]) {
  const index = name === 'mindsnap' ? 1 : 0;
  const has = navigator.deviceMemory;
  // Treat a small reported capacity as a caution. It cannot measure available memory.
  return { path, index, low: crashed === name || (has > 0 && has <= 4) };
}
function memoryText(name, way) {
  const { path, index, low } = memoryFor(name, way);
  const peak = browser => PEAK[browser][path][index];
  const warning = crashed === name ? 'An earlier run was interrupted. ' : low ? 'This device may have limited memory. ' : '';
  return warning + (path === 'webgl2' ? 'WebGL2' : 'WebGPU') + ' on one Mac with 1 mm scans used up to ' +
    peak('chrome') + ' GB total in Chrome, ' + peak('firefox') + ' GB total in Firefox and ' + peak('safari') +
    ' GB extra in Safari. Your run may need more. Close other programs first.';
}

// ── running a model ──
let ways = null, job = null, results = {}, model = null, lastTried = null;
const STAGE = { load: 'Loading the model…', conform: 'Getting the scan ready…', preprocess: 'Getting the scan ready…', inference: 'Finding the regions…', postprocess: 'Cleaning up the labels…', reslice: 'Fitting the labels to your scan…', complete: 'Almost done…' };
const OFFLINE = 'The model could not be loaded. The connection, site files or browser policy may be blocking it. Keep your security settings in place.';
function why(code, message) {
  const t = String(message || '');
  if (code === 'quality') return 'The model failed a basic image or coverage check, so the page has withheld these labels. This can happen with the wrong image type, incomplete coverage or a model error. This check cannot assess your health.';
  if (/wasm|webassembly|content security policy|securityerror|disallowed/i.test(t)) return 'This browser could not run the labeling software. Keep your security settings in place. Try the Real scans page.';
  if (code === 'load' || /fetch|network|load failed|HTTP \d|dynamically imported/i.test(t)) return OFFLINE;
  if (code === 'slow-load') return 'The model did not finish loading, so the page stopped. Check your internet connection, then try again. The model has to be downloaded, even though your scan stays here.';
  if (code === 'stuck') return 'The labeling stopped making progress, so the page ended it by stopping the worker. Check your internet connection, close other tabs and programs, then try again.';
  if (code === 'time' || /timed? ?out|did not finish|within \d+ ?ms/i.test(t)) return 'This took too long, so the page ended it by stopping the worker. Close other tabs and programs, then try again. This computer may not be fast enough for it.';
  if (code === 'device-too-small') return 'This computer’s graphics hardware may be too limited for this model. Close other tabs and programs, then try again, or use another computer.';
  if (/memory|alloc|too large|quota/i.test(t)) return 'This computer did not have enough free memory. Close other tabs and programs, then try again.';
  if (code === 'crash' || /(device|context).{0,12}lost/i.test(t)) return 'The labeling stopped unexpectedly. Too little free memory is one possible reason. Close other tabs and programs, then try again.';
  if (/^no-|^init/.test(code)) return 'This browser could not start the graphics hardware this page needs. Try again, restart the browser, or use an up-to-date Chrome or Safari.';
  if (code === 'result') return 'The output failed a label or alignment check. The page cannot show it.';
  if (code === 'bad-input' || /segmentation|foreground|fragment|finite|blank/i.test(t)) return 'The model could not make sense of this scan. It may not be a T1, or it may not show the whole head. Choose another teaching file.';
  return 'The labeling failed, and the page could not find out why. Try again.';
}
function startWorker(onMessage, onBreak) {
  const w = new Worker('./open-scan-worker.js', { type: 'module' });
  w.onmessage = e => onMessage(e.data);
  w.onerror = e => { e.preventDefault(); onBreak(e.message); };
  return w;
}
function stopJob() {
  if (!job) return;
  clearTimeout(job.timer); clearTimeout(job.quiet); job.worker.terminate(); job = null;
  markRunning(null);
}
// If the browser closes this tab for lack of memory, no message can be shown at that moment. So the tab keeps
// one word, the model that is running, and the page can explain what happened when the tab comes back.
const RUNNING = 'neuroapp.openscan.running';
function markRunning(name) { try { if (name) sessionStorage.setItem(RUNNING, name); else sessionStorage.removeItem(RUNNING); } catch (e) {} }
let crashed = null;
try { crashed = sessionStorage.getItem(RUNNING); } catch (e) {}
markRunning(null);
// History navigation may keep the entire tab alive. Drop references and erase the
// visible result before a history snapshot. Browser memory reclamation is asynchronous.
window.addEventListener('pagehide', () => {
  opening?.abort();
  closeScan();
  markRunning(null);
  if ($('blocked').hidden) show('choose', false);
});
window.addEventListener('pageshow', e => {
  if (e.persisted) {
    $('file').value = '';
    $('is-t1').checked = false;
    $('start').disabled = true;
  }
});
function passesQuality(r) {
  return r.likeT1 && !r.cut && r.total >= 600 && r.total <= 2200;
}
// After a failure on WebGPU the visitor may choose the older path, WebGL2, with a button of its own. The page never
// switches by itself, and Try again stays on the same path. There is no offer when the files could not be loaded (the
// other path needs them too) or when the labels failed the image check, which is about the scan.
function olderWay(name, code, text) {
  return code !== 'quality' && code !== 'slow-load' && !text.startsWith(OFFLINE) && ways[name][0] === 'webgpu' && ways[name].includes('webgl2');
}
function runModel(name) {
  stopJob();
  lastTried = name;
  const mine = {};
  $('run-model').textContent = MODELS[name].title;
  $('run-stage').textContent = STAGE.load;
  $('bar').removeAttribute('value');
  show('run');
  const fail = (code, message) => {
    if (job !== mine) return;
    stopJob();
    let text = why(code, message);
    if (name === 'mindsnap' && results['mindmap-fast'] && !text.startsWith(OFFLINE)) text += ' The lighter model’s result is still here.';
    const retryable = !['quality', 'result', 'bad-input'].includes(code);
    $('retry').hidden = !retryable;
    const offer = olderWay(name, code, text);
    $('retry-old').hidden = !offer;
    if (offer) text += ' You can also try WebGL2, an older way to use the graphics hardware. It is slower and can use more memory. ' + memoryText(name, 'webgl2');
    $('failed-msg').textContent = text;
    $('back-result').hidden = !Object.keys(results).length;
    show('failed');
  };
  let heard = false, loaded = false;
  // the quiet limit starts again with every message from the worker
  const listen = stage => {
    clearTimeout(mine.quiet);
    if (stage !== 'load' && ways[name][0] === 'webgl2') return;
    mine.quiet = setTimeout(() => fail(stage === 'load' ? 'slow-load' : 'stuck', ''), stage === 'load' ? QUIET_MS.load : QUIET_MS.work);
  };
  try {
    mine.worker = startWorker(m => {
      if (job !== mine) return;
      heard = true;
      if (m.type === 'progress') {
        // the library says "load" once more in the middle of a run, when it sets up the graphics hardware
        if (m.stage !== 'load') loaded = true;
        listen(loaded ? 'work' : 'load');
        const text = STAGE[m.stage];
        if (text && $('run-stage').textContent !== text) $('run-stage').textContent = text;
        // the older graphics path reports nothing while the model runs, so the bar only shows activity
        if (ways[name][0] === 'webgl2') $('bar').removeAttribute('value'); else $('bar').value = m.progress;
      } else if (m.type === 'failed') fail(m.code, m.message);
      else if (m.type === 'done') {
        let r;
        try { r = readLabels(m, name); } catch (e) { fail('result', ''); return; }
        if (!passesQuality(r)) { fail('quality', ''); return; }
        stopJob();
        results[name] = r;
        showResult(name);
      }
    }, message => fail(heard ? 'crash' : 'load', message));
    mine.worker.onmessageerror = () => fail('memory', 'memory');
    job = mine;
    markRunning(name);
    mine.timer = setTimeout(() => fail('time', ''), RUN_MS);
    listen('load');
    const copy = scan.raw.slice(0);
    // brainchop reads a scan with one position record and writes labels with the other. They agree here to
    // within a millimeter or a voxel; switching the spare one off in this copy removes even that shift.
    if (scan.h.scode > 0) new DataView(copy).setInt16(252, 0);
    mine.worker.postMessage({ type: 'run', scan: copy, model: name, backend: ways[name][0], timeoutMs: RUN_MS }, [copy]);
  } catch (e) {
    if (!mine.worker) { $('retry').hidden = false; $('retry-old').hidden = true; $('failed-msg').textContent = why('load', e.name); $('back-result').hidden = !Object.keys(results).length; show('failed'); }
    else { job = mine; fail('memory', 'memory'); }
  }
}
// The models can give brain labels to a space filled with fluid, for example after a stroke. So look for the largest solid
// pocket that is as dark as fluid but carries a tissue label. Thin dark layers, such as the folds of the cortex, drop out
// because a pocket must be more than about 4 mm thick. Ragged damage leaves no solid pocket, so also compare the two sides:
// healthy brains have about as many dark voxels labeled as brain on the right as on the left.
// The limits are judgments from 41 healthy scans and 40 of people after a stroke. Some damage will still be missed.
const FLUID = 0.42, POCKET_ML = 1, ONE_SIDED = 0.4;           // FLUID is a share of the typical brightness of white matter
const looksFluid = r => r.pocket > POCKET_ML || r.oneSided > ONE_SIDED;
function largestPocket(lab, gray, tissue, limit, [X, Y, Z], reach) {
  const XY = X * Y, near = [1, -1, X, -X, XY, -XY], mark = new Uint8Array(lab.length);
  let list = [];
  for (let i = 0; i < lab.length; i++) if (tissue[lab[i]] && gray[i] < limit) { mark[i] = 1; list.push(i); }
  const inside = i => { const x = i % X, y = Math.floor(i / X) % Y, z = Math.floor(i / XY); return x > 0 && x < X - 1 && y > 0 && y < Y - 1 && z > 0 && z < Z - 1; };
  for (let k = 0; k < reach; k++) {                              // peel off the outer layer ...
    const kept = [], gone = [];
    for (const i of list) (inside(i) && near.every(d => mark[i + d]) ? kept : gone).push(i);
    for (const i of gone) mark[i] = 0;
    list = kept;
  }
  for (let k = 0, rim = list; k < reach; k++) {                  // ... then grow what is left back to its size
    const next = [];
    for (const i of rim) for (const d of near) if (!mark[i + d]) { mark[i + d] = 1; next.push(i + d); }
    list = list.concat(next); rim = next;
  }
  let most = 0;
  for (const first of list) {
    if (mark[first] !== 1) continue;
    const todo = [first]; let n = 0; mark[first] = 2;
    while (todo.length) { const i = todo.pop(); n++; for (const d of near) if (mark[i + d] === 1) { mark[i + d] = 2; todo.push(i + d); } }
    if (n > most) most = n;
  }
  return most;
}
function readLabels(m, name) {
  const h = parseNifti(m.image);
  // the labels must sit on exactly the same grid as the scan
  if (h.type !== 2 || h.n.some((n, i) => n !== scan.h.n[i])) throw new Error('grid');
  if (!h.affine || h.affine.some((r, a) => r.some((v, b) => !Number.isFinite(v) || Math.abs(v - scan.h.affine[a][b]) > 1e-3))) throw new Error('position');
  const lab = reorder(voxels(m.image, h), h, scan.axes);
  const regions = describeLabels(m.colormap, name), counts = new Uint32Array(256);
  // also how bright each label is on average: in a T1 the white matter is lighter than the cortex
  const bright = new Float64Array(256);
  for (let i = 0; i < lab.length; i++) { counts[lab[i]]++; bright[lab[i]] += scan.gray[i]; }
  if (counts[0] === lab.length) throw new Error('empty labels');
  const mean = test => { let b = 0, n = 0; for (const r of regions) if (r && test(r.code)) { b += bright[r.i]; n += counts[r.i]; } return b / n; };
  const likeT1 = mean(c => /Cerebral-White-Matter$/.test(c)) > mean(c => /^ctx-|Cerebral-Cortex$/.test(c));   // false too if either is missing
  for (let i = regions.length; i < 256; i++) if (counts[i]) throw new Error('label');
  const ml = scan.h.mm3 / 1000;
  // the model sees a cube of 256 mm around the middle of the scan, lined up with the scanner's directions, not the voxels
  const [X, Y, Z] = scan.N, step = scan.axes.map(a => scan.h.affine.map(row => a.up ? -row[a.j] : row[a.j]));
  // brainchop centers at n/2 in file coordinates. Reversing index i to n-1-i moves that to n/2-1.
  const [cx, cy, cz] = scan.N.map((n, k) => n / 2 - (scan.axes[k].up ? 1 : 0));
  const far = (w, x, y, z) => Math.abs((x - cx) * step[0][w] + (y - cy) * step[1][w] + (z - cz) * step[2][w]) >= 126;
  let edge = 0;
  for (let z = 0, i = 0; z < Z; z++) for (let y = 0; y < Y; y++) for (let x = 0; x < X; x++, i++)
    if (lab[i] && (x === 0 || x === X - 1 || y === 0 || y === Y - 1 || z === 0 || z === Z - 1 || far(0, x, y, z) || far(1, x, y, z) || far(2, x, y, z))) edge++;
  const white = new Uint8Array(256), tissue = new Uint8Array(256), levels = new Uint32Array(256);
  for (const r of regions) if (r) { white[r.i] = /Cerebral-White-Matter$/.test(r.code) ? 1 : 0; tissue[r.i] = /Ventricle|Inf-Lat-Vent|CSF/.test(r.code) ? 0 : 1; }
  let whites = 0, typical = 0;
  for (let i = 0; i < lab.length; i++) if (white[lab[i]]) { levels[scan.gray[i]]++; whites++; }
  for (let n = levels[0]; n < whites / 2;) n += levels[++typical];
  const pocket = largestPocket(lab, scan.gray, tissue, typical * FLUID, scan.N, Math.max(1, Math.round(2 / Math.cbrt(scan.h.mm3)))) * ml;
  const dark = new Uint32Array(X); let first = X, last = 0;
  for (let i = 0; i < lab.length; i++) if (lab[i]) { const x = i % X; if (x < first) first = x; if (x > last) last = x; if (tissue[lab[i]] && scan.gray[i] < typical * FLUID) dark[x]++; }
  let right = 0, left = 0;
  dark.forEach((n, x) => { if (x < (first + last) / 2) right += n * ml; else left += n * ml; });
  const oneSided = Math.abs(right - left) / (right + left + 1);   // 0 is balanced; the 1 mL keeps tiny amounts from counting
  return { lab, regions, counts, likeT1, cut: edge * ml > 0.1, total: (lab.length - counts[0]) * ml, pocket, oneSided };
}

// ── drawing (same plan as scans.html): x from the person's right, y from the front, z from the top ──
const PLANES = {
  h: { axis: 2, hint: 'Flat cuts, from the top of the head down (axial).', orient: 'The left side of the picture is the person’s right side.', marks: { l: 'R', r: 'L', t: 'Front', b: 'Back' } },
  f: { axis: 1, hint: 'Face-on cuts, from the front of the head to the back (coronal).', orient: 'The left side of the picture is the person’s right side.', marks: { l: 'R', r: 'L', t: 'Top', b: '' } },
  s: { axis: 0, hint: 'Side-on cuts, from the person’s right side to their left (sagittal).', orient: 'The front of the head is on the left of the picture. The corner estimates the slice position. Both sides may appear.', marks: { l: 'Front', r: 'Back', t: 'Top', b: '' } }
};
let plane = 'h', cur = [0, 0, 0], startPt = [0, 0, 0], middleX = 0, middleBand = 10;
let overlay = true, sel = null, pointer = false, img = null;
let lab = null, regions = [], counts = null;

function dims(p) { const [x, y, z] = scan.N; return p === 'h' ? [x, y, z] : p === 'f' ? [x, z, y] : [y, z, x]; }
function uvAxes(p) { return p === 'h' ? [0, 1] : p === 'f' ? [0, 2] : [1, 2]; }
function strides(p) { const [x, y] = scan.N, s = [1, x, x * y], [a, b] = uvAxes(p); return [cur[PLANES[p].axis] * s[PLANES[p].axis], s[a], s[b]]; }
function labelUV(u, v) { const [base, du, dv] = strides(plane); return lab[base + u * du + v * dv]; }

function render() {
  if (!scan || !lab) return;
  const [w, h] = dims(plane), [base, du, dv] = strides(plane), vol = scan.gray;
  if (canvas.width !== w || canvas.height !== h || !img) { canvas.width = w; canvas.height = h; img = ctx.createImageData(w, h); }
  const out = img.data;
  for (let v = 0, o = 0; v < h; v++) for (let u = 0, i = base + v * dv; u < w; u++, o += 4, i += du) {
    let r = vol[i], g = r, b = r;
    const L = lab[i];
    if (overlay && L && (!sel || sel === L)) {
      const c = regions[L].rgb;
      // one region on its own gets a solid edge, so it also stands out without its color
      const edge = sel && (u === 0 || v === 0 || u === w - 1 || v === h - 1 || lab[i - du] !== L || lab[i + du] !== L || lab[i - dv] !== L || lab[i + dv] !== L);
      if (edge) { r = 255; g = 214; b = 10; }
      else { r = r * 0.5 + c[0] * 0.5; g = g * 0.5 + c[1] * 0.5; b = b * 0.5 + c[2] * 0.5; }
    }
    out[o] = r; out[o + 1] = g; out[o + 2] = b; out[o + 3] = 255;
  }
  ctx.putImageData(img, 0, 0);
  $('xh-v').hidden = $('xh-h').hidden = !pointer;
  const [a, b] = uvAxes(plane);
  $('xh-v').style.left = (cur[a] + 0.5) / w * 100 + '%'; $('xh-h').style.top = (cur[b] + 0.5) / h * 100 + '%';
}
function sideText() {
  const mm = (cur[0] - middleX) * scan.mm[0];
  return Math.abs(mm) < middleBand ? 'Middle: can show both R and L' : mm < 0 ? 'Toward R (estimate)' : 'Toward L (estimate)';
}
function updatePlane() {
  const P = PLANES[plane], [w, h, n] = dims(plane), [a, b] = uvAxes(plane);
  for (const x of $('planes').children) x.setAttribute('aria-pressed', String(x.dataset.plane === plane));
  $('plane-hint').textContent = P.hint; $('orient').textContent = P.orient;
  for (const k of ['l', 'r', 't', 'b']) { const m = $('mk-' + k); m.textContent = P.marks[k]; m.hidden = !P.marks[k]; }
  const ratio = w * scan.mm[a] / (h * scan.mm[b]);              // true proportions, whatever the voxel shape
  canvas.style.aspectRatio = String(ratio);
  $('stage').style.setProperty('--ar', String(ratio));
  $('slider').max = String(n - 1);
  updateSlice();
}
function updateSlice() {
  const n = dims(plane)[2], s = cur[PLANES[plane].axis], text = 'Slice ' + (s + 1) + ' of ' + n;
  $('slider').value = String(s);
  $('slider').setAttribute('aria-valuetext', plane === 's' ? text + ', ' + sideText() : text);
  $('pos').textContent = text;
  $('mk-side').hidden = plane !== 's';
  $('mk-side').textContent = plane === 's' ? sideText() : '';
  render();
}
function setSlice(s, speak) {
  const P = PLANES[plane];
  cur[P.axis] = Math.max(0, Math.min(dims(plane)[2] - 1, s));
  updateSlice();
  if (pointer) showHover();
  if (speak) say($('pos').textContent + (plane === 's' ? ', ' + sideText() : '') + (pointer ? '. ' + $('hover').textContent : ''));
}
const under = L => 'Under the pointer: ' + (L ? regions[L].full + trustText(regions[L]) : 'no model label');
function showHover() { const [a, b] = uvAxes(plane); $('hover').textContent = under(labelUV(cur[a], cur[b])); }
let sayRaf = 0;
function say(t) {
  $('announce').textContent = '';
  cancelAnimationFrame(sayRaf);
  sayRaf = requestAnimationFrame(() => { $('announce').textContent = t; });
}
const TRUST_NOTE = {
  'lower overlap': 'Lower overlap in at least one group comparison. This label may be misplaced.',
  'borderline': 'Borderline overlap. Leaving out one participant could change the warning for this region.',
  'not checked': 'No matching reference label was available for this region.'
};
const trustText = r => r.trust ? ' (' + r.trust + ')' : '';
function swatch(c) { return el('span', { class: 'sw', style: 'background:rgb(' + c.join(',') + ')', 'aria-hidden': 'true' }); }

// ── one region on its own ──
function select(L) {
  sel = L || null;
  if (sel && !overlay) { overlay = true; $('overlay').checked = true; }
  for (const b of $('tbl-body').querySelectorAll('.pick')) b.setAttribute('aria-pressed', String(+b.dataset.label === sel));
  const box = $('result');
  if (!sel) box.replaceChildren(el('p', { text: 'Select a spot to see the model’s label.' }));
  else {
    const r = regions[sel];
    box.replaceChildren(...[
      el('div', { class: 'name' }, swatch(r.rgb), r.full),
      r.trust ? el('p', { class: 'trust', text: TRUST_NOTE[r.trust] }) : null,
      el('p', { text: 'Label in the model: ' + r.code }),
      el('div', { class: 'acts' }, el('button', { type: 'button', class: 'btn small', text: 'Show all regions', onclick: () => { select(null); canvas.focus(); } }))].filter(Boolean));
  }
  render();
}
function pickHere() {
  const [a, b] = uvAxes(plane), L = labelUV(cur[a], cur[b]);
  select(L);
  if (!L) $('result').replaceChildren(el('div', { class: 'name', text: 'No model label here' }), el('p', { text: 'The model put no label on this spot.' }));
}
// Go to the voxel of a region nearest its middle, so it is on screen in every view.
function goTo(L) {
  const [X, Y, Z] = scan.N; let sx = 0, sy = 0, sz = 0, n = 0;
  for (let z = 0, i = 0; z < Z; z++) for (let y = 0; y < Y; y++) for (let x = 0; x < X; x++, i++) if (lab[i] === L) { sx += x; sy += y; sz += z; n++; }
  if (!n) return;
  sx /= n; sy /= n; sz /= n;
  let best = Infinity;
  for (let z = 0, i = 0; z < Z; z++) for (let y = 0; y < Y; y++) for (let x = 0; x < X; x++, i++) if (lab[i] === L) {
    const d = (x - sx) ** 2 + (y - sy) ** 2 + (z - sz) ** 2;
    if (d < best) { best = d; cur = [x, y, z]; }
  }
}

// ── results ──
function labelCell(r) {
  if (!r) return el('td');
  if (!counts[r.i]) return el('td', null, el('span', { class: 'none', text: 'No label assigned' }));
  return el('td', null, el('button', { type: 'button', class: 'pick', 'data-label': String(r.i), 'aria-pressed': 'false', 'aria-label': 'Show ' + r.full + trustText(r) }, swatch(r.rgb), 'Show'));
}
function buildTable() {
  const rows = new Map(), sided = regions.some(r => r && r.side);
  for (const r of regions) if (r) { const k = r.name; if (!rows.has(k)) rows.set(k, {}); rows.get(k)[r.side || 'One'] = r; }
  // right before left, the same order as the picture
  $('tbl-head').replaceChildren(el('tr', null, el('th', { scope: 'col', text: 'Region' }), sided
    ? [el('th', { scope: 'col', text: 'Right (R)' }), el('th', { scope: 'col', text: 'Left (L)' })] : el('th', { scope: 'col', text: 'Highlight' })));
  $('tbl-body').replaceChildren(...[...rows].map(([name, r]) => {
    const one = labelCell(r.One);
    if (sided && r.One) one.colSpan = 2;
    return el('tr', null, el('th', { scope: 'row' }, name, (r.One || r.Right || r.Left).trust ? el('span', { class: 'tag', text: (r.One || r.Right || r.Left).trust }) : null), r.One ? one : [labelCell(r.Right), labelCell(r.Left)]);
  }));
  $('tbl-model').textContent = MODELS[model].title;
}
function showResult(name) {
  const first = !scan.seen; scan.seen = true;
  model = name;
  ({ lab, regions, counts } = results[name]);
  if (first) findStart();
  $('tilted').hidden = !(scan.h.tilt > WARN_TILT);
  $('fluid').hidden = !Object.values(results).some(looksFluid);   // either model: the dark area is in the scan
  const both = results['mindmap-fast'] && results.mindsnap;
  $('models').hidden = !both;
  for (const b of $('models').children) b.setAttribute('aria-pressed', String(b.dataset.model === name));
  $('offer').hidden = !!results.mindsnap;
  $('run-snap').hidden = !ways.mindsnap.length;
  if (!ways.mindsnap.length) $('offer-text').textContent = 'A second model, MindSnap, labels 103 regions, but this computer’s graphics hardware cannot run it.';
  const tight = ways.mindsnap.length && memoryFor('mindsnap').low;
  $('mem-snap').textContent = ways.mindsnap.length ? memoryText('mindsnap') + (tight ? ' The 17 regions you have now come from the lighter model.' : '') : '';
  $('run-snap').textContent = 'Label 103 regions';
  buildTable();
  select(null);
  show('look', $('s-look').hidden);           // switching results keeps the keyboard where it is
  updatePlane();
  if (pointer) showHover();
  if (first) $('limits').scrollIntoView({ block: 'start' });
  say('Done. ' + MODELS[name].title + '. ' + $('limits').innerText);
}
// Start in the middle of the labeled brain. The middle of its width also tells the right side from the left:
// that is an estimate, so cuts near it are called "Middle", and more of them when the scan is turned.
function findStart() {
  const [X, Y, Z] = scan.N, seen = [new Uint32Array(X), new Uint32Array(Y), new Uint32Array(Z)];
  let n = 0;
  for (let z = 0, i = 0; z < Z; z++) for (let y = 0; y < Y; y++) for (let x = 0; x < X; x++, i++) if (lab[i]) { seen[0][x]++; seen[1][y]++; seen[2][z]++; n++; }
  const span = seen.map(c => {                                  // leaves out the outermost 1% at each end (stray labels)
    let t = 0, a = -1, b = c.length - 1;
    for (let i = 0; i < c.length; i++) { t += c[i]; if (a < 0 && t > n * 0.01) a = i; if (t >= n * 0.99) { b = i; break; } }
    return [Math.max(0, a), b];
  });
  cur = span.map(([a, b]) => (a + b) >> 1);
  startPt = cur.slice(); middleX = (span[0][0] + span[0][1]) / 2;
  const { affine, size } = scan.h;
  middleBand = 10 + [1, 2].reduce((t, k) => t + Math.abs(affine[0][scan.axes[k].j] / size[scan.axes[k].j]) * (span[k][1] - span[k][0]) * scan.mm[k] / 2, 0);
}
function closeScan() {
  stopJob();
  scan = null; results = {}; model = null; lab = null; regions = []; counts = null; img = null; sel = null; pointer = false;
  plane = 'h'; overlay = true; $('overlay').checked = true; $('is-t1').checked = false; $('start').disabled = true;
  $('file').value = ''; $('hover').textContent = ''; $('ready-file').textContent = ''; $('result').replaceChildren(); $('tbl-body').replaceChildren(); $('choose-msg').hidden = true;
  cancelAnimationFrame(sayRaf);
  for (const id of ['announce', 'pos', 'mk-side']) $(id).textContent = '';
  $('slider').removeAttribute('aria-valuetext');
  for (const id of ['mem-snap', 'mem-ready', 'run-model', 'run-stage', 'tbl-model']) $(id).textContent = '';
  $('tbl-head').replaceChildren();
  $('xh-v').hidden = $('xh-h').hidden = true;
  $('xh-v').style.left = $('xh-h').style.top = '';
  $('stage').style.removeProperty('--ar');
  canvas.style.aspectRatio = '';
  $('slider').value = '0'; $('slider').max = '1';
  $('tilted').hidden = $('fluid').hidden = true;
  $('failed-msg').textContent = ''; $('choose-msg').textContent = '';
  cur = [0, 0, 0]; startPt = cur.slice(); middleX = 0; middleBand = 10;
  canvas.width = canvas.height = 16;
}
function showReady() {
  const { low } = memoryFor('mindmap-fast');
  $('mem-ready').textContent = memoryText('mindmap-fast') + (low ? ' The page already starts with its lightest model.' : '');
  $('start').textContent = 'Label the regions';
  show('ready');
}
const another = () => { closeScan(); show('choose'); };

// ── controls ──
let opening = null;                        // an AbortController while a file is being read
$('file').addEventListener('change', async () => {
  const file = $('file').files[0];
  if (!file) return;
  if (opening) opening.abort();
  const mine = opening = new AbortController();
  $('choose-msg').hidden = true;
  $('file-label').textContent = 'Opening…'; $('file').disabled = true; $('cancel-open').hidden = false;
  let slow = false;
  const timer = setTimeout(() => { slow = true; mine.abort(); }, OPEN_MS);
  const aborted = new Promise((ok, no) => mine.signal.addEventListener('abort', () => no(mine.signal.reason)));
  try {
    const s = await Promise.race([openFile(file, mine.signal), aborted]);
    if (mine.signal.aborted || opening !== mine) return;
    scan = s; results = {};
    const n = scan.h.n, mm = scan.h.size.map(v => +v.toFixed(2));
    $('ready-file').textContent = n.join(' × ') + ' voxels, each ' + mm.join(' × ') + ' mm.';
    showReady();
  } catch (e) {
    const text = slow ? 'Opening this file took too long, so the page stopped. If the file is in an online folder, download it to this computer first, then try again.'
      : mine.signal.aborted ? '' : e instanceof Refuse ? e.message : e instanceof RangeError
      ? 'This computer did not have enough free memory to open the scan. Close other tabs and programs, then try again.' : 'This file could not be opened. Try choosing it again.';
    $('choose-msg').textContent = text; $('choose-msg').hidden = !text;
  } finally {
    clearTimeout(timer);
    if (opening === mine) opening = null;
    $('file').value = ''; $('file').disabled = false; $('file-label').textContent = 'Choose a file'; $('cancel-open').hidden = true;
    if (!$('s-choose').hidden) $('file').focus();
  }
});
$('cancel-open').addEventListener('click', () => { if (opening) opening.abort(); });
$('is-t1').addEventListener('change', e => { $('start').disabled = !e.target.checked; });
$('start').addEventListener('click', () => runModel('mindmap-fast'));
$('run-snap').addEventListener('click', () => runModel('mindsnap'));
$('retry').addEventListener('click', () => runModel(lastTried));
$('retry-old').addEventListener('click', () => { ways[lastTried] = ['webgl2']; runModel(lastTried); });
$('cancel').addEventListener('click', () => { stopJob(); if (model) showResult(model); else showReady(); });
$('back-result').addEventListener('click', () => showResult(model));
for (const id of ['other-1', 'other-2', 'other-3']) $(id).addEventListener('click', another);
$('models').addEventListener('click', e => { const b = e.target.closest('button[data-model]'); if (b && b.dataset.model !== model) showResult(b.dataset.model); });
$('planes').addEventListener('click', e => { const b = e.target.closest('button[data-plane]'); if (b) { plane = b.dataset.plane; updatePlane(); if (pointer) showHover(); } });
$('slider').addEventListener('input', e => setSlice(+e.target.value));
$('prev').addEventListener('click', () => setSlice(cur[PLANES[plane].axis] - 1, true));
$('next').addEventListener('click', () => setSlice(cur[PLANES[plane].axis] + 1, true));
$('overlay').addEventListener('change', e => { overlay = e.target.checked; render(); });
$('start-view').addEventListener('click', () => {
  plane = 'h'; cur = startPt.slice(); pointer = false; overlay = true; $('overlay').checked = true; $('hover').textContent = '';
  select(null); updatePlane(); say('Back to the start. ' + $('pos').textContent);
});
$('tbl-body').addEventListener('click', e => {
  const b = e.target.closest('.pick'); if (!b) return;
  const L = +b.dataset.label;
  if (sel === L) { select(null); return; }
  goTo(L); pointer = false; $('hover').textContent = ''; select(L); updatePlane();
  canvas.focus({ preventScroll: true });
  $('stage').scrollIntoView({ block: 'center' });
});
function eventUV(e) {
  const r = canvas.getBoundingClientRect(), [w, h] = dims(plane);
  const u = Math.floor((e.clientX - r.left) / r.width * w), v = Math.floor((e.clientY - r.top) / r.height * h);
  return u >= 0 && v >= 0 && u < w && v < h ? [u, v] : null;
}
canvas.addEventListener('click', e => {
  const p = lab && eventUV(e); if (!p) return;
  const [a, b] = uvAxes(plane); cur[a] = p[0]; cur[b] = p[1]; pointer = true; pickHere(); showHover();
});
canvas.addEventListener('pointermove', e => { const p = lab && e.pointerType === 'mouse' && eventUV(e); if (p) $('hover').textContent = under(labelUV(p[0], p[1])); });
canvas.addEventListener('pointerleave', () => { if (!lab) return; if (pointer) showHover(); else $('hover').textContent = ''; });
function move(du, dv) {
  const [w, h] = dims(plane), [a, b] = uvAxes(plane);
  cur[a] = Math.max(0, Math.min(w - 1, cur[a] + du));
  cur[b] = Math.max(0, Math.min(h - 1, cur[b] + dv));
  pointer = true; render(); showHover(); say($('hover').textContent);
}
canvas.addEventListener('keydown', e => {
  if (!lab) return;
  const k = e.shiftKey ? 5 : 1, m = { ArrowLeft: [-k, 0], ArrowRight: [k, 0], ArrowUp: [0, -k], ArrowDown: [0, k] }[e.key];
  if (e.key === 'Escape') {
    e.preventDefault();
    const table = $('tbl-body');
    (table.querySelector('.pick[aria-pressed="true"]') || table.querySelector('.pick') || document.querySelector('.tbl')).focus();
  } else if (m) { e.preventDefault(); move(...m); }
  else if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); pointer = true; pickHere(); showHover(); }
  else if (e.key === 'PageUp' || e.key === 'PageDown') { e.preventDefault(); setSlice(cur[PLANES[plane].axis] + (e.key === 'PageDown' ? 1 : -1) * (e.shiftKey ? 10 : 1), true); }
});
document.querySelector('.pad').addEventListener('click', e => {
  const b = e.target.closest('button'); if (!b || !lab) return;
  if (b.id === 'here') { pointer = true; pickHere(); showHover(); } else move(...b.dataset.move.split(',').map(v => v * 2));
});

// ── can this computer run it? ──
let rechecking = false;                    // focus moves only after the visitor pressed Check again
function block(text, again) { $('blocked-msg').textContent = text; $('recheck').hidden = !again; $('blocked').hidden = false; $('s-choose').hidden = true; if (rechecking) $('h-blocked').focus(); }
function isPhoneOrTablet() {
  const ua = navigator.userAgent;
  return !!(navigator.userAgentData && navigator.userAgentData.mobile) || /Android|iPhone|iPad|iPod|Mobile/i.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1);
}
function checkComputer() {
  if (isPhoneOrTablet()) return block('This page is made for desktop and laptop computers. Open it on one of those to label a scan.');
  if (!window.isSecureContext || location.protocol === 'file:') return block('Open this page over HTTPS or through a local test server on localhost. Opening the HTML file directly is unsupported.');
  const old = 'This browser is missing something the page needs. Try an up-to-date Chrome or Safari on a desktop or laptop computer.';
  if (!window.Worker || !window.DecompressionStream || !Array.prototype.findLastIndex) return block(old);
  let w;
  let settled = false;
  const done = fn => { if (settled) return; settled = true; clearTimeout(timer); if (w) w.terminate(); fn(); };
  const timer = setTimeout(() => done(() => block('This computer’s graphics hardware did not answer. Try again, or restart the browser.', true)), 40000);
  try {
    w = startWorker(m => done(() => {
      if (!m.ways) return block('The page could not check this computer. Try again, or restart the browser.', true);
      ways = m.ways;
      if (!ways['mindmap-fast'].length && m.small) return block('This computer’s graphics hardware is too limited for the models, even the lightest one. Closing other tabs and programs, then trying again, sometimes helps. If not, use another computer.', true);
      if (!ways['mindmap-fast'].length) return block('It needs a graphics card that this browser can use, through WebGPU or WebGL2. Your browser or administrator may restrict graphics access. Keep your security settings in place.');
      $('file').disabled = false; $('file-label').textContent = 'Choose a file';
    }), () => done(() => block('The page could not load the software that labels scans. The connection, site files or browser policy may be blocking it. Keep your security settings in place.', true)));
    w.postMessage({ type: 'check', models: Object.keys(MODELS) });
  } catch (e) { done(() => block(old)); }
}
$('recheck').addEventListener('click', () => { rechecking = true; $('blocked').hidden = true; show('choose'); checkComputer(); });
$('overlay').checked = true; $('is-t1').checked = false;
if (crashed) {
  $('choose-msg').textContent = 'This tab closed or reloaded while it was labeling a scan. The computer may have run out of memory. Gyrafold did not save the scan. Close other tabs and programs before you try again.';
  $('choose-msg').hidden = false;
}
checkComputer();
$('boot-help').hidden = true;

/* Offline support: register the service worker (https or localhost only). */
(function () {
  try {
    var h = location.hostname, local = h === "localhost" || h === "127.0.0.1" || h === "[::1]";
    if (!("serviceWorker" in navigator) || !(location.protocol === "https:" || local)) return;
    window.addEventListener("load", function () { navigator.serviceWorker.register("./sw.js").catch(function () {}); });
  } catch (e) { /* no offline support here */ }
})();
