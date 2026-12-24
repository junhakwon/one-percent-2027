// 1% 2027 — "꿈의 빌딩" (Building of Dreams). An octagonal tower you walk through in first person.
// L = lobby with a receptionist; floors 1–8 = the 8 goals. Mandal-art layout on every floor: the goal is the
// core in the middle (the elevator shaft), its 8 actions are the 8 walls, and scrolls are pinned on the action they belong to.
// Every floor has its own worker (a woman, a robot, a monkey, …). Phone: drag bottom-left to walk, drag elsewhere to look.
// PC: WASD / arrows to walk, drag to look, click to interact. All data goes through window.APP (index.html).
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';

const A = window.APP;
const REDUCE = matchMedia('(prefers-reduced-motion: reduce)').matches;
const TAU = Math.PI * 2;
const $ = s => document.querySelector(s);
const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
const ease = t => t < .5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;
const lerp = (a, b, t) => a + (b - a) * t;
const FONT = '-apple-system,BlinkMacSystemFont,"Apple SD Gothic Neo","Malgun Gothic","Noto Sans KR",sans-serif';
const DOW = ['일', '월', '화', '수', '목', '금', '토'];
const hash = s => { let h = 2166136261; for (const ch of String(s)) { h ^= ch.charCodeAt(0); h = Math.imul(h, 16777619); } return h >>> 0; };
const angWrap = a => Math.atan2(Math.sin(a), Math.cos(a));

/* ---------- geometry ---------- */
const AP = 7, FH = 3.4, SIDE = 2 * AP * Math.tan(Math.PI / 8), RV = AP / Math.cos(Math.PI / 8);
const SR = 1.3, SSIDE = 2 * SR * Math.tan(Math.PI / 8);            // elevator shaft (the mandal-art core)
const TH = k => Math.PI / 8 + k * Math.PI / 4;                       // wall k faces dir (sin, cos)
const ELA = TH(0);                                                   // elevator door + lobby entrance face this way
const EYE = 1.6;
const BW = 4.7, BH = 2.3, BY = 1.6;                                  // action boards
const PT = (a, r) => [Math.sin(a) * r, Math.cos(a) * r];
const DESK_A = Math.PI + Math.PI / 8, DESK_R = 4.0;                  // worker's desk on every office floor (behind the core)
const FLOORS = 9;                                                    // 0 = lobby, f = goal f-1

/* ---------- styles + DOM ---------- */
const css = document.createElement('style');
css.textContent = `
#orbit #gl{width:100%;height:100%;display:block;touch-action:none}
#bdl{position:absolute;inset:0;pointer-events:none;overflow:hidden}
#bdl>*{position:absolute;left:0;top:0;will-change:transform}
.bsay{padding:8px 12px;border-radius:14px;background:#fff;color:#1d2333;font:700 14px/1.3 ${FONT};box-shadow:0 6px 18px rgba(0,0,0,.3);max-width:260px;white-space:normal;text-align:center;opacity:0;transition:opacity .2s}
.bsay::after{content:'';position:absolute;left:50%;bottom:-6px;margin-left:-6px;border:6px solid transparent;border-bottom:0;border-top-color:#fff}
.bsay i{display:block;font-style:normal;font-size:11px;color:#9a7b55;margin-bottom:2px}
.bd-top{position:absolute;top:calc(var(--sa-t) + 10px);left:12px;right:12px;display:flex;justify-content:space-between;align-items:flex-start;gap:8px;pointer-events:none;color:#fff;text-shadow:0 2px 10px rgba(0,0,0,.6)}
.bd-top .l b{display:block;font:800 15px/1.2 ${FONT}}
.bd-top .l span{font:700 12px/1.2 ${FONT};color:#fde68a}
.bd-fl{pointer-events:auto;display:flex;align-items:center;gap:8px;padding:7px 12px 7px 8px;border-radius:14px;background:rgba(20,14,6,.72);color:#fff;font:800 14px/1.1 ${FONT};box-shadow:0 6px 18px rgba(0,0,0,.3);text-shadow:none;max-width:62vw}
.bd-fl em{font-style:normal;background:#f59e0b;color:#2b1d0c;border-radius:8px;padding:4px 7px;font-size:13px}
.bd-fl span{white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.bd-bar{position:absolute;left:0;right:0;bottom:calc(var(--sa-b) + 12px);display:flex;justify-content:center;gap:10px;padding:0 14px;pointer-events:none}
.bd-bar button{pointer-events:auto;height:50px;border-radius:16px;background:rgba(255,250,240,.96);color:#2b1d0c;font:800 15px/1 ${FONT};box-shadow:0 8px 24px rgba(0,0,0,.3);display:flex;align-items:center;justify-content:center;gap:6px}
.bd-bar .sq{width:50px;font-size:19px}
.bd-bar .main{flex:1;max-width:230px;background:linear-gradient(180deg,#fff7df,#f4e3b8);color:#5a3d12;border:1.5px solid #c89b4a}
.bd-joy{position:absolute;width:112px;height:112px;margin:-56px 0 0 -56px;border-radius:50%;border:2px solid rgba(255,255,255,.55);background:rgba(255,255,255,.12);pointer-events:none;opacity:0;transition:opacity .15s}
.bd-joy.on{opacity:1}
.bd-joy i{position:absolute;left:50%;top:50%;width:46px;height:46px;margin:-23px 0 0 -23px;border-radius:50%;background:rgba(255,255,255,.85);box-shadow:0 4px 12px rgba(0,0,0,.3)}
.bd-hint{position:absolute;left:50%;bottom:calc(var(--sa-b) + 76px);transform:translateX(-50%);padding:8px 13px;border-radius:12px;background:rgba(20,14,6,.72);color:#fff;font:650 12.5px/1.35 ${FONT};text-align:center;pointer-events:none;transition:opacity .6s;white-space:nowrap}
.bd-menu{position:absolute;left:14px;bottom:calc(var(--sa-b) + 72px);background:#fffaf0;border-radius:16px;box-shadow:0 14px 40px rgba(0,0,0,.35);padding:6px;min-width:220px;z-index:6}
.bd-menu[hidden],.bd-pick[hidden],.bd-sheet[hidden]{display:none}
.bd-menu button{display:flex;width:100%;gap:10px;align-items:center;padding:12px;border-radius:11px;color:#2b1d0c;font:650 14.5px/1 ${FONT};text-align:left}
.bd-menu button:active{background:#f4e3b8}
.bd-pick{position:absolute;inset:0;z-index:7;display:grid;place-items:center;background:rgba(10,8,4,.45);padding:20px}
.bd-pick .pan{width:100%;max-width:340px;border-radius:22px;background:linear-gradient(180deg,#3a3f47,#23272e);border:3px solid #8b939e;padding:16px 14px 14px;box-shadow:0 20px 50px rgba(0,0,0,.5);color:#e5e7eb;animation:bdIn .3s cubic-bezier(.2,.9,.25,1.1)}
@keyframes bdIn{from{transform:scale(.9);opacity:0}}
.bd-pick h3{margin:0 0 4px;font:800 16px/1.2 ${FONT};text-align:center}
.bd-pick p{margin:0 0 12px;font:600 12px/1.3 ${FONT};color:#9ca3af;text-align:center}
.bd-pick .fl{display:flex;width:100%;align-items:center;gap:10px;padding:9px 10px;margin-bottom:6px;border-radius:12px;background:#111418;color:#e5e7eb;font:700 14px/1.15 ${FONT};text-align:left;border:1.5px solid #2f353d}
.bd-pick .fl b{flex:none;width:38px;height:38px;border-radius:50%;display:grid;place-items:center;background:#2b3038;border:2px solid #6b7280;font:800 13px/1 ui-monospace,monospace;color:#fbbf24}
.bd-pick .fl.cur{border-color:#f59e0b}.bd-pick .fl.cur b{background:#f59e0b;color:#111}
.bd-pick .fl small{display:block;font-size:11.5px;color:#9ca3af;font-weight:600;margin-top:2px}
.bd-pick .fl span{flex:1;min-width:0}.bd-pick .fl i{font-style:normal;font:800 12px/1 ${FONT};color:#fbbf24}
.bd-pick .cl{display:block;width:100%;margin-top:6px;padding:11px;border-radius:12px;background:#2b3038;color:#e5e7eb;font:700 14px/1 ${FONT}}
.bd-sheet{position:absolute;left:0;right:0;bottom:0;z-index:7;max-height:72vh;display:flex;flex-direction:column;background:#fffaf0;color:#2b1d0c;border-radius:24px 24px 0 0;box-shadow:0 -10px 40px rgba(0,0,0,.35);animation:wpIn .35s cubic-bezier(.2,.8,.2,1);max-width:560px;margin:0 auto}
@keyframes wpIn{from{transform:translateY(40%);opacity:0}}
.bd-sheet .wh{padding:15px 18px 10px;border-top:5px solid var(--gc);border-radius:24px 24px 0 0;border-bottom:1px solid #eadcc0}
.bd-sheet .t{display:flex;align-items:center;gap:10px}
.bd-sheet .t .e{font-size:28px}
.bd-sheet .t b{display:block;font:800 18px/1.25 ${FONT};letter-spacing:-.4px}
.bd-sheet .t span{font:600 12.5px/1.3 ${FONT};color:#8a6a3c}
.bd-sheet .x{margin-left:auto;width:36px;height:36px;border-radius:50%;background:#f4e3b8;color:#7c5a2a;flex:none;font-size:15px}
.bd-sheet .go{display:block;width:100%;margin-top:10px;padding:12px;border-radius:12px;font:800 14.5px/1 ${FONT};background:var(--gc);color:#fff}
.bd-sheet .lst{overflow:auto;padding:6px 18px calc(var(--sa-b) + 18px);-webkit-overflow-scrolling:touch;overscroll-behavior:contain}
.bd-sheet .row{display:flex;gap:6px;margin-bottom:6px}
.bd-sheet .it{flex:1;min-width:0;padding:10px 12px;border-radius:14px;background:#fff;border-left:4px solid var(--gc);box-shadow:0 1px 0 #eadcc0}
.bd-sheet .it time{display:block;font:800 12px/1.3 ui-monospace,monospace;color:#8a6a3c}
.bd-sheet .it p{margin:2px 0 0;font:500 14.5px/1.45 ${FONT};white-space:pre-wrap;word-break:break-word}
.bd-sheet .it select{margin-top:7px;width:100%;padding:7px 8px;border-radius:9px;border:1.5px solid #e3cfa5;background:#fffaf0;color:#2b1d0c;font:650 13px/1 ${FONT}}
.bd-sheet .del{flex:none;width:44px;border-radius:14px;background:#fff1f2;color:#be123c;font-size:17px}
.bd-sheet .none{padding:26px 0;text-align:center;color:#8a6a3c;font:600 14px/1.6 ${FONT}}
.bd-sheet .gp{display:grid;grid-template-columns:repeat(4,1fr);gap:6px;margin-top:10px}
.bd-sheet .gp button{padding:7px 2px;border-radius:11px;background:#fff;border:1.5px solid #e3cfa5;font:700 11.5px/1.1 ${FONT};color:#2b1d0c;display:flex;flex-direction:column;align-items:center;gap:2px}
.bd-sheet .gp button span{font-size:19px}
.bd-sheet .gp button.on{border-color:var(--gc);box-shadow:0 0 0 2px var(--gc)}
.bd-sheet .ac{display:flex;flex-wrap:wrap;gap:6px;margin-top:10px}
.bd-sheet .ac button{padding:8px 11px;border-radius:99px;background:#fff;border:1.5px solid #e3cfa5;font:700 13px/1.1 ${FONT};color:#2b1d0c}
.bd-sheet .ac button.on{background:var(--gc);border-color:var(--gc);color:#fff}
.bd-sheet .fl2{margin:12px 0 0;font:750 12.5px/1.2 ${FONT};color:#8a6a3c}
.bd-sheet textarea{width:100%;margin-top:10px;min-height:88px;border-radius:12px;border:1.5px solid #e3cfa5;background:#fff;padding:11px 12px;font:500 16px/1.45 ${FONT};color:#2b1d0c;resize:none;outline:none}
.bd-sheet .sa{display:flex;gap:8px;margin:10px 0 calc(var(--sa-b) + 14px)}
.bd-sheet .sa button{padding:13px 16px;border-radius:13px;font:800 15px/1 ${FONT};background:#f4e3b8;color:#7c5a2a}
.bd-sheet .sa .send{margin-left:auto;background:#5a3d12;color:#fff7df}
.bd-sheet .sa .send:disabled{opacity:.35}
.bd-fade{position:absolute;inset:0;background:#000;opacity:0;pointer-events:none;transition:opacity .35s}
body.m3d .toast{bottom:calc(var(--sa-b) + 76px)}
.bd-top .l em{display:inline-block;margin-top:5px;padding:3px 9px;border-radius:99px;background:rgba(20,14,6,.6);font:800 11.5px/1.3 ${FONT};font-style:normal;color:#fff;text-shadow:none}
.bd-arr{position:absolute;left:0;right:0;bottom:calc(var(--sa-b) + 22px);display:flex;flex-direction:column;align-items:center;gap:10px;z-index:5;pointer-events:none}
.bd-arr[hidden]{display:none}
.bd-arr button{pointer-events:auto;border-radius:18px;font:800 16px/1 ${FONT}}
.bd-arr .go{padding:17px 34px;background:linear-gradient(180deg,#fde68a,#f59e0b);color:#3b2506;box-shadow:0 10px 30px rgba(0,0,0,.4),0 0 0 3px rgba(255,255,255,.5);animation:bdPulse 1.4s ease-in-out infinite}
@keyframes bdPulse{50%{transform:scale(1.06)}}
.bd-arr .sk{padding:9px 16px;background:rgba(20,14,6,.55);color:#fff;font-size:13px}`;
document.head.appendChild(css);

const root = $('#orbit');
root.innerHTML = `
<canvas id="gl" aria-label="꿈의 빌딩. 1층 로비와 목표별 8개 층을 1인칭으로 걸어 다녀요"></canvas>
<div id="bdl"><div class="bsay" id="bSay"></div></div>
<div class="bd-joy" id="bJoy"><i></i></div>
<div class="bd-top"><div class="l"><b id="hDate"></b><span id="hDay"></span><em id="hTheme"></em></div>
 <button class="bd-fl" id="bFloor" aria-label="엘리베이터 층 선택"><em id="bFlN">L</em><span id="bFlT">로비</span></button></div>
<div class="bd-hint" id="bHint"></div>
<div class="bd-bar">
 <button class="sq" id="bMenu" aria-label="메뉴">☰</button>
 <button class="main" id="bWrite">📜 두루마리 쓰기</button>
 <button class="sq" id="bElev" aria-label="엘리베이터">🛗</button></div>
<div class="bd-menu" id="bMenuP" hidden>
 <button data-m="paper">📝 목표 작성지 (SMART · 만다라트)</button>
 <button data-m="shop">🛒 사무실 상점</button>
 <button data-m="capsule">💌 타임캡슐 · 설정 · 백업</button>
 <button data-m="notes">📲 메모 앱으로 내보내기</button>
 <button data-m="snd" id="bSnd">🔊 소리 · 엘리베이터 음악</button>
 <button data-m="arrive">🚗 차로 다시 도착하기</button>
 <button data-m="office">🏢 옛 사무실로 보기</button>
 <button data-m="2d">▦ 2D 모드</button></div>
<div class="bd-pick" id="bPick" hidden></div>
<section class="bd-sheet" id="bSheet" hidden></section>
<div class="bd-fade" id="bFade"></div>
<div class="bd-arr" id="bArr" hidden></div>`;

/* ---------- renderer ---------- */
const canvas = $('#gl');
let renderer;
try { renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' }); }
catch (e) { A.fallback2D('3D를 시작하지 못해 2D 모드로 보여요'); throw e; }
const lite = !!A.S.set.lite || (navigator.hardwareConcurrency || 8) <= 3 || (navigator.deviceMemory || 8) <= 2;
renderer.setPixelRatio(Math.min(devicePixelRatio || 1, lite ? 1.2 : 1.75));
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.08;
const scene = new THREE.Scene();
scene.background = new THREE.Color(0x9cc8ec);
const camera = new THREE.PerspectiveCamera(70, 1, .05, 150);
camera.rotation.order = 'YXZ';
const MAXANI = renderer.capabilities.getMaxAnisotropy();
scene.add(new THREE.HemisphereLight(0xfffaf0, 0x8a7a66, 1.35));
const keyL = new THREE.DirectionalLight(0xfff1dc, 1.1); keyL.position.set(4, 9, 6); scene.add(keyL);
const ceilL = new THREE.PointLight(0xfff0d0, 10, 14, 1.6); ceilL.position.set(0, FH - .3, -3.2); scene.add(ceilL);
const ceilL2 = new THREE.PointLight(0xfff0d0, 8, 12, 1.6); ceilL2.position.set(0, FH - .3, 3.4); scene.add(ceilL2);

const M = (c, o = {}) => new THREE.MeshStandardMaterial(Object.assign({ color: c, roughness: .8, metalness: 0 }, o));
function mesh(geo, mat, parent, x = 0, y = 0, z = 0) { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); (parent || scene).add(m); return m; }
function canvasTex(w, h, draw) { const cv = document.createElement('canvas'); cv.width = w; cv.height = h; const x = cv.getContext('2d'); draw && draw(x, w, h); const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = MAXANI; t.userData.ctx = x; return t; }
function rr(x, X, Y, w, h, r) { x.beginPath(); x.moveTo(X + r, Y); x.arcTo(X + w, Y, X + w, Y + h, r); x.arcTo(X + w, Y + h, X, Y + h, r); x.arcTo(X, Y + h, X, Y, r); x.arcTo(X, Y, X + w, Y, r); x.closePath(); }
function wrap(x, text, maxW, maxLines) { const out = []; let line = ''; for (const ch of String(text).replace(/\s+/g, ' ')) { if (x.measureText(line + ch).width > maxW && line) { out.push(line); line = ch.trim() ? ch : ''; if (out.length === maxLines) break; } else line += ch; }
  if (out.length < maxLines && line) out.push(line); else if (out.length === maxLines && line) out[maxLines - 1] = out[maxLines - 1].slice(0, -1) + '…'; return out; }

/* ---------- shell: floor, ceiling, walls (shared by every floor) ---------- */
const floorMat = M(0xd9c7a8, { roughness: .9 });
const floorM = mesh(new THREE.CylinderGeometry(RV, RV, .1, 8), floorMat, scene, 0, -.05, 0);
const carpetMat = M(0x9aa8bd, { roughness: 1 });
mesh(new THREE.CylinderGeometry(3.3, 3.3, .02, 8), carpetMat, scene, 0, .01, 0);
mesh(new THREE.CylinderGeometry(RV, RV, .1, 8), M(0xf4efe6, { roughness: 1, emissive: 0xf4efe6, emissiveIntensity: .55 }), scene, 0, FH + .05, 0);
for (let i = 0; i < 6; i++) { const [x, z] = PT(i * TAU / 6 + .3, 4.2); const p = mesh(new THREE.BoxGeometry(1.1, .03, .5), M(0xffffff, { emissive: 0xfff4dc, emissiveIntensity: 1.2 }), scene, x, FH - .01, z); p.rotation.y = i * TAU / 6; }
const wallMat = M(0xf3ece0, { roughness: .95 }), trimMat = M(0x8b6a43, { roughness: .6 });
const walls = [];
for (let k = 0; k < 8; k++) {
  const g = new THREE.Group(); g.rotation.y = TH(k); scene.add(g);
  const w = mesh(new THREE.BoxGeometry(SIDE + .1, FH, .2), wallMat, g, 0, FH / 2, AP + .1);
  mesh(new THREE.BoxGeometry(SIDE + .1, .12, .03), trimMat, g, 0, .06, AP - .01);
  // high windows: you are up in a tower
  const win = mesh(new THREE.PlaneGeometry(SIDE - .6, .42), M(0xbfe3ff, { emissive: 0x9cc8ec, emissiveIntensity: .9, roughness: .2 }), g, 0, FH - .38, AP - .005); win.rotation.y = Math.PI;
  walls.push({ g, w, win });
}
for (let k = 0; k < 8; k++) { const [x, z] = PT(k * Math.PI / 4, RV - .06); mesh(new THREE.BoxGeometry(.3, FH, .3), M(0xe7dccb), scene, x, FH / 2, z).rotation.y = k * Math.PI / 4; }

/* ---------- elevator core (the mandal-art centre) ---------- */
const core = new THREE.Group(); scene.add(core);
const coreMat = M(0xb8bec7, { metalness: .55, roughness: .35, side: THREE.DoubleSide });
const plaqueTex = canvasTex(512, 320);
const plaqueMat = M(0xffffff, { map: plaqueTex, roughness: .6 });
for (let k = 0; k < 8; k++) {
  const g = new THREE.Group(); g.rotation.y = TH(k); core.add(g);
  if (k === 0) { // door face: frame + lintel; the doors slide
    mesh(new THREE.BoxGeometry(.06, FH, .08), coreMat, g, -SSIDE / 2 + .03, FH / 2, SR);
    mesh(new THREE.BoxGeometry(.06, FH, .08), coreMat, g, SSIDE / 2 - .03, FH / 2, SR);
    mesh(new THREE.BoxGeometry(SSIDE, FH - 2.25, .08), coreMat, g, 0, 2.25 + (FH - 2.25) / 2, SR);
  } else {
    mesh(new THREE.BoxGeometry(SSIDE + .02, FH, .08), coreMat, g, 0, FH / 2, SR);
    const p = mesh(new THREE.PlaneGeometry(.98, .62), plaqueMat, g, 0, 1.55, SR + .045);
  }
}
// cab inside the core
const cabLight = new THREE.PointLight(0xfff3d6, 0, 3, 1.5); cabLight.position.set(0, 2.6, 0); core.add(cabLight);
const doorG = new THREE.Group(); doorG.rotation.y = ELA; core.add(doorG);
const doorMat = M(0xd4d8de, { metalness: .7, roughness: .25 });
const DW = SSIDE / 2 - .06;
const doorL = mesh(new THREE.BoxGeometry(DW, 2.25, .04).translate(DW / 2, 0, 0), doorMat, doorG, -SSIDE / 2 + .06, 1.125, SR + .01);
const doorR = mesh(new THREE.BoxGeometry(DW, 2.25, .04).translate(-DW / 2, 0, 0), doorMat, doorG, SSIDE / 2 - .06, 1.125, SR + .01);
let doorOpen = 0;
const setDoor = v => { doorOpen = v; doorL.scale.x = doorR.scale.x = 1 - .9 * v; };
const dispTex = canvasTex(160, 64);
const disp = mesh(new THREE.PlaneGeometry(.42, .17), M(0x000000, { map: dispTex, emissive: 0xffffff, emissiveMap: dispTex, emissiveIntensity: .9 }), doorG, 0, 2.55, SR + .05);
const dispI = mesh(new THREE.PlaneGeometry(.42, .17), M(0x000000, { map: dispTex, emissive: 0xffffff, emissiveMap: dispTex, emissiveIntensity: .9 }), doorG, 0, 2.44, SR - .05); dispI.rotation.y = Math.PI;
const callG = new THREE.Group(); callG.rotation.y = TH(1); core.add(callG);
const callBtn = mesh(new THREE.BoxGeometry(.14, .22, .03), M(0x1f2937, { metalness: .4 }), callG, -SSIDE / 2 + .14, 1.0, SR + .055);
const callLed = mesh(new THREE.SphereGeometry(.03, 10, 8), M(0xf59e0b, { emissive: 0xf59e0b, emissiveIntensity: .4 }), callBtn, 0, 0, .025);
callBtn.userData.pick = { kind: 'elev' };
doorL.userData.pick = doorR.userData.pick = { kind: 'elev' };
function drawDisp(label, arrow = '') { const x = dispTex.userData.ctx; x.fillStyle = '#0b0b0c'; x.fillRect(0, 0, 160, 64); x.fillStyle = '#fbbf24'; x.font = `900 40px ui-monospace,monospace`; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(arrow + label, 80, 34); dispTex.needsUpdate = true; }

/* ---------- characters ---------- */
const CHARS = [
  { type: 'human', name: '수아', hair: 'pony', collar: 1, hairC: 0x3b2416, top: 0x0ea5e9, bottom: 0x1e293b, skirt: 1, hi: g => `안녕하세요! ${g.e} ${g.n} 층 담당 수아예요 😊`, more: ['오늘도 한 걸음 더! 💪', '벽에 붙은 두루마리, 다 제가 붙였어요 📌'] },
  { type: 'robot', name: 'R-01', top: 0x94a3b8, bottom: 0x64748b, hand: 0x475569, shoe: 0x334155, metal: 1, hi: g => `삐빅. ${g.e} ${g.n} 층 관리 로봇 R-01 입니다 🤖`, more: ['기록을 입력하면 즉시 벽에 부착합니다. 삐빅.', '오늘의 진척도… 계산 중… 🔄'] },
  { type: 'monkey', name: '몽키', top: 0xf4e4c8, sleeve: 0x8b5a2b, bottom: 0x6b4423, hand: 0xe2c29b, shoe: 0x6b4423, tie: 0xdc2626, hi: g => `우끼끼! ${g.e} ${g.n} 층은 내 담당이야 🐒`, more: ['매달리기라면 내가 전문이지! 우끼!', '바나나 하나 먹고 일하는 중 🍌'] },
  { type: 'human', name: '김 관장', hair: 'bald', beard: 1, glasses: 1, collar: 1, buttons: 1, top: 0x8b5e34, bottom: 0x4b5563, hi: g => `어서 오게. ${g.e} ${g.n} 층의 김 관장일세 📚`, more: ['한 장이라도 했으면 꼭 붙여 두게나.', '꾸준함이 제일이야, 허허.'] },
  { type: 'pig', name: '저금이', top: 0xffffff, collar: 1, bottom: 0x334155, hand: 0xf9a8c3, tie: 0x16a34a, hi: g => `꿀꿀! ${g.e} ${g.n} 층의 저금이예요 🐷`, more: ['이번 달 선저축 하셨나요? 꿀!', '티끌 모아 태산이에요 💰'] },
  { type: 'cat', name: '네코', top: 0xdc2626, trim: 1, bottom: 0x1f2937, hand: 0xfdf6e3, hi: g => `いらっしゃいませ! ${g.e} ${g.n} 층의 네코다냥 🐱`, more: ['오늘의 단어 하나, 외웠냥?', '복을 부르는 손짓 중이다냥 🐾'] },
  { type: 'panda', name: '빵빵', top: 0xf8fafc, sleeve: 0x111827, bottom: 0x111827, hand: 0x111827, shoe: 0x111827, hi: g => `你好! ${g.e} ${g.n} 층 판다 빵빵이에요 🐼`, more: ['성조 연습 했어요? 니하오~', '대나무 먹고 힘내는 중 🎋'] },
  { type: 'human', name: '지원', hair: 'bob', hairC: 0x111111, top: 0x1e3a8a, bottom: 0x1e3a8a, lapel: 1, collar: 1, hi: g => `${g.e} ${g.n} 층 지원입니다. 오늘의 한 걸음은요? 💼`, more: ['기록이 쌓이면 그게 곧 포트폴리오예요.', '분기마다 점검하는 거, 잊지 않으셨죠?'] },
];
const SECRETARY = { type: 'human', name: '안내 하나', hair: 'bun', hairC: 0x2a1a10, top: 0x7c2d12, bottom: 0x292524, skirt: 1, headset: 1, collar: 1, lapel: 1 };
const AIDE = { type: 'human', name: '박 비서', hair: 'short', hairC: 0x161616, top: 0x1f2937, bottom: 0x1f2937, tie: 0x7f1d1d, collar: 1, lapel: 1, glasses: 1, tablet: 1 };
const DRIVER = { type: 'human', name: '기사 최', hair: 'short', hairC: 0x3a3a3a, top: 0x111111, bottom: 0x111111, tie: 0x111111, collar: 1, cap: 0x111111 };

const RB = (w, h, d, r = .04) => new RoundedBoxGeometry(w, h, d, 3, r);
const HEADTOP = { human: .32, robot: .29, monkey: .31, pig: .31, cat: .3, panda: .31 };
const tagTex = (name, c) => canvasTex(192, 64, (x, w, h) => { x.fillStyle = '#fff'; rr(x, 0, 0, w, h, 10); x.fill(); x.fillStyle = c; x.fillRect(0, 0, w, 14); x.fillStyle = '#1f2937'; x.font = `800 30px ${FONT}`; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(name, w / 2, 40); });
function makeChar(o, tagC = '#f59e0b') {
  const mm = (c, extra) => M(c, Object.assign({ roughness: o.metal ? .3 : .62, metalness: o.metal ? .55 : 0 }, extra));
  const T = o.type;
  const skinC = { pig: 0xf9a8c3, cat: 0xfdf6e3, monkey: 0x8b5a2b, panda: 0xf8fafc, robot: 0xa8b3c2 }[T] ?? (o.skin ?? 0xf1c9a5);
  const skin = mm(skinC), top = mm(o.top), bot = mm(o.bottom ?? 0x1f2937), shoe = mm(o.shoe ?? 0x1a1a1a, { roughness: .35 }), hand = o.hand != null ? mm(o.hand) : skin;
  const dark = M(0x1a1a1a, { roughness: .4 });
  const C = { o, x: 0, z: 0, yaw: 0, yawT: 0, state: 'stand', walking: false, ph: 0, arms: null, cur: {}, sayT: 0, txt: '', eyes: [], blinkT: 1 + Math.random() * 4, blink: 0, look: 0, topMat: top, eyeY: .17 };
  const root = new THREE.Group(), pelvis = new THREE.Group(); pelvis.position.y = .9; root.add(pelvis);
  const spine = new THREE.Group(); pelvis.add(spine);
  mesh(RB(.34, .18, .22, .06), bot, pelvis, 0, -.03, 0);
  if (o.skirt) mesh(new THREE.CylinderGeometry(.18, .26, .36, 20), bot, pelvis, 0, -.15, 0);
  mesh(RB(.38, .52, .23, .08), top, spine, 0, .3, 0);
  // clothing details
  if (o.collar) for (const s of [-1, 1]) { const c = mesh(new THREE.BoxGeometry(.085, .055, .02), M(0xffffff, { roughness: .5 }), spine, s * .048, .52, .104); c.rotation.z = s * .55; }
  if (o.lapel) for (const s of [-1, 1]) { const l = mesh(new THREE.BoxGeometry(.05, .2, .015), M(new THREE.Color(o.top).multiplyScalar(.7).getHex()), spine, s * .07, .43, .114); l.rotation.z = -s * .35; }
  if (o.tie) { mesh(RB(.05, .24, .016, .012), M(o.tie, { roughness: .45 }), spine, 0, .37, .114); mesh(new THREE.SphereGeometry(.026, 10, 8), M(o.tie), spine, 0, .5, .11).scale.set(1, .8, .6); }
  if (o.buttons) for (let i = 0; i < 3; i++) mesh(new THREE.SphereGeometry(.013, 8, 6), M(0xf5e6c8), spine, 0, .2 + i * .1, .118);
  if (o.trim) for (const s of [-1, 1]) mesh(new THREE.BoxGeometry(.035, .5, .012), M(0xffffff), spine, s * .05, .3, .116).rotation.z = -s * .08;
  if (T === 'robot') { mesh(RB(.2, .15, .02, .01), M(0x0f172a, { roughness: .25 }), spine, 0, .36, .112); C.leds = [0x22c55e, 0xf59e0b, 0x22d3ee].map((c, i) => mesh(new THREE.SphereGeometry(.014, 8, 6), M(c, { emissive: c, emissiveIntensity: 1.5 }), spine, -.05 + i * .05, .36, .124));
    for (const s of [-1, 1]) mesh(new THREE.SphereGeometry(.05, 12, 10), mm(0x64748b), spine, s * .24, .5, 0); }
  mesh(new THREE.PlaneGeometry(.1, .034), new THREE.MeshStandardMaterial({ map: tagTex(o.name.replace(/^.+ /, ''), tagC), roughness: .5 }), spine, -.11, .44, .117);
  mesh(new THREE.CylinderGeometry(.055, .065, .09, 12), T === 'robot' ? mm(0x64748b) : skin, spine, 0, .58, 0);
  const head = new THREE.Group(); head.position.y = .6; spine.add(head);
  // face: eyes with whites + pupils + a catchlight, brows, smile, blush
  const face = ({ y = .17, z = .132, sep = .052, white = true, brow = null, my = .085, mz = .14, blush = true, mr = .03 } = {}) => {
    C.eyeY = y;
    for (const s of [-1, 1]) { const g = new THREE.Group(); g.position.set(s * sep, y, z); head.add(g); C.eyes.push(g);
      if (white) { const w = mesh(new THREE.SphereGeometry(.03, 14, 10), M(0xffffff, { roughness: .3 }), g); w.scale.set(1, 1.12, .42); }
      const p = mesh(new THREE.SphereGeometry(.019, 12, 10), M(0x1b1b1b, { roughness: .2 }), g, 0, -.002, white ? .008 : 0); p.scale.z = .55;
      mesh(new THREE.SphereGeometry(.006, 6, 5), M(0xffffff, { emissive: 0xffffff, emissiveIntensity: .8 }), g, s * -.004 + .006, .008, white ? .02 : .012);
      if (brow != null) { const b = mesh(RB(.052, .012, .012, .005), M(brow), head, s * sep, y + .05, z - .002); b.rotation.z = -s * .12; }
      if (blush) { const bl = mesh(new THREE.CircleGeometry(.024, 14), new THREE.MeshBasicMaterial({ color: 0xff8fa3, transparent: true, opacity: .45, depthWrite: false }), head, s * (sep + .04), y - .05, z - .004); bl.rotation.y = s * .55; } }
    C.mouth = mesh(new THREE.TorusGeometry(mr, .008, 6, 14, Math.PI), M(0x9f1239, { roughness: .5 }), head, 0, my, mz); C.mouth.rotation.z = Math.PI;
  };
  if (T === 'human') {
    mesh(new THREE.SphereGeometry(.15, 22, 18), skin, head, 0, .15, 0);
    for (const s of [-1, 1]) mesh(new THREE.SphereGeometry(.03, 10, 8), skin, head, s * .148, .15, 0).scale.set(.6, 1, 1);
    mesh(new THREE.SphereGeometry(.018, 10, 8), mm(new THREE.Color(skinC).multiplyScalar(.92).getHex()), head, 0, .125, .148);
    const hcol = o.hairC ?? 0x3b2416, hc = M(hcol, { roughness: .75 });
    face({ brow: o.hair === 'bald' ? 0xe5e7eb : hcol, blush: !o.beard });
    if (o.hair !== 'bald') { const cap = mesh(new THREE.SphereGeometry(.164, 22, 14, 0, TAU, 0, Math.PI * .52), hc, head, 0, .16, -.012); cap.rotation.x = -.38; }
    if (o.hair === 'long') mesh(RB(.3, .38, .09, .04), hc, head, 0, .04, -.1);
    if (o.hair === 'short') mesh(RB(.31, .16, .12, .05), hc, head, 0, .15, -.07);
    if (o.hair === 'pony') { mesh(RB(.3, .16, .11, .05), hc, head, 0, .17, -.07); C.pony = new THREE.Group(); C.pony.position.set(0, .26, -.13); head.add(C.pony);
      mesh(new THREE.SphereGeometry(.03, 10, 8), M(0xf472b6), C.pony, 0, 0, 0); const tl = mesh(new THREE.CapsuleGeometry(.045, .17, 6, 12), hc, C.pony, 0, -.13, -.02); tl.rotation.x = .2; }
    if (o.hair === 'bun') { mesh(RB(.3, .14, .1, .05), hc, head, 0, .17, -.08); mesh(new THREE.SphereGeometry(.075, 14, 12), hc, head, 0, .27, -.11); }
    if (o.hair === 'bob') mesh(RB(.335, .18, .25, .07), hc, head, 0, .12, -.035);
    if (o.hair === 'bald') { for (const s of [-1, 1]) mesh(new THREE.SphereGeometry(.05, 10, 8), M(0xe5e7eb, { roughness: 1 }), head, s * .14, .16, -.04).scale.set(.7, 1, 1.4); }
    if (o.beard) { const b = mesh(new THREE.SphereGeometry(.11, 16, 12), M(0xf1f5f9, { roughness: 1 }), head, 0, .05, .08); b.scale.set(1, .85, .6); for (const s of [-1, 1]) mesh(new THREE.CapsuleGeometry(.014, .05, 4, 8), M(0xf1f5f9), head, s * .03, .1, .14).rotation.z = Math.PI / 2 + s * .35; }
    if (o.glasses) { for (const s of [-1, 1]) mesh(new THREE.TorusGeometry(.034, .006, 6, 18), dark, head, s * .052, .17, .15); mesh(new THREE.BoxGeometry(.035, .006, .006), dark, head, 0, .175, .152); }
    if (o.headset) { const hb = mesh(new THREE.TorusGeometry(.168, .01, 6, 20, Math.PI), dark, head, 0, .16, 0); hb.rotation.y = Math.PI / 2; mesh(new THREE.SphereGeometry(.035, 10, 8), dark, head, .16, .14, 0); mesh(new THREE.BoxGeometry(.012, .012, .12), dark, head, .13, .08, .08).rotation.y = -.5; mesh(new THREE.SphereGeometry(.015, 8, 6), dark, head, .1, .075, .13); }
    if (o.cap) { mesh(new THREE.CylinderGeometry(.165, .17, .09, 20), M(o.cap), head, 0, .29, -.01); mesh(new THREE.BoxGeometry(.24, .015, .1), M(0x111111, { roughness: .3 }), head, 0, .26, .15).rotation.x = .15; }
  } else if (T === 'robot') {
    mesh(RB(.31, .28, .28, .06), mm(0xcbd5e1), head, 0, .15, 0);
    mesh(RB(.26, .1, .02, .01), M(0x0f172a, { roughness: .15 }), head, 0, .17, .141);
    const ledM = M(0x22d3ee, { emissive: 0x22d3ee, emissiveIntensity: 2 });
    for (const s of [-1, 1]) { const g = new THREE.Group(); g.position.set(s * .06, .17, .153); head.add(g); C.eyes.push(g); mesh(new THREE.SphereGeometry(.026, 12, 10), ledM, g).scale.z = .4; }
    C.mouth = mesh(new THREE.BoxGeometry(.09, .016, .01), M(0x22d3ee, { emissive: 0x22d3ee, emissiveIntensity: .6 }), head, 0, .075, .146); C.robotMouth = true;
    mesh(new THREE.CylinderGeometry(.01, .01, .12, 6), mm(0x94a3b8), head, 0, .35, 0);
    C.led = mesh(new THREE.SphereGeometry(.032, 10, 8), M(0xef4444, { emissive: 0xef4444, emissiveIntensity: 1.5 }), head, 0, .42, 0);
    for (const s of [-1, 1]) mesh(new THREE.CylinderGeometry(.045, .045, .035, 16), mm(0x94a3b8), head, s * .165, .15, 0).rotation.z = Math.PI / 2;
  } else if (T === 'monkey') {
    const fur = mm(0x8b5a2b), fm = mm(0xe8c9a0);
    mesh(new THREE.SphereGeometry(.16, 20, 16), fur, head, 0, .15, 0);
    const f = mesh(new THREE.SphereGeometry(.12, 18, 14), fm, head, 0, .12, .08); f.scale.set(1.08, .9, .7);
    for (const s of [-1, 1]) { mesh(new THREE.SphereGeometry(.062, 12, 10), fur, head, s * .17, .17, 0); mesh(new THREE.SphereGeometry(.038, 10, 8), fm, head, s * .182, .17, .025); }
    face({ y: .19, z: .132, sep: .045, brow: null, my: .085, mz: .162, mr: .035 });
    for (const s of [-1, 1]) mesh(new THREE.SphereGeometry(.009, 6, 5), dark, head, s * .016, .12, .165);
    C.tail = new THREE.Group(); C.tail.position.set(0, .02, -.12); pelvis.add(C.tail); const tl = mesh(new THREE.TorusGeometry(.2, .025, 8, 20, Math.PI * 1.3), fur, C.tail, 0, .05, -.18); tl.rotation.y = Math.PI / 2;
  } else if (T === 'pig') {
    mesh(new THREE.SphereGeometry(.16, 20, 16), skin, head, 0, .15, 0);
    const sn = mesh(new THREE.CylinderGeometry(.066, .07, .06, 18), mm(0xf472b6), head, 0, .12, .16); sn.rotation.x = Math.PI / 2;
    for (const s of [-1, 1]) { mesh(new THREE.SphereGeometry(.015, 6, 5), M(0x831843), head, s * .024, .12, .19).scale.z = .4; const e = mesh(new THREE.ConeGeometry(.055, .11, 10), skin, head, s * .1, .3, -.01); e.rotation.set(.3, 0, -s * .5); }
    face({ y: .2, z: .13, sep: .058, my: .055, mz: .14, mr: .025 });
    C.tail = new THREE.Group(); C.tail.position.set(0, -.02, -.12); pelvis.add(C.tail); mesh(new THREE.TorusGeometry(.035, .012, 6, 14), skin, C.tail, 0, 0, -.02);
  } else if (T === 'cat') {
    mesh(new THREE.SphereGeometry(.155, 20, 16), skin, head, 0, .15, 0);
    for (const s of [-1, 1]) { const e = mesh(new THREE.ConeGeometry(.058, .12, 4), skin, head, s * .09, .3, 0); e.rotation.z = -s * .25; const i = mesh(new THREE.ConeGeometry(.032, .065, 4), M(0xf9a8c3), head, s * .09, .29, .022); i.rotation.z = -s * .25;
      for (const w of [-1, 1]) { const wh = mesh(new THREE.BoxGeometry(.1, .004, .004), dark, head, s * .11, .11 + w * .016, .13); wh.rotation.z = s * w * .15; } }
    mesh(new THREE.SphereGeometry(.018, 8, 6), M(0xf472b6), head, 0, .13, .152);
    face({ y: .175, z: .128, sep: .055, my: .1, mz: .148, mr: .022 });
    C.tail = new THREE.Group(); C.tail.position.set(0, .0, -.11); pelvis.add(C.tail); const tl = mesh(new THREE.CapsuleGeometry(.028, .34, 6, 10), skin, C.tail, 0, .17, -.06); tl.rotation.x = -.45;
    mesh(new THREE.SphereGeometry(.035, 10, 8), M(0xf59e0b), C.tail, 0, .33, -.14);
  } else if (T === 'panda') {
    mesh(new THREE.SphereGeometry(.16, 20, 16), M(0xf8fafc, { roughness: .8 }), head, 0, .15, 0);
    for (const s of [-1, 1]) { mesh(new THREE.SphereGeometry(.058, 12, 10), dark, head, s * .12, .29, 0); const p = mesh(new THREE.SphereGeometry(.048, 12, 10), dark, head, s * .058, .16, .125); p.scale.set(1, 1.35, .5); p.rotation.z = s * .5; }
    face({ y: .165, z: .138, sep: .058, my: .07, mz: .148, blush: true, mr: .025 });
    mesh(new THREE.SphereGeometry(.024, 10, 8), dark, head, 0, .105, .155).scale.set(1.2, .8, .8);
  }
  C.headTop = HEADTOP[T];
  const arm = s => { const sh = new THREE.Group(); sh.position.set(s * .24, .5, 0); spine.add(sh);
    const am = o.sleeve != null ? mm(o.sleeve) : top;
    mesh(new THREE.SphereGeometry(.058, 12, 10), am, sh, 0, 0, 0);
    mesh(new THREE.CapsuleGeometry(.052, .22, 6, 12), am, sh, 0, -.15, 0);
    const el = new THREE.Group(); el.position.y = -.31; sh.add(el);
    mesh(new THREE.CapsuleGeometry(.047, .2, 6, 12), am, el, 0, -.13, 0);
    const h = mesh(new THREE.SphereGeometry(.056, 12, 10), hand, el, 0, -.29, .005); h.scale.set(.95, 1.15, .8);
    mesh(new THREE.SphereGeometry(.022, 8, 6), hand, el, -s * -.045, -.27, .03); return { sh, el, h }; };
  const leg = s => { const hip = new THREE.Group(); hip.position.set(s * .1, -.06, 0); pelvis.add(hip);
    const lm = o.skirt ? mm(0xe8c3a0) : bot;
    mesh(new THREE.CapsuleGeometry(.068, .28, 6, 12), lm, hip, 0, -.2, 0);
    const kn = new THREE.Group(); kn.position.y = -.41; hip.add(kn);
    mesh(new THREE.CapsuleGeometry(.06, .27, 6, 12), lm, kn, 0, -.18, 0);
    mesh(RB(.13, .08, .25, .035), shoe, kn, 0, -.39, .045); return { hip, kn }; };
  Object.assign(C, { root, pelvis, spine, head, L: arm(-1), R: arm(1), LL: leg(-1), LR: leg(1) });
  if (o.tablet) { const tb = mesh(RB(.17, .23, .015, .012), M(0x111827, { roughness: .25 }), C.L.el, .01, -.31, .05); tb.rotation.set(-.9, 0, 0); }
  root.traverse(m => { if (m.isMesh) m.userData.pick = { kind: 'npc', C }; });
  return C;
}
function charPose(C, dt, t) {
  const P = { py: .9, sp: 0, hx: 0, hy: 0, lx: 0, rx: 0, lz: -.08, rz: .08, lex: -.15, rex: -.15, hl: 0, hr: 0, kl: 0, kr: 0 };
  if (C.state === 'sit') { Object.assign(P, { py: .52, sp: .05, hl: -1.5, hr: -1.5, kl: 1.5, kr: 1.5, lx: -.65, rx: -.65, lex: -.85, rex: -.85 });
    if (C.arms === 'type' || !C.arms) { P.lex += Math.sin(t * 29 + C.x) * .08; P.rex += Math.sin(t * 25 + 1) * .08; P.hx = .12 + Math.sin(t * 1.1) * .04; } }
  else if (C.walking) { const s = Math.sin(C.ph); P.hl = s * .55; P.hr = -s * .55; P.kl = Math.max(0, -s) * .85 + .05; P.kr = Math.max(0, s) * .85 + .05; P.py = .9 - Math.abs(Math.cos(C.ph)) * .025; P.lx = -s * .45; P.rx = s * .45; P.sp = .04; }
  else { P.sp = Math.sin(t * 1.6 + C.x) * .015; P.lz = -.08 - Math.sin(t * 1.6) * .02; P.rz = .08 + Math.sin(t * 1.6) * .02; } // breathing
  if (C.o.type === 'robot' && !C.walking && C.state !== 'sit') P.py = .9 + Math.sin(t * 3) * .01;
  const a = C.arms;
  if (a === 'wave') Object.assign(P, { rx: -2.7, rz: .25 + Math.sin(t * 10) * .25, rex: -.4, hx: -.05 });
  else if (a === 'beckon') Object.assign(P, { rx: -1.35, rz: .1, rex: -.4 - Math.abs(Math.sin(t * 6)) * 1.1 });
  else if (a === 'point') Object.assign(P, { lx: -1.45, lz: -.2, lex: -.05 });
  else if (a === 'bow') Object.assign(P, { sp: .6, hx: .25, lx: -.25, rx: -.25, lz: .15, rz: -.15, lex: -.5, rex: -.5 });
  else if (a === 'plaster') Object.assign(P, { lx: -2.4, rx: -2.4, lex: -.25, rex: -.25, lz: -.12, rz: .12, hx: -.25 });
  else if (a === 'slap') Object.assign(P, { lx: -1.95, rx: -1.95, lex: -.05, rex: -.05, lz: -.12, rz: .12, hx: -.15 });
  else if (a === 'carry') Object.assign(P, { lx: -1.0, rx: -1.0, lex: -.85, rex: -.85, lz: -.2, rz: .2 });
  else if (a === 'tablet') Object.assign(P, { lx: -.85, lex: -1.0, lz: .1 });
  else if (a === 'paw') Object.assign(P, { rx: -2.5, rz: .15, rex: -1.6 - Math.max(0, Math.sin(t * 5)) * .8 });
  if (!a && C.o.tablet && C.state !== 'sit') Object.assign(P, { lx: P.lx - .75, lex: -1.0, lz: .1 });
  if (C.state !== 'sit' && a !== 'bow') P.hy = C.look; else P.hy = C.look * .5;
  const k = REDUCE ? 1 : 1 - Math.exp(-dt * (C.walking ? 18 : 9)), c = C.cur;
  for (const key in P) c[key] = c[key] == null ? P[key] : lerp(c[key], P[key], k);
  C.pelvis.position.y = c.py; C.spine.rotation.x = c.sp; C.head.rotation.set(c.hx, c.hy, 0);
  C.L.sh.rotation.set(c.lx, 0, c.lz); C.L.el.rotation.x = c.lex; C.R.sh.rotation.set(c.rx, 0, c.rz); C.R.el.rotation.x = c.rex;
  C.LL.hip.rotation.x = c.hl; C.LR.hip.rotation.x = c.hr; C.LL.kn.rotation.x = c.kl; C.LR.kn.rotation.x = c.kr;
  C.yaw += angWrap(C.yawT - C.yaw) * (REDUCE ? 1 : 1 - Math.exp(-dt * 8));
  C.root.position.set(C.x, C.y || 0, C.z); C.root.rotation.y = C.yaw;
  // little signs of life: blink, talk, tails, ponytail, LEDs
  if ((C.blinkT -= dt) < 0) { C.blink = .13; C.blinkT = 2 + Math.random() * 4; } C.blink -= dt; const ey = C.blink > 0 ? .12 : 1; for (const e of C.eyes) e.scale.y = ey;
  const talking = speaker === C && C.sayT > 0;
  if (C.mouth) { if (C.robotMouth) C.mouth.material.emissiveIntensity = talking ? .6 + Math.abs(Math.sin(t * 20)) * 2.5 : .6; else C.mouth.scale.set(1, talking ? 1 + Math.abs(Math.sin(t * 15)) * 1.6 : 1, 1); }
  if (C.tail) C.tail.rotation.set(C.o.type === 'cat' ? Math.sin(t * 1.3) * .15 : 0, 0, Math.sin(t * (C.o.type === 'cat' ? 2.2 : 1.4)) * .35);
  if (C.pony) C.pony.rotation.x = .1 + Math.sin(t * 2) * .05 + (C.walking ? Math.sin(C.ph * 2) * .18 : 0);
  if (C.led) C.led.material.emissiveIntensity = Math.sin(t * 4) > 0 ? 2 : .4;
  if (C.leds) C.leds.forEach((l, i) => l.material.emissiveIntensity = Math.sin(t * 3 + i * 2) > 0 ? 1.8 : .2);
}

/* ---------- animation runtime ---------- */
const anims = [];
const step = (dur, fn) => new Promise(res => { if (REDUCE) { fn(1, .016); res(); return; } anims.push({ t: 0, dur: Math.max(.001, dur), fn, res }); });
const wait = s => step(s, () => { });
function runAnims(dt) { for (let i = anims.length - 1; i >= 0; i--) { const a = anims[i]; a.t += dt; const k = Math.min(1, a.t / a.dur); a.fn(k, dt); if (k >= 1) { anims.splice(i, 1); a.res(); } } }
async function walkC(C, pts) {
  C.walking = true; C.state = 'stand';
  for (const [x, z] of pts) { const x0 = C.x, z0 = C.z, d = Math.hypot(x - x0, z - z0); if (d < .02) continue; C.yawT = Math.atan2(x - x0, z - z0);
    await step(d / 1.5, (k, dt) => { C.x = lerp(x0, x, k); C.z = lerp(z0, z, k); C.ph += (dt || .016) * 9; }); }
  C.walking = false;
}
const arc = (from, to, r) => { const a = Math.atan2(from[0], from[1]), b = Math.atan2(to[0], to[1]), d = angWrap(b - a), n = Math.max(1, Math.ceil(Math.abs(d) / .3)), out = [];
  for (let i = 0; i <= n; i++) out.push(PT(a + d * i / n, r)); out.push(to); return out; };
function say(C, txt, dur = 2.6) { C.txt = txt; C.sayT = dur; if (speaker !== C) { speaker = C; } bSay.innerHTML = `<i>${A.esc(C.o.name)}</i>${A.esc(txt)}`; }
let speaker = null; const bSay = $('#bSay');

/* ---------- sound ---------- */
let ac = null;
const soundOn = () => A.S.set.alarm !== 0;
function beep(f, d, v = .05, type = 'sine', delay = 0) { if (!soundOn()) return; try { ac = ac || new (window.AudioContext || window.webkitAudioContext)(); if (ac.state === 'suspended') ac.resume(); } catch (e) { return; }
  const t = ac.currentTime + delay, o = ac.createOscillator(), g = ac.createGain(); o.type = type; o.frequency.value = f; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + .01); g.gain.exponentialRampToValueAtTime(.0001, t + d); o.connect(g).connect(ac.destination); o.start(t); o.stop(t + d + .05); }
const ding = () => { beep(1046, .9, .06); beep(784, 1.1, .05, 'sine', .22); };
const pop = () => beep(660, .12, .05);
const slapS = () => { beep(180, .12, .08, 'triangle'); beep(900, .05, .04, 'square'); };

/* ---------- lobby ---------- */
const lobby = new THREE.Group(); scene.add(lobby);
const wood = M(0x8b5e34, { roughness: .55 }), cream = M(0xf5ead6, { roughness: .7 });
// reception counter + secretary
const REC_A = ELA - 1.05, REC_R = 3.5;
const rec = new THREE.Group(); lobby.add(rec); { const [x, z] = PT(REC_A, REC_R); rec.position.set(x, 0, z); rec.rotation.y = REC_A + Math.PI; }
mesh(new THREE.BoxGeometry(2.0, 1.05, .5), wood, rec, 0, .525, 0); mesh(new THREE.BoxGeometry(2.1, .05, .62), cream, rec, 0, 1.07, .03);
mesh(new THREE.BoxGeometry(1.6, .32, .02), M(0xf59e0b, { emissive: 0xf59e0b, emissiveIntensity: .25 }), rec, 0, .62, .26);
{ const lbl = mesh(new THREE.PlaneGeometry(1.5, .26), M(0xffffff, { map: canvasTex(512, 88, (x, w, h) => { x.fillStyle = '#2b1d0c'; x.fillRect(0, 0, w, h); x.fillStyle = '#fde68a'; x.font = `900 44px ${FONT}`; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText('안내 데스크 · INFO', w / 2, h / 2 + 2); }) }), rec, 0, .62, .275); }
mesh(new THREE.BoxGeometry(.4, .28, .03), M(0x111827), rec, -.5, 1.3, -.1).rotation.y = Math.PI;
const sec = makeChar(SECRETARY); lobby.add(sec.root);
const SEC_HOME = PT(REC_A, REC_R + .75); sec.x = SEC_HOME[0]; sec.z = SEC_HOME[1]; sec.yawT = sec.yaw = REC_A + Math.PI;
// directory + lobby plaque + sofa + plants
const dirTex = canvasTex(1024, 640);
{ const g = new THREE.Group(); g.rotation.y = TH(2); lobby.add(g); const b = mesh(new THREE.PlaneGeometry(3.4, 2.12), M(0xffffff, { map: dirTex, roughness: .6, emissive: 0xffffff, emissiveMap: dirTex, emissiveIntensity: .25 }), g, 0, 1.65, AP - .05); b.rotation.y = Math.PI; b.userData.pick = { kind: 'dir' };
  mesh(new THREE.BoxGeometry(3.55, 2.27, .05), trimMat, g, 0, 1.65, AP - .005); }
const sofaG = new THREE.Group(); lobby.add(sofaG); { const [x, z] = PT(TH(5), AP - 1.1); sofaG.position.set(x, 0, z); sofaG.rotation.y = TH(5) + Math.PI;
  const red = M(0x9a3412, { roughness: .9 }); mesh(new THREE.BoxGeometry(2.2, .42, .85), red, sofaG, 0, .3, 0); mesh(new THREE.BoxGeometry(2.2, .55, .22), red, sofaG, 0, .7, -.32); for (const s of [-1, 1]) mesh(new THREE.BoxGeometry(.2, .55, .85), red, sofaG, s * 1.1, .45, 0);
  mesh(new THREE.BoxGeometry(1.0, .38, .6), wood, sofaG, 0, .19, 1.0); }
function plant(parent, a, r, s = 1) { const g = new THREE.Group(); const [x, z] = PT(a, r); g.position.set(x, 0, z); g.scale.setScalar(s); parent.add(g);
  mesh(new THREE.CylinderGeometry(.22, .17, .42, 14), M(0xe7e5e4), g, 0, .21, 0); const lm = M(0x15803d, { roughness: .8 });
  for (let i = 0; i < 9; i++) { const l = mesh(new THREE.SphereGeometry(.16, 8, 6), lm, g, Math.sin(i * 2.4) * .16, .55 + (i % 3) * .22, Math.cos(i * 2.4) * .16); l.scale.set(1, .5, 1.6); l.rotation.set(.4, i * 2.4, .3); } return g; }
plant(lobby, TH(0) + .55, AP - .7); plant(lobby, TH(0) - .55, AP - .7); plant(lobby, TH(4), AP - .7, 1.2); plant(lobby, TH(6) + .3, AP - .7);
function drawDirectory() { const x = dirTex.userData.ctx, w = 1024, h = 640; x.fillStyle = '#1f2937'; x.fillRect(0, 0, w, h); x.fillStyle = '#fbbf24'; x.font = `900 52px ${FONT}`; x.textAlign = 'left'; x.textBaseline = 'middle'; x.fillText('🏢 꿈의 빌딩 · 층별 안내', 44, 64);
  x.fillStyle = '#9ca3af'; x.font = `600 26px ${FONT}`; x.fillText('엘리베이터는 로비 가운데에 있어요', 46, 112);
  A.GOALS.forEach((g, k) => { const f = k + 1, col = k < 4 ? 0 : 1, row = 3 - (k % 4), X = 44 + col * 480, Y = 168 + row * 112; x.fillStyle = '#111827'; rr(x, X, Y, 450, 96, 16); x.fill();
    x.fillStyle = g.c; rr(x, X + 12, Y + 14, 68, 68, 12); x.fill(); x.fillStyle = '#fff'; x.font = `900 34px ui-monospace,monospace`; x.textAlign = 'center'; x.fillText(f + 'F', X + 46, Y + 50);
    x.textAlign = 'left'; x.fillStyle = '#f9fafb'; x.font = `800 32px ${FONT}`; x.fillText(`${g.e} ${g.n}`.slice(0, 13), X + 98, Y + 36); x.fillStyle = '#fbbf24'; x.font = `700 24px ${FONT}`; x.fillText(`📝 ${A.logsOf(g.id).length}장 · ${CHARS[k].name}`, X + 98, Y + 72); });
  dirTex.needsUpdate = true; }

/* ---------- office floor (one set, re-dressed per goal) ---------- */
const office = new THREE.Group(); scene.add(office);
const BCW = 1024, BCH = 500;
const cork = (() => { const c = document.createElement('canvas'); c.width = BCW; c.height = BCH; const x = c.getContext('2d'); x.fillStyle = '#c9a374'; x.fillRect(0, 0, BCW, BCH);
  for (let i = 0; i < 5200; i++) { x.fillStyle = Math.random() < .5 ? 'rgba(120,80,40,.22)' : 'rgba(255,235,200,.18)'; x.fillRect(Math.random() * BCW, Math.random() * BCH, 1 + Math.random() * 3, 1 + Math.random() * 2); } return c; })();
const boards = [];
for (let k = 0; k < 8; k++) {
  const g = new THREE.Group(); g.rotation.y = TH(k); office.add(g);
  const tex = canvasTex(BCW, BCH);
  const frame = mesh(new THREE.BoxGeometry(BW + .16, BH + .16, .05), trimMat, g, 0, BY, AP - .01);
  const b = mesh(new THREE.PlaneGeometry(BW, BH), M(0xffffff, { map: tex, roughness: .85, emissive: 0xffffff, emissiveMap: tex, emissiveIntensity: .12 }), g, 0, BY, AP - .04); b.rotation.y = Math.PI;
  b.userData.pick = { kind: 'board', k }; frame.userData.pick = { kind: 'board', k };
  boards.push({ k, g, tex, b, flash: 0 });
}
const plaqueC = plaqueTex.userData.ctx;
// worker desk
const deskG = new THREE.Group(); office.add(deskG); { const [x, z] = PT(DESK_A, DESK_R); deskG.position.set(x, 0, z); deskG.rotation.y = DESK_A + Math.PI; }
mesh(new THREE.BoxGeometry(1.7, .06, .8), wood, deskG, 0, .76, 0); for (const sx of [-1, 1]) mesh(new THREE.BoxGeometry(.06, .76, .74), wood, deskG, sx * .8, .38, 0);
const monC = canvasTex(256, 160, (x, w, h) => { x.fillStyle = '#0f172a'; x.fillRect(0, 0, w, h); x.fillStyle = '#22c55e'; x.font = '700 18px ui-monospace,monospace'; for (let i = 0; i < 6; i++) x.fillText('> ' + '█'.repeat(3 + (i * 5) % 9), 14, 30 + i * 22); });
mesh(new THREE.BoxGeometry(.62, .4, .04), M(0x111827), deskG, 0, 1.05, .22); const scr = mesh(new THREE.PlaneGeometry(.56, .34), M(0x000000, { map: monC, emissive: 0xffffff, emissiveMap: monC, emissiveIntensity: .8 }), deskG, 0, 1.05, .195); scr.rotation.y = Math.PI;
mesh(new THREE.BoxGeometry(.05, .22, .05), M(0x111827), deskG, 0, .87, .24);
mesh(new THREE.BoxGeometry(.45, .02, .15), M(0x1f2937), deskG, 0, .8, -.12);
const mugM = mesh(new THREE.CylinderGeometry(.045, .04, .1, 12), M(0xffffff), deskG, .55, .84, -.1);
const chairG = new THREE.Group(); office.add(chairG);
{ const cm = M(0x1f2937, { roughness: .6 }); mesh(new THREE.BoxGeometry(.5, .08, .5), cm, chairG, 0, .46, 0); mesh(new THREE.BoxGeometry(.5, .6, .07), cm, chairG, 0, .8, -.26); mesh(new THREE.CylinderGeometry(.04, .04, .4, 8), M(0x6b7280, { metalness: .6 }), chairG, 0, .22, 0); }
const SEAT = PT(DESK_A, DESK_R + .62);
chairG.position.set(SEAT[0], 0, SEAT[1]); chairG.rotation.y = DESK_A + Math.PI;
// inbox board: scrolls without an action yet
const INB_A = DESK_A + .62, INB_R = 4.6;
const inbG = new THREE.Group(); office.add(inbG); { const [x, z] = PT(INB_A, INB_R); inbG.position.set(x, 0, z); inbG.rotation.y = INB_A + Math.PI; }
const inbTex = canvasTex(640, 480);
{ const leg = M(0x6b7280, { metalness: .5 }); for (const s of [-1, 1]) mesh(new THREE.BoxGeometry(.05, 1.9, .05), leg, inbG, s * .78, .95, -.03);
  const ib = mesh(new THREE.PlaneGeometry(1.5, 1.12), M(0xffffff, { map: inbTex, roughness: .8 }), inbG, 0, 1.3, 0); ib.userData.pick = { kind: 'inbox' }; mesh(new THREE.BoxGeometry(1.6, 1.22, .04), trimMat, inbG, 0, 1.3, -.03); }
plant(office, DESK_A - .7, 5.6, 1.1); plant(office, TH(2) + .39, 6.3, .9);
const water = new THREE.Group(); office.add(water); { const [x, z] = PT(TH(6) + .39, 6.2); water.position.set(x, 0, z); mesh(new THREE.BoxGeometry(.36, 1.0, .36), M(0xe5e7eb), water, 0, .5, 0); mesh(new THREE.CylinderGeometry(.15, .15, .4, 14), M(0x93c5fd, { transparent: true, opacity: .6, roughness: .1 }), water, 0, 1.2, 0); }
// the 8 floor workers (built once, only the current floor's is shown)
const workers = CHARS.map((o, i) => { const C = makeChar(o, A.GOALS[i].c); C.root.visible = false; office.add(C.root); C.x = SEAT[0]; C.z = SEAT[1]; C.yawT = C.yaw = DESK_A + Math.PI; C.state = 'sit'; C.arms = 'type'; return C; });
const OBST_OFFICE = [[...PT(DESK_A, DESK_R), 1.0], [...PT(INB_A, INB_R), .7], [...PT(TH(6) + .39, 6.2), .45]];
const OBST_LOBBY = [[...PT(REC_A, REC_R), 1.15], [...PT(TH(5), AP - 1.1), 1.2], [...PT(TH(5), AP - .1), .3]];

/* ---------- monthly themes: the building redecorates itself and everyone dresses up ---------- */
const MONTH = +A.today().slice(5, 7);
const E = (c, i = 1) => M(c, { emissive: c, emissiveIntensity: i, roughness: .4 });
const blink = [], spin = [], flap = [];
const BULB = [0xef4444, 0xfacc15, 0x22c55e, 0x60a5fa, 0xf472b6, 0xffffff];
const cornerP = (i, r = 6.5) => PT(i * Math.PI / 4, r);
const tg = (parent, [x, z], s = 1) => { const g = new THREE.Group(); g.position.set(x, 0, z); g.scale.setScalar(s); g.rotation.y = Math.atan2(-x, -z); parent.add(g); return g; };
const themeL = new THREE.Group(); lobby.add(themeL);
const themeO = new THREE.Group(); office.add(themeO);
const PROPS = {
  tree(p, at, s = 1.2) { const g = tg(p, at, s); mesh(new THREE.CylinderGeometry(.12, .15, .4, 8), M(0x6b4423), g, 0, .2, 0); mesh(new THREE.CylinderGeometry(.36, .3, .3, 12), M(0xb91c1c), g, 0, .15, 0);
    [[1.1, 1.0, .75], [.85, .9, 1.35], [.6, .8, 1.9]].forEach(([r, h, y]) => mesh(new THREE.ConeGeometry(r, h, 12), M(0x1f6f3a, { flatShading: true }), g, 0, y, 0));
    for (let i = 0; i < 30; i++) { const y = .45 + Math.random() * 1.75, r = (2.35 - y) * .43 + .04, a = Math.random() * TAU; blink.push(mesh(new THREE.SphereGeometry(.05, 10, 8), E(BULB[i % 6], .9), g, Math.sin(a) * r, y, Math.cos(a) * r)); }
    const st = mesh(new THREE.OctahedronGeometry(.17, 0), E(0xffd34d, 2), g, 0, 2.42, 0); spin.push([st, 1]); },
  gifts(p, at) { const g = tg(p, at); [[0, 0, .42, 0xdc2626], [.5, .15, .32, 0x2563eb], [-.35, .35, .28, 0x16a34a], [.15, -.45, .24, 0xfacc15]].forEach(([dx, dz, s, c]) => {
    mesh(new THREE.BoxGeometry(s, s * .8, s), M(c, { roughness: .5 }), g, dx, s * .4, dz); mesh(new THREE.BoxGeometry(s + .01, s * .8 + .01, .05), M(0xffffff), g, dx, s * .4, dz); mesh(new THREE.BoxGeometry(.05, s * .8 + .01, s + .01), M(0xffffff), g, dx, s * .4, dz);
    const bow = mesh(new THREE.TorusGeometry(.05, .015, 6, 12), M(0xffffff), g, dx, s * .8 + .03, dz); bow.rotation.x = Math.PI / 2; }); },
  snowman(p, at) { const g = tg(p, at); const w = M(0xffffff, { roughness: .9 }); mesh(new THREE.SphereGeometry(.42, 20, 16), w, g, 0, .4, 0); mesh(new THREE.SphereGeometry(.3, 20, 16), w, g, 0, .98, 0); mesh(new THREE.SphereGeometry(.21, 20, 16), w, g, 0, 1.4, 0);
    mesh(new THREE.ConeGeometry(.04, .2, 8), M(0xf97316), g, 0, 1.4, .27).rotation.x = Math.PI / 2; for (const s of [-1, 1]) mesh(new THREE.SphereGeometry(.025, 8, 8), M(0x111111), g, s * .07, 1.47, .19);
    mesh(new THREE.CylinderGeometry(.17, .17, .03, 16), M(0x111111), g, 0, 1.58, 0); mesh(new THREE.CylinderGeometry(.12, .12, .22, 16), M(0x111111), g, 0, 1.7, 0); mesh(new THREE.TorusGeometry(.22, .05, 8, 20), M(0xdc2626), g, 0, 1.2, 0).rotation.x = Math.PI / 2; },
  balloons(p, at, cols = [0xfacc15, 0xe5e7eb, 0x60a5fa]) { const g = tg(p, at); cols.forEach((c, i) => { const dx = (i - 1) * .32, h = 1.9 + (i % 2) * .35; const b = mesh(new THREE.SphereGeometry(.26, 18, 14), M(c, { roughness: .25, metalness: .2 }), g, dx, h, 0); b.scale.y = 1.2; flap.push(b);
    const st = mesh(new THREE.CylinderGeometry(.006, .006, h, 4), M(0x999999), g, dx * .5, h / 2, 0); st.rotation.z = dx * .25; }); mesh(new THREE.BoxGeometry(.15, .08, .15), M(0x6b7280), g, 0, .04, 0); },
  lantern(p, at, c = 0xdc2626, y = 2.5) { const g = tg(p, at); mesh(new THREE.CylinderGeometry(.005, .005, FH - y, 4), M(0x444444), g, 0, (FH + y) / 2 + .2, 0);
    const l = mesh(new THREE.SphereGeometry(.3, 16, 12), E(c, .9), g, 0, y, 0); l.scale.y = 1.25; for (const d of [.38, -.38]) mesh(new THREE.CylinderGeometry(.14, .14, .08, 12), M(0xd4a017, { metalness: .6 }), g, 0, y + d, 0); flap.push(l);
    for (let i = 0; i < 5; i++) mesh(new THREE.CylinderGeometry(.006, .006, .3, 4), M(0xfacc15), g, Math.sin(i) * .08, y - .58, Math.cos(i) * .08); },
  pouch(p, at) { const g = tg(p, at, .8); const q = mesh(new THREE.SphereGeometry(.3, 16, 12), M(0xdc2626, { roughness: .5 }), g, 0, .3, 0); q.scale.set(1, .9, .8); mesh(new THREE.TorusGeometry(.12, .025, 8, 16), M(0xd4a017, { metalness: .6 }), g, 0, .55, 0).rotation.x = Math.PI / 2; mesh(new THREE.ConeGeometry(.13, .14, 12), M(0xdc2626), g, 0, .65, 0); },
  flowers(p, at, cols = [0xfacc15, 0xf472b6, 0xffffff]) { const g = tg(p, at); mesh(new THREE.CylinderGeometry(.3, .22, .4, 14), M(0xb45309), g, 0, .2, 0);
    for (let i = 0; i < 11; i++) { const a = i * 2.4, r = .06 + (i % 3) * .08, h = .55 + (i % 4) * .12; mesh(new THREE.CylinderGeometry(.01, .01, h - .4, 4), M(0x15803d), g, Math.sin(a) * r, .4 + (h - .4) / 2, Math.cos(a) * r); mesh(new THREE.SphereGeometry(.065, 10, 8), M(cols[i % cols.length], { roughness: .6 }), g, Math.sin(a) * r, h, Math.cos(a) * r); } },
  blossom(p, at, s = 1) { const g = tg(p, at, s); mesh(new THREE.CylinderGeometry(.09, .16, 1.7, 8), M(0x5b3a1e), g, 0, .85, 0); mesh(new THREE.CylinderGeometry(.4, .34, .35, 12), M(0x78716c), g, 0, .17, 0);
    [[0, 2.0, 0, .75], [.45, 1.8, .2, .55], [-.4, 1.85, -.15, .6], [.1, 2.3, -.3, .5], [-.2, 1.6, .35, .45]].forEach(([a, b, c, r]) => mesh(new THREE.IcosahedronGeometry(r, 1), M(0xf9a8d4, { flatShading: true, roughness: .8 }), g, a, b, c)); },
  umbrella(p, at, c = 0x3b82f6) { const g = tg(p, at); mesh(new THREE.CylinderGeometry(.015, .015, 1.6, 6), M(0x333333), g, 0, .8, 0); mesh(new THREE.ConeGeometry(.75, .35, 8, 1, true), M(c, { side: THREE.DoubleSide, roughness: .5 }), g, 0, 1.7, 0); g.rotation.z = .12; mesh(new THREE.TorusGeometry(.06, .012, 6, 12, Math.PI), M(0x333333), g, .06, .02, 0); },
  umbrellaStand(p, at) { const g = tg(p, at); mesh(new THREE.CylinderGeometry(.18, .16, .55, 16, 1, true), M(0x334155, { metalness: .5, side: THREE.DoubleSide }), g, 0, .275, 0);
    [0xef4444, 0x3b82f6, 0xfacc15, 0x22c55e].forEach((c, i) => { const u = mesh(new THREE.CylinderGeometry(.05, .02, .8, 8), M(c), g, Math.sin(i * 1.6) * .07, .55, Math.cos(i * 1.6) * .07); u.rotation.set(Math.cos(i) * .12, 0, Math.sin(i) * .12); }); },
  palm(p, at) { const g = tg(p, at); for (let i = 0; i < 7; i++) mesh(new THREE.CylinderGeometry(.09, .11, .36, 8), M(0x8b5a2b), g, Math.sin(i * .25) * .15 * i / 3, .18 + i * .33, 0).rotation.z = -i * .04;
    for (let i = 0; i < 7; i++) { const lf = new THREE.Group(); g.add(lf); lf.position.set(.35, 2.35, 0); lf.rotation.y = i * TAU / 7; mesh(new THREE.BoxGeometry(1.1, .02, .22), M(0x22a052, { roughness: .7 }), lf, .55, -.15, 0).rotation.z = -.35; } },
  beachball(p, at) { const g = tg(p, at); const tx = canvasTex(128, 64, (c) => ['#ef4444', '#fff', '#3b82f6', '#fff', '#facc15', '#fff'].forEach((col, i) => { c.fillStyle = col; c.fillRect(i * 128 / 6, 0, 128 / 6 + 1, 64); }));
    const b = mesh(new THREE.SphereGeometry(.35, 24, 16), new THREE.MeshStandardMaterial({ map: tx, roughness: .4 }), g, 0, .35, 0); spin.push([b, .3]); },
  fan(p, at) { const g = tg(p, at); mesh(new THREE.CylinderGeometry(.22, .25, .05, 16), M(0xe5e7eb), g, 0, .03, 0); mesh(new THREE.CylinderGeometry(.03, .03, 1.1, 8), M(0xe5e7eb), g, 0, .58, 0);
    const hd = new THREE.Group(); g.add(hd); hd.position.set(0, 1.2, .05); mesh(new THREE.TorusGeometry(.32, .015, 6, 28), M(0x93c5fd), hd, 0, 0, .04); const bl = new THREE.Group(); hd.add(bl);
    for (let i = 0; i < 3; i++) { const b = mesh(new THREE.BoxGeometry(.12, .28, .01), M(0x60a5fa, { transparent: true, opacity: .85 }), bl); b.geometry.translate(0, .16, 0); b.rotation.z = i * TAU / 3; } spin.push([bl, 14, 'z']); },
  watermelon(p, at) { const g = tg(p, at); const r = mesh(new THREE.SphereGeometry(.34, 24, 12, 0, TAU, 0, Math.PI / 2), M(0x15803d, { roughness: .5 }), g, 0, .34, 0); r.rotation.x = Math.PI;
    mesh(new THREE.CircleGeometry(.33, 24), M(0xef4444, { roughness: .6 }), g, 0, .341, 0).rotation.x = -Math.PI / 2; for (let i = 0; i < 7; i++) mesh(new THREE.SphereGeometry(.015, 6, 6), M(0x111111), g, Math.sin(i) * .18, .345, Math.cos(i * 1.7) * .18); },
  pumpkin(p, at, s = 1) { const g = tg(p, at, s); const q = mesh(new THREE.SphereGeometry(.38, 20, 14), M(0xf97316, { roughness: .6 }), g, 0, .3, 0); q.scale.y = .78;
    mesh(new THREE.CylinderGeometry(.04, .05, .14, 6), M(0x166534), g, 0, .63, 0); for (const sx of [-1, 1]) blink.push(mesh(new THREE.ConeGeometry(.06, .08, 3), E(0xfde047, 1.6), g, sx * .12, .38, .33)); blink.push(mesh(new THREE.BoxGeometry(.2, .04, .02), E(0xfde047, 1.6), g, 0, .22, .35)); },
  leaves(p, at) { const g = tg(p, at); const cols = [0xdc2626, 0xf97316, 0xfacc15, 0xb45309]; for (let i = 0; i < 30; i++) { const r = Math.random() * .75, a = Math.random() * TAU; const l = mesh(new THREE.BoxGeometry(.16, .01, .12), M(cols[i % 4], { roughness: .8 }), g, Math.sin(a) * r, .01 + Math.random() * .12 * (1 - r), Math.cos(a) * r); l.rotation.set(Math.random(), Math.random() * 3, Math.random() * .4); } },
  bats(p) { for (let i = 0; i < 6; i++) { const b = new THREE.Group(); p.add(b); const a = i / 6 * TAU, r = 3.4 + (i % 3) * .8; b.position.set(Math.sin(a) * r, 2.7 + (i % 2) * .35, Math.cos(a) * r);
    mesh(new THREE.SphereGeometry(.08, 8, 6), M(0x111111), b); for (const s of [-1, 1]) { const w = mesh(new THREE.BoxGeometry(.28, .02, .14), M(0x1f1f1f), b, s * .17, 0, 0); w.userData.s = s; flap.push(w); } spin.push([b, .25, 'orbit', a, r]); } },
  moon(p, at) { const g = tg(p, at); mesh(new THREE.CylinderGeometry(.006, .006, 1, 4), M(0x555555), g, 0, FH - .5, 0); mesh(new THREE.SphereGeometry(.45, 24, 18), E(0xfff1b0, 1.3), g, 0, FH - 1.2, 0); },
  songpyeon(p, x, y, z) { const cols = [0xffffff, 0xf9a8d4, 0x86efac, 0xfde68a]; mesh(new THREE.CylinderGeometry(.2, .16, .03, 20), M(0xffffff), p, x, y, z); for (let i = 0; i < 7; i++) { const s = mesh(new THREE.SphereGeometry(.045, 10, 8), M(cols[i % 4], { roughness: .7 }), p, x + Math.sin(i) * .1, y + .03, z + Math.cos(i * 1.3) * .1); s.scale.set(1.3, .7, .8); } },
};
// strings along the top of every wall: bulbs / pennants / mini lanterns / flowers
const wallDeco = walls.map(w => { const g = new THREE.Group(); w.g.add(g); return g; });
function wallString(kind) {
  wallDeco.forEach((g, k) => { mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([-1, -.5, 0, .5, 1].map(u => new THREE.Vector3(u * (SIDE / 2 - .2), 2.92 - (1 - u * u) * .16, AP - .09))), 20, .006, 4), M(0x374151), g);
    for (let x = -SIDE / 2 + .4, i = 0; x < SIDE / 2 - .3; x += .42, i++) { const u = x / (SIDE / 2 - .2), y = 2.92 - (1 - u * u) * .16 - .05, c = BULB[(i + k) % 6];
      if (kind === 'bulbs') blink.push(mesh(new THREE.SphereGeometry(.05, 10, 8), E(c, 1), g, x, y, AP - .1));
      else if (kind === 'pennant') { const f = mesh(new THREE.ConeGeometry(.11, .22, 3), M(c, { roughness: .6 }), g, x, y - .08, AP - .1); f.rotation.set(Math.PI, 0, 0); f.scale.z = .1; }
      else if (kind === 'lantern') { const l = mesh(new THREE.SphereGeometry(.07, 10, 8), E(i % 2 ? 0xdc2626 : 0xf59e0b, .8), g, x, y - .06, AP - .1); l.scale.y = 1.3; }
      else if (kind === 'flower') mesh(new THREE.SphereGeometry(.06, 10, 8), M([0xf9a8d4, 0xffffff, 0xfde68a][i % 3], { roughness: .7 }), g, x, y, AP - .1);
      else if (kind === 'ghost') { const gh = mesh(new THREE.SphereGeometry(.07, 10, 8), E(i % 2 ? 0xf97316 : 0xa855f7, .7), g, x, y - .04, AP - .1); gh.scale.y = 1.2; } } });
}
function banner(text, bg, fg) { const g = new THREE.Group(); g.rotation.y = TH(4); themeL.add(g);
  const b = mesh(new THREE.PlaneGeometry(3.8, .6), M(0xffffff, { map: canvasTex(1024, 160, (x, w, h) => { x.fillStyle = bg; rr(x, 0, 0, w, h, 26); x.fill(); x.strokeStyle = 'rgba(255,255,255,.6)'; x.lineWidth = 6; rr(x, 12, 12, w - 24, h - 24, 18); x.stroke(); x.fillStyle = fg; x.font = `900 76px ${FONT}`; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(text, w / 2, h / 2 + 4); }), emissive: 0xffffff, emissiveIntensity: .15 }), g, 0, 2.45, AP - .07); b.rotation.y = Math.PI; }
// the view out of every window: monthly sky, distant skyline, weather drifting by
const WINW = 768, WINH = 64, winTex = canvasTex(WINW, WINH);
walls.forEach(w => { w.win.material = new THREE.MeshBasicMaterial({ map: winTex }); });
const SKY = { 1: ['#bcd9f2', '#eef6ff', 'snow'], 2: ['#c8d8ea', '#f3f6fb', 'snow'], 3: ['#bfe6ff', '#f0fbe8', 'petals'], 4: ['#cfe9ff', '#fde7f1', 'petals'], 5: ['#9fd4ff', '#e8f7ff', ''], 6: ['#7d8a99', '#b8c2cc', 'rain'],
  7: ['#4fb3ff', '#c9ecff', 'sun'], 8: ['#38a8ff', '#bfe8ff', 'sun'], 9: ['#1e2a4a', '#3b4b7a', 'moon'], 10: ['#2a1a40', '#5b3a6b', 'moon'], 11: ['#f2c28a', '#fde9cc', 'leaves'], 12: ['#9fb4cc', '#e6eef6', 'snow'] }[MONTH];
const winFx = [...Array(46)].map((_, i) => ({ x: Math.random() * WINW, y: Math.random() * WINH, s: .6 + Math.random() * .8, c: ['#fbcfe8', '#f9a8d4', '#fff'][i % 3] }));
const skyline = [...Array(40)].map((_, i) => ({ x: i * 20 + (i * 7) % 11, w: 14 + (i * 13) % 12, h: 8 + (i * 29) % 22 }));
function drawWindow(t) {
  const x = winTex.userData.ctx, gr = x.createLinearGradient(0, 0, 0, WINH); gr.addColorStop(0, SKY[0]); gr.addColorStop(1, SKY[1]); x.fillStyle = gr; x.fillRect(0, 0, WINW, WINH);
  if (SKY[2] === 'sun') { x.fillStyle = 'rgba(255,240,170,.9)'; x.beginPath(); x.arc(600, 18, 12, 0, TAU); x.fill(); }
  if (SKY[2] === 'moon') { x.fillStyle = MONTH === 10 ? '#fdba74' : '#fff7d1'; x.beginPath(); x.arc(560, 20, 13, 0, TAU); x.fill(); x.fillStyle = 'rgba(255,255,255,.7)'; for (let i = 0; i < 30; i++) x.fillRect((i * 97) % WINW, (i * 37) % 40, 1.5, 1.5); }
  const night = SKY[2] === 'moon'; for (const b of skyline) { x.fillStyle = night ? '#1b2238' : 'rgba(110,130,155,.55)'; x.fillRect(b.x, WINH - b.h, b.w, b.h); if (night) { x.fillStyle = 'rgba(253,224,71,.7)'; for (let yy = WINH - b.h + 3; yy < WINH - 2; yy += 5) x.fillRect(b.x + 3, yy, 2, 2); } }
  const k = SKY[2];
  for (const f of winFx) { if (k === 'snow') { f.y += .35 * f.s; f.x += Math.sin(t + f.s * 9) * .3; x.fillStyle = '#fff'; x.fillRect(f.x, f.y, 2.2 * f.s, 2.2 * f.s); }
    else if (k === 'rain') { f.y += 3 * f.s; f.x -= .6; x.strokeStyle = 'rgba(220,235,255,.8)'; x.lineWidth = 1; x.beginPath(); x.moveTo(f.x, f.y); x.lineTo(f.x - 2, f.y + 7); x.stroke(); }
    else if (k === 'petals' || k === 'leaves') { f.y += .3 * f.s; f.x += .6 + Math.sin(t * 2 + f.s * 7) * .5; x.fillStyle = k === 'leaves' ? ['#dc2626', '#f97316', '#facc15'][(f.s * 10 | 0) % 3] : f.c; x.beginPath(); x.ellipse(f.x, f.y, 3 * f.s, 1.8 * f.s, t + f.s, 0, TAU); x.fill(); }
    if (f.y > WINH + 4) { f.y = -4; f.x = Math.random() * WINW; } if (f.x > WINW + 4) f.x = -4; if (f.x < -4) f.x = WINW + 4; }
  x.fillStyle = 'rgba(255,255,255,.18)'; for (let i = 1; i < 6; i++) x.fillRect(i * WINW / 6, 0, 3, WINH); // mullions
  winTex.needsUpdate = true;
}
// falling bits inside (confetti, petals, snow, leaves)
const fxs = [];
function particles(kind, n, bounds, parent = scene) {
  n = lite ? Math.round(n / 2) : n; const pos = new Float32Array(n * 3), col = new Float32Array(n * 3), c = new THREE.Color();
  const pal = { snow: [0xffffff], petals: [0xfbcfe8, 0xf9a8d4, 0xffffff], leaves: [0xdc2626, 0xf97316, 0xfacc15], rain: [0xbfdbfe], confetti: [0xef4444, 0xfacc15, 0x22c55e, 0x60a5fa, 0xf472b6] }[kind];
  for (let i = 0; i < n; i++) { pos.set(bounds.rand(), i * 3); c.set(pal[i % pal.length]); col.set([c.r, c.g, c.b], i * 3); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  const dot = canvasTex(32, 32, (x) => { x.fillStyle = '#fff'; x.beginPath(); x.arc(16, 16, 14, 0, TAU); x.fill(); });
  const pts = new THREE.Points(g, new THREE.PointsMaterial({ size: { snow: .06, petals: .07, leaves: .08, rain: .03, confetti: .055 }[kind], map: dot, vertexColors: true, transparent: true, alphaTest: .4, depthWrite: false }));
  parent.add(pts); fxs.push({ pts, top: bounds.top, speed: { snow: .45, petals: .35, leaves: .5, rain: 7, confetti: .55 }[kind], sway: kind === 'rain' ? 0 : kind === 'snow' ? .25 : .6 });
}
const INDOOR = { rand: () => { const a = Math.random() * TAU, r = Math.sqrt(Math.random()) * (AP - .5); return [Math.sin(a) * r, Math.random() * FH, Math.cos(a) * r]; }, top: FH };
// outfits for every worker (and the receptionist)
function hatOn(C, parts, s = 1) { const g = new THREE.Group(); g.position.y = C.headTop - .025; g.scale.setScalar(C.o.type === 'robot' ? s * 1.08 : s); C.head.add(g);
  parts.forEach(([geo, mat, x, y, z, rx = 0, rz = 0]) => { const m = mesh(geo, mat, g, x, y, z); m.rotation.set(rx, 0, rz); m.userData.pick = { kind: 'npc', C }; }); return g; }
const onChest = (C, geo, mat, x, y, z) => { const m = mesh(geo, mat, C.spine, x, y, z); m.userData.pick = { kind: 'npc', C }; return m; };
const JEOGORI = [0xf9a8d4, 0xfde68a, 0x93c5fd, 0xa7f3d0, 0xfca5a5, 0xc4b5fd, 0xfdba74, 0x99f6e4, 0xf0abfc];
const DRESS = {
  santa: C => { const red = M(0xc62828), wh = M(0xffffff, { roughness: 1 }); hatOn(C, [[new THREE.CylinderGeometry(.15, .172, .1, 24), red, 0, .045, -.005], [new THREE.ConeGeometry(.145, .22, 24), red, 0, .2, -.02, -.12], [new THREE.ConeGeometry(.055, .14, 16), red, 0, .3, -.1, -1.25], [new THREE.TorusGeometry(.172, .042, 10, 28), wh, 0, 0, 0, Math.PI / 2], [new THREE.SphereGeometry(.045, 12, 10), wh, 0, .27, -.18]]); },
  party: C => hatOn(C, [[new THREE.ConeGeometry(.09, .26, 16), M([0xfacc15, 0x60a5fa, 0xf472b6][C.x > 0 ? 0 : 1], { metalness: .3, roughness: .3 }), .03, .13, 0, 0, -.2], [new THREE.SphereGeometry(.035, 8, 8), M(0xef4444), .06, .27, 0]]),
  hanbok: (C, i) => { if (C.o.type !== 'robot') C.topMat.color.set(JEOGORI[i % JEOGORI.length]); onChest(C, new THREE.BoxGeometry(.04, .26, .02), M(0xdc2626), .05, .33, .118).rotation.z = .15; onChest(C, new THREE.BoxGeometry(.3, .035, .02), M(0xffffff), 0, .52, .1); },
  pin: C => { const g = hatOn(C, []); g.position.set(.1, C.headTop - .06, .07); for (let i = 0; i < 5; i++) mesh(new THREE.SphereGeometry(.025, 8, 6), M(0xf9a8d4), g, Math.sin(i * 1.26) * .03, Math.cos(i * 1.26) * .03, 0); mesh(new THREE.SphereGeometry(.018, 8, 6), M(0xfacc15), g, 0, 0, .01); },
  crown: C => { const g = hatOn(C, []); for (let i = 0; i < 12; i++) { const a = i / 12 * TAU; mesh(new THREE.SphereGeometry(.035, 8, 8), M(i % 2 ? 0xffffff : 0xf9a8d4), g, Math.sin(a) * .155, -.01, Math.cos(a) * .155); } },
  carnation: C => { onChest(C, new THREE.SphereGeometry(.04, 10, 8), M(0xdc2626, { roughness: .8 }), .11, .44, .125); onChest(C, new THREE.BoxGeometry(.015, .07, .01), M(0x15803d), .11, .38, .12); },
  rain: C => hatOn(C, [[new THREE.SphereGeometry(.18, 18, 12, 0, TAU, 0, Math.PI * .5), M(0xfacc15, { roughness: .35 }), 0, -.04, -.02, -.25], [new THREE.CylinderGeometry(.25, .25, .012, 24), M(0xfacc15, { roughness: .35 }), 0, -.035, -.02, -.25]]),
  summer: C => { const g = hatOn(C, []); g.position.set(0, C.eyeY, .155); mesh(RB(.24, .055, .02, .02), M(0x111111, { roughness: .1, metalness: .4 }), g); const lei = mesh(new THREE.TorusGeometry(.15, .035, 8, 18), M(0xf472b6, { roughness: .7 }), C.spine, 0, .56, .02); lei.rotation.x = Math.PI / 2 - .15; for (let i = 0; i < 6; i++) mesh(new THREE.SphereGeometry(.03, 8, 6), M([0xfacc15, 0xffffff, 0xf97316][i % 3]), C.spine, Math.sin(i - 2.5) * .14, .55 - Math.cos(i - 2.5) * .02, .11 - Math.abs(i - 2.5) * .02); },
  headband: C => hatOn(C, [[new THREE.TorusGeometry(.163, .022, 8, 24), M(0xdc2626), 0, -.05, 0, Math.PI / 2 - .2]]),
  witch: C => hatOn(C, [[new THREE.CylinderGeometry(.27, .27, .02, 24), M(0x111111), 0, .03, 0], [new THREE.ConeGeometry(.14, .42, 16), M(0x111111), 0, .25, -.02, -.15, .2], [new THREE.CylinderGeometry(.145, .145, .05, 16), M(0xf97316), 0, .07, 0]]),
  scarf: C => { const s = mesh(new THREE.TorusGeometry(.1, .042, 8, 20), M(0xdc2626, { roughness: .9 }), C.spine, 0, .6, 0); s.rotation.x = Math.PI / 2; mesh(RB(.07, .24, .03, .01), M(0xdc2626, { roughness: .9 }), C.spine, .06, .45, .13); },
};
const THEMES = {
  1: ['🎉 새해 빌딩', 'party', () => { [2, 4, 6].forEach((i, n) => PROPS.balloons(themeL, cornerP(i), [[0xfacc15, 0xe5e7eb, 0x60a5fa], [0xf472b6, 0xfacc15, 0xffffff]][n % 2])); [0, 2, 6].forEach(i => PROPS.balloons(themeO, cornerP(i))); wallString('pennant'); banner('🎉 HAPPY NEW YEAR 2027', '#1e3a8a', '#fde68a'); particles('confetti', 260, INDOOR); }],
  2: ['🧧 설날 빌딩', 'hanbok', () => { [3, 5, 7].forEach(i => PROPS.lantern(themeL, cornerP(i, 6.2))); [2, 6].forEach(i => PROPS.pouch(themeL, cornerP(i))); [0, 2, 6].forEach(i => PROPS.lantern(themeO, cornerP(i, 6.2))); wallString('lantern'); banner('🧧 새해 복 많이 받으세요', '#b91c1c', '#fde68a'); }],
  3: ['🌱 새봄 빌딩', 'pin', () => { [2, 4, 6].forEach(i => PROPS.flowers(themeL, cornerP(i))); [0, 2, 6].forEach(i => PROPS.flowers(themeO, cornerP(i))); wallString('flower'); banner('🌱 새봄, 새 출발!', '#15803d', '#ecfccb'); particles('petals', 80, INDOOR); }],
  4: ['🌸 벚꽃 빌딩', 'crown', () => { [3, 5].forEach(i => PROPS.blossom(themeL, cornerP(i, 6.3), 1.1)); [0, 6].forEach(i => PROPS.blossom(themeO, cornerP(i, 6.3))); wallString('flower'); banner('🌸 벚꽃 피는 사월', '#db2777', '#fff1f2'); particles('petals', 320, INDOOR); }],
  5: ['💐 가정의 달 빌딩', 'carnation', () => { [2, 6].forEach(i => PROPS.balloons(themeL, cornerP(i), [0xf472b6, 0xfacc15, 0x60a5fa])); [4].forEach(i => PROPS.flowers(themeL, cornerP(i), [0xdc2626, 0xf472b6])); [0, 6].forEach(i => PROPS.flowers(themeO, cornerP(i), [0xdc2626, 0xf472b6])); wallString('flower'); banner('💐 고맙습니다, 사랑합니다', '#be123c', '#fff1f2'); }],
  6: ['☔ 장마 빌딩', 'rain', () => { [3, 5, 7].forEach((i, n) => PROPS.umbrella(themeL, cornerP(i), [0x3b82f6, 0xef4444, 0x22c55e][n])); PROPS.umbrellaStand(themeL, PT(ELA + .5, AP - .8)); [0, 6].forEach((i, n) => PROPS.umbrella(themeO, cornerP(i), [0xfacc15, 0x3b82f6][n])); banner('☔ 비 오는 날도 1%', '#1e40af', '#dbeafe'); }],
  7: ['🏝️ 여름 휴가 빌딩', 'summer', () => { [3, 5].forEach(i => PROPS.palm(themeL, cornerP(i))); [2, 6].forEach(i => PROPS.beachball(themeL, cornerP(i))); [0].forEach(i => PROPS.palm(themeO, cornerP(i))); [6].forEach(i => PROPS.beachball(themeO, cornerP(i))); wallString('pennant'); banner('🏝️ 쉬는 것도 실력이다', '#0e7490', '#ecfeff'); }],
  8: ['🍉 한여름 빌딩', 'headband', () => { [3, 5].forEach(i => PROPS.fan(themeL, cornerP(i, 6))); [2, 6].forEach(i => PROPS.watermelon(themeL, cornerP(i))); [0, 6].forEach(i => PROPS.fan(themeO, cornerP(i, 6))); PROPS.watermelon(themeO, cornerP(2)); banner('🍉 더위 조심! 물 많이 드세요', '#15803d', '#fef2f2'); }],
  9: ['🌕 추석 빌딩', 'hanbok', () => { PROPS.moon(themeL, cornerP(4, 5)); [3, 5, 7].forEach(i => PROPS.lantern(themeL, cornerP(i, 6.2), 0xf59e0b)); PROPS.songpyeon(rec, .55, 1.11, .05); [0, 6].forEach(i => PROPS.lantern(themeO, cornerP(i, 6.2), 0xf59e0b)); wallString('lantern'); banner('🌕 풍성한 한가위 되세요', '#92400e', '#fef3c7'); }],
  10: ['🎃 할로윈 빌딩', 'witch', () => { [2, 4, 6].forEach((i, n) => PROPS.pumpkin(themeL, cornerP(i), [1, .8, 1.15][n])); PROPS.bats(themeL); [0, 2, 6].forEach((i, n) => PROPS.pumpkin(themeO, cornerP(i), [.9, 1.1, .8][n])); PROPS.bats(themeO); wallString('ghost'); banner('🎃 Trick or Treat!', '#3b0764', '#fdba74'); }],
  11: ['🍂 가을 빌딩', 'scarf', () => { [2, 4, 6].forEach(i => PROPS.leaves(themeL, cornerP(i))); [0, 2, 6].forEach(i => PROPS.leaves(themeO, cornerP(i))); banner('🍂 독서의 계절, 결실의 계절', '#9a3412', '#ffedd5'); particles('leaves', 160, INDOOR); }],
  12: ['🎄 크리스마스 빌딩', 'santa', () => { PROPS.tree(themeL, cornerP(3, 6.2), 1.25); PROPS.gifts(themeL, cornerP(3, 5.0)); PROPS.snowman(themeL, cornerP(6)); PROPS.gifts(themeL, cornerP(4)); PROPS.tree(themeO, cornerP(1, 6.3), .95); PROPS.gifts(themeO, cornerP(7)); PROPS.snowman(themeO, cornerP(0)); wallString('bulbs'); banner('🎄 Merry Christmas · 꿈의 빌딩', '#14532d', '#fde68a'); particles('snow', 220, INDOOR); }],
};
const THEME = THEMES[MONTH] || THEMES[12];
THEME[2]();
let blinkT = 0, winT = 0;
function themeTick(dt, t) {
  for (const f of fxs) { if (!visibleUp(f.pts)) continue; const p = f.pts.geometry.attributes.position, a = p.array; for (let i = 0; i < a.length; i += 3) { a[i + 1] -= f.speed * dt * (.7 + (i % 7) * .06); if (f.sway) { a[i] += Math.sin(t * 1.3 + i) * f.sway * dt; a[i + 2] += Math.cos(t + i * .7) * f.sway * dt * .6; } if (a[i + 1] < 0) a[i + 1] += f.top; } p.needsUpdate = true; }
  if ((blinkT += dt) > .45) { blinkT = 0; for (const b of blink) if (b.material.emissiveIntensity != null) b.material.emissiveIntensity = Math.random() < .3 ? .15 : 1.2; }
  for (const [o, s, ax, a0, r] of spin) { if (ax === 'z') o.rotation.z += dt * s; else if (ax === 'orbit') { const a = a0 + t * s; o.position.x = Math.sin(a) * r; o.position.z = Math.cos(a) * r; o.rotation.y = a + Math.PI / 2; } else o.rotation.y += dt * s; }
  for (const f of flap) { if (f.userData.s) f.rotation.z = f.userData.s * Math.sin(t * 14) * .6; else f.position.y += Math.sin(t * 1.5 + f.id) * .0012; }
  if ((winT += dt) > .07) { winT = 0; drawWindow(t); }
}


const slide = [];
{ // inside the glass front: entrance mat
  const g = new THREE.Group(); g.rotation.y = ELA; lobby.add(g);
  mesh(new THREE.BoxGeometry(2.2, .02, 1.2), M(0x7f1d1d, { roughness: 1 }), g, 0, .012, AP - 1);
}
/* ---------- outside: plaza, road, the tower's facade, an automatic sliding door, the chairman's car ---------- */
const ext = new THREE.Group(); ext.rotation.y = ELA; lobby.add(ext);
const L2W = (u, v) => [u * Math.cos(ELA) + v * Math.sin(ELA), -u * Math.sin(ELA) + v * Math.cos(ELA)];
const W2L = (x, z) => [x * Math.cos(ELA) - z * Math.sin(ELA), x * Math.sin(ELA) + z * Math.cos(ELA)];
const SEASON = MONTH === 12 || MONTH <= 2 ? 'winter' : MONTH <= 5 ? 'spring' : MONTH <= 8 ? 'summer' : 'autumn';
const Em = (c, i = 1) => M(c, { emissive: c, emissiveIntensity: i, roughness: .4 });
{
  const groundC = { winter: 0xe6ebf0, spring: 0x86b96b, summer: 0x5a9a4a, autumn: 0xb98a45 }[SEASON];
  const gr = mesh(new THREE.PlaneGeometry(160, 160), M(groundC, { roughness: 1 }), ext, 0, -.03, 0); gr.rotation.x = -Math.PI / 2;
  const tile = canvasTex(128, 128, (x, w, h) => { x.fillStyle = '#d6d0c4'; x.fillRect(0, 0, w, h); x.strokeStyle = '#b9b2a4'; x.lineWidth = 3; x.strokeRect(0, 0, w, h); x.beginPath(); x.moveTo(w / 2, 0); x.lineTo(w / 2, h); x.moveTo(0, h / 2); x.lineTo(w, h / 2); x.stroke(); });
  tile.wrapS = tile.wrapT = THREE.RepeatWrapping; tile.repeat.set(12, 4);
  mesh(new THREE.BoxGeometry(24, .04, 5.1), M(0xffffff, { map: tile, roughness: .9 }), ext, 0, -.02, AP + 2.55);
  mesh(new THREE.BoxGeometry(160, .16, .3), M(0x9ca3af, { roughness: .8 }), ext, 0, .04, AP + 5.15);
  const road = canvasTex(256, 256, (x, w, h) => { x.fillStyle = '#3a3d42'; x.fillRect(0, 0, w, h); for (let i = 0; i < 900; i++) { x.fillStyle = `rgba(255,255,255,${Math.random() * .06})`; x.fillRect(Math.random() * w, Math.random() * h, 2, 2); } x.fillStyle = '#f5f5f4'; x.fillRect(0, h / 2 - 3, w * .55, 6); });
  road.wrapS = road.wrapT = THREE.RepeatWrapping; road.repeat.set(20, 1);
  mesh(new THREE.BoxGeometry(160, .02, 8.4), M(0xffffff, { map: road, roughness: .95 }), ext, 0, -.015, AP + 9.5);
  mesh(new THREE.BoxGeometry(160, .14, 3), M(0xc8c2b6, { roughness: .9 }), ext, 0, .0, AP + 15.2);
  // skyline across the road
  const skyC = { winter: ['#9fb4cc', '#e6eef6'], spring: ['#9fd4ff', '#f0fbe8'], summer: ['#4fb3ff', '#d6f0ff'], autumn: ['#f2c28a', '#fde9cc'] }[SEASON];
  const sk = canvasTex(1024, 512, (x, w, h) => { const g = x.createLinearGradient(0, 0, 0, h); g.addColorStop(0, skyC[0]); g.addColorStop(1, skyC[1]); x.fillStyle = g; x.fillRect(0, 0, w, h);
    for (let i = 0; i < 26; i++) { const bw = 40 + (i * 37) % 70, bh = 140 + (i * 53) % 260, bx = (i * 47) % w; x.fillStyle = ['#8aa3bd', '#9fb4c8', '#7b93ad'][i % 3]; x.fillRect(bx, h - bh, bw, bh); x.fillStyle = 'rgba(255,255,255,.35)'; for (let y = h - bh + 10; y < h - 8; y += 18) for (let xx = bx + 6; xx < bx + bw - 6; xx += 12) x.fillRect(xx, y, 5, 8); } });
  const sky = mesh(new THREE.PlaneGeometry(200, 50), new THREE.MeshBasicMaterial({ map: sk }), ext, 0, 20, AP + 45); sky.rotation.y = Math.PI;
  // street trees + lamps
  const leafC = { winter: 0xf1f5f9, spring: 0xf9a8d4, summer: 0x2f8f46, autumn: 0xea7a24 }[SEASON];
  for (const u of [-13, -8, 8, 13]) { const g = new THREE.Group(); g.position.set(u, 0, AP + 4.3); ext.add(g); mesh(new THREE.CylinderGeometry(.1, .14, 2.2, 8), M(0x6b4423), g, 0, 1.1, 0);
    [[0, 2.6, 0, .9], [.5, 2.3, .2, .6], [-.5, 2.4, -.1, .65], [0, 3.1, 0, .6]].forEach(([a, b, c, r]) => mesh(new THREE.IcosahedronGeometry(r, 1), M(leafC, { flatShading: true, roughness: .8 }), g, a, b, c)); }
  for (const u of [-5.5, 5.5]) { const g = new THREE.Group(); g.position.set(u, 0, AP + 4.7); ext.add(g); mesh(new THREE.CylinderGeometry(.06, .08, 4.2, 10), M(0x1f2937, { metalness: .6, roughness: .3 }), g, 0, 2.1, 0);
    mesh(new THREE.BoxGeometry(.06, .06, .8), M(0x1f2937), g, 0, 4.15, -.35); mesh(new THREE.BoxGeometry(.3, .1, .4), Em(0xfff1c1, .9), g, 0, 4.08, -.7); }
  // planters by the door
  const shrubC = { winter: 0x1f6f3a, spring: 0xf472b6, summer: 0x2f8f46, autumn: 0xd97706 }[SEASON];
  for (const u of [-2.3, 2.3]) { const g = new THREE.Group(); g.position.set(u, 0, AP + 1.1); ext.add(g); mesh(RB(1.1, .5, .7, .06), M(0x57534e, { roughness: .8 }), g, 0, .25, 0);
    for (let i = 0; i < 5; i++) mesh(new THREE.IcosahedronGeometry(.28, 1), M(shrubC, { flatShading: true }), g, -.35 + i * .18, .62 + (i % 2) * .08, (i % 2) * .1 - .05);
    if (SEASON === 'winter') mesh(new THREE.BoxGeometry(1.0, .06, .6), M(0xffffff), g, 0, .82, 0); }
  // facade: a glass tower, one storey per goal
  const TOWER = FLOORS * FH + 1.2;
  const fac = (rows) => { const t = canvasTex(256, 256, (x, w, h) => { const g = x.createLinearGradient(0, 0, w, h); g.addColorStop(0, '#6f8fae'); g.addColorStop(1, '#a9c1d8'); x.fillStyle = g; x.fillRect(0, 0, w, h);
      x.fillStyle = 'rgba(255,255,255,.18)'; x.fillRect(20, 20, 70, 160); x.fillStyle = '#e7e2d8'; x.fillRect(0, h - 46, w, 46); x.fillStyle = '#4b5563'; x.fillRect(0, 0, 8, h); x.fillRect(w / 2 - 4, 0, 8, h - 46); });
    t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(4, rows); return t; };
  for (let k = 0; k < 8; k++) { const g = new THREE.Group(); g.rotation.y = TH(k); lobby.add(g);
    const y0 = k === 0 ? FH : 0, hgt = TOWER - y0;
    mesh(new THREE.PlaneGeometry(SIDE + .5, hgt), M(0xffffff, { map: fac(hgt / FH), roughness: .25, metalness: .35 }), g, 0, y0 + hgt / 2, AP + .23); }
  for (let k = 0; k < 8; k++) { const [x, z] = PT(k * Math.PI / 4, RV + .12); mesh(new THREE.BoxGeometry(.45, TOWER + .4, .45), M(0xe7e2d8, { roughness: .7 }), lobby, x, (TOWER + .4) / 2, z).rotation.y = k * Math.PI / 4; }
  mesh(new THREE.CylinderGeometry(RV + .45, RV + .45, .6, 8), M(0xe7e2d8), lobby, 0, TOWER + .3, 0);
  const crown = mesh(new THREE.PlaneGeometry(4.6, 1.1), M(0xffffff, { map: canvasTex(512, 128, (x, w, h) => { x.fillStyle = '#111827'; x.fillRect(0, 0, w, h); x.fillStyle = '#fbbf24'; x.font = `900 78px ${FONT}`; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText('1% DREAMS', w / 2, h / 2 + 4); }), emissive: 0xffffff, emissiveIntensity: .5 }), ext, 0, TOWER - .8, AP + .26);
  // canopy + sign over the entrance
  mesh(RB(4.4, .16, 2.3, .05), M(0x1f2937, { metalness: .5, roughness: .35 }), ext, 0, 3.0, AP + 1.15);
  mesh(new THREE.BoxGeometry(3.6, .02, .1), Em(0xfff1c1, 1.2), ext, 0, 2.91, AP + 1.9);
  mesh(new THREE.BoxGeometry(SIDE + .5, .32, .14), M(0xe7e2d8), ext, 0, FH + .02, AP + .2);
  mesh(new THREE.PlaneGeometry(3.4, .62), M(0xffffff, { map: canvasTex(640, 116, (x, w, h) => { x.fillStyle = '#1c1917'; x.fillRect(0, 0, w, h); x.fillStyle = '#fbbf24'; x.font = `900 62px ${FONT}`; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText('꿈의 빌딩 · DREAMS', w / 2, h / 2 + 3); }), emissive: 0xffffff, emissiveIntensity: .35 }), ext, 0, 3.55, AP + .32);
  // storefront: fixed glass + two sliding panels
  const frameM = M(0x374151, { metalness: .6, roughness: .3 }), glassM = new THREE.MeshStandardMaterial({ color: 0xcfe8ff, transparent: true, opacity: .2, roughness: .05, metalness: .2, depthWrite: false, side: THREE.DoubleSide });
  const fw = SIDE / 2 - .82;
  for (const s of [-1, 1]) { mesh(new THREE.PlaneGeometry(fw, 2.6), glassM, ext, s * (.82 + fw / 2), 1.3, AP - .02); mesh(new THREE.BoxGeometry(.07, FH, .08), frameM, ext, s * .84, FH / 2, AP - .02); mesh(new THREE.BoxGeometry(.07, FH, .08), frameM, ext, s * (SIDE / 2 - .04), FH / 2, AP - .02); }
  mesh(new THREE.PlaneGeometry(SIDE - .1, FH - 2.65), glassM, ext, 0, 2.65 + (FH - 2.65) / 2, AP - .02);
  mesh(new THREE.BoxGeometry(SIDE, .1, .1), frameM, ext, 0, 2.65, AP - .02); mesh(new THREE.BoxGeometry(SIDE, .06, .1), frameM, ext, 0, .03, AP - .02);
  mesh(new THREE.BoxGeometry(.24, .07, .08), M(0x111111), ext, 0, 2.75, AP + .08); mesh(new THREE.SphereGeometry(.018, 8, 6), Em(0x22c55e, 2), ext, .08, 2.74, AP + .125);
  for (const s of [-1, 1]) { const p = new THREE.Group(); ext.add(p); p.position.set(s * .42, 0, AP + .03); slide.push({ p, s });
    mesh(new THREE.PlaneGeometry(.8, 2.56), glassM, p, 0, 1.3, 0); for (const y of [.06, 2.55]) mesh(new THREE.BoxGeometry(.84, .06, .05), frameM, p, 0, y, 0); for (const x of [-.41, .41]) mesh(new THREE.BoxGeometry(.04, 2.56, .05), frameM, p, x, 1.3, 0);
    mesh(new THREE.BoxGeometry(.6, .05, .006), M(0xdc2626), p, 0, 1.05, .01); }
  mesh(new THREE.PlaneGeometry(.9, .16), new THREE.MeshBasicMaterial({ transparent: true, map: canvasTex(256, 46, (x, w, h) => { x.fillStyle = 'rgba(255,255,255,.85)'; x.font = `800 26px ${FONT}`; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText('자동문 · AUTO DOOR', w / 2, h / 2); }) }), ext, 0, 2.4, AP + .09);
  const omat = mesh(new THREE.BoxGeometry(2.0, .02, 1.0), M(0x1f2937, { roughness: 1 }), ext, 0, .012, AP + .9);
}
let autoDoor = 0;
const setAuto = v => { autoDoor = v; slide.forEach(({ p, s }) => p.position.x = s * (.42 + v * .8)); };
// the chairman's car (forward = local +z; its right side, -x, faces the building when it pulls up)
const car = new THREE.Group(); ext.add(car); car.rotation.y = -Math.PI / 2; car.visible = false;
const CAR_V = AP + 6.9; let carX = 34, carWheels = [];
const carDoor = new THREE.Group();
{
  const paint = M(0x0b0b0e, { metalness: .65, roughness: .2 }), chrome = M(0xe5e7eb, { metalness: .95, roughness: .12 }), leather = M(0x7a4a2c, { roughness: .55, emissive: 0x3a2010, emissiveIntensity: .5 });
  const cg = new THREE.MeshStandardMaterial({ color: 0x1e293b, transparent: true, opacity: .32, roughness: .05, side: THREE.DoubleSide, depthWrite: false });
  mesh(RB(1.86, .58, 4.9, .16), paint, car, 0, .61, 0);
  mesh(RB(1.86, .2, 1.35, .08), paint, car, 0, .95, 1.75); mesh(RB(1.86, .2, 1.0, .08), paint, car, 0, .95, -1.95);
  mesh(RB(1.64, .07, 2.55, .03), paint, car, 0, 1.47, -.3);
  for (const s of [-1, 1]) { mesh(new THREE.BoxGeometry(.06, .62, .07), paint, car, s * .8, 1.17, .98).rotation.x = -.45; mesh(new THREE.BoxGeometry(.07, .6, .1), paint, car, s * .82, 1.18, -.15); mesh(new THREE.BoxGeometry(.06, .62, .07), paint, car, s * .8, 1.17, -1.55).rotation.x = .45;
    const fwn = mesh(new THREE.PlaneGeometry(.95, .5), cg, car, s * .83, 1.18, .42); fwn.rotation.y = Math.PI / 2;
    mesh(new THREE.BoxGeometry(.03, .03, 4.5), chrome, car, s * .94, .9, 0); }
  const rl = mesh(new THREE.PlaneGeometry(1.15, .5), cg, car, .83, 1.18, -.78); rl.rotation.y = Math.PI / 2;
  const ws = mesh(new THREE.PlaneGeometry(1.58, .72), cg, car, 0, 1.18, 1.1); ws.rotation.x = -.55;
  const rw = mesh(new THREE.PlaneGeometry(1.58, .66), cg, car, 0, 1.18, -1.72); rw.rotation.x = .55;
  // interior
  for (const s of [-1, 1]) { mesh(RB(.55, .5, .14, .05), leather, car, s * .42, .92, .22); mesh(RB(.52, .12, .5, .05), leather, car, s * .42, .63, .5); }
  mesh(RB(1.5, .14, .62, .05), leather, car, 0, .62, -.78); mesh(RB(1.5, .66, .15, .05), leather, car, 0, .98, -1.15);
  mesh(RB(1.7, .26, .42, .05), M(0x1c1917, { roughness: .5 }), car, 0, .86, 1.0); mesh(new THREE.BoxGeometry(1.5, .03, .05), M(0xa16207, { metalness: .6 }), car, 0, .93, .78);
  const sw = mesh(new THREE.TorusGeometry(.16, .022, 8, 24), M(0x111111), car, .42, 1.0, .72); sw.rotation.x = .5;
  // wheels, lights, grille, plate
  for (const s of [-1, 1]) for (const z of [1.55, -1.55]) { const w = new THREE.Group(); w.position.set(s * .86, .36, z); car.add(w); carWheels.push(w);
    mesh(new THREE.CylinderGeometry(.36, .36, .26, 22), M(0x111111, { roughness: .8 }), w).rotation.z = Math.PI / 2; mesh(new THREE.CylinderGeometry(.22, .22, .27, 12), chrome, w).rotation.z = Math.PI / 2; }
  for (const s of [-1, 1]) { mesh(RB(.42, .1, .05, .02), Em(0xffffff, 1.5), car, s * .6, .72, 2.45); mesh(RB(.42, .1, .05, .02), Em(0xdc2626, 1.2), car, s * .62, .78, -2.45); }
  mesh(RB(.75, .24, .05, .02), chrome, car, 0, .66, 2.46); mesh(new THREE.SphereGeometry(.04, 10, 8), chrome, car, 0, 1.08, 2.32);
  mesh(new THREE.PlaneGeometry(.52, .12), M(0xffffff, { map: canvasTex(208, 48, (x, w, h) => { x.fillStyle = '#fff'; x.fillRect(0, 0, w, h); x.strokeStyle = '#111'; x.lineWidth = 4; x.strokeRect(2, 2, w - 4, h - 4); x.fillStyle = '#111'; x.font = `900 30px ${FONT}`; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText('꿈 2027', w / 2, h / 2 + 2); }) }), car, 0, .45, 2.475);
  // rear right door (hinged at its front edge)
  carDoor.position.set(-.95, .6, -.2); car.add(carDoor);
  mesh(RB(.05, .58, 1.0, .02), paint, carDoor, 0, 0, -.5); mesh(new THREE.BoxGeometry(.02, .03, .2), chrome, carDoor, -.03, .12, -.25);
  const dw = mesh(new THREE.PlaneGeometry(1.0, .5), cg, carDoor, .1, .58, -.55); dw.rotation.y = Math.PI / 2;
  mesh(RB(.04, .5, .95, .02), leather, carDoor, .04, .02, -.5);
}
const driver = makeChar(DRIVER, '#111827'); car.add(driver.root); driver.root.scale.setScalar(.9); driver.x = .42; driver.z = .45; driver.y = .16; driver.state = 'sit'; driver.arms = 'drive'; driver.noLook = true; driver.yaw = driver.yawT = 0;
const aide = makeChar(AIDE, '#1e3a8a'); lobby.add(aide.root); aide.visible = true;


// cab interior: wood + brushed steel, a mirror, brass handrail, lit ceiling, marble floor, a button panel
const CABH = 2.62, IN = SR - .065;
const cabTex = canvasTex(256, 512, (x, w, h) => { const sy = h * (1 - 1.0 / CABH);
  for (let i = 0; i < w; i += 2) { const v = 196 + Math.random() * 30 | 0; x.fillStyle = `rgb(${v},${v + 3},${v + 8})`; x.fillRect(i, 0, 2, sy); }
  const g = x.createLinearGradient(0, sy, 0, h); g.addColorStop(0, '#7a4a25'); g.addColorStop(1, '#5c3519'); x.fillStyle = g; x.fillRect(0, sy, w, h - sy);
  for (let i = 0; i < 40; i++) { x.strokeStyle = `rgba(40,20,5,${.1 + Math.random() * .15})`; x.beginPath(); const yy = sy + Math.random() * (h - sy); x.moveTo(0, yy); x.bezierCurveTo(w * .3, yy + 6, w * .6, yy - 6, w, yy + 3); x.stroke(); }
  x.fillStyle = '#c9a227'; x.fillRect(0, sy - 4, w, 6); });
const cabMat = M(0xffffff, { map: cabTex, roughness: .45, metalness: .25 }), mirrorM = M(0xc9d3dc, { metalness: .35, roughness: .12, emissive: 0x8a96a3, emissiveIntensity: .35 }), brass = M(0xc9a227, { metalness: .9, roughness: .2 });
for (let k = 1; k < 8; k++) { const g = new THREE.Group(); g.rotation.y = TH(k); core.add(g);
  const p = mesh(new THREE.PlaneGeometry(SSIDE - .01, CABH), k === 4 ? mirrorM : cabMat, g, 0, CABH / 2, IN); p.rotation.y = Math.PI;
  if (k === 4) { mesh(new THREE.BoxGeometry(SSIDE - .2, .04, .02), brass, g, 0, 2.3, IN - .01); mesh(new THREE.BoxGeometry(SSIDE - .2, .04, .02), brass, g, 0, 1.05, IN - .01); }
  if (k >= 2 && k <= 6) { const r = mesh(new THREE.CylinderGeometry(.018, .018, SSIDE - .2, 10), brass, g, 0, .92, IN - .07); r.rotation.z = Math.PI / 2; for (const s of [-1, 1]) mesh(new THREE.CylinderGeometry(.01, .01, .07, 6), brass, g, s * (SSIDE / 2 - .18), .92, IN - .035).rotation.x = Math.PI / 2; } }
{ const rr0 = IN / Math.cos(Math.PI / 8);
  const ceil = canvasTex(256, 256, (x, w, h) => { x.fillStyle = '#f5efe2'; x.fillRect(0, 0, w, h); x.fillStyle = '#fffbe9'; for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) { x.fillRect(30 + i * 70, 30 + j * 70, 56, 56); } x.strokeStyle = '#c9a227'; x.lineWidth = 6; x.strokeRect(10, 10, w - 20, h - 20); });
  mesh(new THREE.CylinderGeometry(rr0, rr0, .03, 8), M(0xffffff, { map: ceil, emissive: 0xffffff, emissiveMap: ceil, emissiveIntensity: .75 }), core, 0, CABH, 0);
  const marble = canvasTex(256, 256, (x, w, h) => { for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) { x.fillStyle = (i + j) % 2 ? '#e7e5e4' : '#3f3f46'; x.fillRect(i * 64, j * 64, 64, 64); } x.strokeStyle = 'rgba(255,255,255,.25)'; for (let i = 0; i < 12; i++) { x.beginPath(); x.moveTo(Math.random() * w, 0); x.lineTo(Math.random() * w, h); x.stroke(); } });
  mesh(new THREE.CylinderGeometry(rr0, rr0, .045, 8), M(0xffffff, { map: marble, roughness: .2, metalness: .1 }), core, 0, .025, 0); }
const panTex = canvasTex(160, 380);
{ const g = new THREE.Group(); g.rotation.y = TH(1); core.add(g); mesh(RB(.24, .5, .02, .01), M(0x9ca3af, { metalness: .8, roughness: .25 }), g, -SSIDE / 2 + .2, 1.25, IN - .005);
  const p = mesh(new THREE.PlaneGeometry(.2, .475), M(0xffffff, { map: panTex, emissive: 0xffffff, emissiveMap: panTex, emissiveIntensity: .35, roughness: .3 }), g, -SSIDE / 2 + .2, 1.25, IN - .017); p.rotation.y = Math.PI; }
function drawCabPanel(cur, target) { const x = panTex.userData.ctx, w = 160, h = 380; x.fillStyle = '#b8bec7'; x.fillRect(0, 0, w, h); x.fillStyle = '#111'; x.fillRect(14, 12, w - 28, 44); x.fillStyle = '#fbbf24'; x.font = '900 30px ui-monospace,monospace'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(cur ? cur + 'F' : 'L', w / 2, 35);
  const labels = ['8', '7', '6', '5', '4', '3', '2', '1', 'L'], fl = [8, 7, 6, 5, 4, 3, 2, 1, 0];
  labels.forEach((l, i) => { const c = i % 2, r = (i / 2) | 0, X = 46 + c * 68, Y = 86 + r * 52; const lit = fl[i] === target; x.fillStyle = '#6b7280'; x.beginPath(); x.arc(X, Y, 21, 0, TAU); x.fill(); x.fillStyle = lit ? '#fbbf24' : '#e5e7eb'; x.beginPath(); x.arc(X, Y, 17, 0, TAU); x.fill(); x.strokeStyle = lit ? '#fde68a' : '#9ca3af'; x.lineWidth = 3; x.stroke(); x.fillStyle = '#111'; x.font = '800 18px ui-monospace,monospace'; x.fillText(l, X, Y + 1); });
  x.fillStyle = '#374151'; x.font = `700 13px ${FONT}`; x.fillText('정원 15인 · 1000kg', w / 2, h - 18); panTex.needsUpdate = true; }
drawCabPanel(0, -1);
/* ---------- elevator music: an original, easy-listening bossa (soft e-piano, walking bass, vibes, shaker) ---------- */
let mz = null, nbuf = null;
const MBPM = 112, MBEAT = 60 / MBPM, MBAR = MBEAT * 4, midiF = n => 440 * Math.pow(2, (n - 69) / 12);
const MCH = { F: [53, 57, 60, 64], Gm: [55, 58, 62, 65], C7: [52, 55, 58, 62], Am: [55, 60, 64, 67], D7: [54, 57, 60, 62], Bb: [53, 57, 58, 62] };
const MROOT = { F: 41, Gm: 43, C7: 36, Am: 45, D7: 38, Bb: 46 };
const MPROG = [['F'], ['Gm', 'C7'], ['Am', 'D7'], ['Gm', 'C7'], ['F'], ['Bb'], ['Gm', 'C7'], ['F']];
const MMEL = [[[0, 69, 1.5], [1.5, 72, .5], [2, 76, 1], [3, 74, 1]], [[0, 74, 1.5], [1.5, 70, .5], [2, 67, 1], [3, 69, 1]], [[0, 72, 1], [1, 76, 1], [2, 79, 1.5], [3.5, 78, .5]], [[0, 77, 1], [1, 74, 1], [2, 70, 1], [3, 67, 1]],
  [[0, 69, .5], [.5, 72, .5], [1, 77, 1.5], [2.5, 76, 1.5]], [[0, 74, 1], [1, 72, 1], [2, 70, 1], [3, 69, 1]], [[0, 67, 1.5], [1.5, 69, .5], [2, 72, 2]], [[0, 65, 3]]];
const menv = (g, t, a, peak, dec) => { g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(peak, t + a); g.gain.exponentialRampToValueAtTime(.0001, t + a + dec); };
function mEp(f, t, d, v) { const o = ac.createOscillator(), o2 = ac.createOscillator(), g = ac.createGain(), g2 = ac.createGain(); o.frequency.value = f; o2.frequency.value = f * 2; g2.gain.value = .22; o2.connect(g2).connect(g); o.connect(g); g.connect(mz.out); menv(g, t, .008, v, d + .6); o.start(t); o2.start(t); o.stop(t + d + .8); o2.stop(t + d + .8); }
function mBass(f, t, d) { const o = ac.createOscillator(), g = ac.createGain(), lp = ac.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 650; o.type = 'triangle'; o.frequency.value = f; o.connect(lp).connect(g).connect(mz.out); menv(g, t, .01, .16, d); o.start(t); o.stop(t + d + .1); }
function mVibe(f, t, d) { const o = ac.createOscillator(), g = ac.createGain(), tr = ac.createOscillator(), tg2 = ac.createGain(); o.frequency.value = f; tr.frequency.value = 5.5; tg2.gain.value = .02; tr.connect(tg2).connect(g.gain); o.connect(g).connect(mz.out); menv(g, t, .005, .075, d + 1.0); o.start(t); tr.start(t); o.stop(t + d + 1.2); tr.stop(t + d + 1.2); }
function mShake(t, v) { if (!nbuf) { nbuf = ac.createBuffer(1, ac.sampleRate * .1 | 0, ac.sampleRate); const d = nbuf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; }
  const s = ac.createBufferSource(); s.buffer = nbuf; const hp = ac.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = 6500; const g = ac.createGain(); s.connect(hp).connect(g).connect(mz.out); menv(g, t, .004, v, .05); s.start(t); s.stop(t + .09); }
function mBar(i, t) {
  const ch = MPROG[i];
  ch.forEach((c, j) => { const tb = t + j * (MBAR / ch.length);
    (ch.length === 1 ? [0, 1.5, 3] : [0, 1.5]).forEach(h => MCH[c].forEach(n => mEp(midiF(n), tb + h * MBEAT, MBEAT * 1.1, .04)));
    const r = MROOT[c]; mBass(midiF(r), tb, MBEAT * 1.3); mBass(midiF(r + 7), tb + 1.5 * MBEAT, MBEAT * .9); if (ch.length === 1) { mBass(midiF(r), tb + 2 * MBEAT, MBEAT * 1.3); mBass(midiF(r + 7), tb + 3.5 * MBEAT, MBEAT * .5); } });
  MMEL[i].forEach(([b, n, d]) => mVibe(midiF(n), t + b * MBEAT, d * MBEAT));
  for (let e = 0; e < 8; e++) mShake(t + e * MBEAT / 2, e % 2 ? .012 : .022);
}
function muzakTick() { if (!mz) return; const now = ac.currentTime; while (mz.t0 + mz.next * MBAR < now + .6) { mBar(mz.next % 8, mz.t0 + mz.next * MBAR); mz.next++; } }
function startMuzak() { if (!soundOn() || mz) return; try { ac = ac || new (window.AudioContext || window.webkitAudioContext)(); if (ac.state === 'suspended') ac.resume(); } catch (e) { return; }
  const out = ac.createGain(), t = ac.currentTime; out.gain.setValueAtTime(0, t); out.gain.linearRampToValueAtTime(.6, t + 1);
  const lp = ac.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 2400; const dl = ac.createDelay(); dl.delayTime.value = .27; const fb = ac.createGain(); fb.gain.value = .2;
  out.connect(lp); lp.connect(ac.destination); lp.connect(dl); dl.connect(fb); fb.connect(dl); dl.connect(ac.destination);
  mz = { out, t0: t + .08, next: mzBar, iv: setInterval(muzakTick, 150), nodes: [lp, dl, fb] }; mz.t0 -= mzBar * MBAR; muzakTick(); }
let mzBar = 0; // carry on where the tune stopped last ride
function stopMuzak() { if (!mz) return; const m = mz; mz = null; mzBar = m.next % 8; clearInterval(m.iv); const t = ac.currentTime; m.out.gain.cancelScheduledValues(t); m.out.gain.setValueAtTime(m.out.gain.value, t); m.out.gain.linearRampToValueAtTime(0, t + 1.1);
  setTimeout(() => { try { m.out.disconnect(); m.nodes.forEach(n => n.disconnect()); } catch (e) { } }, 1800); }
// engine hum for the car
let eng = null;
function engineOn() { if (!soundOn() || eng) return; try { ac = ac || new (window.AudioContext || window.webkitAudioContext)(); if (ac.state === 'suspended') ac.resume(); } catch (e) { return; }
  const o = ac.createOscillator(), o2 = ac.createOscillator(), lp = ac.createBiquadFilter(), g = ac.createGain(); o.type = 'sawtooth'; o.frequency.value = 48; o2.type = 'sine'; o2.frequency.value = 96; lp.type = 'lowpass'; lp.frequency.value = 220;
  o.connect(lp); o2.connect(lp); lp.connect(g).connect(ac.destination); g.gain.setValueAtTime(0, ac.currentTime); g.gain.linearRampToValueAtTime(.05, ac.currentTime + .8); o.start(); o2.start(); eng = { o, o2, g }; }
function engineOff() { if (!eng) return; const e = eng; eng = null; const t = ac.currentTime; e.g.gain.cancelScheduledValues(t); e.g.gain.setValueAtTime(e.g.gain.value, t); e.g.gain.linearRampToValueAtTime(0, t + 1.2); e.o.stop(t + 1.3); e.o2.stop(t + 1.3); }
const whoosh = () => { if (!soundOn() || !ac) return; mShakeLong(); };
function mShakeLong() { try { const len = ac.sampleRate * .5 | 0, b = ac.createBuffer(1, len, ac.sampleRate), d = b.getChannelData(0); for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len);
  const s = ac.createBufferSource(); s.buffer = b; const bp = ac.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = 900; const g = ac.createGain(); g.gain.value = .05; s.connect(bp).connect(g).connect(ac.destination); s.start(); } catch (e) { } }


[...workers, sec, aide].forEach((C, i) => { try { (DRESS[THEME[1]] || (() => { }))(C, i); } catch (e) { console.error(e); } });

/* ---------- board drawing ---------- */
const pending = new Set();
const PASTEL = ['#fff7c2', '#ffe1e1', '#dff3ff', '#e5ffd9', '#f3e5ff', '#ffe9cc'];
const fmtDS = d => { const [, m, dd] = d.split('-').map(Number); const w = new Date(d + 'T00:00:00').getDay(); return `${m}/${dd} (${DOW[w]})`; };
const curGoal = () => floor > 0 ? A.GOALS[floor - 1] : null;
const logsFor = (g, k) => A.logsOf(g.id).filter(l => !pending.has(l.id) && (k == null ? !(l.a && l.a.length) : (l.a || []).includes(k))).sort((a, b) => (a.d < b.d ? 1 : a.d > b.d ? -1 : (b.t || 0) - (a.t || 0)));
const noteText = (g, l) => l.note || A.summ(g, l) || '완료';
function drawScroll(x, X, Y, w, h, l, g, seed) {
  x.save(); x.translate(X + w / 2, Y + h / 2); x.rotate(((seed % 7) - 3) * .012); x.translate(-w / 2, -h / 2);
  x.fillStyle = 'rgba(0,0,0,.18)'; x.fillRect(4, 8, w, h - 8);
  x.fillStyle = PASTEL[seed % PASTEL.length]; x.fillRect(0, 6, w, h - 12);
  const rod = (y) => { x.fillStyle = '#8a5420'; rr(x, -6, y, w + 12, 13, 6); x.fill(); x.fillStyle = '#e0a95d'; x.fillRect(0, y + 3, w, 3); };
  rod(0); rod(h - 13);
  x.fillStyle = '#ef4444'; x.beginPath(); x.arc(w / 2, 6, 7, 0, TAU); x.fill();
  x.fillStyle = '#8a6a3c'; x.font = `800 20px ${FONT}`; x.textAlign = 'left'; x.textBaseline = 'top'; x.fillText(fmtDS(l.d), 12, 22);
  x.fillStyle = '#2b1d0c'; x.font = `600 21px ${FONT}`; wrap(x, noteText(g, l), w - 22, 4).forEach((s, i) => x.fillText(s, 12, 50 + i * 26));
  x.restore();
}
function drawBoard(k) {
  const B = boards[k], g = curGoal(); if (!g) return; const x = B.tex.userData.ctx;
  x.drawImage(cork, 0, 0); const L = logsFor(g, k), n = L.length;
  x.fillStyle = g.c; rr(x, 14, 12, BCW - 28, 76, 16); x.fill();
  x.fillStyle = 'rgba(255,255,255,.95)'; x.beginPath(); x.arc(58, 50, 26, 0, TAU); x.fill(); x.fillStyle = g.c; x.font = `900 28px ui-monospace,monospace`; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(k + 1, 58, 52);
  x.fillStyle = '#fff'; x.textAlign = 'left'; x.font = `850 33px ${FONT}`; x.fillText(wrap(x, g.acts[k] || '활동 ' + (k + 1), 690, 1)[0] || '', 98, 51);
  x.textAlign = 'right'; x.font = `800 27px ${FONT}`; const mk = A.today().slice(0, 7), mn = L.filter(l => l.d.startsWith(mk)).length; x.fillText(`📝 ${n}장${mn ? ' · 이번 달 ' + mn : ''}`, BCW - 34, 51);
  if (!n) { x.fillStyle = 'rgba(43,29,12,.55)'; x.textAlign = 'center'; x.font = `750 30px ${FONT}`; x.fillText('아직 붙은 두루마리가 없어요', BCW / 2, 270); x.font = `600 24px ${FONT}`; x.fillText('탭해서 이 활동의 첫 기록을 남겨 보세요 ✍️', BCW / 2, 314); }
  const cols = 5, cw = 178, ch = 186, gx = (BCW - 28 - cols * cw) / (cols - 1);
  const show = n > 10 ? 9 : n;
  for (let i = 0; i < show; i++) { const c = i % cols, r = (i / cols) | 0; drawScroll(x, 14 + c * (cw + gx), 104 + r * (ch + 10), cw, ch, L[i], g, hash(L[i].id)); }
  if (n > 10) { const X = 14 + 4 * (cw + gx), Y = 104 + ch + 10; x.fillStyle = 'rgba(43,29,12,.78)'; rr(x, X, Y + 6, cw, ch - 12, 16); x.fill(); x.fillStyle = '#fde68a'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.font = `900 40px ${FONT}`; x.fillText('+' + (n - 9), X + cw / 2, Y + ch / 2 - 12); x.font = `700 20px ${FONT}`; x.fillText('탭해서 모두 보기', X + cw / 2, Y + ch / 2 + 28); }
  B.tex.needsUpdate = true;
}
function drawInbox() {
  const g = curGoal(); if (!g) return; const x = inbTex.userData.ctx, w = 640, h = 480; x.fillStyle = '#f8fafc'; x.fillRect(0, 0, w, h); const L = logsFor(g, null);
  x.fillStyle = '#334155'; x.fillRect(0, 0, w, 74); x.fillStyle = '#fff'; x.font = `850 32px ${FONT}`; x.textAlign = 'left'; x.textBaseline = 'middle'; x.fillText(`📥 미분류 ${L.length}장`, 22, 38);
  x.font = `600 21px ${FONT}`; x.fillStyle = '#cbd5e1'; x.textAlign = 'right'; x.fillText('탭해서 활동 벽에 붙이기', w - 20, 40);
  if (!L.length) { x.fillStyle = '#64748b'; x.textAlign = 'center'; x.font = `700 26px ${FONT}`; x.fillText('모든 두루마리가 제자리에 있어요 ✨', w / 2, 270); }
  for (let i = 0; i < Math.min(6, L.length); i++) drawScroll(x, 16 + (i % 3) * 206, 92 + ((i / 3) | 0) * 190, 196, 178, L[i], g, hash(L[i].id));
  inbTex.needsUpdate = true;
}
function drawPlaque() {
  const x = plaqueC, w = 512, h = 320; x.fillStyle = '#1f2937'; x.fillRect(0, 0, w, h); x.strokeStyle = '#fbbf24'; x.lineWidth = 6; x.strokeRect(10, 10, w - 20, h - 20); x.textAlign = 'center'; x.textBaseline = 'middle';
  if (!floor) { x.fillStyle = '#fbbf24'; x.font = `900 58px ${FONT}`; x.fillText('꿈의 빌딩', w / 2, 120); x.fillStyle = '#e5e7eb'; x.font = `800 26px ${FONT}`; x.fillText('BUILDING OF DREAMS', w / 2, 180); x.font = `600 22px ${FONT}`; x.fillStyle = '#9ca3af'; x.fillText('8개 층 · 8개 목표 · 64개 활동', w / 2, 236); }
  else { const g = curGoal(); x.fillStyle = g.c; x.font = `900 44px ui-monospace,monospace`; x.fillText(floor + 'F', w / 2, 62); x.fillStyle = '#fff'; x.font = `900 46px ${FONT}`; x.fillText(`${g.e} ${g.n}`, w / 2, 126);
    x.fillStyle = '#d1d5db'; x.font = `600 23px ${FONT}`; wrap(x, g.t || '', w - 60, 2).forEach((s, i) => x.fillText(s, w / 2, 184 + i * 32)); x.fillStyle = '#fbbf24'; x.font = `800 22px ${FONT}`; x.fillText(`📝 ${A.logsOf(g.id).length}장 · 담당 ${CHARS[floor - 1].name}`, w / 2, 270); }
  plaqueTex.needsUpdate = true;
}

/* ---------- floors ---------- */
let floor = 0;
const flLabel = f => f ? f + 'F' : 'L';
function setFloor(f) {
  floor = f; lobby.visible = f === 0; office.visible = f > 0;
  workers.forEach((C, i) => C.root.visible = i === f - 1);
  walls[0].w.visible = walls[0].win.visible = wallDeco[0].visible = f > 0;
  const g = curGoal();
  if (g) { const c = new THREE.Color(g.c); carpetMat.color.copy(c).lerp(new THREE.Color(0x9aa8bd), .55); trimMat.color.set(0x8b6a43); boards.forEach(B => drawBoard(B.k)); drawInbox(); }
  else { carpetMat.color.set(0xb7a48a); drawDirectory(); }
  drawPlaque(); drawDisp(flLabel(f));
  $('#bFlN').textContent = flLabel(f); $('#bFlT').textContent = g ? `${g.e} ${g.n}` : '로비 · 안내 데스크';
  $('#bFloor').setAttribute('aria-label', `지금 ${f ? f + '층 ' + g.n : '로비'}. 엘리베이터 층 선택`);
}
function redrawAll() { if (floor) { boards.forEach(B => drawBoard(B.k)); drawInbox(); } else drawDirectory(); drawPlaque(); if (!$('#bPick').hidden) openPicker(true); }

/* ---------- player ---------- */
const P = { x: 0, z: 0, yaw: 0, pitch: -.05, bob: 0, lock: false };
const spawn = () => { const [x, z] = PT(ELA, AP - 1.2), [rx, rz] = PT(REC_A, REC_R); P.x = x; P.z = z; P.yaw = Math.atan2(-(rx * .55 - x), -(rz * .55 - z)); P.pitch = -.06; };
const keys = new Set(); const joy = { id: null, ox: 0, oy: 0, x: 0, y: 0 }; const look = { id: null, lx: 0, ly: 0, moved: 0, t0: 0, sx: 0, sy: 0 };
function collide() {
  if (floor === 0) { // the lobby opens onto the street through the automatic door
    let [u, v] = W2L(P.x, P.z);
    if (v > AP - .35) {
      if (v < AP + .45 && (Math.abs(u) > .5 || autoDoor < .7)) v = v < AP + .05 ? AP - .35 : AP + .45;
      if (v > AP + .05) { v = Math.min(v, AP + 4.7); u = clamp(u, -11, 11);
        for (const pu of [-2.3, 2.3]) { const du = u - pu, dv = v - (AP + 1.1); if (Math.abs(du) < .9 && Math.abs(dv) < .7) { if (.9 - Math.abs(du) < .7 - Math.abs(dv)) u = pu + Math.sign(du || 1) * .9; else v = AP + 1.1 + Math.sign(dv || 1) * .7; } }
        [P.x, P.z] = L2W(u, v); return; }
      [P.x, P.z] = L2W(u, v);
      if (Math.abs(u) <= .5 && autoDoor >= .7) { // in the doorway: only the side walls matter
        for (const [ox, oz, r] of OBST_LOBBY) { const dx = P.x - ox, dz = P.z - oz, d = Math.hypot(dx, dz), m = r + .3; if (d < m && d > 1e-4) { P.x = ox + dx / d * m; P.z = oz + dz / d * m; } } return; }
    }
  }
  for (let k = 0; k < 8; k++) { const d = [Math.sin(TH(k)), Math.cos(TH(k))], p = P.x * d[0] + P.z * d[1], lim = AP - .35; if (p > lim) { P.x -= d[0] * (p - lim); P.z -= d[1] * (p - lim); } }
  let best = -1e9, bk = 0; for (let k = 0; k < 8; k++) { const p = P.x * Math.sin(TH(k)) + P.z * Math.cos(TH(k)); if (p > best) { best = p; bk = k; } }
  const lim = SR + .32; if (best < lim) { P.x += Math.sin(TH(bk)) * (lim - best); P.z += Math.cos(TH(bk)) * (lim - best); }
  for (const [ox, oz, r] of floor ? OBST_OFFICE : OBST_LOBBY) { const dx = P.x - ox, dz = P.z - oz, d = Math.hypot(dx, dz), m = r + .3; if (d < m && d > 1e-4) { P.x = ox + dx / d * m; P.z = oz + dz / d * m; } }
}
function movePlayer(dt) {
  if (P.lock) return;
  let f = 0, s = 0, turn = 0;
  if (keys.has('KeyW') || keys.has('ArrowUp')) f += 1; if (keys.has('KeyS') || keys.has('ArrowDown')) f -= 1;
  if (keys.has('KeyD')) s += 1; if (keys.has('KeyA')) s -= 1;
  if (keys.has('ArrowLeft') || keys.has('KeyQ')) turn += 1; if (keys.has('ArrowRight') || keys.has('KeyE')) turn -= 1;
  if (joy.id != null) { f += -joy.y; s += joy.x; }
  P.yaw += turn * dt * 2.1;
  const len = Math.hypot(f, s); if (len > 1) { f /= len; s /= len; }
  const sp = (keys.has('ShiftLeft') || keys.has('ShiftRight') ? 4 : 2.4) * dt;
  const fx = -Math.sin(P.yaw), fz = -Math.cos(P.yaw), rx = Math.cos(P.yaw), rz = -Math.sin(P.yaw);
  P.x += (fx * f + rx * s) * sp; P.z += (fz * f + rz * s) * sp;
  const mv = Math.hypot(f, s); P.bob += mv * dt * 9; collide();
  if (mv > .05) hintSeen();
  // walking up to the elevator doors calls it
  const [dx, dz] = PT(ELA, SR + .75), dd = Math.hypot(P.x - dx, P.z - dz);
  if (dd < .75 && !nearDoor && !riding) { nearDoor = true; openPicker(); }
  if (dd > 1.5) nearDoor = false;
}
let nearDoor = false;
function placeCam(t) { camera.position.set(P.x, (P.eye ?? EYE) + (P.lock && !P.eye ? 0 : Math.sin(P.bob) * .03), P.z); camera.rotation.set(P.pitch, P.yaw, 0); }

/* ---------- input ---------- */
const joyEl = $('#bJoy');
const isUI = e => e.target !== canvas;
canvas.addEventListener('pointerdown', e => {
  if (P.lock && !riding) return; canvas.setPointerCapture(e.pointerId);
  const touch = e.pointerType !== 'mouse';
  if (touch && joy.id == null && e.clientX < innerWidth * .45 && e.clientY > innerHeight * .4 && !riding) { joy.id = e.pointerId; joy.ox = e.clientX; joy.oy = e.clientY; joy.x = joy.y = 0; joyEl.style.transform = `translate(${e.clientX}px,${e.clientY}px)`; joyEl.classList.add('on'); joyEl.firstChild.style.transform = ''; return; }
  if (look.id == null) { look.id = e.pointerId; look.lx = look.sx = e.clientX; look.ly = look.sy = e.clientY; look.moved = 0; look.t0 = performance.now(); }
});
canvas.addEventListener('pointermove', e => {
  if (e.pointerId === joy.id) { let dx = e.clientX - joy.ox, dy = e.clientY - joy.oy; const d = Math.hypot(dx, dy), m = 46; if (d > m) { dx *= m / d; dy *= m / d; } joy.x = dx / m; joy.y = dy / m; joyEl.firstChild.style.transform = `translate(${dx}px,${dy}px)`; return; }
  if (e.pointerId === look.id) { const dx = e.clientX - look.lx, dy = e.clientY - look.ly; look.lx = e.clientX; look.ly = e.clientY; look.moved += Math.abs(dx) + Math.abs(dy);
    if (!P.lock) { const k = e.pointerType === 'mouse' ? .0045 : .0062; P.yaw += dx * k; P.pitch = clamp(P.pitch + dy * k * .85, -1.2, 1.1); if (look.moved > 8) hintSeen(); } }
});
const endPtr = e => {
  if (e.pointerId === joy.id) { joy.id = null; joy.x = joy.y = 0; joyEl.classList.remove('on'); }
  if (e.pointerId === look.id) { look.id = null; if (look.moved < 10 && performance.now() - look.t0 < 450 && e.type === 'pointerup') tap(e.clientX, e.clientY); }
};
canvas.addEventListener('pointerup', endPtr); canvas.addEventListener('pointercancel', endPtr);
addEventListener('keydown', e => { if (/INPUT|TEXTAREA|SELECT/.test(e.target.tagName) || document.body.classList.contains('holo')) return; if (/^(Key[WASDQE]|Arrow|Shift)/.test(e.code)) { keys.add(e.code); if (e.code.startsWith('Arrow')) e.preventDefault(); }
  if (e.code === 'Enter' && $('#bPick').hidden && $('#bSheet').hidden) openWriter(); if (e.code === 'Escape') { closePicker(); closeSheet(); } });
addEventListener('keyup', e => keys.delete(e.code)); addEventListener('blur', () => keys.clear());
const ray = new THREE.Raycaster(), ndc = new THREE.Vector2();
function tap(cx, cy) {
  const r = canvas.getBoundingClientRect(); ndc.set((cx - r.left) / r.width * 2 - 1, -(cy - r.top) / r.height * 2 + 1); ray.setFromCamera(ndc, camera);
  const hits = ray.intersectObjects(scene.children, true); const h = hits.find(h => h.object.userData.pick && visibleUp(h.object)); if (!h) return;
  const pk = h.object.userData.pick;
  if (pk.kind === 'board') openBoard(pk.k);
  else if (pk.kind === 'inbox') openInbox();
  else if (pk.kind === 'elev' || pk.kind === 'dir') openPicker();
  else if (pk.kind === 'npc') talk(pk.C);
}
const visibleUp = o => { for (let p = o; p; p = p.parent) if (!p.visible) return false; return true; };

/* ---------- talking ---------- */
function talk(C) {
  if (C === sec) { if (!secBusy) { say(sec, ['어느 층으로 모실까요? 😊', '엘리베이터는 바로 가운데예요!', '오늘도 1% 성장하러 오셨군요 ✨'][(talkN++) % 3]); setTimeout(() => openPicker(), 900); } return; }
  const k = workers.indexOf(C), g = A.GOALS[k]; if (C.busy) return;
  const n = A.logsOf(g.id).filter(l => l.d.startsWith(A.today().slice(0, 7))).length;
  const lines = [C.o.hi(g), ...C.o.more, n ? `이번 달 ${g.n} 기록이 ${n}장이에요. 잘하고 계세요! 👍` : `이번 달 ${g.n} 첫 기록, 기다리고 있어요 ✍️`];
  say(C, lines[(talkN++) % lines.length], 3);
  greetPose(C);
}
let talkN = 0;
async function greetPose(C) { if (C.busy || C.posing) return; C.posing = true; C.arms = C.o.type === 'cat' ? 'paw' : 'wave'; await wait(1.6); C.arms = C.state === 'sit' ? 'type' : null; C.posing = false; }

/* ---------- elevator ---------- */
let riding = false;
function openPicker(refresh) {
  if (riding) return; const el = $('#bPick');
  const rows = [];
  for (let f = FLOORS - 1; f >= 0; f--) { const g = f ? A.GOALS[f - 1] : null;
    rows.push(`<button class="fl${f === floor ? ' cur' : ''}" data-fl="${f}"><b>${flLabel(f)}</b><span>${g ? `${g.e} ${A.esc(g.n)}` : '🛎️ 로비'}<small>${g ? `${A.esc(CHARS[f - 1].name)} · 활동 8개` : '안내 데스크 · 비서 하나'}</small></span>${g ? `<i>📝 ${A.logsOf(g.id).length}</i>` : ''}</button>`); }
  el.innerHTML = `<div class="pan" role="dialog" aria-modal="true" aria-label="엘리베이터 층 선택"><h3>🛗 엘리베이터</h3><p>어느 층으로 갈까요?</p>${rows.join('')}<button class="cl" data-fl="x">닫기</button></div>`;
  el.hidden = false; if (!refresh) pop(); callLed.material.emissiveIntensity = 2;
}
function closePicker() { $('#bPick').hidden = true; callLed.material.emissiveIntensity = .4; }
$('#bPick').addEventListener('click', e => { const b = e.target.closest('[data-fl]'); if (!b) { if (e.target.id === 'bPick') closePicker(); return; } if (b.dataset.fl === 'x') { closePicker(); return; } ride(+b.dataset.fl); });
async function glide(pts, yawEnd, spd = 2.6) {
  for (const [x, z] of pts) { const x0 = P.x, z0 = P.z, d = Math.hypot(x - x0, z - z0); if (d < .02) continue; const y0 = P.yaw, yT = Math.atan2(-(x - x0), -(z - z0)), dy = angWrap(yT - y0), p0 = P.pitch;
    await step(d / spd, k => { P.x = lerp(x0, x, k); P.z = lerp(z0, z, k); const e = Math.min(1, k * 3); P.yaw = y0 + dy * ease(e); P.pitch = lerp(p0, -.04, e); }); }
  if (yawEnd != null) { const y0 = P.yaw, dy = angWrap(yawEnd - y0); await step(.45, k => { P.yaw = y0 + dy * ease(k); }); }
}
async function ride(f) {
  closePicker(); closeSheet(); if (riding) return;
  if (f === floor) { say(floor ? workers[floor - 1] : sec, floor ? '여기가 바로 그 층이에요! 😄' : '여기는 로비예요 😊', 2); return; }
  riding = true; P.lock = true; joy.id = null; joyEl.classList.remove('on'); keys.clear();
  if (floor === 0 && follow) { aide.walking = false; aide.yawT = Math.atan2(P.x - aide.x, P.z - aide.z); say(aide, ['다녀오십시오, 회장님! 🙇', '로비에서 기다리고 있겠습니다.', '좋은 성과 있으시길 바랍니다! 💼'][(talkN++) % 3], 2.6); aide.arms = 'bow'; setTimeout(() => aide.arms = null, 1300); }
  try {
    const front = PT(ELA, SR + .85), r = Math.hypot(P.x, P.z), a = Math.atan2(P.x, P.z);
    const path = []; if (Math.abs(angWrap(a - ELA)) > .5) { const rr2 = Math.max(2.3, Math.min(r, 3.0)); path.push(PT(a, rr2)); path.push(...arc(PT(a, rr2), PT(ELA, rr2), rr2)); }
    path.push(front);
    await glide(path, ELA);
    ding(); callLed.material.emissiveIntensity = 2; await step(.7, k => setDoor(ease(k))); cabLight.intensity = 3;
    drawCabPanel(floor, f); await glide([[0, 0]], null, 2); const yy0 = P.yaw; await step(.8, k => { P.yaw = yy0 + angWrap(ELA + Math.PI - yy0) * ease(k); });
    P.yaw = ELA + Math.PI; await step(.65, k => setDoor(1 - ease(k))); callLed.material.emissiveIntensity = .4; startMuzak();
    const from = floor, n = Math.abs(f - from), up = f > from, T = 2.2 + n * .7; let lastCur = from;
    await step(T, k => { const cur = Math.round(lerp(from, f, ease(k))); if (cur !== lastCur) { lastCur = cur; drawCabPanel(cur, f); } drawDisp(flLabel(cur), up ? '▲' : '▼'); P.bob = 0; camera.position.y = EYE + Math.sin(k * 60) * .004 + Math.sin(Math.PI * k) * (up ? -.012 : .012); });
    setFloor(f); drawDisp(flLabel(f)); drawCabPanel(f, -1); ding(); stopMuzak();
    await step(.7, k => setDoor(ease(k)));
    await glide([PT(ELA, SR + 1.15)], null, 1.8); cabLight.intensity = 0;
    step(.6, k => setDoor(1 - ease(k)));
    arrive();
  } catch (err) { console.error(err); }
  stopMuzak(); P.lock = false; riding = false; nearDoor = true;
}
function arrive() {
  if (floor) { const C = workers[floor - 1], g = A.GOALS[floor - 1]; setTimeout(() => { say(C, C.o.hi(g), 3.2); greetPose(C); }, 300);
    if (!A.S.set.bdTip) { setTimeout(() => { say(C, '벽마다 만다라트 활동이 하나씩! 벽을 누르면 기록이 보여요 👀', 3.6); A.S.set.bdTip = 1; A.save(); }, 3700); } }
  else { say(sec, '다녀오셨어요, 회장님? 😊', 2); if (follow) setTimeout(() => { say(aide, '회장님, 수고 많으셨습니다. 📋', 2.4); }, 2200); }
}

/* ---------- writing a scroll (from the building) ---------- */
const sheet = $('#bSheet');
let W = null, sheetMode = null; // writer state { k (goal index), acts:Set } · open wall list
function closeSheet() { sheet.hidden = true; W = null; sheetMode = null; }
function openWriter(gk, act) {
  sheetMode = null; const k = gk != null ? gk : floor ? floor - 1 : (W && W.k) ?? 0;
  W = { k, acts: new Set(act != null ? [act] : []), text: W && W.k === k ? W.text : '' };
  drawWriter(true);
}
function drawWriter(focus) {
  const g = A.GOALS[W.k];
  sheet.style.setProperty('--gc', g.c);
  sheet.innerHTML = `<div class="wh"><div class="t"><span class="e">📜</span><div><b>오늘의 두루마리</b><span>${A.fmtD(A.today())} · ${floor ? `${floor}F 담당 ${A.esc(CHARS[floor - 1].name)}에게 전달` : '해당 층으로 배달돼요'}</span></div><button class="x" data-x aria-label="닫기">✕</button></div></div>
  <div class="lst"><div class="gp">${A.GOALS.map((gg, i) => `<button data-wg="${i}" class="${i === W.k ? 'on' : ''}" style="--gc:${gg.c}" aria-pressed="${i === W.k}"><span>${gg.e}</span>${A.esc(gg.n)}</button>`).join('')}</div>
  <p class="fl2">만다라트 활동 (벽) · 여러 개 가능</p><div class="ac">${g.acts.map((a, i) => `<button data-wa="${i}" class="${W.acts.has(i) ? 'on' : ''}" aria-pressed="${W.acts.has(i)}">${i + 1}. ${A.esc(g.sa[i] || a)}</button>`).join('')}</div>
  <textarea id="bText" maxlength="500" placeholder="무엇을 했나요? 목표에 한 걸음 다가간 일을 적어요">${A.esc(W.text || '')}</textarea>
  <div class="sa"><button data-x>나중에</button><button class="send" id="bSend" ${(W.text || '').trim() ? '' : 'disabled'}>📨 보내기</button></div></div>`;
  sheet.hidden = false; if (focus) setTimeout(() => { const t = $('#bText'); t && t.focus({ preventScroll: true }); }, 350);
}
sheet.addEventListener('input', e => { if (e.target.id === 'bText' && W) { W.text = e.target.value; const s = $('#bSend'); if (s) s.disabled = !W.text.trim(); } });
sheet.addEventListener('change', e => { const s = e.target.closest('[data-assign]'); if (!s) return; const l = A.S.logs.find(x => x.id === s.dataset.assign); if (!l || s.value === '') return;
  l.a = [+s.value]; A.save(); A.toast(`📌 ${A.GOALS[floor - 1].sa[+s.value]} 벽에 붙였어요`); const C = workers[floor - 1]; pinRun(C, [+s.value], l.id); openInbox(); });
sheet.addEventListener('click', e => {
  const b = e.target.closest('button'); if (!b) return;
  if (b.dataset.x != null) { closeSheet(); return; }
  if (b.dataset.wg != null) { W.k = +b.dataset.wg; W.acts.clear(); drawWriter(); return; }
  if (b.dataset.wa != null) { const i = +b.dataset.wa; W.acts.has(i) ? W.acts.delete(i) : W.acts.add(i); drawWriter(); return; }
  if (b.id === 'bSend') { send(); return; }
  if (b.dataset.bw != null) { openWriter(floor - 1, b.dataset.bw === 'i' ? null : +b.dataset.bw); return; }
  if (b.dataset.dl) { A.delLog(b.dataset.dl); return; }
});
function send() {
  const gk = W.k, g = A.GOALS[gk], text = (W.text || '').trim(); if (!text) return; const acts = [...W.acts];
  const e = A.addNote(g.id, text, acts); closeSheet(); if (!e) return; A.haptic && A.haptic(15);
  if (floor === gk + 1) { pinRun(workers[gk], acts, e.id); }
  else { A.toast(`📨 ${gk + 1}F ${g.e} ${g.n} 층으로 배달했어요`); if (!floor) say(sec, `${gk + 1}층 ${CHARS[gk].name}에게 전달해 둘게요! 📨`, 2.6); }
}
// the floor worker carries a fresh scroll to its action wall(s)
async function pinRun(C, acts, id) {
  const k = workers.indexOf(C); if (floor !== k + 1) return;
  const targets = acts.length ? acts : [null]; pending.add(id); redrawAll();
  while (C.busy) await wait(.3);
  C.busy = true; C.arms = null; say(C, acts.length ? '오! 새 두루마리네요. 바로 붙일게요 📜' : '미분류 보드에 붙여 둘게요 📥', 2.2);
  try {
    C.state = 'stand'; await wait(.4); C.arms = 'carry';
    let from = null; const SIDEP = PT(DESK_A + .45, DESK_R + .2), OUT = PT(DESK_A + .45, 3.0);
    for (const a of targets) {
      const T = a == null ? PT(INB_A, INB_R - .75) : PT(TH(a), AP - .8);
      if (a == null) await walkC(C, from ? [PT(Math.atan2(from[0], from[1]), 3.0), ...arc(PT(Math.atan2(from[0], from[1]), 3.0), OUT, 3.0), SIDEP, T] : [SIDEP, T]);
      else if (!from) await walkC(C, [SIDEP, OUT, ...arc(OUT, T, 3.0)]);
      else await walkC(C, [PT(Math.atan2(from[0], from[1]), 3.0), ...arc(PT(Math.atan2(from[0], from[1]), 3.0), T, 3.0)]);
      C.yawT = a == null ? INB_A : TH(a); await wait(.3); C.arms = 'plaster'; await wait(.4); C.arms = 'slap'; slapS(); A.haptic && A.haptic(12);
      pending.delete(id); if (a == null) drawInbox(); else { drawBoard(a); boards[a].flash = 1; }
      say(C, '📌 붙였어요!', 1.2); await wait(.6); C.arms = 'carry'; from = T;
    }
    C.arms = null; const fa = Math.atan2(from[0], from[1]); await walkC(C, Math.hypot(from[0], from[1]) > 3.5 && Math.abs(angWrap(fa - DESK_A)) < .9 ? [SIDEP, SEAT] : [PT(fa, 3.0), ...arc(PT(fa, 3.0), OUT, 3.0), SIDEP, SEAT]);
    C.yawT = DESK_A + Math.PI; await wait(.3); C.state = 'sit'; C.arms = 'type';
  } catch (err) { console.error(err); }
  pending.delete(id); C.busy = false; redrawAll();
}

/* ---------- reading a wall ---------- */
function listHTML(g, L, assign) {
  if (!L.length) return `<div class="none">${assign ? '미분류 두루마리가 없어요 ✨' : '아직 붙은 두루마리가 없어요.<br>위 버튼으로 첫 기록을 남겨 보세요.'}</div>`;
  return L.map(l => { const dt = new Date(l.t || Date.parse(l.d)); const tt = `${fmtDS(l.d)}${l.t ? ' ' + String(dt.getHours()).padStart(2, '0') + ':' + String(dt.getMinutes()).padStart(2, '0') : ''}`;
    return `<div class="row"><div class="it"><time>${tt}</time><p>${A.esc(noteText(g, l))}</p>${assign ? `<select data-assign="${l.id}" aria-label="이 두루마리를 붙일 활동"><option value="">📌 어느 활동 벽에 붙일까요?</option>${g.acts.map((a, i) => `<option value="${i}">${i + 1}. ${A.esc(a)}</option>`).join('')}</select>` : ''}</div><button class="del" data-dl="${l.id}" aria-label="이 기록 삭제">🗑</button></div>`; }).join('');
}
function openBoard(k) {
  const g = curGoal(); if (!g) return; const L = logsFor(g, k); sheetMode = { k };
  sheet.style.setProperty('--gc', g.c);
  sheet.innerHTML = `<div class="wh"><div class="t"><span class="e">${g.e}</span><div><b>${k + 1}. ${A.esc(g.acts[k])}</b><span>${floor}F ${A.esc(g.n)} · 📝 ${L.length}장</span></div><button class="x" data-x aria-label="닫기">✕</button></div><button class="go" data-bw="${k}">📜 이 활동에 두루마리 쓰기</button></div><div class="lst">${listHTML(g, L)}</div>`;
  sheet.hidden = false;
}
function openInbox() {
  const g = curGoal(); if (!g) return; const L = logsFor(g, null); sheetMode = { k: 'i' };
  sheet.style.setProperty('--gc', '#475569');
  sheet.innerHTML = `<div class="wh"><div class="t"><span class="e">📥</span><div><b>미분류 두루마리</b><span>${floor}F ${A.esc(g.n)} · 활동을 고르면 ${A.esc(CHARS[floor - 1].name)}가 그 벽에 붙여요</span></div><button class="x" data-x aria-label="닫기">✕</button></div></div><div class="lst">${listHTML(g, L, true)}</div>`;
  sheet.hidden = false;
}

/* ---------- HUD, menu ---------- */
function hud() { const t = A.today(), pre = t < A.Y0; $('#hDate').textContent = A.fmtD(t); const ser = A.series(), v = ser[ser.length - 1].v;
  $('#hDay').textContent = (pre ? '2027까지 D-' + A.diffD(t, A.Y0) : 'Day ' + (A.dayIdx(t) + 1)) + ` · 성장 ${v.toFixed(2)}×`; }
const hintEl = $('#bHint'); let hintDone = false;
hintEl.textContent = matchMedia('(pointer:coarse)').matches ? '👈 왼쪽 아래를 끌어 걷고, 오른쪽을 끌어 둘러봐요 · 탭하면 상호작용' : 'WASD·방향키로 걷기 · 드래그로 둘러보기 · 클릭으로 상호작용';
function hintSeen() { if (hintDone) return; hintDone = true; setTimeout(() => hintEl.style.opacity = 0, 2500); }
$('#bMenu').onclick = () => { $('#bMenuP').hidden = !$('#bMenuP').hidden; };
$('#bMenuP').addEventListener('click', e => { const b = e.target.closest('[data-m]'); if (!b) return; const m = b.dataset.m; $('#bMenuP').hidden = true;
  if (m === 'paper') { secIntro(true); }
  else if (m === 'notes') A.exportNotes();
  else if (m === '2d') A.set2D();
  else if (m === 'snd') { A.S.set.alarm = soundOn() ? 0 : 1; A.save(); sndLbl(); if (!soundOn()) { stopMuzak(); engineOff(); } A.toast(soundOn() ? '🔊 소리 켬' : '🔇 소리 끔'); }
  else if (m === 'arrive') { if (!riding) arrival(); }
  else if (m === 'office') { A.S.set.view = 'office'; A.save(); location.reload(); }
  else A.openHolo(m); });
const sndLbl = () => $('#bSnd').textContent = soundOn() ? '🔊 소리 켜짐 · 엘리베이터 음악' : '🔇 소리 꺼짐 (켜려면 누르기)'; sndLbl();
$('#hTheme').textContent = THEME[0];
$('#bWrite').onclick = () => openWriter();
$('#bElev').onclick = () => openPicker();
$('#bFloor').onclick = () => openPicker();
addEventListener('onepct:data', () => { hud(); clearTimeout(redrawT); redrawT = setTimeout(() => { redrawAll(); if (!sheet.hidden && !W && sheetMode && floor) sheetMode.k === 'i' ? openInbox() : openBoard(sheetMode.k); }, 80); });
let redrawT = 0;
addEventListener('onepct:shop', e => { const it = (A.SHOP || []).find(s => s.id === (e.detail && e.detail.id)); say(floor ? workers[floor - 1] : sec, it ? `${it.e} ${it.n} 구매 완료! 옛 사무실 보기에 놓였어요 🎁` : '구매 완료! 🎁', 3); });

/* ---------- receptionist: welcome + onboarding ---------- */
let secBusy = false;
async function secWelcome() {
  if (secBusy) return; secBusy = true;
  try {
    await wait(.8); sec.yawT = Math.atan2(P.x - sec.x, P.z - sec.z);
    say(sec, '회장님, 어서 오십시오! 꿈의 빌딩에 오신 걸 환영합니다 😊', 3); sec.arms = 'bow'; await wait(1.4); sec.arms = 'wave'; await wait(1.6); sec.arms = null;
    if (pendingIntro != null) { const ag = pendingIntro; pendingIntro = null; secBusy = false; secIntro(ag); return; }
    say(sec, '엘리베이터로 모시겠습니다. 이쪽입니다! 👉', 3);
    const door = PT(ELA + .5, SR + .9);
    await walkC(sec, [PT(REC_A + .45, REC_R + .75), PT(REC_A + .45, REC_R - .9), door]); sec.yawT = Math.atan2(P.x - sec.x, P.z - sec.z);
    sec.arms = 'point'; sec.yawT = ELA - .9; callLed.material.emissiveIntensity = 2; await step(.7, k => setDoor(ease(k))); ding();
    say(sec, '가고 싶은 목표 층을 골라 타시면 돼요 🛗', 3.5);
    let n = 0; while (!riding && n++ < 60) await wait(.25);
    sec.arms = null; if (!riding) step(.6, k => setDoor(1 - ease(k)));
    await walkC(sec, [PT(REC_A + .45, REC_R - .9), PT(REC_A + .45, REC_R + .75), SEC_HOME]); sec.yawT = REC_A + Math.PI;
  } catch (err) { console.error(err); }
  secBusy = false;
}
async function secIntro(again) {
  closeSheet(); closePicker();
  if (floor === 0 && !riding) { sec.yawT = Math.atan2(P.x - sec.x, P.z - sec.z); say(sec, again ? '목표를 더 넣으시게요? 여기 작성지요! 📋' : '처음 오셨군요! 일을 시작하려면 이 목표 리스트부터 채워 주세요 📋', 3.2); sec.arms = 'point'; await wait(1.6); sec.arms = null; }
  const res = await new Promise(r => A.openPaper(r));
  redrawAll(); setFloor(floor);
  const C = floor ? workers[floor - 1] : sec;
  if (res && res.complete) say(C, '완벽해요! 층마다 바로 전달할게요 👍', 3);
  else if (res) say(C, '조금 비어 있네요… 나중에 꼭 채워 주실 거죠? 🤔', 3.4);
  setTimeout(() => say(C, '목표를 더 넣을 준비가 되면 언제든 말씀해 주세요 😊', 3.2), 3600);
}
addEventListener('onepct:intro', e => { const ag = !!(e.detail && e.detail.again); if (arr.on || secBusy || (floor === 0 && !arr.greeted)) pendingIntro = ag; else secIntro(ag); });

/* ---------- arrival: the chairman's car pulls up, the aide opens the door, walk in ---------- */
const arr = { on: false, skip: false, inCar: false, seat: 0, look: 0, lookY: 0, greeted: false };
let follow = false, pendingIntro = null, carMode = '', carV = 0;
const arrEl = $('#bArr');
const SKIP = 'skip'; const chk = () => { if (arr.skip) throw SKIP; };
const seatW = new THREE.Vector3(), tmpA = new THREE.Vector3(), tmpB = new THREE.Vector3();
function carCam() { // rear right seat, looking ahead then out of the window at the tower
  car.updateMatrixWorld(true); seatW.set(-.42, 1.22, -.78); car.localToWorld(seatW);
  tmpA.set(0, 0, 1).transformDirection(car.matrixWorld); tmpB.set(-1, 0, 0).transformDirection(car.matrixWorld);
  const yf = Math.atan2(-tmpA.x, -tmpA.z), ys = Math.atan2(-tmpB.x, -tmpB.z) + .12;
  P.x = seatW.x; P.z = seatW.z; let y = yf + angWrap(ys - yf) * arr.look; if (arr.lookA) y += angWrap(Math.atan2(-(aide.x - P.x), -(aide.z - P.z)) - y) * arr.lookA * .7; P.yaw = y; P.eye = 1.22; P.pitch = -.04 + (arr.lookA || 0) * .1;
}
function placeAideWait() { const [x, z] = L2W(1.9, AP + 4.3); aide.x = x; aide.z = z; aide.yaw = aide.yawT = ELA; aide.arms = null; aide.walking = false; }
function bar(on) { document.querySelector('.bd-bar').style.display = on ? '' : 'none'; }
async function arrival() {
  if (arr.on) return; arr.on = true; arr.skip = false; arr.greeted = false; follow = false;
  closeSheet(); closePicker(); setFloor(0); bar(false); hintEl.style.opacity = 0;
  P.lock = true; arr.inCar = true; arr.look = .25; arr.lookA = 0; carX = 30; carMode = 'arrive'; car.visible = true; carDoor.rotation.y = 0; setAuto(0); placeAideWait();
  arrEl.innerHTML = `<button class="sk" data-a="skip">건너뛰기 ⏭</button>`; arrEl.hidden = false; engineOn();
  try {
    await step(6.2, k => { carX = lerp(30, 0, 1 - Math.pow(1 - k, 2.4)); arr.look = .25 + .75 * ease(clamp((k - .45) / .55, 0, 1)); }); chk();
    carMode = 'park'; carV = 0;
    say(driver, '회장님, 꿈의 빌딩에 도착했습니다. 🚗', 3.2); await wait(1.2); chk();
    await walkC(aide, [L2W(1.6, AP + 4.95)]); aide.yawT = ELA + .4; aide.arms = 'bow'; step(.9, k => arr.lookA = ease(k)); say(aide, '회장님, 기다리고 있었습니다. 🙇', 2.6); await wait(1.3); aide.arms = null; chk();
    arrEl.innerHTML = `<button class="go" data-a="out">🚪 내리기</button><button class="sk" data-a="skip">건너뛰기 ⏭</button>`;
    await new Promise(r => { if (arr.wantOut) { arr.wantOut = false; r(); } else arr.out = r; }); chk();
    arrEl.innerHTML = `<button class="sk" data-a="skip">건너뛰기 ⏭</button>`;
    aide.arms = 'point'; await step(.9, k => carDoor.rotation.y = 1.15 * ease(k)); chk(); thunk();
    aide.arms = null; walkC(aide, [L2W(2.3, AP + 4.6)]).then(() => { aide.yawT = Math.atan2(P.x - aide.x, P.z - aide.z); });
    arr.inCar = false; arr.lookA = 0; engineQuiet();
    // step out: slide to the door, then rise onto the pavement
    const p0 = [P.x, P.z], y0 = P.yaw, e0 = P.eye, p1 = L2W(.7, AP + 5.2), p2 = L2W(.9, AP + 4.4);
    await step(1.4, k => { const e = ease(k); const a = k < .5 ? e * 2 : 1, b = Math.max(0, k - .5) * 2;
      P.x = lerp(lerp(p0[0], p1[0], Math.min(1, k * 2)), p2[0], b); P.z = lerp(lerp(p0[1], p1[1], Math.min(1, k * 2)), p2[1], b);
      P.eye = lerp(e0, EYE, e); P.yaw = y0 + angWrap(ELA + .5 - y0) * e; P.bob += .05; }); chk();
    P.eye = null;
    await step(.5, k => carDoor.rotation.y = 1.15 * (1 - ease(k))); thunk();
    await walkC(aide, [L2W(-.5, AP + 2.9)]); chk();
    aide.yawT = Math.atan2(P.x - aide.x, P.z - aide.z);
    const y1 = P.yaw, yT = Math.atan2(-(aide.x - P.x), -(aide.z - P.z)); step(.6, k => P.yaw = y1 + angWrap(yT - y1) * ease(k));
    aide.arms = 'bow'; say(aide, '회장님, 오셨습니까! 🙇', 2.6); await wait(1.5); aide.arms = null; chk();
    carMode = 'leave'; carV = 0;
    say(aide, '오늘 일정은 8개 층 모두 준비되어 있습니다. 📋', 3); aide.arms = 'tablet'; await wait(2.6); chk();
    aide.arms = 'beckon'; say(aide, '안으로 모시겠습니다. 제가 뒤에서 따르겠습니다. 👉', 3); await wait(1.8); aide.arms = null; chk();
  } catch (e) { if (e !== SKIP) console.error(e); }
  if (arr.skip) skipState();
  arrEl.hidden = true; arr.on = false; arr.inCar = false; P.eye = null; P.lock = false; follow = true; bar(true);
  hintEl.textContent = '🏢 건물로 걸어가 보세요 — 자동문이 열려요'; hintEl.style.opacity = 1; hintDone = false;
}
function skipState() { carMode = ''; car.visible = false; engineOff(); carDoor.rotation.y = 0; spawn(); P.eye = null;
  const [x, z] = PT(ELA, AP - 2.2); aide.x = x + .4; aide.z = z; aide.walking = false; aide.arms = null; arr.greeted = true; secWelcome(); }
function doSkip() { arr.skip = true; while (anims.length) { const a = anims.shift(); a.fn(1, 0); a.res(); } if (arr.out) { const r = arr.out; arr.out = null; r(); } }
arrEl.addEventListener('click', e => { const b = e.target.closest('[data-a]'); if (!b) return;
  if (b.dataset.a === 'out' && arr.out) { const r = arr.out; arr.out = null; pop(); r(); }
  if (b.dataset.a === 'skip') doSkip(); });
const thunk = () => { beep(140, .12, .07, 'triangle'); };
function engineQuiet() { if (eng) eng.g.gain.linearRampToValueAtTime(.025, ac.currentTime + .5); }
let carT = 0;
function carTick(dt) {
  if (!car.visible) return;
  if (carMode === 'leave') { carV = Math.min(9, carV + dt * 2.6); carX -= carV * dt; if (eng) eng.o.frequency.value = 48 + carV * 4; if (carX < -40) { car.visible = false; carMode = ''; engineOff(); } }
  const dx = (car.userData.lx ?? carX) - carX; car.userData.lx = carX;
  carWheels.forEach(w => w.rotation.x += dx / .36);
  car.position.set(carX, 0, CAR_V); car.position.y = carMode === 'park' ? 0 : Math.sin((carT += dt) * 30) * .004;
  charPose(driver, dt, t);
}
// the automatic door, and the aide walking a step behind you
let doorWant = 0;
function lobbyTick(dt) {
  if (floor !== 0) return;
  const near = (x, z) => { const [u, v] = W2L(x, z); return Math.abs(u) < 1.6 && Math.abs(v - AP) < 2.4; };
  const want = near(P.x, P.z) || near(aide.x, aide.z) ? 1 : 0;
  if (want && !doorWant && autoDoor < .3) whoosh(); doorWant = want;
  if (autoDoor !== want) setAuto(clamp(autoDoor + (want ? 1 : -1) * dt * 1.6, 0, 1));
  const [pu, pv] = W2L(P.x, P.z);
  if (!arr.greeted && !arr.on && pv < AP - .9) { arr.greeted = true; hintEl.style.opacity = 0; sessionGreet(); }
  if (follow && !aide.busyA && !riding) {
    const fx = -Math.sin(P.yaw), fz = -Math.cos(P.yaw), rx = Math.cos(P.yaw), rz = -Math.sin(P.yaw);
    let tx = P.x - fx * 1.15 + rx * .6, tz = P.z - fz * 1.15 + rz * .6;
    const [au, av] = W2L(aide.x, aide.z), aOut = av > AP - .1, pOut = pv > AP - .1;
    const [tu, tv] = W2L(tx, tz);
    if (aOut !== pOut || (aOut && tv < AP + .5) || (!aOut && tv > AP - .6)) {
      if (aOut !== pOut) { const through = Math.abs(au) < .35 && Math.abs(av - AP) < .8; [tx, tz] = through ? L2W(0, pOut ? AP + 1 : AP - 1) : L2W(0, aOut ? AP + .8 : AP - .8); }
      else [tx, tz] = L2W(tu, aOut ? AP + .6 : AP - .7);
    }
    if (!aOut) { const r = Math.hypot(tx, tz); if (r < SR + .6) { tx *= (SR + .6) / r; tz *= (SR + .6) / r; } }
    const dx = tx - aide.x, dz = tz - aide.z, d = Math.hypot(dx, dz);
    if (d > .3 && autoDoor > .5 || d > .3 && aOut === pOut) { const sp = Math.min(3.4, .6 + d * 1.6) * dt; aide.x += dx / d * Math.min(sp, d); aide.z += dz / d * Math.min(sp, d); aide.yawT = Math.atan2(dx, dz); aide.walking = true; aide.ph += dt * 9 * Math.min(1.4, .6 + d * .5); }
    else { aide.walking = false; if (Math.hypot(P.x - aide.x, P.z - aide.z) < 4) aide.yawT = Math.atan2(P.x - aide.x, P.z - aide.z); }
  }
}
async function sessionGreet() {
  say(aide, '회장님 오셨습니다! 🙇', 2); aide.arms = 'bow'; setTimeout(() => aide.arms = null, 1300);
  await wait(1.2); secWelcome(true);
}

/* ---------- loop ---------- */
const tmpV = new THREE.Vector3();
function proj(v) { tmpV.copy(v).project(camera); return { x: (tmpV.x * .5 + .5) * innerWidth, y: (-tmpV.y * .5 + .5) * innerHeight, front: tmpV.z < 1 }; }
function resize() { const w = root.clientWidth || innerWidth, h = root.clientHeight || innerHeight; renderer.setSize(w, h, false); camera.aspect = w / h; camera.fov = w / h < .7 ? 74 : 66; camera.updateProjectionMatrix(); }
addEventListener('resize', resize);
let last = performance.now(), t = 0;
const paused = () => document.hidden || document.body.classList.contains('holo') || !document.body.classList.contains('m3d');
function frame(now) {
  requestAnimationFrame(frame);
  if (paused()) { last = now; return; }
  const dt = Math.min(.05, (now - last) / 1000); last = now; t += dt;
  runAnims(dt); movePlayer(dt); carTick(dt); lobbyTick(dt); themeTick(dt, t); if (arr.inCar) carCam();
  const vis = floor ? [workers[floor - 1]] : [sec, aide];
  for (const C of vis) {
    // turn the head toward you when you're near and they're not busy walking
    { const d = Math.hypot(P.x - C.x, P.z - C.z); C.look = !C.walking && d < 4.5 ? clamp(angWrap(Math.atan2(P.x - C.x, P.z - C.z) - C.yaw), -.9, .9) : 0; }
    // idle: glance at the player when close
    if (!C.busy && !C.walking && C !== sec && C !== aide) { const d = Math.hypot(P.x - C.x, P.z - C.z); if (d < 3.2 && !C.greeted) { C.greeted = true; say(C, C.o.hi(A.GOALS[workers.indexOf(C)]), 3); greetPose(C); } if (d > 5) C.greeted = false; }
    charPose(C, dt, t);
  }
  boards.forEach(B => { if (B.flash > 0) { B.flash -= dt * .7; B.b.material.emissiveIntensity = .12 + Math.max(0, B.flash) * .6; } });
  if (!riding) placeCam(t); else { camera.position.x = P.x; camera.position.z = P.z; camera.rotation.set(P.pitch, P.yaw, 0); }
  renderer.render(scene, camera);
  if (speaker && speaker.sayT > 0 && speaker.root.visible !== false && visibleUp(speaker.root)) { speaker.sayT -= dt; speaker.head.getWorldPosition(tmpV); tmpV.y += .55; const q = proj(tmpV);
    const bw = bSay.offsetWidth / 2 + 8, bx = clamp(q.x, bw, innerWidth - bw), by = Math.max(q.y, bSay.offsetHeight + 70); bSay.style.transform = `translate(${bx}px,${by}px) translate(-50%,-100%)`; bSay.style.opacity = q.front ? Math.min(1, speaker.sayT * 3) : 0; } else bSay.style.opacity = 0;
}

/* ---------- boot ---------- */
setDoor(0); setFloor(0); spawn(); placeCam(0); hud(); resize();
if (A.SAMPLE || !sessionStorage.getItem('onepct.bdIn')) { sessionStorage.setItem('onepct.bdIn', '1'); arrival(); }
else { const [x, z] = PT(ELA, AP - 2.2); aide.x = x + .5; aide.z = z + .3; arr.greeted = true; follow = true; }
requestAnimationFrame(frame);
window.__orbitReady = true; document.body.classList.add('orbit-ready');
window.BUILDING = { ride, setFloor: f => { setFloor(f); const [x, z] = PT(ELA, SR + 1.2); P.x = x; P.z = z; P.yaw = ELA + Math.PI; }, get floor() { return floor; }, get t() { return t; }, get anims() { return anims.length; }, get secBusy() { return secBusy; }, welcome: secWelcome, arrival, skip: doSkip, out: () => { if (arr.out) { const r = arr.out; arr.out = null; r(); } else arr.wantOut = true; }, get arr() { return arr; }, aide, car, get autoDoor() { return autoDoor; }, get music() { return !!mz; }, THEME: () => THEME[0], P, openBoard, openInbox, openWriter, openPicker, get riding() { return riding; }, talk: () => talk(floor ? workers[floor - 1] : sec), pinRun: (acts, id) => pinRun(workers[floor - 1], acts, id) };
