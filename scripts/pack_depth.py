#!/usr/bin/env python3
"""Work out, from the atlas's own label map and MRI, two things the 3D viewer uses:

  depth    how far below the brain's outer surface each brain structure lies
           (median over its voxels, in mm), for the "Layer by layer" peel
  path     for each brain structure, the shortest straight line from the scalp
           to its centre, and the labelled structures that line passes through,
           in order from the surface in, for the "Shortest path from the surface" view

Everything here is geometry measured on the atlas. Nothing is a surgical plan.
Writes viewer/public/content/atlas-depth.json.

Needs numpy and scipy (on this Mac: /opt/anaconda3/bin/python3).
Usage: python3 scripts/pack_depth.py [path/to/brain-2017-01]
"""
import gzip, json, os, sys
import numpy as np
from scipy import ndimage as ndi

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
ATLAS = sys.argv[1] if len(sys.argv) > 1 else os.path.join(ROOT, 'brain-2017-01')
PUBLIC = os.path.join(ROOT, 'viewer', 'public')
OUT = os.path.join(PUBLIC, 'content', 'atlas-depth.json')
CORRIDOR_MM = 1      # voxels within this distance of the line are sampled
MIN_HITS = 4         # distinct voxels of a structure on the line before it is listed


def read_nrrd(path):
    blob = open(path, 'rb').read()
    cut = blob.index(b'\n\n')
    head = {}
    for line in blob[:cut].decode('latin1').split('\n'):
        if ':' in line and not line.startswith('#'):
            k, v = line.split(':', 1)
            head[k.strip()] = v.strip()
    assert head['sizes'].split() == ['256', '256', '256'], head['sizes']
    assert head['space'] == 'left-posterior-superior', head['space']
    nums = lambda t: [round(float(x)) for x in t.replace('(', ' ').replace(')', ' ').replace(',', ' ').split()]
    assert nums(head['space directions']) == [0, 1, 0, 0, 0, -1, 1, 0, 0], head['space directions']
    assert nums(head['space origin']) == [-128, -128, 128], head['space origin']
    # numpy index order is [left][down][back]; 1 mm voxels
    return np.frombuffer(gzip.decompress(blob[cut + 2:]), dtype='<i2').reshape(256, 256, 256)


def ras(idx):
    """voxel index [left, down, back] -> model coordinates (right, front, up) in mm"""
    idx = np.asarray(idx, dtype=float)
    return np.stack([128 - idx[..., 0], 128 - idx[..., 2], 128 - idx[..., 1]], axis=-1)


def line_through(lab, by_label, mid, e, t):
    """length of the straight line e -> t (voxel indices) and the labelled structures on it, first met first"""
    e = np.asarray(e, dtype=float); t = np.asarray(t, dtype=float)
    length = float(np.linalg.norm(e - t))
    # every voxel within CORRIDOR_MM of the segment, each counted once, with how far along the line it sits
    steps = int(length * 4) + 1
    pts = e + (t - e) * (np.arange(steps + 1) / steps)[:, None]
    r = CORRIDOR_MM
    offs = np.array([(a, b, c) for a in range(-r, r + 1) for b in range(-r, r + 1) for c in range(-r, r + 1)
                     if a * a + b * b + c * c <= r * r])
    vox = (np.round(pts).astype(int)[:, None, :] + offs[None, :, :]).reshape(-1, 3)
    along = np.repeat(np.arange(steps + 1) / steps * length, len(offs))
    ok = ((vox >= 0) & (vox < 256)).all(1)
    vox, along = vox[ok], along[ok]
    key = vox[:, 0] * 65536 + vox[:, 1] * 256 + vox[:, 2]
    first = np.argsort(along, kind='stable')
    _, keep = np.unique(key[first], return_index=True)
    vox, along = vox[first][keep], along[first][keep]
    vals_on = lab[vox[:, 0], vox[:, 1], vox[:, 2]]
    seen, reach = {}, {}
    for v in np.unique(vals_on):
        m2 = by_label.get(int(v))
        if not m2 or m2 == mid:
            continue
        sel = vals_on == v
        seen[m2] = seen.get(m2, 0) + int(sel.sum())
        reach[m2] = min(reach.get(m2, 1e9), float(along[sel].min()))
    order = sorted(seen, key=lambda m2: reach[m2])
    return length, [m2 for m2 in order if seen[m2] >= MIN_HITS]


def main():
    lab = read_nrrd(os.path.join(ATLAS, 'volumes/labels/hncma-atlas.nrrd'))
    t1 = read_nrrd(os.path.join(ATLAS, 'volumes/imaging/A1_grayT1-1mm_resample.nrrd'))
    man = json.load(open(os.path.join(PUBLIC, 'atlas-manifest.json')))

    # which groups sit under the "Brain" root
    groups = {g['id']: g for g in man['groups']}
    other_ids, todo = set(), [r for r in man['roots'] if r != 'Brain']
    while todo:
        gid = todo.pop()
        if gid in other_ids:
            continue
        other_ids.add(gid)
        todo.extend(groups[gid]['members'] if gid in groups else [])
    by_label, in_brain = {}, {}
    for mo in man['models']:
        chain = {mo['id']}
        for s in mo['structures']:
            by_label[s['label_value']] = mo['id']
            chain |= {s['atlas_id'], s['atlas_id'].split('__')[0]} | {p['id'] for p in s.get('parent_groups', [])}
        in_brain[mo['id']] = not (chain & other_ids)
    print('brain structures:', sum(in_brain.values()), 'other:', sorted(mo['name'] for mo in man['models'] if not in_brain[mo['id']])[:6], '...')

    # check the voxel -> model mapping against the models' own bounding boxes
    worst = 0.0
    for mo in man['models']:
        vals = [s['label_value'] for s in mo['structures']]
        idx = np.argwhere(np.isin(lab, vals))
        if len(idx) < 200:
            continue
        c = ras(idx).mean(0)
        b = mo['bounds_ras']
        lo, hi = np.array(b[0] if isinstance(b[0], list) else b[:3]), np.array(b[1] if isinstance(b[0], list) else b[3:])
        worst = max(worst, float(np.abs(c - (lo + hi) / 2).max() / max(1.0, (hi - lo).max())))
        assert np.all(c > lo - 3) and np.all(c < hi + 3), (mo['name'], c, lo, hi)
    print('mapping check passed; worst centre offset as a share of size: %.2f' % worst)

    brain_labels = [v for v, mid in by_label.items() if in_brain.get(mid)]
    brain = np.isin(lab, brain_labels)
    # the outer envelope: close over the sulci and the gap between the hemispheres, then fill
    brain = np.pad(brain, 16)
    brain = ndi.binary_closing(brain, structure=ndi.generate_binary_structure(3, 1), iterations=14)
    for ax in range(3):
        brain = np.stack([ndi.binary_fill_holes(np.take(brain, i, axis=ax)) for i in range(brain.shape[ax])], axis=ax)
    brain = brain[16:-16, 16:-16, 16:-16]
    depth = ndi.distance_transform_edt(brain)

    # head = bright tissue on the T1, closed and filled; padded below so the cut-off neck is not a "surface"
    head = t1 > np.percentile(t1[t1 > 0], 35) if (t1 > 0).any() else t1 > 0
    head = ndi.binary_opening(head, iterations=2)
    lbl, n = ndi.label(head)
    head = lbl == (np.argmax(ndi.sum(head, lbl, range(1, n + 1))) + 1)
    head = ndi.binary_closing(head, iterations=4)
    for ax in range(3):   # fill slice by slice in every direction: closes the airways and sinuses
        head = np.stack([ndi.binary_fill_holes(np.take(head, i, axis=ax)) for i in range(256)], axis=ax)
    head |= brain
    pad = np.pad(head, ((1, 1), (1, 1), (1, 1)), constant_values=False)
    # Nothing below the lowest point of the brain can be an entry point: down there the scan is cut
    # off through the neck, and that cut is not a surface of the head.
    floor = int(np.argwhere(brain.any(axis=(0, 2))).max()) + 1      # index along "down"
    pad[:, floor + 1:, :] = True
    dist_out, near = ndi.distance_transform_edt(pad, return_indices=True)

    out = {}
    for mo in man['models']:
        mid = mo['id']
        if not in_brain.get(mid):
            continue
        vals = [s['label_value'] for s in mo['structures']]
        mask = np.isin(lab, vals)
        idx = np.argwhere(mask)
        if len(idx) < 5:
            if mo['name'].endswith('sulcus'):      # drawn as a line on the surface: no voxels of its own
                out[mid] = {'depth': 0.0}
                continue
            # a model built from parts with other labels: use the voxel at the middle of its box
            b = np.array(mo['bounds_ras'], dtype=float).reshape(2, 3)
            cr = b.mean(0)
            idx = np.array([[int(round(128 - cr[0])), int(round(128 - cr[2])), int(round(128 - cr[1]))]])
            mask = np.zeros(lab.shape, bool); mask[tuple(idx[0])] = True
        rec = {'depth': round(float(np.median(depth[mask])), 1)}
        # target: the structure's own voxel nearest its centre of mass (a centre can fall outside a curved shape)
        c = idx.mean(0)
        t = idx[np.argmin(((idx - c) ** 2).sum(1))]
        e = near[:, t[0] + 1, t[1] + 1, t[2] + 1] - 1          # nearest outside voxel
        e = np.clip(e, 0, 255)
        length, through = line_through(lab, by_label, mid, e, t)
        rec['from'] = [round(float(x), 1) for x in ras(e)]
        rec['to'] = [round(float(x), 1) for x in ras(t)]
        rec['length'] = round(length, 1)
        rec['through'] = through
        # fixed straight routes to the same point: from above, from the front, and from the nearer side
        def exit_point(d):
            q = np.array(t)
            while ((q >= 0) & (q < 256)).all() and head[tuple(q)]:
                q = q + d
            return np.clip(q, 0, 255)
        # the side route enters from whichever side is nearer (index 0 grows to the left)
        el, er = exit_point((1, 0, 0)), exit_point((-1, 0, 0))
        side = 1 if np.linalg.norm(el - t) <= np.linalg.norm(er - t) else -1
        routes = {'sup': (0, -1, 0), 'ant': (0, 0, -1), 'lat': (side, 0, 0)}
        rec['approaches'] = {}
        for key, d in routes.items():
            q = exit_point(d)
            ln, th = line_through(lab, by_label, mid, q, t)
            a = {'from': [round(float(x), 1) for x in ras(q)], 'length': round(ln, 1), 'through': th}
            if key == 'lat':
                a['side'] = 'left' if side == 1 else 'right'
            rec['approaches'][key] = a
        out[mid] = rec

    depths = sorted(r['depth'] for r in out.values())
    doc = {
        'note': 'Geometry measured on the SPL-PNL brain atlas label map (1 mm voxels). depth = median distance below '
                'the outer surface of the brain, in mm. from/to = shortest straight line from the scalp to the '
                'structure, in model coordinates (right, front, up). through = labelled structures within 1 mm of that line, '
                'surface first. approaches = the same for three fixed straight routes to the same point: sup from above, ant from the front, '
                'lat from the nearer side. Bone, fluid and other unlabelled tissue are not listed. Not a surgical plan.',
        'corridor_mm': CORRIDOR_MM,
        'max_depth': depths[-1],
        'models': out,
    }
    os.makedirs(os.path.dirname(OUT), exist_ok=True)
    json.dump(doc, open(OUT, 'w'), separators=(',', ':'))
    print('wrote', OUT, os.path.getsize(OUT), 'bytes;', len(out), 'structures; depth 0 to', depths[-1], 'mm')
    name = {mo['id']: mo['name'] for mo in man['models']}
    for want in ('left insula', 'pons', 'pineal body', 'right putamen', 'left hippocampus', 'adenohypophysis', 'left precentral gyrus', 'corpus callosum'):
        for mid, r in out.items():
            if name[mid] == want:
                print('%-22s depth %5.1f  path %5.1f mm from %s  through: %s' % (want, r['depth'], r['length'], r['from'], ', '.join(name[x] for x in r['through'])))
                for k, a in r['approaches'].items():
                    print('    %s %5.1f mm: %s' % (k, a['length'], ', '.join(name[x] for x in a['through'])))


if __name__ == '__main__':
    main()
