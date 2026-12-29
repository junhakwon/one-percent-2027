# metaball sculpting in APP coords (x, y-up, z toward the viewer), shared by the character scripts.
# Every size you pass is the VISIBLE surface: ellipsoid surface = .575 * radius * size, cube surface = size + .575 * radius (stiffness 2).
import bpy, math
from mathutils import Vector, Matrix
import lib

K = 1 / .575

class Part:
    def __init__(s): s.els = []
    def _q(s, rx, ry, rz): return (Matrix.Rotation(ry, 4, 'Y') @ Matrix.Rotation(rx, 4, 'X') @ Matrix.Rotation(rz, 4, 'Z')).to_quaternion()
    def ell(s, c, r, rx=0, ry=0, rz=0):
        s.els.append(('ELLIPSOID', Vector(c), K, r, s._q(rx, ry, rz))); return s
    def ball(s, c, r): return s.ell(c, (r, r, r))
    def rbox(s, c, half, rnd, rx=0, ry=0, rz=0):
        """rounded box: half extents as seen, corner radius rnd"""
        s.els.append(('CUBE', Vector(c), rnd * K, tuple(max(1e-4, h - rnd) for h in half), s._q(rx, ry, rz))); return s
    def seg(s, a, b, r1, r2, step=.45):
        a, b = Vector(a), Vector(b); n = max(2, math.ceil((b - a).length / (min(r1, r2) * step)))
        for i in range(n + 1): t = i / n; s.ball(a.lerp(b, t), r1 + (r2 - r1) * t)
        return s
    def ring(s, c, R, r, n=14, rx=0, arc=(0, math.tau)):
        q = Matrix.Rotation(rx, 4, 'X')
        for i in range(n):
            a = arc[0] + (arc[1] - arc[0]) * i / (n - 1 if arc[1] - arc[0] < math.tau - 1e-6 else n)
            s.ball(Vector(c) + (q @ Vector((math.sin(a) * R, 0, math.cos(a) * R))), r)
        return s
    def build(s, name, mat, hexc, res=.004, faces=1500, uv=None, rough=.8):
        """name becomes the glTF node name (group__mat__n); mat is the material name the page maps to its own material"""
        mb = bpy.data.metaballs.new(name); mb.resolution = mb.render_resolution = res; mb.threshold = .6
        o = bpy.data.objects.new(name + '_mb', mb); bpy.context.scene.collection.objects.link(o)
        for typ, c, rad, size, q in s.els:
            e = mb.elements.new(type=typ); e.co = c; e.radius = rad; e.size_x, e.size_y, e.size_z = size; e.rotation = q; e.stiffness = 2
        dg = bpy.context.evaluated_depsgraph_get(); m1 = bpy.data.meshes.new_from_object(o.evaluated_get(dg)); bpy.data.objects.remove(o)
        o = bpy.data.objects.new(name, m1); bpy.context.scene.collection.objects.link(o)
        n = len(m1.polygons)
        if n > faces: d = o.modifiers.new('d', 'DECIMATE'); d.ratio = faces / n
        dg = bpy.context.evaluated_depsgraph_get(); m2 = bpy.data.meshes.new_from_object(o.evaluated_get(dg)); o.modifiers.clear(); o.data = m2
        for p in m2.polygons: p.use_smooth = True
        m2.materials.append(lib.mat(mat, hexc, rough=rough))
        if uv:  # box-projected UVs so the page's patterned materials (pyjamas, shirts) still tile
            bpy.ops.object.select_all(action='DESELECT'); o.select_set(True); bpy.context.view_layer.objects.active = o
            bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT'); bpy.ops.uv.cube_project(cube_size=uv); bpy.ops.object.mode_set(mode='OBJECT')
        m2.transform(Matrix.Rotation(math.pi / 2, 4, 'X'))  # app -> Blender (x, -z, y); export_yup turns it back
        print('PART', name, len(m2.polygons)); return o
