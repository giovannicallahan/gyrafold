#!/usr/bin/env python3
"""
export_print.py
===============
Build the printable-model downloads for print.html.

Reads   viewer/public/models/*.glb and viewer/public/atlas-manifest.json
Writes  viewer/public/print/*.zip and viewer/public/print/print-manifest.json

Each zip holds binary STL files (one per part, millimetres, atlas RAS space,
+Z up), a README.txt, a LICENSE.txt (the 3D Slicer licence with the sentence
that must precede it) and the citation. Parts are picked from the group
hierarchy in atlas-manifest.json, not from file names.

Units: scripts/convert_atlas.py copies vertex coordinates unchanged from the
atlas .vtk files into the .glb files, and the atlas is in millimetres (RAS).
STL has no units, so the numbers are written as they are and the README says
"millimetres".

What is changed on the way (also written into every README):
  * vertices that sit at the same spot are merged, and zero-area triangles are
    removed;
  * floating specks (connected pieces of fewer than SPECK_FACES triangles that
    sit next to a much bigger piece of the same structure) are dropped;
  * each structure is simplified by edge collapse with a quadric error metric.
    The collapse keeps the surface topology (a closed surface stays closed).
    Edges touching a non-manifold edge of the original are never collapsed.
  * inside-out closed shells are turned the right way round.
No other change is made. Nothing is smoothed, closed, filled or repaired.

Run:  /opt/anaconda3/bin/python3 scripts/export_print.py
"""

import heapq
import json
import multiprocessing as mp
import os
import struct
import sys
import time
import zipfile

import numpy as np
import trimesh

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
PUBLIC = os.path.join(ROOT, "viewer", "public")
MANIFEST = os.path.join(PUBLIC, "atlas-manifest.json")
OUT_DIR = os.path.join(PUBLIC, "print")
LICENSE_FILE = os.path.join(ROOT, "third_party", "spl-brain-atlas", "SLICER-LICENSE.txt")

SPECK_FACES = 100          # drop pieces smaller than this when a bigger piece exists
MIN_FACES = 300            # never simplify a structure below this many triangles
ZIP_DATE = (2026, 12, 4, 0, 0, 0)

PREFACE = ("All or portions of this licensed product (such portions are the \"Software\") have been "
           "obtained under license from The Brigham and Women's Hospital, Inc. and are subject to "
           "the following terms and conditions:")
CITATION = ("Halle, M., Talos, I.-F., Jakab, M., Makris, N., Meier, D., Wald, L. L., Fischl, B., & "
            "Kikinis, R. (2017). Multi-modality MRI-based atlas of the brain [Data set]. Surgical "
            "Planning Laboratory, Brigham and Women's Hospital. "
            "http://www.spl.harvard.edu/publications/item/view/1265")
ACK = ("The atlas was developed with support from the National Institutes of Health under grants "
       "P41 EB015902/RR/NIBIB (Neuroimage Analysis Center), P41 RR013218/RR/NCRR and R01 "
       "MH050740/MH/NIMH, and a Google Research Grant.")


# --------------------------------------------------------------------------- mesh work

def load_clean(path):
    """Load a glb as one mesh. Returns (V, F, removed_specks)."""
    t = trimesh.load(path, force="mesh", process=False)
    t.merge_vertices()
    t.update_faces(t.nondegenerate_faces())
    t.remove_unreferenced_vertices()
    V, F = np.asarray(t.vertices, dtype=np.float64), np.asarray(t.faces, dtype=np.int64)
    removed = 0
    comps = trimesh.graph.connected_components(t.face_adjacency, nodes=np.arange(len(F)))
    if len(comps) > 1:
        sizes = np.array([len(c) for c in comps])
        if sizes.max() >= SPECK_FACES:
            keep = np.concatenate([c for c, s in zip(comps, sizes) if s >= SPECK_FACES])
            removed = len(F) - len(keep)
            F = F[np.sort(keep)]
            used = np.unique(F)
            remap = -np.ones(len(V), dtype=np.int64)
            remap[used] = np.arange(len(used))
            V, F = V[used], remap[F]
    return V, F, removed


def vertex_quadrics(V, F):
    p0, p1, p2 = V[F[:, 0]], V[F[:, 1]], V[F[:, 2]]
    n = np.cross(p1 - p0, p2 - p0)
    a2 = np.linalg.norm(n, axis=1)
    good = a2 > 1e-12
    n[good] /= a2[good, None]
    n[~good] = 0
    d = -(n * p0).sum(1)
    pl = np.concatenate([n, d[:, None]], 1)
    K = pl[:, :, None] * pl[:, None, :] * (a2 / 2)[:, None, None]
    Q = np.zeros((len(V), 4, 4))
    for r in range(4):
        for c in range(4):
            w = K[:, r, c]
            for i in range(3):
                Q[:, r, c] += np.bincount(F[:, i], weights=w, minlength=len(V))
    return Q


def edge_costs(Q, P, a, b):
    """a, b: int arrays of edge ends. Returns (cost, best candidate index 0..2)."""
    Qs = Q[a] + Q[b]
    pa, pb = P[a], P[b]
    cand = np.stack([pa, pb, (pa + pb) / 2], 1)                  # (k,3,3)
    h = np.concatenate([cand, np.ones(cand.shape[:2] + (1,))], 2)  # (k,3,4)
    c = np.einsum("kci,kij,kcj->kc", h, Qs, h)
    c = c + 1e-4 * ((pa - pb) ** 2).sum(1)[:, None]
    i = c.argmin(1)
    return c[np.arange(len(a)), i], i


def edge_topology(F, nv):
    e = np.sort(np.stack([F[:, [0, 1]], F[:, [1, 2]], F[:, [2, 0]]], 1).reshape(-1, 2), 1)
    u, cnt = np.unique(e, axis=0, return_counts=True)
    return u, cnt


def decimate(V, F, target):
    """Edge collapse (quadric error) that keeps manifold topology. Returns (V, F)."""
    if len(F) <= target:
        return V, F
    nv = len(V)
    P = V.copy()
    Fa = F.copy()
    edges, cnt = edge_topology(Fa, nv)
    locked = np.zeros(nv, dtype=bool)
    bad = edges[cnt != 2]
    locked[bad.ravel()] = True
    adj = [set() for _ in range(nv)]
    for a, b in edges:
        adj[a].add(b)
        adj[b].add(a)
    vf = [set() for _ in range(nv)]
    for fi, (a, b, c) in enumerate(Fa):
        vf[a].add(fi)
        vf[b].add(fi)
        vf[c].add(fi)
    Q = vertex_quadrics(P, Fa)
    ver = np.zeros(nv, dtype=np.int64)
    dead = np.zeros(nv, dtype=bool)
    fdead = np.zeros(len(Fa), dtype=bool)

    ok = ~(locked[edges[:, 0]] | locked[edges[:, 1]])
    ea, eb = edges[ok, 0], edges[ok, 1]
    cost, _ = edge_costs(Q, P, ea, eb)
    heap = [(float(c), int(a), int(b), 0, 0) for c, a, b in zip(cost, ea, eb)]
    heapq.heapify(heap)

    alive = len(Fa)
    while alive > target and heap:
        c, a, b, va, vb = heapq.heappop(heap)
        if dead[a] or dead[b] or ver[a] != va or ver[b] != vb or b not in adj[a]:
            continue
        fs = vf[a] & vf[b]
        if len(fs) != 2:
            continue
        opp = set()
        for f in fs:
            opp.update(int(x) for x in Fa[f] if x != a and x != b)
        common = adj[a] & adj[b]
        if common != opp or len(adj[a] | adj[b]) < 6:
            continue
        # best position
        _, ci = edge_costs(Q, P, np.array([a]), np.array([b]))
        ci = int(ci[0])
        newp = (P[a], P[b], (P[a] + P[b]) / 2)[ci]
        # flip check on the surrounding faces
        around = [f for f in (vf[a] | vf[b]) if f not in fs]
        if around:
            idx = Fa[around]
            old = P[idx]
            nidx_is_b = idx == b
            nidx = np.where(nidx_is_b, a, idx)
            new = P[nidx]
            new[nidx == a] = newp
            n0 = np.cross(old[:, 1] - old[:, 0], old[:, 2] - old[:, 0])
            n1 = np.cross(new[:, 1] - new[:, 0], new[:, 2] - new[:, 0])
            l0 = np.linalg.norm(n0, axis=1)
            l1 = np.linalg.norm(n1, axis=1)
            if (l1 < 1e-9).any() or (((n0 * n1).sum(1)) < 0.1 * l0 * l1).any():
                continue
        # collapse b into a
        for f in fs:
            fdead[f] = True
            for x in Fa[f]:
                if x != a and x != b:
                    vf[int(x)].discard(f)
        vf[a] -= fs
        for f in list(vf[b] - fs):
            row = Fa[f]
            row[row == b] = a
            vf[a].add(f)
        vf[b].clear()
        for n in adj[b]:
            adj[n].discard(b)
            if n != a:
                adj[n].add(a)
                adj[a].add(n)
        adj[a].discard(b)
        adj[a].discard(a)
        adj[b].clear()
        dead[b] = True
        P[a] = newp
        Q[a] = Q[a] + Q[b]
        ver[a] += 1
        alive -= 2
        nb = [n for n in adj[a] if not locked[n]]
        if not locked[a] and nb:
            nb = np.array(nb)
            aa = np.full(len(nb), a)
            cs, _ = edge_costs(Q, P, aa, nb)
            for cc, n in zip(cs, nb):
                heapq.heappush(heap, (float(cc), int(a), int(n), int(ver[a]), int(ver[n])))
    Fk = Fa[~fdead]
    used = np.unique(Fk)
    remap = -np.ones(nv, dtype=np.int64)
    remap[used] = np.arange(len(used))
    return P[used], remap[Fk]


def orient_outward(V, F):
    """If the mesh is one closed shell with negative volume, flip it."""
    t = trimesh.Trimesh(V, F, process=False)
    out = []
    parts = t.split(only_watertight=False)
    if len(parts) == 1:
        if t.is_watertight and t.volume < 0:
            return V, F[:, ::-1].copy()
        return V, F
    flipped = False
    Fn = F.copy()
    # per component test through face adjacency labels
    labels = trimesh.graph.connected_component_labels(t.face_adjacency, node_count=len(F))
    for k in np.unique(labels):
        sel = np.where(labels == k)[0]
        sub = trimesh.Trimesh(V, F[sel], process=False)
        sub.remove_unreferenced_vertices()
        if sub.is_watertight and sub.volume < 0:
            Fn[sel] = F[sel][:, ::-1]
            flipped = True
    return V, Fn


def process_model(job):
    mid, path, target = job
    V, F, removed = load_clean(path)
    n_clean = len(F)
    t0 = time.time()
    V2, F2 = decimate(V, F, target) if target < len(F) else (V, F)
    V2, F2 = orient_outward(V2, F2)
    return mid, V2.astype(np.float32), F2.astype(np.int32), n_clean, removed, time.time() - t0


# --------------------------------------------------------------------------- picking members

class Atlas:
    def __init__(self):
        self.m = json.load(open(MANIFEST))
        self.groups = {g["id"]: g for g in self.m["groups"]}
        self.a2m = {}
        for md in self.m["models"]:
            for s in md["structures"]:
                self.a2m[s["atlas_id"]] = md
        self.by_id = {md["id"]: md for md in self.m["models"]}

    def leaves(self, gid):
        out = []
        for x in self.groups[gid]["members"]:
            out += self.leaves(x) if x in self.groups else [x]
        return out

    def models_of(self, atlas_ids, drop=lambda md: False):
        seen, out = set(), []
        for i in atlas_ids:
            md = self.a2m[i]               # KeyError means the manifest changed: fail loudly
            if md["id"] in seen or drop(md):
                continue
            seen.add(md["id"])
            out.append(md["id"])
        return out


def is_ventricle(md):
    n = md["name"]
    return "ventricle" in n or n == "aqueduct"


def build_sets(A):
    L = A.leaves

    def sel(gids, extra=(), drop=lambda md: False):
        ids = []
        for g in gids:
            ids += L(g)
        ids += list(extra)
        return A.models_of(ids, drop)

    not_vent = lambda md: is_ventricle(md)  # noqa: E731

    whole = [
        ("left-cerebral-hemisphere", "Left cerebral hemisphere (cortex, white matter, deep nuclei; no ventricles)",
         sel(["left_cerebral_hemisphere"], drop=not_vent)),
        ("right-cerebral-hemisphere", "Right cerebral hemisphere (cortex, white matter, deep nuclei; no ventricles)",
         sel(["right_cerebral_hemisphere"], drop=not_vent)),
        ("midline-and-diencephalon", "Corpus callosum, anterior commissure, septum, thalamus, hypothalamus and related parts",
         sel(["diencephalon"], extra=["corpus_callosum", "anterior_commissure", "pellucid_septum"], drop=not_vent)),
        ("cerebellum", "Cerebellum (lobules, white matter, nuclei)",
         sel(["cerebellum"])),
        ("brainstem", "Brainstem (midbrain, pons, medulla oblongata)",
         sel(["midbrain"], extra=["pons", "medulla_oblongata"], drop=not_vent)),
    ]

    # lobes of the left hemisphere. The manifest files the left superior temporal sulcus under the
    # left frontal lobe; it is moved to the temporal lobe here (the right side has it in the temporal lobe).
    frontal = sel(["left_frontal_lobe"], drop=lambda md: md["name"] == "left superior temporal sulcus")
    temporal = sel(["left_temporal_lobe"], extra=["left_superior_temporal_sulcus"])
    lobes = [
        ("frontal-lobe", "Left frontal lobe (gray-matter parcels)", frontal),
        ("parietal-lobe", "Left parietal lobe (gray-matter parcels)", sel(["left_parietal_lobe"])),
        ("temporal-lobe", "Left temporal lobe (gray-matter parcels; the atlas lists the claustrum here)", temporal),
        ("occipital-lobe", "Left occipital lobe (gray-matter parcels)", sel(["left_occipital_lobe"])),
        ("limbic-lobe", "Left limbic lobe (cingulate, parahippocampal gyrus, hippocampus, amygdala)",
         sel(["left_limbic_lobe"])),
        ("insula", "Left insula and limen insulae", sel(["left_insula__0"])),
        ("white-matter-and-basal-nuclei",
         "Left subcortex: white matter, fornix, caudate, putamen, globus pallidus, accumbens",
         sel(["subcortex_of_left_cerebral_hemisphere"])),
    ]

    deep = [
        ("thalamus", "Thalamus, both sides, with its nuclei and the geniculate bodies", sel(["thalamus"])),
        ("basal-nuclei", "Caudate, putamen, globus pallidus (both parts) and nucleus accumbens, both sides",
         sel(["striatum_of_left_cerebral_hemisphere", "striatum_of_right_cerebral_hemisphere",
              "left_lentiform_nucleus", "right_lentiform_nucleus"])),
        ("hippocampus", "Hippocampus, both sides", A.models_of(["left_hippocampus", "right_hippocampus"])),
        ("amygdala", "Amygdala, both sides", A.models_of(["left_amygdala", "right_amygdala"])),
        ("ventricles", "Lateral ventricles with temporal horns, third ventricle, cerebral aqueduct, fourth ventricle",
         sel(["left_lateral_ventricle__0", "right_lateral_ventricle__1"],
             extra=["third_ventricle__0", "fourth_ventricle", "aqueduct"])),
    ]

    return [
        dict(slug="gyrafold-brain-whole", title="Whole brain",
             blurb="Left and right cerebral hemispheres, midline and diencephalon, cerebellum and brainstem.",
             parts=whole, budget=330000),
        dict(slug="gyrafold-brain-left-lobes", title="Lobes of the left hemisphere",
             blurb="The left hemisphere split into frontal, parietal, temporal, occipital and limbic lobes, the insula, and the white matter with the basal nuclei.",
             parts=lobes, budget=300000),
        dict(slug="gyrafold-brain-deep-structures", title="Deep structures",
             blurb="Thalamus, basal nuclei, hippocampus, amygdala and the ventricles, each as its own part.",
             parts=deep, budget=160000),
    ]


# --------------------------------------------------------------------------- STL

def write_stl(path, header_text, V, F):
    tri = V[F].astype(np.float32)
    n = np.cross(tri[:, 1] - tri[:, 0], tri[:, 2] - tri[:, 0])
    ln = np.linalg.norm(n, axis=1)
    ln[ln == 0] = 1
    n = (n / ln[:, None]).astype(np.float32)
    rec = np.zeros(len(F), dtype=[("n", "<f4", 3), ("v", "<f4", (3, 3)), ("a", "<u2")])
    rec["n"], rec["v"] = n, tri
    head = header_text.encode("ascii", "replace")[:80].ljust(80, b" ")
    assert not head.lstrip().lower().startswith(b"solid")
    with open(path, "wb") as fh:
        fh.write(head)
        fh.write(struct.pack("<I", len(F)))
        fh.write(rec.tobytes())


def measure(path):
    t = trimesh.load(path, file_type="stl")           # trimesh merges identical vertices on load
    ext = (t.bounds[1] - t.bounds[0])
    parts = t.split(only_watertight=False)
    closed = sum(1 for p in parts if p.is_watertight)
    e, cnt = edge_topology(np.asarray(t.faces), len(t.vertices))
    r = dict(
        triangles=int(len(t.faces)),
        size_mm=[round(float(x), 1) for x in ext],
        bounds_mm=[[round(float(x), 1) for x in t.bounds[0]], [round(float(x), 1) for x in t.bounds[1]]],
        watertight=bool(t.is_watertight),
        shells=int(len(parts)),
        closed_shells=int(closed),
        open_edges=int((cnt == 1).sum()),
        nonmanifold_edges=int((cnt > 2).sum()),
        winding_consistent=bool(t.is_winding_consistent),
        volume_cm3=round(float(t.volume) / 1000, 1) if t.is_watertight else None,
    )
    return r


# --------------------------------------------------------------------------- README

def readme(zinfo, stats, members_note):
    L = []
    L.append(f"Gyrafold printable model: {zinfo['title']}")
    L.append("=" * 60)
    L.append("")
    L.append("MODIFIED VERSION. These STL files are modified versions of 3D models from the")
    L.append("SPL/NAC Multi-modality MRI-based Atlas of the Brain, release brain-2017-01.")
    L.append("They are not the original atlas files and must not be passed off as them.")
    L.append("")
    L.append("For research and education only. The atlas has not been reviewed or approved by the")
    L.append("FDA or any other agency. Clinical use is neither recommended nor advised. These")
    L.append("models are not a medical device and are not for surgical planning or diagnosis.")
    L.append("No endorsement by Brigham and Women's Hospital or the atlas contributors is implied.")
    L.append("")
    L.append("Units and orientation")
    L.append("---------------------")
    L.append("Millimetres. Coordinates are the atlas's own RAS space: +X is the person's right,")
    L.append("+Y is front, +Z is up. Every part in every Gyrafold zip uses the same origin, so")
    L.append("parts from different zips line up if you load them together. STL files carry no")
    L.append("unit tag; set your slicer to millimetres. This is one healthy volunteer's brain,")
    L.append("not an average and not a standard size.")
    L.append("")
    L.append("Parts in this zip")
    L.append("-----------------")
    for p in zinfo["parts"]:
        s = p["stats"]
        L.append(f"{p['file']}: {p['label']}")
        L.append(f"    {s['triangles']} triangles; {s['size_mm'][0]} x {s['size_mm'][1]} x {s['size_mm'][2]} mm (x, y, z);")
        L.append(f"    {p['members']} atlas structures ({s['members_watertight_alone']} closed when alone); closed shells {s['closed_shells']} of {s['shells']}; "
                 f"watertight as one file: {'yes' if s['watertight'] else 'no'}")
    L.append("")
    L.append("Is it ready to print? Read this first")
    L.append("------------------------------------")
    L.append("Each part is a pile of separate atlas surfaces, one per structure, written into one file.")
    L.append("Neighbouring surfaces touch and may overlap, and structures such as the white matter")
    L.append("sit inside the cortex parcels. The source meshes were made from a labelled scan and many")
    L.append("have a few non-manifold edges, so many parts are NOT watertight. The counts above are")
    L.append("measured by loading each STL back with the trimesh library. Whether your slicer accepts a")
    L.append("part was not tested. Expect to run a repair step (for example your slicer's repair, or")
    L.append("a mesh tool such as Meshmixer or Blender) and to check the result before printing.")
    L.append("")
    L.append("What was changed from the original atlas files")
    L.append("----------------------------------------------")
    L.append("1. The atlas surfaces (VTK) were first converted to glTF by the Gyrafold project")
    L.append("   (scripts/convert_atlas.py); vertex positions were not changed.")
    L.append("2. Vertices at the same position were merged and zero-area triangles removed.")
    L.append(f"3. Floating specks (connected pieces under {SPECK_FACES} triangles next to a larger piece of the")
    L.append("   same structure) were deleted.")
    L.append("4. Each structure was simplified by edge collapse (quadric error metric) to keep the file")
    L.append("   small. The shape is therefore slightly smoothed and fine detail is lost. The collapse")
    L.append("   keeps the topology of the surface, but it does not repair anything.")
    L.append("5. Closed shells that were inside-out were flipped.")
    L.append("6. The structures were grouped into parts using the group hierarchy in atlas-manifest.json:")
    L.append(members_note)
    L.append("   Structures not listed in the part names are not in the download.")
    L.append("7. Triangles were written to binary STL. Nothing else was changed.")
    L.append("")
    L.append("Citation")
    L.append("--------")
    L.append(CITATION)
    L.append("")
    L.append(ACK)
    L.append("")
    L.append("Original download: https://www.openanatomy.org/atlases/nac/brain-2017-01.zip")
    L.append("Made by Gyrafold (https://gyrafold.com) with scripts/export_print.py.")
    L.append("")
    L.append("Licence")
    L.append("-------")
    L.append("The full 3D Slicer licence that covers the atlas is in LICENSE.txt and applies to these")
    L.append("files. If you pass them on, keep LICENSE.txt, this README and the citation with them.")
    return "\n".join(L) + "\n"



# --------------------------------------------------------------------------- solid set

PITCH = 0.8          # mm, voxel size of the solid set
SMOOTH_SIGMA = 1.0   # voxels, Gaussian blur of the filled volume before marching cubes


def solidify(V, F, pitch=PITCH):
    """Voxelise the surfaces, fill the inside, keep the largest piece, smooth, re-mesh.
    Returns (verts_mm, faces) of one marching-cubes surface, or None."""
    from scipy import ndimage as ndi
    from skimage import measure
    pad = 4
    lo = V.min(0) - pad * pitch
    hi = V.max(0) + pad * pitch
    shape = np.ceil((hi - lo) / pitch).astype(int) + 1
    occ = np.zeros(shape, dtype=bool)
    # subdivide so that no edge is longer than 0.6 voxel, then mark the voxel of every vertex
    vv, ff = V.astype(np.float64), F
    vv, ff = trimesh.remesh.subdivide_to_size(vv, ff, max_edge=pitch * 0.6)
    idx = np.floor((vv - lo) / pitch).astype(int)
    occ[idx[:, 0], idx[:, 1], idx[:, 2]] = True
    # close one-voxel leaks between touching surfaces, then fill what is enclosed
    occ = ndi.binary_dilation(occ, structure=ndi.generate_binary_structure(3, 3))
    occ = ndi.binary_fill_holes(occ)
    occ = ndi.binary_erosion(occ, structure=ndi.generate_binary_structure(3, 3))
    lab, n = ndi.label(occ)
    if n == 0:
        return None
    sizes = ndi.sum(occ, lab, range(1, n + 1))
    occ = lab == (1 + int(np.argmax(sizes)))
    f = ndi.gaussian_filter(occ.astype(np.float32), SMOOTH_SIGMA)
    inside = f > 0.5
    lab, n = ndi.label(inside)
    if n > 1:
        sizes = ndi.sum(inside, lab, range(1, n + 1))
        keep = lab == (1 + int(np.argmax(sizes)))
        f = np.where(keep, f, 0).astype(np.float32)
    verts, faces, _, _ = measure.marching_cubes(f, level=0.5, spacing=(pitch, pitch, pitch),
                                                allow_degenerate=False)
    verts = verts + lo
    t = trimesh.Trimesh(verts, faces, process=False)
    if t.is_watertight and t.volume < 0:
        faces = faces[:, ::-1]
    return verts, faces


def build_solid(A, allres, sets, tmpdir, license_text):
    """Builds gyrafold-brain-solid.zip from the already simplified surface meshes."""
    import io
    whole = {slug: ids for slug, _, ids in sets[0]["parts"]}
    deep = {slug: ids for slug, _, ids in sets[2]["parts"]}
    plan = [
        ("left-cerebral-hemisphere", "Left cerebral hemisphere as one solid", whole["left-cerebral-hemisphere"], allres[sets[0]["slug"]]),
        ("right-cerebral-hemisphere", "Right cerebral hemisphere as one solid", whole["right-cerebral-hemisphere"], allres[sets[0]["slug"]]),
        ("cerebellum", "Cerebellum as one solid", whole["cerebellum"], allres[sets[0]["slug"]]),
        ("brainstem", "Brainstem (midbrain, pons, medulla) as one solid", whole["brainstem"], allres[sets[0]["slug"]]),
        ("thalamus", "Thalamus, both sides, as one solid", deep["thalamus"], allres[sets[2]["slug"]]),
        ("left-basal-nuclei", "Left basal nuclei as one solid", [i for i in deep["basal-nuclei"] if A.by_id[i]["hemisphere"] == "left"], allres[sets[2]["slug"]]),
        ("right-basal-nuclei", "Right basal nuclei as one solid", [i for i in deep["basal-nuclei"] if A.by_id[i]["hemisphere"] == "right"], allres[sets[2]["slug"]]),
    ]
    parts, skipped = [], []
    for slug, label, ids, res in plan:
        Vs, Fs, off, src_vol, closed_src = [], [], 0, 0.0, 0
        for i in ids:
            _, V, F, *_ = res[i]
            Vs.append(V.astype(np.float64))
            Fs.append(F + off)
            off += len(V)
            m = trimesh.Trimesh(V, F, process=False)
            if m.is_watertight and m.is_volume:
                src_vol += float(m.volume)
                closed_src += 1
        V = np.concatenate(Vs)
        F = np.concatenate(Fs)
        out = solidify(V, F)
        if out is None:
            skipped.append((slug, "empty"))
            continue
        fpath = os.path.join(tmpdir, f"solid__{slug}.stl")
        write_stl(fpath, f"Gyrafold MODIFIED SPL/NAC brain-2017-01 solid outer shape, {slug}, mm, RAS", out[0], out[1])
        st = measure(fpath)
        st["source_volume_cm3_closed_members_summed"] = round(src_vol / 1000, 1)
        st["source_members_closed"] = closed_src
        st["source_members"] = len(ids)
        st["grid_mm"] = PITCH
        ok = st["watertight"] and st["winding_consistent"] and st["shells"] == 1 and (st["volume_cm3"] or 0) > 0
        print(f"    solid {slug:28s} {st['triangles']:>7d} tris {st['size_mm']} watertight={st['watertight']} "
              f"winding={st['winding_consistent']} shells={st['shells']} vol={st['volume_cm3']} cm3 "
              f"(closed source members sum {st['source_volume_cm3_closed_members_summed']}) {'KEEP' if ok else 'DROP'}",
              flush=True)
        if not ok:
            skipped.append((slug, "not one closed shell"))
            continue
        parts.append(dict(file=f"{slug}.stl", slug=slug, label=label, members=len(ids),
                          member_names=[A.by_id[i]["name"] for i in ids], stats=st, _path=fpath))
    return parts, skipped


def solid_readme(parts, skipped):
    L = []
    L.append("Gyrafold printable model: Solid outer shapes (the one to print)")
    L.append("=" * 60)
    L.append("")
    L.append("MODIFIED VERSION. These STL files are modified versions of 3D models from the")
    L.append("SPL/NAC Multi-modality MRI-based Atlas of the Brain, release brain-2017-01.")
    L.append("They are not the original atlas files and must not be passed off as them.")
    L.append("")
    L.append("For research and education only. The atlas has not been reviewed or approved by the")
    L.append("FDA or any other agency. Clinical use is neither recommended nor advised. These")
    L.append("models are not a medical device and are not for surgical planning or diagnosis.")
    L.append("No endorsement by Brigham and Women's Hospital or the atlas contributors is implied.")
    L.append("")
    L.append("What this set is, and what it does to the shape")
    L.append("------------------------------------------------")
    L.append("Each part is ONE closed solid. It is an OUTER-SHAPE model, not a segmented one.")
    L.append("To get a solid, the atlas surfaces of each part were turned into a volume on a")
    L.append(f"{PITCH} mm grid, the inside was filled, the volume was blurred slightly and a new surface")
    L.append("was drawn around it. This means:")
    L.append("  - Everything inside is merged: cortex, white matter, nuclei and ventricles no longer")
    L.append("    exist as separate parts. A hemisphere is a plain solid with a folded outer surface.")
    L.append(f"  - Gaps between neighbouring gyri that are narrower than about {PITCH * 2:.1f} mm are filled in, and")
    L.append("    fine folds are rounded off. Deep, wide sulci are still visible.")
    L.append("  - Sizes can change by a fraction of a millimetre to a millimetre or so at the surface.")
    L.append("  - The thalamus (both sides, joined) and each side's basal nuclei are one lump of their member nuclei, with nuclear")
    L.append("    borders gone. They overlap the space inside the hemisphere solids.")
    L.append("Use the other three Gyrafold zips if you need the individual structures.")
    L.append("")
    L.append("Units and orientation")
    L.append("---------------------")
    L.append("Millimetres. Atlas RAS space: +X is the person's right, +Y is front, +Z is up. All parts")
    L.append("share the origin of the other Gyrafold zips. STL files carry no unit tag; set your slicer")
    L.append("to millimetres. This is one healthy volunteer's brain, not an average and not a standard size.")
    L.append("")
    L.append("Parts in this zip (measured by reloading each STL with trimesh)")
    L.append("---------------------------------------------------------------")
    for p in parts:
        s = p["stats"]
        L.append(f"{p['file']}: {p['label']}")
        L.append(f"    {s['triangles']} triangles; {s['size_mm'][0]} x {s['size_mm'][1]} x {s['size_mm'][2]} mm (x, y, z);")
        L.append(f"    watertight: yes; consistent winding: yes; shells: {s['shells']}; volume {s['volume_cm3']} cm3")
        L.append(f"    (the closed source surfaces of this part summed give {s['source_volume_cm3_closed_members_summed']} cm3"
                 f" from {s['source_members_closed']} of {s['source_members']} members; not comparable exactly, see below)")
    if skipped:
        L.append("")
        L.append("Not included because they did not come out as one closed shell: " + ", ".join(x[0] for x in skipped))
    L.append("")
    L.append("Watertight here means every edge is shared by exactly two triangles, one shell, as")
    L.append("measured by trimesh. Whether your slicer accepts the files was not tested. The volume of")
    L.append("the source members is a rough guide only: members overlap or leave gaps, and open source")
    L.append("surfaces are left out of that sum.")
    L.append("")
    L.append("What was changed from the original atlas files")
    L.append("----------------------------------------------")
    L.append("1. The atlas surfaces (VTK) were converted to glTF by Gyrafold (scripts/convert_atlas.py);")
    L.append("   vertex positions were not changed.")
    L.append(f"2. Specks under {SPECK_FACES} triangles were removed and each structure was simplified by edge collapse.")
    L.append("3. The members of each part (chosen from the group hierarchy in atlas-manifest.json) were")
    L.append(f"   voxelised on a {PITCH} mm grid, filled, reduced to the largest connected piece, blurred with a")
    L.append(f"   Gaussian of {SMOOTH_SIGMA} voxel and re-meshed with marching cubes (scripts/export_print.py).")
    L.append("4. Triangles were written to binary STL.")
    L.append("")
    L.append("Citation")
    L.append("--------")
    L.append(CITATION)
    L.append("")
    L.append(ACK)
    L.append("")
    L.append("Original download: https://www.openanatomy.org/atlases/nac/brain-2017-01.zip")
    L.append("Made by Gyrafold (https://gyrafold.com) with scripts/export_print.py.")
    L.append("")
    L.append("Licence")
    L.append("-------")
    L.append("The full 3D Slicer licence that covers the atlas is in LICENSE.txt and applies to these")
    L.append("files. If you pass them on, keep LICENSE.txt, this README and the citation with them.")
    return "\n".join(L) + "\n"


# --------------------------------------------------------------------------- main

def main():
    t_start = time.time()
    A = Atlas()
    sets = build_sets(A)
    os.makedirs(OUT_DIR, exist_ok=True)
    tmp = os.path.join(OUT_DIR, "_tmp")
    os.makedirs(tmp, exist_ok=True)

    # sanity: no model in two parts of a set
    for s in sets:
        seen = {}
        for slug, label, ids in s["parts"]:
            for i in ids:
                if i in seen:
                    raise SystemExit(f"{i} is in both {seen[i]} and {slug} of {s['slug']}")
                seen[i] = slug
        s["n_models"] = len(seen)

    # coverage report for the whole-brain set
    brain = set(A.models_of(A.leaves("Brain"), drop=is_ventricle))
    whole_ids = {i for _, _, ids in sets[0]["parts"] for i in ids}
    print("Brain models not in whole set (ventricles excluded):", sorted(brain - whole_ids))
    print("In whole set but not under Brain:", sorted(whole_ids - brain))

    license_text = open(LICENSE_FILE, encoding="utf-8").read()

    pool = mp.Pool(min(14, os.cpu_count() or 4))
    report = {"generated": "2026-12-04", "sets": []}
    allres = {}
    try:
        for s in sets:
            ids_all = [i for _, _, ids in s["parts"] for i in ids]
            orig = {i: A.by_id[i]["triangles"] for i in ids_all}
            total = sum(orig.values())
            ratio = min(1.0, s["budget"] / total)
            jobs = []
            for i in ids_all:
                tgt = orig[i] if ratio >= 1 else max(min(orig[i], MIN_FACES), int(round(orig[i] * ratio)))
                jobs.append((i, os.path.join(PUBLIC, A.by_id[i]["glb"][2:]), tgt))
            print(f"[{s['slug']}] {len(ids_all)} models, {total} source triangles, budget {s['budget']}, ratio {ratio:.3f}",
                  flush=True)
            t0 = time.time()
            res = {r[0]: r for r in pool.imap_unordered(process_model, jobs, chunksize=1)}
            allres[s["slug"]] = res
            print(f"    simplified in {time.time() - t0:.0f} s", flush=True)

            allv = []
            zinfo = dict(slug=s["slug"], title=s["title"], blurb=s["blurb"], parts=[])
            note_lines = []
            for slug, label, ids in s["parts"]:
                Vs, Fs, off = [], [], 0
                clean_tris, removed, closed_members = 0, 0, 0
                for i in ids:
                    _, V, F, n_clean, rem, _ = res[i]
                    Vs.append(V)
                    Fs.append(F + off)
                    off += len(V)
                    clean_tris += n_clean
                    if trimesh.Trimesh(V, F, process=False).is_watertight:
                        closed_members += 1
                    removed += rem
                V = np.concatenate(Vs)
                F = np.concatenate(Fs)
                fname = f"{slug}.stl"
                fpath = os.path.join(tmp, f"{s['slug']}__{fname}")
                write_stl(fpath, f"Gyrafold MODIFIED SPL/NAC brain-2017-01 atlas, {slug}, mm, RAS", V, F)
                st = measure(fpath)
                st["source_triangles"] = int(sum(orig[i] for i in ids))
                st["specks_removed_triangles"] = int(removed)
                st["members_watertight_alone"] = int(closed_members)
                allv.append(V)
                names = [A.by_id[i]["name"] for i in ids]
                zinfo["parts"].append(dict(file=fname, slug=slug, label=label, members=len(ids),
                                           member_names=names, stats=st, _path=fpath))
                note_lines.append(f"   - {fname}: " + ", ".join(names))
                print(f"    {fname:42s} {st['triangles']:>7d} tris  {st['size_mm']}  watertight={st['watertight']}"
                      f"  members_closed {st['members_watertight_alone']}/{len(ids)}  shells {st['closed_shells']}/{st['shells']}  open_edges={st['open_edges']} nonmanifold={st['nonmanifold_edges']}",
                      flush=True)
            # note: the member list is long; wrap it
            import textwrap
            wrapped = []
            for ln in note_lines:
                wrapped += textwrap.wrap(ln, 92, subsequent_indent="       ", initial_indent="")
            members_note = "\n".join(wrapped)
            rd = readme(zinfo, None, members_note)
            zpath = os.path.join(OUT_DIR, s["slug"] + ".zip")
            if os.path.exists(zpath):
                os.remove(zpath)
            with zipfile.ZipFile(zpath, "w", zipfile.ZIP_DEFLATED, compresslevel=9) as z:
                def add(name, data):
                    zi = zipfile.ZipInfo(f"{s['slug']}/{name}", ZIP_DATE)
                    zi.compress_type = zipfile.ZIP_DEFLATED
                    zi.external_attr = 0o644 << 16
                    z.writestr(zi, data, compresslevel=9)
                add("README.txt", rd)
                add("LICENSE.txt", PREFACE + "\n\n" + license_text)
                for p in zinfo["parts"]:
                    add(p["file"], open(p["_path"], "rb").read())
            size = os.path.getsize(zpath)
            print(f"    wrote {os.path.relpath(zpath, ROOT)}: {size / 1e6:.2f} MB", flush=True)
            rec = dict(slug=s["slug"], title=s["title"], blurb=s["blurb"], zip=f"./print/{s['slug']}.zip",
                       zip_bytes=size, source_triangles=total,
                       size_mm=[round(float(x), 1) for x in (np.concatenate(allv).max(0) - np.concatenate(allv).min(0))],
                       parts=[{k: v for k, v in p.items() if k != "_path"} for p in zinfo["parts"]])
            rec["kind"] = "surface"
            report["sets"].append(rec)
    finally:
        pool.close()
        pool.join()

    print("[solid] voxel remesh", flush=True)
    sparts, skipped = build_solid(A, allres, sets, tmp, license_text)
    if sparts:
        import io
        zpath = os.path.join(OUT_DIR, "gyrafold-brain-solid.zip")
        if os.path.exists(zpath):
            os.remove(zpath)
        with zipfile.ZipFile(zpath, "w", zipfile.ZIP_DEFLATED, compresslevel=9) as z:
            def addz(name, data):
                zi = zipfile.ZipInfo("gyrafold-brain-solid/" + name, ZIP_DATE)
                zi.compress_type = zipfile.ZIP_DEFLATED
                zi.external_attr = 0o644 << 16
                z.writestr(zi, data, compresslevel=9)
            addz("README.txt", solid_readme(sparts, skipped))
            addz("LICENSE.txt", PREFACE + "\n\n" + license_text)
            for p in sparts:
                addz(p["file"], open(p["_path"], "rb").read())
        # re-measure from inside the zip
        with zipfile.ZipFile(zpath) as z:
            allv = []
            for p in sparts:
                data = z.read("gyrafold-brain-solid/" + p["file"])
                t = trimesh.load(io.BytesIO(data), file_type="stl")
                assert t.is_watertight and t.is_winding_consistent and len(t.split(only_watertight=False)) == 1, p["slug"]
                assert len(t.faces) == p["stats"]["triangles"]
                allv.append(np.asarray(t.vertices))
            print("    re-measured from the zip: all parts watertight, one shell", flush=True)
        size = os.path.getsize(zpath)
        print(f"    wrote {os.path.relpath(zpath, ROOT)}: {size / 1e6:.2f} MB", flush=True)
        srec = dict(slug="gyrafold-brain-solid", kind="solid", title="Solid outer shapes",
                    blurb="Each part is one closed solid made by voxel remeshing. An outer-shape model: inside detail and narrow gaps between gyri are filled in.",
                    zip="./print/gyrafold-brain-solid.zip", zip_bytes=size, grid_mm=PITCH,
                    size_mm=[round(float(x), 1) for x in (np.concatenate(allv).max(0) - np.concatenate(allv).min(0))],
                    skipped=[x[0] for x in skipped],
                    parts=[{k: v for k, v in p.items() if k != "_path"} for p in sparts])
        report["sets"].insert(0, srec)
    report["units"] = "millimetres"
    report["coordinate_space"] = "atlas RAS, +X right, +Y front, +Z up"
    with open(os.path.join(OUT_DIR, "print-manifest.json"), "w") as fh:
        json.dump(report, fh, indent=1)
        fh.write("\n")
    for f in os.listdir(tmp):
        os.remove(os.path.join(tmp, f))
    os.rmdir(tmp)
    total = sum(os.path.getsize(os.path.join(OUT_DIR, f)) for f in os.listdir(OUT_DIR))
    print(f"print/ folder total: {total / 1e6:.2f} MB; {time.time() - t_start:.0f} s")


if __name__ == "__main__":
    main()
