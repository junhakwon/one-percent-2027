# task chair in two parts so the seat can swivel on its base:
#   <out>_top.glb  : contoured seat (top ~.51) + curved backrest on a spine (back on app +z), in <colour>
#   <out>_base.glb : gas lift with a cover sleeve + 5-star base with twin-wheel casters
# run: blender -b -P officechair.py -- <outprefix> <preview.png|-> <#hex>
import bpy, math, sys, os
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from lib import *
from mathutils import Vector
a = sys.argv[sys.argv.index('--') + 1:]; outp, prev, col = a[0], (a[1] if a[1] != '-' else None), a[2]
def build_top():
    reset(); import lib; lib._mats.clear()
    up = mat('chairUph', col, .85); trim = mat('chairTrim', '#1f2937', .5)
    # seat: rounded cushion with a "waterfall" front edge, on a thinner shell
    box((.5, .03, .47), (0, .43, 0), trim, bevel=.012)
    s = box((.52, .075, .5), (0, .475, 0), up, bevel=.035, bseg=5)
    for v in s.data.vertices:  # dish the top a little and roll the front edge down
        x, yb, z = v.co.x, -v.co.y, v.co.z  # app (x, z) from blender (x, -y)
        if z > .48: v.co.z -= .012 * max(0, 1 - (x / .26) ** 2) * max(0, 1 - (yb / .25) ** 2)
        if yb > .18 and z > .47: v.co.z -= (yb - .18) * .25
    # backrest: a curved, padded panel with lumbar bulge
    bpy.ops.mesh.primitive_cube_add(size=1, location=(0, -.25, .84)); b = active(); b.scale = (.5, .06, .58); bpy.ops.object.transform_apply(scale=True)
    md = b.modifiers.new('bev', 'BEVEL'); md.width = .045; md.segments = 5
    md = b.modifiers.new('sub', 'SUBSURF'); md.levels = 2; md.subdivision_type = 'SIMPLE'
    bpy.ops.object.modifier_apply(modifier='bev'); bpy.ops.object.modifier_apply(modifier='sub')
    for v in b.data.vertices:
        x, z = v.co.x, v.co.z; v.co.y += .09 * (x / .25) ** 2 * .5      # wrap around the sitter
        v.co.y -= .025 * math.exp(-((z - .72) / .08) ** 2)                # lumbar bulge toward the seat
    finish(b, up)
    # spine: from under the seat, up behind the backrest
    for p0, p1 in [((0, .02, .44), (0, -.24, .47)), ((0, -.24, .47), (0, -.29, .62))]:
        p0, p1 = Vector(p0), Vector(p1); d = p1 - p0
        bpy.ops.mesh.primitive_cylinder_add(vertices=12, radius=.022, depth=d.length, location=(p0 + p1) / 2); o = active(); o.rotation_euler = d.to_track_quat('Z', 'Y').to_euler(); finish(o, trim)
    bpy.ops.mesh.primitive_cylinder_add(vertices=16, radius=.05, depth=.04, location=(0, 0, .405)); finish(active(), trim)  # mechanism
    join_all('chairTop')
    if prev: preview(prev.replace('.png', '_top.png'), target=(0, 0, .6), dist=2.0, elev=20, az=150)
    export(outp + '_top.glb')
def build_base():
    reset(); import lib; lib._mats.clear()
    steel = mat('baseSteel', '#6b7280', .3, .8); blk = mat('baseBlack', '#111827', .5); cast = mat('caster', '#1f2937', .6)
    cyl(.028, .3, (0, .24, 0), steel, verts=16)
    cyl(.036, .16, (0, .14, 0), blk, verts=20, bevel=.004)       # cover sleeve
    cyl(.05, .04, (0, .07, 0), blk, verts=20, bevel=.006)        # hub
    for i in range(5):
        an = i / 5 * math.tau; dx, dz = math.sin(an), math.cos(an)
        p0 = Vector((dx * .04, -dz * .04, .075)); p1 = Vector((dx * .29, -dz * .29, .06)); d = p1 - p0
        bpy.ops.mesh.primitive_cube_add(size=1, location=(p0 + p1) / 2); o = active(); o.scale = (.045, d.length, .03); o.rotation_euler = (0, 0, math.atan2(-dx, -dz) + math.pi)
        bpy.ops.object.transform_apply(scale=True); finish(o, blk, bevel=.01, bseg=3)
        for s in (-1, 1):  # twin-wheel caster
            bpy.ops.mesh.primitive_cylinder_add(vertices=16, radius=.028, depth=.014, location=(dx * .29 + s * .012 * dz, -dz * .29 + s * .012 * dx, .028))
            o = active(); o.rotation_euler = (0, math.pi / 2, math.atan2(-dz, dx)); finish(o, cast, bevel=.004, bseg=2)
        cyl(.012, .03, (dx * .29, .055, dz * .29), steel, verts=8)
    join_all('chairBase')
    if prev: preview(prev.replace('.png', '_base.png'), target=(0, 0, .15), dist=1.4, elev=30, az=20)
    export(outp + '_base.glb')
build_top(); build_base()
