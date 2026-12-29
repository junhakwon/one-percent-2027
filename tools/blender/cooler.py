# water cooler: rounded white cabinet, recessed dispensing alcove, blue/red lever taps, grille drip tray, bottle collar
# app frame (coolerG local): body .4 x .95 x .4 centred at y .475, front = +z; taps at (+-.07, .86, .22); collar at y 1.0
import bpy, math, sys, os
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from lib import *
out, prev = args(); reset()
white = mat('coolWhite', '#f1f5f9', .35); grey = mat('coolGrey', '#cbd5e1', .4); dark = mat('coolDark', '#475569', .5); tray = mat('coolTray', '#94a3b8', .3, .6)
blue = mat('tapBlue', '#3b82f6', .35); red = mat('tapRed', '#ef4444', .35)
box((.4, .9, .4), (0, .5, 0), white, bevel=.04, bseg=5)
box((.38, .05, .38), (0, .025, 0), dark, bevel=.015)                        # kick plate
box((.3, .3, .03), (0, .74, .195), grey, bevel=.02, bseg=4)                  # alcove back panel (inset look)
for sx in (-1, 1): box((.03, .3, .06), (sx * .165, .74, .2), white, bevel=.012)  # alcove cheeks
box((.34, .025, .045), (0, .9, .215), white, bevel=.01)                      # brow over the taps
box((.28, .02, .12), (0, .605, .235), tray, bevel=.006)                      # drip tray
for i in range(7): box((.006, .006, .1), (-.105 + i * .035, .619, .235), dark)  # its grille
for sx, m in ((-1, blue), (1, red)):                                         # taps: body + lever paddle
    cyl(.022, .05, (sx * .07, .86, .23), grey, verts=16)
    box((.04, .05, .018), (sx * .07, .88, .262), m, bevel=.008)
    cyl(.007, .03, (sx * .07, .832, .24), dark, verts=10)
for i in range(5): box((.22, .008, .01), (0, .16 + i * .035, .202), grey)  # lower vent slots
cyl(.085, .05, (0, .975, 0), grey, verts=40, r2=.13, bevel=.006)            # bottle collar (cone)
cyl(.075, .04, (0, 1.02, 0), white, verts=40, bevel=.006)
join_all('waterCooler')
if prev: preview(prev, target=(0, 0, .6), dist=2.4, elev=12, az=35)
if out: export(out)
