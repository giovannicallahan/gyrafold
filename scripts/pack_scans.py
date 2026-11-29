#!/usr/bin/env python3
"""Pack the atlas's real MRI scans and its label map for the Real scans page.

Reads the three 1 mm volumes of the SPL-PNL brain atlas (same subject and
space as the 3D models) and writes, into viewer/public/scans/:

  t1.webp, t2.webp  one image each holding every horizontal slice in a grid
  labels.png        the same grid; label value = red + 256 * green (lossless)
  scans.json        grid layout, crop, voxel size and the label -> structure table

Needs numpy and Pillow (on this Mac: /opt/anaconda3/bin/python3).
Usage: python3 scripts/pack_scans.py [path/to/brain-2017-01]
"""
import gzip, json, math, os, sys
import numpy as np
from PIL import Image

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
ATLAS = sys.argv[1] if len(sys.argv) > 1 else os.path.join(ROOT, 'brain-2017-01')
PUBLIC = os.path.join(ROOT, 'viewer', 'public')
OUT = os.path.join(PUBLIC, 'scans')
EXPECT_DIRS = '(0,1,0)(0,0,-1)(1,0,0)'   # file axes: back, down, patient's left


def read_nrrd(path):
    blob = open(path, 'rb').read()
    cut = blob.index(b'\n\n')
    head = {}
    for line in blob[:cut].decode('latin1').split('\n'):
        if ':' in line and not line.startswith('#'):
            k, v = line.split(':', 1)
            head[k.strip()] = v.strip()
    assert head['type'] == 'short' and head['encoding'] == 'gzip', head
    assert head['sizes'].split() == ['256', '256', '256'], head['sizes']
    assert head['space'] == 'left-posterior-superior', head['space']
    dirs = head['space directions'].replace(' ', '').replace('.000000', '').replace('-0,', '0,').replace('(-0)', '(0)')
    assert dirs == EXPECT_DIRS, dirs
    data = np.frombuffer(gzip.decompress(blob[cut + 2:]), dtype='<i2').reshape(256, 256, 256)
    # file order is [x: right->left][z: top->bottom][y: front->back]; make it [z][y][x]
    return np.ascontiguousarray(data.transpose(1, 2, 0))


def window(vol, top):
    return (np.clip(vol.astype(np.float32), 0, top) / top * 255 + 0.5).astype(np.uint8)


def sheet(vol, cols):
    nz, ny, nx = vol.shape[:3]
    rows = math.ceil(nz / cols)
    out = np.zeros((rows * ny, cols * nx) + vol.shape[3:], dtype=np.uint8)
    for k in range(nz):
        r, c = divmod(k, cols)
        out[r * ny:(r + 1) * ny, c * nx:(c + 1) * nx] = vol[k]
    return out


def main():
    t1 = read_nrrd(os.path.join(ATLAS, 'volumes/imaging/A1_grayT1-1mm_resample.nrrd'))
    t2 = read_nrrd(os.path.join(ATLAS, 'volumes/imaging/A1_grayT2-1mm_resample.nrrd'))
    lab = read_nrrd(os.path.join(ATLAS, 'volumes/labels/hncma-atlas.nrrd'))

    # crop to the head: voxels clearly above the background of the T1 scan, or labelled
    solid = (t1 > 60) | (lab > 0)
    idx = np.argwhere(solid)
    lo = np.maximum(idx.min(0) - 3, 0)
    hi = np.minimum(idx.max(0) + 4, 256)
    crop = tuple(slice(int(a), int(b)) for a, b in zip(lo, hi))
    t1, t2, lab = t1[crop], t2[crop], lab[crop]
    nz, ny, nx = t1.shape
    cols = 16

    tops = {'t1': float(np.percentile(t1[t1 > 0], 99.8)), 't2': float(np.percentile(t2[t2 > 0], 99.8))}
    os.makedirs(OUT, exist_ok=True)
    Image.fromarray(sheet(window(t1, tops['t1']), cols), 'L').save(os.path.join(OUT, 't1.webp'), quality=82, method=6)
    Image.fromarray(sheet(window(t2, tops['t2']), cols), 'L').save(os.path.join(OUT, 't2.webp'), quality=82, method=6)
    rgb = np.zeros(lab.shape + (3,), dtype=np.uint8)
    rgb[..., 0] = lab & 255
    rgb[..., 1] = lab >> 8
    Image.fromarray(sheet(rgb, cols), 'RGB').save(os.path.join(OUT, 'labels.png'), optimize=True)

    manifest = json.load(open(os.path.join(PUBLIC, 'atlas-manifest.json')))
    by_value = {}
    for model in manifest['models']:
        for s in model['structures']:
            by_value.setdefault(s['label_value'], (model, s))
    lut = {}
    for line in open(os.path.join(ATLAS, 'colortables/hncma-atlas-lut.ctbl')):
        p = line.split()
        if len(p) >= 6 and not line.startswith('#'):
            lut[int(p[0])] = p[1]
    values, counts = np.unique(lab, return_counts=True)
    labels = {}
    for v, n in zip(values.tolist(), counts.tolist()):
        if v == 0:
            continue
        if v in by_value:
            model, s = by_value[v]
            labels[str(v)] = {'name': model['name'], 'model': model['id'], 'hemisphere': model['hemisphere'],
                              'color': s['color'], 'voxels': n}
        else:
            labels[str(v)] = {'name': lut.get(v, 'label %d' % v).replace('_', ' '), 'model': None,
                              'hemisphere': None, 'color': None, 'voxels': n}
    meta = {
        'note': 'Real MRI of the one healthy volunteer the atlas was built from. Built by scripts/pack_scans.py.',
        'source': manifest['atlas'],
        'size': {'x': nx, 'y': ny, 'z': nz},
        'voxel_mm': 1,
        'order': 'slice k is horizontal, k = 0 at the top of the head; in a slice, row 0 is the front and column 0 is the patient\'s right',
        'crop_from_256': {'x': int(lo[2]), 'y': int(lo[1]), 'z': int(lo[0])},
        'grid': {'cols': cols, 'rows': math.ceil(nz / cols)},
        'scans': {'t1': {'file': 't1.webp', 'window_top': tops['t1']}, 't2': {'file': 't2.webp', 'window_top': tops['t2']}},
        'label_file': 'labels.png',
        'label_encoding': 'value = red + 256 * green',
        'labels': labels,
    }
    json.dump(meta, open(os.path.join(OUT, 'scans.json'), 'w'), indent=1)
    for f in sorted(os.listdir(OUT)):
        print('%9d  %s' % (os.path.getsize(os.path.join(OUT, f)), f))
    print('size', nx, ny, nz, 'labels', len(labels), 'without a 3D model', sum(1 for v in labels.values() if not v['model']))


if __name__ == '__main__':
    main()
