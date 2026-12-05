"""Blender script: build the small solid brain the home page turns on the anatomy path.

Run (Blender 4.2, headless):
  Blender -b --factory-startup --python scripts/export_hero_brain.py -- <dir with the solid STL files> viewer/public/assets/brain-hero.bin

Input: the four outer solids from print/gyrafold-brain-solid.zip (both hemispheres, cerebellum, brainstem).
They are joined, reduced to about TARGET_FACES triangles, and each vertex gets a shade value: how far it
sits below a heavily smoothed copy of the surface (deep in a fold = dark), so the folds read without textures.

Output file (little endian): "GFHB", uint32 vertex count, uint32 index count,
  int16 x,y,z per vertex (scaled so the longest half-extent is 32767; x left-right, y back-front, z up),
  uint8 shade per vertex (padded to a multiple of 4 bytes), uint16 triangle indices.
"""
import bpy, bmesh, sys, os, struct
import numpy as np

src, out = sys.argv[sys.argv.index("--") + 1:][:2]
PARTS = ["left-cerebral-hemisphere.stl", "right-cerebral-hemisphere.stl", "cerebellum.stl", "brainstem.stl"]
TARGET_FACES = 26000

bpy.ops.object.select_all(action="SELECT"); bpy.ops.object.delete()
for p in PARTS:
    bpy.ops.wm.stl_import(filepath=os.path.join(src, p))
objs = [o for o in bpy.data.objects if o.type == "MESH"]
for o in objs: o.select_set(True)
bpy.context.view_layer.objects.active = objs[0]
bpy.ops.object.join()
ob = bpy.context.view_layer.objects.active
n0 = len(ob.data.polygons)
m = ob.modifiers.new("dec", "DECIMATE"); m.ratio = TARGET_FACES / n0
bpy.ops.object.modifier_apply(modifier="dec")
bpy.ops.object.mode_set(mode="EDIT"); bpy.ops.mesh.select_all(action="SELECT")
bpy.ops.mesh.quads_convert_to_tris(); bpy.ops.mesh.normals_make_consistent(inside=False)
bpy.ops.object.mode_set(mode="OBJECT")
me = ob.data
nv = len(me.vertices)
P = np.empty(nv * 3, dtype=np.float32); me.vertices.foreach_get("co", P); P = P.reshape(-1, 3)
Nn = np.empty(nv * 3, dtype=np.float32); me.vertices.foreach_get("normal", Nn); Nn = Nn.reshape(-1, 3)
I = np.empty(len(me.polygons) * 3, dtype=np.int32); me.polygons.foreach_get("vertices", I)
# smoothed copy for the fold shade
sm = ob.modifiers.new("sm", "SMOOTH"); sm.factor = 1.0; sm.iterations = 60
deps = bpy.context.evaluated_depsgraph_get(); ev = ob.evaluated_get(deps).to_mesh()
Q = np.empty(nv * 3, dtype=np.float32); ev.vertices.foreach_get("co", Q); Q = Q.reshape(-1, 3)
depth = ((P - Q) * Nn).sum(1)                 # below the smooth surface = negative
lo, hi = np.percentile(depth, [3, 97])
shade = np.clip((depth - lo) / (hi - lo), 0, 1)
c = (P.max(0) + P.min(0)) / 2; s = (P.max(0) - P.min(0)).max() / 2
q = np.clip(np.round((P - c) / s * 32767), -32767, 32767).astype("<i2")
sh = np.round(shade * 255).astype(np.uint8).tobytes(); sh += b"\0" * (-len(sh) % 4)
assert nv < 65536
with open(out, "wb") as f:
    f.write(b"GFHB" + struct.pack("<II", nv, len(I)) + q.tobytes() + sh + I.astype("<u2").tobytes())
print("HERO", n0, "->", len(I) // 3, "faces", nv, "verts", os.path.getsize(out), "bytes")
