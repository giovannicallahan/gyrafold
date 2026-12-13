#!/usr/bin/env python3
"""Point clouds for the anatomy scroll story on the home page (viewer/public/story.js).

Writes viewer/public/assets/story-points.bin: three sets of points sampled from real data, so the story's
shapes are the site's own anatomy rather than drawings.

  nervous  Z-Anatomy nervous system, as packed for the Nervous system page (scripts/pack_nervous.py):
           brain and spinal cord surfaces (colour 1) and every peripheral nerve tube (colour 0). Whole body.
  pathway  Head to hands: brain, brainstem, upper cord and arm nerves faint (colour 0); the structures of
           nervous.json "move-hand", step by step, bright (colour 1). Also the route through those steps,
           for the moving dots.
  slice    One horizontal slice of the SPL/PNL/NAC atlas label map (viewer/public/scans/labels.png):
           grey matter colour 1, white matter colour 0, ventricles left empty.

Format (little endian): b"GSTP", u32 version 1, u32 set count; per set: 8-byte name, u32 points,
u32 route points; then per set: points as int16 x, y, z (scaled to -1..1), u8 colour, u8 brightness (0-255),
then the route as int16 x, y, z. Points are shuffled, so any first n of them are an even sample.
Axes: +x = the viewer's right (the body's left, seen from the front), +y up, +z toward the viewer.

Run: /opt/anaconda3/bin/python3 scripts/export_story_points.py   (needs z-anatomy-src/export, as pack_nervous does)
"""
import json, struct, sys, tempfile
from pathlib import Path
import numpy as np
from PIL import Image

ROOT = Path(__file__).resolve().parent.parent
PUBLIC = ROOT / "viewer" / "public"
N = 6000
rng = np.random.default_rng(907)


def load_nervous():
    """The meshes exactly as pack_nervous builds them; its files go to a scratch folder, not the site."""
    sys.path.insert(0, str(ROOT / "scripts"))
    import pack_nervous as PN
    tmp = Path(tempfile.mkdtemp())
    (tmp / "content").mkdir()
    PN.OUT, PN.PUBLIC = tmp / "m", tmp
    manifest, meshes = PN.main()
    return manifest, {m["id"]: m for m in meshes}


def surface(meshes, k, lo=None, hi=None):
    """k points spread over the triangles of these meshes by area; lo/hi keep only a band of heights (y)."""
    tris = []
    for m in meshes:
        t = m["pos"][m["idx"].reshape(-1, 3)]
        if lo is not None or hi is not None:
            cy = t[:, :, 1].mean(axis=1)
            t = t[((cy >= lo) if lo is not None else True) & ((cy <= hi) if hi is not None else True)]
        if len(t): tris.append(t)
    if not tris or k <= 0: return np.zeros((0, 3))
    t = np.concatenate(tris).astype(np.float64)
    area = np.linalg.norm(np.cross(t[:, 1] - t[:, 0], t[:, 2] - t[:, 0]), axis=1) / 2
    pick = rng.choice(len(t), k, p=area / area.sum())
    s, u = rng.random(k), rng.random(k)
    flip = s + u > 1; s[flip], u[flip] = 1 - s[flip], 1 - u[flip]
    a = t[pick]
    return a[:, 0] + s[:, None] * (a[:, 1] - a[:, 0]) + u[:, None] * (a[:, 2] - a[:, 0])


def mesh_ids(manifest, sid, side=None):
    s = next(x for x in manifest["structures"] if x["id"] == sid)
    return [m["id"] for m in s["meshes"] if side is None or m["side"] in (side, "midline")]


def fit(p, y0, y1, half_h=0.9):
    """Centre x and z, map heights y0..y1 to -half_h..half_h, same scale on every axis."""
    sc = 2 * half_h / (y1 - y0)
    out = np.empty_like(p)
    out[:, 0] = p[:, 0] * sc
    out[:, 1] = (p[:, 1] - (y0 + y1) / 2) * sc
    out[:, 2] = (p[:, 2] - np.median(p[:, 2])) * sc
    return out, sc


def nervous_set(manifest, M):
    S = {s["id"]: s for s in manifest["structures"]}
    G = {g["id"]: g for g in manifest["groups"]}
    def ids(pred): return [m["id"] for s in manifest["structures"] if pred(s) for m in s["meshes"]]
    brain = [M[i] for i in ids(lambda s: s["group"] == "brain")]
    cord = [M[i] for i in ids(lambda s: s["group"] == "spinal-cord")]
    nerves = [M[i] for i in ids(lambda s: s["division"] == "pns")]
    nb, nc = int(N * 0.26), int(N * 0.07)
    parts = [(surface(brain, nb), 1, 235), (surface(cord, nc), 1, 235), (surface(nerves, N - nb - nc), 0, 205)]
    p = np.concatenate([a for a, _, _ in parts])
    hue = np.concatenate([np.full(len(a), h) for a, h, _ in parts])
    br = np.concatenate([np.full(len(a), b) for a, _, b in parts])
    b = manifest["bounds"]
    p, _ = fit(p, b["min"][1], b["max"][1], 0.92)
    return p, hue, br, np.zeros((0, 3))


def pathway_set(manifest, M, paths):
    route_steps = next(q for q in paths if q["id"] == "move-hand")["steps"]
    y0, y1 = 0.72, 1.74                 # head to hands
    context = [M[i] for s in manifest["structures"] if s["group"] in ("brain", "spinal-cord") for i in [m["id"] for m in s["meshes"]]]
    arm = [M[m["id"]] for s in manifest["structures"] if s["division"] == "pns" and s["group"] in ("brachial-plexus",) for m in s["meshes"]]
    n_route = int(N * 0.36)
    per = n_route // len(route_steps)
    pts, hue, br, route = [], [], [], []
    for st in route_steps:
        ms = [M[i] for x in st["structures"] for i in mesh_ids(manifest, x["id"], x.get("side"))]
        lo, hi = (1.25, 1.5) if st["title"] in ("Lateral corticospinal tract", "Anterior horn", "Anterior root") else (None, None)
        if st["title"] == "Lateral corticospinal tract":   # the crossed fibres: the right side of the cord
            ms = [{"pos": m["pos"], "idx": m["idx"].reshape(-1, 3)[m["pos"][m["idx"].reshape(-1, 3)].mean(axis=1)[:, 0] < 0].reshape(-1)} for m in ms]
        a = surface(ms, per, lo, hi)
        pts.append(a); hue.append(np.full(len(a), 1)); br.append(np.full(len(a), 255))
        if len(a): route.append(a.mean(axis=0))
    # the median nerve: end the route at its far end, not its middle
    med = surface([M[i] for i in mesh_ids(manifest, "median-nerve", "right")], 400)
    route[-1] = med[np.argmin(med[:, 1])]
    rest = N - sum(len(a) for a in pts)
    nctx, narm = int(rest * 0.72), rest - int(rest * 0.72)
    for a, b in ((surface(context, nctx, lo=y0), 70), (surface(arm, narm, lo=y0), 80)):
        pts.append(a); hue.append(np.full(len(a), 0)); br.append(np.full(len(a), b))
    p = np.concatenate(pts)
    allp, sc = fit(np.concatenate([p, np.array(route)]), y0, y1, 0.9)
    return allp[:len(p)], np.concatenate(hue), np.concatenate(br), allp[len(p):]


def slice_set():
    meta = json.loads((PUBLIC / "scans" / "scans.json").read_text())
    W, H, Z, cols = meta["size"]["x"], meta["size"]["y"], meta["size"]["z"], meta["grid"]["cols"]
    img = np.asarray(Image.open(PUBLIC / "scans" / "labels.png").convert("RGB")).astype(np.int32)
    lab = img[:, :, 0] + 256 * img[:, :, 1]
    names = {int(k): v["name"] for k, v in meta["labels"].items()}
    vent = {k for k, n in names.items() if "ventricle" in n}
    white = {k for k, n in names.items() if "white matter" in n}
    def tile(k): r, c = divmod(k, cols); return lab[r * H:(r + 1) * H, c * W:(c + 1) * W]
    lat = {k for k, n in names.items() if n in ("left lateral ventricle", "right lateral ventricle")}
    k = max(range(Z), key=lambda k: np.isin(tile(k), list(lat)).sum())
    t = tile(k)
    brain = (t > 1) & ~np.isin(t, list(vent))
    ys, xs = np.nonzero(brain)
    grey = ~np.isin(t[ys, xs], list(white))
    w = np.where(grey, 1.6, 1.0)                       # a little denser in grey matter, so the folds read
    pick = rng.choice(len(xs), N, p=w / w.sum())
    jx, jy = rng.random(N), rng.random(N)
    x, y = xs[pick] + jx, ys[pick] + jy
    cx, cy = (xs.min() + xs.max() + 1) / 2, (ys.min() + ys.max() + 1) / 2
    sc = 1.8 / max(xs.max() - xs.min() + 1, ys.max() - ys.min() + 1)
    p = np.stack([(x - cx) * sc, -(y - cy) * sc, np.zeros(N)], axis=1)   # row 0 is the front: front at the top
    g = grey[pick]
    print(f"slice {k} of {Z}: {brain.sum()} brain voxels")
    return p, g.astype(int), np.where(g, 245, 120), np.zeros((0, 3))


def main():
    manifest, M = load_nervous()
    paths = json.loads((PUBLIC / "content" / "nervous.json").read_text())["pathways"]
    sets = [("nervous", nervous_set(manifest, M)), ("pathway", pathway_set(manifest, M, paths)), ("slice", slice_set())]
    head, body = [], []
    for name, (p, hue, br, route) in sets:
        assert len(p) == N, (name, len(p))
        order = rng.permutation(N)
        p, hue, br = p[order], hue[order], br[order]
        q = np.clip(np.round(p * 32767), -32767, 32767).astype("<i2")
        rec = np.zeros(N, dtype=[("p", "<i2", 3), ("h", "u1"), ("b", "u1")])
        rec["p"], rec["h"], rec["b"] = q, hue, br
        head.append(struct.pack("<8sII", name.encode(), N, len(route)))
        body.append(rec.tobytes() + np.clip(np.round(route * 32767), -32767, 32767).astype("<i2").tobytes())
        print(name, "x", p[:, 0].min().round(2), p[:, 0].max().round(2), "y", p[:, 1].min().round(2), p[:, 1].max().round(2), "route", len(route))
    out = PUBLIC / "assets" / "story-points.bin"
    out.write_bytes(b"GSTP" + struct.pack("<II", 1, len(sets)) + b"".join(head) + b"".join(body))
    print(out, out.stat().st_size, "bytes")


if __name__ == "__main__":
    main()
