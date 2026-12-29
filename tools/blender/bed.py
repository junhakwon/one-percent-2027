# dog bed: plump round bolster, a padded base and a soft quilted cushion with paw prints
import bpy, math, sys, os
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from lib import *

out, prev = args(); reset()
rimM = mat('bedRim', '#9a3412', .95); baseM = mat('bedBase', '#7c2d12', .95); cushM = mat('bedCushion', '#fde68a', 1.0); pawM = mat('bedPaw', '#d9a24a', 1.0); pipeM = mat('bedPiping', '#fef3c7', .9)

# padded base (sits on the floor)
bpy.ops.mesh.primitive_cylinder_add(vertices=48, radius=.62, depth=.07, location=(0, 0, .035)); finish(active(), baseM, bevel=.02, bseg=3)
# bolster: a fat torus, squashed a little so it looks stuffed rather than like a tyre; gentle lumps every so often
bpy.ops.mesh.primitive_torus_add(major_segments=72, minor_segments=20, major_radius=.555, minor_radius=.13, location=(0, 0, .125))
rim = active(); rim.scale = (1, 1, .82)
for v in rim.data.vertices:  # 12 soft lumps around the ring (stitched sections)
    a = math.atan2(v.co.y, v.co.x); r = math.hypot(v.co.x, v.co.y); k = 1 + .045 * math.cos(a * 12) ** 2
    d = r - .555; v.co.x = math.cos(a) * (.555 + d * k); v.co.y = math.sin(a) * (.555 + d * k); v.co.z *= k
finish(rim, rimM)
# light piping along the top of the bolster
bpy.ops.mesh.primitive_torus_add(major_segments=72, minor_segments=6, major_radius=.555, minor_radius=.012, location=(0, 0, .125 + .13 * .82 * 1.02)); finish(active(), pipeM)
# cushion: a puffy disc, domed in the middle, with a shallow quilting cross
bpy.ops.mesh.primitive_cylinder_add(vertices=48, radius=.47, depth=.06, location=(0, 0, .085))
cu = active()
bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='DESELECT'); bpy.ops.object.mode_set(mode='OBJECT')
finish(cu, cushM, bevel=.028, bseg=4)
md = cu.modifiers.new('sub', 'SUBSURF'); md.levels = 1; md.render_levels = 1
bpy.ops.object.modifier_apply(modifier='bevel'); bpy.ops.object.modifier_apply(modifier='sub')
for v in cu.data.vertices:
    if v.co.z > .0: r = math.hypot(v.co.x, v.co.y); v.co.z += .022 * max(0, 1 - (r / .47) ** 2)
# paw prints: a pad and four toes each, pressed into the cushion top
def top_z(x, y): r = math.hypot(x, y); return .085 + .03 + .022 * max(0, 1 - (r / .47) ** 2)
for (px, py, rot) in [(-.2, .16, .4), (.18, .02, -.3), (-.1, -.22, .9)]:
    for (dx, dy, s) in [(0, 0, .048)] + [(-.045 + i * .03, .052 + (0 if i in (1, 2) else -.012), .018) for i in range(4)]:
        c, sn = math.cos(rot), math.sin(rot); x = px + dx * c - dy * sn; y = py + dx * sn + dy * c
        bpy.ops.mesh.primitive_cylinder_add(vertices=20, radius=s, depth=.006, location=(x, y, top_z(x, y) - .0005))
        o = active(); o.scale = (1, .85 if s > .03 else 1.1, 1); o.rotation_euler = (0, 0, rot); finish(o, pawM, smooth=False)
# join into a single mesh per material group for a small, fast GLB
bpy.ops.object.select_all(action='SELECT'); bpy.context.view_layer.objects.active = rim; bpy.ops.object.convert(target='MESH'); bpy.ops.object.join()
active().name = 'dogBed'
if prev: preview(prev, target=(0, 0, .08), dist=1.9, elev=38, az=25)
if out: export(out)
