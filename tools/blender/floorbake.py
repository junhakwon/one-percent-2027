# Floor lightmap: the soft contact shadow (ambient occlusion) every static piece of furniture and the walls leave on the floor and rug.
# One top-down image over the whole floor disc, in the floor cap's own UVs (u = .5 + z / 2R, v = .5 + x / 2R in page coordinates),
# so the page uses it as the floor's aoMap directly and as the rug's with a repeat/offset.
# usage: blender -b --factory-startup -P floorbake.py -- <room_static.glb> <out.png> <R> [size=1024] [samples=256] [reach=1.1]
#   room_static.glb comes from tools/bake/export.mjs (ROOM.bakeSrc)
import bpy, sys, math
import numpy as np
a = sys.argv[sys.argv.index('--') + 1:]
src, out, R = a[0], a[1], float(a[2]); SIZE = int(a[3]) if len(a) > 3 else 1024; SAMPLES = int(a[4]) if len(a) > 4 else 256; REACH = float(a[5]) if len(a) > 5 else 1.1
bpy.ops.wm.read_factory_settings(use_empty=True)
sc = bpy.context.scene; sc.render.engine = 'CYCLES'; sc.cycles.samples = SAMPLES; sc.cycles.use_denoising = False
try:   # the GTX card if Cycles can use it, else the CPU
    pr = bpy.context.preferences.addons['cycles'].preferences; pr.compute_device_type = 'CUDA'; pr.get_devices()
    if any(d.type == 'CUDA' for d in pr.devices):
        for d in pr.devices: d.use = d.type == 'CUDA'
        sc.cycles.device = 'GPU'
except Exception as e: print('BAKE cpu only', e)
print('BAKE device', sc.cycles.device)
bpy.ops.import_scene.gltf(filepath=src)
w = bpy.data.worlds.new('w'); sc.world = w; w.light_settings.distance = REACH   # how far a surface reaches to darken the floor
# the receiver: a square just above the rug top (rug .02 high), so neither floor nor rug shades it; glTF y-up -> Blender z-up: page (x, z) = (bx, -by)
me = bpy.data.meshes.new('recv'); H = .021
me.from_pydata([(-R, -R, H), (R, -R, H), (R, R, H), (-R, R, H)], [], [(0, 1, 2, 3)]); me.update()
uv = me.uv_layers.new(name='uv')
for li, l in enumerate(me.loops):
    bx, by, _ = me.vertices[l.vertex_index].co; x, z = bx, -by
    uv.data[li].uv = (.5 + z / (2 * R), .5 + x / (2 * R))
ob = bpy.data.objects.new('recv', me); sc.collection.objects.link(ob)
m = bpy.data.materials.new('recv'); m.use_nodes = True; me.materials.append(m)
im = bpy.data.images.new('ao', SIZE, SIZE, alpha=False); im.colorspace_settings.name = 'Non-Color'
n = m.node_tree.nodes.new('ShaderNodeTexImage'); n.image = im; m.node_tree.nodes.active = n
bpy.ops.object.select_all(action='DESELECT'); ob.select_set(True); bpy.context.view_layer.objects.active = ob
bpy.ops.object.bake(type='AO', margin=0, use_clear=True)
px = np.empty(SIZE * SIZE * 4, 'f'); im.pixels.foreach_get(px); g = px.reshape(SIZE, SIZE, 4)[..., 0].copy()
# a light blur takes the sampling grain out (separable 5-tap)
k = np.array([1, 4, 6, 4, 1], 'f') / 16
for ax in (0, 1): g = sum(np.roll(g, i - 2, axis=ax) * k[i] for i in range(5))
o = np.ones((SIZE, SIZE, 4), 'f'); o[..., 0] = o[..., 1] = o[..., 2] = np.clip(g, 0, 1)
im.pixels.foreach_set(o.ravel()); im.update(); im.filepath_raw = out; im.file_format = 'PNG'
im.save(); print('BAKE done', out, SIZE, SAMPLES, 'min', float(g.min()), 'mean', float(g.mean()))
