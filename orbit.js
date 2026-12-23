// 1% 2027 — "Orbit" spatial layer, v2: physics + morphing phases + zero-friction controls.
// Planets are bodies in a force field: a spring pulls each toward its progress angle, gravity pulls goals that are
// behind the planned pace toward the core, and planets repel each other. The whole structure morphs between three
// phases: EXPLORE (orbital cloud), COMPARE (progress columns vs ghost heights), TIMELINE (the year band unrolls
// into a road). All data comes from window.APP (index.html); this file never writes log data itself.
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';

const A = window.APP;
const REDUCE = matchMedia('(prefers-reduced-motion: reduce)').matches;
const TAU = Math.PI * 2, START = -Math.PI / 2;
const ang = f => START + f * TAU;
const $ = s => document.querySelector(s);
const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
const MODES = { explore: { t: '탐색' }, compare: { t: '비교' }, timeline: { t: '타임라인' } };

/* ---------- DOM / HUD ---------- */
const root = $('#orbit');
root.innerHTML = `
<canvas id="gl" aria-label="2027 궤도계"></canvas>
<div id="dimmer"></div>
<div id="labels"></div>
<div class="hud-top">
 <div class="hl"><button class="mini" id="mini" aria-label="미니맵 · 누르면 처음 보기로 (R)"><canvas id="minic" width="184" height="184"></canvas><span id="minit"></span></button><div class="hdate"><b id="hDate"></b><span id="hDay"></span></div></div>
 <button class="hr" id="hCore" aria-label="성장 지수 자세히 (0)"><span class="k">성장 지수</span><b id="hIdx" class="num">1.00×</b><span id="hToday"></span></button>
</div>
<div class="hud-hint" id="hHint"></div>
<section class="fpanel" id="fp" hidden aria-live="polite"></section>
<nav class="abar" id="abar" aria-label="빠른 실행">
 <div class="chipsrow" id="qchips"></div>
 <div class="ctrlrow">
  <button class="cmdbtn" id="cmdOpen" aria-label="검색과 명령 (Ctrl+K)"><span>🔎</span><em>검색·명령</em><kbd>⌘K</kbd></button>
  <div class="seg" id="modeSeg" role="radiogroup" aria-label="보기 모드">${Object.entries(MODES).map(([k, m]) => `<button role="radio" data-mode3="${k}" aria-checked="false">${m.t}</button>`).join('')}</div>
  <button class="ib" id="resetBtn" aria-label="처음 보기로 (R)">⟲</button>
 </div>
</nav>
<div class="cmdk" id="cmdk" hidden role="dialog" aria-modal="true" aria-label="명령 팔레트">
 <div class="cmdbox"><input id="cmdIn" placeholder="목표·행동·명령 검색 (예: 풀업, 쉐도잉, 비교)" autocomplete="off" aria-label="검색">
 <ul id="cmdList" role="listbox"></ul>
 <p class="cmdfoot">↑↓ 이동 · Enter 실행 · Esc 닫기 — K 검색 · R 리셋 · 1–8 목표 · Shift+1–8 체크 · E/C/T 모드 · ⌫ 이전 보기</p></div>
</div>
<div class="glfail" id="glfail" hidden><div><div style="font-size:40px">🛰️</div><b>궤도 신호가 끊겼어요</b><p>그래픽 연결이 잠시 끊겼어요. 기록은 안전해요.</p><button class="big-btn" id="glre">다시 연결</button><button class="big-btn ghost" id="gl2d">2D로 보기</button></div></div>`;

const canvas = $('#gl');
let renderer;
try { renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' }); }
catch (e) { A.fallback2D('3D를 시작하지 못해 2D 모드로 보여요'); throw e; }
let lite = !!A.S.set.lite || (navigator.hardwareConcurrency || 8) <= 3 || (navigator.deviceMemory || 8) <= 2;
const dprMax = () => Math.min(devicePixelRatio || 1, lite ? 1.25 : 1.75);
renderer.setPixelRatio(dprMax());
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.setClearColor(0x05070f, 1);
const scene = new THREE.Scene();
scene.fog = new THREE.FogExp2(0x05070f, 0.011);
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

const glowTex = (() => { const c = document.createElement('canvas'); c.width = c.height = 128; const x = c.getContext('2d'); const g = x.createRadialGradient(64, 64, 0, 64, 64, 64);
  g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(.25, 'rgba(255,255,255,.35)'); g.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = g; x.fillRect(0, 0, 128, 128);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; })();

/* ---------- starfield ---------- */
const starMat = new THREE.ShaderMaterial({
  uniforms: { uT: { value: 0 }, uPx: { value: 1 }, uDim: { value: 0 } }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
  vertexShader: `attribute float aSize;attribute float aPh;uniform float uT;uniform float uPx;uniform float uDim;varying float vA;
    void main(){vec4 mv=modelViewMatrix*vec4(position,1.);gl_Position=projectionMatrix*mv;gl_PointSize=aSize*uPx;vA=(.35+.35*sin(uT*1.3+aPh))*(1.-uDim*.7);}`,
  fragmentShader: `varying float vA;void main(){float d=length(gl_PointCoord-.5);gl_FragColor=vec4(vec3(.8,.87,1.),smoothstep(.5,0.,d)*vA);}`
});
{
  const N = lite ? 900 : 1800, pos = new Float32Array(N * 3), sz = new Float32Array(N), ph = new Float32Array(N);
  for (let i = 0; i < N; i++) { const u = Math.random() * 2 - 1, t = Math.random() * TAU, r = 70 + Math.random() * 90, s = Math.sqrt(1 - u * u);
    pos.set([Math.cos(t) * s * r, u * r * .7, Math.sin(t) * s * r], i * 3); sz[i] = Math.random() * 1.6 + .4; ph[i] = Math.random() * TAU; }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('aSize', new THREE.BufferAttribute(sz, 1)); g.setAttribute('aPh', new THREE.BufferAttribute(ph, 1));
  scene.add(new THREE.Points(g, starMat));
}

/* ---------- core ---------- */
const coreMat = new THREE.ShaderMaterial({
  uniforms: { uT: { value: 0 }, uPow: { value: .6 }, uDim: { value: 0 } },
  vertexShader: NOISE + `uniform float uT;varying vec3 vN;varying vec3 vP;varying vec3 vV;
    void main(){vec3 p=position+normal*snoise(position*1.6+uT*.35)*.07;vec4 w=modelMatrix*vec4(p,1.);vP=position;vN=normalize(normalMatrix*normal);
    vec4 mv=viewMatrix*w;vV=normalize(-mv.xyz);gl_Position=projectionMatrix*mv;}`,
  fragmentShader: NOISE + `uniform float uT;uniform float uPow;uniform float uDim;varying vec3 vN;varying vec3 vP;varying vec3 vV;
    void main(){float n=snoise(vP*2.2+vec3(0.,uT*.25,0.))*.5+.5;float n2=snoise(vP*5.+uT*.6)*.5+.5;float fr=pow(1.-max(dot(vN,vV),0.),2.2);
    vec3 c=mix(vec3(.05,.12,.45),vec3(.15,.6,1.),n);c=mix(c,vec3(.85,.97,1.),smoothstep(.7,1.05,n*n2+.2*uPow));
    c+=fr*vec3(.45,.8,1.)*(1.2+uPow);gl_FragColor=vec4(c*(.5+uPow*.55)*(1.-uDim*.6),1.);}`
});
const core = new THREE.Mesh(new THREE.SphereGeometry(.95, lite ? 48 : 96, lite ? 48 : 96), coreMat);
core.userData.kind = 'core'; sys.add(core);
const coreHalo = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, color: 0x7dd3fc, transparent: true, opacity: .3, blending: THREE.AdditiveBlending, depthWrite: false }));
coreHalo.scale.setScalar(4.2); sys.add(coreHalo);

/* ---------- year band: ring (explore) <-> road (timeline) ---------- */
const RING0 = 11.2, LANE = .3, NY = 365, YN = NY * 8, ROAD = 36, RLANE = .62;
const roadZ = f => (.5 - f) * ROAD;
const yPos = new Float32Array(YN * 3), yRoad = new Float32Array(YN * 3), yCol = new Float32Array(YN * 3), ySz = new Float32Array(YN), yAl = new Float32Array(YN);
for (let i = 0; i < NY; i++) for (let k = 0; k < 8; k++) {
  const f = (i + .5) / NY, a = ang(f), r = RING0 + k * LANE, j = i * 8 + k;
  yPos.set([Math.cos(a) * r, 0, Math.sin(a) * r], j * 3); yRoad.set([(k - 3.5) * RLANE, 0, roadZ(f)], j * 3);
}
const yGeo = new THREE.BufferGeometry();
yGeo.setAttribute('position', new THREE.BufferAttribute(yPos, 3)); yGeo.setAttribute('aRoad', new THREE.BufferAttribute(yRoad, 3));
yGeo.setAttribute('aCol', new THREE.BufferAttribute(yCol, 3)); yGeo.setAttribute('aSize', new THREE.BufferAttribute(ySz, 1)); yGeo.setAttribute('aAl', new THREE.BufferAttribute(yAl, 1));
yGeo.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 40);
const yMat = new THREE.ShaderMaterial({
  uniforms: { uPx: { value: 1 }, uMax: { value: 30 }, uGrow: { value: REDUCE ? 1 : 0 }, uTl: { value: 0 }, uCmp: { value: 0 }, uDim: { value: 0 } }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
  vertexShader: `attribute vec3 aRoad;attribute vec3 aCol;attribute float aSize;attribute float aAl;uniform float uPx;uniform float uMax;uniform float uGrow;uniform float uTl;uniform float uCmp;uniform float uDim;varying vec3 vC;varying float vA;
    void main(){float th=atan(position.x,-position.z);float f=fract(th/6.2831853+1.);float g=step(f,uGrow+.0001);
    float e=smoothstep(0.,1.,uTl);vec3 p=mix(position,aRoad,e);p.y+=sin(e*3.14159)*(f-.5)*6.;
    vec4 mv=modelViewMatrix*vec4(p,1.);gl_Position=projectionMatrix*mv;gl_PointSize=min(aSize*uPx/-mv.z,uMax*(.5+aSize/52.))*g;vC=aCol;vA=aAl*g*(1.-uCmp*.85)*(1.-uDim*.55)*(1.-uTl*step(aSize,13.)*.55);}`,
  fragmentShader: `varying vec3 vC;varying float vA;void main(){float d=length(gl_PointCoord-.5);gl_FragColor=vec4(vC,smoothstep(.5,.1,d)*vA);}`
});
sys.add(new THREE.Points(yGeo, yMat));
const gate = new THREE.Line(new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(0, 0, -2), new THREE.Vector3(0, 0, -(RING0 + 8 * LANE + .6))]), new THREE.LineBasicMaterial({ color: 0x7dd3fc, transparent: true, opacity: .25 }));
sys.add(gate);
const beam = new THREE.Mesh(new THREE.CylinderGeometry(.03, .03, 5, 8, 1, true), new THREE.MeshBasicMaterial({ color: 0x7dd3fc, transparent: true, opacity: .55, blending: THREE.AdditiveBlending, depthWrite: false }));
const beamTip = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, color: 0x7dd3fc, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }));
beamTip.scale.setScalar(1.6); sys.add(beam, beamTip);
const todayBar = new THREE.Mesh(new THREE.BoxGeometry(8 * RLANE + .6, .02, .05), new THREE.MeshBasicMaterial({ color: 0x7dd3fc, transparent: true, opacity: 0, toneMapped: false }));
sys.add(todayBar);

/* ---------- planets (physics bodies) ---------- */
const planetMat = (hex, seed) => new THREE.ShaderMaterial({
  uniforms: { uC: { value: new THREE.Color(hex) }, uDone: { value: 0 }, uT: { value: 0 }, uSeed: { value: seed }, uHover: { value: 0 }, uDim: { value: 0 }, uHeat: { value: 0 } },
  vertexShader: `varying vec3 vN;varying vec3 vV;varying vec3 vP;void main(){vP=position;vN=normalize(normalMatrix*normal);vec4 mv=modelViewMatrix*vec4(position,1.);vV=normalize(-mv.xyz);gl_Position=projectionMatrix*mv;}`,
  fragmentShader: NOISE + `uniform vec3 uC;uniform float uDone;uniform float uT;uniform float uSeed;uniform float uHover;uniform float uDim;uniform float uHeat;varying vec3 vN;varying vec3 vV;varying vec3 vP;
    void main(){float b=snoise(vec3(vP.x*2.,vP.y*7.+uSeed,vP.z*2.)+uT*.05)*.5+.5;float fr=pow(1.-max(dot(vN,vV),0.),2.4);
    float lit=max(dot(vN,normalize(vec3(-.4,.5,.8))),0.)*.6+.4;vec3 base=mix(uC*.35,uC*1.05,b)*lit;vec3 grey=vec3(dot(base,vec3(.3,.59,.11)))*.7;
    vec3 c=mix(grey,base,.35+.65*uDone);c+=fr*uC*(.5+uDone*1.6+uHover);c+=uC*uDone*.35;
    c+=fr*vec3(1.,.35,.4)*uHeat*(.6+.4*sin(uT*4.));
    vec3 g=vec3(dot(c,vec3(.3,.59,.11)));c=mix(c,g*.35,uDim);gl_FragColor=vec4(c,1.);}`
});
const P = A.GOALS.map((g, k) => {
  const R = 3.1 + k * .95;
  const pts = []; for (let i = 0; i <= 128; i++) { const a = i / 128 * TAU; pts.push(new THREE.Vector3(Math.cos(a) * R, 0, Math.sin(a) * R)); }
  const track = new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts), new THREE.LineBasicMaterial({ color: g.c, transparent: true, opacity: .14 }));
  sys.add(track);
  const mat = planetMat(g.c, k * 3.7);
  const mesh = new THREE.Mesh(g.monthly ? new THREE.OctahedronGeometry(.5, 1) : new THREE.SphereGeometry(.44, 48, 48), mat);
  const hit = new THREE.Mesh(new THREE.SphereGeometry(1.0, 12, 12), new THREE.MeshBasicMaterial({ visible: false })); hit.userData = { kind: 'planet', k }; mesh.add(hit);
  const glow = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, color: g.c, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false }));
  glow.scale.setScalar(3); mesh.add(glow); sys.add(mesh);
  const ghost = new THREE.Mesh(new THREE.IcosahedronGeometry(.17, 0), new THREE.MeshBasicMaterial({ color: 0xffffff, wireframe: true, transparent: true, opacity: .7 }));
  sys.add(ghost);
  const col = new THREE.Mesh(new THREE.CylinderGeometry(.3, .3, 1, 24, 1, true).translate(0, .5, 0), new THREE.MeshBasicMaterial({ color: new THREE.Color(g.c).multiplyScalar(1.2), transparent: true, opacity: 0, toneMapped: false, side: THREE.DoubleSide, depthWrite: false }));
  const colGhost = new THREE.Mesh(new THREE.TorusGeometry(.42, .025, 8, 32).rotateX(Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0 }));
  const colBase = new THREE.Mesh(new THREE.CylinderGeometry(.3, .3, 6, 24, 1, true).translate(0, 3, 0), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0, depthWrite: false }));
  sys.add(col, colGhost, colBase);
  const pos = new THREE.Vector3(Math.cos(START) * R, 0, Math.sin(START) * R);
  return { g, k, R, track, mesh, mat, glow, ghost, col, colGhost, colBase, pos, vel: new THREE.Vector3(), arc: null, gap: null, done: 0, pct: 0, exp: 0, urg: 0, k_: null };
});
const arcGeo = (R, a0, a1, tube) => { const n = Math.max(2, Math.ceil(Math.abs(a1 - a0) / TAU * 96)); const pts = []; for (let i = 0; i <= n; i++) { const a = a0 + (a1 - a0) * i / n; pts.push(new THREE.Vector3(Math.cos(a) * R, 0, Math.sin(a) * R)); }
  return tube ? new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), n * 2, .035, 6, false) : new THREE.BufferGeometry().setFromPoints(pts); };

/* ---------- moons ---------- */
const moons = new THREE.InstancedMesh(new THREE.SphereGeometry(.075, 12, 12), new THREE.MeshBasicMaterial({ toneMapped: false }), 64);
moons.instanceMatrix.setUsage(THREE.DynamicDrawUsage); scene.add(moons);
const moonLit = new Float32Array(64);
const tmpM = new THREE.Matrix4(), tmpV = new THREE.Vector3(), tmpV2 = new THREE.Vector3(), tmpQ = new THREE.Quaternion(), tmpS = new THREE.Vector3(), col = new THREE.Color();

/* ---------- burst ---------- */
const BN = 90, bPos = new Float32Array(BN * 3), bVel = new Float32Array(BN * 3);
const bGeo = new THREE.BufferGeometry(); bGeo.setAttribute('position', new THREE.BufferAttribute(bPos, 3));
const bMat = new THREE.PointsMaterial({ size: .12, map: glowTex, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending });
const burst = new THREE.Points(bGeo, bMat); burst.visible = false; burst.frustumCulled = false; scene.add(burst); let bLife = 0;
function fireBurst(pos, hex) {
  if (REDUCE) return;
  for (let i = 0; i < BN; i++) { bPos.set([pos.x, pos.y, pos.z], i * 3); const u = Math.random() * 2 - 1, t = Math.random() * TAU, s = Math.sqrt(1 - u * u), v = 1.5 + Math.random() * 2.5; bVel.set([Math.cos(t) * s * v, u * v, Math.sin(t) * s * v], i * 3); }
  bGeo.attributes.position.needsUpdate = true; bMat.color.set(hex); bLife = 1; burst.visible = true;
}

/* ---------- post ---------- */
let composer = null, bloom = null;
function buildComposer() {
  if (lite) { composer = null; return; }
  composer = new EffectComposer(renderer); composer.addPass(new RenderPass(scene, camera));
  bloom = new UnrealBloomPass(new THREE.Vector2(256, 256), .55, .5, .32); composer.addPass(bloom);
  composer.addPass(new ShaderPass({
    uniforms: { tDiffuse: { value: null }, uAmt: { value: .0035 } },
    vertexShader: `varying vec2 vUv;void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader: `uniform sampler2D tDiffuse;uniform float uAmt;varying vec2 vUv;void main(){vec2 d=vUv-.5;float l=dot(d,d);vec2 o=d*uAmt*l*4.;
      vec3 c=vec3(texture2D(tDiffuse,vUv+o).r,texture2D(tDiffuse,vUv).g,texture2D(tDiffuse,vUv-o).b);c*=1.-l*.55;gl_FragColor=vec4(c,1.);}`
  }));
  composer.addPass(new OutputPass()); resize();
}

/* ---------- state: mode weights, view history ---------- */
let mode = 'explore';
const W = { explore: 1, compare: 0, timeline: 0 };
let focusK = -1; // -1 none, -2 core, 0..7 planet
const hist = [];
const rig = { th: .35, ph: .2, r: 58, tth: .35, tph: .62, tr: 24, vth: 0, vph: 0, tgt: new THREE.Vector3(), ttgt: new THREE.Vector3(), par: new THREE.Vector2(), tpar: new THREE.Vector2(), snap: 0, tz: 0, off: 0 };
const hfov = () => Math.atan(Math.tan(24 * Math.PI / 180) * Math.min(1, innerWidth / innerHeight));
const overviewR = () => clamp(10.6 / Math.tan(hfov()), 22, 62);
const todayF = () => clamp((A.dayIdx(A.today()) + .5) / NY, 0, 1);
const normAng = a => { a = a % TAU; if (a > Math.PI) a -= TAU; if (a < -Math.PI) a += TAU; return a; };
function camFor(m) {
  if (m === 'compare') return { tph: 1.32, tth: 0, tr: clamp(6.8 / Math.tan(hfov()), 16, 42), tgt: [0, 3, 0] };
  if (m === 'timeline') return { tph: .92, tth: Math.PI, tr: 15, tgt: [0, 0, rig.tz] };
  return { tph: .62, tth: rig.tth, tr: overviewR(), tgt: [0, 0, 0] };
}
function applyCam(c, fast) { rig.tph = c.tph; rig.tth = c.tth; rig.tr = c.tr; rig.ttgt.set(...c.tgt); if (fast) rig.snap = .35; }
function pushHist() { hist.push({ mode, focusK }); if (hist.length > 30) hist.shift(); }
function setMode(m, opts = {}) {
  if (!MODES[m]) return; if (m === mode && !opts.force) { resetView(); return; }
  const prev = { mode, focusK };
  if (!opts.silent) pushHist();
  mode = m; if (m === 'timeline') rig.tz = roadZ(todayF()) + 5;
  if (focusK !== -1) closeFocus(true);
  if (m !== 'explore') rig.th = normAng(rig.th); if (m === 'timeline' && rig.th < 0) rig.th += TAU;
  applyCam(camFor(m), true);
  document.body.dataset.mode3 = m; drawSeg(); tone(m === 'explore' ? 392 : m === 'compare' ? 440 : 523, .35, .035); A.haptic(6);
  if (!opts.silent) A.toast(`${MODES[m].t} 보기`, () => restore(prev));
  updateHint();
}
function restore(v) { if (!v) return; if (v.mode !== mode) setMode(v.mode, { silent: true, force: true }); if (v.focusK >= 0) focus(v.focusK, { silent: true }); else if (v.focusK === -2) focusCore({ silent: true }); else closeFocus(); }
function back() { const v = hist.pop(); if (v) restore(v); else resetView(); }
function resetView() { closeFocus(true); closeCmd(); if (mode === 'timeline') rig.tz = roadZ(todayF()) + 5; applyCam(camFor(mode), true); if (mode === 'explore') { rig.tth = .35; rig.th = normAng(rig.th); } rig.vth = rig.vph = 0; A.haptic(6); updateHint(); }

/* ---------- input ---------- */
const drag = { on: false, x: 0, y: 0, moved: 0, pts: new Map(), pinch: 0 };
const ray = new THREE.Raycaster(), ndc = new THREE.Vector2();
canvas.addEventListener('pointerdown', e => { canvas.setPointerCapture(e.pointerId); drag.pts.set(e.pointerId, [e.clientX, e.clientY]); drag.on = true; drag.x = e.clientX; drag.y = e.clientY; drag.moved = 0;
  if (drag.pts.size === 2) { const [a, b] = [...drag.pts.values()]; drag.pinch = Math.hypot(a[0] - b[0], a[1] - b[1]); } });
canvas.addEventListener('pointermove', e => {
  if (!drag.pts.has(e.pointerId)) { rig.tpar.set(e.clientX / innerWidth - .5, e.clientY / innerHeight - .5); return; }
  drag.pts.set(e.pointerId, [e.clientX, e.clientY]);
  if (drag.pts.size === 2) { const [a, b] = [...drag.pts.values()]; const d = Math.hypot(a[0] - b[0], a[1] - b[1]); if (drag.pinch) rig.tr *= drag.pinch / d; drag.pinch = d; drag.moved += 10; return; }
  const dx = e.clientX - drag.x, dy = e.clientY - drag.y; drag.x = e.clientX; drag.y = e.clientY; drag.moved += Math.abs(dx) + Math.abs(dy);
  if (mode === 'timeline' && focusK === -1) { rig.tz = clamp(rig.tz + dy * .03, -ROAD / 2, ROAD / 2); rig.ttgt.z = rig.tz; rig.tth -= dx * .004; return; }
  rig.tth -= dx * .006; rig.tph -= dy * .005; rig.vth = -dx * .0035; rig.vph = -dy * .002;
});
const up = e => { drag.pts.delete(e.pointerId); if (drag.pts.size) return; drag.on = false; if (drag.moved < 8 && e.type === 'pointerup') pick(e.clientX, e.clientY); };
canvas.addEventListener('pointerup', up); canvas.addEventListener('pointercancel', up);
canvas.addEventListener('wheel', e => { e.preventDefault(); if (mode === 'timeline' && !e.ctrlKey) { rig.tz = clamp(rig.tz + e.deltaY * .01, -ROAD / 2, ROAD / 2); rig.ttgt.z = rig.tz; } else rig.tr *= 1 + Math.sign(e.deltaY) * .08; }, { passive: false });
function pick(x, y) {
  ndc.set(x / innerWidth * 2 - 1, -(y / innerHeight) * 2 + 1); ray.setFromCamera(ndc, camera);
  if (focusK >= 0) { const m = ray.intersectObject(moons).find(h => Math.floor(h.instanceId / 8) === focusK); if (m) { tapMoon(m.instanceId); return; } }
  const h = ray.intersectObjects(P.map(p => p.mesh.children[0]).concat(W.explore > .5 ? [core] : []), false)[0];
  if (!h) { if (focusK !== -1) closeFocus(); return; }
  if (h.object.userData.kind === 'core') focusCore(); else focus(h.object.userData.k);
}

/* ---------- sound ---------- */
let ac = null;
function tone(f, d = .5, v = .05, type = 'sine', delay = 0) {
  if (!A.S.set.sound) return; try { ac = ac || new (window.AudioContext || window.webkitAudioContext)(); if (ac.state === 'suspended') ac.resume();
    const t = ac.currentTime + delay, o = ac.createOscillator(), g = ac.createGain(); o.type = type; o.frequency.value = f;
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + .02); g.gain.exponentialRampToValueAtTime(.0001, t + d); o.connect(g).connect(ac.destination); o.start(t); o.stop(t + d + .05); } catch (e) { }
}
const SCALE = [261.6, 293.7, 329.6, 392, 440, 523.3, 587.3, 659.3];

/* ---------- labels ---------- */
const labels = $('#labels');
labels.innerHTML = P.map((p, k) => `<button class="pl" data-pk="${k}" style="--gc:${p.g.c}" aria-label="${p.g.n}"><span>${p.g.e}</span><em>${p.g.n}</em><b class="pv"></b><i></i></button>`).join('')
  + Array.from({ length: 8 }, (_, i) => `<button class="ml" data-mi="${i}" hidden></button>`).join('')
  + Array.from({ length: 12 }, (_, i) => `<span class="mo">${i + 1}월</span>`).join('');
labels.addEventListener('click', e => { const b = e.target.closest('[data-pk]'); if (b) { focus(+b.dataset.pk); return; } const m = e.target.closest('[data-mi]'); if (m && focusK >= 0) tapMoon(focusK * 8 + +m.dataset.mi); });
const plEls = [...labels.querySelectorAll('.pl')], mlEls = [...labels.querySelectorAll('.ml')], moEls = [...labels.querySelectorAll('.mo')];
const moF = Array.from({ length: 12 }, (_, m) => ((new Date(2027, m, 15) - new Date(2027, 0, 1)) / 864e5) / 365);
const moRing = moF.map(f => { const a = ang(f), r = RING0 + 8 * LANE + .9; return new THREE.Vector3(Math.cos(a) * r, 0, Math.sin(a) * r); });
const moRoad = moF.map(f => new THREE.Vector3(-(4 * RLANE + .9), 0, roadZ(f)));
function proj(v, dy = 0) { tmpV2.copy(v).project(camera); if (tmpV2.z > 1 || tmpV2.z < -1) return null; return [(tmpV2.x * .5 + .5) * innerWidth, (-tmpV2.y * .5 + .5) * innerHeight + dy]; }
function layout(items) {
  const placed = [];
  items.filter(i => i.x != null).sort((a, b) => (b.keep ? 1 : 0) - (a.keep ? 1 : 0) || a.y - b.y).forEach(i => {
    const w = i.el._w || (i.el._w = i.el.offsetWidth || 60), h = i.el._h || (i.el._h = i.el.offsetHeight || 26); let y = i.y;
    for (let n = 0; n < 6; n++) { const hit = placed.find(p => Math.abs(p.x - i.x) < (p.w + w) / 2 + 2 && Math.abs(p.y - y) < (p.h + h) / 2 + 2); if (!hit) break; y = hit.y + (hit.h + h) / 2 + 3; }
    i.hide = y - i.y > 48 && !i.keep; if (i.hide) return; placed.push({ x: i.x, y, w, h });
    i.el.style.transform = `translate(${i.x.toFixed(1)}px,${y.toFixed(1)}px) translate(-50%,0)`; });
  items.forEach(i => i.el.style.opacity = i.x == null || i.hide ? 0 : i.op);
}

/* ---------- data sync ---------- */
let D = { v: 1, a: 0, T: 3 };
function sync() {
  const S = A.S, t = A.today(), pre = t < A.Y0;
  const cache = {}; for (const l of S.logs) { if (l.d < A.Y0 || l.d > A.Y1) continue; const i = A.dayIdx(l.d); (cache[i] = cache[i] || new Set()).add(l.g); }
  const ti = A.dayIdx(t);
  for (let i = 0; i < NY; i++) for (let k = 0; k < 8; k++) { const j = i * 8 + k, set = cache[i];
    if (set && set.has(A.GOALS[k].id)) { col.set(A.GOALS[k].c).multiplyScalar(1.6); yCol.set([col.r, col.g, col.b], j * 3); ySz[j] = 26; yAl[j] = 1; }
    else { yCol.set([.55, .62, .8], j * 3); ySz[j] = i <= ti ? 12 : 9; yAl[j] = i <= ti ? .38 : .16; } }
  yGeo.attributes.aCol.needsUpdate = yGeo.attributes.aSize.needsUpdate = yGeo.attributes.aAl.needsUpdate = true;
  const m = A.monthKey();
  P.forEach(p => {
    const k = A.kr(p.g), done = p.g.monthly ? A.savedIn(m) : A.dayLogs(t).some(l => l.g === p.g.id);
    const was = p.done; p.pct = clamp(k.pct, 0, 1); p.exp = Math.min(1, k.exp); p.done = done ? 1 : 0; p.k_ = k;
    p.urg = pre ? 0 : clamp((p.exp - p.pct) * 2.2, 0, 1);
    if (p.arc) { sys.remove(p.arc); p.arc.geometry.dispose(); }
    p.arc = new THREE.Mesh(arcGeo(p.R, START, Math.max(START + .001, ang(p.pct)), true), new THREE.MeshBasicMaterial({ color: new THREE.Color(p.g.c).multiplyScalar(1.4), toneMapped: false, transparent: true, opacity: .85 }));
    sys.add(p.arc);
    if (p.gap) { sys.remove(p.gap); p.gap.geometry.dispose(); }
    const a1 = ang(p.pct), a2 = ang(p.exp);
    p.gap = new THREE.Line(arcGeo(p.R + .001, Math.min(a1, a2), Math.max(a1, a2) + .0001), new THREE.LineDashedMaterial({ color: p.pct >= p.exp ? 0x4ade80 : 0xfb7185, dashSize: .12, gapSize: .1, transparent: true, opacity: .75 }));
    p.gap.computeLineDistances(); sys.add(p.gap);
    const c30 = A.actCount(p.g, 30); for (let i = 0; i < 8; i++) moonLit[p.k * 8 + i] = c30[i];
    plEls[p.k].classList.toggle('done', !!done); plEls[p.k].querySelector('i').textContent = done ? '✓' : '';
    plEls[p.k].querySelector('.pv').textContent = Math.round(p.pct * 100) + '%';
    if (done && !was && p._synced) p.vel.y += 2.2; // elastic hop when it lights up
    p._synced = true;
  });
  for (let i = 0; i < 64; i++) { const g = A.GOALS[Math.floor(i / 8)]; if (moonLit[i]) col.set(g.c).multiplyScalar(1.8 + Math.min(1.5, moonLit[i] * .2)); else col.setRGB(.16, .19, .26); moons.setColorAt(i, col); }
  moons.instanceColor.needsUpdate = true;
  const ser = A.series(), v = ser[ser.length - 1].v, a = A.areasOn(t), T = S.set.daily;
  coreMat.uniforms.uPow.value = Math.min(1.05, .35 + Math.max(0, v - 1) * 1.4 + a / T * .4);
  core.userData.s = 1 + Math.min(.45, Math.max(-.3, (v - 1) * .6));
  $('#hDate').textContent = A.fmtD(t);
  $('#hDay').textContent = pre ? '2027까지 D-' + A.diffD(t, A.Y0) : 'Day ' + (ti + 1) + ' / 365';
  countTo($('#hIdx'), v);
  $('#hToday').innerHTML = `<b>${a}/${T}</b> 오늘 · 연속 ${A.streak()}일`;
  D = { v, a, T };
  drawChips(); updateHint();
  if (focusK >= 0) renderFocus(focusK); else if (focusK === -2) renderCore();
}
let cnt = { el: null, from: 1, to: 1, t0: 0 };
function countTo(el, v) { const cur = parseFloat(el.dataset.v || '1'); cnt = { el, from: cur, to: v, t0: performance.now() }; el.dataset.v = v; if (REDUCE) { el.textContent = v.toFixed(2) + '×'; cnt.el = null; } }
function tickCount(now) { if (!cnt.el) return; const k = Math.min(1, (now - cnt.t0) / 900), e = 1 - Math.pow(1 - k, 3); cnt.el.textContent = (cnt.from + (cnt.to - cnt.from) * e).toFixed(2) + '×'; if (k >= 1) cnt.el = null; }
function updateHint() {
  const h = $('#hHint');
  if (focusK !== -1 || !$('#cmdk').hidden) { h.textContent = ''; return; }
  if (!A.S.logs.length) h.textContent = '아래 칩을 한 번 누르면 오늘 체크 · 꾹 누르면 자세히 기록';
  else if (mode === 'compare') h.textContent = '기둥 = 진도 · 흰 고리 = 오늘 있어야 할 높이(유령)';
  else if (mode === 'timeline') h.textContent = '위아래로 끌어 시간 이동 · 8줄 = 8개 영역';
  else if (!A.S.set.hinted3d) h.textContent = '뒤처진 목표는 핵 쪽으로 끌려와 붉게 깜빡여요';
  else h.textContent = '';
}

/* ---------- action bar: one-tap check chips ---------- */
const qchips = $('#qchips');
function drawChips() {
  const t = A.today(), m = A.monthKey();
  qchips.innerHTML = A.GOALS.map((g, k) => { const done = g.monthly ? A.savedIn(m) : A.dayLogs(t).some(l => l.g === g.id); const p = P[k];
    return `<button class="qc ${done ? 'done' : ''} ${p.urg > .35 && !done ? 'hot' : ''}" data-qc="${k}" style="--gc:${g.c}" aria-label="${g.n}: ${done ? '오늘 완료, 눌러서 수정' : '한 번 눌러 오늘 체크, 꾹 눌러 자세히'}"><span>${g.e}</span><i>${done ? '✓' : ''}</i></button>`; }).join('');
}
let lp = null, lpFired = false;
qchips.addEventListener('pointerdown', e => { const b = e.target.closest('[data-qc]'); if (!b) return; lpFired = false; clearTimeout(lp);
  lp = setTimeout(() => { lpFired = true; A.haptic(18); A.openLog(A.GOALS[+b.dataset.qc].id); }, 480); });
['pointerup', 'pointerleave', 'pointercancel'].forEach(ev => qchips.addEventListener(ev, () => clearTimeout(lp)));
qchips.addEventListener('contextmenu', e => e.preventDefault());
qchips.addEventListener('click', e => { const b = e.target.closest('[data-qc]'); if (!b || lpFired) return; A.quickLog(A.GOALS[+b.dataset.qc].id); });

/* ---------- focus field ---------- */
const fp = $('#fp');
function setDim(on) { document.body.classList.toggle('odim', !!on); }
function focus(k, opts = {}) {
  if (k < 0 || k > 7) return; if (!opts.silent && focusK !== k) pushHist();
  focusK = k; if (!A.S.set.hinted3d) { A.S.set.hinted3d = 1; A.save(); }
  rig.tr = mode === 'explore' ? 5.2 : 4.4; rig.tph = mode === 'compare' ? 1.25 : .85; rig.snap = .35;
  tone(SCALE[k], .7, .045); A.haptic(8); renderFocus(k); setDim(true); closeCmd(); updateHint();
}
function focusCore(opts = {}) { if (!opts.silent) pushHist(); if (mode !== 'explore') setMode('explore', { silent: true, force: true }); focusK = -2; rig.tr = 14; rig.tph = .8; rig.snap = .35; tone(196, .9, .05); renderCore(); setDim(true); updateHint(); }
function closeFocus(quiet) { const was = focusK; focusK = -1; fp.hidden = true; mlEls.forEach(e => e.hidden = true); if ($('#cmdk').hidden) setDim(false); if (!quiet && was !== -1) applyCam(camFor(mode)); updateHint(); }
function renderFocus(k) {
  const p = P[k], g = p.g, k_ = p.k_ || A.kr(g), [st, cl] = A.status(g, k_), lc = A.leadCount(g);
  const diff = Math.round((p.pct - p.exp) * 100), pre = A.today() < A.Y0;
  fp.style.setProperty('--gc', g.c); fp.hidden = false;
  fp.innerHTML = `<div class="fh"><span class="fe">${g.e}</span><div><b>${g.n}</b><span>${A.esc(g.t)}</span></div><button class="fx" data-fx aria-label="닫기 (Esc)">✕</button></div>
   <div class="fkr"><b class="num">${A.esc(k_.big)}</b><span class="pill ${cl}">${st}</span></div>
   <div class="fline"><span>${p.done ? (g.monthly ? '✓ 이번 달 저축 완료' : '✓ 오늘 기록함') : (g.monthly ? '이번 달 저축 전' : '오늘 아직')}</span><span>${pre ? '시즌 전' : (diff >= 0 ? '👻 유령보다 +' + diff + '%' : '👻 유령까지 ' + (-diff) + '%')}</span>${g.monthly ? '' : `<span>${A.esc(g.lead.txt)} ${lc}/${g.lead.n}</span>`}</div>
   <div class="fbtns">${p.done ? `<button class="big-btn" data-flog>✎ 오늘 기록 수정</button>` : `<button class="big-btn" data-fquick>✓ ${g.monthly ? '저축 도장' : '오늘 체크'}</button>`}<button class="big-btn ghost" data-fdetail>+ 자세히</button><button class="big-btn ghost" data-fgoal>목표</button></div>
   <p class="fsub">${p.urg > .35 ? '🧲 계획보다 뒤처져 핵 쪽으로 끌려왔어요. 한 번이면 궤도로 돌아가요. ' : ''}주변 위성 = 만다라트 행동 · 누르면 바로 기록</p>`;
  mlEls.forEach((e, i) => { e.hidden = false; e.textContent = g.sa[i]; e.classList.toggle('lit', !!moonLit[k * 8 + i]); e.style.setProperty('--gc', g.c); e.setAttribute('aria-label', g.acts[i] + ' 기록하기'); e._w = 0; });
}
function renderCore() {
  const ser = A.series(), v = ser[ser.length - 1].v, a = A.areasOn(A.today()), T = A.S.set.daily;
  fp.style.setProperty('--gc', '#7dd3fc'); fp.hidden = false; mlEls.forEach(e => e.hidden = true);
  fp.innerHTML = `<div class="fh"><span class="fe">🌀</span><div><b>나, 2027</b><span>성장 지수 ${v.toFixed(2)}배 · ${ser.length}일째</span></div><button class="fx" data-fx aria-label="닫기 (Esc)">✕</button></div>
   <div class="fline"><span>오늘 ${a}/${T} 영역</span><span>연속 ${A.streak()}일 · 최고 ${A.bestStreak()}일</span><span>매일 1%였다면 ${Math.pow(1.01, Math.max(0, ser.length - 1)).toFixed(2)}배</span></div>
   <p class="fsub" style="margin-top:8px">${a >= T ? '🔥 오늘의 1% 달성. 핵이 가장 밝게 타오르고 있어요.' : a ? '아래 칩 ' + (T - a) + '개만 더 누르면 오늘의 1%.' : '아래 칩을 한 번만 눌러도 흐름이 이어져요.'}</p>
   <div class="fbtns"><button class="big-btn" data-holo="ring">오늘 한눈에 (2D)</button><button class="big-btn ghost" data-holo="capsule">타임캡슐</button></div>`;
}
fp.addEventListener('click', e => {
  const b = e.target.closest('button'); if (!b) return; const g = focusK >= 0 ? P[focusK].g : null;
  if (b.dataset.fx != null) closeFocus();
  else if (b.dataset.fquick != null) A.quickLog(g.id);
  else if (b.dataset.flog != null || b.dataset.fdetail != null) A.openLog(g.id);
  else if (b.dataset.fgoal != null) A.openGoal(g.id);
  else if (b.dataset.holo) A.openHolo(b.dataset.holo);
});
function tapMoon(i) { const k = Math.floor(i / 8), j = i % 8; tone(SCALE[j] * 2, .35, .035, 'triangle'); A.haptic(6); A.openLog(P[k].g.id, j); }
$('#hCore').addEventListener('click', () => focusCore());

/* ---------- mode segment, reset ---------- */
const seg = $('#modeSeg');
function drawSeg() { seg.querySelectorAll('[data-mode3]').forEach(b => { const on = b.dataset.mode3 === mode; b.classList.toggle('on', on); b.setAttribute('aria-checked', on); }); }
seg.addEventListener('click', e => { const b = e.target.closest('[data-mode3]'); if (b) setMode(b.dataset.mode3); });
$('#resetBtn').onclick = resetView;
$('#mini').onclick = resetView;

/* ---------- command palette ---------- */
const cmdk = $('#cmdk'), cin = $('#cmdIn'), clist = $('#cmdList');
let cItems = [], cSel = 0;
function commands() {
  const out = [], t = A.today(), m = A.monthKey();
  A.GOALS.forEach((g, k) => {
    const done = g.monthly ? A.savedIn(m) : A.dayLogs(t).some(l => l.g === g.id);
    out.push({ t: `${g.e} ${g.n}`, s: '목표로 이동 · ' + g.t, k: (k + 1) + '', run: () => focus(k) });
    out.push({ t: done ? `✎ 오늘 ${g.n} 기록 수정` : `✓ 오늘 ${g.n} 체크`, s: g.monthly ? '이번 달 저축 도장' : done ? '이미 기록함 · 열어서 수정' : '지난 값으로 1탭 기록 · 되돌리기 가능', k: 'Shift+' + (k + 1), run: () => A.quickLog(g.id) });
    g.acts.forEach((a, j) => out.push({ t: `${g.e} ${a}`, s: g.n + ' · 만다라트 행동 기록', act: 1, run: () => A.openLog(g.id, j) }));
  });
  out.push({ t: '🪐 탐색 보기', s: '궤도계', k: 'E', run: () => setMode('explore') }, { t: '📊 비교 보기', s: '진도 기둥 vs 유령 높이', k: 'C', run: () => setMode('compare') }, { t: '🛣️ 타임라인 보기', s: '1년이 길로 펼쳐져요', k: 'T', run: () => setMode('timeline') });
  out.push({ t: '⟲ 처음 보기로', s: '방향을 잃었을 때', k: 'R', run: resetView }, { t: '↩ 이전 보기', s: '마지막 보기 전환 되돌리기', k: '⌫', run: back });
  out.push({ t: '🏁 레이스', s: '패널 · 유령과 경주', run: () => A.openHolo('race') }, { t: '✨ 별자리', s: '패널 · 만다라트 64칸', run: () => A.openHolo('stars') }, { t: '⭕ 나이테', s: '패널 · 2D 오늘 한눈에', run: () => A.openHolo('ring') }, { t: '💌 타임캡슐 · 설정 · 백업', s: '패널', run: () => A.openHolo('capsule') });
  out.push({ t: A.S.set.sound ? '🔇 소리 끄기' : '🔊 소리 켜기', s: '효과음', run: () => { A.S.set.sound = A.S.set.sound ? 0 : 1; A.save(); A.toast(A.S.set.sound ? '🔊 소리 켬' : '🔇 소리 끔'); tone(659, .4, .05); } });
  out.push({ t: '▦ 2D 모드로 전환', s: '가장 가볍고 선명한 화면', run: () => A.set2D() });
  return out;
}
function score(it, q) { const s = (it.t + ' ' + it.s).toLowerCase(); const i = s.indexOf(q); if (i >= 0) return 3 - i / 100 - (it.act ? .5 : 0); let n = 0; for (const ch of s) { if (ch === q[n]) n++; if (n === q.length) return 1; } return 0; }
function drawCmd() {
  const q = cin.value.trim().toLowerCase(); const all = commands();
  cItems = (q ? all.map(it => [it, score(it, q)]).filter(x => x[1] > 0).sort((a, b) => b[1] - a[1]).map(x => x[0]) : all.filter(it => !it.act)).slice(0, 40);
  cSel = Math.min(cSel, Math.max(0, cItems.length - 1));
  clist.innerHTML = cItems.length ? cItems.map((it, i) => `<li role="option" aria-selected="${i === cSel}" data-ci="${i}" class="${i === cSel ? 'sel' : ''}"><div><b>${A.esc(it.t)}</b><span>${A.esc(it.s)}</span></div>${it.k ? `<kbd>${it.k}</kbd>` : ''}</li>`).join('') : '<li class="none">찾는 항목이 없어요</li>';
  const el = clist.querySelector('.sel'); el && el.scrollIntoView({ block: 'nearest' });
}
function openCmd(q) { cmdk.hidden = false; cin.value = q || ''; cSel = 0; drawCmd(); setDim(true); setTimeout(() => cin.focus(), 30); updateHint(); }
function closeCmd() { if (cmdk.hidden) return; cmdk.hidden = true; cin.blur(); if (focusK === -1) setDim(false); updateHint(); }
function runCmd(i) { const it = cItems[i]; if (!it) return; closeCmd(); it.run(); }
cin.addEventListener('input', () => { cSel = 0; drawCmd(); });
cin.addEventListener('keydown', e => {
  if (e.key === 'ArrowDown') { cSel = Math.min(cItems.length - 1, cSel + 1); drawCmd(); e.preventDefault(); }
  else if (e.key === 'ArrowUp') { cSel = Math.max(0, cSel - 1); drawCmd(); e.preventDefault(); }
  else if (e.key === 'Enter' && !e.isComposing) { runCmd(cSel); e.preventDefault(); }
  else if (e.key === 'Escape') { closeCmd(); e.preventDefault(); }
});
clist.addEventListener('click', e => { const li = e.target.closest('[data-ci]'); if (li) runCmd(+li.dataset.ci); });
cmdk.addEventListener('click', e => { if (e.target === cmdk) closeCmd(); });
$('#cmdOpen').onclick = () => openCmd('');

/* ---------- keyboard ---------- */
addEventListener('keydown', e => {
  const inHolo = document.body.classList.contains('holo'), sheetOn = $('#sheet') && $('#sheet').classList.contains('on');
  if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') { if (inHolo || sheetOn) return; e.preventDefault(); cmdk.hidden ? openCmd('') : closeCmd(); return; }
  if (!document.body.classList.contains('m3d') || inHolo || sheetOn || !cmdk.hidden || /INPUT|TEXTAREA|SELECT/.test(e.target.tagName) || e.metaKey || e.ctrlKey || e.altKey) return;
  const k = e.key, lk = k.toLowerCase();
  if (k === '/' || lk === 'k') { e.preventDefault(); openCmd(''); }
  else if (lk === 'r') resetView();
  else if (lk === 'e') setMode('explore'); else if (lk === 'c') setMode('compare'); else if (lk === 't') setMode('timeline');
  else if (k === 'Backspace') { e.preventDefault(); back(); }
  else if (k === 'Escape') { if (focusK !== -1) closeFocus(); }
  else if (/^Digit[1-8]$/.test(e.code)) { const n = +e.code.slice(5) - 1; if (e.shiftKey) A.quickLog(A.GOALS[n].id); else focus(n); }
  else if (e.code === 'Digit0') focusCore();
  else if (k === 'ArrowLeft') rig.tth -= .25; else if (k === 'ArrowRight') rig.tth += .25;
  else if (k === 'ArrowUp') { if (mode === 'timeline') { rig.tz = clamp(rig.tz - 1.5, -ROAD / 2, ROAD / 2); rig.ttgt.z = rig.tz; } else rig.tph -= .15; }
  else if (k === 'ArrowDown') { if (mode === 'timeline') { rig.tz = clamp(rig.tz + 1.5, -ROAD / 2, ROAD / 2); rig.ttgt.z = rig.tz; } else rig.tph += .15; }
  else if (k === '+' || k === '=') rig.tr *= .85; else if (k === '-') rig.tr *= 1.15;
});

/* ---------- minimap (orientation) ---------- */
const mini = $('#minic'), mx = mini.getContext('2d'), minit = $('#minit');
function drawMini() {
  const S2 = 184, c = S2 / 2; mx.clearRect(0, 0, S2, S2);
  mx.fillStyle = 'rgba(8,12,26,.8)'; mx.beginPath(); mx.arc(c, c, c - 2, 0, TAU); mx.fill();
  mx.strokeStyle = 'rgba(125,211,252,.35)'; mx.lineWidth = 2; mx.stroke();
  if (mode === 'compare') {
    mx.fillStyle = 'rgba(255,255,255,.15)'; mx.fillRect(24, 140, 136, 2);
    P.forEach((p, k) => { const x = 22 + k * 18, h = 96 * p.pct; mx.fillStyle = p.g.c; mx.fillRect(x, 140 - h, 12, h); mx.fillStyle = '#fff'; mx.fillRect(x - 2, 139 - 96 * p.exp, 16, 3); });
    minit.textContent = '비교'; return;
  }
  if (mode === 'timeline') {
    mx.fillStyle = 'rgba(255,255,255,.12)'; mx.fillRect(c - 18, 20, 36, 144);
    const yT = 20 + todayF() * 144; mx.fillStyle = '#7dd3fc'; mx.fillRect(c - 26, yT - 2, 52, 4);
    const fv = clamp(.5 - (rig.tgt.z - 5) / ROAD, 0, 1), yv = 20 + fv * 144; mx.strokeStyle = '#fff'; mx.lineWidth = 3; mx.strokeRect(c - 30, yv - 14, 60, 28);
    minit.textContent = Math.min(12, Math.floor(fv * 12) + 1) + '월'; return;
  }
  const sc = (c - 10) / (RING0 + 8 * LANE), rot = sys.rotation.y, cs = Math.cos(rot), sn = Math.sin(rot);
  // world (x,z) of an object in sys, rotated by sys.rotation.y, mapped to top-down canvas
  const rp = (x, z) => [c + (x * cs + z * sn) * sc, c + (-x * sn + z * cs) * sc];
  P.forEach(p => { mx.strokeStyle = p.g.c + '55'; mx.lineWidth = 1; mx.beginPath(); mx.arc(c, c, p.R * sc, 0, TAU); mx.stroke(); });
  const [gx, gy] = rp(0, -(RING0 + 8 * LANE)); mx.strokeStyle = '#7dd3fc'; mx.lineWidth = 3; mx.beginPath(); mx.moveTo(c, c); mx.lineTo(gx, gy); mx.stroke();
  const cx = camera.position.x, cz = camera.position.z, a = Math.atan2(-cz, -cx); // looking direction
  mx.save(); mx.translate(c, c); mx.rotate(a); mx.fillStyle = 'rgba(255,255,255,.16)'; mx.beginPath(); mx.moveTo(0, 0); mx.arc(0, 0, c - 4, -.42, .42); mx.closePath(); mx.fill(); mx.restore();
  P.forEach(p => { const [x, y] = rp(p.pos.x, p.pos.z); mx.fillStyle = p.g.c; mx.beginPath(); mx.arc(x, y, focusK === p.k ? 8 : 5, 0, TAU); mx.fill(); if (focusK === p.k) { mx.strokeStyle = '#fff'; mx.lineWidth = 2; mx.stroke(); } });
  mx.fillStyle = '#bae6fd'; mx.beginPath(); mx.arc(c, c, 5, 0, TAU); mx.fill();
  minit.textContent = '';
}

/* ---------- events from app ---------- */
addEventListener('onepct:data', sync);
addEventListener('onepct:logged', e => { const k = A.GOALS.findIndex(g => g.id === e.detail.g); if (k < 0) return;
  P[k].mesh.getWorldPosition(tmpV); fireBurst(tmpV.clone(), P[k].g.c); P[k].vel.y += 3;
  tone(SCALE[k], .5, .05); tone(SCALE[k] * 1.5, .6, .04, 'sine', .09); tone(SCALE[k] * 2, .8, .035, 'sine', .18); });

/* ---------- context loss ---------- */
let lost = false;
canvas.addEventListener('webglcontextlost', e => { e.preventDefault(); lost = true; $('#glfail').hidden = false; });
canvas.addEventListener('webglcontextrestored', () => location.reload());
$('#glre').onclick = () => location.reload(); $('#gl2d').onclick = () => A.set2D();

/* ---------- resize ---------- */
function resize() {
  const w = innerWidth, h = innerHeight; renderer.setPixelRatio(dprMax()); renderer.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix();
  const px = h * renderer.getPixelRatio() / (2 * Math.tan(camera.fov * Math.PI / 360));
  yMat.uniforms.uPx.value = px * .02; yMat.uniforms.uMax.value = 15 * renderer.getPixelRatio(); starMat.uniforms.uPx.value = renderer.getPixelRatio();
  if (composer) { composer.setPixelRatio(renderer.getPixelRatio()); composer.setSize(w, h); bloom && bloom.resolution.set(w / 2, h / 2); }
  if (focusK === -1) applyCam(camFor(mode));
}
addEventListener('resize', resize);

/* ---------- physics + morph + render loop ---------- */
const KS = 7, KR = 18, KD = 4.5, REP = 1.75;
const tgtE = new THREE.Vector3(), tgtC = new THREE.Vector3(), tgtT = new THREE.Vector3(), tgt = new THREE.Vector3(), f = new THREE.Vector3(), d = new THREE.Vector3();
const mlItems = [];
let t = 0, last = performance.now(), perfAcc = 0, perfN = 0, perfChecked = false, miniT = 0;
const paused = () => document.hidden || document.body.classList.contains('holo') || lost || !document.body.classList.contains('m3d');
function frame(now) {
  requestAnimationFrame(frame);
  if (paused()) { last = now; return; }
  const dt = Math.min(.05, (now - last) / 1000); last = now; t += dt;
  if (!perfChecked && t > 1.5) { perfAcc += dt; perfN++; if (perfN >= 90) { perfChecked = true; if (perfAcc / perfN > .028 && !lite) { lite = true; composer = null; bloom = null; renderer.setPixelRatio(1); resize(); } } }
  // phase-transition weights
  const km = REDUCE ? 1 : 1 - Math.exp(-dt * 3.2);
  for (const m in W) W[m] += ((m === mode ? 1 : 0) - W[m]) * km;
  const e = W.explore, c = W.compare, tl = W.timeline, dim = document.body.classList.contains('odim') ? 1 : 0;
  if (!REDUCE && mode === 'explore' && focusK === -1) sys.rotation.y += dt * .012;
  else if (mode !== 'explore') sys.rotation.y += normAng(-sys.rotation.y) * km;
  const fT = todayF(), zT = roadZ(fT);
  // planets: spring toward blended target, gravity (urgency) pulls inward, magnetic repulsion between bodies
  P.forEach((p, k) => {
    const rad = p.R * (1 - .24 * p.urg), a = ang(p.pct);
    tgtE.set(Math.cos(a) * rad, 0, Math.sin(a) * rad);
    tgtC.set((k - 3.5) * 1.45, p.pct * 6 + .55, 0);
    tgtT.set((k - 3.5) * RLANE, .55, zT);
    tgt.set(0, 0, 0).addScaledVector(tgtE, e).addScaledVector(tgtC, c).addScaledVector(tgtT, tl);
    f.copy(tgt).sub(p.pos).multiplyScalar(KS);
    if (e > .5) for (const q of P) { if (q === p) continue; d.copy(p.pos).sub(q.pos); d.y = 0; const dist = d.length() || .001; if (dist < REP) f.addScaledVector(d.divideScalar(dist), (REP - dist) * KR * e); }
    p.vel.addScaledVector(f, dt); p.vel.multiplyScalar(Math.exp(-KD * dt));
    if (REDUCE) { p.pos.copy(tgt); p.vel.set(0, 0, 0); } else p.pos.addScaledVector(p.vel, dt);
    p.mesh.position.copy(p.pos); if (!REDUCE) p.mesh.position.y += Math.sin(t * .9 + k) * .05 * e;
    p.mesh.scale.setScalar((1 - tl * .4) * (focusK === k ? 1.15 : 1));
    p.mesh.rotation.y += dt * (.25 + k * .03);
    const u = p.mat.uniforms; u.uT.value = t; u.uDone.value += (p.done - u.uDone.value) * km;
    u.uHover.value += ((focusK === k ? .8 : 0) - u.uHover.value) * km;
    u.uDim.value += ((dim && focusK !== k ? .75 : 0) - u.uDim.value) * km;
    u.uHeat.value += ((e > .5 && !p.done ? p.urg : 0) - u.uHeat.value) * km;
    p.glow.material.opacity = u.uDone.value * (.5 + (REDUCE ? 0 : Math.sin(t * 2 + k) * .1)) * (1 - u.uDim.value);
    const ga = ang(p.exp);
    tgtE.set(Math.cos(ga) * p.R, .32, Math.sin(ga) * p.R); tgtC.set((k - 3.5) * 1.45, p.exp * 6, 0);
    p.ghost.position.set(0, 0, 0).addScaledVector(tgtE, e).addScaledVector(tgtC, c).addScaledVector(tgtT, tl);
    p.ghost.material.opacity = .7 * e * (1 - u.uDim.value * .7); p.ghost.visible = e > .02; p.ghost.rotation.x += dt * .6; p.ghost.rotation.y += dt * .9;
    p.track.material.opacity = (p.done ? .32 : .12) * e * (1 - dim * .75);
    if (p.arc) p.arc.material.opacity = .85 * e * (1 - u.uDim.value * .9);
    if (p.gap) p.gap.material.opacity = .75 * e * (1 - u.uDim.value * .8);
    const cv = c > .02;
    p.col.visible = p.colGhost.visible = p.colBase.visible = cv;
    if (cv) { const x = (k - 3.5) * 1.45; p.col.position.set(x, 0, 0); p.col.scale.set(1, Math.max(.001, p.pct * 6 * c), 1); p.col.material.opacity = .5 * c * (1 - u.uDim.value * .7);
      p.colGhost.position.set(x, p.exp * 6, 0); p.colGhost.material.opacity = .9 * c * (1 - u.uDim.value * .6); p.colBase.position.set(x, 0, 0); p.colBase.material.opacity = .05 * c; }
  });
  const ev = Math.max(.001, e);
  core.scale.setScalar((core.userData.s || 1) * ev); core.visible = coreHalo.visible = e > .02;
  coreHalo.scale.setScalar(4.2 * ev); coreHalo.material.opacity = (.22 + Math.min(.35, D.a / D.T * .3)) * e * (1 - dim * .6);
  coreMat.uniforms.uT.value = t; coreMat.uniforms.uDim.value = dim && focusK !== -2 ? .7 : 0; core.rotation.y += dt * .08;
  starMat.uniforms.uT.value = t; starMat.uniforms.uDim.value += (dim - starMat.uniforms.uDim.value) * km;
  yMat.uniforms.uTl.value = tl; yMat.uniforms.uCmp.value = c; yMat.uniforms.uDim.value += ((dim && focusK >= 0 ? 1 : 0) - yMat.uniforms.uDim.value) * km;
  if (yMat.uniforms.uGrow.value < 1) yMat.uniforms.uGrow.value = Math.min(1, yMat.uniforms.uGrow.value + dt * .55);
  gate.material.opacity = .25 * e;
  const ti = A.dayIdx(A.today()), aT = ang(fT), rB = RING0 + 3.5 * LANE, inYear = ti >= 0 && ti < NY;
  beam.position.set(Math.cos(aT) * rB * e, 0, Math.sin(aT) * rB * e + zT * tl); beam.scale.y = ev; beam.visible = inYear && e > .05;
  beamTip.position.set(Math.cos(aT) * rB * e, 2.5 * e, Math.sin(aT) * rB * e + zT * tl); beamTip.visible = inYear && e > .05;
  todayBar.position.set(0, .02, zT); todayBar.material.opacity = .9 * tl; todayBar.visible = tl > .02;
  sys.updateMatrixWorld();
  // moons
  mlItems.length = 0;
  for (let i = 0; i < 64; i++) {
    const p = P[Math.floor(i / 8)], j = i % 8; p.mesh.getWorldPosition(tmpV);
    const a = (REDUCE ? 0 : t * (.35 + p.k * .02)) + j * TAU / 8, r = p.g.monthly ? .9 : .82, inc = .5 + (j % 2) * .35;
    tmpV.x += Math.cos(a) * r; tmpV.y += Math.sin(a) * r * Math.sin(inc) * .5; tmpV.z += Math.sin(a) * r * Math.cos(inc);
    const vis = focusK === p.k ? 1 : (e + c * .6) * (dim ? .35 : 1);
    tmpS.setScalar((moonLit[i] ? 1.05 + Math.min(.9, moonLit[i] * .12) : .75) * Math.max(.001, vis));
    tmpM.compose(tmpV, tmpQ, tmpS); moons.setMatrixAt(i, tmpM);
    if (focusK === p.k) { const q = proj(tmpV, 10); mlItems.push({ el: mlEls[j], x: q && q[0], y: q && q[1], op: 1, keep: true }); }
  }
  moons.instanceMatrix.needsUpdate = true;
  if (bLife > 0) { bLife -= dt * .8; for (let i = 0; i < BN * 3; i++) { bPos[i] += bVel[i] * dt; bVel[i] *= .96; } bGeo.attributes.position.needsUpdate = true; bMat.opacity = Math.max(0, bLife); if (bLife <= 0) burst.visible = false; }
  if (bloom) bloom.strength += ((dim ? .2 : .55) - bloom.strength) * km;
  updateRig(dt);
  rig.off += ((focusK !== -1 ? .17 : 0) - rig.off) * km;
  if (Math.abs(rig.off) > .001) camera.setViewOffset(innerWidth, innerHeight, 0, rig.off * innerHeight, innerWidth, innerHeight); else if (camera.view && camera.view.enabled) camera.clearViewOffset();
  if (composer) composer.render(); else renderer.render(scene, camera);
  // labels (crisp DOM layer above the GL)
  const far = focusK >= 0;
  const items = P.map((p, k) => { p.mesh.getWorldPosition(tmpV); if (c > .02 && focusK !== k) tmpV.lerp(tmpV2.set((k - 3.5) * 1.45, -.35, 0), c); const q = proj(tmpV, 14); return { el: plEls[k], x: q && q[0], y: q && q[1], op: far ? (focusK === k ? 1 : .15) : (dim ? .25 : 1), keep: focusK === k }; });
  layout(far ? items.concat(mlItems) : items);
  plEls.forEach((el, k) => el.classList.toggle('named', far && focusK === k));
  moEls.forEach((el, m) => { tmpV.copy(moRing[m]).multiplyScalar(e).addScaledVector(moRoad[m], tl).applyMatrix4(sys.matrixWorld); const q = proj(tmpV, -6);
    if (q) el.style.transform = `translate(${q[0].toFixed(1)}px,${q[1].toFixed(1)}px) translate(-50%,0)`; el.style.opacity = q && q[1] > 150 && q[1] < innerHeight - 150 && !far && c < .3 && !dim ? .7 : 0; });
  tickCount(now);
  if ((miniT += dt) > .1) { miniT = 0; drawMini(); }
}
function updateRig(dt) {
  const k = REDUCE ? 1 : 1 - Math.exp(-dt * (rig.snap > 0 ? 9 : 4.2)); if (rig.snap > 0) rig.snap -= dt;
  if (!drag.on) { rig.tth += rig.vth; rig.tph += rig.vph; rig.vth *= .9; rig.vph *= .9; if (!REDUCE && focusK === -1 && mode === 'explore' && Math.abs(rig.vth) < 1e-4) rig.tth += dt * .03; }
  rig.tph = clamp(rig.tph, .22, 1.45); rig.tr = clamp(rig.tr, 2.4, 70);
  if (focusK >= 0) P[focusK].mesh.getWorldPosition(rig.ttgt); else if (focusK === -2) rig.ttgt.set(0, 0, 0);
  rig.th += (rig.tth - rig.th) * k; rig.ph += (rig.tph - rig.ph) * k; rig.r += (rig.tr - rig.r) * k; rig.tgt.lerp(rig.ttgt, k);
  rig.par.lerp(rig.tpar, 1 - Math.exp(-dt * 3));
  const s = Math.sin(rig.ph);
  camera.position.set(rig.tgt.x + rig.r * s * Math.sin(rig.th) + rig.par.x * rig.r * .02, rig.tgt.y + rig.r * Math.cos(rig.ph) + rig.par.y * rig.r * .015, rig.tgt.z + rig.r * s * Math.cos(rig.th));
  camera.lookAt(rig.tgt);
}

/* ---------- boot ---------- */
document.body.dataset.mode3 = mode; drawSeg();
rig.tr = overviewR();
buildComposer(); resize(); sync();
requestAnimationFrame(frame);
window.__orbitReady = true;
document.body.classList.add('orbit-ready');
window.ORBIT = { setMode, focus, focusCore, resetView, back, openCmd, closeCmd, get mode() { return mode; }, get focusK() { return focusK; } };
