#!/usr/bin/env python3
"""Pack the Z-Anatomy nervous system export for the Nervous system page.

Input:  z-anatomy-src/export/{index.json,meshes.bin}, written by scripts/export_zanatomy.py
        (run inside Blender; see that file). The raw download is not in this repository.
Output: viewer/public/models_nervous/nervous.<hash>.gfpk   meshes, same GFPK v1 format as
                                                           scripts/pack_models.py
        viewer/public/content/nervous-manifest.json        structures, groups, mesh ids, colours

What is changed from the source (also listed in NOTICE.md):
  - Axes: source is metres, +Z up, +X = subject's left. Output is metres, +Y up, +X = subject's left
    (x, y, z) -> (x, z, -y).
  - Nerves are curves in the source and were turned into tubes at twice the source radius.
  - The brain and the skeleton are context only: their parts are merged and simplified by
    vertex clustering, except the relay stations, cortex strips and cranial nerve nuclei listed below,
    which stay separate so pathways can show them. Eyes, ears and text labels are left out.
  - Blood vessels (the arteries that supply the brain, the dural venous sinuses, the internal jugular vein) come
    from the cardiovascular collection (objects listed in vessel_groups.py). Their curves were turned into tubes at
    1.5x (arteries) or 2x (veins and sinuses) the source radius. They form division "blood", group "vessels".
  - Left and right objects of one structure share one entry; names are the source's, except a
    source misspelling ("Automatic division") and the group names added here.

Run: /opt/anaconda3/bin/python3 scripts/pack_nervous.py   (then bump VERSION in viewer/public/sw.js)
"""
import gzip, hashlib, json, re, struct
from pathlib import Path
import numpy as np
from pack_models import encode
import vessel_groups as VG

ROOT = Path(__file__).resolve().parent.parent
SRC = ROOT / "z-anatomy-src" / "export"
PUBLIC = ROOT / "viewer" / "public"
OUT = PUBLIC / "models_nervous"

TRACT = re.compile(r"tract$|fasciculus|Posterolateral")
GREY = re.compile(r"horn of spinal cord|Intermedio|intermediate substance|Nucleus proprius|reticular process")
BRAIN_PARTS = {"Cerebrum": ("Cerebrum", 0.004), "Cerebellum": ("Cerebellum", 0.003)}
STEM = ("Midbrain", "Pons", "Medulla oblongata")
# Parts kept as their own structures so a pathway can light them up one by one.
RELAYS = ("Precentral gyrus", "Postcentral gyrus", "Thalamus", "Hypothalamus", "Lateral geniculate body", "Medial geniculate body",
          "Optic chiasm", "Optic tract", "Superior colliculus", "Inferior colliculus", "Red nucleus")
NUCLEI = ("Nucleus of oculomotor nerve", "Accessory nucleus of oculomotor nerve", "Nucleus of trochlear nerve", "Nucleus of abducens nerve",
          "Motor nucleus of facial nerve", "Superior salivatory nucleus", "Inferior salivatory nucleus", "Vestibular nuclei",
          "Anterior cochlear nucleus", "Posterior cochlear nucleus", "Nucleus of solitary tract", "Nucleus ambiguus",
          "Posterior nucleus of vagus nerve", "Nucleus of hypoglossal nerve", "Nucleus of accessory nerve")
PALETTE = {  # one colour per top group, chosen to read on the site's dark background
    "brain": "#8a93a8", "relay": "#a9b4ff", "nuclei": "#ffb86b", "spinal-cord": "#f2c14e", "tracts": "#5fb3ff", "grey": "#c9a27e", "meninges": "#b48ead",
    "cranial": "#ff8a5c", "roots": "#ffd166", "cervical": "#7bd389", "brachial": "#4dd0c8", "thoracic": "#9bb7ff",
    "lumbar": "#e58fd0", "sacral": "#ff6b8b", "autonomic": "#c3e86b", "other": "#d9d9d9", "context": "#5b6170",
    "vessels": "#d94a4a", "artery": "#e5383b", "vein": "#2f6bff"}   # arteries red, veins and sinuses a deeper blue than the tracts


def slug(s):
    return re.sub(r"[^a-z0-9]+", "-", s.lower()).strip("-")


def cluster(pos, idx, cell):
    """Vertex clustering: snap vertices to a grid, merge them, drop collapsed and duplicate triangles."""
    q = np.floor(pos / cell).astype(np.int64)
    _, inv, cnt = np.unique(q, axis=0, return_inverse=True, return_counts=True)
    inv = inv.reshape(-1)
    newpos = np.zeros((len(cnt), 3)); np.add.at(newpos, inv, pos); newpos /= cnt[:, None]
    t = inv[idx].reshape(-1, 3)
    t = t[(t[:, 0] != t[:, 1]) & (t[:, 1] != t[:, 2]) & (t[:, 0] != t[:, 2])]
    _, keep = np.unique(np.sort(t, axis=1), axis=0, return_index=True)
    t = t[np.sort(keep)]
    used = np.unique(t); remap = -np.ones(len(newpos), dtype=np.int64); remap[used] = np.arange(len(used))
    return newpos[used].astype(np.float32), remap[t].reshape(-1)


def main():
    idx_json = json.loads((SRC / "index.json").read_text())
    blob = (SRC / "meshes.bin").read_bytes()

    def geom(o):
        p = np.frombuffer(blob, np.float32, o["v"] * 3, o["pos_off"]).reshape(-1, 3)
        i = np.frombuffer(blob, np.uint32, o["i"], o["idx_off"]).astype(np.int64)
        return np.stack([p[:, 0], p[:, 2], -p[:, 1]], axis=1).astype(np.float32), i

    def merge(objs, cell):
        ps, is_, base = [], [], 0
        for o in objs:
            p, i = geom(o); ps.append(p); is_.append(i + base); base += len(p)
        return cluster(np.concatenate(ps), np.concatenate(is_), cell)

    def best_path(o, key):
        best = None
        for p in o["paths"]:
            if key in p:
                q = p[p.index(key) + 1:]
                if best is None or len(q) > len(best): best = q
        return best

    allobjs = idx_json["objects"]
    objs = [o for o in allobjs if "vessel" not in o]    # the nervous system and the skeleton; vessels are added last
    meshes, structures, groups = [], {}, {}

    def group(gid, name, division, parent, color):
        if gid not in groups: groups[gid] = {"id": gid, "name": name, "division": division, "parent": parent, "color": PALETTE[color]}
        return gid

    def add(o_or_geom, name, division, gid, side=None, mesh_id=None):
        pos, idx = o_or_geom if isinstance(o_or_geom, tuple) else geom(o_or_geom)
        sid = slug(name)
        mid = mesh_id or (sid + ("." + side[0] if side else ""))
        k = 2
        while any(m["id"] == mid for m in meshes): mid = f"{sid}-{k}" + ("." + side[0] if side else ""); k += 1
        meshes.append({"id": mid, "pos": pos, "idx": idx})
        s = structures.setdefault(sid, {"id": sid, "name": name, "division": division, "group": gid, "meshes": []})
        s["meshes"].append({"id": mid, "side": side or "midline"})

    def side_of(n):
        m = re.search(r"\.(l|r)$", n)
        return (re.sub(r"\.(l|r)$", "", n), {"l": "left", "r": "right"}[m.group(1)]) if m else (n, None)

    # ---- CNS: brain as context-level structures
    g_brain = group("brain", "Brain", "cns", None, "brain")
    for key, (label, cell) in BRAIN_PARTS.items():
        part = [o for o in objs if o["kind"] == "mesh" and any(key in p for p in o["paths"]) and "Central nervous system" in sum(o["paths"], [])
                and re.sub(r"\.(l|r)$", "", o["name"]) not in RELAYS + NUCLEI]
        add(merge(part, cell), label, "cns", g_brain)
    for nm in STEM:
        part = [o for o in objs if re.sub(r"\.(l|r)$", "", o["name"]) == nm]
        add(merge(part, 0.0012), nm, "cns", g_brain)

    g_relay = group("brain-relays", "Relay stations and cortex areas", "cns", g_brain, "relay")
    g_nuc = group("brainstem-nuclei", "Cranial nerve nuclei", "cns", g_brain, "nuclei")
    for o in objs:
        n, side = side_of(o["name"])
        if o["kind"] != "mesh": continue
        if n in RELAYS: add(o, n, "cns", g_relay, side)
        elif n in NUCLEI: add(o, n, "cns", g_nuc, side)

    # ---- CNS: spinal cord, meninges
    g_cord = group("spinal-cord", "Spinal cord", "cns", None, "spinal-cord")
    g_tr = group("spinal-tracts", "White matter tracts", "cns", g_cord, "tracts")
    g_gr = group("spinal-grey", "Grey matter", "cns", g_cord, "grey")
    g_men = group("meninges", "Meninges", "cns", None, "meninges")
    g_roots = group("spinal-roots", "Spinal roots and ganglia", "pns", None, "roots")
    for o in objs:
        n, side = side_of(o["name"])
        if o["kind"] == "context" or best_path(o, "Peripheral nervous system") is not None or n in RELAYS + NUCLEI: continue
        if n in ("White matter of spinal cord", "Central canal"): add(o, n, "cns", g_cord)
        elif TRACT.search(n) and not n.startswith(("Nucleus", "Optic")): add(o, n, "cns", g_tr)
        elif GREY.search(n): add(o, n, "cns", g_gr)
        elif n in ("Spinal dura", "Falx cerebri", "Tentorium cerebelli"): add(o, n, "cns", g_men, side)
        elif n == "Spinal ganglion": add(o, "Spinal ganglia", "pns", g_roots, side)

    # ---- PNS: one flat list per plexus or nerve family. Membership follows the source's collection
    # tree, except the overrides below where the source files a nerve under the wrong parent.
    G = {"cranial": ("cranial-nerves", "Cranial nerves"), "cervical": ("cervical-nerves", "Cervical nerves"),
         "brachial": ("brachial-plexus", "Brachial plexus"), "thoracic": ("thoracic-nerves", "Thoracic nerves"),
         "lumbar": ("lumbar-plexus", "Lumbar plexus"), "sacral": ("sacral-plexus", "Sacral plexus"),
         "autonomic": ("sympathetic-trunk", "Sympathetic trunk")}
    LEVEL = [("Cranial nerves", "cranial"), ("Cervical nerves", "cervical"), ("Cervical plexus", "cervical"), ("Brachial plexus", "brachial"),
             ("Thoracic nerves", "thoracic"), ("Sacral plexus", "sacral"), ("Lumbar plexus", "lumbar"), ("Lumbar nerves", "lumbar"),
             ("Lumbosacral plexus", "sacral"), ("Sympathetic trunk", "autonomic")]
    ROOTS = {"Anterior root of spinal nerve": "Anterior roots of spinal nerves", "Posterior root of spinal nerve": "Posterior roots of spinal nerves", "Cauda equina": "Cauda equina"}
    for o in objs:
        path = best_path(o, "Peripheral nervous system")
        if path is None or o["kind"] == "context": continue
        n, side = side_of(o["name"])
        if n in ROOTS: add(o, ROOTS[n], "pns", g_roots, side); continue
        key = next((k for lvl, k in LEVEL if lvl in path), None)
        if re.search(r"\((IV|VI)\)$", n): key = "cranial"
        if re.search(r"[Ss]ural|Pudendal|quadratus femoris|posterior femoral cutaneous", n): key = "sacral"
        if n.startswith("Sympathetic"): key = "autonomic"
        if key is None: raise SystemExit("no group for " + n + " " + str(path))
        gid = group(G[key][0], G[key][1], "pns", None, key)
        if key == "cranial":      # branches of one cranial nerve sit in that nerve's own subgroup
            cn = next((lvl for lvl in path if re.search(r"\([IVX]+\)$", lvl)), None)
            if cn and cn != n: gid = group(slug(cn) + "-branches", "Branches of the " + cn[0].lower() + cn[1:], "pns", gid, key)
        add(o, n, "pns", gid, side)

    # A pair whose source names carry only one side suffix: the unsuffixed twin is the other side.
    for s_ in structures.values():
        sides = [m["side"] for m in s_["meshes"]]
        if len(sides) == 2 and "midline" in sides and sides.count("midline") == 1:
            other = {"left": "right", "right": "left"}[next(x for x in sides if x != "midline")]
            for m in s_["meshes"]:
                if m["side"] == "midline": m["side"] = other

    # ---- blood vessels (division "blood"): arteries red, veins and sinuses blue
    clash = set(structures) & {slug(n) for g in VG.GROUPS for n in g[3]}
    if clash: raise SystemExit("vessel ids clash with existing structures: " + ", ".join(sorted(clash)))
    g_ves = group("vessels", "Blood vessels", "blood", None, "vessels")
    for gid, gname, kind, _ in VG.GROUPS:
        groups[gid] = {"id": gid, "name": gname, "division": "blood", "parent": g_ves, "color": PALETTE[kind], "kind": kind}
    v0 = len(meshes)
    for o in allobjs:
        v = o.get("vessel")
        if not v: continue
        gid, kind = VG.BY_NAME[v["name"]]
        add(o, v["name"], "blood", gid, v["side"])
        structures[slug(v["name"])]["kind"] = kind
    vessel_ids = {m["id"] for m in meshes[v0:]}   # kept out of the body bounds, so the camera views do not change
    for gid, _, _, names in VG.GROUPS:
        for n in names:
            if slug(n) not in structures: print("MISSING vessel object:", n)

    # ---- context
    sk = next(o for o in objs if o["name"] == "Skeleton")
    pos, idx = cluster(*geom(sk), 0.006)
    meshes.append({"id": "skeleton", "pos": pos, "idx": idx})

    # ---- write
    OUT.mkdir(exist_ok=True)
    head, chunks, worst = [], [], 0.0
    for m in meshes:
        body, mn, sc, err = encode(m["pos"], m["idx"]); worst = max(worst, err)
        head.append({"id": m["id"], "v": int(len(m["pos"])), "i": int(len(m["idx"])), "mn": mn, "sc": sc}); chunks.append(body)
    h = json.dumps({"models": head}, separators=(",", ":")).encode(); h += b" " * (-len(h) % 4)
    data = gzip.compress(b"GFPK" + struct.pack("<II", 1, len(h)) + h + b"".join(chunks), compresslevel=9, mtime=0)
    fname = f"nervous.{hashlib.sha256(data).hexdigest()[:10]}.gfpk"
    (OUT / fname).write_bytes(data)
    stale = [p for p in OUT.glob("*.gfpk") if p.name != fname]  # removed only after the manifest is written
    allp = np.concatenate([m["pos"] for m in meshes if m["id"] not in vessel_ids])
    manifest = {
        "source": "Z-Anatomy (Startup.blend, 2023-05-02), https://github.com/Z-Anatomy/Models-of-human-anatomy",
        "license": "CC BY-SA 4.0", "units": "m", "up": "+Y", "left": "+X",
        "bounds": {"min": [round(float(x), 4) for x in allp.min(axis=0)], "max": [round(float(x), 4) for x in allp.max(axis=0)]},
        "pack": {"url": f"./models_nervous/{fname}", "bytes": len(data), "meshes": len(meshes)},
        "context": [{"id": "skeleton", "name": "Skeleton", "color": PALETTE["context"]}],
        "groups": list(groups.values()),
        "structures": sorted(structures.values(), key=lambda s: (s["division"] == "blood", s["division"], s["group"], s["name"])),
        "vesselKinds": {k: {"name": VG.KIND_NAME[k], "color": PALETTE[k]} for k in ("artery", "vein")},
    }
    (PUBLIC / "content" / "nervous-manifest.json").write_text(json.dumps(manifest, indent=1) + "\n")
    for old in stale: old.unlink()
    tris = sum(len(m["idx"]) for m in meshes) // 3
    for m in sorted(meshes, key=lambda m: -len(m["idx"]))[:8]: print("  ", m["id"], len(m["idx"]) // 3)
    print(f"{fname}: {len(meshes)} meshes, {tris} triangles, {len(data) / 1e6:.2f} MB; {len(structures)} structures, {len(groups)} groups; max error {worst * 1000:.3f} mm")
    return manifest, meshes


if __name__ == "__main__":
    main()
