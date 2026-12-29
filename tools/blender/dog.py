# golden retriever parts for the room's procedural dog rig. Each part is modelled in the LOCAL space of the three.js group it rides on
# (app coords: x, y-up, z-forward), sculpted from metaballs (so the shapes blend), decimated, vertex-coloured, then exported as named nodes.
# usage: blender -b --factory-startup -P dog.py -- <out.glb> [preview.png]
import bpy, bmesh, math, sys, os
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import lib
from mathutils import Vector, Matrix

out, prev = lib.args(); lib.reset(); lib._mats.clear()

def lin(h):
    h = h.lstrip('#'); c = [int(h[i:i + 2], 16) / 255 for i in (0, 2, 4)]
    return [x / 12.92 if x <= .04045 else ((x + .055) / 1.055) ** 2.4 for x in c]
FUR, LIGHT, DARK, PAW = lin('d4953f'), lin('ecc890'), lin('b8772e'), lin('e2b878')
def mix(a, b, t): t = max(0, min(1, t)); return [a[i] + (b[i] - a[i]) * t for i in range(3)]
def ss(a, b, x): t = max(0, min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t)

class Part:
    """metaball sculpt in app coords: every ell/ball's VISIBLE radius is what you pass (surface = .575 * radius * size at stiffness 2)"""
    K = 1 / .575
    def __init__(s): s.els = []
    def ell(s, c, r, rx=0, ry=0, rz=0, st=2.0):
        q = (Matrix.Rotation(ry, 4, 'Y') @ Matrix.Rotation(rx, 4, 'X') @ Matrix.Rotation(rz, 4, 'Z')).to_quaternion()
        s.els.append((Vector(c), r, q, st)); return s
    def seg(s, a, b, r1, r2):
        a, b = Vector(a), Vector(b); n = max(2, math.ceil((b - a).length / (min(r1, r2) * .45)))
        for i in range(n + 1): t = i / n; r = r1 + (r2 - r1) * t; s.ell(a.lerp(b, t), (r, r, r))
        return s
    def build(s, name, voxel, faces, colour, smooth=0, pivot=(0, 0, 0), mat_name='dogfur'):
        mb = bpy.data.metaballs.new(name); mb.resolution = mb.render_resolution = voxel; mb.threshold = .6
        o = bpy.data.objects.new(name, mb); bpy.context.scene.collection.objects.link(o)
        for c, r, q, st in s.els:
            e = mb.elements.new(type='ELLIPSOID'); e.co = c; e.radius = s.K; e.size_x, e.size_y, e.size_z = r; e.rotation = q; e.stiffness = st
        dg = bpy.context.evaluated_depsgraph_get(); m1 = bpy.data.meshes.new_from_object(o.evaluated_get(dg)); bpy.data.objects.remove(o)
        o = bpy.data.objects.new(name, m1); bpy.context.scene.collection.objects.link(o)
        if smooth: sm = o.modifiers.new('s', 'SMOOTH'); sm.factor = .5; sm.iterations = smooth
        n = len(m1.polygons)
        if n > faces: d = o.modifiers.new('d', 'DECIMATE'); d.ratio = faces / n
        dg = bpy.context.evaluated_depsgraph_get(); m2 = bpy.data.meshes.new_from_object(o.evaluated_get(dg)); o.modifiers.clear(); o.data = m2
        for p in m2.polygons: p.use_smooth = True
        ca = m2.color_attributes.new('Col', 'FLOAT_COLOR', 'POINT')
        for v in m2.vertices: ca.data[v.index].color = (*colour(v.co), 1)
        m2.color_attributes.active_color = ca
        try: m2.color_attributes.render_color_index = 0
        except Exception: pass
        m = lib.mat(mat_name, '#ffffff', rough=.92); m2.materials.append(m)
        # app (x, y-up, z-fwd) -> Blender (x, -z, y), origin at the pivot (group-local)
        px, py, pz = pivot
        m2.transform(Matrix.Translation((-px, -py, -pz)))
        m2.transform(Matrix.Rotation(math.pi / 2, 4, 'X'))
        o.location = (px, -pz, py); print('PART', name, len(m2.polygons), 'faces'); return o

def fur_body(co):
    x, y, z = co
    t = max(ss(-.02, -.1, y), ss(.36, .46, z) * ss(.14, .02, y) * .9)        # underside + chest bib
    c = mix(FUR, LIGHT, t); return mix(c, DARK, ss(.16, .24, y) * .35)       # a touch darker along the back

# ---- body (spine group space: hip joint at 0, front legs at z .4, head at (0,.25,.5)); pivot at the ribcage so breathing scales from there
B = Part()
B.ell((0, .07, -.05), (.12, .125, .13))           # rump
B.ell((0, .085, .12), (.112, .115, .15))          # loin / waist
B.ell((0, .045, .29), (.128, .158, .15))          # deep ribcage
B.ell((0, .04, .41), (.1, .13, .085))             # prosternum
for sx in (-1, 1): B.ell((sx * .06, .08, .35), (.06, .1, .09))   # shoulders
for sx in (-1, 1): B.ell((sx * .06, .04, -.03), (.065, .11, .11))     # haunches
B.ell((0, .1, .39), (.085, .07, .07))          # neck base only: the neck itself is a stretchy piece the page aims at the head
B.ell((0, -.03, .43), (.085, .11, .065))          # chest ruff
B.ell((0, -.075, .22), (.07, .045, .14))          # belly feathering
B.ell((0, .02, -.17), (.05, .06, .03))            # under-tail fluff
body = B.build('dogBody', .0055, 3200, fur_body, pivot=(0, .04, .2))

# ---- head (head group space, origin at the skull centre; eyes sit at (+-.05,.04,.088), nose tip ~ z .205)
H = Part()   # golden retriever: broad flat skull, clear stop, deep square muzzle about as long as the skull, heavy lips
H.ell((0, .02, -.015), (.105, .088, .105))        # skull, broad and a little flat on top
H.ell((0, .05, -.06), (.07, .045, .06))           # back of the skull
for sx in (-1, 1): H.ell((sx * .036, .05, .05), (.042, .032, .04))   # brow ridges (the stop sits between them)
for sx in (-1, 1): H.ell((sx * .05, -.02, .045), (.05, .05, .055))    # cheeks
H.ell((0, -.012, .12), (.058, .04, .085))         # muzzle bridge, flat and straight
H.ell((0, -.04, .13), (.06, .045, .075))          # deep muzzle
for sx in (-1, 1): H.ell((sx * .033, -.065, .14), (.032, .03, .058))  # flews (upper lips) hanging square
H.ell((0, -.02, .182), (.05, .038, .03))          # front of the muzzle under the nose
def fur_head(co):
    x, y, z = co
    return mix(mix(FUR, LIGHT, ss(.1, .2, z) * .35 + ss(-.05, -.09, y) * .3), DARK, ss(.05, .1, y) * .25)
head = H.build('dogHead', .0032, 2600, fur_head)
N = Part(); N.ell((0, -.004, .203), (.027, .02, .019)); N.ell((0, -.018, .199), (.011, .011, .011))   # big black nose
J = Part(); J.ell((0, -.004, .06), (.04, .016, .06)); J.ell((0, -.008, .015), (.044, .02, .03))   # lower jaw (jaw group space: hinge at (0,-.07,.06) in the head)
jaw = J.build('dogJaw', .002, 500, lambda c: mix(LIGHT, FUR, ss(.07, .0, c[2]) * .5))
nose = N.build('dogNose', .002, 300, lambda c: lin('151515'), mat_name='dognose')

# ---- ears (ear group space; right ear s=1 hangs at +x)
def ear(s, name):
    E = Part()
    E.ell((s * .008, -.005, .005), (.02, .03, .05), rz=s * .1)        # set high, level with the eyes
    E.ell((s * .02, -.065, .018), (.017, .07, .062), rz=s * .06)      # wide soft flap hugging the cheek
    E.ell((s * .024, -.128, .022), (.015, .03, .045))                 # rounded tip at jaw level
    return E.build(name, .0025, 700, lambda c: mix(DARK, FUR, ss(-.02, -.13, c[1]) * .5))
ear(-1, 'dogEarL'); ear(1, 'dogEarR')

def fur_leg(co):
    x, y, z = co
    return mix(FUR, LIGHT, ss(-.02, -.06, z) * .9)                          # feathering at the back is lighter

# ---- legs: upper in the hip/shoulder group (knee at y -.21), lower in the knee group (paw at y -.185)
F = Part(); F.seg((0, .01, 0), (0, -.21, 0), .056, .04); F.ell((0, -.13, -.038), (.026, .07, .032)); F.ell((0, -.04, .0), (.052, .075, .06))
F.build('dogLegFU', .003, 900, fur_leg)
K = Part(); K.ell((0, -.02, -.03), (.03, .06, .035))     # rear leg: muscular thigh
K.ell((0, -.05, 0), (.072, .115, .09)); K.seg((0, -.06, 0), (0, -.21, -.01), .06, .042); K.ell((0, -.11, -.07), (.03, .08, .04))
K.build('dogLegBU', .003, 1100, fur_leg)
def lower(name, r0):
    L = Part(); L.ell((0, .0, 0), (r0 + .004, r0 + .006, r0 + .004)); L.seg((0, 0, 0), (0, -.165, .005), r0, .032)
    L.ell((0, -.183, .028), (.045, .026, .058))
    for i, tx in enumerate((-.03, -.01, .01, .03)): L.ell((tx, -.188, .07 - abs(tx) * .4), (.016, .015, .018))
    return L.build(name, .0025, 900, lambda c: mix(FUR, PAW, ss(-.13, -.17, c[1])))
lower('dogLegFL', .038); lower('dogLegBL', .041)

# ---- tail: 4 chained groups 0.12 apart along -z, each curling .22 rad down; feathering hangs below
for i in range(4):
    r = .036 - i * .0065; T = Part(); T.seg((0, 0, .015), (0, 0, -.135), r, r * .82)
    T.ell((0, -.03 - i * .006, -.06), (.014, .028 + i * .006, .075))
    T.build('dogTail%d' % i, .0025, 600, lambda c: mix(FUR, LIGHT, ss(-.01, -.04, c[1])))

lib.export(out, export_vertex_color='ACTIVE')

if prev:
    # assemble a standing dog for the preview only (app coords -> Blender (x, -z, y))
    def at(name, x, y, z, rz=0, rx=0):
        o = bpy.data.objects[name]; o.location = Vector(o.location) + Vector((x, -z, y)); o.rotation_euler = (rx, -rz, 0)
    hip = (0, .42, -.2)
    for n in bpy.data.objects:
        if n.type == 'MESH': n.location = Vector(n.location) + Vector((hip[0], -hip[2], hip[1]))
    at('dogHead', 0, .25, .5); at('dogNose', 0, .25, .5)
    at('dogEarL', -.095, .31, .495, rz=-.22); at('dogEarR', .095, .31, .495, rz=.22)
    for sx in (-.085, .085):
        pass
    bpy.data.objects['dogLegFU'].location.z += 0; at('dogLegFU', .085, 0, .4)
    at('dogLegFL', .085, -.21, .4); at('dogLegBU', .085, 0, 0); at('dogLegBL', .085, -.21, 0)
    tz, ty, ang = -.06, .07, 0
    for i in range(4):
        at('dogTail%d' % i, 0, ty, tz, rx=0); bpy.data.objects['dogTail%d' % i].rotation_euler = (-(.35 + ang), 0, 0)
        ang += .22; tz -= .12 * math.cos(.35 + ang - .22); ty -= .12 * math.sin(.35 + ang - .22)
    lib.preview(prev, target=(0, -.1, .4), dist=1.9, elev=15, az=60, color='VERTEX')
