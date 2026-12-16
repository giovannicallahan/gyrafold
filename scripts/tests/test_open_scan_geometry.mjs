// Run with node --test scripts/tests/test_open_scan_geometry.mjs.
// Synthetic NIfTI-1 fixtures exercise the page's actual grid checks. No GPU, scan or server required.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { runInNewContext } from 'node:vm';

const source = readFileSync(new URL('../../viewer/public/open-scan.js', import.meta.url), 'utf8');
function block(from, to) {
  const a = source.indexOf(from), b = source.indexOf(to, a + 1);
  assert(a >= 0 && b > a, 'Missing section of open-scan.js starting at ' + from);
  return source.slice(a, b);
}
// Use the real functions, excluding DOM setup and GPU work.
const page = runInNewContext([
  block('const MB =', 'const $ ='),
  block('class Refuse ', 'const STEPS ='),
  block('const SMALLER =', 'async function readScanFile'),
  block('const TYPES =', 'function grayscale'),
  'let scan; const describeLabels = map => map;',
  block('const FLUID =', 'const PLANES ='),
  '({ parseNifti, checkPosition, reorder, readLabels, largestPocket, setScan: s => { scan = s; } })'
].join('\n'));

function nifti(n = [16, 17, 18], little = true) {
  const buf = new ArrayBuffer(352 + n[0] * n[1] * n[2]), view = new DataView(buf);
  const i = (offset, value) => view.setInt16(offset, value, little);
  const f = (offset, value) => view.setFloat32(offset, value, little);
  view.setInt32(0, 348, little);
  new Uint8Array(buf, 344, 4).set([110, 43, 49, 0]);
  i(40, 3);
  n.forEach((v, j) => i(42 + 2 * j, v));
  i(70, 2);
  i(72, 8);
  for (const offset of [76, 80, 84, 88, 280, 300, 320]) f(offset, 1);
  f(108, 352);
  view.setUint8(123, 2);
  i(254, 1);
  return { buf, i, f, view, data: new Uint8Array(buf, 352) };
}

function input(file) {
  const h = page.parseNifti(file.buf), axes = page.checkPosition(h);
  return { h, axes, N: axes.map(a => h.n[a.j]), gray: new Uint8Array(h.count) };
}

test('scalar image headers allow millimeters with time units, either endian, singleton dimensions and valid qfac', () => {
  for (const little of [false, true]) for (const qfac of [-1, 0, 1]) {
    const file = nifti(undefined, little);
    file.view.setUint8(123, 10);
    file.i(40, 4);
    file.i(48, 1);
    file.i(252, 1);
    file.i(254, 0);
    file.f(76, qfac);
    assert.equal(input(file).axes[2].up, qfac >= 0);
  }
  const rounded = nifti();
  rounded.i(252, 1);
  rounded.i(254, 0);
  rounded.f(264, 1 + 1e-7);
  assert.equal(input(rounded).h.tilt, 0);
});

test('reject ambiguous geometry, invalid dimensions, unsupported units and non-image intent', () => {
  for (const [mutate, error] of [
    [t => t.view.setUint8(123, 0), /millimeters/],
    [t => t.view.setUint8(123, 1), /millimeters/],
    [t => t.i(68, 1002), /kind of data/],
    [t => t.i(68, 3), /kind of data/],
    [t => t.i(40, 4), /dimension/],
    [t => t.f(80, -1), /voxel size/],
    [t => t.i(254, 4096), /position code/],
    [t => t.i(252, -1), /position code/],
    [t => t.i(254, 0), /no position/],
    [t => t.f(280, NaN), /damaged/],
    [t => { t.i(252, 1); t.i(254, 0); t.f(264, 2); }, /damaged/],
    [t => { t.i(252, 1); t.f(76, -5); }, /damaged/],
    [t => { t.i(252, 2); t.f(268, 1.5); }, /do not agree/],
    [t => { t.i(252, 1); t.f(280, -1); }, /do not agree/]
  ]) {
    const file = nifti();
    mutate(file);
    assert.throws(() => input(file), error, String(mutate));
  }
});

test('all 48 storage orders put the same asymmetric marker in the right, anterior, superior corner', () => {
  const n = [16, 17, 18];
  for (const order of [[0,1,2], [0,2,1], [1,0,2], [1,2,0], [2,0,1], [2,1,0]]) {
    for (let mask = 0; mask < 8; mask++) {
      const file = nifti(n), corner = [];
      order.forEach((j, row) => {
        const positive = mask & (1 << row);
        for (let k = 0; k < 3; k++) file.f(280 + row * 16 + k * 4, j === k ? (positive ? 1 : -1) : 0);
        corner[j] = positive ? n[j] - 1 : 0;
      });
      file.data[corner[0] + n[0] * (corner[1] + n[1] * corner[2])] = 42;
      const { h, axes, N } = input(file);
      assert.deepEqual([...N], order.map(j => n[j]));
      assert.equal(page.reorder(file.data, h, axes)[0], 42);
    }
  }
});

function labels(file) {
  file.i(68, 1002);
  const colormap = [null, { i: 1, code: 'Cerebral-White-Matter' }, { i: 2, code: 'Cerebral-Cortex' }];
  return page.readLabels({ image: file.buf, colormap }, 'mindmap-fast');
}

test('reject empty, nonfinite, shifted or invalid native labels', () => {
  page.setScan(input(nifti()));
  const file = nifti();
  assert.throws(() => labels(file), /empty labels/);
  file.data[1] = 1;
  file.f(280, NaN);
  assert.throws(() => labels(file), /position/);
  file.f(280, 1);
  file.f(292, 1);
  assert.throws(() => labels(file), /position/);
  file.f(292, 0);
  file.data[1] = 255;
  assert.throws(() => labels(file), /label/);
});

test('edge warning is symmetric around the native n/2 center, with and without a storage flip', () => {
  for (const sign of [-1, 1]) for (const offset of [-126, -125, 125, 126]) {
    const file = nifti([300, 36, 36]);
    file.f(280, sign);
    page.setScan(input(file));
    for (let z = 5; z < 21; z++) for (let y = 5; y < 21; y++) {
      file.data[(z * 36 + y) * 300 + 150 + offset] = 1;
    }
    assert.equal(labels(file).cut, Math.abs(offset) === 126);
  }
});

test('a solid dark pocket labeled as tissue is measured; thin layers and ventricles are not', () => {
  const N = [40, 40, 40], at = (x, y, z) => x + 40 * (y + 40 * z), tissue = [0, 1, 0];
  const run = (fill, reach = 2) => {
    const lab = new Uint8Array(64000).fill(1), gray = new Uint8Array(64000).fill(200);
    fill((x, y, z, l = 1) => { gray[at(x, y, z)] = 40; lab[at(x, y, z)] = l; });
    return page.largestPocket(lab, gray, tissue, 84, N, reach);
  };
  const box = (put, a, b, l) => { for (let z = a; z < b; z++) for (let y = a; y < b; y++) for (let x = a; x < b; x++) put(x, y, z, l); };
  const solid = run(put => box(put, 10, 22));
  assert.equal(solid, 1376);                                                 // a 12-voxel cube without its edges; scipy gives the same
  assert.equal(run(put => box(put, 10, 22, 2)), 0);                          // labeled as a ventricle
  assert.equal(run(put => box(put, 10, 22, 0)), 0);                          // not labeled
  assert.equal(run(() => {}), 0);                                            // nothing dark
  assert.equal(run(put => { for (let z = 0; z < 40; z++) for (let y = 0; y < 40; y++) for (let x = 10; x < 14; x++) put(x, y, z); }), 0);
  assert.equal(run(put => { box(put, 4, 14); box(put, 20, 32); }), solid);    // the larger of two
  assert.ok(run(put => box(put, 0, 12)) > 1000);                             // touching the border of the scan
});

test('rounded grid-angle policy handles both rotation signs near each boundary', () => {
  for (const angle of [0, 9.99, 10, 10.01, 19, 20, 20.1, 20.2, 30]) for (const sign of [1,-1]) {
    const file = nifti(), r = angle * sign * Math.PI / 180;
    file.f(280, Math.cos(r)); file.f(284, -Math.sin(r));
    file.f(296, Math.sin(r)); file.f(300, Math.cos(r));
    if (angle > 20.1) assert.throws(() => input(file), /20 degrees/);
    else assert.equal(input(file).h.tilt, angle);
  }
});
