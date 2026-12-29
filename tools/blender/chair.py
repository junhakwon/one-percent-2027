# café chair: padded seat, curved slatted backrest, slightly splayed tube legs with foot caps
# app frame: seat top ~.495, back on the +z side (Blender -y), legs near ±.19
import bpy, math, sys, os
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from lib import *
from mathutils import Vector

out, prev = args(); reset()
shell = mat('chairShell', '#0f766e', .55); pad = mat('chairPad', '#14b8a6', .9); steel = mat('chairSteel', '#4b5563', .35, .7); cap = mat('chairCap', '#111827', .8)

# seat: a rounded slab with a softly domed cushion on top
bpy.ops.mesh.primitive_cube_add(size=1, location=(0, 0, .46)); s = active(); s.scale = (.46, .44, .04); bpy.ops.object.transform_apply(scale=True); finish(s, shell, bevel=.018, bseg=4)
bpy.ops.mesh.primitive_cube_add(size=1, location=(0, .01, .495)); c = active(); c.scale = (.42, .38, .035); bpy.ops.object.transform_apply(scale=True); finish(c, pad, bevel=.016, bseg=4, subd=1)
# backrest: a curved band bent around the sitter, on two uprights
def band(z, h, th, depth_y, r=.55, arc=.78):
    bpy.ops.mesh.primitive_cylinder_add(vertices=64, radius=r, depth=h, location=(0, 0, z), end_fill_type='NOTHING')
    o = active(); me = o.data
    # keep only the arc behind the seat, then give it thickness
    import bmesh; bm = bmesh.new(); bm.from_mesh(me)
    for v in [v for v in bm.verts if not (v.co.y < 0 and abs(math.atan2(v.co.x, -v.co.y)) < arc / 2 + .02)]: bm.verts.remove(v)
    bm.to_mesh(me); bm.free(); o.location.y = depth_y + r
    sol = o.modifiers.new('sol', 'SOLIDIFY'); sol.thickness = th; finish(o, shell, bevel=.006, bseg=2); return o
band(.72, .2, .028, -.24)   # top rail (back of the chair is Blender -y = app +z)
band(.585, .045, .02, -.235)  # lower slat
for sx in (-1, 1):
    bpy.ops.mesh.primitive_cylinder_add(vertices=12, radius=.014, depth=.36, location=(sx * .19, -.205, .66)); finish(active(), steel)
# legs: splayed a touch outward, with plastic foot caps
for sx in (-1, 1):
    for sy in (-1, 1):
        top = Vector((sx * .18, sy * .17, .44)); bot = Vector((sx * .215, sy * .205, .02)); d = top - bot
        bpy.ops.mesh.primitive_cylinder_add(vertices=12, radius=.016, depth=d.length, location=(top + bot) / 2); o = active(); o.rotation_euler = d.to_track_quat('Z', 'Y').to_euler(); finish(o, steel)
        bpy.ops.mesh.primitive_cylinder_add(vertices=12, radius=.02, depth=.022, location=(bot.x, bot.y, .011)); finish(active(), cap, bevel=.005, bseg=2)
# stretcher ring under the seat
bpy.ops.mesh.primitive_torus_add(major_segments=40, minor_segments=6, major_radius=.21, minor_radius=.008, location=(0, 0, .2)); finish(active(), steel)
bpy.ops.object.select_all(action='SELECT'); bpy.context.view_layer.objects.active = bpy.data.objects[0]; bpy.ops.object.convert(target='MESH'); bpy.ops.object.join(); active().name = 'cafeChair'
if prev: preview(prev, target=(0, 0, .45), dist=2.0, elev=20, az=150)
if out: export(out)
