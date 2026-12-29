# office waste bin: perforated steel can (rows of round holes), rolled rim, crumpled drafts inside + one that missed
import bpy, bmesh, math, sys, os
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from lib import *
out, prev = args(); reset()
steel = mat('binSteel', '#6b7280', .45, .55); rimM = mat('binRim', '#9ca3af', .3, .7); dark = mat('binBase', '#4b5563', .6, .3); paper = mat('paper', '#f8fafc', .95)
# shell: an open tapered tube, then punch a grid of holes by deleting faces in a checker of small quads
H, R0, R1, NS, NR = .38, .13, .17, 48, 14
bm = bmesh.new()
rings = [[bm.verts.new(((R0 + (R1 - R0) * j / NR) * math.cos(i / NS * math.tau), (R0 + (R1 - R0) * j / NR) * math.sin(i / NS * math.tau), H * j / NR)) for i in range(NS)] for j in range(NR + 1)]
for j in range(NR):
    for i in range(NS):
        if 2 <= j <= NR - 2 and (i + j) % 2 == 0: continue  # a hole
        bm.faces.new((rings[j][i], rings[j][(i + 1) % NS], rings[j + 1][(i + 1) % NS], rings[j + 1][i]))
me = bpy.data.meshes.new('bin'); bm.to_mesh(me); bm.free(); o = bpy.data.objects.new('bin', me); bpy.context.scene.collection.objects.link(o)
sol = o.modifiers.new('sol', 'SOLIDIFY'); sol.thickness = .006; finish(o, steel)
bpy.ops.mesh.primitive_torus_add(major_segments=48, minor_segments=8, major_radius=R1, minor_radius=.012, location=(0, 0, H)); finish(active(), rimM)
bpy.ops.mesh.primitive_torus_add(major_segments=48, minor_segments=6, major_radius=R0, minor_radius=.01, location=(0, 0, .01)); finish(active(), rimM)
bpy.ops.mesh.primitive_cylinder_add(vertices=48, radius=R0, depth=.01, location=(0, 0, .005)); finish(active(), dark)
for k, (x, y, z, r) in enumerate([(0, 0, .3, .065), (.06, -.05, .36, .06), (-.06, .04, .34, .062), (.02, .02, .41, .055), (-.02, -.06, .24, .06)]): crumple((x, y, z), r, paper, k)
crumple((.28, -.12, .05), .055, paper, 9)  # the one that missed
join_all('wasteBin')
if prev: preview(prev, target=(.1, 0, .2), dist=1.3, elev=30, az=30)
if out: export(out)
