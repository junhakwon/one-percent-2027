// Holograms floating above each wall's title: the "ideal me" for that goal.
// lang = a fluent speaker (words in that language drift out), read = a thinker, run / swim / pull = an athlete in motion,
// money = an investor with a growing chart, career = a professional pointing at a rising arrow, gen = a cheering pioneer.
// Everything is built from primitives with one shared hologram shader (fresnel rim + scanlines + flicker).
import * as THREE from 'three';

const U = { t: { value: 0 } };
const VS = `varying vec3 vN; varying vec3 vV; varying float vY;
void main(){ vec4 wp = modelMatrix * vec4(position,1.); vY = wp.y; vN = normalize(normalMatrix * normal);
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
const cap = (r, len, m, parent, x = 0, y = 0, z = 0) => { const g = new THREE.CapsuleGeometry(r, len, 4, 10); g.translate(0, -len / 2 - r * .3, 0); const o = new THREE.Mesh(g, m); o.position.set(x, y, z); parent.add(o); return o; };
const box = (w, h, d, m, parent, x = 0, y = 0, z = 0) => { const o = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); o.position.set(x, y, z); parent.add(o); return o; };
const grp = (parent, x = 0, y = 0, z = 0) => { const g = new THREE.Group(); g.position.set(x, y, z); parent.add(g); return g; };

// a simple jointed figure, ~0.9 tall, facing +z
function figure(m, opt = {}) {
  const R = {}; R.root = new THREE.Group(); R.body = grp(R.root); R.pelvis = grp(R.body, 0, .46, 0);
  box(.17, .08, .1, m, R.pelvis, 0, 0, 0);
  R.spine = grp(R.pelvis, 0, .03, 0);
  const torso = new THREE.Mesh(new THREE.CapsuleGeometry(.085, .17, 4, 10), m); torso.position.y = .15; torso.scale.set(1, 1, .72); R.spine.add(torso);
  if (opt.suit) { box(.035, .13, .01, m, R.spine, 0, .17, .068); box(.2, .03, .12, m, R.spine, 0, .28, 0); }
  R.neck = grp(R.spine, 0, .31, 0); cap(.025, .03, m, R.neck, 0, .045, 0);
  R.head = grp(R.neck, 0, .05, 0); const hd = new THREE.Mesh(new THREE.SphereGeometry(.068, 16, 12), m); hd.position.y = .06; hd.scale.set(.92, 1.05, .98); R.head.add(hd);
  if (opt.cap) { const c = new THREE.Mesh(new THREE.SphereGeometry(.072, 14, 8, 0, Math.PI * 2, 0, Math.PI / 2), m); c.position.y = .075; R.head.add(c); }
  R.mouth = box(.03, .006, .01, m, R.head, 0, .03, .064);
  const arm = s => { const sh = grp(R.spine, s * .115, .25, 0); cap(.026, .12, m, sh); const el = grp(sh, 0, -.165, 0); cap(.023, .11, m, el); const hand = grp(el, 0, -.15, 0);
    const h = new THREE.Mesh(new THREE.SphereGeometry(.03, 10, 8), m); hand.add(h); return { sh, el, hand }; };
  const leg = s => { const hip = grp(R.pelvis, s * .055, -.02, 0); cap(.034, .15, m, hip); const kn = grp(hip, 0, -.205, 0); cap(.03, .15, m, kn); box(.05, .025, .1, m, kn, 0, -.21, .025); return { hip, kn }; };
  R.L = arm(1); R.R = arm(-1); R.LL = leg(1); R.LR = leg(-1);
  return R;
}
const ease = x => x * x * (3 - 2 * x);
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
function glyphTex(txt, color) {
  const c = document.createElement('canvas'); c.width = 256; c.height = 128; const x = c.getContext('2d');
  x.font = '700 64px "Hiragino Sans","Noto Sans CJK KR","Malgun Gothic",sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle';
  x.lineJoin = 'round'; x.lineWidth = 10; x.strokeStyle = 'rgba(8,47,73,.55)'; x.strokeText(txt, 128, 66); x.shadowColor = color; x.shadowBlur = 16; x.fillStyle = color; x.fillText(txt, 128, 66); x.shadowBlur = 0; x.fillStyle = '#ffffff'; x.globalAlpha = .5; x.fillText(txt, 128, 66);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}
function glyphs(parent, words, color, n = 3) {
  const list = []; const texs = words.map(w => glyphTex(w, color));
  for (let i = 0; i < n; i++) { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: texs[i % texs.length], transparent: true, depthWrite: false, opacity: 0 }));
    s.scale.set(.42, .21, 1); parent.add(s); list.push({ s, k: i / n, w: i }); }
  return { list, texs };
}
const LANG_WORDS = { jp: ['こんにちは', 'ありがとう', '日本語', 'よろしく!', 'がんばって'], cn: ['你好!', '谢谢', '中文', '加油!', '没问题'], en: ['Hello!', 'Nice to meet you', 'Let’s go!'] };

export function makeHolo(kind, g = {}) {
  const color = new THREE.Color(0x06b6d4).lerp(new THREE.Color(g.c || '#38bdf8'), .3);
  const css = '#' + color.getHexString();
  const m = holoMat(color, Math.random() * 10), mDim = holoMat(color, Math.random() * 10); mDim.uniforms.a.value = .85;
  const root = new THREE.Group();
  // projector: glowing rings at the feet + a faint beam
  const ringM = new THREE.MeshBasicMaterial({ color, transparent: true, opacity: .75, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide });
  const ring = new THREE.Mesh(new THREE.RingGeometry(.3, .34, 40), ringM); ring.rotation.x = -Math.PI / 2; root.add(ring);
  const ring2 = new THREE.Mesh(new THREE.RingGeometry(.2, .215, 40), ringM.clone()); ring2.rotation.x = -Math.PI / 2; root.add(ring2);
  const beamM = new THREE.MeshBasicMaterial({ color, transparent: true, opacity: .07, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide });
  const beam = new THREE.Mesh(new THREE.CylinderGeometry(.33, .2, 1.1, 28, 1, true), beamM); beam.position.y = .55; root.add(beam);
  const stage = grp(root, 0, .04, 0);
  const R = figure(m, { suit: kind === 'career' || kind === 'money', cap: kind === 'swim' });
  stage.add(R.root);
  const fx = grp(stage); let G = null; const extra = {};
  const lang = /jp|일본/.test((g.id || '') + (g.n || '')) ? 'jp' : /cn|중국/.test((g.id || '') + (g.n || '')) ? 'cn' : 'en';

  if (kind === 'lang') G = glyphs(fx, LANG_WORDS[lang], css, 3);
  else if (kind === 'read') {
    box(.3, .24, .24, mDim, stage, 0, .12, -.02); // the rock he sits on
    G = glyphs(fx, ['?', '💡', '…', '!'], css, 3);
    extra.books = [0, 1, 2].map(i => { const b = grp(fx); box(.12, .016, .09, m, b); box(.012, .02, .09, m, b, -.06, .004, 0); return b; });
  } else if (kind === 'pull') {
    const bar = grp(stage, 0, 1.17, 0); const bg = new THREE.Mesh(new THREE.CylinderGeometry(.014, .014, .62, 10), m); bg.rotation.z = Math.PI / 2; bar.add(bg);
    for (const s of [-1, 1]) { const p = new THREE.Mesh(new THREE.CylinderGeometry(.014, .014, 1.17, 8), mDim); p.position.set(s * .31, -.585, 0); bar.add(p); }
    G = glyphs(fx, ['1', '2', '3', '4', '5', '💪'], css, 1);
  } else if (kind === 'swim') {
    extra.water = new THREE.Mesh(new THREE.PlaneGeometry(1.25, .5, 24, 10), mDim); extra.water.rotation.x = -Math.PI / 2; extra.water.position.y = .25; stage.add(extra.water);
    extra.wpos = extra.water.geometry.attributes.position.array.slice();
  } else if (kind === 'money') {
    extra.bars = [0, 1, 2, 3].map(i => { const b = box(.07, 1, .07, m, stage, .3 + i * .095, 0, -.05); b.geometry.translate(0, .5, 0); return b; });
    extra.coins = [0, 1, 2, 3].map(() => { const c = new THREE.Mesh(new THREE.CylinderGeometry(.045, .045, .012, 18), m); c.rotation.x = Math.PI / 2; fx.add(c); return c; });
  } else if (kind === 'career') {
    const bc = box(.16, .11, .04, m, R.L.hand, 0, -.07, 0); bc.rotation.y = Math.PI / 2;
    const pts = [[-.1, 0], [.05, .1], [.12, .05], [.28, .26]].map(([x, y]) => new THREE.Vector3(x, y, 0));
    extra.arrow = grp(stage, -.2, .98, .05);
    const line = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts, false, 'catmullrom', 0), 30, .012, 6), m); extra.arrow.add(line);
    const head = new THREE.Mesh(new THREE.ConeGeometry(.035, .08, 10), m); head.position.set(.29, .28, 0); head.rotation.z = -.75; extra.arrow.add(head);
    extra.arrow.scale.x = -1; // points up and away from him
  } else G = glyphs(fx, ['⭐', '✨', '🔥'], css, 3);

  let flick = 0;
  function tick(t, dt, show) {
    U.t.value = t;
    const tt = t + (g.n || '').length * .7;
    stage.position.y = .05 + Math.sin(tt * 1.3) * .03; ring.scale.setScalar(1 + Math.sin(tt * 2) * .04); ring2.rotation.z = tt * .8;
    ringM.opacity = (.6 + Math.sin(tt * 3.1) * .15) * show; ring2.material.opacity = .7 * show; beamM.opacity = (.09 + Math.sin(tt * 1.7) * .03) * show;
    // rare glitch: a quick sideways jitter, like a real projector
    if ((flick -= dt) < 0) flick = 4 + Math.random() * 6; const glitch = flick < .12 ? (Math.random() - .5) * .04 : 0; R.root.position.x = glitch;
    const a = show; m.uniforms.a.value = a; mDim.uniforms.a.value = a * .85;
    let p = {};
    if (kind === 'lang') {
      const talk = Math.sin(tt * 2.2);
      p = { rx: -.85 + talk * .3, rez: 0, rex: -1.25 - talk * .25, rz: -.25, lx: -.25, lex: -.5 + Math.sin(tt * 1.4) * .2, hx: Math.sin(tt * 3.3) * .07, hy: Math.sin(tt * .9) * .25, sp: -.03 };
      R.mouth.scale.y = 1 + Math.abs(Math.sin(tt * 14)) * 3.5;
    } else if (kind === 'read') {
      const br = Math.sin(tt * 1.1) * .02;
      p = { py: .27, sp: .5 + br, hx: .32, hy: -.15, lh: -1.45, rh: -1.45, lk: 1.45, rk: 1.45, lhz: .12, rhz: -.08,
        rx: -1.25, ry: .35, rz: .25, rex: -2.25, lx: -.95, lz: .15, lex: -.45 };
      extra.books.forEach((b, i) => { const a2 = tt * .6 + i * 2.1; b.position.set(Math.cos(a2) * .38, .78 + Math.sin(a2 * 1.3) * .06, Math.sin(a2) * .26); b.rotation.set(.3, -a2, Math.sin(a2) * .3); });
    } else if (kind === 'run') {
      const w = tt * 8.5, s = Math.sin(w), c = Math.cos(w);
      p = { py: .45 + Math.abs(c) * .035, sp: .18, hx: -.1, lh: -s * .85, rh: s * .85, lk: .25 + Math.max(0, s) * 1.35, rk: .25 + Math.max(0, -s) * 1.35, lx: s * .9, rx: -s * .9, lex: -1.45, rex: -1.45, lz: .12, rz: -.12 };
    } else if (kind === 'swim') {
      const w = tt * 3.2;
      R.root.rotation.y = Math.PI / 2; R.body.rotation.set(Math.PI / 2 - .08, 0, Math.sin(w) * .35); R.body.position.set(0, .3, -.42);
      p = { lx: -w % (Math.PI * 2), rx: -(w + Math.PI) % (Math.PI * 2), lex: -.25, rex: -.25, lh: Math.sin(tt * 11) * .3, rh: -Math.sin(tt * 11) * .3, lk: .15, rk: .15, hy: Math.sin(w) > .85 ? .9 : 0 };
      const a3 = extra.water.geometry.attributes.position.array; for (let i = 0; i < a3.length; i += 3) a3[i + 2] = Math.sin(extra.wpos[i] * 9 + tt * 4) * .015 + Math.cos(extra.wpos[i + 1] * 11 - tt * 3) * .012;
      extra.water.geometry.attributes.position.needsUpdate = true;
    } else if (kind === 'pull') {
      const k = ease((Math.sin(tt * 1.9) + 1) / 2);
      R.body.position.y = .115 + k * .27;
      p = { lx: -3.0 + k * 1.05, rx: -3.0 + k * 1.05, lz: .3 + k * .25, rz: -.3 - k * .25, lex: -k * 2.0, rex: -k * 2.0, sp: -.06, hx: -.15 - k * .1, lh: -.35, rh: -.35, lk: .85, rk: .85 };
      if (G) { const n = Math.floor((tt * 1.9 + Math.PI / 2) / (Math.PI * 2)); const tex = G.texs[((n % 6) + 6) % 6]; if (G.list[0].s.material.map !== tex) { G.list[0].s.material.map = tex; G.list[0].k = 0; } }
    } else if (kind === 'money') {
      p = { lx: -.15, lz: .55, lex: -1.7, rx: -.95, rex: -.75, rz: -.12, hx: -.05, hy: Math.sin(tt * .7) * .2 };
      const grow = (tt * .25) % 1; extra.bars.forEach((b, i) => { b.scale.y = .08 + ease(Math.min(1, grow * 1.6)) * (.12 + i * .1); });
      extra.coins.forEach((c, i) => { const k = (tt * .45 + i / 4) % 1; R.R.hand.getWorldPosition(c.position); c.parent.worldToLocal(c.position); c.position.y += .04 + k * .32; c.position.x += Math.sin(k * 6 + i) * .04; c.rotation.z = tt * 5 + i; c.scale.setScalar(Math.sin(k * Math.PI) * .7); });
    } else if (kind === 'career') {
      const pt = (Math.sin(tt * 1.2) + 1) / 2;
      p = { rx: -2.3 - pt * .25, rz: -.35, rex: -.15, lx: -.1, lz: .1, lex: -.2, hx: -.18, hy: -.3, sp: -.04 };
      extra.arrow.position.y = .98 + Math.sin(tt * 1.6) * .03; extra.arrow.scale.setScalar(.75 + pt * .2); extra.arrow.scale.x *= -1;
    } else {
      const ch = Math.sin(tt * 2.6);
      p = { lx: -2.7 + ch * .25, rx: -2.7 - ch * .25, lz: .45, rz: -.45, lex: -.2, rex: -.2, hx: -.25, py: .46 + Math.max(0, ch) * .04 };
    }
    pose(R, p);
    // drifting words / symbols
    if (G) for (const o of G.list) {
      o.k += dt * (kind === 'pull' ? .55 : .32); if (o.k > 1) { o.k -= 1; o.w = (o.w + G.list.length) % G.texs.length; if (kind !== 'pull') o.s.material.map = G.texs[o.w]; }
      R.head.getWorldPosition(o.s.position); o.s.parent.worldToLocal(o.s.position);
      const side = kind === 'lang' ? 1 : 0;
      o.s.position.x += side * (.12 + o.k * .16) + (kind === 'lang' ? 0 : Math.sin(o.k * 5 + o.w) * .16); o.s.position.y += .1 + o.k * .26; o.s.position.z += .06;
      o.s.material.opacity = Math.sin(o.k * Math.PI) * a * .95; const sc = kind === 'lang' ? .3 : .2; o.s.scale.set(sc * (.8 + o.k * .3), sc * .5 * (.8 + o.k * .3), 1);
    }
  }
  return { root, tick, kind };
}
