# the office worker and the intern, sculpted per rig bone. Each node is named <group>__<material>__<n>; the page puts it on that rig group
# (pelvis, spine, head, sh = shoulder, el = elbow, hip, kn = knee; tie/knot swap the tie's geometry) and gives it the page's own material,
# so themes, pyjamas and outfit colours keep working. Shapes stay inside the old primitive boxes (arm collision + grips depend on them).
# usage: blender -b --factory-startup -P people.py -- <out.glb> <preview.png|-> worker|intern
import bpy, math, sys, os
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import lib
from sculpt import Part
from mathutils import Vector

a = sys.argv[sys.argv.index('--') + 1:]; out, prev, who = a[0], a[1], a[2]
lib.reset(); lib._mats.clear()
W = who == 'worker'
n = [0]
def B(p, grp, mat, hexc, **kw): n[0] += 1; return p.build('%s__%s__%d' % (grp, mat, n[0]), mat, hexc, **kw)

TOP, BOT, SKIN, HAIR = ('shirt', 'pants', 'skin', 'hair')
cTop, cBot, cHair = ('#f8f8f6', '#2f3a4f', '#2b2118') if W else ('#fbbf24', '#3b5b8a', '#6b3f1d')

# ---- pelvis (old box .36/.34 x .16 x .22) + hip balls so the thigh joints stay covered when the legs swing
hw = .18 if W else .17
P = Part().rbox((0, 0, 0), (hw, .08, .108), .055)
for sx in (-1, 1): P.ell((sx * .075, -.025, -.045), (.085, .07, .07)); P.ball((sx * .1, -.04, 0), .077)
B(P, 'pelvis', BOT, cBot, uv=.5)
if W:
    B(Part().rbox((0, .07, 0), (.188, .02, .114), .012), 'pelvis', 'dark', '#111111', faces=400)
    B(Part().rbox((0, .07, .114), (.026, .016, .006), .004), 'pelvis', 'buckle', '#c9a227', faces=150, rough=.3)

# ---- torso (spine group; old box spans y .02-.56 / .02-.54, x +-.21, z +-.12)
T = Part()
if W:
    T.rbox((0, .37, 0), (.2, .19, .112), .075); T.rbox((0, .15, 0), (.186, .135, .104), .06)
    T.ell((0, .41, .025), (.165, .12, .095))                       # chest
    for sx in (-1, 1): T.ell((sx * .175, .49, 0), (.08, .06, .1))  # shoulders
else:  # roomier hoodie
    T.rbox((0, .35, 0), (.2, .19, .12), .085); T.rbox((0, .14, 0), (.195, .12, .12), .075)
    for sx in (-1, 1): T.ell((sx * .17, .47, 0), (.085, .065, .11))
B(T, 'spine', TOP, cTop, res=.005, faces=2600, uv=.5)
if W:
    C = Part()
    C.ring((0, .572, -.004), .07, .012, n=18, arc=(math.pi * .2, math.pi * 1.8))           # slim collar band round the neck, open at the front
    for sx in (-1, 1): C.ell((sx * .042, .548, .083), (.046, .026, .009), rz=sx * .95, rx=-.6)   # collar points: spread wings pointing down at the knot
    B(C, 'spine', TOP, cTop, faces=400, uv=.5)
    B(Part().rbox((-.11, .4, .108), (.045, .052, .006), .004), 'spine', TOP, cTop, faces=150, uv=.5)  # chest pocket
    # tie, in the tie mesh's own space (centre at spine (0,.3,.125)): narrow at the knot, wider blade, pointed tip
    Ti = Part()
    for i in range(9):
        y = .15 - i * .034; w = .021 + (.15 - y) / .3 * .02; Ti.ell((0, y, 0), (w, .03, .007))
    Ti.ell((0, -.143, 0), (.03, .03, .007), rz=math.pi / 4)
    B(Ti, 'tie', 'tie', '#c0392b', res=.0025, faces=400)
    B(Part().ell((0, .008, 0), (.024, .014, .011)).ell((0, -.006, 0), (.016, .014, .01)), 'knot', 'knot', '#a93226', res=.0018, faces=300)   # a four-in-hand: wide on top, narrowing into the blade
else:
    H = Part()   # hood bunched on the back + its rim round the neck (open at the front for the strings)
    H.ell((0, .53, -.1), (.13, .065, .07)); H.ell((0, .47, -.125), (.11, .075, .045))
    H.ring((0, .54, -.01), .12, .036, n=12, arc=(math.pi * .32, math.pi * 1.68))
    B(H, 'spine', TOP, cTop, faces=900, uv=.5)
    B(Part().rbox((0, .035, 0), (.196, .03, .121), .028), 'spine', TOP, cTop, faces=500, uv=.5)   # waistband rib

# ---- head (head group: neck + head sphere r .16 / .155 at y .2; eyes, brows, glasses, mouth stay as they are)
R = .16 if W else .155
Hd = Part()
Hd.ell((0, .205, -.005), (R * .95, R * 1.03, R))                   # skull
Hd.ell((0, .13, .03), (R * .66, .075, R * .66))                     # jaw
Hd.ell((0, .1, .085), (.045, .035, .04))                            # chin
for sx in (-1, 1): Hd.ell((sx * .085, .155, .085), (.05, .045, .045))   # cheeks
Hd.ell((0, .185, R * .94), (.02, .03, .024))                         # nose
for sx in (-1, 1): Hd.ell((sx * R * .96, .2, 0), (.022, .042, .032)); Hd.ell((sx * R * 1.04, .2, -.004), (.012, .03, .022))  # ears
Hd.seg((0, -.04, 0), (0, .1, 0), .062 if W else .058, .058 if W else .054)   # neck
B(Hd, 'head', SKIN, '#f0c6a0', res=.0035, faces=2400, rough=.6)

Hr = Part()
if W:   # short business cut, side part with a little volume up front
    Hr.ell((0, .315, -.012), (R * .93, .075, R * .93)); Hr.ell((0, .235, -.07), (R * .97, .12, R * .78))
    for sx in (-1, 1): Hr.ell((sx * R * .8, .26, -.01), (.05, .08, R * .7))
    Hr.ell((.03, .34, .075), (.1, .045, .07), rz=-.15)
else:   # messy mop with a fringe (the tufts on top stay)
    Hr.ell((0, .31, -.015), (R * .97, .085, R * .97)); Hr.ell((0, .23, -.07), (R * 1.0, .13, R * .8))
    for sx in (-1, 1): Hr.ell((sx * R * .82, .26, 0), (.05, .085, R * .72))
    for i, (fx, fy) in enumerate(((-.07, .3), (-.02, .31), (.035, .305), (.08, .29))): Hr.ell((fx, fy, R * .78), (.038, .045, .035), rz=(i - 1.5) * .25)
B(Hr, 'head', HAIR, cHair, res=.0035, faces=1600, rough=.7)

# ---- arms (sh: shoulder at the spine; elbow 0.3 below; hands stay spheres)
B(Part().ell((0, -.015, 0), (.072, .06, .072)).seg((0, -.01, 0), (0, -.29, 0), .064, .056), 'sh', TOP, cTop, faces=900, uv=.5)
Fa = Part().seg((0, .01, 0), (0, -.2, 0), .055, .048)
if W: Fa.ell((0, -.215, 0), (.052, .028, .052))   # shirt cuff
else: Fa.ell((0, -.218, 0), (.046, .03, .046))    # ribbed cuff
B(Fa, 'el', TOP, cTop, faces=800, uv=.5)

# ---- legs (hip: thigh to the knee 0.44 down; kn: shin + shoe, sole at y -.465)
B(Part().seg((0, .02, 0), (0, -.44, 0), .08, .066), 'hip', BOT, cBot, faces=900, uv=.5)
Sh = Part().seg((0, .0, 0), (0, -.37, 0), .066, .058).ell((0, -.37, 0), (.062, .03, .064))
B(Sh, 'kn', BOT, cBot, faces=800, uv=.5)
Sk = Part()
if W:   # leather oxford
    Sk.ell((0, -.428, .1), (.05, .028, .062)); Sk.ell((0, -.425, .03), (.053, .035, .065)); Sk.ell((0, -.42, -.03), (.05, .04, .05)); Sk.ell((0, -.395, 0), (.044, .03, .044))
    B(Sk, 'kn', 'shoe', '#1a1a1a', faces=700, rough=.35)
    B(Part().rbox((0, -.457, .04), (.054, .008, .113), .006), 'kn', 'dark', '#111111', faces=200)
else:   # chunky sneaker
    Sk.ell((0, -.425, .1), (.055, .035, .065)); Sk.ell((0, -.42, .03), (.058, .045, .07)); Sk.ell((0, -.41, -.035), (.055, .05, .05)); Sk.ell((0, -.385, 0), (.048, .035, .048))
    B(Sk, 'kn', 'sneak', '#f8fafc', faces=700, rough=.5)
    B(Part().rbox((0, -.455, .04), (.06, .012, .12), .01), 'kn', 'sole', '#cbd5e1', faces=250, rough=.6)

lib.export(out)

if prev != '-':
    # stand the parts up for a preview only (app coords -> Blender (x, -z, y))
    def put(o, x, y, z): o.location = Vector(o.location) + Vector((x, -z, y))
    pel = (0, .92, 0)
    for o in list(bpy.data.objects):
        if o.type != 'MESH': continue
        g = o.name.split('__')[0]
        if g == 'pelvis': put(o, *pel)
        elif g == 'spine': put(o, 0, pel[1] + .08, 0)
        elif g == 'tie': put(o, 0, pel[1] + .08 + .3, .125)
        elif g == 'knot': put(o, 0, pel[1] + .08 + .49, .125)
        elif g == 'head': put(o, 0, pel[1] + .08 + .6, 0)
        elif g in ('sh', 'el', 'hip', 'kn'):
            for sx in (-1, 1):
                c = o if sx < 0 else o.copy(); c.data = o.data
                if sx > 0: bpy.context.scene.collection.objects.link(c)
                if g == 'sh': put(c, sx * .27, pel[1] + .08 + .5, 0)
                if g == 'el': put(c, sx * .27, pel[1] + .08 + .2, 0)
                if g == 'hip': put(c, sx * .1, pel[1] - .04, 0)
                if g == 'kn': put(c, sx * .1, pel[1] - .48, 0)
    bpy.ops.mesh.primitive_uv_sphere_add(radius=.052, location=(.27, 0, pel[1] + .08 + .2 - .28)); bpy.ops.mesh.primitive_uv_sphere_add(radius=.052, location=(-.27, 0, pel[1] + .08 + .2 - .28))
    lib.preview(prev, target=(0, 0, .9), dist=3.0, elev=10, az=25)
