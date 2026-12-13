"""Chrome matcap for the home page scroll story (viewer/public/story.js): a polished metal ball, lit by one of
Blender's bundled CC0 studio-light images (Poly Haven), seen straight on. The shader looks a colour up in it by the
surface's facing direction, which is what makes the points read as liquid metal.

Run: /Applications/Blender.app/Contents/MacOS/Blender -b --disable-autoexec --factory-startup \
       --python scripts/make_story_matcap.py -- <out.png>
"""
import bpy, sys, os
out = sys.argv[sys.argv.index("--") + 1]
bpy.ops.wm.read_factory_settings(use_empty=True)
sc = bpy.context.scene
sc.render.engine = "CYCLES"; sc.cycles.samples = 256; sc.cycles.device = "CPU"
sc.render.resolution_x = sc.render.resolution_y = 512; sc.render.film_transparent = True
sc.view_settings.view_transform = "Standard"
bpy.ops.mesh.primitive_uv_sphere_add(segments=128, ring_count=64, radius=1)
bpy.ops.object.shade_smooth()
m = bpy.data.materials.new("chrome"); m.use_nodes = True
p = m.node_tree.nodes["Principled BSDF"]
p.inputs["Base Color"].default_value = (0.92, 0.93, 0.95, 1); p.inputs["Metallic"].default_value = 1.0; p.inputs["Roughness"].default_value = 0.12
bpy.context.object.data.materials.append(m)
w = bpy.data.worlds.new("w"); sc.world = w; w.use_nodes = True
env = w.node_tree.nodes.new("ShaderNodeTexEnvironment")
env.image = bpy.data.images.load(os.path.join(bpy.utils.system_resource("DATAFILES"), "studiolights", "world", "city.exr"))
w.node_tree.links.new(env.outputs["Color"], w.node_tree.nodes["Background"].inputs["Color"])
cam = bpy.data.cameras.new("c"); cam.type = "ORTHO"; cam.ortho_scale = 2.0
co = bpy.data.objects.new("c", cam); sc.collection.objects.link(co); sc.camera = co
co.location = (0, -10, 0); co.rotation_euler = (1.5707963, 0, 0)
sc.render.filepath = out; sc.render.image_settings.file_format = "PNG"
bpy.ops.render.render(write_still=True)
