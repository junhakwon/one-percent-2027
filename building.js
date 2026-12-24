// 1% 2027 — "꿈의 빌딩" (Building of Dreams). An octagonal tower you walk through in first person.
// L = lobby with a receptionist; floors 1–8 = the 8 goals. Mandal-art layout on every floor: the goal is the
// core in the middle (the elevator shaft), its 8 actions are the 8 walls, and scrolls are pinned on the action they belong to.
// Every floor has its own worker (a woman, a robot, a monkey, …). Phone: drag bottom-left to walk, drag elsewhere to look.
// PC: WASD / arrows to walk, drag to look, click to interact. All data goes through window.APP (index.html).
import * as THREE from 'three';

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
body.m3d .toast{bottom:calc(var(--sa-b) + 76px)}`;
document.head.appendChild(css);

const root = $('#orbit');
root.innerHTML = `
<canvas id="gl" aria-label="꿈의 빌딩. 1층 로비와 목표별 8개 층을 1인칭으로 걸어 다녀요"></canvas>
<div id="bdl"><div class="bsay" id="bSay"></div></div>
<div class="bd-joy" id="bJoy"><i></i></div>
<div class="bd-top"><div class="l"><b id="hDate"></b><span id="hDay"></span></div>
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
 <button data-m="office">🏢 옛 사무실로 보기</button>
 <button data-m="2d">▦ 2D 모드</button></div>
<div class="bd-pick" id="bPick" hidden></div>
<section class="bd-sheet" id="bSheet" hidden></section>
<div class="bd-fade" id="bFade"></div>`;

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
const camera = new THREE.PerspectiveCamera(70, 1, .05, 80);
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
mesh(new THREE.CylinderGeometry(SR / Math.cos(Math.PI / 8) - .05, SR / Math.cos(Math.PI / 8) - .05, .04, 8), M(0x3f3f46, { roughness: .7 }), core, 0, .02, 0);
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
const dispI = mesh(new THREE.PlaneGeometry(.42, .17), M(0x000000, { map: dispTex, emissive: 0xffffff, emissiveMap: dispTex, emissiveIntensity: .9 }), doorG, 0, 2.55, SR - .05); dispI.rotation.y = Math.PI;
const callG = new THREE.Group(); callG.rotation.y = TH(1); core.add(callG);
const callBtn = mesh(new THREE.BoxGeometry(.14, .22, .03), M(0x1f2937, { metalness: .4 }), callG, -SSIDE / 2 + .14, 1.0, SR + .055);
const callLed = mesh(new THREE.SphereGeometry(.03, 10, 8), M(0xf59e0b, { emissive: 0xf59e0b, emissiveIntensity: .4 }), callBtn, 0, 0, .025);
callBtn.userData.pick = { kind: 'elev' };
doorL.userData.pick = doorR.userData.pick = { kind: 'elev' };
function drawDisp(label, arrow = '') { const x = dispTex.userData.ctx; x.fillStyle = '#0b0b0c'; x.fillRect(0, 0, 160, 64); x.fillStyle = '#fbbf24'; x.font = `900 40px ui-monospace,monospace`; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(arrow + label, 80, 34); dispTex.needsUpdate = true; }

/* ---------- characters ---------- */
const CHARS = [
  { type: 'human', name: '수아', hair: 'long', hairC: 0x3b2416, top: 0x0ea5e9, bottom: 0x1e293b, skirt: 1, hi: g => `안녕하세요! ${g.e} ${g.n} 층 담당 수아예요 😊`, more: ['오늘도 한 걸음 더! 💪', '벽에 붙은 두루마리, 다 제가 붙였어요 📌'] },
  { type: 'robot', name: 'R-01', top: 0x94a3b8, bottom: 0x64748b, hand: 0x475569, shoe: 0x334155, metal: 1, hi: g => `삐빅. ${g.e} ${g.n} 층 관리 로봇 R-01 입니다 🤖`, more: ['기록을 입력하면 즉시 벽에 부착합니다. 삐빅.', '오늘의 진척도… 계산 중… 🔄'] },
  { type: 'monkey', name: '몽키', top: 0x8b5a2b, bottom: 0x8b5a2b, hand: 0xe2c29b, shoe: 0x6b4423, tie: 0xdc2626, hi: g => `우끼끼! ${g.e} ${g.n} 층은 내 담당이야 🐒`, more: ['매달리기라면 내가 전문이지! 우끼!', '바나나 하나 먹고 일하는 중 🍌'] },
  { type: 'human', name: '김 관장', hair: 'bald', beard: 1, glasses: 1, top: 0x8b5e34, bottom: 0x4b5563, hi: g => `어서 오게. ${g.e} ${g.n} 층의 김 관장일세 📚`, more: ['한 장이라도 했으면 꼭 붙여 두게나.', '꾸준함이 제일이야, 허허.'] },
  { type: 'pig', name: '저금이', top: 0xffffff, bottom: 0x334155, hand: 0xf9a8c3, tie: 0x16a34a, hi: g => `꿀꿀! ${g.e} ${g.n} 층의 저금이예요 🐷`, more: ['이번 달 선저축 하셨나요? 꿀!', '티끌 모아 태산이에요 💰'] },
  { type: 'cat', name: '네코', top: 0xdc2626, bottom: 0x1f2937, hand: 0xfdf6e3, hi: g => `いらっしゃいませ! ${g.e} ${g.n} 층의 네코다냥 🐱`, more: ['오늘의 단어 하나, 외웠냥?', '복을 부르는 손짓 중이다냥 🐾'] },
  { type: 'panda', name: '빵빵', top: 0xf8fafc, sleeve: 0x111827, bottom: 0x111827, hand: 0x111827, shoe: 0x111827, hi: g => `你好! ${g.e} ${g.n} 층 판다 빵빵이에요 🐼`, more: ['성조 연습 했어요? 니하오~', '대나무 먹고 힘내는 중 🎋'] },
  { type: 'human', name: '지원', hair: 'bob', hairC: 0x111111, top: 0x1e3a8a, bottom: 0x1e3a8a, tie: 0xf59e0b, hi: g => `${g.e} ${g.n} 층 지원입니다. 오늘의 한 걸음은요? 💼`, more: ['기록이 쌓이면 그게 곧 포트폴리오예요.', '분기마다 점검하는 거, 잊지 않으셨죠?'] },
];
const SECRETARY = { type: 'human', name: '비서 하나', hair: 'bun', hairC: 0x2a1a10, top: 0x7c2d12, bottom: 0x292524, skirt: 1, headset: 1 };

function makeChar(o) {
  const mm = (c, extra) => M(c, Object.assign({ roughness: o.metal ? .35 : .7, metalness: o.metal ? .55 : 0 }, extra));
  const skinC = o.type === 'pig' ? 0xf9a8c3 : o.type === 'cat' ? 0xfdf6e3 : o.type === 'monkey' ? 0x8b5a2b : 0xf1c9a5;
  const skin = mm(o.type === 'robot' ? 0x64748b : skinC), top = mm(o.top), bot = mm(o.bottom ?? 0x1f2937), shoe = mm(o.shoe ?? 0x1a1a1a), hand = o.hand != null ? mm(o.hand) : skin;
  const dark = M(0x111111), C = { o, x: 0, z: 0, yaw: 0, yawT: 0, state: 'stand', walking: false, ph: 0, arms: null, cur: {}, sayT: 0, txt: '' };
  const root = new THREE.Group(), pelvis = new THREE.Group(); pelvis.position.y = .9; root.add(pelvis);
  const spine = new THREE.Group(); pelvis.add(spine);
  mesh(new THREE.BoxGeometry(.34, .16, .21), bot, pelvis, 0, -.03, 0);
  if (o.skirt) mesh(new THREE.CylinderGeometry(.18, .25, .34, 14), bot, pelvis, 0, -.15, 0);
  mesh(new THREE.BoxGeometry(.38, .5, .22), top, spine, 0, .3, 0);
  if (o.tie) mesh(new THREE.BoxGeometry(.05, .25, .012), M(o.tie), spine, 0, .38, .116);
  if (o.type === 'robot') { mesh(new THREE.BoxGeometry(.2, .14, .01), M(0x0f172a, { emissive: 0x22d3ee, emissiveIntensity: .25 }), spine, 0, .36, .115); }
  mesh(new THREE.CylinderGeometry(.06, .07, .08, 10), skin, spine, 0, .58, 0);
  const head = new THREE.Group(); head.position.y = .6; spine.add(head);
  const eyes = (y = .17, z = .135, c = dark) => { mesh(new THREE.SphereGeometry(.022, 8, 6), c, head, -.05, y, z); mesh(new THREE.SphereGeometry(.022, 8, 6), c, head, .05, y, z); };
  const T = o.type;
  if (T === 'human') {
    mesh(new THREE.SphereGeometry(.15, 18, 14), skin, head, 0, .15, 0); eyes();
    mesh(new THREE.BoxGeometry(.06, .015, .01), M(0xb4535a), head, 0, .085, .142);
    const hc = M(o.hairC ?? 0x3b2416, { roughness: .9 });
    if (o.hair !== 'bald') { const cap = mesh(new THREE.SphereGeometry(.163, 18, 12, 0, TAU, 0, Math.PI * .5), hc, head, 0, .16, -.012); cap.rotation.x = -.38; }
    if (o.hair === 'long') mesh(new THREE.BoxGeometry(.3, .38, .09), hc, head, 0, .04, -.1);
    if (o.hair === 'bun') mesh(new THREE.SphereGeometry(.075, 12, 10), hc, head, 0, .27, -.11);
    if (o.hair === 'bob') mesh(new THREE.BoxGeometry(.335, .17, .25), hc, head, 0, .12, -.035);
    if (o.hair === 'bald') { mesh(new THREE.SphereGeometry(.05, 10, 8), M(0xe5e7eb), head, -.15, .14, -.02); mesh(new THREE.SphereGeometry(.05, 10, 8), M(0xe5e7eb), head, .15, .14, -.02); }
    if (o.beard) { const b = mesh(new THREE.SphereGeometry(.11, 14, 10), M(0xf1f5f9, { roughness: 1 }), head, 0, .06, .08); b.scale.set(1, .85, .6); }
    if (o.glasses) for (const s of [-1, 1]) mesh(new THREE.TorusGeometry(.034, .007, 6, 16), dark, head, s * .05, .17, .145);
    if (o.headset) { const hb = mesh(new THREE.TorusGeometry(.165, .01, 6, 20, Math.PI), dark, head, 0, .16, 0); hb.rotation.y = Math.PI / 2; mesh(new THREE.SphereGeometry(.035, 10, 8), dark, head, .16, .14, 0); mesh(new THREE.BoxGeometry(.012, .012, .12), dark, head, .13, .08, .08).rotation.y = -.5; }
  } else if (T === 'robot') {
    mesh(new THREE.BoxGeometry(.3, .27, .27), mm(0xcbd5e1), head, 0, .15, 0);
    mesh(new THREE.BoxGeometry(.25, .09, .02), M(0x0f172a, { roughness: .2 }), head, 0, .17, .14);
    const ledM = M(0x22d3ee, { emissive: 0x22d3ee, emissiveIntensity: 2 }); mesh(new THREE.SphereGeometry(.026, 10, 8), ledM, head, -.06, .17, .152); mesh(new THREE.SphereGeometry(.026, 10, 8), ledM, head, .06, .17, .152);
    mesh(new THREE.CylinderGeometry(.01, .01, .12, 6), mm(0x94a3b8), head, 0, .34, 0);
    C.led = mesh(new THREE.SphereGeometry(.032, 10, 8), M(0xef4444, { emissive: 0xef4444, emissiveIntensity: 1.5 }), head, 0, .41, 0);
    for (const s of [-1, 1]) mesh(new THREE.CylinderGeometry(.04, .04, .03, 12), mm(0x94a3b8), head, s * .16, .15, 0).rotation.z = Math.PI / 2;
  } else if (T === 'monkey') {
    const fur = mm(0x8b5a2b), face = mm(0xe2c29b);
    mesh(new THREE.SphereGeometry(.16, 18, 14), fur, head, 0, .15, 0);
    const f = mesh(new THREE.SphereGeometry(.12, 16, 12), face, head, 0, .12, .08); f.scale.set(1.05, .85, .7);
    for (const s of [-1, 1]) { mesh(new THREE.SphereGeometry(.06, 10, 8), fur, head, s * .17, .17, 0); mesh(new THREE.SphereGeometry(.035, 8, 6), face, head, s * .18, .17, .025); }
    eyes(.18, .155);
    const tail = mesh(new THREE.TorusGeometry(.2, .025, 6, 18, Math.PI * 1.3), fur, pelvis, 0, .05, -.28); tail.rotation.set(0, Math.PI / 2, 0);
  } else if (T === 'pig') {
    mesh(new THREE.SphereGeometry(.16, 18, 14), skin, head, 0, .15, 0);
    const sn = mesh(new THREE.CylinderGeometry(.065, .065, .06, 14), mm(0xf472b6), head, 0, .12, .16); sn.rotation.x = Math.PI / 2;
    for (const s of [-1, 1]) { mesh(new THREE.SphereGeometry(.014, 6, 5), dark, head, s * .022, .12, .19); const e = mesh(new THREE.ConeGeometry(.05, .1, 8), skin, head, s * .1, .3, 0); e.rotation.z = -s * .5; }
    eyes(.19, .14);
  } else if (T === 'cat') {
    mesh(new THREE.SphereGeometry(.155, 18, 14), skin, head, 0, .15, 0);
    for (const s of [-1, 1]) { const e = mesh(new THREE.ConeGeometry(.055, .11, 4), skin, head, s * .09, .3, 0); e.rotation.z = -s * .25; const i = mesh(new THREE.ConeGeometry(.03, .06, 4), M(0xf9a8c3), head, s * .09, .29, .02); i.rotation.z = -s * .25;
      for (const w of [-1, 1]) { const wh = mesh(new THREE.BoxGeometry(.09, .004, .004), dark, head, s * .1, .11 + w * .015, .13); wh.rotation.z = s * w * .15; } }
    mesh(new THREE.SphereGeometry(.018, 8, 6), M(0xf472b6), head, 0, .13, .152); eyes(.17, .135);
    C.paw = true;
  } else if (T === 'panda') {
    mesh(new THREE.SphereGeometry(.16, 18, 14), M(0xf8fafc), head, 0, .15, 0);
    for (const s of [-1, 1]) { mesh(new THREE.SphereGeometry(.055, 10, 8), dark, head, s * .12, .29, 0); const p = mesh(new THREE.SphereGeometry(.045, 10, 8), dark, head, s * .06, .16, .125); p.scale.set(1, 1.35, .5); p.rotation.z = s * .5; mesh(new THREE.SphereGeometry(.014, 6, 5), M(0xffffff), head, s * .058, .17, .148); }
    mesh(new THREE.SphereGeometry(.022, 8, 6), dark, head, 0, .11, .155);
  }
  const arm = s => { const sh = new THREE.Group(); sh.position.set(s * .24, .5, 0); spine.add(sh);
    mesh(new THREE.BoxGeometry(.1, .32, .11), o.sleeve != null ? mm(o.sleeve) : top, sh, 0, -.15, 0);
    const el = new THREE.Group(); el.position.y = -.31; sh.add(el);
    mesh(new THREE.BoxGeometry(.09, .29, .1), o.sleeve != null ? mm(o.sleeve) : top, el, 0, -.14, 0);
    const h = mesh(new THREE.SphereGeometry(.055, 10, 8), hand, el, 0, -.31, 0); return { sh, el, h }; };
  const leg = s => { const hip = new THREE.Group(); hip.position.set(s * .1, -.06, 0); pelvis.add(hip);
    const lm = o.skirt ? mm(0xe8c3a0) : bot;
    mesh(new THREE.BoxGeometry(.13, .42, .15), lm, hip, 0, -.2, 0);
    const kn = new THREE.Group(); kn.position.y = -.41; hip.add(kn);
    mesh(new THREE.BoxGeometry(.12, .38, .13), lm, kn, 0, -.19, 0);
    mesh(new THREE.BoxGeometry(.13, .07, .24), shoe, kn, 0, -.4, .04); return { hip, kn }; };
  Object.assign(C, { root, pelvis, spine, head, L: arm(-1), R: arm(1), LL: leg(-1), LR: leg(1) });
  root.traverse(m => { if (m.isMesh) m.userData.pick = { kind: 'npc', C }; });
  return C;
}
function charPose(C, dt, t) {
  const P = { py: .9, sp: 0, hx: 0, hy: 0, lx: 0, rx: 0, lz: -.08, rz: .08, lex: -.15, rex: -.15, hl: 0, hr: 0, kl: 0, kr: 0 };
  if (C.state === 'sit') { Object.assign(P, { py: .52, sp: .05, hl: -1.5, hr: -1.5, kl: 1.5, kr: 1.5, lx: -.65, rx: -.65, lex: -.85, rex: -.85 });
    if (C.arms === 'type' || !C.arms) { P.lex += Math.sin(t * 29 + C.x) * .08; P.rex += Math.sin(t * 25 + 1) * .08; P.hx = .12 + Math.sin(t * 1.1) * .04; } }
  else if (C.walking) { const s = Math.sin(C.ph); P.hl = s * .55; P.hr = -s * .55; P.kl = Math.max(0, -s) * .85 + .05; P.kr = Math.max(0, s) * .85 + .05; P.py = .9 - Math.abs(Math.cos(C.ph)) * .025; P.lx = -s * .45; P.rx = s * .45; }
  else if (C.o.type === 'robot') P.py = .9 + Math.sin(t * 3) * .01;
  const a = C.arms;
  if (a === 'wave') Object.assign(P, { rx: -2.7, rz: .25 + Math.sin(t * 10) * .25, rex: -.4, hx: -.05 });
  else if (a === 'beckon') Object.assign(P, { rx: -1.35, rz: .1, rex: -.4 - Math.abs(Math.sin(t * 6)) * 1.1 });
  else if (a === 'point') Object.assign(P, { lx: -1.45, lz: -.2, lex: -.05 });
  else if (a === 'bow') Object.assign(P, { sp: .55, hx: .2, lx: -.3, rx: -.3 });
  else if (a === 'plaster') Object.assign(P, { lx: -2.4, rx: -2.4, lex: -.25, rex: -.25, lz: -.12, rz: .12, hx: -.25 });
  else if (a === 'slap') Object.assign(P, { lx: -1.95, rx: -1.95, lex: -.05, rex: -.05, lz: -.12, rz: .12, hx: -.15 });
  else if (a === 'carry') Object.assign(P, { lx: -1.0, rx: -1.0, lex: -.85, rex: -.85, lz: -.2, rz: .2 });
  else if (a === 'paw') Object.assign(P, { rx: -2.5, rz: .15, rex: -1.6 - Math.max(0, Math.sin(t * 5)) * .8 });
  const k = REDUCE ? 1 : 1 - Math.exp(-dt * (C.walking ? 18 : 9)), c = C.cur;
  for (const key in P) c[key] = c[key] == null ? P[key] : lerp(c[key], P[key], k);
  C.pelvis.position.y = c.py; C.spine.rotation.x = c.sp; C.head.rotation.set(c.hx, c.hy, 0);
  C.L.sh.rotation.set(c.lx, 0, c.lz); C.L.el.rotation.x = c.lex; C.R.sh.rotation.set(c.rx, 0, c.rz); C.R.el.rotation.x = c.rex;
  C.LL.hip.rotation.x = c.hl; C.LR.hip.rotation.x = c.hr; C.LL.kn.rotation.x = c.kl; C.LR.kn.rotation.x = c.kr;
  C.yaw += angWrap(C.yawT - C.yaw) * (REDUCE ? 1 : 1 - Math.exp(-dt * 8));
  C.root.position.set(C.x, 0, C.z); C.root.rotation.y = C.yaw;
  if (C.led) C.led.material.emissiveIntensity = Math.sin(t * 4) > 0 ? 2 : .4;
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
{ // entrance: glass doors, outside view
  const g = new THREE.Group(); g.rotation.y = ELA; lobby.add(g);
  const sky = canvasTex(1024, 512, (x, w, h) => { const gr = x.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, '#7fb6e6'); gr.addColorStop(.7, '#d9ecfa'); gr.addColorStop(1, '#cfd8c4'); x.fillStyle = gr; x.fillRect(0, 0, w, h);
    for (let i = 0; i < 22; i++) { const bw = 40 + (i * 37) % 70, bh = 120 + (i * 53) % 200, bx = (i * 61) % w; x.fillStyle = ['#8aa3bd', '#9fb4c8', '#7b93ad'][i % 3]; x.fillRect(bx, h * .78 - bh, bw, bh); x.fillStyle = 'rgba(255,255,255,.35)'; for (let y = h * .78 - bh + 10; y < h * .76; y += 18) for (let xx = bx + 6; xx < bx + bw - 6; xx += 12) x.fillRect(xx, y, 5, 8); }
    x.fillStyle = '#6b8f5a'; x.fillRect(0, h * .78, w, h); });
  const out = mesh(new THREE.PlaneGeometry(14, 7), new THREE.MeshBasicMaterial({ map: sky }), g, 0, 2.6, AP + 4); out.rotation.y = Math.PI;
  const glass = mesh(new THREE.PlaneGeometry(SIDE - .3, FH - .2), new THREE.MeshStandardMaterial({ color: 0xcfe8ff, transparent: true, opacity: .18, roughness: .05, metalness: .2, depthWrite: false }), g, 0, FH / 2, AP - .03); glass.rotation.y = Math.PI;
  for (const x of [-SIDE / 2 + .2, -.02, SIDE / 2 - .2]) mesh(new THREE.BoxGeometry(.07, FH, .07), M(0x374151, { metalness: .6, roughness: .3 }), g, x, FH / 2, AP - .03);
  mesh(new THREE.BoxGeometry(SIDE, .07, .07), M(0x374151, { metalness: .6, roughness: .3 }), g, 0, 2.4, AP - .03);
  const mat = mesh(new THREE.BoxGeometry(2.2, .02, 1.2), M(0x7f1d1d, { roughness: 1 }), g, 0, .012, AP - 1);
}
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
const workers = CHARS.map(o => { const C = makeChar(o); C.root.visible = false; office.add(C.root); C.x = SEAT[0]; C.z = SEAT[1]; C.yawT = C.yaw = DESK_A + Math.PI; C.state = 'sit'; C.arms = 'type'; return C; });
const OBST_OFFICE = [[...PT(DESK_A, DESK_R), 1.0], [...PT(INB_A, INB_R), .7], [...PT(TH(6) + .39, 6.2), .45]];
const OBST_LOBBY = [[...PT(REC_A, REC_R), 1.15], [...PT(TH(5), AP - 1.1), 1.2], [...PT(TH(5), AP - .1), .3]];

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
  walls[0].w.visible = walls[0].win.visible = f > 0;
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
function placeCam(t) { camera.position.set(P.x, EYE + (P.lock ? 0 : Math.sin(P.bob) * .03), P.z); camera.rotation.set(P.pitch, P.yaw, 0); }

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
  try {
    const front = PT(ELA, SR + .85), r = Math.hypot(P.x, P.z), a = Math.atan2(P.x, P.z);
    const path = []; if (Math.abs(angWrap(a - ELA)) > .5) { const rr2 = Math.max(2.3, Math.min(r, 3.0)); path.push(PT(a, rr2)); path.push(...arc(PT(a, rr2), PT(ELA, rr2), rr2)); }
    path.push(front);
    await glide(path, ELA);
    ding(); callLed.material.emissiveIntensity = 2; await step(.7, k => setDoor(ease(k))); cabLight.intensity = 3;
    await glide([[0, 0]], null, 2); await step(.6, k => { P.yaw = ELA + Math.PI * ease(k) * (1) + 0; });
    P.yaw = ELA + Math.PI; await step(.65, k => setDoor(1 - ease(k))); callLed.material.emissiveIntensity = .4;
    const from = floor, n = Math.abs(f - from), up = f > from, T = .8 + n * .45;
    await step(T, k => { const cur = Math.round(lerp(from, f, ease(k))); drawDisp(flLabel(cur), up ? '▲' : '▼'); P.bob = 0; camera.position.y = EYE + Math.sin(k * 60) * .004; });
    setFloor(f); drawDisp(flLabel(f)); ding();
    await step(.7, k => setDoor(ease(k)));
    await glide([PT(ELA, SR + 1.15)], null, 1.8); cabLight.intensity = 0;
    step(.6, k => setDoor(1 - ease(k)));
    arrive();
  } catch (err) { console.error(err); }
  P.lock = false; riding = false; nearDoor = true;
}
function arrive() {
  if (floor) { const C = workers[floor - 1], g = A.GOALS[floor - 1]; setTimeout(() => { say(C, C.o.hi(g), 3.2); greetPose(C); }, 300);
    if (!A.S.set.bdTip) { setTimeout(() => { say(C, '벽마다 만다라트 활동이 하나씩! 벽을 누르면 기록이 보여요 👀', 3.6); A.S.set.bdTip = 1; A.save(); }, 3700); } }
  else say(sec, '다녀오셨어요? 😊', 2);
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
  else if (m === 'office') { A.S.set.view = 'office'; A.save(); location.reload(); }
  else A.openHolo(m); });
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
    say(sec, '안녕하세요! 꿈의 빌딩에 오신 걸 환영해요 😊', 3); sec.arms = 'bow'; await wait(1.4); sec.arms = 'wave'; await wait(1.6); sec.arms = null;
    say(sec, '엘리베이터로 안내해 드릴게요. 따라오세요! 👉', 3);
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
addEventListener('onepct:intro', e => secIntro(!!(e.detail && e.detail.again)));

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
  runAnims(dt); movePlayer(dt);
  const vis = floor ? [workers[floor - 1]] : [sec];
  for (const C of vis) {
    // idle: glance at the player when close
    if (!C.busy && !C.walking && C !== sec) { const d = Math.hypot(P.x - C.x, P.z - C.z); C.head.rotation.y = 0; if (d < 3.2 && !C.greeted) { C.greeted = true; say(C, C.o.hi(A.GOALS[workers.indexOf(C)]), 3); greetPose(C); } if (d > 5) C.greeted = false; }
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
if (A.SAMPLE || !sessionStorage.getItem('onepct.bdIn')) { sessionStorage.setItem('onepct.bdIn', '1'); secWelcome(); }
requestAnimationFrame(frame);
window.__orbitReady = true; document.body.classList.add('orbit-ready');
window.BUILDING = { ride, setFloor: f => { setFloor(f); const [x, z] = PT(ELA, SR + 1.2); P.x = x; P.z = z; P.yaw = ELA + Math.PI; }, get floor() { return floor; }, get t() { return t; }, get anims() { return anims.length; }, get secBusy() { return secBusy; }, welcome: secWelcome, P, openBoard, openInbox, openWriter, openPicker, get riding() { return riding; }, talk: () => talk(floor ? workers[floor - 1] : sec), pinRun: (acts, id) => pinRun(workers[floor - 1], acts, id) };
