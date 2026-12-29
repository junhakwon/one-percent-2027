# potted rubber plant: terracotta pot with a rolled lip, soil, and glossy pointed leaves on arching stems
import bpy, bmesh, math, random, sys, os
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from lib import *
from mathutils import Vector, Matrix

out, prev = args(); reset(); random.seed(5)
potM = mat('potClay', '#c2410c', .85); lipM = mat('potLip', '#b45309', .8); soilM = mat('soil', '#3f2a1a', 1.0)
leafM = mat('leaf', '#2f8f4e', .45); leaf2M = mat('leafDark', '#1f6b3a', .5); stemM = mat('stem', '#5b7f2e', .7)

# pot: tapered, with a rolled lip and a drainage foot
bpy.ops.mesh.primitive_cone_add(vertices=40, radius1=.115, radius2=.15, depth=.26, location=(0, 0, .13), end_fill_type='NGON'); finish(active(), potM, bevel=.008, bseg=2)
bpy.ops.mesh.primitive_torus_add(major_segments=40, minor_segments=10, major_radius=.152, minor_radius=.022, location=(0, 0, .262)); finish(active(), lipM)
bpy.ops.mesh.primitive_cylinder_add(vertices=40, radius=.14, depth=.02, location=(0, 0, .245)); finish(active(), soilM)

def leaf(length, width, base, direction, droop, roll, m):
    """a pointed oval leaf: midrib fold, cupped, arching down toward the tip"""
    bm = bmesh.new(); N, K = 10, 4; rows = []
    for i in range(N + 1):
        t = i / N; w = width * math.sin(math.pi * min(1, t * 1.08)) ** .8 * (1 - .15 * t); row = []
        for j in range(-K, K + 1):
            s = j / K; x = s * w; y = t * length; z = -abs(s) * w * .35 - droop * t * t * length  # fold + droop
            row.append(bm.verts.new((x, y, z)))
        rows.append(row)
    for i in range(N):
        for j in range(2 * K):
            bm.faces.new((rows[i][j], rows[i][j + 1], rows[i + 1][j + 1], rows[i + 1][j]))
    me = bpy.data.meshes.new('leaf'); bm.to_mesh(me); bm.free()
    o = bpy.data.objects.new('leaf', me); bpy.context.scene.collection.objects.link(o)
    sol = o.modifiers.new('s', 'SOLIDIFY'); sol.thickness = .004; sol.offset = 0
    yaw, pitch = direction
    o.matrix_world = Matrix.Translation(base) @ Matrix.Rotation(yaw, 4, 'Z') @ Matrix.Rotation(pitch, 4, 'X') @ Matrix.Rotation(roll, 4, 'Y')
    finish(o, m); return o

def stem(a, b, r=.008):
    d = b - a; L = d.length; bpy.ops.mesh.primitive_cylinder_add(vertices=8, radius=r, depth=L, location=(a + b) / 2)
    o = active(); o.rotation_euler = d.to_track_quat('Z', 'Y').to_euler(); finish(o, stemM); return o

# three main stems rising out of the soil, leaves alternating up each one, plus a crown of young leaves on top
for k, (sa, lean, H) in enumerate([(0, .22, .62), (1.25, .34, .46), (2.5, .28, .55), (3.75, .36, .42), (5.0, .24, .58)]):
    base = Vector((math.cos(sa) * .03, math.sin(sa) * .03, .25)); top = base + Vector((math.cos(sa) * lean * .5, math.sin(sa) * lean * .5, H))
    stem(base, top, .01)
    for i in range(6):
        t = .22 + i * .14; p = base.lerp(top, t); yaw = sa + (i % 2 - .5) * 2.4 + random.uniform(-.3, .3)
        leaf(.21 + .06 * (1 - abs(t - .55)), .088, p, (yaw - math.pi / 2, math.radians(25 + 25 * (1 - t))), .35, random.uniform(-.25, .25), leafM if i % 2 else leaf2M)
    leaf(.16, .06, top, (sa - math.pi / 2, math.radians(68)), .12, 0, leafM)
for i in range(4):  # low leaves spilling over the rim
    a = i / 4 * math.tau + .4; leaf(.22, .08, Vector((math.cos(a) * .05, math.sin(a) * .05, .27)), (a - math.pi / 2, math.radians(8)), .5, .1, leaf2M)

bpy.ops.object.select_all(action='SELECT'); bpy.context.view_layer.objects.active = bpy.data.objects[0]; bpy.ops.object.convert(target='MESH'); bpy.ops.object.join(); active().name = 'deskPlant'
if prev: preview(prev, target=(0, 0, .45), dist=2.0, elev=18, az=30)
if out: export(out)
