# coffee station: wooden side table (rounded top, apron with a drawer, tapered legs on glides, stretchers, lower shelf) + a drip coffee maker body
# app frame (coffeeG local): top .78 x .04 x .48 at y .78; legs at (+-.35, +-.2); shelf at y .25
# machine: base plate y .818, tower (z -.12..-.02, y .8..1.2), hood (y 1.2..1.28, z -.12..+.12), front = +z
import bpy, math, sys, os
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from lib import *
from mathutils import Vector
out, prev = args(); reset()
wood = mat('coffeeWood', '#b08355', .5); woodD = mat('coffeeWoodD', '#8a6238', .6); blk = mat('machine', '#111827', .3); trim = mat('machineTrim', '#374151', .35, .5)
box((.78, .04, .48), (0, .78, 0), wood, bevel=.012, bseg=3)
box((.72, .05, .42), (0, .735, 0), woodD, bevel=.006)                          # apron under the top
for sx in (-1, 1):
    for sz in (-1, 1):
        top = Vector((sx * .34, -sz * .19, .74)); bot = Vector((sx * .355, -sz * .205, .0)); d = top - bot
        bpy.ops.mesh.primitive_cone_add(vertices=12, radius1=.016, radius2=.024, depth=d.length, location=(top + bot) / 2)
        o = active(); o.rotation_euler = d.to_track_quat('Z', 'Y').to_euler(); finish(o, woodD)
box((.7, .022, .4), (0, .25, 0), wood, bevel=.006)
box((.7, .016, .012), (0, .268, -.2), woodD, bevel=.004)                       # back lip on the shelf
box((.3, .036, .01), (0, .735, .213), wood, bevel=.004)                         # drawer front in the apron
bpy.ops.mesh.primitive_uv_sphere_add(radius=.012, location=(0, -.222, .735)); finish(active(), trim)   # drawer knob
for sx in (-1, 1): box((.02, .024, .37), (sx * .348, .1, 0), woodD, bevel=.005)  # side stretchers
box((.68, .024, .02), (0, .1, -.2), woodD, bevel=.005)                          # back stretcher
for sx in (-1, 1):
    for sz in (-1, 1): cyl(.018, .01, (sx * .355, .005, sz * .205), trim, verts=12)   # metal glides
# machine
box((.27, .035, .25), (0, .818, 0), blk, bevel=.012)
box((.26, .4, .1), (0, 1.0, -.07), blk, bevel=.02, bseg=4)
box((.27, .085, .25), (0, 1.24, 0), blk, bevel=.025, bseg=4)
box((.2, .012, .18), (0, 1.196, .01), trim, bevel=.004)                        # filter basket underside
cyl(.012, .025, (0, 1.18, .04), trim, verts=12)                                 # drip spout
box((.27, .006, .25), (0, .838, 0), trim)                                       # warming-plate ring line
join_all('coffeeStation')
if prev: preview(prev, target=(0, 0, .75), dist=2.4, elev=15, az=35)
if out: export(out)
