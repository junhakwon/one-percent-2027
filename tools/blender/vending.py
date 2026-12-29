# vending machine cabinets (the page keeps every label, product, glass, keypad and ad; this replaces only the plain boxes of the shell).
# Faces stay on the old planes (front z .35, sides x +-.425) so the decals still sit flush. Local space = the machine group (front +z).
# usage: blender -b --factory-startup -P vending.py -- <out.glb> <preview.png|-> snack|soda
import bpy, sys, os
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import lib

a = sys.argv[sys.argv.index('--') + 1:]; out, prev, kind = a[0], a[1], a[2]
lib.reset(); lib._mats.clear()
box = lib.box
steel = lib.mat('steel', '#9ca3af', rough=.3, metal=.8); black = lib.mat('kick', '#0b0f19', rough=.6); rubber = lib.mat('rubber', '#111111', rough=.9)

def feet():
    for x in (-.36, .36):
        for z in (-.29, .29): lib.cyl(.026, .06, (x, .03, z), rubber, verts=16, bevel=.004)
def kick(col):
    box((.81, .06, .64), (0, .03, 0), black, bevel=.004)                 # recessed plinth between the feet
    for i in range(9): box((.05, .01, .006), (-.3 + i * .075, .03, .322), col, bevel=.002)    # vent slots
def seams(col, h):  # back-edge rails and a rear panel lip so the sides read as folded sheet metal
    for x in (-.418, .418): box((.014, h - .04, .02), (x, h / 2, -.342), col, bevel=.004)

if kind == 'snack':
    body = lib.mat('vbody', '#1f2937', rough=.4, metal=.3); trim = lib.mat('vtrim', '#dc2626', rough=.35, metal=.2)
    box((.85, .44, .7), (0, .28, 0), body, bevel=.012)                     # base (bottom .06 is the kick plate + feet)
    box((.85, .14, .7), (0, 1.73, 0), trim, bevel=.014)                    # top band
    box((.83, .025, .68), (0, 1.81, 0), trim, bevel=.008)                  # rounded cap lip
    box((.04, 1.14, .7), (-.405, 1.09, 0), body, bevel=.008)              # left side
    box((.24, 1.14, .7), (.305, 1.09, 0), trim, bevel=.01)                # control column
    # window bezel: a raised frame around the glass (glass sits at z .352, the opening is x -.385..+.185, y .52..1.66)
    box((.6, .02, .02), (-.1, 1.668, .356), steel, bevel=.004); box((.6, .02, .02), (-.1, .512, .356), steel, bevel=.004)
    box((.02, 1.17, .02), (-.393, 1.09, .356), steel, bevel=.004); box((.02, 1.17, .02), (.193, 1.09, .356), steel, bevel=.004)
    box((.03, .14, .03), (.405, .95, .362), steel, bevel=.006)            # door handle
    box((.026, .026, .014), (.405, 1.1, .359), steel, bevel=.005)              # lock
    kick(body); seams(body, 1.8); feet()
else:
    sb = lib.mat('sbody', '#1d4ed8', rough=.35, metal=.25); cap = lib.mat('scap', '#dc2626', rough=.35)
    box((.85, 1.67, .7), (0, .895, 0), sb, bevel=.014)                     # cabinet (from y .06 up to the cap)
    box((.87, .12, .72), (0, 1.79, 0), cap, bevel=.02)                     # header cap
    box((.85, .02, .7), (0, 1.86, 0), cap, bevel=.008)
    # raised frame round the big poster (poster at z .352, x -.38..+.18, y .55..1.75)
    for (sx, sy, x, y) in ((.6, .02, -.1, 1.722), (.6, .02, -.1, .54), (.02, 1.2, -.392, 1.13), (.02, 1.2, .192, 1.13)): box((sx, sy, .016), (x, y, .356), steel, bevel=.004)
    box((.54, .24, .012), (-.1, .3, .346), lib.mat('sbin', '#0f172a', rough=.5), bevel=.006)  # pickup bay surround
    box((.03, .16, .03), (.405, .95, .362), steel, bevel=.006)             # door handle
    box((.026, .026, .014), (.405, 1.1, .359), steel, bevel=.005)
    kick(sb); seams(sb, 1.73); feet()

lib.export(out)
if prev != '-': lib.preview(prev, target=(0, 0, .9), dist=3.4, elev=12, az=30)
