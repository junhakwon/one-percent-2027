# the worker's office sleeping bag, soft and quilted (metaballs). Two files:
#   sleepbag.glb  in bagG space: pad x 0..1.95, quilt x 0..1.3 (y .06..~.36, z +-.39), turned-back flap ~1.3..1.6, pillow ~1.73
#   bagroll.glb   in bagRoll space: the rolled bag, axis = local y (length .78, radius ~.15), straps (the page's) at y +-.2
# usage: blender -b --factory-startup -P sleepbag.py -- <sleepbag.glb> <bagroll.glb> [preview.png]
import bpy, math, sys, os
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import lib
from sculpt import Part

a = sys.argv[sys.argv.index('--') + 1:]; out1, out2 = a[0], a[1]; prev = a[2] if len(a) > 2 else None
GREEN, LINER, PILLOW = '#166534', '#f59e0b', '#f8fafc'

def bag():
    lib.reset(); lib._mats.clear()
    P = Part().rbox((.975, .03, 0), (.975, .03, .4), .028)                  # foam pad
    P.build('bagPad', 'bagGreenDark', '#14532d', res=.008, faces=1400, rough=.9)
    Q = Part()
    Q.rbox((.66, .185, 0), (.66, .125, .38), .12)                             # quilt body
    for i in range(7): x = .1 + i * .18; Q.seg((x, .292, -.31), (x, .292, .31), .036, .036)   # puffy baffles across the width
    Q.ell((1.05, .3, 0), (.32, .07, .3))                                    # chest / shoulders lump under it
    Q.ell((.35, .27, 0), (.3, .05, .25))                                    # legs
    Q.seg((1.3, .27, -.37), (1.3, .27, .37), .075, .075)                    # rolled-over top edge
    Q.build('bagQuilt', 'bagGreen', GREEN, res=.009, faces=4200, rough=.85)
    F = Part().rbox((1.45, .085, 0), (.16, .022, .38), .02, rz=.08)         # turned-back flap, liner up
    F.seg((1.33, .2, -.36), (1.33, .2, .36), .03, .03)
    F.build('bagFlap', 'bagLiner', LINER, res=.006, faces=1400, rough=.9)
    Pi = Part().rbox((1.73, .11, 0), (.17, .052, .25), .048)               # pillow, softly dented in the middle
    for sz in (-1, 1): Pi.ell((1.73, .12, sz * .15), (.13, .045, .09))
    Pi.build('bagPillow', 'bagPillow', PILLOW, res=.005, faces=1200, rough=1)
    lib.export(out1)

def roll():
    lib.reset(); lib._mats.clear()
    o = lib.cyl(.142, .76, (0, 0, 0), lib.mat('bagGreen', GREEN, rough=.85), verts=48, bevel=.035); o.name = 'rollBody'
    for y in (-.2, .2):   # pinched under the two straps
        lib.cyl(.138, .05, (0, y, 0), lib.mat('bagGreen', GREEN, rough=.85), verts=48)
    for s in (-1, 1):                                                       # spiral of the liner on each end
        S = Part(); n = 130
        for i in range(n):
            t = i / (n - 1); ang = t * math.tau * 3.2; r = .12 - t * .1
            S.ball((math.cos(ang) * r, s * .378, math.sin(ang) * r), .0085)
        S.build('rollSpiral%d' % (s + 1), 'bagLiner', LINER, res=.003, faces=1800, rough=.9)
    lib.export(out2)

bag()
if prev:
    lib.preview(prev, target=(1.0, 0, .2), dist=2.6, elev=30, az=35)
roll()
if prev:
    lib.preview(prev.replace('.png', '_roll.png'), target=(0, 0, 0), dist=1.0, elev=25, az=40)
