// Holograms floating above each wall's title: the "ideal me" for that goal.
// lang = a fluent speaker (sound waves + words in that language, a language card), read = a thinker with glasses and books,
// run / swim / pull = an athlete in kit and in motion, money = an investor with coins, a coin stack and a growing chart,
// career = a professional with badge, briefcase and a presentation board, gen = a caped pioneer.
// Everything is built from primitives with one shared hologram shader (fresnel rim + scanlines + a sweeping band + flicker).
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

// Draw-call saver: under each joint, the plain meshes that share one material become a single mesh (they only ever move with
// that joint). keep = meshes the animation touches on their own (the cape's vertices), left as they are.
// The whole figure as one skinned mesh per material: every joint (group) is a bone, every part is rigidly bound to the joint
// it hangs from, so pose() keeps moving the joints exactly as before but the GPU draws the figure in 2-3 calls instead of ~30.
export function rigidSkin(root, keep = new Set(), take = null, ud = null) {
  root.updateMatrixWorld(true); const inv = root.matrixWorld.clone().invert(), parts = [];
  root.traverse(o => { if (o.isMesh && !o.isSkinnedMesh && !keep.has(o) && !Array.isArray(o.material) && o.geometry.index && (!take || take.has(o))) parts.push(o); });
  const bones = [], bi = new Map(), boneOf = o => { if (!bi.has(o)) { bi.set(o, bones.length); bones.push(o); } return bi.get(o); };
  const by = new Map(); for (const m of parts) (by.get(m.material) || by.set(m.material, []).get(m.material)).push(m);
  for (const [mat, list] of by) {
    const gs = list.map(m => { const g = m.geometry.clone().applyMatrix4(new THREE.Matrix4().multiplyMatrices(inv, m.matrixWorld));
      for (const k of Object.keys(g.attributes)) if (!['position', 'normal', 'uv'].includes(k)) g.deleteAttribute(k);
      const n = g.attributes.position.count, b = boneOf(m.parent), si = new Uint16Array(n * 4), sw = new Float32Array(n * 4);
      for (let i = 0; i < n; i++) { si[i * 4] = b; sw[i * 4] = 1; }
      g.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(si, 4)); g.setAttribute('skinWeight', new THREE.Float32BufferAttribute(sw, 4)); return g; });
    const merged = mergeGeometries(gs, false); gs.forEach(g => g.dispose()); if (!merged) continue;
    for (const m of list) { m.parent.remove(m); m.geometry.dispose(); }
    const sk = new THREE.SkinnedMesh(merged, mat); sk.frustumCulled = false; sk.userData.list = by; if (ud) Object.assign(sk.userData, ud); sk.castShadow = list[0].castShadow; sk.receiveShadow = list[0].receiveShadow; root.add(sk); sk.userData.pending = true;
  }
  // bind once all parts are collected, so every skinned mesh shares one bone list in the figure's own space
  const boneInv = bones.map(b => new THREE.Matrix4().multiplyMatrices(inv, b.matrixWorld).invert());
  for (const sk of root.children.filter(c => c.isSkinnedMesh && c.userData.pending)) { delete sk.userData.pending; delete sk.userData.list;
    sk.bind(new THREE.Skeleton(bones, boneInv.map(m => m.clone())), new THREE.Matrix4()); }
}
function mergeKids(root, keep = new Set()) {
  const parents = []; root.traverse(o => { if (!o.isMesh) parents.push(o); });
  for (const par of parents) {
    const by = new Map();
    for (const c of par.children) if (c.isMesh && !c.isSkinnedMesh && !c.children.length && !keep.has(c) && !Array.isArray(c.material) && c.geometry.index) (by.get(c.material) || by.set(c.material, []).get(c.material)).push(c);
    for (const [mat, list] of by) {
      if (list.length < 2) continue;
      const gs = list.map(c => { c.updateMatrix(); const g = c.geometry.clone().applyMatrix4(c.matrix); for (const k of Object.keys(g.attributes)) if (!['position', 'normal', 'uv'].includes(k)) g.deleteAttribute(k); return g; });
      const merged = mergeGeometries(gs, false); gs.forEach(g => g.dispose()); if (!merged) continue;
      for (const c of list) { par.remove(c); c.geometry.dispose(); }
      const one = new THREE.Mesh(merged, mat); one.renderOrder = list[0].renderOrder; par.add(one);
    }
  }
}

const U = { t: { value: 0 } };
const VS = `#include <common>
#include <skinning_pars_vertex>
varying vec3 vN; varying vec3 vV; varying float vY;
void main(){ vec3 objectNormal = normal; vec3 transformed = position;
  #include <skinbase_vertex>
  #include <skinnormal_vertex>
  #include <skinning_vertex>
  vec4 wp = modelMatrix * vec4(transformed,1.); vY = wp.y; vN = normalize(normalMatrix * objectNormal);
  vec4 mv = viewMatrix * wp; vV = normalize(-mv.xyz); gl_Position = projectionMatrix * mv; }`;
const FS = `uniform vec3 c; uniform float t; uniform float a; uniform float seed; varying vec3 vN; varying vec3 vV; varying float vY;
void main(){ float f = pow(1. - abs(dot(normalize(vN), normalize(vV))), 1.6);
  float scan = .62 + .38 * sin(vY * 95. - t * 5.);
  float band = smoothstep(.0, .06, abs(fract(vY * .9 - t * .35) - .5) - .44) * .9;
  float flick = .88 + .12 * sin(t * 37. + seed) * sin(t * 13.7 + seed * 2.);
  float al = (.38 + f * .62) * scan * flick + band * .3;
  gl_FragColor = vec4(mix(c * (.9 + band * .5), vec3(1.), f * .45), clamp(al, 0., 1.) * a); }`;
function holoMat(color, seed) {
  return new THREE.ShaderMaterial({ uniforms: { c: { value: new THREE.Color(color) }, t: U.t, a: { value: 1 }, seed: { value: seed } }, vertexShader: VS, fragmentShader: FS,
    transparent: true, depthWrite: false, blending: THREE.NormalBlending, side: THREE.FrontSide });
}
const add = (o, parent, x = 0, y = 0, z = 0) => { o.position.set(x, y, z); parent.add(o); return o; };
const cap = (r, len, m, parent, x = 0, y = 0, z = 0) => { const g = new THREE.CapsuleGeometry(r, len, 4, 10); g.translate(0, -len / 2 - r * .3, 0); return add(new THREE.Mesh(g, m), parent, x, y, z); };
const box = (w, h, d, m, parent, x = 0, y = 0, z = 0) => add(new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m), parent, x, y, z);
const ball = (r, m, parent, x = 0, y = 0, z = 0, seg = 10) => add(new THREE.Mesh(new THREE.SphereGeometry(r, seg, Math.max(6, seg - 2)), m), parent, x, y, z);
const ring = (r, tube, m, parent, x = 0, y = 0, z = 0, arc = Math.PI * 2) => add(new THREE.Mesh(new THREE.TorusGeometry(r, tube, 6, 24, arc), m), parent, x, y, z);
const grp = (parent, x = 0, y = 0, z = 0) => add(new THREE.Group(), parent, x, y, z);

// a jointed figure, ~0.95 tall, facing +z; m = body, hi = bright details (eyes, trims)
function figure(m, hi, opt = {}) {
  const R = {}; R.root = new THREE.Group(); R.body = grp(R.root); R.pelvis = grp(R.body, 0, .46, 0);
  const hips = new THREE.Mesh(new THREE.CapsuleGeometry(.052, .085, 4, 12), m); hips.rotation.z = Math.PI / 2; hips.scale.set(1, 1, .78); R.pelvis.add(hips);
  if (opt.shorts) { const sh = add(new THREE.Mesh(new THREE.CylinderGeometry(.1, .112, .1, 16, 1, true), m), R.pelvis, 0, -.04, 0); sh.scale.z = .8; ring(.1, .005, hi, R.pelvis, 0, -.088, 0).rotation.x = Math.PI / 2; }
  else box(.17, .012, .1, hi, R.pelvis, 0, .045, 0); // belt line
  R.spine = grp(R.pelvis, 0, .03, 0);
  const waist = add(new THREE.Mesh(new THREE.CapsuleGeometry(.066, .06, 4, 12), m), R.spine, 0, .075, 0); waist.scale.z = .74;
  const chest = add(new THREE.Mesh(new THREE.CapsuleGeometry(.086, .085, 4, 14), m), R.spine, 0, .2, 0); chest.scale.set(1.14, 1, .78);
  for (const s of [-1, 1]) ball(.036, m, R.spine, s * .118, .255, 0);
  if (opt.suit) { // lapels, shirt, tie
    for (const s of [-1, 1]) { const l = box(.016, .15, .006, hi, R.spine, s * .03, .19, .066); l.rotation.z = s * .32; }
    box(.03, .12, .004, m, R.spine, 0, .2, .068);
    const knot = box(.018, .018, .008, hi, R.spine, 0, .265, .072); knot.rotation.z = Math.PI / 4;
    const tie = box(.022, .1, .006, hi, R.spine, 0, .205, .071); tie.scale.x = .9;
    box(.12, .014, .1, hi, R.spine, 0, .3, 0); // collar
  }
  if (opt.tank) for (const s of [-1, 1]) { const st = box(.012, .1, .004, hi, R.spine, s * .05, .26, .064); st.rotation.z = -s * .2; }
  if (opt.badge) { const b = box(.035, .045, .004, hi, R.spine, -.045, .19, .072); ring(.05, .003, hi, R.spine, -.02, .26, .04).rotation.x = .6; R.badge = b; }
  if (opt.cape) { const g = new THREE.PlaneGeometry(.24, .46, 6, 10); g.translate(0, -.23, 0); R.cape = add(new THREE.Mesh(g, m), R.spine, 0, .29, -.07); R.cape.material = m.clone(); R.cape.material.side = THREE.DoubleSide; R.cape.material.uniforms.t = U.t; R.capeP = g.attributes.position.array.slice(); }
  R.neck = grp(R.spine, 0, .31, 0); cap(.026, .03, m, R.neck, 0, .045, 0);
  R.head = grp(R.neck, 0, .05, 0);
  const skull = ball(.066, m, R.head, 0, .07, -.004, 18); skull.scale.set(.92, 1.02, 1);
  const jaw = ball(.05, m, R.head, 0, .035, .015, 14); jaw.scale.set(.95, .8, .9);
  const nose = box(.012, .022, .016, m, R.head, 0, .058, .066); nose.rotation.x = -.25;
  for (const s of [-1, 1]) { ball(.014, m, R.head, s * .062, .06, 0, 8).scale.set(.5, 1, .8); R['eye' + s] = grp(R.head, s * .024, .072, .062); box(.016, .007, .004, hi, R['eye' + s]); box(.022, .005, .004, hi, R.head, s * .025, .088, .061).rotation.z = s * -.12; }
  R.mouth = grp(R.head, 0, .033, .058); box(.026, .005, .006, hi, R.mouth); // eyes + mouth hang on their own joints: blinking / talking scales the joint, so they skin too
  if (opt.cap) { const c = ball(.071, m, R.head, 0, .078, -.004, 16); c.scale.set(.96, .9, 1.02); }
  else { const hair = add(new THREE.Mesh(new THREE.SphereGeometry(.07, 16, 10, 0, Math.PI * 2, 0, Math.PI * .52), m), R.head, 0, .082, -.01); hair.rotation.x = -.25; hair.scale.set(.98, .9, 1.04); }
  if (opt.glasses) { for (const s of [-1, 1]) ring(.016, .0025, hi, R.head, s * .025, .072, .066); box(.012, .003, .003, hi, R.head, 0, .074, .068); }
  if (opt.goggles) { for (const s of [-1, 1]) ring(.017, .005, hi, R.head, s * .025, .072, .064); const st = ring(.069, .004, hi, R.head, 0, .072, -.004); st.rotation.x = Math.PI / 2; }
  if (opt.headband) { const hb = ring(.066, .008, hi, R.head, 0, .1, -.004); hb.rotation.x = Math.PI / 2 - .12; }
  const arm = s => { const sh = grp(R.spine, s * .122, .25, 0); cap(.028, .115, m, sh); const el = grp(sh, 0, -.165, 0); ball(.025, m, el); cap(.023, .105, m, el);
    const hand = grp(el, 0, -.15, 0); const palm = box(.04, .05, .02, m, hand, 0, -.012, 0);
    box(.036, .03, .018, m, hand, 0, -.045, .004).rotation.x = .25; const th = cap(.008, .02, m, hand, -s * .022, -.004, .01); th.rotation.z = -s * .6;
    if (opt.wrist) ring(.025, .006, hi, el, 0, -.128, 0).rotation.x = Math.PI / 2;
    return { sh, el, hand, palm }; };
  const leg = s => { const hip = grp(R.pelvis, s * .056, -.02, 0); cap(.038, .145, m, hip); const kn = grp(hip, 0, -.205, 0); ball(.031, m, kn); cap(.03, .15, m, kn);
    const shoe = add(new THREE.Mesh(new THREE.CapsuleGeometry(.026, .06, 4, 10), m), kn, 0, -.212, .028); shoe.rotation.x = Math.PI / 2; shoe.scale.set(1.05, 1, .7);
    box(.05, .006, .1, hi, kn, 0, -.232, .028); return { hip, kn }; };
  R.L = arm(1); R.R = arm(-1); R.LL = leg(1); R.LR = leg(-1);
  return R;
}
const ease = x => x * x * (3 - 2 * x);
const lerpN = (a, b, k) => (a ?? 0) + (b - (a ?? 0)) * k;
// pose: values in radians; missing keys = neutral
function pose(R, p) {
  R.pelvis.position.y = p.py ?? .46; R.spine.rotation.set(p.sp || 0, p.sy || 0, p.sz || 0);
  R.head.rotation.set(p.hx || 0, p.hy || 0, p.hz || 0);
  R.L.sh.rotation.set(p.lx || 0, p.ly || 0, p.lz ?? .08); R.L.el.rotation.x = p.lex || 0;
  R.R.sh.rotation.set(p.rx || 0, p.ry || 0, p.rz ?? -.08); R.R.el.rotation.x = p.rex || 0;
  R.LL.hip.rotation.set(p.lh || 0, 0, p.lhz || 0); R.LL.kn.rotation.x = p.lk || 0;
  R.LR.hip.rotation.set(p.rh || 0, 0, p.rhz || 0); R.LR.kn.rotation.x = p.rk || 0;
}
// floating word / emoji sprites
function glyphTex(txt, color, w = 256, h = 128, size = 64) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; const x = c.getContext('2d');
  x.font = `700 ${size}px "Hiragino Sans","Noto Sans CJK KR","Malgun Gothic",sans-serif`; x.textAlign = 'center'; x.textBaseline = 'middle';
  x.lineJoin = 'round'; x.lineWidth = 10; x.strokeStyle = 'rgba(8,47,73,.55)'; x.strokeText(txt, w / 2, h / 2 + 2); x.shadowColor = color; x.shadowBlur = 16; x.fillStyle = color; x.fillText(txt, w / 2, h / 2 + 2); x.shadowBlur = 0; x.fillStyle = '#ffffff'; x.globalAlpha = .5; x.fillText(txt, w / 2, h / 2 + 2);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}
function glyphs(parent, words, color, n = 3) {
  const list = []; const texs = words.map(w => glyphTex(w, color));
  for (let i = 0; i < n; i++) { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: texs[i % texs.length], transparent: true, depthWrite: false, opacity: 0 }));
    s.scale.set(.42, .21, 1); parent.add(s); list.push({ s, k: i / n, w: i }); }
  return { list, texs };
}
// a small holographic panel (language card, presentation board)
function panelTex(color, draw) { const c = document.createElement('canvas'); c.width = 256; c.height = 160; const x = c.getContext('2d');
  x.fillStyle = 'rgba(6,40,60,.35)'; x.fillRect(0, 0, 256, 160); x.strokeStyle = color; x.lineWidth = 5; x.strokeRect(6, 6, 244, 148);
  x.fillStyle = color; for (const [cx, cy] of [[6, 6], [250, 6], [6, 154], [250, 154]]) x.fillRect(cx - 6, cy - 6, 12, 12);
  draw(x); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; }
const LANG_WORDS = { jp: ['こんにちは', 'ありがとう', '日本語', 'よろしく!', 'がんばって'], cn: ['你好!', '谢谢', '中文', '加油!', '没问题'], en: ['Hello!', 'Nice to meet you', 'Let’s go!'] };

export function makeHolo(kind, g = {}) {
  const color = new THREE.Color(0x06b6d4).lerp(new THREE.Color(g.c || '#38bdf8'), .3);
  const css = '#' + color.getHexString(), hiC = color.clone().lerp(new THREE.Color(0xffffff), .55);
  const m = holoMat(color, Math.random() * 10), mDim = holoMat(color, Math.random() * 10), mHi = holoMat(hiC, Math.random() * 10);
  const fades = []; // [material, base opacity] — everything fades with show
  const basic = (op, c = color) => { const mm = new THREE.MeshBasicMaterial({ color: c, transparent: true, opacity: op, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }); fades.push([mm, op]); return mm; };
  const root = new THREE.Group();
  // projector base: rings, rotating tick ring, a band of text, a beam with rising dust, a scan ring sweeping up
  const ringM = basic(.7), ringA = add(new THREE.Mesh(new THREE.RingGeometry(.3, .34, 48), ringM), root); ringA.rotation.x = -Math.PI / 2;
  const ring2 = add(new THREE.Mesh(new THREE.RingGeometry(.2, .215, 40), basic(.7)), root); ring2.rotation.x = -Math.PI / 2;
  const ticks = grp(root, 0, .004, 0); const tickM = basic(.85, hiC);
  for (let i = 0; i < 36; i++) { const a = i / 36 * Math.PI * 2, tk = add(new THREE.Mesh(new THREE.BoxGeometry(.008, .004, i % 3 ? .02 : .035), tickM), ticks, Math.sin(a) * .375, 0, Math.cos(a) * .375); tk.rotation.y = a; }
  mergeKids(ticks); // 36 ticks, one draw
  const label = `FUTURE ME · 2027 · ${(g.n || '').toUpperCase()} · `;
  const bandTex = (() => { const c = document.createElement('canvas'); c.width = 1024; c.height = 48; const x = c.getContext('2d'); x.font = '700 30px "Segoe UI","Noto Sans KR",sans-serif'; x.fillStyle = '#ffffff'; x.textBaseline = 'middle';
    let px = 8; while (px < 1024) { x.fillText(label, px, 25); px += x.measureText(label).width; } const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; })();
  const bandM = new THREE.MeshBasicMaterial({ map: bandTex, color: hiC, transparent: true, opacity: .75, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }); fades.push([bandM, .75]);
  const band = add(new THREE.Mesh(new THREE.CylinderGeometry(.43, .43, .045, 64, 1, true), bandM), root, 0, .03, 0);
  const beamM = basic(.08), beam = add(new THREE.Mesh(new THREE.CylinderGeometry(.33, .2, 1.15, 28, 1, true), beamM), root, 0, .575, 0);
  const DUST = 36, dustG = new THREE.BufferGeometry(), dustP = new Float32Array(DUST * 3), dustS = [];
  for (let i = 0; i < DUST; i++) dustS.push([Math.random() * Math.PI * 2, .05 + Math.random() * .24, Math.random(), .15 + Math.random() * .25]);
  dustG.setAttribute('position', new THREE.BufferAttribute(dustP, 3));
  const dustM = new THREE.PointsMaterial({ color: hiC, size: .018, transparent: true, opacity: .8, blending: THREE.AdditiveBlending, depthWrite: false }); fades.push([dustM, .8]);
  root.add(new THREE.Points(dustG, dustM));
  const scanM = basic(.6, hiC), scanR = add(new THREE.Mesh(new THREE.TorusGeometry(.24, .0025, 4, 40), scanM), root); scanR.rotation.x = Math.PI / 2;

  const stage = grp(root, 0, .04, 0);
  const R = figure(m, mHi, { suit: kind === 'career' || kind === 'money', cap: kind === 'swim', goggles: kind === 'swim', glasses: kind === 'read', headband: kind === 'run',
    shorts: kind === 'run' || kind === 'pull', tank: kind === 'run' || kind === 'pull', wrist: kind === 'pull' || kind === 'run', badge: kind === 'career', cape: kind === 'gen' });
  rigidSkin(R.root, new Set([R.cape].filter(Boolean)));
  stage.add(R.root);
  const fx = grp(stage); let G = null; const X = {};
  const lang = /jp|일본/.test((g.id || '') + (g.n || '')) ? 'jp' : /cn|중국/.test((g.id || '') + (g.n || '')) ? 'cn' : 'en';
  const panel = (tex, w, h, parent, x, y, z) => { const pm = new THREE.MeshBasicMaterial({ map: tex, transparent: true, opacity: .9, depthWrite: false, side: THREE.DoubleSide }); fades.push([pm, .9]); return add(new THREE.Mesh(new THREE.PlaneGeometry(w, h), pm), parent, x, y, z); };
  // little particles that live in fx space: {mesh, v, life}
  const parts = (n, r, mat) => Array.from({ length: n }, () => ({ o: ball(r, mat, fx, 0, -9, 0, 6), v: new THREE.Vector3(), life: 0 }));
  const tmpV = new THREE.Vector3();

  if (kind === 'lang') {
    G = glyphs(fx, LANG_WORDS[lang], css, 3);
    // sound waves from the mouth
    X.waves = [0, 1, 2].map(i => { const w = ring(.04 + i * .03, .004, mHi, R.head, 0, .035, .07, Math.PI * .6); w.rotation.set(0, -Math.PI / 2, -Math.PI * .3); return w; });
    const big = lang === 'jp' ? '日本語' : lang === 'cn' ? '中文' : 'Language';
    X.card = panel(panelTex(css, x => { x.fillStyle = '#ffffff'; x.textAlign = 'center'; x.font = '800 58px "Hiragino Sans","Noto Sans CJK KR","Malgun Gothic",sans-serif'; x.fillText(big, 128, 78);
      x.font = '700 24px "Noto Sans KR","Malgun Gothic",sans-serif'; x.fillStyle = css; x.fillText(lang === 'jp' ? 'ペラペラ · FLUENT' : lang === 'cn' ? '流利 · FLUENT' : 'FLUENT', 128, 124); }), .3, .19, fx, -.36, .9, 0);
  } else if (kind === 'read') {
    const rock = box(.3, .24, .24, mDim, stage, 0, .12, -.02); rock.rotation.y = .1; ball(.07, mDim, stage, .17, .05, .06, 7).scale.set(1, .6, 1);
    G = glyphs(fx, ['?', '💡', '…', '!'], css, 3);
    X.books = [0, 1, 2].map(i => { const b = grp(fx); box(.12, .016, .09, m, b); box(.012, .02, .09, mHi, b, -.06, .004, 0); box(.11, .004, .085, mHi, b, .004, .009, 0); return b; });
    // an open book on the rock beside him
    const ob = grp(stage, .1, .245, .06); for (const s of [-1, 1]) { const pg = box(.07, .004, .09, mHi, ob, s * .036, .008, 0); pg.rotation.z = s * -.2; } X.openBook = ob;
    X.pages = [0, 1, 2, 3].map(() => { const p = add(new THREE.Mesh(new THREE.PlaneGeometry(.05, .065), mHi), fx); p.material = mHi; return p; });
  } else if (kind === 'run') {
    G = glyphs(fx, ['3 km', '5 km', '10 km', '🏁'], css, 1);
    X.track = Array.from({ length: 7 }, (_, i) => box(.02, .004, .11, mHi, stage, 0, .008, 0)); X.track.forEach((t, i) => t.userData.o = i / 7);
    for (const s of [-1, 1]) box(.006, .004, .9, mDim, stage, s * .17, .006, 0); // lane lines
    X.speed = Array.from({ length: 6 }, (_, i) => { const l = box(.006, .006, .22 + Math.random() * .15, mHi, fx, (Math.random() - .5) * .3, .3 + Math.random() * .6, -.35); l.userData.o = Math.random(); return l; });
  } else if (kind === 'swim') {
    X.water = new THREE.Mesh(new THREE.PlaneGeometry(1.25, .5, 32, 12), mDim); X.water.rotation.x = -Math.PI / 2; X.water.position.y = .25; stage.add(X.water);
    X.wpos = X.water.geometry.attributes.position.array.slice();
    for (const s of [-1, 1]) { const ln = box(1.25, .006, .01, mHi, stage, 0, .255, s * .25); ln.userData.lane = true; } // lane ropes
    X.drops = parts(14, .008, mHi); X.bubbles = parts(10, .01, mHi);
  } else if (kind === 'pull') {
    const bar = grp(stage, 0, 1.17, 0); const bg = new THREE.Mesh(new THREE.CylinderGeometry(.014, .014, .62, 10), m); bg.rotation.z = Math.PI / 2; bar.add(bg);
    for (const s of [-1, 1]) { const p = new THREE.Mesh(new THREE.CylinderGeometry(.016, .016, 1.17, 8), mDim); p.position.set(s * .31, -.585, 0); bar.add(p); box(.1, .012, .1, mDim, bar, s * .31, -1.165, 0); ring(.017, .004, mHi, bar, s * .2, 0, 0).rotation.y = Math.PI / 2; }
    box(.5, .01, .3, mDim, stage, 0, .005, .02); // mat
    G = glyphs(fx, ['1', '2', '3', '4', '5', '💪'], css, 1);
    X.chalk = parts(16, .007, mHi); X.lastTop = false;
  } else if (kind === 'money') {
    G = glyphs(fx, ['₩', '💰', '📈'], css, 2);
    X.bars = [0, 1, 2, 3].map(i => { const b = box(.07, 1, .07, m, stage, .3 + i * .095, 0, -.05); b.geometry.translate(0, .5, 0); return b; });
    box(.42, .006, .1, mHi, stage, .44, .004, -.05); // chart baseline
    X.trend = [0, 1, 2].map(() => box(.01, .01, .01, mHi, stage, 0, 0, -.05)); X.tip = add(new THREE.Mesh(new THREE.ConeGeometry(.018, .04, 8), mHi), stage);
    X.coins = [0, 1, 2, 3].map(() => { const c = new THREE.Mesh(new THREE.CylinderGeometry(.045, .045, .012, 18), m); c.rotation.x = Math.PI / 2; fx.add(c); return c; });
    X.stack = Array.from({ length: 8 }, (_, i) => { const c = add(new THREE.Mesh(new THREE.CylinderGeometry(.04, .04, .013, 16), i % 2 ? mHi : m), stage, -.24, .008 + i * .014, .08); return c; });
  } else if (kind === 'career') {
    const bc = box(.16, .11, .04, m, R.L.hand, 0, -.07, 0); bc.rotation.y = Math.PI / 2; const hdl = ring(.02, .004, mHi, R.L.hand, 0, -.012, 0, Math.PI); hdl.rotation.y = Math.PI / 2;
    box(.004, .1, .042, mHi, R.L.hand, 0, -.07, 0).rotation.y = Math.PI / 2; // briefcase seam
    const pts = [[-.1, 0], [.05, .1], [.12, .05], [.28, .26]].map(([x, y]) => new THREE.Vector3(x, y, 0));
    X.arrow = grp(stage, -.2, .98, .05);
    X.arrow.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts, false, 'catmullrom', 0), 30, .012, 6), mHi));
    const head = new THREE.Mesh(new THREE.ConeGeometry(.035, .08, 10), mHi); head.position.set(.29, .28, 0); head.rotation.z = -.75; X.arrow.add(head);
    X.board = panel(panelTex(css, x => { const hs = [40, 62, 54, 92, 118]; hs.forEach((h, i) => { x.fillStyle = i === 4 ? '#ffffff' : css; x.fillRect(34 + i * 40, 140 - h, 26, h); });
      x.strokeStyle = '#ffffff'; x.lineWidth = 4; x.beginPath(); hs.forEach((h, i) => { const px = 47 + i * 40, py = 128 - h; i ? x.lineTo(px, py) : x.moveTo(px, py); }); x.stroke();
      x.fillStyle = '#ffffff'; x.font = '700 20px "Segoe UI",sans-serif'; x.fillText('Q4 +38%', 150, 34); }), .3, .19, fx, .4, .7, -.05);
    X.board.rotation.y = -.35;
  } else G = glyphs(fx, ['⭐', '✨', '🔥'], css, 3);

  // burst: a shockwave ring at the base + sparkles shooting up (on a new note or a tap)
  const burstM = basic(0, hiC), burst = add(new THREE.Mesh(new THREE.RingGeometry(.3, .315, 48), burstM), root, 0, .02, 0); burst.rotation.x = -Math.PI / 2;
  const sparkM = holoMat(hiC, 3); const sparks = parts(18, .011, sparkM); sparks.forEach(p => { p.o.material = sparkM; });
  // signature move: sig = 0..1 over SIG seconds (0 = none); a new one every 18–35 s
  const SIG = 3.2; let sig = 0, sigT = 8 + Math.random() * 20, burstK = 0;
  function perform(big) { if (sig <= 0) sig = 1e-4; if (big) { burstK = 1e-4; local(R.pelvis, tmpV); for (let i = 0; i < 18; i++) spawn(sparks, tmpV.clone().add(new THREE.Vector3((Math.random() - .5) * .2, 0, (Math.random() - .5) * .2)), new THREE.Vector3((Math.random() - .5) * .5, .6 + Math.random() * .7, (Math.random() - .5) * .5), 1 + Math.random() * .5); } }
  if (kind === 'career') { X.trophy = grp(R.R.hand, 0, -.02, .02); const cup = new THREE.LatheGeometry([[0, 0], [.03, 0], [.012, .02], [.01, .05], [.04, .07], [.045, .12], [0, .12]].map(([x, y]) => new THREE.Vector2(x, y)), 16);
    add(new THREE.Mesh(cup, mHi), X.trophy, 0, -.01, 0).rotation.x = Math.PI; for (const sd of [-1, 1]) ring(.018, .004, mHi, X.trophy, sd * .045, -.08, 0, Math.PI).rotation.z = sd > 0 ? -Math.PI / 2 : Math.PI / 2; X.trophy.visible = false; }
  if (kind === 'run') { X.tape = add(new THREE.Mesh(new THREE.PlaneGeometry(.5, .025), mHi), stage, 0, .55, .6); X.tape.visible = false; for (const sd of [-1, 1]) { const po = box(.012, .6, .012, mDim, X.tape, sd * .25, -.27, 0); } }
  let flick = 0, last = 0;
  function spawn(P, at, vel, life) { const q = P.find(p => p.life <= 0); if (!q) return; q.o.position.copy(at); q.v.copy(vel); q.life = life; q.max = life; }
  function stepParts(P, dt, grav, a) { for (const p of P) { if (p.life <= 0) { p.o.visible = false; continue; } p.life -= dt; p.v.y -= grav * dt; p.o.position.addScaledVector(p.v, dt); p.o.visible = true; const s = Math.max(.01, p.life / p.max); p.o.scale.setScalar(.6 + s * .6); } }
  const local = (obj, v) => { obj.getWorldPosition(v); return fx.worldToLocal(v); };
  // static props on the stage (rock, bar, lane lines, mat, baseline): one mesh per material under each group. Anything the
  // tick moves, scales or hides on its own (X.*, particles, the cape) is kept as it is.
  { const keep = new Set(), put = v => { if (!v) return; if (Array.isArray(v)) v.forEach(put); else if (v.isObject3D) keep.add(v); else if (v.o) keep.add(v.o); };
    Object.values(X).forEach(put); put(sparks); if (R.cape) keep.add(R.cape); mergeKids(stage, keep); }

  function tick(t, dt, show) {
    U.t.value = t;
    const tt = t + (g.n || '').length * .7, a = show;
    for (const [mm, op] of fades) mm.opacity = op * a;
    m.uniforms.a.value = a; mDim.uniforms.a.value = a * .85; mHi.uniforms.a.value = a; if (R.cape) R.cape.material.uniforms.a.value = a;
    stage.position.y = .05 + Math.sin(tt * 1.3) * .03; ringA.scale.setScalar(1 + Math.sin(tt * 2) * .04); ring2.rotation.z = tt * .8; ticks.rotation.y = -tt * .25; band.rotation.y = tt * .18;
    ringM.opacity = (.55 + Math.sin(tt * 3.1) * .15) * a; beamM.opacity = (.07 + Math.sin(tt * 1.7) * .025) * a;
    for (let i = 0; i < DUST; i++) { const d = dustS[i]; d[2] = (d[2] + dt * d[3]) % 1; dustP[i * 3] = Math.cos(d[0] + tt * .3) * d[1] * (1 - d[2] * .35); dustP[i * 3 + 1] = .05 + d[2] * 1.1; dustP[i * 3 + 2] = Math.sin(d[0] + tt * .3) * d[1] * (1 - d[2] * .35); }
    dustG.attributes.position.needsUpdate = true;
    const sk = (tt * .4) % 1; scanR.position.y = .05 + sk * 1.05; scanR.scale.setScalar(1 - sk * .35); scanM.opacity = Math.sin(sk * Math.PI) * .32 * a;
    // rare glitch: a quick sideways jitter, like a real projector
    if ((flick -= dt) < 0) flick = 4 + Math.random() * 6; R.root.position.x = flick < .12 ? (Math.random() - .5) * .04 : 0;
    if ((last -= dt) < 0) { last = 2 + Math.random() * 3; } const blink = last < .12; R['eye1'].scale.y = R['eye-1'].scale.y = blink ? .2 : 1;
    // signature move timing
    if (sig <= 0 && (sigT -= dt) < 0) { sigT = 18 + Math.random() * 17; perform(false); }
    if (sig > 0) { sig += dt / SIG; if (sig >= 1) sig = 0; }
    const env = sig > 0 ? Math.sin(Math.min(1, sig) * Math.PI) : 0;
    if (burstK > 0) { burstK += dt * .9; burst.scale.setScalar(1 + burstK * 2.2); burstM.opacity = Math.max(0, 1 - burstK) * a; if (burstK >= 1) { burstK = 0; burstM.opacity = 0; } }
    stepParts(sparks, dt, .5, a); sparkM.uniforms.a.value = a;
    let p = {};
    if (kind === 'lang') {
      const talk = Math.sin(tt * 2.2);
      p = { rx: -.85 + talk * .3, rex: -1.25 - talk * .25, rz: -.25, lx: -.25, lex: -.5 + Math.sin(tt * 1.4) * .2, hx: Math.sin(tt * 3.3) * .07, hy: Math.sin(tt * .9) * .25, sp: -.03 };
      R.mouth.scale.y = 1 + Math.abs(Math.sin(tt * 14)) * 3.5;
      X.waves.forEach((w, i) => { const k = (tt * 1.4 + i / 3) % 1; w.scale.setScalar(.6 + k * 1.1); });
      mHi.uniforms.a.value = a;
      X.card.position.y = .9 + Math.sin(tt * 1.1) * .03; X.card.rotation.y = .35 + Math.sin(tt * .6) * .15;
    } else if (kind === 'read') {
      const br = Math.sin(tt * 1.1) * .02;
      p = { py: .27, sp: .5 + br, hx: .32, hy: -.15, lh: -1.45, rh: -1.45, lk: 1.45, rk: 1.45, lhz: .12, rhz: -.08,
        rx: -1.25, ry: .35, rz: .25, rex: -2.25, lx: -.95, lz: .15, lex: -.45 };
      X.books.forEach((b, i) => { const a2 = tt * .6 + i * 2.1; b.position.set(Math.cos(a2) * .38, .78 + Math.sin(a2 * 1.3) * .06, Math.sin(a2) * .26); b.rotation.set(.3, -a2, Math.sin(a2) * .3); });
      X.pages.forEach((pg, i) => { const k = (tt * .12 + i / 4) % 1, a2 = i * 1.7 + k * 4; pg.position.set(Math.cos(a2) * (.18 + k * .2), .35 + k * .75, Math.sin(a2) * (.15 + k * .15)); pg.rotation.set(Math.sin(tt * 2 + i) * .8, a2, Math.cos(tt * 1.7 + i) * .6); pg.scale.setScalar(Math.sin(k * Math.PI)); });
    } else if (kind === 'run') {
      const w = tt * 8.5, s = Math.sin(w), c = Math.cos(w);
      p = { py: .45 + Math.abs(c) * .035, sp: .18, hx: -.1, lh: -s * .85, rh: s * .85, lk: .25 + Math.max(0, s) * 1.35, rk: .25 + Math.max(0, -s) * 1.35, lx: s * .9, rx: -s * .9, lex: -1.45, rex: -1.45, lz: .12, rz: -.12 };
      X.track.forEach(tr => { const k = (tr.userData.o + tt * .9) % 1; tr.position.z = .45 - k * .9; tr.scale.setScalar(Math.sin(k * Math.PI)); });
      X.speed.forEach(l => { const k = (l.userData.o + tt * 1.6) % 1; l.position.z = -.15 - k * .45; l.scale.set(1, 1, 1 - k * .7); l.visible = k < .9; });
    } else if (kind === 'swim') {
      const w = tt * 3.2;
      R.root.rotation.y = Math.PI / 2; R.body.rotation.set(Math.PI / 2 - .08, 0, Math.sin(w) * .35); R.body.position.set(0, .3, -.42);
      p = { lx: w % (Math.PI * 2), rx: (w + Math.PI) % (Math.PI * 2), lex: -.25, rex: -.25, lh: Math.sin(tt * 11) * .3, rh: -Math.sin(tt * 11) * .3, lk: .15, rk: .15, hy: Math.sin(w) > .85 ? .9 : 0 };
      const a3 = X.water.geometry.attributes.position.array; for (let i = 0; i < a3.length; i += 3) a3[i + 2] = Math.sin(X.wpos[i] * 9 + tt * 4) * .015 + Math.cos(X.wpos[i + 1] * 11 - tt * 3) * .012;
      X.water.geometry.attributes.position.needsUpdate = true;
      // splashes where a hand enters the water, bubbles off the face
      if (Math.random() < dt * 14) { const hnd = Math.random() < .5 ? R.L.hand : R.R.hand; local(hnd, tmpV); if (tmpV.y < .34) spawn(X.drops, tmpV.setY(.27), new THREE.Vector3((Math.random() - .5) * .3, .35 + Math.random() * .3, (Math.random() - .5) * .3), .45); }
      if (Math.random() < dt * 4) { local(R.head, tmpV); spawn(X.bubbles, tmpV.add(new THREE.Vector3(0, -.02, 0)), new THREE.Vector3((Math.random() - .5) * .05, .12, (Math.random() - .5) * .05), 1.1); }
      stepParts(X.drops, dt, 1.6, a); stepParts(X.bubbles, dt, -.05, a);
    } else if (kind === 'pull') {
      const k = ease((Math.sin(tt * 1.9) + 1) / 2);
      R.body.position.y = .115 + k * .27;
      p = { lx: -3.0 + k * 1.05, rx: -3.0 + k * 1.05, lz: .3 + k * .25, rz: -.3 - k * .25, lex: -k * 2.0, rex: -k * 2.0, sp: -.06, hx: -.15 - k * .1, lh: -.35, rh: -.35, lk: .85, rk: .85 };
      if (G) { const n = Math.floor((tt * 1.9 + Math.PI / 2) / (Math.PI * 2)); const tex = G.texs[((n % 6) + 6) % 6]; if (G.list[0].s.material.map !== tex) { G.list[0].s.material.map = tex; G.list[0].k = 0; } }
      const top = k > .96; if (top && !X.lastTop) for (const hnd of [R.L.hand, R.R.hand]) for (let i = 0; i < 4; i++) { local(hnd, tmpV); spawn(X.chalk, tmpV, new THREE.Vector3((Math.random() - .5) * .12, Math.random() * .05, (Math.random() - .5) * .12), .9); }
      X.lastTop = top; stepParts(X.chalk, dt, .25, a);
    } else if (kind === 'money') {
      p = { lx: -.15, lz: .55, lex: -1.7, rx: -.95, rex: -.75, rz: -.12, hx: -.05, hy: Math.sin(tt * .7) * .2 };
      const grow = (tt * .25) % 1, gk = ease(Math.min(1, grow * 1.6)); X.bars.forEach((b, i) => { b.scale.y = .08 + gk * (.12 + i * .1); });
      // trend line across the bar tops, with an arrow tip
      const tops = X.bars.map(b => new THREE.Vector3(b.position.x, b.scale.y + .03, -.05));
      X.trend.forEach((sg, i) => { const p0 = tops[i], p1 = tops[i + 1], mid = p0.clone().add(p1).multiplyScalar(.5), len = p0.distanceTo(p1); sg.position.copy(mid); sg.scale.set(len / .01, .6, .6); sg.rotation.set(0, 0, Math.atan2(p1.y - p0.y, p1.x - p0.x)); });
      X.tip.position.copy(tops[3]).add(new THREE.Vector3(.015, .02, 0)); X.tip.rotation.z = -Math.atan2(tops[3].x - tops[2].x, tops[3].y - tops[2].y) + .2;
      X.coins.forEach((c, i) => { const k = (tt * .45 + i / 4) % 1; local(R.R.hand, c.position); c.position.y += .04 + k * .32; c.position.x += Math.sin(k * 6 + i) * .04; c.rotation.z = tt * 5 + i; c.scale.setScalar(Math.sin(k * Math.PI) * .7); });
      const nStack = 2 + Math.floor(gk * 6); X.stack.forEach((c, i) => c.visible = i < nStack);
    } else if (kind === 'career') {
      const pt = (Math.sin(tt * 1.2) + 1) / 2;
      p = { rx: -2.3 - pt * .25, rz: -.35, rex: -.15, lx: -.1, lz: .1, lex: -.2, hx: -.18, hy: -.3, sp: -.04 };
      X.arrow.position.y = .98 + Math.sin(tt * 1.6) * .03; X.arrow.scale.setScalar(.75 + pt * .2); X.arrow.scale.x *= -1;
      X.board.position.y = .7 + Math.sin(tt * 1.3 + 1) * .025;
    } else {
      const ch = Math.sin(tt * 2.6);
      p = { lx: -2.7 + ch * .25, rx: -2.7 - ch * .25, lz: .45, rz: -.45, lex: -.2, rex: -.2, hx: -.25, py: .46 + Math.max(0, ch) * .04 };
      if (R.cape) { const ca = R.cape.geometry.attributes.position.array; for (let i = 0; i < ca.length; i += 3) { const y = -R.capeP[i + 1]; ca[i + 2] = -Math.pow(y, 1.4) * .5 - Math.sin(tt * 4 + y * 9 + R.capeP[i] * 6) * .03 * y * 3; }
        R.cape.geometry.attributes.position.needsUpdate = true; R.cape.geometry.computeVertexNormals(); }
    }
    if (env > 0) {
      if (kind === 'lang') { Object.assign(p, { sp: .55 * env, hx: .25 * env, rx: lerpN(p.rx, -.4, env), lx: lerpN(p.lx, -.4, env), rex: lerpN(p.rex, -.3, env), lex: lerpN(p.lex, -.3, env) }); if (G && Math.random() < dt * 6) { const o = G.list[Math.floor(Math.random() * G.list.length)]; if (o.k > .6) o.k = 0; } }
      else if (kind === 'read') { Object.assign(p, { hx: lerpN(p.hx, -.35, env), sp: lerpN(p.sp, .1, env), rx: lerpN(p.rx, -2.9, env), rex: lerpN(p.rex, -.1, env), rz: lerpN(p.rz, -.2, env) }); if (G) { const o = G.list[0]; o.s.material.map = G.texs[1]; o.k = Math.min(o.k, .5); } }
      else if (kind === 'run') { const w = tt * 14; Object.assign(p, { sp: .3, lh: -Math.sin(w) * 1.05, rh: Math.sin(w) * 1.05, lx: Math.sin(w) * 1.2, rx: -Math.sin(w) * 1.2 }); X.tape.visible = true; X.tape.position.z = .6 - sig * 1.2; X.tape.scale.x = sig > .5 ? .4 : 1; }
      else if (kind === 'swim') { X.water.position.y = .25 - env * .02; if (Math.random() < dt * 30) { local(Math.random() < .5 ? R.L.hand : R.R.hand, tmpV); spawn(X.drops, tmpV.setY(.27), new THREE.Vector3((Math.random() - .5) * .5, .5 + Math.random() * .4, (Math.random() - .5) * .5), .5); } }
      else if (kind === 'pull') { R.body.position.y += env * .16; Object.assign(p, { lex: lerpN(p.lex, -.2, env), rex: lerpN(p.rex, -.2, env), lx: lerpN(p.lx, -.4, env), rx: lerpN(p.rx, -.4, env), lz: lerpN(p.lz, .9, env), rz: lerpN(p.rz, -.9, env), hx: -.25 }); }
      else if (kind === 'money') { Object.assign(p, { rx: lerpN(p.rx, -2.8, env), rex: -.2, lx: lerpN(p.lx, -2.8, env), lz: .3, lex: -.2 }); if (Math.random() < dt * 10) { local(R.head, tmpV); spawn(sparks, tmpV.add(new THREE.Vector3(0, .1, 0)), new THREE.Vector3((Math.random() - .5) * .8, .5 + Math.random() * .4, (Math.random() - .5) * .8), 1.2); } }
      else if (kind === 'career') { Object.assign(p, { rx: lerpN(p.rx, -2.95, env), rz: lerpN(p.rz, -.1, env), rex: -.05, hx: -.3 }); X.trophy.visible = env > .15; }
      else { stage.position.y += env * .22; Object.assign(p, { lx: -3.0, rx: -3.0, lz: .15, rz: -.15, lh: -.4 * env, lk: .9 * env }); }
    } else { if (X.trophy) X.trophy.visible = false; if (X.tape) X.tape.visible = false; }
    pose(R, p);
    // drifting words / symbols
    if (G) for (const o of G.list) {
      o.k += dt * (kind === 'pull' ? .55 : .32); if (o.k > 1) { o.k -= 1; o.w = (o.w + G.list.length) % G.texs.length; if (kind !== 'pull') o.s.material.map = G.texs[o.w]; }
      local(R.head, o.s.position);
      const side = kind === 'lang' ? 1 : 0;
      o.s.position.x += side * (.1 + o.k * .34) + (kind === 'lang' ? 0 : Math.sin(o.k * 5 + o.w) * .2); o.s.position.y += (kind === 'lang' ? .02 + o.k * .07 : .08 + o.k * .12); o.s.position.z += .06 + (kind === 'lang' ? o.k * .08 : 0);
      o.s.material.opacity = Math.sin(o.k * Math.PI) * a * .95; const sc = kind === 'lang' ? .26 : .18; o.s.scale.set(sc * (.8 + o.k * .3), sc * .5 * (.8 + o.k * .3), 1);
    }
  }
  return { root, hit: stage, tick, kind, cheer: () => perform(true), perform: () => perform(true) };
}
