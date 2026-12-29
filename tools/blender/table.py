# round café table: bevelled wooden top with an edge band, tulip pedestal on a flared weighted foot
# app frame: top surface at ~.76, radius .44
import bpy, math, sys, os
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from lib import *

out, prev = args(); reset()
top = mat('tableTop', '#e7d3b0', .45); edge = mat('tableEdge', '#c9a878', .5); steel = mat('tableSteel', '#4b5563', .3, .75)
bpy.ops.mesh.primitive_cylinder_add(vertices=64, radius=.44, depth=.035, location=(0, 0, .742)); finish(active(), top, bevel=.012, bseg=3)
bpy.ops.mesh.primitive_cylinder_add(vertices=64, radius=.425, depth=.02, location=(0, 0, .718)); finish(active(), edge, bevel=.004, bseg=2)
# pedestal: a lathe profile (spin) — narrow neck flaring into the foot
import bmesh
prof = [(.07, .70), (.05, .66), (.036, .55), (.032, .35), (.04, .2), (.07, .1), (.15, .045), (.25, .022), (.26, .008), (.0, .0)]
bm = bmesh.new(); vs = [bm.verts.new((r, 0, z)) for r, z in prof]
for a, b in zip(vs, vs[1:]): bm.edges.new((a, b))
bmesh.ops.spin(bm, geom=bm.verts[:] + bm.edges[:], cent=(0, 0, 0), axis=(0, 0, 1), angle=math.tau, steps=48, use_duplicate=False)
bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-5)
me = bpy.data.meshes.new('ped'); bm.to_mesh(me); bm.free(); o = bpy.data.objects.new('ped', me); bpy.context.scene.collection.objects.link(o); finish(o, steel)
bpy.ops.object.select_all(action='SELECT'); bpy.context.view_layer.objects.active = bpy.data.objects[0]; bpy.ops.object.convert(target='MESH'); bpy.ops.object.join(); active().name = 'cafeTable'
if prev: preview(prev, target=(0, 0, .4), dist=2.2, elev=22, az=30)
if out: export(out)
