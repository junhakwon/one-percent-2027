# stainless dog bowl: wide anti-tip base flaring up to a rolled lip (water surface stays in three.js, it is transparent)
import bpy, math, sys, os
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from lib import *
out, prev = args(); reset()
st = mat('bowlSteel', '#cbd5e1', .22, .9); ring = mat('bowlRubber', '#334155', .8)
# outer profile up and over the lip, then the inside back down to the floor of the bowl (origin = floor level centre)
lathe('bowl', [(.0, .004), (.135, .004), (.14, .012), (.125, .03), (.112, .058), (.114, .066), (.105, .064), (.088, .03), (.08, .012), (.0, .012)], st, steps=48)
bpy.ops.mesh.primitive_torus_add(major_segments=48, minor_segments=8, major_radius=.133, minor_radius=.007, location=(0, 0, .006)); finish(active(), ring)
join_all('dogBowl')
if prev: preview(prev, target=(0, 0, .03), dist=.6, elev=35, az=20)
if out: export(out)
