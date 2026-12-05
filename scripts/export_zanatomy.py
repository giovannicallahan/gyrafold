"""Blender script: export the Z-Anatomy nervous system (and a skeleton for context) as raw meshes.

Run (Blender 4.2, headless, scripts in the file are NOT executed):
  Blender -b --disable-autoexec --factory-startup z-anatomy-src/Z-Anatomy/Startup.blend \
      --python scripts/export_zanatomy.py -- z-anatomy-src/export

Writes meshes.bin (float32 positions then uint32 triangle indices per object) and index.json.
Coordinates are the file's world space: metres, +Z up, +X = subject's left.
Nerves are curves in the source; they are turned into tubes here (radius NERVE_RADIUS_SCALE x source).
Blood vessels (the objects listed in scripts/vessel_groups.py, from the cardiovascular collection) are exported
the same way, with their own radius scale (VG.RADIUS_SCALE).
scripts/pack_nervous.py turns this export into the files the site loads.
"""
import bpy, bmesh, json, os, sys, re
import numpy as np
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import vessel_groups as VG

out = sys.argv[sys.argv.index("--") + 1]
NERVE_RADIUS_SCALE = 2.0
SYS_NERVOUS = "7: Nervous system & Sense organs"
SYS_SKELETON = "1: Skeletal system"
LABEL = re.compile(r"\.(j|t|g)$")

def coll_paths():
    """Every collection path that contains each object."""
    paths = {}
    def walk(c, path):
        for o in c.objects: paths.setdefault(o.name, []).append(path)
        for ch in c.children: walk(ch, path + [ch.name])
    walk(bpy.context.scene.collection, [])
    return paths

paths = coll_paths()
deps = bpy.context.evaluated_depsgraph_get()

scaled = set()   # vessel curve data already widened. Nerves .l/.r share data and have always been widened once per object; kept so they come out unchanged
def tri_mesh(o, scale=NERVE_RADIUS_SCALE, once=False):   # once: widen shared curve data a single time (vessels)
    if o.type == "CURVE":
        d = o.data
        d.bevel_resolution = 1
        d.resolution_u = min(d.resolution_u, 6)
        if d.bevel_depth > 0 and not (once and d.name in scaled): d.bevel_depth *= scale; scaled.add(d.name)
        d.use_fill_caps = True
    return o

index, blobs, offset = [], [], 0
def add(name, kind, pos, idx, extra):
    global offset
    pos = np.ascontiguousarray(pos, dtype=np.float32); idx = np.ascontiguousarray(idx, dtype=np.uint32)
    if len(idx) == 0: return
    rec = {"name": name, "kind": kind, "v": int(len(pos)), "i": int(idx.size), "pos_off": offset}
    offset += pos.nbytes; rec["idx_off"] = offset; offset += idx.nbytes
    rec.update(extra); index.append(rec); blobs.append(pos.tobytes()); blobs.append(idx.tobytes())

def evaluated(o):
    ev = o.evaluated_get(deps)
    me = ev.to_mesh()
    if me is None or len(me.polygons) == 0:
        ev.to_mesh_clear(); return None
    bm = bmesh.new(); bm.from_mesh(me); bmesh.ops.triangulate(bm, faces=bm.faces)
    bm.transform(o.matrix_world)
    pos = np.array([v.co[:] for v in bm.verts], dtype=np.float32)
    idx = np.array([[v.index for v in f.verts] for f in bm.faces], dtype=np.uint32).reshape(-1)
    bm.free(); ev.to_mesh_clear()
    return pos, idx

def color(o):
    for s in o.material_slots:
        m = s.material
        if m: return [round(c, 3) for c in m.diffuse_color[:3]]
    return None

objs = [o for o in bpy.data.objects if o.type in ("MESH", "CURVE") and not LABEL.search(o.name)]
nerv = [o for o in objs if any(p and p[0] == SYS_NERVOUS for p in paths.get(o.name, []))]
vess = {}   # object -> (canonical name, side, kind)
nerv_names = {x.name for x in nerv}
for o in objs:
    if o.name in nerv_names: continue
    if not any(p and p[0] == VG.CV_COLLECTION for p in paths.get(o.name, [])): continue
    v = VG.split(o.name)
    if v: vess[o] = (v[0], v[1], VG.BY_NAME[v[0]][1])
for o in nerv: tri_mesh(o)
for o, (_, _, kind) in vess.items(): tri_mesh(o, VG.RADIUS_SCALE[kind], once=True)
deps = bpy.context.evaluated_depsgraph_get(); deps.update()
for o in nerv:
    r = evaluated(o)
    if r is None: continue
    add(o.name, o.type.lower(), r[0], r[1], {"paths": paths.get(o.name, []), "color": color(o), "parent": o.parent.name if o.parent else ""})

for o, (base, side, kind) in vess.items():
    r = evaluated(o)
    if r is None: continue
    add(o.name, o.type.lower(), r[0], r[1], {"paths": paths.get(o.name, []), "color": color(o), "parent": o.parent.name if o.parent else "",
                                              "vessel": {"name": base, "side": side, "kind": kind}})

# Skeleton: every bone mesh merged into one context mesh.
allp, alli, base = [], [], 0
for o in objs:
    if o.type != "MESH" or not any(p and p[0] == SYS_SKELETON for p in paths.get(o.name, [])): continue
    r = evaluated(o)
    if r is None: continue
    allp.append(r[0]); alli.append(r[1] + base); base += len(r[0])
if allp: add("Skeleton", "context", np.concatenate(allp), np.concatenate(alli), {"paths": [[SYS_SKELETON]], "color": None, "parent": ""})

os.makedirs(out, exist_ok=True)
open(out + "/meshes.bin", "wb").write(b"".join(blobs))
json.dump({"source": "Z-Anatomy Startup.blend (2023-05-02)", "units": "m", "up": "+Z", "left": "+X", "objects": index}, open(out + "/index.json", "w"))
print("EXPORTED", len(index), "objects", offset, "bytes")
