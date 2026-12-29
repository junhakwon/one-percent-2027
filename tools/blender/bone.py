# chew bone toy: a waisted shaft with two knobbly ends, all one smooth blobby mesh (metaballs -> mesh)
import bpy, math, sys, os
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from lib import *
out, prev = args(); reset()
bm_ = mat('bone', '#f5f5f4', .55)
mb = bpy.data.metaballs.new('b'); mb.resolution = .008; mb.render_resolution = .008
ob = bpy.data.objects.new('b', mb); bpy.context.scene.collection.objects.link(ob)
for x in [i / 6 * .1 - .05 for i in range(7)]: e = mb.elements.new(); e.co = (x, 0, .018); e.radius = .022
for sx in (-1, 1):
    for sy in (-1, 1): e = mb.elements.new(); e.co = (sx * .072, sy * .018, .022); e.radius = .03
bpy.context.view_layer.objects.active = ob; ob.select_set(True); bpy.ops.object.convert(target='MESH'); o = active(); finish(o, bm_)
dm = o.modifiers.new('d', 'DECIMATE'); dm.ratio = .5
o.name = 'boneToy'
if prev: preview(prev, target=(0, 0, .02), dist=.45, elev=40, az=20)
if out: export(out)
