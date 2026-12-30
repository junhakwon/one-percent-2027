# dog bed + bookshelf as one mesh with one baked texture set (Cycles): wood grain, woven fabric, fleece, cloth-bound books, and soft contact shadows.
# usage: blender -b --factory-startup -P corner.py -- <out.glb> [texture size]      (also writes <out>_floor.png: the shadow both pieces leave on the floor)
import bpy, bmesh, math, sys, os, random
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import lib
from lib import box, finish, active
from mathutils import Vector
import numpy as np
out, size = lib.args(); SIZE = int(size or 2048); lib.reset(); lib._mats.clear()
sc = bpy.context.scene; sc.render.engine = 'CYCLES'; sc.cycles.device = 'CPU'; sc.cycles.samples = 32
BED, SHELF = (-3, 0, 0), (0, 0, 0)      # apart while baking so they do not shade each other; the page puts each half in place

def nodes(name, a, b, rough, build, bump=.3, dist=.002):
    """procedural material: build(nt, coord) returns (factor socket for colour a->b, height socket)"""
    m = lib.mat(name, a, rough); nt = m.node_tree; bs = nt.nodes['Principled BSDF']; tc = nt.nodes.new('ShaderNodeTexCoord')
    f, h = build(nt, tc.outputs['Object']); r = nt.nodes.new('ShaderNodeValToRGB'); cols = [lib.mat('_t' + c, c).diffuse_color[:] for c in (a, b)]
    r.color_ramp.elements[0].color = cols[0]; r.color_ramp.elements[1].color = cols[1]; nt.links.new(f, r.inputs[0]); nt.links.new(r.outputs[0], bs.inputs['Base Color'])
    bp = nt.nodes.new('ShaderNodeBump'); bp.inputs['Strength'].default_value = bump; bp.inputs['Distance'].default_value = dist; nt.links.new(h, bp.inputs['Height']); nt.links.new(bp.outputs[0], bs.inputs['Normal']); return m
def N(nt, t, inp=None, **kw):
    n = nt.nodes.new(t)
    for k, v in kw.items(): setattr(n, k, v)
    for k, v in (inp or {}).items():
        if hasattr(v, 'is_output'): nt.links.new(v, n.inputs[k])
        else: n.inputs[k].default_value = v
    return n
def wood(axis):
    def f(nt, co):
        s = [26, 26, 26]; s[axis] = 1.6; mp = N(nt, 'ShaderNodeMapping', {'Vector': co, 'Scale': s})
        n1 = N(nt, 'ShaderNodeTexNoise', {'Vector': mp.outputs[0], 'Scale': 1.3, 'Detail': 6, 'Distortion': .9}); s2 = [180, 180, 180]; s2[axis] = 5
        n2 = N(nt, 'ShaderNodeTexNoise', {'Vector': N(nt, 'ShaderNodeMapping', {'Vector': co, 'Scale': s2}).outputs[0], 'Scale': 1, 'Detail': 3})
        ad = N(nt, 'ShaderNodeMath', {0: n1.outputs[0], 1: n2.outputs[0]}, operation='MULTIPLY_ADD'); ad.inputs[2].default_value = .12
        return N(nt, 'ShaderNodeMapRange', {0: ad.outputs[0], 1: .24, 2: .56}).outputs[0], n2.outputs[0]
    return f
def weave(sc_):
    def f(nt, co):
        a = N(nt, 'ShaderNodeTexWave', {'Vector': co, 'Scale': sc_}, bands_direction='X'); b = N(nt, 'ShaderNodeTexWave', {'Vector': co, 'Scale': sc_}, bands_direction='Y'); c = N(nt, 'ShaderNodeTexWave', {'Vector': co, 'Scale': sc_}, bands_direction='Z')
        m = N(nt, 'ShaderNodeMath', {0: a.outputs[1], 1: b.outputs[1]}, operation='MAXIMUM'); m = N(nt, 'ShaderNodeMath', {0: m.outputs[0], 1: c.outputs[1]}, operation='MULTIPLY')
        n = N(nt, 'ShaderNodeTexNoise', {'Vector': co, 'Scale': 14, 'Detail': 4}); k = N(nt, 'ShaderNodeMath', {0: m.outputs[0], 1: .5, 2: N(nt, 'ShaderNodeMath', {0: n.outputs[0], 1: .3}, operation='MULTIPLY').outputs[0]}, operation='MULTIPLY_ADD')
        return N(nt, 'ShaderNodeMapRange', {0: k.outputs[0], 1: .02, 2: .68}).outputs[0], m.outputs[0]
    return f
def fleece(nt, co):
    v = N(nt, 'ShaderNodeTexVoronoi', {'Vector': co, 'Scale': 62}); n = N(nt, 'ShaderNodeTexNoise', {'Vector': co, 'Scale': 9, 'Detail': 5}); h = N(nt, 'ShaderNodeMath', {0: 1.0, 1: v.outputs[0]}, operation='SUBTRACT')
    k = N(nt, 'ShaderNodeMath', {0: h.outputs[0], 1: .7, 2: n.outputs[0]}, operation='MULTIPLY_ADD'); return N(nt, 'ShaderNodeMapRange', {0: k.outputs[0], 1: .55, 2: 1.25}).outputs[0], h.outputs[0]
def pages(nt, co):
    w = N(nt, 'ShaderNodeTexNoise', {'Vector': N(nt, 'ShaderNodeMapping', {'Vector': co, 'Scale': (900, 3, 3)}).outputs[0], 'Scale': 1}); return w.outputs[0], w.outputs[0]
WV, WH = (nodes('wood' + str(a), '#4a2a14', '#94602f', .5, wood(a), .35, .0015) for a in (2, 0)); WB = nodes('woodb', '#2f1a0c', '#5b371b', .7, wood(2), .3)
PG = nodes('pages', '#cbbd9c', '#f6eeda', .95, pages, .3, .0006); GOLD = lib.mat('gold', '#d9b154', .35)

# ---- bookcase (.9 x 1.15 x .3), same size and shelf heights as the built-in one
SW, SH, SD, T = .9, 1.15, .3, .03
for s in (-1, 1): box((T, SH, SD), (s * (SW - T) / 2, SH / 2, 0), WV, bevel=.004)
box((SW + .03, T, SD + .025), (0, SH - T / 2, .004), WH, bevel=.006); box((SW - 2 * T, .06, SD - .02), (0, .03, 0), WH, bevel=.003)
box((SW - 2 * T, SH - .06, .012), (0, SH / 2, -SD / 2 + .006), WB)
Y = [.06, .43, .8]
for y in Y[1:]: box((SW - 2 * T, .025, SD - .02), (0, y, .005), WH, bevel=.003)
COLS = ['#7f1d1d', '#1e3a8a', '#14532d', '#78350f', '#4c1d95', '#334155', '#9a3412', '#0f766e', '#a16207', '#1f2937', '#be123c', '#3f6212']
def shade(h, k): return '#' + ''.join('%02x' % max(0, min(255, int(int(h[i:i + 2], 16) * k + (18 if k > 1 else 0)))) for i in (1, 3, 5))
CL = [nodes('cloth%d' % i, shade(c, .72), shade(c, 1.22), .82, weave(130), .35, .0006) for i, c in enumerate(COLS)]
rnd = random.Random(40)
def book(x, y, w, h, d, cloth, lean=0, z=0):
    """rounded cloth spine toward the viewer, boards overhanging a page block, gilt bands"""
    made = []; st = len(bpy.data.objects)
    f = SD / 2 - .03; n = 7; t = .0028; bm = bmesh.new(); prof = [(-w / 2, f - d)] + [(-w / 2 * math.cos(math.pi * i / n), f + min(.012, w * .24) * math.sin(math.pi * i / n)) for i in range(n + 1)] + [(w / 2, f - d)]
    inner = [(px * (1 - 2 * t / w), pz - (t if 0 < i < len(prof) - 1 else 0)) for i, (px, pz) in enumerate(prof)]
    rows = [[bm.verts.new((px, -pz, yy)) for px, pz in pr] for yy in (0, h) for pr in (prof, inner)]
    o0, i0, o1, i1 = rows
    for i in range(len(prof) - 1): bm.faces.new((o0[i], o0[i + 1], o1[i + 1], o1[i])); bm.faces.new((i0[i + 1], i0[i], i1[i], i1[i + 1])); bm.faces.new((o1[i], o1[i + 1], i1[i + 1], i1[i])); bm.faces.new((o0[i + 1], o0[i], i0[i], i0[i + 1]))
    me = bpy.data.meshes.new('bk'); bm.normal_update(); bm.to_mesh(me); bm.free(); o = bpy.data.objects.new('bk', me); sc.collection.objects.link(o); finish(o, cloth); made.append(o)
    made.append(box((w - 2 * t, h - .008, d - .008), (0, h / 2, f - d / 2 - .002), PG))
    if w > .032:
        for yy in ([.14, .86] if rnd.random() < .6 else [.78, .82, .2]):
            bpy.ops.mesh.primitive_cube_add(size=1, location=(0, -(f + min(.012, w * .24) * .86), h * yy)); g = active(); g.scale = (w * .5, .004, .004); bpy.ops.object.transform_apply(scale=True); finish(g, GOLD); made.append(g)
    for o in made: o.matrix_world = __import__('mathutils').Matrix.Translation((x, -z, y)) @ __import__('mathutils').Matrix.Rotation(lean, 4, 'Y') @ o.matrix_world
last = -1
for y0 in Y[:2]:
    x = -SW / 2 + T + .012; yb = y0 + (.0015 if y0 < .1 else .0135)
    while x < SW / 2 - T - .06:
        w, h, d = .024 + rnd.random() * .03, .2 + rnd.random() * .1, .17 + rnd.random() * .05; c = rnd.choice([i for i in range(len(CL)) if i != last]); last = c
        if rnd.random() < .09 and x > -.25: a = .17; x += math.sin(a) * h * .02 + .004; book(x + w / 2, yb + .003, w, h, d, CL[c], -a if False else a, -rnd.random() * .012); x += math.sin(a) * h + w * .9
        else: book(x + w / 2, yb, w, h, d, CL[c], 0, -rnd.random() * .014)
        x += w + .0015
for x, n in ((-.29, 3), (.29, 2)):          # little flat stacks on the top shelf
    for i in range(n):
        y = .8 + .0135 + i * .036; w = .2 - i * .02; ry = .08 if i % 2 else -.06; st = set(bpy.data.objects); c = CL[(i * 5 + (3 if x > 0 else 0)) % 12]
        box((w, .003, .16), (0, .0015, 0), c); box((w, .003, .16), (0, .0325, 0), c); box((.004, .034, .16), (-w / 2, .017, 0), c); box((w - .012, .029, .148), (0, .017, 0), PG)
        for o in set(bpy.data.objects) - st: o.matrix_world = __import__('mathutils').Matrix.Translation((x, -.02, y)) @ __import__('mathutils').Matrix.Rotation(ry, 4, 'Z') @ o.matrix_world
shelf = [o for o in bpy.data.objects if o.type == 'MESH']

# ---- bed: stuffed bolster with seams and creases, sunken fleece cushion (same footprint as before, so the dog's poses still rest on it)
RM = nodes('bolster', '#7a2c14', '#a8431f', .95, weave(48), .8, .002); BM = nodes('base', '#4f1c0c', '#7c2d12', .95, weave(60), .4); FL = nodes('fleece', '#d9b878', '#fff1cf', 1, fleece, .9, .006); PW = nodes('paw', '#a8702a', '#d09a4a', 1, fleece, .8, .004); PP = lib.mat('pipe', '#f3e3bd', .85)
bx = BED[0]
bpy.ops.mesh.primitive_cylinder_add(vertices=64, radius=.62, depth=.07, location=(bx, 0, .035)); finish(active(), BM, bevel=.02, bseg=2)
bpy.ops.mesh.primitive_torus_add(major_segments=192, minor_segments=22, major_radius=.555, minor_radius=.13, location=(bx, 0, .125)); rim = active(); rim.scale = (1, 1, .82)
from mathutils import noise
for v in rim.data.vertices:
    a = math.atan2(v.co.y, v.co.x); r = math.hypot(v.co.x, v.co.y); s = abs(math.sin(a * 4)); seam = math.exp(-(s / .06) ** 2)
    k = 1 + .035 * s * (2 - s) - .055 * seam + .03 * noise.noise(Vector((v.co.x * 9, v.co.y * 9, v.co.z * 9))) + .02 * noise.noise(Vector((a * 26, v.co.z * 9, 2))) * max(0, 1 - s * 1.6)
    d = r - .555; v.co.x = math.cos(a) * (.555 + d * k); v.co.y = math.sin(a) * (.555 + d * k); v.co.z *= k
finish(rim, RM)
bpy.ops.mesh.primitive_torus_add(major_segments=96, minor_segments=6, major_radius=.655, minor_radius=.007, location=(bx, 0, .085)); finish(active(), PP)
def top(x, y): r = math.hypot(x, y) / .47; return .121 + .016 * (1 - r * r) + .006 * noise.noise(Vector((x * 7, y * 7, 3))) - .012 * math.exp(-(r / .35) ** 2)
bm = bmesh.new(); bmesh.ops.create_grid(bm, x_segments=44, y_segments=44, size=.47)
for v in bm.verts:   # square grid -> disc
    x, y = v.co.x / .47, v.co.y / .47; v.co.x, v.co.y = x * math.sqrt(1 - y * y / 2) * .47, y * math.sqrt(1 - x * x / 2) * .47; v.co.z = top(v.co.x, v.co.y)
me = bpy.data.meshes.new('cu'); bm.to_mesh(me); bm.free(); cu = bpy.data.objects.new('cu', me); sc.collection.objects.link(cu); cu.location = (bx, 0, 0); finish(cu, FL)
cu.data.materials.append(PW)
paws = [(px + dx * math.cos(r) - dy * math.sin(r), py + dx * math.sin(r) + dy * math.cos(r), s) for px, py, r in [(-.2, .16, .4), (.18, .02, -.3), (-.1, -.22, .9)] for dx, dy, s in [(0, 0, .046)] + [(-.048 + i * .032, .058 + (0 if i in (1, 2) else -.014), .017) for i in range(4)]]
for x, y, s in paws:
    bpy.ops.mesh.primitive_uv_sphere_add(segments=18, ring_count=8, radius=s, location=(bx + x, y, top(x, y) - .002)); o = active(); o.scale = (1, .86 if s > .03 else 1.15, .16); finish(o, PW)
bed = [o for o in bpy.data.objects if o.type == 'MESH' and o not in shelf]

# ---- join, unwrap, bake
for o in shelf + bed:
    bpy.context.view_layer.objects.active = o; bpy.ops.object.select_all(action='DESELECT'); o.select_set(True); bpy.ops.object.convert(target='MESH')
    if o in bed and o is not cu and o.name != rim.name: pass
def join(objs, name):
    bpy.ops.object.select_all(action='DESELECT')
    for o in objs: o.select_set(True)
    bpy.context.view_layer.objects.active = objs[0]; bpy.ops.object.join(); o = active(); o.name = name; bpy.ops.object.transform_apply(location=True, rotation=True, scale=True); return o
S, B = join(shelf, 'cornerShelf'), join(bed, 'cornerBed')
# drop faces nobody can see: the underside of everything on the floor and the back of the case stays (camera orbits)
bpy.ops.object.select_all(action='DESELECT'); S.select_set(True); B.select_set(True); bpy.context.view_layer.objects.active = S
for o in (S, B):
    while o.data.uv_layers: o.data.uv_layers.remove(o.data.uv_layers[0])
    o.data.uv_layers.new(name='bake')
bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT'); bpy.ops.uv.smart_project(angle_limit=math.radians(60), island_margin=.0015, area_weight=0, correct_aspect=True, scale_to_bounds=False)
bpy.ops.uv.average_islands_scale(); bpy.ops.uv.pack_islands(margin=.0015); bpy.ops.object.mode_set(mode='OBJECT')
def img(n, data): i = bpy.data.images.new(n, SIZE, SIZE, alpha=False); i.colorspace_settings.name = 'Non-Color' if data else 'sRGB'; return i
def bake(kind, im, **kw):
    for m in {m for o in (S, B) for m in o.data.materials if m}:
        nt = m.node_tree; n = nt.nodes.get('BAKE') or nt.nodes.new('ShaderNodeTexImage'); n.name = 'BAKE'; n.image = im; nt.nodes.active = n
    bpy.ops.object.bake(type=kind, margin=6, use_clear=True, **kw); a = np.empty(SIZE * SIZE * 4, 'f'); im.pixels.foreach_get(a); return a.reshape(SIZE, SIZE, 4)
w = bpy.data.worlds.new('w'); sc.world = w; w.light_settings.distance = .35
bpy.ops.mesh.primitive_plane_add(size=20, location=(0, 0, 0)); fl = active(); fl.name = 'floor'; bpy.ops.object.select_all(action='DESELECT'); S.select_set(True); B.select_set(True); bpy.context.view_layer.objects.active = S
sc.cycles.samples = 2; base, nrm, rgh = img('base', 0), img('nrm', 1), img('rgh', 1)
a_base = bake('DIFFUSE', base, pass_filter={'COLOR'}); bake('NORMAL', nrm); a_r = bake('ROUGHNESS', rgh)
sc.cycles.samples = 48; ao = img('ao', 1); a_ao = bake('AO', ao)[..., 0]
orm = img('orm', 1); o = np.ones_like(a_r); o[..., 0] = a_ao; o[..., 1] = a_r[..., 0]; o[..., 2] = 0; orm.pixels.foreach_set(o.ravel()); orm.update()
b = a_base.copy(); b[..., :3] *= (.45 + .55 * a_ao)[..., None] ** 1.0; base.pixels.foreach_set(b.ravel()); base.update()   # part of the shadow goes into the colour: it must hold under direct light too
# shadow left on the floor by each piece (alpha = how dark)
def floor(name, cx, w):
    fl.location = (cx, 0, 0); fl.scale = (w / 20, w / 20, 1); fl.data.materials.clear(); m = bpy.data.materials.new(name); m.use_nodes = True; fl.data.materials.append(m)
    i = bpy.data.images.new(name, 256, 256, alpha=False); i.colorspace_settings.name = 'Non-Color'; n = m.node_tree.nodes.new('ShaderNodeTexImage'); n.image = i; m.node_tree.nodes.active = n
    bpy.ops.object.select_all(action='DESELECT'); fl.select_set(True); bpy.context.view_layer.objects.active = fl; bpy.ops.object.bake(type='AO', margin=0); a = np.empty(256 * 256 * 4, 'f'); i.pixels.foreach_get(a); return a.reshape(256, 256, 4)[..., 0]
sc.cycles.samples = 128; A = np.concatenate([floor('fs', 0, 1.8), floor('fb', bx, 1.8)], 1)
fi = bpy.data.images.new('floor', 512, 256, alpha=True); fi.colorspace_settings.name = 'Non-Color'; px = np.zeros((256, 512, 4), 'f'); px[..., 3] = np.clip(1 - A, 0, 1); px[..., :3] = 0; fi.pixels.foreach_set(px.ravel()); fi.filepath_raw = out.replace('.glb', '_floor.png'); fi.file_format = 'PNG'; fi.save()
bpy.data.objects.remove(fl)
# final material
m = bpy.data.materials.new('corner'); m.use_nodes = True; nt = m.node_tree; bs = nt.nodes['Principled BSDF']
t = N(nt, 'ShaderNodeTexImage', image=base); nt.links.new(t.outputs[0], bs.inputs['Base Color']); t = N(nt, 'ShaderNodeTexImage', image=orm); sp = N(nt, 'ShaderNodeSeparateColor', {0: t.outputs[0]}); nt.links.new(sp.outputs[1], bs.inputs['Roughness'])
t = N(nt, 'ShaderNodeTexImage', image=nrm); nm = N(nt, 'ShaderNodeNormalMap', {'Color': t.outputs[0]}); nt.links.new(nm.outputs[0], bs.inputs['Normal'])
for o in (S, B): o.data.materials.clear(); o.data.materials.append(m); [setattr(p, 'material_index', 0) for p in o.data.polygons]
B.data.transform(__import__('mathutils').Matrix.Translation((-bx, 0, 0)))
lib.export(out, export_image_format='AUTO')
print('CORNER verts', len(S.data.vertices), len(B.data.vertices), 'faces', len(S.data.polygons), len(B.data.polygons))
