# golden retriever as ONE continuous mesh with a skeleton, so elbows, knees and neck bend as a single surface.
# Modelled standing, in app coords (x, y-up, z toward the nose), origin on the floor under the hips' root. Bone names match the rig groups in room.js.
# usage: blender -b --factory-startup -P dog_skin.py -- <out.glb>
import bpy, math, sys, os
import numpy as np
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import lib
from mathutils import Vector, Matrix

out, prev = lib.args(); lib.reset(); lib._mats.clear()
def lin(h):
    h = h.lstrip('#'); c = [int(h[i:i + 2], 16) / 255 for i in (0, 2, 4)]
    return np.array([x / 12.92 if x <= .04045 else ((x + .055) / 1.055) ** 2.4 for x in c])
def ss(a, b, x): t = np.clip((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t)
K = 1 / .575
els = []   # (bone, centre, visible radii, quaternion)
def ell(bone, c, r, o=(0, 0, 0), rx=0, ry=0, rz=0):
    q = (Matrix.Rotation(ry, 4, 'Y') @ Matrix.Rotation(rx, 4, 'X') @ Matrix.Rotation(rz, 4, 'Z')).to_quaternion()
    els.append((bone, Vector(c) + Vector(o), r, q))
def seg(bone, a, b, r1, r2, o=(0, 0, 0)):
    a, b = Vector(a), Vector(b); n = max(2, math.ceil((b - a).length / (min(r1, r2) * .45)))
    for i in range(n + 1): t = i / n; r = r1 + (r2 - r1) * t; ell(bone, a.lerp(b, t), (r, r, r), o)

HIP = Vector((0, .42, -.2)); HEAD = HIP + Vector((0, .25, .5)); NECK = HIP + Vector((0, .12, .39))
# realistic golden retriever, modelled after studio reference models: head in proportion, muzzle as long as the skull with a clear
# stop, small dark almond eyes at the stop (EX, EY, ER: where corner.js seats the eyeballs), big soft ears, long straight legs
HS = 1.0; EX, EY, ER = .043, .035, .014
B = 1.0  # trunk girth
# trunk (spine space)
for c, r in [((0, .07, -.05), (.115, .12, .125)), ((0, .085, .12), (.105, .11, .15)), ((0, .045, .29), (.12, .15, .15)), ((0, .04, .4), (.098, .125, .085)), ((0, -.075, .24), (.065, .04, .13)), ((0, -.03, .43), (.08, .1, .06))]:
    ell('rib' if c[2] > .1 else 'spine', c, (r[0] * B, r[1] * B, r[2]), HIP)
for s in (-1, 1): ell('rib', (s * .058, .06, .36), (.055, .1, .085), HIP); ell('spine', (s * .06, .03, -.03), (.06, .11, .105), HIP)
# neck, thick at the shoulders and joining the back of the skull
seg('neck', (0, .13, .4), (0, .235, .475), .086, .07, HIP); ell('neck', (0, .1, .45), (.06, .09, .05), HIP, rx=.4)
# head: skull, occiput, a clear stop, a long deep muzzle, cheeks, soft brows over the eyes, lip pads (scaled by HS about the head joint)
def hd_(c, r): ell('head', tuple(v * HS for v in c), tuple(v * HS for v in r), HEAD)
for c, r in [((0, .025, -.01), (.092, .085, .098)), ((0, .055, -.05), (.06, .04, .055)), ((0, .04, .045), (.05, .034, .05)), ((0, -.012, .1), (.044, .04, .075)), ((0, -.03, .12), (.045, .034, .07)), ((0, -.018, .17), (.036, .03, .035))]: hd_(c, r)
for s in (-1, 1):
    hd_((s * .046, .066, .032), (.02, .01, .018))  # soft brows well above the eyes (lower ones hid the top half of the eye)
    hd_((s * .05, -.03, .02), (.045, .045, .05)); hd_((s * .022, -.04, .13), (.026, .024, .055))
# legs
for side, x in (('L', -.085), ('R', .085)):
    o = HIP + Vector((x, 0, .4)); f, k = 'f' + side, 'fk' + side
    seg(f, (0, .02, 0), (0, -.2, 0), .052, .038, o); ell(f, (0, -.12, -.03), (.022, .06, .026), o)
    ko = o + Vector((0, -.21, 0)); seg(k, (0, 0, 0), (0, -.165, .004), .036, .031, ko); ell(k, (0, -.18, .024), (.043, .026, .054), ko)
    for tx in (-.028, -.009, .009, .028): ell(k, (tx, -.186, .068 - abs(tx) * .4), (.014, .014, .018), ko)
    o = HIP + Vector((x, 0, 0)); b, k = 'b' + side, 'bk' + side
    ell(b, (0, -.05, 0), (.064, .11, .085), o); seg(b, (0, -.06, 0), (0, -.2, -.012), .056, .04, o); ell(b, (0, -.1, -.055), (.024, .07, .034), o)
    ko = o + Vector((0, -.21, 0)); seg(k, (0, 0, -.01), (0, -.165, .002), .036, .031, ko); ell(k, (0, -.18, .024), (.043, .026, .054), ko)
    for tx in (-.028, -.009, .009, .028): ell(k, (tx, -.186, .068 - abs(tx) * .4), (.014, .014, .018), ko)
# tail: rest curve of the rig (first joint +.35 rad up?, then .22 per joint); same maths as three.js rotation.x = a
p, a, tails = HIP + Vector((0, .07, -.06)), 0, []
for i in range(4):
    a += -.35 if i == 0 else .22; d = Vector((0, math.sin(a), -math.cos(a))); tails.append((p.copy(), a)); r = .034 - i * .0055
    seg('t%d' % i, p, p + d * .12, r, r - .004)
    ell('t%d' % i, p + d * .06 + Vector((0, -.022 - i * .005, 0)), (.012, .026 + i * .006, .06), rx=-a); p = p + d * .12

def metab(name, items, res):
    mb = bpy.data.metaballs.new(name); mb.resolution = mb.render_resolution = res; mb.threshold = .6
    o = bpy.data.objects.new(name, mb); bpy.context.scene.collection.objects.link(o)
    for _, c, r, q in items:
        e = mb.elements.new(type='ELLIPSOID'); e.co = c; e.radius = K; e.size_x, e.size_y, e.size_z = r; e.rotation = q; e.stiffness = 2
    me = bpy.data.meshes.new_from_object(o.evaluated_get(bpy.context.evaluated_depsgraph_get())); bpy.data.objects.remove(o)
    o = bpy.data.objects.new(name, me); bpy.context.scene.collection.objects.link(o); return o
def mods(o, faces, smooth):
    if smooth: m = o.modifiers.new('s', 'SMOOTH'); m.factor = .5; m.iterations = smooth
    if len(o.data.polygons) > faces: m = o.modifiers.new('d', 'DECIMATE'); m.ratio = faces / len(o.data.polygons)
    me = bpy.data.meshes.new_from_object(o.evaluated_get(bpy.context.evaluated_depsgraph_get())); o.modifiers.clear(); o.data = me; return o
def coords(me): a = np.empty(len(me.vertices) * 3); me.vertices.foreach_get('co', a); return a.reshape(-1, 3)

BONES = ['spine', 'rib', 'neck', 'head', 'jaw', 'earL', 'earR', 'fL', 'fkL', 'fR', 'fkR', 'bL', 'bkL', 'bR', 'bkR', 't0', 't1', 't2', 't3']; BI = {b: i for i, b in enumerate(BONES)}
body = mods(metab('dogSkin', els, .0065), 9000, 3); P = coords(body.data)
# skin weights = how much each bone's own clay contributes at that spot, then relaxed over the surface so joints fold softly
Wt = np.zeros((len(P), len(BONES)))
for b, c, r, q in els:
    R = np.array(q.to_matrix()); d = (P - np.array(c)) @ R / np.array(r) * .575 * .82
    Wt[:, BI[b]] += np.clip(1 - (d ** 2).sum(1), 0, 1) ** 3
Wt = Wt ** 1.5 + 1e-9; Wt /= Wt.sum(1, keepdims=True)
E = np.array([e.vertices[:] for e in body.data.edges]); deg = np.bincount(E.ravel(), minlength=len(P))[:, None]
for _ in range(7):
    s = np.zeros_like(Wt); np.add.at(s, E[:, 0], Wt[E[:, 1]]); np.add.at(s, E[:, 1], Wt[E[:, 0]]); Wt = .4 * Wt + .6 * s / np.maximum(deg, 1)

FUR, LIGHT, DARK, PAW, LIP = map(lin, ('d9a560', 'f0d9ab', 'b98544', 'ead0a0', '2e1d14'))   # pale cream-gold, not orange
def mix(a, b, t): return a + (b - a) * np.asarray(t)[..., None]
def paint(P):
    h = P - np.array(HEAD); s = P - np.array(HIP); hd = ss(.36, .44, s[:, 2]) * ss(.12, .2, s[:, 1])
    c = np.tile(FUR, (len(P), 1)); L = np.full(len(P), .019)   # a flat-lying retriever coat, not a curly doodle
    c = mix(c, DARK, ss(.13, .21, s[:, 1]) * (1 - hd) * .4)                                              # darker saddle
    mid = ss(.105, .02, np.abs(s[:, 0])) * ss(.24, .31, P[:, 1])                                          # only the middle of the trunk, never the legs
    c = mix(c, LIGHT, np.maximum(ss(.0, -.13, s[:, 1]), ss(.33, .5, s[:, 2]) * ss(.17, -.02, s[:, 1])) * mid * .8)   # belly, bib
    legz = np.where(s[:, 2] > .2, s[:, 2] - .4, s[:, 2]); c = mix(c, LIGHT, ss(-.02, -.06, legz) * ss(.0, -.08, s[:, 1]) * .6)       # feathering behind the legs
    c = mix(c, PAW, ss(.13, .05, P[:, 1])); L = np.where(P[:, 1] < .22, .024 - .018 * ss(.22, .06, P[:, 1]), L)
    L = L + .012 * ss(.0, -.06, legz) * ss(.0, -.1, s[:, 1]) * ss(.12, .24, P[:, 1]) + .014 * ss(.36, .45, s[:, 2]) * ss(.18, .02, s[:, 1]) * ss(.25, .32, P[:, 1])   # long trousers and bib
    tail = ss(-.09, -.14, s[:, 2]) * (P[:, 1] > .3); c = mix(c, LIGHT, tail * .55); L = L + tail * .016
    c = np.where(hd[:, None] > .5, mix(mix(np.tile(FUR, (len(P), 1)), LIGHT, ss(.07, .16, h[:, 2]) * .35), DARK, ss(.05, .1, h[:, 1]) * .25), c)
    L = np.where(hd > .5, .014 - .0075 * ss(-.03, .05, h[:, 2]), L)   # short fur on the face (enough to read as fur, not clay), fluffier behind it
    L = L * (1 - .75 * np.exp(-((np.linalg.norm(P - (np.array(NECK) + np.array([0, .076, .065])), axis=1) - .1) / .02) ** 2) * (np.abs((P - np.array(NECK)) @ np.array([0, .763, .646]) - .1) < .022))   # flattened under the collar
    eye = np.sqrt(((np.abs(h[:, 0]) - EX) / 1.12) ** 2 + ((h[:, 1] - EY) / .8) ** 2) ; c = mix(c, LIP, ss(ER + .0035, ER, eye) * (h[:, 2] > .03) * .7); L = np.where((eye < ER + .003) & (h[:, 2] > .03), .0015, np.where((eye < ER + .045) & (h[:, 2] > .02), np.minimum(L, .0015 + .2 * np.maximum(eye - ER - .004, 0)), L)); L = np.where((h[:, 1] > EY) & (eye < ER + .035) & (h[:, 2] > .02), np.minimum(L, .0025 + .12 * np.maximum(eye - ER - .01, 0)), L)  # short brow fur: from above the eyes stay open, no frowning overhang   # bare rim + short fur around the big eyes
    c = mix(c, LIP, ss(.007, .002, np.abs(h[:, 1] + .05)) * ss(.01, .03, h[:, 2]) * ss(.012, .02, np.abs(h[:, 0])) * (hd > .5) * .85)   # dark lip line along the mouth
    return c, L
def finish(o, col, L, weights, rot=None):
    me = o.data; n = len(me.vertices)
    ca = me.color_attributes.new('Col', 'FLOAT_COLOR', 'POINT'); ca.data.foreach_set('color', np.c_[col, np.ones(n)].astype('f').ravel()); me.color_attributes.active_color = ca
    bpy.ops.object.select_all(action='DESELECT'); o.select_set(True); bpy.context.view_layer.objects.active = o
    if not me.uv_layers: me.uv_layers.new(name='strand')
    # strand uv: box projection in metres; second uv: x = fur length in metres * 20
    P = coords(me); ln = me.uv_layers[0]; l2 = me.uv_layers.new(name='len')
    for p in me.polygons:
        ax = int(np.argmax(np.abs(p.normal)))
        for li, v in zip(p.loop_indices, p.vertices): q = P[v]; ln.data[li].uv = (q[2], q[1]) if ax == 0 else (q[0], q[2]) if ax == 1 else (q[0], q[1]); l2.data[li].uv = (float(L[v]) * 20, 0)
        p.use_smooth = True
    for i, b in enumerate(BONES):
        g = o.vertex_groups.new(name=b); w = weights[:, i]
        for v in np.nonzero(w > .012)[0]: g.add([int(v)], float(w[v]), 'REPLACE')
    me.materials.clear(); me.materials.append(lib.mat('dogfur', '#ffffff', rough=.9))
def rigid(n, b): w = np.zeros((n, len(BONES))); w[:, BI[b]] = 1; return w
c, L = paint(P); finish(body, c, L, Wt); parts = [body]
def extra(name, bone, items, col, ln, faces, res=.0028):
    o = mods(metab(name, items, res), faces, 1); p = coords(o.data); C, LL = col(p), np.full(len(p), ln); finish(o, C, LL, rigid(len(p), bone)); parts.append(o)
Z = Matrix.Identity(3).to_quaternion()
JO = HEAD + Vector((0, -.07, .06)); extra('jaw', 'jaw', [(0, JO + Vector(c), r, Z) for c, r in [((0, .012, .06), (.03, .013, .062)), ((0, .006, .012), (.04, .02, .035))]], lambda p: mix(np.tile(FUR, (len(p), 1)) * .6 + np.tile(LIGHT, (len(p), 1)) * .4, LIP, ss(.06, .12, p[:, 2] - JO.z) * .35), .004, 500)   # tucked up under the muzzle, coat-coloured
for s, b in ((-1, 'earL'), (1, 'earR')):
    R = Matrix.Rotation(s * .22, 3, 'Z'); EO = HEAD + Vector((s * .082, .072, -.02)); q = R.to_quaternion()   # big soft flaps from the top of the skull down to the jaw
    it = [(0, EO + R @ Vector((s * x, y, z)), tuple(v * 1.25 for v in r), q) for x, y, z, r in [(.004, -.005, .005, (.018, .03, .046)), (.014, -.06, .015, (.0135, .055, .058)), (.018, -.115, .02, (.012, .045, .05))]]
    extra(b, b, it, lambda p: mix(np.tile(DARK, (len(p), 1)), FUR, ss(-.02, -.13, p[:, 1] - EO.y) * .5), .017, 700)
# the nose sits ON the muzzle tip (found by a ray), so it can never sink inside it
NY = -.012 * HS; ok, loc, *_ = body.ray_cast(Vector((0, HEAD.y + NY, 1)), Vector((0, 0, -1))); NZ = (loc.z if ok else HEAD.z + .17) - HEAD.z; print('NOSE_Z', round(NZ, 4))
BLK = lin('14110f'); extra('nose', 'head', [(0, HEAD + Vector(c), r, Z) for c, r in [((0, NY, NZ - .002), (.026, .019, .017)), ((0, NY - .015, NZ - .007), (.009, .01, .009))]], lambda p: np.tile(BLK, (len(p), 1)), 0, 400, .0022)

bpy.ops.object.select_all(action='DESELECT')
for o in parts: o.select_set(True)
bpy.context.view_layer.objects.active = body; bpy.ops.object.join(); body.name = 'dogSkin'
body.data.transform(Matrix.Rotation(math.pi / 2, 4, 'X'))     # app -> Blender axes; export_yup turns it back
# where the surface sits in front of each eye (room.js seats the eyeballs with this)
hit = [body.ray_cast(Vector((s * EX, -1, HEAD.y + EY)), Vector((0, 1, 0))) for s in (-1, 1)]; print('EYE_Z', [round(-h[1].y - HEAD.z, 4) for h in hit])
arm = bpy.data.armatures.new('rig'); ao = bpy.data.objects.new('rig', arm); bpy.context.scene.collection.objects.link(ao); bpy.ops.object.select_all(action='DESELECT'); bpy.context.view_layer.objects.active = ao; bpy.ops.object.mode_set(mode='EDIT')
for b in BONES: e = arm.edit_bones.new(b); e.head = (0, 0, BI[b] * .1); e.tail = (0, 0, BI[b] * .1 + .05)     # only the names matter: the page binds the skin to its own rig
bpy.ops.object.mode_set(mode='OBJECT'); body.parent = ao; m = body.modifiers.new('arm', 'ARMATURE'); m.object = ao
bpy.ops.object.select_all(action='SELECT')
lib.export(out, export_vertex_color='ACTIVE', export_skins=True, export_animations=False)
print('DOG verts', len(body.data.vertices), 'faces', len(body.data.polygons))
