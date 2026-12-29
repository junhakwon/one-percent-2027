# microwave for the coffee table's lower shelf. Two nodes: mwBody (microwave group space: x +-.25, y 0..29, z +-.18, door side +z)
# with a REAL cavity behind the door, and mwDoor (door group space: hinge at x 0, door spans x 0..37). The page keeps the glass, LCD,
# keypad, start button, turntable and lights; this replaces the plain boxes.
# usage: blender -b --factory-startup -P microwave.py -- <out.glb> [preview.png]
import bpy, sys, os
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from lib import *
out, prev = args(); reset()
body = mat('mwBody', '#e5e7eb', .35, .25); inner = mat('mwInner', '#d6d3d1', .6); dark = mat('mwDark', '#111827', .3); panel = mat('mwPanel', '#374151', .4)
steel = mat('mwSteel', '#9ca3af', .3, .6); rub = mat('mwFoot', '#111111', .9)

def group(name, objs):
    bpy.ops.object.select_all(action='DESELECT')
    for o in objs: o.select_set(True)
    bpy.context.view_layer.objects.active = objs[0]; bpy.ops.object.convert(target='MESH'); bpy.ops.object.join(); active().name = name; return active()

B = []
# shell panels around the cavity (cavity x -.235..+.125, y .02..27, z -.16..+.18)
B.append(box((.5, .02, .36), (0, .28, 0), body, bevel=.008))         # top
B.append(box((.5, .02, .36), (0, .01, 0), body, bevel=.006))         # bottom
B.append(box((.015, .29, .36), (-.2425, .145, 0), body, bevel=.006)) # left wall
B.append(box((.125, .29, .36), (.1875, .145, 0), body, bevel=.006))  # electronics bay (right)
B.append(box((.5, .29, .02), (0, .145, -.17), body, bevel=.006))     # back
B.append(box((.355, .006, .335), (-.055, .023, .005), inner))        # cavity floor liner
B.append(box((.355, .245, .004), (-.055, .145, -.158), inner))       # back liner
for sx in (-1, 1): B.append(box((.004, .245, .335), (-.055 + sx * .1775, .145, .005), inner))
B.append(box((.355, .004, .335), (-.055, .268, .005), inner))
B.append(box((.11, .27, .012), (.19, .145, .182), panel, bevel=.004))   # control panel face
for i in range(8): B.append(box((.004, .004, .2), (.15 + i * .011, .2905, -.02), dark))  # top vent slots over the electronics
for i in range(6): B.append(box((.006, .16, .004), (.17 + i * .012, .15, -.181), dark)) # rear vents
for sx in (-1, 1):
    for sz in (-1, 1): B.append(cyl(.014, .008, (sx * .21, -.004, sz * .14), rub, verts=12))
group('mwBody', B)

D = []  # door in hinge space: frame with a recessed window border and a vertical pull handle
D.append(box((.37, .27, .012), (.185, .145, 0), dark, bevel=.005))   # front face at z .006, the page's glass sits at .007
for (sx, sy, x, y) in ((.3, .012, .175, .247), (.3, .012, .175, .053), (.012, .2, .03, .15), (.012, .2, .32, .15)):
    D.append(box((sx, sy, .006), (x, y, .009), panel, bevel=.002))
D.append(box((.018, .2, .02), (.345, .15, .02), steel, bevel=.007))
for y in (.07, .23): D.append(box((.018, .02, .02), (.345, y, .01), steel, bevel=.004))
group('mwDoor', D)

export(out)
if prev:
    bpy.data.objects['mwDoor'].location = (-.245, -.182, 0); bpy.data.objects['mwDoor'].rotation_euler = (0, 0, 1.0)
    preview(prev, target=(0, 0, .15), dist=1.2, elev=18, az=25)
