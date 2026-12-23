// 1% 2027 — "Orbit" spatial layer.
// The year as an orbital system: the core is you (growth index), 8 goal planets sit on their orbit
// at an angle equal to their progress, a ghost marks the planned pace, 64 moons are the mandal-art
// actions, and the outer band is the 365-day year ring. All data comes from window.APP (index.html).
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';

const A = window.APP;
const REDUCE = matchMedia('(prefers-reduced-motion: reduce)').matches;
const TAU = Math.PI * 2, START = -Math.PI / 2; // start gate (Jan 1) points toward -Z
const ang = f => START + f * TAU;
const $ = s => document.querySelector(s);

/* ---------- DOM / HUD ---------- */
const root = $('#orbit');
root.innerHTML = `
<canvas id="gl" aria-label="2027 궤도계. 행성을 눌러 목표를 보고, 드래그로 회전해요"></canvas>
<div id="labels"></div>
<div class="hud-top">
 <div class="hl"><b id="hDate"></b><span id="hDay"></span></div>
 <button class="hr" id="hCore" aria-label="성장 지수 자세히"><span class="k">성장 지수</span><b id="hIdx" class="num">1.00×</b><span id="hToday"></span></button>
</div>
<div class="hud-hint" id="hHint"></div>
<section class="fpanel" id="fp" hidden aria-live="polite"></section>
<div class="radial" id="radial">
 <div class="ritems" id="ritems"></div>
 <button class="rb" id="rMain" aria-label="메뉴 열기" aria-expanded="false"><span></span></button>
</div>
<div class="glfail" id="glfail" hidden><div><div style="font-size:40px">🛰️</div><b>궤도 신호가 끊겼어요</b><p>그래픽 연결이 잠시 끊겼어요. 기록은 안전해요.</p><button class="big-btn" id="glre">다시 연결</button><button class="big-btn ghost" id="gl2d">2D로 보기</button></div></div>`;

const canvas = $('#gl');
let renderer;
try {
  renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: false, powerPreference: 'high-performance' });
} catch (e) { A.fallback2D('3D를 시작하지 못해 2D 모드로 보여요'); throw e; }
let lite = !!A.S.set.lite || (navigator.hardwareConcurrency || 8) <= 3 || (navigator.deviceMemory || 8) <= 2;
const dprMax = () => Math.min(devicePixelRatio || 1, lite ? 1.25 : 1.75);
renderer.setPixelRatio(dprMax());
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.05;
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.setClearColor(0x05070f, 1);

const scene = new THREE.Scene();
scene.fog = new THREE.FogExp2(0x05070f, 0.012);
const camera = new THREE.PerspectiveCamera(48, 1, 0.1, 400);
const sys = new THREE.Group(); scene.add(sys);

/* ---------- GLSL ---------- */
const NOISE = `
vec3 mod289(vec3 x){return x-floor(x*(1./289.))*289.;}vec4 mod289(vec4 x){return x-floor(x*(1./289.))*289.;}
vec4 permute(vec4 x){return mod289(((x*34.)+1.)*x);}vec4 taylorInvSqrt(vec4 r){return 1.79284291400159-0.85373472095314*r;}
float snoise(vec3 v){const vec2 C=vec2(1./6.,1./3.);const vec4 D=vec4(0.,.5,1.,2.);vec3 i=floor(v+dot(v,C.yyy));vec3 x0=v-i+dot(i,C.xxx);
vec3 g=step(x0.yzx,x0.xyz);vec3 l=1.-g;vec3 i1=min(g.xyz,l.zxy);vec3 i2=max(g.xyz,l.zxy);vec3 x1=x0-i1+C.xxx;vec3 x2=x0-i2+C.yyy;vec3 x3=x0-D.yyy;i=mod289(i);
vec4 p=permute(permute(permute(i.z+vec4(0.,i1.z,i2.z,1.))+i.y+vec4(0.,i1.y,i2.y,1.))+i.x+vec4(0.,i1.x,i2.x,1.));float n_=.142857142857;vec3 ns=n_*D.wyz-D.xzx;
vec4 j=p-49.*floor(p*ns.z*ns.z);vec4 x_=floor(j*ns.z);vec4 y_=floor(j-7.*x_);vec4 x=x_*ns.x+ns.yyyy;vec4 y=y_*ns.x+ns.yyyy;vec4 h=1.-abs(x)-abs(y);
vec4 b0=vec4(x.xy,y.xy);vec4 b1=vec4(x.zw,y.zw);vec4 s0=floor(b0)*2.+1.;vec4 s1=floor(b1)*2.+1.;vec4 sh=-step(h,vec4(0.));
vec4 a0=b0.xzyw+s0.xzyw*sh.xxyy;vec4 a1=b1.xzyw+s1.xzyw*sh.zzww;vec3 p0=vec3(a0.xy,h.x);vec3 p1=vec3(a0.zw,h.y);vec3 p2=vec3(a1.xy,h.z);vec3 p3=vec3(a1.zw,h.w);
vec4 norm=taylorInvSqrt(vec4(dot(p0,p0),dot(p1,p1),dot(p2,p2),dot(p3,p3)));p0*=norm.x;p1*=norm.y;p2*=norm.z;p3*=norm.w;
vec4 m=max(.6-vec4(dot(x0,x0),dot(x1,x1),dot(x2,x2),dot(x3,x3)),0.);m=m*m;return 42.*dot(m*m,vec4(dot(p0,x0),dot(p1,x1),dot(p2,x2),dot(p3,x3)));}`;

/* ---------- starfield ---------- */
{
  const N = lite ? 900 : 1800, pos = new Float32Array(N * 3), sz = new Float32Array(N), ph = new Float32Array(N);
  for (let i = 0; i < N; i++) {
    const u = Math.random() * 2 - 1, t = Math.random() * TAU, r = 70 + Math.random() * 90, s = Math.sqrt(1 - u * u);
    pos.set([Math.cos(t) * s * r, u * r * 0.7, Math.sin(t) * s * r], i * 3); sz[i] = Math.random() * 1.6 + .4; ph[i] = Math.random() * TAU;
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('aSize', new THREE.BufferAttribute(sz, 1)); g.setAttribute('aPh', new THREE.BufferAttribute(ph, 1));
  const m = new THREE.ShaderMaterial({
    uniforms: { uT: { value: 0 }, uPx: { value: 1 } }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: `attribute float aSize;attribute float aPh;uniform float uT;uniform float uPx;varying float vA;
      void main(){vec4 mv=modelViewMatrix*vec4(position,1.);gl_Position=projectionMatrix*mv;gl_PointSize=aSize*uPx;vA=.35+.35*sin(uT*1.3+aPh);}`,
    fragmentShader: `varying float vA;void main(){float d=length(gl_PointCoord-.5);gl_FragColor=vec4(vec3(.8,.87,1.),smoothstep(.5,0.,d)*vA);}`
  });
  const stars = new THREE.Points(g, m); stars.userData.mat = m; scene.add(stars); scene.userData.stars = stars;
}

/* ---------- core (you) ---------- */
const coreMat = new THREE.ShaderMaterial({
  uniforms: { uT: { value: 0 }, uPow: { value: .6 } },
  vertexShader: NOISE + `uniform float uT;varying vec3 vN;varying vec3 vP;varying vec3 vV;
    void main(){vec3 p=position+normal*snoise(position*1.6+uT*.35)*.07;vec4 w=modelMatrix*vec4(p,1.);vP=position;vN=normalize(normalMatrix*normal);
    vec4 mv=viewMatrix*w;vV=normalize(-mv.xyz);gl_Position=projectionMatrix*mv;}`,
  fragmentShader: NOISE + `uniform float uT;uniform float uPow;varying vec3 vN;varying vec3 vP;varying vec3 vV;
    void main(){float n=snoise(vP*2.2+vec3(0.,uT*.25,0.))*.5+.5;float n2=snoise(vP*5.+uT*.6)*.5+.5;
    float fr=pow(1.-max(dot(vN,vV),0.),2.2);
    vec3 deep=vec3(.05,.12,.45),mid=vec3(.15,.6,1.),hot=vec3(.85,.97,1.);
    vec3 c=mix(deep,mid,n);c=mix(c,hot,smoothstep(.7,1.05,n*n2+.2*uPow));
    c+=fr*vec3(.45,.8,1.)*(1.2+uPow);gl_FragColor=vec4(c*(.5+uPow*.55),1.);}`
});
const core = new THREE.Mesh(new THREE.SphereGeometry(.95, lite ? 48 : 96, lite ? 48 : 96), coreMat);
core.userData.kind = 'core'; sys.add(core);
const glowTex = (() => { const c = document.createElement('canvas'); c.width = c.height = 128; const x = c.getContext('2d'); const g = x.createRadialGradient(64, 64, 0, 64, 64, 64);
  g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(.25, 'rgba(255,255,255,.35)'); g.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = g; x.fillRect(0, 0, 128, 128);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; })();
const coreHalo = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, color: 0x7dd3fc, transparent: true, opacity: .55, blending: THREE.AdditiveBlending, depthWrite: false }));
coreHalo.scale.setScalar(4.2); sys.add(coreHalo);

/* ---------- start gate + year ring (365 days x 8 lanes) ---------- */
const RING0 = 11.2, LANE = .3;
{
  const g = new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(Math.cos(START) * 2, 0, Math.sin(START) * 2), new THREE.Vector3(Math.cos(START) * (RING0 + 8 * LANE + .6), 0, Math.sin(START) * (RING0 + 8 * LANE + .6))]);
  sys.add(new THREE.Line(g, new THREE.LineBasicMaterial({ color: 0x7dd3fc, transparent: true, opacity: .25 })));
}
const NY = 365, YN = NY * 8;
const yPos = new Float32Array(YN * 3), yCol = new Float32Array(YN * 3), ySz = new Float32Array(YN), yAl = new Float32Array(YN);
for (let i = 0; i < NY; i++) for (let k = 0; k < 8; k++) {
  const a = ang((i + .5) / NY), r = RING0 + k * LANE, j = i * 8 + k;
  yPos.set([Math.cos(a) * r, 0, Math.sin(a) * r], j * 3);
}
const yGeo = new THREE.BufferGeometry();
yGeo.setAttribute('position', new THREE.BufferAttribute(yPos, 3));
yGeo.setAttribute('aCol', new THREE.BufferAttribute(yCol, 3));
yGeo.setAttribute('aSize', new THREE.BufferAttribute(ySz, 1));
yGeo.setAttribute('aAl', new THREE.BufferAttribute(yAl, 1));
const yMat = new THREE.ShaderMaterial({
  uniforms: { uPx: { value: 1 }, uT: { value: 0 }, uGrow: { value: REDUCE ? 1 : 0 } }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
  vertexShader: `attribute vec3 aCol;attribute float aSize;attribute float aAl;uniform float uPx;uniform float uGrow;varying vec3 vC;varying float vA;
    void main(){vec4 mv=modelViewMatrix*vec4(position,1.);gl_Position=projectionMatrix*mv;
    float th=atan(position.x,-position.z);float f=fract((th)/6.2831853+1.);float g=step(f,uGrow+.0001);
    gl_PointSize=aSize*uPx/-mv.z*g;vC=aCol;vA=aAl*g;}`,
  fragmentShader: `varying vec3 vC;varying float vA;void main(){float d=length(gl_PointCoord-.5);float a=smoothstep(.5,.1,d);gl_FragColor=vec4(vC,a*vA);}`
});
const yearPts = new THREE.Points(yGeo, yMat); sys.add(yearPts);
// today beam
const beam = new THREE.Mesh(new THREE.CylinderGeometry(.03, .03, 5, 8, 1, true), new THREE.MeshBasicMaterial({ color: 0x7dd3fc, transparent: true, opacity: .55, blending: THREE.AdditiveBlending, depthWrite: false }));
sys.add(beam);
const beamTip = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, color: 0x7dd3fc, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }));
beamTip.scale.setScalar(1.6); sys.add(beamTip);

/* ---------- planets ---------- */
const planetMat = (hex, seed) => new THREE.ShaderMaterial({
  uniforms: { uC: { value: new THREE.Color(hex) }, uDone: { value: 0 }, uT: { value: 0 }, uSeed: { value: seed }, uHover: { value: 0 } },
  vertexShader: `varying vec3 vN;varying vec3 vV;varying vec3 vP;void main(){vP=position;vN=normalize(normalMatrix*normal);vec4 mv=modelViewMatrix*vec4(position,1.);vV=normalize(-mv.xyz);gl_Position=projectionMatrix*mv;}`,
  fragmentShader: NOISE + `uniform vec3 uC;uniform float uDone;uniform float uT;uniform float uSeed;uniform float uHover;varying vec3 vN;varying vec3 vV;varying vec3 vP;
    void main(){float b=snoise(vec3(vP.x*2.,vP.y*7.+uSeed,vP.z*2.)+uT*.05)*.5+.5;float fr=pow(1.-max(dot(vN,vV),0.),2.4);
    float lit=max(dot(vN,normalize(vec3(-.4,.5,.8))),0.)*.6+.4;
    vec3 base=mix(uC*.35,uC*1.05,b)*lit;vec3 grey=vec3(dot(base,vec3(.3,.59,.11)))*.7;
    vec3 c=mix(grey,base,.35+.65*uDone);c+=fr*uC*(.5+uDone*1.6+uHover);c+=uC*uDone*.35;gl_FragColor=vec4(c,1.);}`
});
const P = A.GOALS.map((g, k) => {
  const R = 3.1 + k * 0.95, tilt = (k % 2 ? 1 : -1) * (.05 + k * .012);
  const pivot = new THREE.Group(); pivot.rotation.x = tilt; pivot.rotation.z = tilt * .6; sys.add(pivot);
  // orbit track
  const pts = []; for (let i = 0; i <= 128; i++) { const a = i / 128 * TAU; pts.push(new THREE.Vector3(Math.cos(a) * R, 0, Math.sin(a) * R)); }
  const track = new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts), new THREE.LineBasicMaterial({ color: g.c, transparent: true, opacity: .14 }));
  pivot.add(track);
  const geo = g.monthly ? new THREE.OctahedronGeometry(.5, 1) : new THREE.SphereGeometry(.44, 48, 48);
  const mat = planetMat(g.c, k * 3.7);
  const mesh = new THREE.Mesh(geo, mat); mesh.userData = { kind: 'planet', k }; pivot.add(mesh);
  const hit = new THREE.Mesh(new THREE.SphereGeometry(1.0, 12, 12), new THREE.MeshBasicMaterial({ visible: false })); hit.userData = { kind: 'planet', k }; mesh.add(hit);
  const glow = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, color: g.c, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false }));
  glow.scale.setScalar(3); mesh.add(glow);
  const ghost = new THREE.Mesh(new THREE.IcosahedronGeometry(.17, 0), new THREE.MeshBasicMaterial({ color: 0xffffff, wireframe: true, transparent: true, opacity: .7 }));
  pivot.add(ghost);
  return { g, k, R, pivot, track, mesh, mat, glow, ghost, a: 0, ta: 0, ga: 0, tga: 0, arc: null, gap: null, done: 0, pct: 0, exp: 0 };
});
const arcGeo = (R, a0, a1, tube) => { const n = Math.max(2, Math.ceil(Math.abs(a1 - a0) / TAU * 96)); const pts = []; for (let i = 0; i <= n; i++) { const a = a0 + (a1 - a0) * i / n; pts.push(new THREE.Vector3(Math.cos(a) * R, 0, Math.sin(a) * R)); }
  if (tube) return new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), n * 2, .035, 6, false); return new THREE.BufferGeometry().setFromPoints(pts); };

/* ---------- moons (64 mandal-art actions) ---------- */
const moonGeo = new THREE.SphereGeometry(.075, 12, 12);
const moonMat = new THREE.MeshBasicMaterial({ toneMapped: false });
const moons = new THREE.InstancedMesh(moonGeo, moonMat, 64);
moons.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
moons.userData.kind = 'moon'; scene.add(moons);
const moonLit = new Float32Array(64);
const mlItems = [];
const tmpM = new THREE.Matrix4(), tmpV = new THREE.Vector3(), tmpQ = new THREE.Quaternion(), tmpS = new THREE.Vector3(), col = new THREE.Color();

/* ---------- burst particles ---------- */
const BN = 90, bPos = new Float32Array(BN * 3), bVel = new Float32Array(BN * 3);
const bGeo = new THREE.BufferGeometry(); bGeo.setAttribute('position', new THREE.BufferAttribute(bPos, 3));
const bMat = new THREE.PointsMaterial({ size: .12, map: glowTex, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, color: 0xffffff });
const burst = new THREE.Points(bGeo, bMat); burst.visible = false; scene.add(burst); let bLife = 0;
function fireBurst(pos, hex) {
  if (REDUCE) return;
  for (let i = 0; i < BN; i++) { bPos.set([pos.x, pos.y, pos.z], i * 3); const u = Math.random() * 2 - 1, t = Math.random() * TAU, s = Math.sqrt(1 - u * u), v = 1.5 + Math.random() * 2.5; bVel.set([Math.cos(t) * s * v, u * v, Math.sin(t) * s * v], i * 3); }
  bGeo.attributes.position.needsUpdate = true; bMat.color.set(hex); bLife = 1; burst.visible = true;
}

/* ---------- post-processing ---------- */
let composer = null, bloom = null;
function buildComposer() {
  if (lite) { composer = null; return; }
  composer = new EffectComposer(renderer);
  composer.addPass(new RenderPass(scene, camera));
  bloom = new UnrealBloomPass(new THREE.Vector2(256, 256), .55, .5, .32);
  composer.addPass(bloom);
  composer.addPass(new ShaderPass({
    uniforms: { tDiffuse: { value: null }, uAmt: { value: .0035 } },
    vertexShader: `varying vec2 vUv;void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader: `uniform sampler2D tDiffuse;uniform float uAmt;varying vec2 vUv;void main(){vec2 d=vUv-.5;float l=dot(d,d);vec2 o=d*uAmt*l*4.;
      vec3 c=vec3(texture2D(tDiffuse,vUv+o).r,texture2D(tDiffuse,vUv).g,texture2D(tDiffuse,vUv-o).b);c*=1.-l*.55;gl_FragColor=vec4(c,1.);}`
  }));
  composer.addPass(new OutputPass());
  resize();
}

/* ---------- camera rig (damped spherical + focus) ---------- */
const rig = { th: .35, ph: .2, r: 58, tth: .35, tph: .62, tr: 24, vth: 0, vph: 0, tgt: new THREE.Vector3(), ttgt: new THREE.Vector3(), focus: -1, par: new THREE.Vector2(), tpar: new THREE.Vector2() };
const overviewR = () => { const asp = innerWidth / innerHeight, hf = Math.atan(Math.tan(24 * Math.PI / 180) * Math.min(1, asp)); return Math.min(62, Math.max(22, 10.6 / Math.tan(hf))); };
rig.tr = overviewR();
function updateRig(dt) {
  const k = REDUCE ? 1 : 1 - Math.exp(-dt * 4.2);
  if (!drag.on) { rig.tth += rig.vth; rig.tph += rig.vph; rig.vth *= .9; rig.vph *= .9; if (!REDUCE && rig.focus === -1 && Math.abs(rig.vth) < 1e-4) rig.tth += dt * .035; }
  rig.tph = Math.min(1.42, Math.max(.28, rig.tph)); rig.tr = Math.min(60, Math.max(2.4, rig.tr));
  if (rig.focus >= 0) { P[rig.focus].mesh.getWorldPosition(rig.ttgt); } else if (rig.focus === -2) rig.ttgt.set(0, 0, 0); else rig.ttgt.set(0, 0, 0);
  rig.th += (rig.tth - rig.th) * k; rig.ph += (rig.tph - rig.ph) * k; rig.r += (rig.tr - rig.r) * k; rig.tgt.lerp(rig.ttgt, k);
  rig.par.lerp(rig.tpar, 1 - Math.exp(-dt * 3));
  const s = Math.sin(rig.ph);
  camera.position.set(rig.tgt.x + rig.r * s * Math.sin(rig.th) + rig.par.x * rig.r * .03, rig.tgt.y + rig.r * Math.cos(rig.ph) + rig.par.y * rig.r * .02, rig.tgt.z + rig.r * s * Math.cos(rig.th));
  camera.lookAt(rig.tgt);
}

/* ---------- input: drag w/ inertia, pinch, wheel, tap raycast ---------- */
const drag = { on: false, x: 0, y: 0, moved: 0, pts: new Map(), pinch: 0 };
const ray = new THREE.Raycaster(), ndc = new THREE.Vector2();
canvas.addEventListener('pointerdown', e => { canvas.setPointerCapture(e.pointerId); drag.pts.set(e.pointerId, [e.clientX, e.clientY]); drag.on = true; drag.x = e.clientX; drag.y = e.clientY; drag.moved = 0; if (drag.pts.size === 2) { const [a, b] = [...drag.pts.values()]; drag.pinch = Math.hypot(a[0] - b[0], a[1] - b[1]); } closeRadial(); });
canvas.addEventListener('pointermove', e => {
  if (!drag.pts.has(e.pointerId)) { rig.tpar.set(e.clientX / innerWidth - .5, e.clientY / innerHeight - .5); return; }
  drag.pts.set(e.pointerId, [e.clientX, e.clientY]);
  if (drag.pts.size === 2) { const [a, b] = [...drag.pts.values()]; const d = Math.hypot(a[0] - b[0], a[1] - b[1]); if (drag.pinch) rig.tr *= drag.pinch / d; drag.pinch = d; drag.moved += 10; return; }
  const dx = e.clientX - drag.x, dy = e.clientY - drag.y; drag.x = e.clientX; drag.y = e.clientY; drag.moved += Math.abs(dx) + Math.abs(dy);
  rig.tth -= dx * .006; rig.tph -= dy * .005; rig.vth = -dx * .0035; rig.vph = -dy * .002;
});
const up = e => {
  drag.pts.delete(e.pointerId); if (drag.pts.size) return; drag.on = false;
  if (drag.moved < 8 && e.type === 'pointerup') pick(e.clientX, e.clientY);
};
canvas.addEventListener('pointerup', up); canvas.addEventListener('pointercancel', up);
canvas.addEventListener('wheel', e => { e.preventDefault(); rig.tr *= 1 + Math.sign(e.deltaY) * .08; }, { passive: false });
function pick(x, y) {
  ndc.set(x / innerWidth * 2 - 1, -(y / innerHeight) * 2 + 1); ray.setFromCamera(ndc, camera);
  if (rig.focus >= 0) { const hm = ray.intersectObject(moons); const m = hm.find(h => Math.floor(h.instanceId / 8) === rig.focus); if (m) { tapMoon(m.instanceId); return; } }
  const targets = P.map(p => p.mesh.children[0]).concat([core]);
  const h = ray.intersectObjects(targets, false)[0];
  if (!h) { if (rig.focus !== -1) unfocus(); return; }
  if (h.object.userData.kind === 'core') focusCore(); else focus(h.object.userData.k);
}
addEventListener('keydown', e => {
  if (document.body.classList.contains('holo') || $('#sheet').classList.contains('on') || /INPUT|TEXTAREA|SELECT/.test(e.target.tagName)) return;
  if (e.key === 'ArrowLeft') rig.tth -= .25; else if (e.key === 'ArrowRight') rig.tth += .25; else if (e.key === 'ArrowUp') rig.tph -= .15; else if (e.key === 'ArrowDown') rig.tph += .15;
  else if (e.key === '+' || e.key === '=') rig.tr *= .85; else if (e.key === '-') rig.tr *= 1.15; else if (e.key === 'Escape') unfocus();
  else if (/^[1-8]$/.test(e.key)) focus(+e.key - 1); else if (e.key === '0') focusCore();
});

/* ---------- sound (muted by default) ---------- */
let ac = null;
function tone(f, d = .5, v = .05, type = 'sine', delay = 0) {
  if (!A.S.set.sound) return; try {
    ac = ac || new (window.AudioContext || window.webkitAudioContext)(); if (ac.state === 'suspended') ac.resume();
    const t = ac.currentTime + delay, o = ac.createOscillator(), g = ac.createGain(); o.type = type; o.frequency.value = f;
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + .02); g.gain.exponentialRampToValueAtTime(.0001, t + d); o.connect(g).connect(ac.destination); o.start(t); o.stop(t + d + .05);
  } catch (e) { }
}
const SCALE = [261.6, 293.7, 329.6, 392, 440, 523.3, 587.3, 659.3];

/* ---------- labels (projected HTML, also the accessible buttons) ---------- */
const labels = $('#labels');
labels.innerHTML = P.map((p, k) => `<button class="pl" data-pk="${k}" style="--gc:${p.g.c}" aria-label="${p.g.n} 행성"><span>${p.g.e}</span><em>${p.g.n}</em><i></i></button>`).join('')
  + Array.from({ length: 8 }, (_, i) => `<button class="ml" data-mi="${i}" hidden></button>`).join('')
  + Array.from({ length: 12 }, (_, i) => `<span class="mo">${i + 1}월</span>`).join('');
labels.addEventListener('click', e => { const b = e.target.closest('[data-pk]'); if (b) { focus(+b.dataset.pk); return; } const m = e.target.closest('[data-mi]'); if (m && rig.focus >= 0) tapMoon(rig.focus * 8 + +m.dataset.mi); });
const plEls = [...labels.querySelectorAll('.pl')], mlEls = [...labels.querySelectorAll('.ml')], moEls = [...labels.querySelectorAll('.mo')];
const moPos = Array.from({ length: 12 }, (_, m) => { const d = new Date(2027, m, 15); const f = (d - new Date(2027, 0, 1)) / 864e5 / 365; const a = ang(f), r = RING0 + 8 * LANE + .9; return new THREE.Vector3(Math.cos(a) * r, 0, Math.sin(a) * r); });
function proj(v, dy = 0) { tmpV.copy(v).project(camera); if (tmpV.z > 1 || tmpV.z < -1) return null; return [(tmpV.x * .5 + .5) * innerWidth, (-tmpV.y * .5 + .5) * innerHeight + dy]; }
function layout(items) { // items: {el,x,y,op}; nudge overlapping labels downward
  const placed = []; items.filter(i => i.x != null).sort((a, b) => a.y - b.y).forEach(i => { const w = i.el._w || (i.el._w = i.el.offsetWidth || 60), h = i.el._h || (i.el._h = i.el.offsetHeight || 26);
    let y = i.y; for (let pass = 0; pass < 6; pass++) { const hit = placed.find(p => Math.abs(p.x - i.x) < (p.w + w) / 2 + 2 && Math.abs(p.y - y) < (p.h + h) / 2 + 2); if (!hit) break; y = hit.y + (hit.h + h) / 2 + 3; }
    i.hide = y - i.y > 44 && !i.keep; if (i.hide) return;
    placed.push({ x: i.x, y, w, h }); i.el.style.transform = `translate(${i.x.toFixed(1)}px,${y.toFixed(1)}px) translate(-50%,0)`; });
  items.forEach(i => i.el.style.opacity = i.x == null || i.hide ? 0 : i.op); }
function project(v, el, dy = 0) {
  tmpV.copy(v).project(camera);
  if (tmpV.z > 1 || tmpV.z < -1) { el.style.opacity = 0; return false; }
  const x = (tmpV.x * .5 + .5) * innerWidth, y = (-tmpV.y * .5 + .5) * innerHeight + dy;
  el.style.transform = `translate(${x.toFixed(1)}px,${y.toFixed(1)}px) translate(-50%,0)`; return true;
}

/* ---------- data sync (adapter) ---------- */
let D = null;
function sync() {
  const S = A.S, t = A.today();
  // year ring
  const cache = {}; for (const l of S.logs) { if (l.d < A.Y0 || l.d > A.Y1) continue; const i = A.dayIdx(l.d); (cache[i] = cache[i] || new Set()).add(l.g); }
  const ti = A.dayIdx(t);
  for (let i = 0; i < NY; i++) for (let k = 0; k < 8; k++) {
    const j = i * 8 + k, set = cache[i];
    if (set && set.has(A.GOALS[k].id)) { col.set(A.GOALS[k].c).multiplyScalar(1.6); yCol.set([col.r, col.g, col.b], j * 3); ySz[j] = 26; yAl[j] = 1; }
    else { yCol.set([.55, .62, .8], j * 3); ySz[j] = i <= ti ? 12 : 9; yAl[j] = i <= ti ? .38 : .16; }
  }
  yGeo.attributes.aCol.needsUpdate = yGeo.attributes.aSize.needsUpdate = yGeo.attributes.aAl.needsUpdate = true;
  // today beam
  const fT = Math.min(1, Math.max(0, (ti + .5) / NY)), aT = ang(fT), rB = RING0 + 3.5 * LANE;
  beam.position.set(Math.cos(aT) * rB, 0, Math.sin(aT) * rB); beamTip.position.set(Math.cos(aT) * rB, 2.5, Math.sin(aT) * rB);
  beam.visible = beamTip.visible = ti >= 0 && ti < NY;
  // planets
  const m = A.monthKey();
  P.forEach(p => {
    const k = A.kr(p.g), done = p.g.monthly ? A.savedIn(m) : A.dayLogs(t).some(l => l.g === p.g.id);
    p.pct = Math.max(0, Math.min(1, k.pct)); p.exp = Math.min(1, k.exp); p.done = done ? 1 : 0; p.k_ = k;
    p.ta = ang(p.pct); p.tga = ang(p.exp);
    if (p.arc) { p.pivot.remove(p.arc); p.arc.geometry.dispose(); }
    p.arc = new THREE.Mesh(arcGeo(p.R, START, Math.max(START + .001, p.ta), true), new THREE.MeshBasicMaterial({ color: new THREE.Color(p.g.c).multiplyScalar(1.4), toneMapped: false, transparent: true, opacity: .85 }));
    p.pivot.add(p.arc);
    if (p.gap) { p.pivot.remove(p.gap); p.gap.geometry.dispose(); }
    const ahead = p.pct >= p.exp;
    p.gap = new THREE.Line(arcGeo(p.R + .001, Math.min(p.ta, p.tga), Math.max(p.ta, p.tga) + .0001), new THREE.LineDashedMaterial({ color: ahead ? 0x4ade80 : 0xfb7185, dashSize: .12, gapSize: .1, transparent: true, opacity: .75 }));
    p.gap.computeLineDistances(); p.pivot.add(p.gap);
    p.track.material.opacity = done ? .32 : .12;
    const c30 = A.actCount(p.g, 30); for (let i = 0; i < 8; i++) moonLit[p.k * 8 + i] = c30[i];
    plEls[p.k].classList.toggle('done', !!done); plEls[p.k].querySelector('i').textContent = done ? '✓' : '';
  });
  for (let i = 0; i < 64; i++) { const g = A.GOALS[Math.floor(i / 8)]; if (moonLit[i]) col.set(g.c).multiplyScalar(1.8 + Math.min(1.5, moonLit[i] * .2)); else col.setRGB(.16, .19, .26); moons.setColorAt(i, col); }
  moons.instanceColor.needsUpdate = true;
  // HUD
  const ser = A.series(), v = ser[ser.length - 1].v, a = A.areasOn(t), T = S.set.daily;
  coreMat.uniforms.uPow.value = Math.min(1.05, .35 + Math.max(0, v - 1) * 1.4 + a / T * .4);
  core.scale.setScalar(1 + Math.min(.45, Math.max(-.3, (v - 1) * .6)));
  coreHalo.material.opacity = .22 + Math.min(.35, a / T * .3);
  const pre = t < A.Y0;
  $('#hDate').textContent = A.fmtD(t);
  $('#hDay').textContent = pre ? '2027까지 D-' + A.diffD(t, A.Y0) : 'Day ' + (ti + 1) + ' / 365';
  countTo($('#hIdx'), v);
  $('#hToday').innerHTML = `<b>${a}/${T}</b> 오늘 · 연속 ${A.streak()}일`;
  const hint = $('#hHint');
  if (!S.logs.length) hint.textContent = '궤도가 아직 어두워요. 행성을 눌러 첫 기록으로 불을 켜세요.';
  else if (!S.set.hinted3d) hint.textContent = '행성 탭 = 목표 · 드래그 = 회전 · 두 손가락 = 확대';
  else hint.textContent = '';
  D = { v, a, T };
  if (rig.focus >= 0) renderFocus(rig.focus); else if (rig.focus === -2) renderCore();
}
let cnt = { el: null, from: 1, to: 1, t0: 0 };
function countTo(el, v) { const cur = parseFloat(el.dataset.v || '1'); cnt = { el, from: cur, to: v, t0: performance.now() }; el.dataset.v = v; if (REDUCE) el.textContent = v.toFixed(2) + '×'; }
function tickCount(now) { if (!cnt.el) return; const k = Math.min(1, (now - cnt.t0) / 900), e = 1 - Math.pow(1 - k, 3); cnt.el.textContent = (cnt.from + (cnt.to - cnt.from) * e).toFixed(2) + '×'; if (k >= 1) cnt.el = null; }

/* ---------- focus / HUD panel ---------- */
const fp = $('#fp');
function focus(k) {
  if (k < 0 || k > 7) return;
  rig.focus = k; rig.tr = 5.2; rig.tph = .85; A.S.set.hinted3d = 1; A.save();
  tone(SCALE[k], .7, .045); A.haptic(8); renderFocus(k); $('#hHint').textContent = '';
}
function focusCore() { rig.focus = -2; rig.tr = 14; rig.tph = .8; tone(196, .9, .05); A.haptic(8); renderCore(); }
function unfocus() { rig.focus = -1; rig.tr = overviewR(); rig.tph = .62; fp.hidden = true; mlEls.forEach(e => e.hidden = true); }
function renderFocus(k) {
  const p = P[k], g = p.g, k_ = p.k_ || A.kr(g), [st, cl] = A.status(g, k_), lc = A.leadCount(g);
  const diff = Math.round((p.pct - p.exp) * 100), pre = A.today() < A.Y0;
  fp.style.setProperty('--gc', g.c); fp.hidden = false;
  fp.innerHTML = `<div class="fh"><span class="fe">${g.e}</span><div><b>${g.n}</b><span>${A.esc(g.t)}</span></div><button class="fx" data-fx aria-label="닫기">✕</button></div>
   <div class="fkr"><b class="num">${A.esc(k_.big)}</b><span class="pill ${cl}">${st}</span></div>
   <div class="fline"><span>${p.done ? (g.monthly ? '✓ 이번 달 저축 완료' : '✓ 오늘 기록함') : (g.monthly ? '이번 달 저축 전' : '오늘 아직')}</span><span>${pre ? '시즌 전' : (diff >= 0 ? '👻 유령보다 +' + diff + '%' : '👻 유령까지 ' + (-diff) + '%')}</span><span>${g.monthly ? '' : g.lead.txt + ' ' + lc + '/' + g.lead.n}</span></div>
   <div class="fbtns"><button class="big-btn" data-flog>${g.monthly ? '💰 저축 도장' : '+ 기록하기'}</button><button class="big-btn ghost" data-fgoal>목표 자세히</button></div>
   <p class="fsub">주변 위성 = 만다라트 행동 8개. 눌러서 바로 기록, 최근 30일에 한 행동은 빛나요.</p>`;
  mlEls.forEach((e, i) => { e.hidden = false; e.textContent = g.sa[i]; e.classList.toggle('lit', !!moonLit[k * 8 + i]); e.style.setProperty('--gc', g.c); e.setAttribute('aria-label', g.acts[i] + ' 기록하기'); });
}
function renderCore() {
  const S = A.S, ser = A.series(), v = ser[ser.length - 1].v, a = A.areasOn(A.today()), T = S.set.daily;
  fp.style.setProperty('--gc', '#7dd3fc'); fp.hidden = false; mlEls.forEach(e => e.hidden = true);
  fp.innerHTML = `<div class="fh"><span class="fe">🌀</span><div><b>나, 2027</b><span>성장 지수 ${v.toFixed(2)}배 · ${ser.length}일째</span></div><button class="fx" data-fx aria-label="닫기">✕</button></div>
   <div class="fline"><span>오늘 ${a}/${T} 영역</span><span>연속 ${A.streak()}일 · 최고 ${A.bestStreak()}일</span><span>매일 1%였다면 ${Math.pow(1.01, Math.max(0, ser.length - 1)).toFixed(2)}배</span></div>
   <p class="fsub" style="margin-top:8px">${a >= T ? '🔥 오늘의 1% 달성. 핵이 가장 밝게 타오르고 있어요.' : a ? '행성 ' + (T - a) + '개만 더 밝히면 오늘의 1%.' : '아직 오늘 밝힌 행성이 없어요. 하나만 켜도 흐름이 이어져요.'}</p>
   <div class="fbtns"><button class="big-btn" data-holo="ring">오늘 한눈에 (2D)</button><button class="big-btn ghost" data-holo="capsule">타임캡슐</button></div>`;
}
fp.addEventListener('click', e => {
  const b = e.target.closest('button'); if (!b) return;
  if (b.dataset.fx != null) unfocus();
  else if (b.dataset.flog != null) A.openLog(P[rig.focus].g.id);
  else if (b.dataset.fgoal != null) A.openGoal(P[rig.focus].g.id);
  else if (b.dataset.holo) A.openHolo(b.dataset.holo);
});
function tapMoon(i) { const k = Math.floor(i / 8), j = i % 8; tone(SCALE[j] * 2, .35, .035, 'triangle'); A.haptic(6); A.openLog(P[k].g.id, j); }
$('#hCore').addEventListener('click', focusCore);

/* ---------- radial menu ---------- */
const RITEMS = [
  { id: 'race', e: '🏁', t: '레이스' }, { id: 'stars', e: '✨', t: '별자리' }, { id: 'ring', e: '⭕', t: '나이테' },
  { id: 'capsule', e: '💌', t: '타임캡슐' }, { id: 'sound', e: '🔇', t: '소리' }, { id: '2d', e: '▦', t: '2D 모드' }
];
const ritems = $('#ritems');
function drawRadial() {
  ritems.innerHTML = RITEMS.map((it, i) => { const a = Math.PI * (1.08 + i * .168), r = 112; const x = Math.cos(a) * r, y = Math.sin(a) * r;
    const e = it.id === 'sound' ? (A.S.set.sound ? '🔊' : '🔇') : it.e;
    return `<button class="ri" data-r="${it.id}" style="--x:${x.toFixed(0)}px;--y:${y.toFixed(0)}px;--d:${i * 28}ms"><span>${e}</span><small>${it.t}</small></button>`; }).join('');
}
drawRadial();
const rMain = $('#rMain'), radial = $('#radial');
function closeRadial() { radial.classList.remove('open'); rMain.setAttribute('aria-expanded', 'false'); }
rMain.addEventListener('click', () => { const o = !radial.classList.contains('open'); radial.classList.toggle('open', o); rMain.setAttribute('aria-expanded', o); tone(o ? 523 : 392, .25, .03); A.haptic(6); });
ritems.addEventListener('click', e => {
  const b = e.target.closest('[data-r]'); if (!b) return; const id = b.dataset.r; closeRadial();
  if (id === 'sound') { A.S.set.sound = A.S.set.sound ? 0 : 1; A.save(); drawRadial(); A.toast(A.S.set.sound ? '🔊 소리 켬' : '🔇 소리 끔'); tone(659, .4, .05); return; }
  if (id === '2d') { A.set2D(); return; }
  A.openHolo(id);
});

/* ---------- events from the app ---------- */
addEventListener('onepct:data', sync);
addEventListener('onepct:logged', e => {
  const k = A.GOALS.findIndex(g => g.id === e.detail.g); if (k < 0) return;
  P[k].mesh.getWorldPosition(tmpV); fireBurst(tmpV.clone(), P[k].g.c);
  tone(SCALE[k], .5, .05); tone(SCALE[k] * 1.5, .6, .04, 'sine', .09); tone(SCALE[k] * 2, .8, .035, 'sine', .18);
});

/* ---------- context loss ---------- */
let lost = false;
canvas.addEventListener('webglcontextlost', e => { e.preventDefault(); lost = true; $('#glfail').hidden = false; });
canvas.addEventListener('webglcontextrestored', () => { location.reload(); });
$('#glre').onclick = () => location.reload();
$('#gl2d').onclick = () => A.set2D();

/* ---------- resize ---------- */
function resize() {
  const w = innerWidth, h = innerHeight; renderer.setPixelRatio(dprMax()); renderer.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix();
  const px = h * renderer.getPixelRatio() / (2 * Math.tan(camera.fov * Math.PI / 360));
  yMat.uniforms.uPx.value = px * .02; scene.userData.stars.userData.mat.uniforms.uPx.value = renderer.getPixelRatio();
  if (composer) { composer.setPixelRatio(renderer.getPixelRatio()); composer.setSize(w, h); bloom && bloom.resolution.set(w / 2, h / 2); }
  if (rig.focus === -1) rig.tr = overviewR();
}
addEventListener('resize', resize);

/* ---------- loop with adaptive quality ---------- */
let t = 0, last = performance.now(), perfAcc = 0, perfN = 0, perfChecked = false;
const paused = () => document.hidden || document.body.classList.contains('holo') || lost || !document.body.classList.contains('m3d');
function frame(now) {
  requestAnimationFrame(frame);
  if (paused()) { last = now; return; }
  const dt = Math.min(.05, (now - last) / 1000); last = now; t += dt;
  if (!perfChecked && t > 1.5) { perfAcc += dt; perfN++; if (perfN >= 90) { perfChecked = true; if (perfAcc / perfN > .028 && !lite) { lite = true; composer = null; renderer.setPixelRatio(1); resize(); } } }
  if (!REDUCE) sys.rotation.y += dt * .012;
  coreMat.uniforms.uT.value = t; scene.userData.stars.userData.mat.uniforms.uT.value = t; yMat.uniforms.uT.value = t;
  if (yMat.uniforms.uGrow.value < 1) yMat.uniforms.uGrow.value = Math.min(1, yMat.uniforms.uGrow.value + dt * .55);
  core.rotation.y += dt * .08;
  const kk = REDUCE ? 1 : 1 - Math.exp(-dt * 2.2);
  P.forEach(p => {
    p.a += (p.ta - p.a) * kk; p.ga += (p.tga - p.ga) * kk;
    p.mesh.position.set(Math.cos(p.a) * p.R, REDUCE ? 0 : Math.sin(t * .9 + p.k) * .06, Math.sin(p.a) * p.R);
    p.mesh.rotation.y += dt * (.25 + p.k * .03); p.mat.uniforms.uT.value = t;
    p.mat.uniforms.uDone.value += (p.done - p.mat.uniforms.uDone.value) * kk;
    p.mat.uniforms.uHover.value += ((rig.focus === p.k ? .8 : 0) - p.mat.uniforms.uHover.value) * kk;
    p.glow.material.opacity = p.mat.uniforms.uDone.value * (.55 + (REDUCE ? 0 : Math.sin(t * 2 + p.k) * .12));
    p.ghost.position.set(Math.cos(p.ga) * p.R, .32 + (REDUCE ? 0 : Math.sin(t * 1.7 + p.k) * .08), Math.sin(p.ga) * p.R);
    p.ghost.rotation.x += dt * .6; p.ghost.rotation.y += dt * .9;
  });
  // moons
  for (let i = 0; i < 64; i++) {
    const p = P[Math.floor(i / 8)], j = i % 8; p.mesh.getWorldPosition(tmpV);
    const a = (REDUCE ? 0 : t * (.35 + p.k * .02)) + j * TAU / 8, r = p.g.monthly ? .9 : .82, inc = .5 + (j % 2) * .35;
    tmpV.x += Math.cos(a) * r; tmpV.y += Math.sin(a) * r * Math.sin(inc) * .5; tmpV.z += Math.sin(a) * r * Math.cos(inc);
    const s = moonLit[i] ? 1.05 + Math.min(.9, moonLit[i] * .12) : .75; tmpS.setScalar(s);
    tmpM.compose(tmpV, tmpQ, tmpS); moons.setMatrixAt(i, tmpM);
    if (rig.focus === p.k) { const c = proj(tmpV, 10); mlItems[j] = { el: mlEls[j], x: c && c[0], y: c && c[1], op: 1 }; }
  }
  moons.instanceMatrix.needsUpdate = true;
  if (bLife > 0) { bLife -= dt * .8; for (let i = 0; i < BN; i++) { bPos[i * 3] += bVel[i * 3] * dt; bPos[i * 3 + 1] += bVel[i * 3 + 1] * dt; bPos[i * 3 + 2] += bVel[i * 3 + 2] * dt; bVel[i * 3] *= .96; bVel[i * 3 + 1] *= .96; bVel[i * 3 + 2] *= .96; }
    bGeo.attributes.position.needsUpdate = true; bMat.opacity = Math.max(0, bLife); if (bLife <= 0) burst.visible = false; }
  updateRig(dt);
  if (composer) composer.render(); else renderer.render(scene, camera);
  // labels
  const far = rig.focus >= 0;
  const items = P.map((p, k) => { p.mesh.getWorldPosition(tmpV); const c = proj(tmpV, 14); return { el: plEls[k], x: c && c[0], y: c && c[1], op: far ? (rig.focus === k ? 1 : .2) : 1, keep: rig.focus === k }; });
  layout(far ? items.concat(mlItems.filter(Boolean)) : items);
  plEls.forEach((e, k) => e.classList.toggle('named', far && rig.focus === k));
  moEls.forEach((el, m) => { tmpV.copy(moPos[m]).applyMatrix4(sys.matrixWorld); const ok = project(tmpV, el, -6); el.style.opacity = ok ? (far ? 0 : .7) : 0; });
  tickCount(now);
}

/* ---------- boot ---------- */
buildComposer(); resize(); sync();
requestAnimationFrame(frame);
window.__orbitReady = true;
document.body.classList.add('orbit-ready');
