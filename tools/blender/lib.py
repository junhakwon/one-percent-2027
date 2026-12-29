# shared helpers for the 1% 2027 office props (run inside Blender: blender -b -P <script>.py -- <out.glb> [preview.png])
import bpy, math, sys, os
from mathutils import Vector

def args():
    a = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
    return a[0] if a else None, a[1] if len(a) > 1 else None

def reset():
    bpy.ops.wm.read_factory_settings(use_empty=True)

_mats = {}
def mat(name, hexc, rough=.8, metal=0.0):
    if name in _mats: return _mats[name]
    m = bpy.data.materials.new(name); m.use_nodes = True
    b = m.node_tree.nodes.get('Principled BSDF')
    h = hexc.lstrip('#'); c = [int(h[i:i + 2], 16) / 255 for i in (0, 2, 4)]
    lin = [x / 12.92 if x <= .04045 else ((x + .055) / 1.055) ** 2.4 for x in c]  # sRGB -> linear, so the GLB colour matches the hex
    b.inputs['Base Color'].default_value = (*lin, 1); b.inputs['Roughness'].default_value = rough; b.inputs['Metallic'].default_value = metal
    m.diffuse_color = (*lin, 1); _mats[name] = m; return m

def finish(o, m=None, smooth=True, bevel=0, bseg=3, subd=0):
    if m: o.data.materials.clear(); o.data.materials.append(m)
    if bevel:
        md = o.modifiers.new('bevel', 'BEVEL'); md.width = bevel; md.segments = bseg; md.limit_method = 'ANGLE'
    if subd:
        md = o.modifiers.new('subd', 'SUBSURF'); md.levels = subd; md.render_levels = subd
    if smooth:
        for p in o.data.polygons: p.use_smooth = True
        try: o.data.set_sharp_from_angle(angle=math.radians(40))
        except Exception: pass
    return o

def active(): return bpy.context.active_object

def export(path):
    os.makedirs(os.path.dirname(path), exist_ok=True)
    bpy.ops.export_scene.gltf(filepath=path, export_format='GLB', export_apply=True, export_yup=True, export_cameras=False, export_lights=False)
    print('EXPORTED', path, os.path.getsize(path), 'bytes', sum(len(o.data.polygons) for o in bpy.data.objects if o.type == 'MESH'), 'faces (pre-modifier)')

def preview(path, target=(0, 0, .1), dist=2.2, elev=35, az=30):
    sc = bpy.context.scene; sc.render.engine = 'BLENDER_WORKBENCH'
    sc.display.shading.light = 'STUDIO'; sc.display.shading.color_type = 'MATERIAL'; sc.display.shading.show_cavity = True
    sc.render.resolution_x = sc.render.resolution_y = 640; sc.render.film_transparent = False
    world = bpy.data.worlds.new('w'); sc.world = world
    cam = bpy.data.objects.new('cam', bpy.data.cameras.new('cam')); sc.collection.objects.link(cam); sc.camera = cam
    e, a = math.radians(elev), math.radians(az); t = Vector(target)
    cam.location = t + Vector((dist * math.cos(e) * math.sin(a), -dist * math.cos(e) * math.cos(a), dist * math.sin(e)))
    cam.rotation_euler = (t - cam.location).to_track_quat('-Z', 'Y').to_euler()
    sc.render.filepath = path; bpy.ops.render.render(write_still=True); print('PREVIEW', path)
