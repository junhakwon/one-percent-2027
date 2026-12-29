# remaining office props, one GLB of named nodes. Every node is modelled in the LOCAL space of the page group it joins, with its
# origin at that group's origin, and keeps the old primitive's faces where something sits on them (screen, keypad, photo, hatch, mug).
#   monitor (desk) · kbCase (keyboard group) · mug (mug) · mugHandle (mug) · phoneBase / phoneCradle (phone) · phoneKeys (keypad group)
#   handset (handset) · photoFrame (frame tilt group) · stationBody (station) · stationHatch (hatch group)
#   wallFrame / skirting / crown / pillar (geometry swapped into the 8 walls' meshes, centred, front = -z)
# usage: blender -b --factory-startup -P props.py -- <out.glb> [preview.png]
import bpy, math, sys, os
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import lib
from lib import box, cyl, mat
from sculpt import Part

out, prev = lib.args(); lib.reset(); lib._mats.clear()

def node(name, objs):
    bpy.ops.object.select_all(action='DESELECT')
    for o in objs: o.select_set(True)
    bpy.context.view_layer.objects.active = objs[0]
    bpy.ops.object.convert(target='MESH')
    bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
    if len(objs) > 1: bpy.ops.object.join()
    o = bpy.context.view_layer.objects.active; o.name = name; o.data.name = name; return o
def fresh(): return set(bpy.data.objects)
def since(s): return [o for o in bpy.data.objects if o not in s]

# ---------------- monitor (desk space; screen plane stays at z -.625, .92 x .52 centred y 1.16)
s = fresh(); blk = mat('monitor', '#111318', .35); gry = mat('monitorLogo', '#4b5563', .4)
box((.24, .014, .17), (0, .782, -.715), blk, bevel=.007)                 # foot
box((.05, .34, .034), (0, .95, -.708), blk, bevel=.012)                  # neck
box((1.0, .6, .032), (0, 1.16, -.651), blk, bevel=.012)                  # panel (front z -.635)
box((.62, .38, .03), (0, 1.14, -.68), blk, bevel=.014)                   # rear housing
for (sx, sy, x, y) in ((1.0, .04, 0, 1.44), (1.0, .04, 0, .88), (.04, .52, -.48, 1.16), (.04, .52, .48, 1.16)):
    box((sx, sy, .012), (x, y, -.629), blk, bevel=.004)                  # bezel lip, flush with the screen
box((.04, .006, .003), (0, .885, -.6225), gry)
node('monitor', since(s))

# ---------------- keyboard case (keyboard group: case top at y .014, key plate .0125..0165)
s = fresh(); box((.46, .014, .158), (0, .007, 0), mat('kbCase', '#1f2430', .45, .2), bevel=.004)
for x in (-.2, .2): box((.03, .004, .012), (x, .001, -.07), mat('kbFoot', '#111111', .9))
node('kbCase', since(s))

# ---------------- mug (mug space: outer r .045 bottom -> .05 top, y -.055..+.055, handle on +x; the coffee disc r .043 rides inside)
s = fresh(); white = mat('mug', '#ffffff', .3)
prof = [(0, -.055), (.041, -.055), (.0445, -.052), (.0453, -.044), (.0497, .05), (.0499, .054), (.0482, .0556), (.0466, .054), (.0462, .05), (.0418, -.044), (.036, -.0465), (0, -.0465)]
lib.lathe('mugBody', prof, white, steps=40)
H = Part()
for i in range(15):
    a = -math.pi / 2 + math.pi * i / 14; H.ball((.049 + .03 * math.cos(a), -.002 + .032 * math.sin(a), 0), .0082)
H.build('mugHandle_', 'mug', '#ffffff', res=.0025, faces=500, rough=.3)
node('mug', since(s))

# ---------------- desk phone
s = fresh(); P = Part().rbox((0, .0225, 0), (.13, .0225, .105), .012); P.ell((.045, .04, 0), (.08, .02, .1))
P.build('phoneBase_', 'phone', '#1f2937', res=.004, faces=1200, rough=.35); node('phoneBase', since(s))
s = fresh(); C = Part().rbox((-.085, .055, 0), (.0375, .015, .105), .01)
for z in (-.08, .08): C.ell((-.085, .075, z), (.03, .014, .018))        # cradle hooks
C.build('phoneCradle_', 'phoneCradle', '#111827', res=.003, faces=900, rough=.35); node('phoneCradle', since(s))
s = fresh(); Part().rbox((0, 0, 0), (.075, .015, .095), .007).build('phoneKeys_', 'phone', '#1f2937', res=.003, faces=500, rough=.35); node('phoneKeys', since(s))
s = fresh(); Hs = Part().seg((-.075, .002, 0), (.075, .002, 0), .017, .017)
for sx in (-1, 1): Hs.ell((sx * .09, -.013, 0), (.031, .026, .033))
Hs.ell((0, .012, 0), (.07, .01, .016))
Hs.build('handset_', 'phone', '#1f2937', res=.003, faces=1200, rough=.35); node('handset', since(s))

# ---------------- photo frame (tilt group: photo .13 x .2019 plane at z .009, centre y .11595)
s = fresh(); wd = mat('photoFrame', '#6b4423', .5); fw, fh = .13, .13 * 497 / 320; cy = (fh + .03) / 2
box((fw + .002, fh + .002, .006), (0, cy, -.001), mat('photoBack', '#3f2a17', .7))
for (sx, sy, x, y) in ((fw + .03, .015, 0, cy + fh / 2 + .0075), (fw + .03, .015, 0, cy - fh / 2 - .0075), (.015, fh, -(fw / 2 + .0075), cy), (.015, fh, fw / 2 + .0075, cy)):
    box((sx, sy, .02), (x, y, .006), wd, bevel=.0045, bseg=3)
node('photoFrame', since(s))

# ---------------- pneumatic station (station: x +-.22, z +-.21, y 0..1.02; hatch opening x -.17..+.17, y .43..81 on the front; socket on +x)
s = fresh(); st = mat('station', '#aeb8c4', .35, .5); dk = mat('stationDark', '#374151', .5, .3)
box((.44, .97, .42), (0, .535, 0), st, bevel=.016, bseg=4)
box((.41, .05, .39), (0, .025, 0), dk, bevel=.006)                      # recessed plinth
box((.46, .035, .44), (0, 1.0375, 0), st, bevel=.012)                   # top cap
cyl(.08, .02, (0, 1.063, 0), dk, verts=32, bevel=.004)                  # lamp seat
for (sx, sy, x, y) in ((.38, .02, 0, .82), (.38, .02, 0, .42), (.02, .42, -.18, .62), (.02, .42, .18, .62)):
    box((sx, sy, .012), (x, y, .214), dk, bevel=.004)                   # hatch bezel
for i in range(6): box((.004, .012, .26), (-.221, .25 + i * .03, 0), dk)  # side vents (-x face)
box((.16, .05, .004), (0, .3, .211), mat('stationPlate', '#e5e7eb', .4, .3), bevel=.002)   # nameplate
node('stationBody', since(s))
s = fresh(); box((.34, .38, .022), (.17, 0, 0), mat('stationHatch', '#c9ced4', .45, .35), bevel=.006)
box((.022, .11, .022), (.3, 0, .03), dk, bevel=.008)
for y in (-.045, .045): box((.016, .016, .02), (.3, y, .016), dk, bevel=.004)
node('stationHatch', since(s))

# ---------------- wall trims (centred meshes; front = -z, the board floats 4.5cm in front of the frame)
BW, BH = 6.0, 2.66; FW, FH = BW + .16, BH + .16; SIDE = 2 * 8.2 * math.tan(math.pi / 8)
s = fresh(); fr = mat('wallFrame', '#8a5a2b', .7)
for (sx, sy, x, y) in ((FW, .08, 0, FH / 2 - .04), (FW, .08, 0, -FH / 2 + .04), (.08, FH - .16, -FW / 2 + .04, 0), (.08, FH - .16, FW / 2 - .04, 0)):
    box((sx, sy, .06), (x, y, 0), fr, bevel=.012, bseg=3)
for (sx, sy, x, y) in ((BW + .05, .028, 0, BH / 2 + .014), (BW + .05, .028, 0, -BH / 2 - .014), (.028, BH, -BW / 2 - .014, 0), (.028, BH, BW / 2 + .014, 0)):
    box((sx, sy, .016), (x, y, -.034), fr, bevel=.007, bseg=3)          # inner lip round the cork
box((BW, BH, .01), (0, 0, .02), fr)                                      # back panel (never see the wall through a gap)
node('wallFrame', since(s))
s = fresh(); sk = mat('trim', '#888888', .6)
box((SIDE, .2, .03), (0, 0, .01), sk, bevel=.004)
box((SIDE, .026, .026), (0, .087, -.007), sk, bevel=.011, bseg=4)       # rounded top bead
box((SIDE, .022, .036), (0, -.089, -.003), sk, bevel=.006)              # toe
node('skirting', since(s))
s = fresh()
box((SIDE, .08, .026), (0, 0, .007), sk, bevel=.004)
box((SIDE, .022, .032), (0, -.03, -.006), sk, bevel=.01, bseg=4)
box((SIDE, .016, .03), (0, .032, -.005), sk, bevel=.006)
node('crown', since(s))

# ---------------- corner pillar (centred on its middle, H 3.6): plinth, stepped base, shaft, flared capital
Hh = 3.6; s = fresh()
pp = [(0, 0), (.215, 0), (.215, .09), (.2, .105), (.2, .125), (.185, .14), (.176, .165), (.168, .2), (.165, Hh - .32), (.17, Hh - .26), (.184, Hh - .21), (.198, Hh - .16), (.206, Hh - .12), (.206, Hh), (0, Hh)]
lib.lathe('pillar_', [(r, y - Hh / 2) for r, y in pp], mat('pillar', '#e7e1d6', .8), steps=40)
node('pillar', since(s))

# ---------------- intern laptop (intern desk space; base top at y .758) + lid (lid group: screen plane at z .001)
s = fresh(); al = mat('laptop', '#9ca3af', .3, .6); kd = mat('laptopKeys', '#374151', .5, .2)
box((.36, .012, .25), (0, .752, .06), al, bevel=.004)
box((.3, .0015, .1), (0, .7585, .025), kd)                                # keyboard well
for r in range(5):
    for c in range(12): box((.02, .0012, .016), (-.132 + c * .024, .7595, -.012 + r * .019), mat('laptopCap', '#1f2937', .5))
box((.1, .0012, .062), (0, .7585, .14), mat('laptopPad', '#a3aab4', .35, .5), bevel=.002)
node('laptopBase', since(s))
s = fresh(); box((.36, .24, .01), (0, .12, -.006), al, bevel=.004); box((.35, .23, .002), (0, .12, -.0003), mat('laptopBezel', '#111827', .4))
node('laptopLid', since(s))

# ---------------- cactus in a terracotta pot (intern desk space; pot at (-.45, .745..815, -.18))
s = fresh(); px, pz = -.45, -.18
pot = lib.lathe('pot_', [(0, .745), (.036, .745), (.04, .75), (.044, .8), (.05, .802), (.05, .82), (.046, .822), (.043, .81), (0, .81)], mat('pot', '#b45309', .8), steps=32)
pot.location = (px, -pz, 0)
cyl(.041, .006, (px, .808, pz), mat('soil', '#3f2a17', 1), verts=24)
C = Part().seg((px, .8, pz), (px, .935, pz), .026, .022)
C.seg((px + .02, .855, pz), (px + .05, .86, pz), .011, .011).seg((px + .05, .86, pz), (px + .052, .895, pz), .011, .01)
C.seg((px - .02, .835, pz), (px - .045, .84, pz), .01, .01).seg((px - .045, .84, pz), (px - .047, .87, pz), .01, .009)
C.build('cactus_', 'cactus', '#15803d', res=.0025, faces=1600, rough=.7)
Part().ball((px, .94, pz), .011).ball((px + .006, .945, pz + .004), .008).build('cactusFlower_', 'cactusFlower', '#f472b6', res=.002, faces=200, rough=.6)
node('cactus', since(s))

# ---------------- intern's thermos (intern desk space; old can r .03 at (-.42, .745..875, .12))
s = fresh(); tx, tz = -.42, .12
t = lib.lathe('thermos_', [(0, .745), (.027, .745), (.03, .75), (.03, .835), (.027, .845), (.026, .85), (0, .85)], mat('thermos', '#22c55e', .3, .5), steps=32); t.location = (tx, -tz, 0)
c = lib.lathe('thermosCap_', [(0, .849), (.028, .849), (.029, .853), (.029, .872), (.026, .876), (0, .876)], mat('thermosCap', '#e5e7eb', .35, .4), steps=32); c.location = (tx, -tz, 0)
for i in range(16):
    a = i / 16 * math.tau; box((.003, .02, .003), (tx + math.cos(a) * .0292, .8625, tz + math.sin(a) * .0292), mat('thermosCap', '#e5e7eb', .35, .4))   # grip ribs
node('thermos', since(s))

# ---------------- bookcase shell (bookStand space: SW .9, SH 1.15, SD .3, T .03; shelves at y .43 / .8, back at z -.144)
s = fresh(); wd = mat('bookcase', '#6b4423', .55); wd2 = mat('bookcaseDark', '#4a2e16', .7); SW, SHh, SD, T = .9, 1.15, .3, .03
for sx in (-1, 1): box((T, SHh, SD), (sx * (SW - T) / 2, SHh / 2, 0), wd, bevel=.006)
box((SW, T, SD), (0, SHh - T / 2, 0), wd, bevel=.006)
box((SW + .04, .025, SD + .03), (0, SHh + .0125, .005), wd, bevel=.008)     # overhanging top
box((SW - 2 * T, .05, .012), (0, .035, SD / 2 - .012), wd2, bevel=.003)     # recessed kick board
box((SW - 2 * T, .03, SD - .02), (0, .045, 0), wd2, bevel=.003)             # bottom board (books stand on y .06)
box((SW - 2 * T, SHh - .06, .012), (0, SHh / 2, -SD / 2 + .006), wd2)
for y in (.43, .8): box((SW - 2 * T, .025, SD - .02), (0, y, .005), wd, bevel=.004)
for sx in (-1, 1): box((.012, .02, .012), (sx * .41, .002, .12), wd2)
node('bookcase', since(s))

lib.export(out)
if prev: lib.preview(prev, target=(0, .6, 1.0), dist=2.6, elev=12, az=20)
