# desks. run: blender -b -P desk.py -- <out.glb> <preview.png|-> worker|intern
# worker (desk group local, app coords): top 2.1 x 1.0, surface y .775, centred z -.3; steel side frames at x +-1;
#   hanging drawer pedestal x -.97..-.47, y .21..71, front z .15 (the sliding top drawer stays in three.js); modesty panel at the back
# intern (intG local): top 1.25 x .62, surface y .745; hairpin legs at x +-.58, z +-.26
import bpy, math, sys, os
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from lib import *
from mathutils import Vector
a = sys.argv[sys.argv.index('--') + 1:]; out, prev, which = a[0], (a[1] if a[1] != '-' else None), a[2]
reset()
def rod(p0, p1, r, m, verts=10):
    p0, p1 = Vector((p0[0], -p0[2], p0[1])), Vector((p1[0], -p1[2], p1[1])); d = p1 - p0
    bpy.ops.mesh.primitive_cylinder_add(vertices=verts, radius=r, depth=d.length, location=(p0 + p1) / 2); o = active(); o.rotation_euler = d.to_track_quat('Z', 'Y').to_euler(); return finish(o, m)
if which == 'worker':
    wood = mat('deskWood', '#9a7350', .55); edge = mat('deskEdge', '#7a5838', .6); steel = mat('deskSteel', '#4b5563', .35, .65)
    ped = mat('pedestal', '#7f8b99', .45, .2); pedF = mat('pedFront', '#8b97a5', .45); handle = mat('handle', '#4b5563', .3, .7); panel = mat('modesty', '#5b6573', .6)
    box((2.1, .05, 1.0), (0, .75, -.3), wood, bevel=.012, bseg=3)
    box((2.08, .022, .98), (0, .714, -.3), edge, bevel=.004)
    for sx in (-1, 1):  # side frames: two posts, a top rail and a floor foot (rectangular tube look)
        x = sx * 1.0
        for z in (-.75, .15): box((.05, .7, .05), (x, .36, z), steel, bevel=.008)
        box((.05, .04, .98), (x, .71, -.3), steel, bevel=.008); box((.06, .03, 1.04), (x, .015, -.3), steel, bevel=.008)
    box((1.95, .04, .04), (0, .68, -.76), steel, bevel=.006)
    box((1.9, .32, .02), (0, .5, -.73), panel, bevel=.004)       # modesty panel
    box((.5, .5, .9), (-.72, .46, -.3), ped, bevel=.015, bseg=3)
    box((.46, .26, .02), (-.72, .345, .155), pedF, bevel=.006)   # lower (file) drawer front
    box((.16, .018, .02), (-.72, .43, .175), handle, bevel=.004)
    box((.46, .012, .012), (-.72, .52, .155), handle)             # reveal line between the drawers
else:
    wood = mat('iDeskWood', '#d6c3a5', .55); edge = mat('iDeskEdge', '#b89b74', .6); steel = mat('hairpin', '#1f2937', .35, .6)
    box((1.25, .045, .62), (0, .7225, 0), wood, bevel=.012, bseg=3)
    box((1.21, .02, .58), (0, .69, 0), edge, bevel=.004)
    for sx in (-1, 1):
        for sz in (-1, 1):  # hairpin: two rods from one foot up to two points under the top
            x, z = sx * .56, sz * .25; foot = (x + sx * .02, .0, z + sz * .02)
            rod(foot, (x - sx * .06, .68, z), .007, steel); rod(foot, (x + sx * .03, .68, z - sz * .07), .007, steel)
            cyl(.012, .012, (foot[0], .006, foot[2]), steel, verts=10)
join_all('desk_' + which)
if prev: preview(prev, target=(0, .3, .45), dist=3.2 if which == 'worker' else 2.2, elev=22, az=30)
export(out)
