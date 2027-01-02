// 1% 2027 — "The Octagon Office". 8 walls = 8 goals. A frustrated office worker sits at the desk in the middle.
// You write a scroll (goal + what you did) → it rolls up, rides a pneumatic tube down in a capsule, an alarm rings,
// the worker opens it, reads it on his desk, scratches his head, walks to that goal's wall and pins it up.
// Tap a wall to read everything pinned there, by date and time. All data goes through window.APP (index.html).
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { DRACOLoader } from 'three/addons/loaders/DRACOLoader.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { ideasFor, LEVELS, goalKind } from './ideas.js';
import { makeHolo, rigidSkin } from './holo.js';
import { dressDog, dressFurniture, cornerLight, makeBall, highQuality } from './corner.js';

const A = window.APP;
const REDUCE = matchMedia('(prefers-reduced-motion: reduce)').matches;
const TAU = Math.PI * 2;
const $ = s => document.querySelector(s);
const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
const ease = t => t < .5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;
const lerp = (a, b, t) => a + (b - a) * t;
const FONT = '-apple-system,BlinkMacSystemFont,"Apple SD Gothic Neo","Malgun Gothic","Noto Sans KR",sans-serif';
const DOW = ['일', '월', '화', '수', '목', '금', '토'];

/* ---------- room geometry ---------- */
const N = 8, AP = 8.2, H = 3.6, SIDE = 2 * AP * Math.tan(Math.PI / 8);
const BW = 6.0, BH = 2.66, BY = 1.95, BCW = 1024, BCH = 454, COLS = 6, ROWS = 2, PER = COLS * ROWS;
const TH = k => Math.PI / 8 + k * Math.PI / 4;                 // wall k direction angle: dir = (sin, cos)
const dirOf = k => new THREE.Vector3(Math.sin(TH(k)), 0, Math.cos(TH(k)));
const RING = 2.35, HUB = [-.35, .66], SEAT = [0, .66], STATION = [1.45, -.3], REACH = [1.45, .36];

/* ---------- styles + DOM ---------- */
const css = document.createElement('style');
css.textContent = `
#orbit #gl{width:100%;height:100%;display:block;touch-action:none}
#orbit,#rlabels,.rm-top,.rm-bar,#oneBar,.tcap{-webkit-user-select:none;user-select:none;-webkit-touch-callout:none}
#rlabels{position:absolute;inset:0;pointer-events:none;overflow:hidden}
#rlabels>*{position:absolute;left:0;top:0;will-change:transform;transition:opacity .25s}
.wl{pointer-events:auto;display:flex;align-items:center;gap:5px;padding:5px 10px;border-radius:99px;background:rgba(255,255,255,.94);color:#1d2333;font:700 12.5px/1 ${FONT};box-shadow:0 4px 14px rgba(0,0,0,.25);border:2px solid var(--gc);white-space:nowrap}
.wl b{background:var(--gc);color:#fff;border-radius:99px;padding:2px 6px;font-size:11px;min-width:18px;text-align:center}
.wl.flash{animation:wlf 1.2s ease-out}
@keyframes wlf{0%{transform:var(--tf) scale(1.5)}100%{transform:var(--tf) scale(1)}}
.bub{pointer-events:none;padding:7px 11px;border-radius:14px;background:#fff;color:#1d2333;font:700 13.5px/1.3 ${FONT};box-shadow:0 6px 18px rgba(0,0,0,.3);width:max-content;max-width:min(76vw,300px);text-align:center;word-break:keep-all;overflow-wrap:anywhere;opacity:0}
.bub::after{content:'';position:absolute;left:50%;bottom:-6px;margin-left:-6px;border:6px solid transparent;border-bottom:0;border-top-color:#fff}
.bub.alarm{background:#ef4444;color:#fff;animation:ring .18s infinite alternate}
.bub.alarm::after{border-top-color:#ef4444}
.bub.phone{background:#16a34a;color:#fff;animation:ring .12s infinite alternate}
.bub.phone::after{border-top-color:#16a34a}
@keyframes ring{to{rotate:6deg}}
.rm-top{position:absolute;top:calc(var(--sa-t) + 12px);left:14px;right:14px;display:flex;justify-content:space-between;align-items:flex-start;pointer-events:none;color:#fff;text-shadow:0 2px 10px rgba(0,0,0,.6)}
.rm-top .l b{display:block;font-size:16px;letter-spacing:-.3px}
.rm-top .l span{font-size:12px;font-weight:700;color:#bae6fd}
.rm-top .r{text-align:right;pointer-events:auto}
.rm-top .l em{display:block;width:max-content;margin-top:6px;font:700 12px/1 ${FONT};padding:5px 10px;border-radius:99px;background:rgba(255,255,255,.16);color:#fff}
.rm-top .r .k{font-size:11px;color:#dbe3f5;font-weight:650}
.rm-top .r #hIdxV{display:block;font-size:34px;font-weight:850;letter-spacing:-1.2px;line-height:1}
.rm-top .r span:last-child{font-size:12px;color:#dbe3f5}
.rm-top .r span:last-child b{font-size:12px;color:#fff}
.rm-bar{position:absolute;left:0;right:0;bottom:calc(var(--sa-b) + 12px);display:flex;justify-content:center;align-items:center;gap:10px;padding:0 14px}
.rm-bar button{height:50px;border-radius:16px;background:rgba(255,255,255,.95);color:#1d2333;font:800 15px/1 ${FONT};box-shadow:0 8px 24px rgba(0,0,0,.3);display:flex;align-items:center;justify-content:center;gap:6px}
.rm-bar .sq{width:50px;font-size:19px}
.rm-bar .main{flex:1;max-width:260px;background:linear-gradient(180deg,#fff7df,#f4e3b8);color:#5a3d12;border:1.5px solid #c89b4a}
.rm-bar .ff{position:absolute;left:14px;bottom:62px;height:38px;padding:0 12px;font-size:13px}
.rm-bar .ff[hidden]{display:none}
.rm-menu{position:absolute;left:14px;bottom:calc(var(--sa-b) + 72px);background:#fff;border-radius:16px;box-shadow:0 14px 40px rgba(0,0,0,.35);padding:6px 6px 22px;-webkit-mask-image:linear-gradient(#000 calc(100% - 22px),rgba(0,0,0,.15));mask-image:linear-gradient(#000 calc(100% - 22px),rgba(0,0,0,.15));min-width:210px;max-height:calc(100% - var(--sa-b) - var(--sa-t) - 96px);overflow:auto;overscroll-behavior:contain;z-index:5}
.rm-menu[hidden]{display:none}
.rm-menu button{display:flex;width:100%;gap:10px;align-items:center;padding:12px;border-radius:11px;color:#1d2333;font:650 14.5px/1 ${FONT};text-align:left}
.rm-menu button:active{background:#eef2f8}.rm-menu button[hidden]{display:none}
.rm-scroll{position:absolute;inset:0;z-index:8;display:flex;justify-content:center;align-items:flex-start;padding:calc(var(--sa-t) + 54px) 16px 0;background:rgba(10,14,26,.35);backdrop-filter:blur(3px);-webkit-backdrop-filter:blur(3px);transition:background .4s}
.rm-scroll[hidden]{display:none}
.rm-scroll.go{background:transparent;backdrop-filter:none;-webkit-backdrop-filter:none;pointer-events:none}
.scr{width:100%;max-width:400px;position:relative;transition:transform .7s cubic-bezier(.5,0,.6,1),opacity .7s;animation:scrIn .6s cubic-bezier(.2,.9,.25,1.1)}
@keyframes scrIn{from{transform:translateY(-30px) scaleY(.2);opacity:0}}
.rod{height:20px;margin:0 -10px;border-radius:10px;background:linear-gradient(180deg,#a36b2c,#e0a95d 40%,#8a5420);position:relative;z-index:2;box-shadow:0 3px 8px rgba(0,0,0,.35);transition:transform .55s cubic-bezier(.6,0,.4,1)}
.rod::before,.rod::after{content:'';position:absolute;top:-3px;width:14px;height:26px;border-radius:7px;background:#6b3e12}
.rod::before{left:-6px}.rod::after{right:-6px}
.paper{background:linear-gradient(90deg,#f1e2bf,#fbf3df 12%,#fdf7e8 50%,#fbf3df 88%,#f1e2bf);padding:16px 18px 16px;color:#3b2a14;transform-origin:top;transition:transform .55s cubic-bezier(.6,0,.4,1),opacity .4s;box-shadow:inset 0 8px 10px -8px rgba(0,0,0,.35),inset 0 -8px 10px -8px rgba(0,0,0,.35)}
.paper h3{margin:0;font:800 19px/1.2 ${FONT};letter-spacing:-.4px}
.paper .sd{margin:3px 0 12px;font-size:12.5px;color:#8a6a3c;font-weight:650}
.gpick{display:grid;grid-template-columns:repeat(4,1fr);gap:6px}
.gpick button{padding:8px 2px 7px;border-radius:12px;background:rgba(255,255,255,.6);border:1.5px solid #e3cfa5;color:#3b2a14;font:700 12px/1.1 ${FONT};display:flex;flex-direction:column;align-items:center;gap:3px}
.gpick button span{font-size:20px}
.gpick button.on{background:#fff;border-color:var(--gc);box-shadow:0 0 0 2px var(--gc)}
.paper textarea{width:100%;margin-top:12px;min-height:92px;border-radius:12px;border:1.5px solid #e3cfa5;background:rgba(255,255,255,.7);padding:11px 12px;font:500 16px/1.45 ${FONT};color:#2b1d0c;resize:none;outline:none}
.paper textarea:focus{border-color:#c89b4a;background:#fff}
.sacts{display:flex;gap:8px;margin-top:10px;align-items:center}
.sacts .later{padding:12px 14px;border-radius:12px;color:#8a6a3c;font:700 14px/1 ${FONT}}
.sacts button{white-space:nowrap}
@media (max-width:380px){#wallp .btns button{font-size:13px;white-space:nowrap;padding-left:8px;padding-right:8px}}
@media (max-width:380px){.sacts{gap:5px}.sacts .later{padding:10px 8px;font-size:13px}.sacts .num{font-size:11.5px}}
.sacts .num{font-size:12.5px;color:#8a6a3c;font-weight:650;text-decoration:underline;padding:6px 2px}
.sacts .send{margin-left:auto;padding:13px 18px;border-radius:13px;background:#5a3d12;color:#fff7df;font:800 15px/1 ${FONT}}
.sacts .send:disabled{opacity:.35}
.sacts .mic{margin-left:auto;width:48px;height:44px;border-radius:13px;background:#fff7df;border:1.5px solid #e3cfa5;font-size:20px;flex:none}
.sacts .mic+.send{margin-left:0}
.mictip{margin:8px 0 0;padding:9px 12px;border-radius:12px;background:#fff1c9;border:1.5px solid #e9c46a;color:#5b3d12;font-size:13.5px;line-height:1.45}.mictip small{opacity:.8}
.sacts .mic.on{background:#e11d48;border-color:#9f1239;animation:micP 1.1s ease-in-out infinite}
@keyframes micP{50%{box-shadow:0 0 0 7px rgba(225,29,72,.22)}}
@media (max-width:380px){.sacts .num{font-size:11.5px;padding:6px 0}.sacts .send{padding:12px 12px;font-size:14px}.sacts .mic{width:42px}}
@media (max-width:340px){.sacts .later{padding:10px 4px}.sacts .send{padding:12px 10px}}
.rm-wall{position:absolute;left:0;right:0;bottom:0;z-index:7;max-height:58vh;max-height:58dvh;display:flex;flex-direction:column;background:#fff;color:#1d2333;border-radius:24px 24px 0 0;box-shadow:0 -10px 40px rgba(0,0,0,.35);animation:wpIn .35s cubic-bezier(.2,.8,.2,1);max-width:560px;margin:0 auto}
.rm-wall[hidden]{display:none}
@keyframes wpIn{from{transform:translateY(40%);opacity:0}}
.wh{padding:16px 18px 10px;border-bottom:1px solid #edf0f5;border-top:5px solid var(--gc);border-radius:24px 24px 0 0}
.wh .t{display:flex;align-items:center;gap:10px}
.wh .t .e{font-size:30px}
.wh .t b{display:block;font-size:19px;letter-spacing:-.4px}
.wh .t span{font-size:12.5px;color:#6b7280}
.wh .t .x{margin-left:auto;width:36px;height:36px;border-radius:50%;background:#f1f3f7;color:#6b7280;flex:none;font-size:15px}
.wh .k{display:flex;align-items:center;gap:8px;margin-top:10px;font-size:13px;color:#4b5563;flex-wrap:wrap}
.wh .k b{font-size:17px;color:#111827}
.wh .k .pill{margin-left:auto}
.wtabs{display:flex;gap:6px;margin-top:12px;background:#f1f3f7;border-radius:13px;padding:4px}
.wtabs button{flex:1;height:38px;border-radius:10px;font:800 13.5px/1 ${FONT};color:#6b7280;background:transparent}
.wtabs button.on{background:#fff;color:#111827;box-shadow:0 1px 4px rgba(0,0,0,.12)}
.wtabs .sp:not(.on){background:linear-gradient(90deg,transparent,rgba(250,204,21,.35),transparent) 0 0/200% 100%;animation:wsp 2.4s linear infinite;color:#92400e}
@keyframes wsp{to{background-position:-200% 0}}
.wid .pc{margin:12px 0 4px;padding:14px 16px;border-radius:18px;background:linear-gradient(135deg,color-mix(in srgb,var(--gc) 24%,#fff),#fff 75%);border:1.5px solid color-mix(in srgb,var(--gc) 45%,#fff)}
.wid .pc small{font:750 11.5px/1 ${FONT};color:#6b7280}
.wid .pc b{display:block;margin:6px 0;font:900 18px/1.25 ${FONT};color:#111827}
.wid .pc p{margin:0;font:600 13.5px/1.6 ${FONT};color:#374151}
.wid .tg{display:flex;flex-wrap:wrap;gap:5px;margin-top:10px}.wid .tg span{padding:5px 9px;border-radius:999px;background:#fff;font:750 11.5px/1 ${FONT};color:#4b5563;border:1px solid #e5e7eb}
.wid h5{margin:18px 0 7px;font:850 14.5px/1.2 ${FONT};color:#111827}.wid h5 em{font-style:normal;font-weight:650;font-size:12px;color:#9ca3af;margin-left:6px}
.wid .idr{display:flex;align-items:center;gap:10px;padding:10px 10px 10px 12px;border-radius:14px;background:#f8f9fb;margin-bottom:6px;border-left:4px solid var(--gc)}
.wid .idr p{flex:1;min-width:0;margin:0;font:650 14.5px/1.45 ${FONT};color:#1d2333;word-break:keep-all;overflow-wrap:anywhere}.wid .idr i{font-style:normal;margin-right:5px}
.wid .idr button{flex:none;height:36px;padding:0 11px;border-radius:10px;background:#fff;border:1.5px solid var(--gc);color:#111827;font:800 12.5px/1 ${FONT}}
.wid .idr button:disabled{border-color:#d1d5db;color:#9ca3af;background:#f3f4f6}
.wid .roll{width:100%;margin:16px 0 6px;height:48px;border-radius:14px;background:#111827;color:#fff;font:850 14px/1 ${FONT}}
.wid .note{margin:6px 0 0;text-align:center;font:600 12px/1.5 ${FONT};color:#9ca3af}
.wh .btns{display:grid;grid-template-columns:1.6fr 1fr;gap:8px;margin-top:12px}
.wh .btns button{padding:12px;border-radius:12px;font:800 14px/1 ${FONT};background:#f1f3f7;color:#1d2333}
.wh .btns button:first-child{background:var(--gc);color:#fff}
.wlist{overflow:auto;padding:4px 18px calc(var(--sa-b) + 18px);-webkit-overflow-scrolling:touch;overscroll-behavior:contain}
@media (max-height:700px){.rm-wall{max-height:68vh;overflow:auto;overscroll-behavior:contain;-webkit-overflow-scrolling:touch}.rm-wall .wlist{overflow:visible;flex:none}}
.wlist h4{margin:14px 0 6px;font-size:12.5px;color:#6b7280;font-weight:750;position:sticky;top:0;background:#fff;padding:4px 0}
.wlist .it{display:flex;gap:12px;width:100%;text-align:left;padding:11px 12px;border-radius:14px;background:#f8f9fb;margin-bottom:6px;color:#1d2333;border-left:4px solid var(--gc)}
.wlist .it time{font:800 13px/1.4 ui-monospace,monospace;color:#6b7280;flex:none;padding-top:1px}
.wlist .it p{margin:0;font-size:14.5px;line-height:1.45;white-space:pre-wrap;word-break:break-word}
.wlist .it small{display:block;margin-top:3px;font-size:12px;color:#6b7280}
.wlist .row2{display:flex;gap:6px;align-items:stretch;margin-bottom:6px}.wlist .row2 .it{margin-bottom:0;flex:1;min-width:0}
.wlist .del{flex:none;width:46px;border-radius:14px;background:#fff1f2;color:#be123c;font-size:18px}
.dl2{display:flex;justify-content:center;margin:18px 0 8px}.dl2 button{padding:10px 14px;border-radius:12px;font:700 12.5px/1 ${FONT};background:transparent;color:#b45309;border:0;text-decoration:underline;cursor:pointer}
.wlist .none{padding:28px 0;text-align:center;color:#6b7280;font-size:14px;line-height:1.6}
body.m3d .toast{bottom:calc(var(--sa-b) + 122px)}
.glfail{position:absolute;inset:0;display:grid;place-items:center;text-align:center;background:rgba(5,7,15,.92);z-index:9;padding:30px;color:#fff}
.glfail[hidden]{display:none}`;
document.head.appendChild(css);

const root = $('#orbit');
root.innerHTML = `
<canvas id="gl" role="img" aria-label="8개의 목표 벽이 있는 팔각형 사무실"></canvas>
<div id="rlabels">${A.GOALS.map((g, k) => `<button class="wl" data-wall="${k}" style="--gc:${g.c}" aria-label="${A.esc(g.n)} 벽 열기"><span>${A.esc(g.e)}</span>${A.esc(g.n)}<b>0</b></button>`).join('')}
 <div class="bub" id="bWork" aria-hidden="true"></div><div class="bub alarm" id="bAlarm" aria-hidden="true">🔔 띠링!</div><div class="bub phone" id="bPhone" aria-hidden="true"></div></div>
<div class="rm-top"><div class="l"><b id="hDate"></b><span id="hDay"></span><em id="hTheme" role="button" tabindex="0"></em></div>
 <button class="r" id="hIdx" aria-label="성장 지수 · 타임캡슐 열기"><span class="k">성장 지수</span><b id="hIdxV">1.00×</b><span id="hToday"></span></button></div>
<div class="rm-bar">
 <button class="sq" id="bMenu" aria-label="메뉴" aria-expanded="false" aria-controls="menu">☰</button>
 <button class="main" id="bScroll">📜 두루마리 쓰기</button>
 <button class="sq panic" id="bPanic" aria-label="패닉 To-do 적기">😱<small>To-do</small><i class="bd" hidden></i></button>
 <button class="sq pomo" id="bPomo" aria-label="5분 뽀모도로 시작">🍅<small>5분</small></button>
 <button class="sq" id="bReset" aria-label="처음 시점으로 (R)">⟲</button>
 <button class="ff" id="bFF" hidden>⏩ 빨리 감기</button>
</div>
<button id="fchip" hidden>📍 <b></b> 따라가는 중 <i aria-hidden="true">✕</i></button>
<div class="rm-menu" id="menu" role="group" aria-label="메뉴" hidden>
 <button data-m="planner">🗓️ 플래너로 보기 (1년 한눈에)</button>
 <button data-m="ethos">🕯️ 2027 에토스 (도스토옙스키의 편지)</button>
 <button data-m="paper">📝 목표 작성지 (SMART)</button>
 <button data-m="shop">🛒 사무실 상점</button>
 <button data-m="capsule">💌 타임캡슐 · 설정 · 백업</button>
 <button data-m="notes">📲 메모 앱으로 내보내기</button>
 <button data-m="cloud" id="mCloud">☁️ 클라우드 동기화</button>
 <button data-m="book0">📚 가운데 책 표지 바꾸기</button>
 <button data-m="book1">📚 왼쪽 책 표지 바꾸기</button>
 <button data-m="book2">📚 오른쪽 책 표지 바꾸기</button>
 <button data-m="word">✏️ 가운데 문구 바꾸기</button>
 <button data-m="keys" id="mKeys">⌨️ 단축키 보기</button>
 <button data-m="lights" id="mLights"></button><button data-m="calls" id="mCalls"></button><button data-m="alarm" id="mAlarm"></button><button data-m="holo" id="mHolo"></button><button data-m="dog" id="mDog"></button><button data-m="hq" id="mHq"></button><button data-m="2d">▦ 2D 모드</button></div>
<div class="rm-scroll" id="scroll" role="dialog" aria-modal="true" aria-label="오늘의 두루마리" hidden><div class="scr" id="scr"><div class="rod" id="rodT"></div>
 <div class="paper" id="paper"><h3>오늘의 두루마리</h3><p class="sd" id="sDate"></p>
  <div class="gpick" id="gpick" role="group" aria-label="어느 벽에 붙일까요">${A.GOALS.map((g, k) => `<button data-g="${k}" style="--gc:${g.c}" aria-pressed="false"><span>${A.esc(g.e)}</span>${A.esc(g.n)}</button>`).join('')}</div>
  <textarea id="stext" maxlength="500" aria-label="두루마리에 적을 내용" placeholder="목표에 한 걸음 다가간 일을 적어요&#10;예) 아침 5km 달림"></textarea>
  <span class="cnt" id="sCnt"></span><div class="sacts"><button class="later" id="sLater">나중에</button><button class="num" id="sNum">숫자로 기록</button><button class="mic" id="sMic" aria-label="말로 적기" aria-pressed="false">🎤</button><button class="send" id="sSend" disabled>📨 보내기</button></div></div>
 <div class="rod" id="rodB"></div></div></div>
<section class="rm-wall" id="wallp" role="dialog" aria-label="목표 벽" hidden></section>
<div class="glfail" id="glfail" hidden><div><div style="font-size:40px">🛰️</div><b>화면 연결이 끊겼어요</b><p style="color:#a6aec4">기록은 안전해요.</p><button class="big-btn" id="glre">다시 연결</button><button class="big-btn ghost" id="gl2d">2D로 보기</button></div></div>`;

const fchip = $('#fchip'); fchip.onclick = () => unFollow();
/* ---------- renderer ---------- */
const canvas = $('#gl');
let renderer;
try { renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' }); }
catch (e) { A.fallback2D('3D를 시작하지 못해 2D 모드로 보여요'); throw e; }
let lite = !!A.S.set.lite || (navigator.hardwareConcurrency || 8) <= 3 || (navigator.deviceMemory || 8) <= 2;
const dprMax = () => Math.min(devicePixelRatio || 1, lite ? 1.3 : 2);
renderer.setPixelRatio(dprMax());
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.05;
renderer.shadowMap.enabled = !lite; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
const scene = new THREE.Scene();
scene.background = new THREE.Color(0x1b2233);
const camera = new THREE.PerspectiveCamera(45, 1, .3, 120);
const MAXANI = renderer.capabilities.getMaxAnisotropy();

const hemi = new THREE.HemisphereLight(0xffffff, 0x8f8270, 1.15); scene.add(hemi);
const sun = new THREE.DirectionalLight(0xfff1dc, 1.9); sun.position.set(5, 13, 7); sun.castShadow = !lite;
sun.shadow.mapSize.set(2048, 2048); Object.assign(sun.shadow.camera, { left: -10, right: 10, top: 10, bottom: -10, near: 1, far: 40 }); sun.shadow.bias = -.0008; sun.shadow.normalBias = .02;
scene.add(sun);
const lamp = new THREE.PointLight(0xffe2b0, 6, 9, 2); lamp.position.set(0, 3.1, .2); scene.add(lamp);
const LTS = { k: 0 }; // office lights: 0 on … 1 off

const M = (c, o = {}) => new THREE.MeshStandardMaterial(Object.assign({ color: c, roughness: .8, metalness: 0 }, o));
// Blender-made props (models/*.glb): the built-in primitive version stays until the file has loaded, then hands over
const gltfL = new GLTFLoader(); { const dl = new DRACOLoader(); dl.setDecoderPath('https://cdn.jsdelivr.net/npm/three@0.160.0/examples/jsm/libs/draco/gltf/'); gltfL.setDRACOLoader(dl); } // the GLBs are Draco-compressed (~6x smaller)
// sculpted people (tools/blender/people.py): node <group>__<mat>__n rides rig group G[group] (both sides for limbs) with the page's own material, so outfits/pyjamas still apply
function surfZ(m, x, y, z0 = 0) { const t = new THREE.Mesh(m.geometry); t.position.copy(m.position); t.updateMatrixWorld(true); const rc = new THREE.Raycaster(new THREE.Vector3(x, y, 1), new THREE.Vector3(0, 0, -1)); const h = rc.intersectObject(t)[0]; return h ? h.point.z : z0; }
function dressRig(url, G, mats, hide, ud, done, root) { gltfL.load(url, g => { const ms = [], made = new Set(); g.scene.traverse(o => { if (o.isMesh) ms.push(o); });
  for (const o of ms) { const [gk, mk] = o.name.split('__'); if (gk === 'tie' || gk === 'knot') { (gk === 'tie' ? W.tie : W.knot).geometry = o.geometry; continue; }
    for (const par of G[gk] || []) { const m = o.clone(); if (mats[mk]) m.material = mats[mk]; m.castShadow = !lite; m.receiveShadow = true; m.userData = { ...ud }; par.add(m); made.add(m); } }
  for (const o of hide) if (o) o.visible = false; done && done(ms);
  if (root) rigidSkin(root, undefined, made, ud); /* the sculpted parts draw as one skinned mesh per material (the joints stay the bones) */ }, undefined, e => console.warn('model', url, e)); }
function swapModel(url, parent, olds, done, merge) { gltfL.load(url, g => { const m = g.scene; m.traverse(o => { if (o.isMesh) { o.castShadow = !lite; o.receiveShadow = true; } }); parent.add(m); for (const o of olds) if (o) o.visible = false; done && done(m);
  if (merge) { const nodes = []; m.traverse(o => { if (!o.isMesh) nodes.push(o); }); for (const n of nodes) mergeStatic(n.children.slice()); } }, undefined, e => console.warn('model', url, e)); } // merge: a static model whose parts nobody looks up
// rounder round things: every cylinder / sphere / torus / capsule that was meant to be round gets enough segments to look smooth
// (8-sided shapes such as the octagonal floor are deliberate and stay); shared geometries are upgraded once
const SMOOTH = new Map();
function smoothGeo(g) { const p = g && g.parameters; if (!p || lite) return g; if (SMOOTH.has(g)) return SMOOTH.get(g); let n = g;
  if (g.type === 'BoxGeometry' && p.widthSegments === 1 && p.heightSegments === 1 && p.depthSegments === 1) { const m = Math.min(p.width, p.height, p.depth); if (m >= .01) n = new RoundedBoxGeometry(p.width, p.height, p.depth, 2, Math.min(.012, m * .18)); }
  else if (g.type === 'CylinderGeometry' && p.radialSegments >= 10 && p.radialSegments < 32) n = new THREE.CylinderGeometry(p.radiusTop, p.radiusBottom, p.height, 32, p.heightSegments, p.openEnded, p.thetaStart, p.thetaLength);
  else if (g.type === 'SphereGeometry' && p.widthSegments >= 8 && p.widthSegments < 32) n = new THREE.SphereGeometry(p.radius, 32, Math.max(20, p.heightSegments), p.phiStart, p.phiLength, p.thetaStart, p.thetaLength);
  else if (g.type === 'TorusGeometry' && p.tubularSegments >= 12 && p.tubularSegments < 48) n = new THREE.TorusGeometry(p.radius, p.tube, Math.max(12, p.radialSegments), 48, p.arc);
  else if (g.type === 'CapsuleGeometry' && (p.radialSegments < 24 || p.capSegments < 8)) n = new THREE.CapsuleGeometry(p.radius, p.length, Math.max(8, p.capSegments), Math.max(24, p.radialSegments));
  if (n !== g) { g.dispose(); } SMOOTH.set(g, n); return n; }
function mesh(geo, mat, parent, x = 0, y = 0, z = 0, shadow = true) { const m = new THREE.Mesh(smoothGeo(geo), mat); m.position.set(x, y, z); if (shadow) { m.castShadow = true; m.receiveShadow = true; } (parent || scene).add(m); return m; }

// what a material looks like: two materials with the same look can share one draw
const matLook = mt => [mt.type, mt.color && mt.color.getHex(), mt.emissive && mt.emissive.getHex(), mt.emissiveIntensity, mt.roughness, mt.metalness, mt.flatShading, mt.transparent, mt.opacity, mt.side, mt.map && mt.map.uuid, mt.toneMapped, mt.depthWrite].join('|');
// draw-call saver for parts that never move on their own: merges the given meshes (same parent) into one mesh per material.
// Returns the merged meshes. Multi-material meshes are left alone; indexed and index-less parts merge separately.
function mergeStatic(list, opt = {}) {
  const by = new Map(), out = [];
  const key = opt.look ? matLook : (mt => mt.uuid);
  for (const m of list) if (m && m.isMesh && !m.isInstancedMesh && !m.isSkinnedMesh && m.parent && !Array.isArray(m.material)) { const k = m.parent.uuid + key(m.material) + m.castShadow + !m.geometry.index; (by.get(k) || by.set(k, []).get(k)).push(m); }
  for (const ms of by.values()) {
    if (ms.length < 2) continue;
    const par = ms[0].parent, gs = ms.map(m => { m.updateMatrix(); const g = m.geometry.clone().applyMatrix4(m.matrix); for (const k of Object.keys(g.attributes)) if (!['position', 'normal', 'uv'].includes(k)) g.deleteAttribute(k); return g; });
    const merged = mergeGeometries(gs, false); gs.forEach(g => g.dispose()); if (!merged) continue;
    const one = new THREE.Mesh(merged, ms[0].material); one.castShadow = ms[0].castShadow; one.receiveShadow = ms[0].receiveShadow; par.add(one); out.push(one);
    for (const m of ms) { if (opt.hide) m.visible = false; else par.remove(m); }
  }
  return out;
}

// multi-material meshes (a book: cover on one face, paper on five) draw once per group; faces that share one material are
// regrouped into a single run, so a book costs 2 draws instead of 6. Each mesh gets its own geometry copy, since others may share it.
function compactGroups(root) {
  root.traverse(o => { if (!o.isMesh || !Array.isArray(o.material) || o.geometry.groups.length < 3 || o.userData.compact) return;
    const g = o.geometry, mats = o.material, nv = g.attributes.position.count, ix = g.index ? g.index.array : (nv > 65535 ? Uint32Array : Uint16Array).from({ length: nv }, (_, i) => i), runs = new Map();
    for (const gr of g.groups) { const L = matLook(mats[gr.materialIndex]), k = mats.findIndex(mt => matLook(mt) === L); (runs.get(k) || runs.set(k, []).get(k)).push(gr); }
    if (runs.size === g.groups.length) return;
    const n = g.clone(), out = new (ix.constructor)(ix.length); let at = 0; n.clearGroups();
    for (const [k, grs] of runs) { const s = at; for (const gr of grs) { out.set(ix.subarray(gr.start, gr.start + gr.count), at); at += gr.count; } n.addGroup(s, at - s, k); }
    n.setIndex(new THREE.BufferAttribute(out, 1)); o.geometry = n; o.userData.compact = 1; });
}

// canvas labels (price strips, stickers, screens that never redraw) each cost a draw for their own texture: pack the opaque ones
// that share a parent into one atlas texture and one mesh. Each tile is drawn over a 3px stretched copy of itself so mipmaps don't bleed.
function atlasLabels(list) {
  const ok = list.filter(m => { const mt = m.material, im = mt.map && mt.map.image; return mt.isMeshBasicMaterial && !mt.transparent && im && im.getContext && mt.map.version <= 1 /* redrawn canvases (LCDs, screens) stay live */ && mt.map.repeat.x === 1 && mt.map.repeat.y === 1 && m.geometry.index && m.geometry.attributes.uv; });
  if (ok.length < 2) return null;
  const P = 3, AW = 1024; let x = 0, y = 0, rowH = 0; const at = ok.map(m => { const im = m.material.map.image, w = im.width + P * 2, h = im.height + P * 2; if (x + w > AW) { x = 0; y += rowH; rowH = 0; } const r = [x + P, y + P, im.width, im.height]; x += w; rowH = Math.max(rowH, h); return r; });
  const AH = y + rowH, cv = document.createElement('canvas'); cv.width = AW; cv.height = AH; const c = cv.getContext('2d');
  ok.forEach((m, i) => { const im = m.material.map.image, [ax, ay, w, h] = at[i]; c.drawImage(im, ax - P, ay - P, w + P * 2, h + P * 2); c.drawImage(im, ax, ay); });
  const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = MAXANI;
  const gs = ok.map((m, i) => { m.updateMatrix(); const g = m.geometry.clone().applyMatrix4(m.matrix), uv = g.attributes.uv, [ax, ay, w, h] = at[i];
    for (const k of Object.keys(g.attributes)) if (!['position', 'normal', 'uv'].includes(k)) g.deleteAttribute(k);
    for (let j = 0; j < uv.count; j++) uv.setXY(j, (ax + uv.getX(j) * w) / AW, 1 - (ay + (1 - uv.getY(j)) * h) / AH); return g; });
  const merged = mergeGeometries(gs, false); gs.forEach(g => g.dispose()); if (!merged) return null;
  const par = ok[0].parent, one = new THREE.Mesh(merged, new THREE.MeshBasicMaterial({ map: tex, toneMapped: ok[0].material.toneMapped })); par.add(one);
  for (const m of ok) { par.remove(m); m.material.map.dispose(); m.material.dispose(); m.geometry.dispose(); }
  return one;
}
// a prop that only ever moves as a whole: its loose, visible, childless parts become one mesh per look, its labels one atlas
function flatten(root, keep = new Set()) {
  const bp = new Set(Object.values(BP)); // primitives that props.glb hides later must stay separate meshes
  const kids = root.children.filter(c => c.isMesh && c.visible && !c.children.length && !keep.has(c) && !bp.has(c) && !c.isInstancedMesh && !c.isSkinnedMesh && !Array.isArray(c.material));
  const lab = kids.filter(c => c.material.isMeshBasicMaterial && c.material.map && toneOk(c)); atlasLabels(lab);
  mergeStatic(kids.filter(c => c.parent === root), { look: true });
  colorMerge(kids.filter(c => c.parent === root));
}
// parts that differ only in colour (sticky notes, buttons): one mesh, the colour moves into a vertex attribute
function colorMerge(list) {
  const by = new Map();
  for (const m of list) { const mt = m.material; if (!mt.isMeshStandardMaterial || mt.map || mt.transparent || mt.vertexColors || mt.onBeforeCompile !== THREE.Material.prototype.onBeforeCompile) continue;
    const k = m.parent.uuid + matLook(mt).replace(/^[^|]*\|[^|]*\|/, mt.type + '||') + m.castShadow + !m.geometry.index; (by.get(k) || by.set(k, []).get(k)).push(m); }
  for (const ms of by.values()) {
    if (ms.length < 2) continue;
    const par = ms[0].parent, gs = ms.map(m => { m.updateMatrix(); const g = m.geometry.clone().applyMatrix4(m.matrix); for (const k of Object.keys(g.attributes)) if (!['position', 'normal', 'uv'].includes(k)) g.deleteAttribute(k);
      const n = g.attributes.position.count, c = m.material.color, a = new Float32Array(n * 3); for (let i = 0; i < n; i++) { a[i * 3] = c.r; a[i * 3 + 1] = c.g; a[i * 3 + 2] = c.b; } g.setAttribute('color', new THREE.BufferAttribute(a, 3)); return g; });
    const merged = mergeGeometries(gs, false); gs.forEach(g => g.dispose()); if (!merged) continue;
    const mt = ms[0].material.clone(); mt.vertexColors = true; mt.color.set(0xffffff);
    const one = new THREE.Mesh(merged, mt); one.castShadow = ms[0].castShadow; one.receiveShadow = ms[0].receiveShadow; par.add(one);
    for (const m of ms) par.remove(m);
  }
}
const toneOk = c => c.material.toneMapped === false;

/* ---------- floor ---------- */
const RV = AP / Math.cos(Math.PI / 8);
// wood grain on the floor and a woven rug with an octagonal border (canvas textures; plain colour in lite mode)
const woodTex = lite ? null : canvasTex(1024, 1024, (x, w, h) => { x.fillStyle = '#d8c3a0'; x.fillRect(0, 0, w, h);
  for (let i = 0; i < 900; i++) { const y = Math.random() * h, a = .03 + Math.random() * .07; x.strokeStyle = Math.random() < .6 ? `rgba(120,82,40,${a})` : `rgba(255,240,210,${a})`; x.lineWidth = .6 + Math.random() * 1.8; x.beginPath(); x.moveTo(0, y);
    for (let u = 0; u <= w; u += 64) x.lineTo(u, y + Math.sin(u * .01 + i) * 2.5); x.stroke(); }
  for (let i = 0; i < 60; i++) { const cx = Math.random() * w, cy = Math.random() * h; x.strokeStyle = 'rgba(110,70,35,.10)'; x.lineWidth = 1; for (let r = 3; r < 14; r += 3) { x.beginPath(); x.ellipse(cx, cy, r * 3.2, r * .7, 0, 0, Math.PI * 2); x.stroke(); } } });
const rugTex = lite ? null : canvasTex(1024, 1024, (x, w, h) => { x.fillStyle = '#9aa8bd'; x.fillRect(0, 0, w, h);
  for (let i = 0; i < 60000; i++) { x.fillStyle = Math.random() < .5 ? 'rgba(60,72,95,.10)' : 'rgba(235,240,250,.10)'; x.fillRect(Math.random() * w, Math.random() * h, 1 + Math.random() * 2, 1 + Math.random() * 2); }
  const oct = (r, col, lw) => { x.strokeStyle = col; x.lineWidth = lw; x.beginPath(); for (let k = 0; k <= 8; k++) { const t = k * Math.PI / 4; x[k ? 'lineTo' : 'moveTo'](w / 2 + Math.cos(t) * r * w / 2, h / 2 + Math.sin(t) * r * h / 2); } x.closePath(); x.stroke(); };
  oct(.94, 'rgba(70,84,110,.55)', 22); oct(.88, 'rgba(240,244,250,.45)', 5); oct(.84, 'rgba(70,84,110,.30)', 3); });
// fine repeating weave / grain relief (each bump map tiles on its own, so the border above never repeats)
const bumpTex = (n, rep, draw) => { if (lite) return null; const t = canvasTex(n, n, draw); t.colorSpace = THREE.NoColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(rep, rep); return t; };
const rugBump = bumpTex(256, 14, (x, w, h) => { x.fillStyle = '#808080'; x.fillRect(0, 0, w, h); for (let y = 0; y < h; y += 4) for (let u = 0; u < w; u += 4) { const v = 96 + ((u + y) / 4 % 2) * 60 + Math.random() * 40; x.fillStyle = `rgb(${v},${v},${v})`; x.fillRect(u, y, 3, 3); } });
const woodBump = bumpTex(512, 3, (x, w, h) => { x.fillStyle = '#808080'; x.fillRect(0, 0, w, h); for (let i = 0; i < 500; i++) { const y = Math.random() * h, v = Math.random() < .5 ? 90 : 170; x.strokeStyle = `rgba(${v},${v},${v},.5)`; x.lineWidth = .5 + Math.random(); x.beginPath(); x.moveTo(0, y); x.lineTo(w, y + (Math.random() - .5) * 6); x.stroke(); } });
const floorMesh = mesh(new THREE.CylinderGeometry(RV + .25, RV + .25, .2, 8), M(woodTex ? 0xffffff : 0xd8c3a0, { roughness: .9, map: woodTex, bumpMap: woodBump, bumpScale: .6 }), scene, 0, -.1, 0); floorMesh.castShadow = false;
const rugMesh = mesh(new THREE.CylinderGeometry(RV * .62, RV * .62, .02, 8), M(rugTex ? 0xffffff : 0x9aa8bd, { roughness: 1, map: rugTex, bumpMap: rugBump, bumpScale: 1.2 }), scene, 0, .01, 0); rugMesh.castShadow = false;
// baked floor lightmap (tools/bake/export.mjs + tools/blender/floorbake.py): soft contact shadow of the furniture and walls on floor and rug.
// One top-down image in the floor cap's UVs; the rug's cap UVs cover a smaller disc, so its copy is scaled into the middle of the same image.
if (!lite) new THREE.TextureLoader().load('models/floor_ao.jpg', t => { t.colorSpace = THREE.NoColorSpace; t.anisotropy = MAXANI;
  const r = t.clone(), k = (RV * .62) / (RV + .25); r.repeat.set(k, k); r.offset.set(.5 - k / 2, .5 - k / 2);
  for (const [mm, tx] of [[floorMesh, t], [rugMesh, r]]) { const mt = mm.material; mt.aoMap = tx; mt.aoMapIntensity = 1;
    // aoMap alone only dims the ambient light; let it dim part of the sunlight too, as a real contact shadow does
    mt.onBeforeCompile = sh => { sh.fragmentShader = sh.fragmentShader.replace('#include <aomap_fragment>', '#include <aomap_fragment>\n\treflectedLight.directDiffuse *= mix(1.0, ambientOcclusion, .7);'); };
    mt.needsUpdate = true; } });
// scanned materials (Poly Haven, CC0; models/tex): oak laminate floor, carpet pile on the rug, plaster on the walls. The canvas versions above stay as the
// fallback until these load, offline before the first visit, and in lite mode. Each map tiles on its own, so the rug border and the baked AO never repeat.
const SEAMS = [], WALLM = [];
const phTex = (f, rep, srgb) => new Promise(ok => new THREE.TextureLoader().load('models/tex/' + f, t => { t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(...rep); t.anisotropy = MAXANI; ok(t); }, undefined, () => ok(null)));
if (!lite) { const F = (RV + .25) * 2 / 1.7; // the laminate photo is 1.7 m square
  Promise.all([phTex('floor_diff.jpg', [F, F], true), phTex('floor_nor.jpg', [F, F]), phTex('floor_rough.jpg', [F, F])]).then(([d, n, r]) => { if (!d) return; const m = floorMesh.material;
    Object.assign(m, { map: d, normalMap: n, roughnessMap: r, roughness: 1, bumpMap: null }); m.color.setRGB(1.32, 1.24, 1.1); /* lifts the scanned oak toward the light palette */ if (n) m.normalScale.set(.7, .7); m.needsUpdate = true; for (const s of SEAMS) s.visible = false; woodTex && woodTex.dispose(); woodBump && woodBump.dispose(); });
  phTex('rug_nor.jpg', [12, 12]).then(n => { if (!n) return; const m = rugMesh.material; Object.assign(m, { normalMap: n, bumpMap: null }); m.normalScale.set(.9, .9); m.needsUpdate = true; rugBump && rugBump.dispose(); }); }
{ // floor planks (seams for the canvas floor; the photo floor has its own)
  const g = new THREE.BoxGeometry(.02, .005, RV * 2), m = M(0xbfa47c);
  for (let x = -RV; x <= RV; x += .9) { const p = mesh(g, m, scene, x, .003, 0, false); SEAMS.push(p); p.scale.z = Math.sqrt(Math.max(0, 1 - (x / (RV + .2)) ** 2)); }
}

/* ---------- walls + cork boards ---------- */
const cork = (() => { const c = document.createElement('canvas'); c.width = BCW; c.height = BCH; const x = c.getContext('2d');
  x.fillStyle = '#c9a374'; x.fillRect(0, 0, BCW, BCH);
  for (let i = 0; i < 5200; i++) { x.fillStyle = Math.random() < .5 ? 'rgba(120,80,40,.22)' : 'rgba(255,235,200,.18)'; x.fillRect(Math.random() * BCW, Math.random() * BCH, 1 + Math.random() * 3, 1 + Math.random() * 2); }
  return c; })();
const plasterTex = lite ? null : canvasTex(512, 512, (x, w, h) => { x.fillStyle = '#f4f0e8'; x.fillRect(0, 0, w, h); for (let i = 0; i < 26000; i++) { x.fillStyle = Math.random() < .5 ? 'rgba(150,135,110,.07)' : 'rgba(255,255,255,.12)'; const s = 1 + Math.random() * 3; x.fillRect(Math.random() * w, Math.random() * h, s, s); } });
const corkBump = lite ? null : (() => { const t = new THREE.CanvasTexture(cork); t.anisotropy = MAXANI; return t; })(); // the cork speckle doubles as relief
if (!lite) phTex('wall_nor.jpg', [3.4, 1.4]).then(n => { if (n) for (const m of WALLM) { m.normalMap = n; m.normalScale.set(.6, .6); m.needsUpdate = true; } });
const walls = A.GOALS.map((g, k) => {
  const th = TH(k), d = dirOf(k), grp = new THREE.Group(); grp.position.copy(d.clone().multiplyScalar(AP + .12)); grp.rotation.y = th; scene.add(grp);
  const wm = M(plasterTex ? 0xffffff : 0xf4f0e8, { roughness: .95, map: plasterTex }); WALLM.push(wm);
  const w = mesh(new THREE.BoxGeometry(SIDE + .02, H, .24), wm, grp, 0, H / 2, 0); w.userData.wall = k;
  mesh(new THREE.BoxGeometry(SIDE, .2, .05), M(g.c, { roughness: .6 }), grp, 0, .1, -.14);
  mesh(new THREE.BoxGeometry(SIDE, .08, .04), M(g.c, { roughness: .6 }), grp, 0, H - .18, -.14);
  // board (faces centre: -z of group)
  const frame = mesh(new THREE.BoxGeometry(BW + .16, BH + .16, .06), M(0x8a5a2b, { roughness: .7 }), grp, 0, BY, -.15);
  const cv = document.createElement('canvas'); cv.width = BCW; cv.height = BCH;
  const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = MAXANI;
  // board sits 1.5cm proud of the frame + polygonOffset, so it never z-fights with the frame on low-precision phone depth buffers
  const board = mesh(new THREE.PlaneGeometry(BW, BH), new THREE.MeshStandardMaterial({ map: tex, bumpMap: corkBump, bumpScale: .9, roughness: .9, emissive: 0xffffff, emissiveMap: tex, emissiveIntensity: .12, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }), grp, 0, BY, -.195, false);
  board.rotation.y = Math.PI; board.receiveShadow = true; board.userData.wall = k;
  return { g, k, grp, w, frame, board, cv, ctx: cv.getContext('2d'), tex, cut: 0, flash: 0, n: 0 };
});
// corner pillars
const pillars = Array.from({ length: N }, (_, i) => { const a = i * Math.PI / 4, r = RV + .12;
  const p = mesh(new THREE.CylinderGeometry(.17, .17, H, 10), M(0xe7e1d6), scene, Math.sin(a) * r, H / 2, Math.cos(a) * r); return p; });
{ // turned pillars: plinth, softly stepped base, shaft, flared capital (was a 10-sided tube)
  const pts = [[.001, 0], [.215, 0], [.215, .09], [.2, .11], [.19, .14], [.176, .17], [.168, .21], [.165, H - .32], [.17, H - .25], [.185, H - .2], [.2, H - .15], [.206, H - .1], [.206, H], [.001, H]].map(([r, y]) => new THREE.Vector2(r, y - H / 2)); // fallback; props.glb brings the Blender pillar with crisp steps
  const pg = new THREE.LatheGeometry(pts, 40); pillars.forEach(p => p.geometry = pg); }

// hidden LED strip behind each cork board: the frame stands off the wall and warm light spills out around its edges
// (no fixtures in view — the "seamless" look). One wall-sized additive plane per wall, with a soft halo texture.
const GLOW_Y0 = .22, GLOW_Y1 = H - .24, GLOW_H = GLOW_Y1 - GLOW_Y0, FW = BW + .16, FH = BH + .16;
const GLOW_TEX = (() => { const w = 512, h = Math.round(512 * GLOW_H / SIDE), c = document.createElement('canvas'); c.width = w; c.height = h; const x = c.getContext('2d'), im = x.createImageData(w, h);
  for (let py = 0; py < h; py++) { const y = GLOW_Y1 - (py + .5) / h * GLOW_H - BY; // metres, relative to the board centre
    for (let px = 0; px < w; px++) { const xx = ((px + .5) / w - .5) * SIDE;
      const dx = Math.max(0, Math.abs(xx) - FW / 2), dy = Math.max(0, Math.abs(y) - FH / 2), d = Math.hypot(dx, dy);
      // behind the frame: hidden anyway; outside: a hot edge right at the frame + a long soft falloff (stronger above, like an upward cove)
      const up = y > 0 && dx === 0 ? 1.15 : 1;
      const a = d === 0 ? 0 : clamp((Math.exp(-d / .03) * .75 + Math.exp(-d / .34) * 1.0) * up, 0, 1);
      const i = (py * w + px) * 4; im.data[i] = 255; im.data[i + 1] = 178 + 22 * Math.exp(-d / .05); im.data[i + 2] = 96 + 34 * Math.exp(-d / .05); im.data[i + 3] = Math.round(a * 255); } }
  x.putImageData(im, 0, 0); const tx = new THREE.CanvasTexture(c); tx.colorSpace = THREE.SRGBColorSpace; return tx; })();
const GLOW_K = 1.45; // LED cove brightness (colour > 1 = brighter additive light)
const glowM = new THREE.MeshBasicMaterial({ color: new THREE.Color(GLOW_K, GLOW_K, GLOW_K), map: GLOW_TEX, transparent: true, opacity: 1, blending: THREE.AdditiveBlending, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 });
const glowGeo = new THREE.PlaneGeometry(SIDE, GLOW_H);
// the strip itself peeks out as a thin bright line along the frame's back edge
const stripM = new THREE.MeshBasicMaterial({ color: 0xffd9a0 }), STRIP0 = stripM.color.clone();
walls.forEach(w => { w.ups = [];
  const glow = new THREE.Mesh(glowGeo, glowM); glow.rotation.y = Math.PI; glow.position.set(0, GLOW_Y0 + GLOW_H / 2, -.123); glow.renderOrder = 2; w.grp.add(glow); w.ups.push(glow);
  for (const [sx, sy, gw, gh] of [[0, FH / 2, FW, .008], [0, -FH / 2, FW, .008], [FW / 2, 0, .008, FH], [-FW / 2, 0, .008, FH]]) {
    const s = new THREE.Mesh(new THREE.BoxGeometry(gw, gh, .008), stripM); s.position.set(sx, BY + sy, -.127); w.grp.add(s); w.ups.push(s); }
  // float the frame + board a little off the wall so the light has somewhere to come from
  w.frame.position.z -= .02; w.board.position.z -= .02;
});
/* ---------- note drawing (canvas) ---------- */
function hash(s) { let h = 2166136261; for (const ch of String(s)) { h ^= ch.charCodeAt(0); h = Math.imul(h, 16777619); } return (h >>> 0); }
function stamp(l) { const t = l.t ? new Date(l.t) : null; const [y, m, d] = l.d.split('-').map(Number); const dw = DOW[new Date(y, m - 1, d).getDay()];
  return `${m}/${d} (${dw})` + (t ? ' ' + String(t.getHours()).padStart(2, '0') + ':' + String(t.getMinutes()).padStart(2, '0') : ''); }
const textOf = (g, l) => (l.note && l.note.trim()) || A.summ(g, l);
function wrap(x, text, maxW, maxL) {
  const out = []; let line = '';
  for (const ch of text.replace(/\s+/g, ' ')) { const t = line + ch; if (x.measureText(t).width > maxW && line) { out.push(line); line = ch.trim() ? ch : ''; if (out.length === maxL) break; } else line = t; }
  if (out.length < maxL && line) out.push(line);
  if (out.length === maxL && out.join('').length < text.replace(/\s+/g, ' ').length) out[maxL - 1] = out[maxL - 1].slice(0, -1) + '…';
  return out;
}
const TINTS = ['#fff3a3', '#ffd1dc', '#c8f7dc', '#cfe8ff', '#e4d4ff', '#ffd8b5', '#e6ffa8', '#ffc4c4', '#b9f3f0', '#fde68a'];
function layoutOf(k) {
  const L = wallLogs(k); if (L.length <= PER) return { mode: 'one', L };
  const by = new Map(); for (const l of L) { const m = l.d.slice(0, 7); if (!by.has(m)) by.set(m, []); by.get(m).push(l); }
  return { mode: 'month', L, by, keys: [...by.keys()].slice(-PER) };
}
function slotIndexOf(k, e) { const lay = layoutOf(k); return lay.mode === 'one' ? lay.L.findIndex(l => l.id === e.id) : Math.max(0, lay.keys.indexOf(e.d.slice(0, 7))); }
function drawNote(x, cx, cy, w, h, l, g, rot, ghost, blank) {
  x.save(); x.translate(cx, cy); x.rotate(rot);
  x.shadowColor = 'rgba(60,35,10,.35)'; x.shadowBlur = ghost ? 0 : 8; x.shadowOffsetY = ghost ? 0 : 4;
  const tints = ['#fffbea', '#fff4c2', '#f3fbe9', '#eef5ff'];
  x.fillStyle = ghost ? 'rgba(255,248,225,.45)' : TINTS[hash(l.id) % TINTS.length]; x.fillRect(-w / 2, -h / 2, w, h);
  x.shadowColor = 'transparent';
  if (!ghost) {
    x.fillStyle = g.c; if (blank) { x.globalAlpha = .8; x.fillRect(-w * .22, -h / 2 - 7, w * .44, 16); x.globalAlpha = 1; x.restore(); return; } x.globalAlpha = .8; x.fillRect(-w * .22, -h / 2 - 7, w * .44, 16); x.globalAlpha = 1;
    x.fillStyle = '#7a6040'; x.font = `800 ${Math.round(w * .095)}px ${FONT}`; x.textBaseline = 'top';
    x.fillText(stamp(l), -w / 2 + w * .08, -h / 2 + h * .1);
    x.fillStyle = '#2a1d0e'; const fs = Math.round(w * .118); x.font = `600 ${fs}px ${FONT}`;
    wrap(x, textOf(g, l), w * .84, 5).forEach((ln, i) => x.fillText(ln, -w / 2 + w * .08, -h / 2 + h * .25 + i * fs * 1.28));
  }
  x.restore();
}
const slotRect = i => { const col = i % COLS, row = Math.floor(i / COLS), x0 = 22, y0 = 88, cw = (BCW - 44) / COLS, ch = (BCH - y0 - 12) / ROWS;
  return { cx: x0 + col * cw + cw / 2, cy: y0 + row * ch + ch / 2, w: cw - 16, h: ch - 16 }; };
const slotRot = l => ((hash(l.id) % 9) - 4) * .014;
const pending = new Set();
const wallLogs = k => A.logsOf(A.GOALS[k].id).filter(l => !pending.has(l.id)).sort((a, b) => (a.d < b.d ? -1 : a.d > b.d ? 1 : (a.t || 0) - (b.t || 0)));
function drawBoard(k) {
  const W = walls[k], g = W.g, x = W.ctx, L = wallLogs(k), n = L.length; W.n = n;
  x.drawImage(cork, 0, 0);
  // header
  x.fillStyle = 'rgba(255,255,255,.94)'; x.beginPath(); x.roundRect(18, 14, BCW - 36, 62, 12); x.fill();
  x.fillStyle = g.c; x.beginPath(); x.roundRect(18, 14, 12, 62, [12, 0, 0, 12]); x.fill();
  x.fillStyle = '#1d2333'; x.font = `800 34px ${FONT}`; x.textBaseline = 'middle'; x.fillText(`${g.e}  ${g.n}`, 44, 46);
  // memo count only (user asked to drop the % / progress bar)
  x.font = `800 30px ${FONT}`; x.fillStyle = '#374151'; x.textAlign = 'right'; x.fillText(`📝 ${n}장`, BCW - 36, 46); x.textAlign = 'left';
  x.textBaseline = 'alphabetic';
  if (!n) {
    x.fillStyle = 'rgba(70,45,20,.75)'; x.textAlign = 'center'; x.font = `800 30px ${FONT}`; x.fillText('📭 아직 붙은 기록이 없어요', BCW / 2, 250);
    x.font = `600 22px ${FONT}`; x.fillText('두루마리를 보내면 직원이 여기에 붙여요', BCW / 2, 292); x.textAlign = 'left';
  } else {
    const lay = layoutOf(k);
    if (lay.mode === 'one') L.forEach((l, i) => { const s = slotRect(i); drawNote(x, s.cx, s.cy, s.w, s.h, l, g, slotRot(l)); });
    else lay.keys.forEach((m, i) => { // crowded wall: one pile per month, newest note on top
      const s = slotRect(i), list = lay.by.get(m), deep = Math.min(list.length, 6);
      for (let j = deep - 1; j >= 1; j--) { const u = list[list.length - 1 - j]; drawNote(x, s.cx + j * 3.5, s.cy + j * 4, s.w, s.h, u, g, slotRot(u) * 1.8 + (j % 2 ? .05 : -.045), false, true); }
      const top = list[list.length - 1]; drawNote(x, s.cx, s.cy, s.w, s.h, top, g, slotRot(top));
      const tag = `${+m.slice(5)}월 · ${list.length}장`; x.font = `800 17px ${FONT}`; const tw = x.measureText(tag).width + 18;
      x.fillStyle = 'rgba(30,24,18,.88)'; x.beginPath(); x.roundRect(s.cx - s.w / 2 - 4, s.cy + s.h / 2 - 20, tw, 26, 8); x.fill();
      x.fillStyle = '#fff'; x.textBaseline = 'middle'; x.fillText(tag, s.cx - s.w / 2 + 5, s.cy + s.h / 2 - 7); x.textBaseline = 'alphabetic';
    });
  }
  W.tex.needsUpdate = true;
  labelEls[k].querySelector('b').textContent = n; labelEls[k].setAttribute('aria-label', `${A.GOALS[k].n} 벽 열기, 메모 ${n}장`);
}
function noteTexture(l, g) {
  const c = document.createElement('canvas'), s = slotRect(0); c.width = Math.round(s.w * 2.2); c.height = Math.round(s.h * 2.2 + 30);
  const x = c.getContext('2d'); x.scale(2.2, 2.2); drawNote(x, s.w / 2, s.h / 2 + 7, s.w, s.h, l, g, 0);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = MAXANI; return t;
}
const NOTE_W = slotRect(0).w / BCW * BW, NOTE_H = (slotRect(0).h + 14) / BCH * BH;

/* ---------- desk set ---------- */
const desk = new THREE.Group(); scene.add(desk);
const wood = M(0x9a7350, { roughness: .6 }), metal = M(0x4b5563, { roughness: .4, metalness: .6 });
mesh(new THREE.BoxGeometry(2.1, .07, 1.0), wood, desk, 0, .74, -.3);
for (const [x, z] of [[-1, -.75], [1, -.75], [-1, .15], [1, .15]]) mesh(new THREE.BoxGeometry(.06, .72, .06), metal, desk, x, .36, z);
mesh(new THREE.BoxGeometry(.5, .5, .9), M(0x7f8b99, { roughness: .5 }), desk, -.72, .46, -.3).scale.set(1, 1, 1);
swapModel('models/desk_worker.glb', desk, desk.children.slice(0, 6)); // Blender desk: top, steel frames, pedestal (the sliding drawer stays)
// monitor stand sits BEHIND the bezel (bezel back face is z -.685) so it never pokes through the screen
const BP = {}; // primitives that tools/blender/props.py replaces once models/props.glb loads
BP.monB = mesh(new THREE.BoxGeometry(.22, .03, .16), metal, desk, 0, .79, -.72);
BP.monN = mesh(new THREE.BoxGeometry(.05, .34, .04), metal, desk, 0, .95, -.705);
BP.monP = mesh(new THREE.BoxGeometry(1.0, .6, .05), M(0x111318, { roughness: .35 }), desk, 0, 1.16, -.66);
const scrC = document.createElement('canvas'); scrC.width = 512; scrC.height = 300; const sx = scrC.getContext('2d');
const scrTex = new THREE.CanvasTexture(scrC); scrTex.colorSpace = THREE.SRGBColorSpace;
const screen = mesh(new THREE.PlaneGeometry(.92, .52), new THREE.MeshBasicMaterial({ map: scrTex, toneMapped: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }), desk, 0, 1.16, -.625, false);
function drawScreen(f) {
  sx.fillStyle = '#f3f6fa'; sx.fillRect(0, 0, 512, 300); sx.fillStyle = '#1f6f43'; sx.fillRect(0, 0, 512, 26);
  sx.fillStyle = '#fff'; sx.font = `700 15px ${FONT}`; sx.fillText('분기보고서_최종_진짜최종(3).xlsx', 10, 18);
  sx.strokeStyle = '#cfd6df'; for (let y = 40; y < 300; y += 18) { sx.beginPath(); sx.moveTo(0, y); sx.lineTo(512, y); sx.stroke(); } for (let x = 40; x < 512; x += 70) { sx.beginPath(); sx.moveTo(x, 26); sx.lineTo(x, 300); sx.stroke(); }
  sx.fillStyle = '#9aa4b1'; sx.font = `12px ${FONT}`; for (let r = 0; r < 13; r++) for (let c = 0; c < 6; c++) if ((r * 7 + c * 3) % 5) sx.fillText(r % 4 === 2 ? '#REF!' : String((r * 37 + c * 91) % 999), 46 + c * 70, 54 + r * 18);
  if (f) { sx.fillStyle = 'rgba(0,0,0,.25)'; sx.fillRect(0, 0, 512, 300); sx.fillStyle = '#fff'; sx.fillRect(96, 92, 320, 120); sx.fillStyle = '#dc2626'; sx.fillRect(96, 92, 320, 26);
    sx.fillStyle = '#fff'; sx.font = `800 14px ${FONT}`; sx.fillText('⚠ 응답 없음', 106, 110); sx.fillStyle = '#111'; sx.font = `700 17px ${FONT}`; sx.fillText(['저장할 수 없습니다.', '수식에 오류가 있습니다.', '프로그램이 멈췄습니다.'][f - 1], 116, 152);
    sx.fillStyle = '#e5e7eb'; sx.fillRect(316, 174, 84, 26); sx.fillStyle = '#111'; sx.font = `700 13px ${FONT}`; sx.fillText('확인', 344, 192); }
  scrTex.needsUpdate = true;
}
drawScreen(1);
// keyboard: dark case, 4 rows of light keycaps + a bottom row with a spacebar; keys dip while he types
const kb = { g: new THREE.Group(), keys: [], T: 0 }; desk.add(kb.g); kb.g.position.set(0, .775, .02);
BP.kbCase = mesh(new THREE.BoxGeometry(.46, .014, .158), M(0x1f2430, { roughness: .45, metalness: .2 }), kb.g, 0, .007, 0);
mesh(new THREE.BoxGeometry(.44, .004, .14), M(0x111318), kb.g, 0, .0145, 0, false);
{ const capM = M(0xe8eaee, { roughness: .5 }), modM = M(0xb8bfcb, { roughness: .5 }), escM = M(0xef4444, { roughness: .5 }), entM = M(0x60a5fa, { roughness: .5 });
  const key = (x, z, w, m) => { const k = new THREE.Object3D(); k.position.set(x, .02, z); k.scale.x = w; k.userData.c = m.color; kb.keys.push(k); return k; };
  for (let r = 0; r < 4; r++) { const z = -.056 + r * .028; let x = -.205;
    const lead = [.022, .034, .04, .05][r], tail = [.022, .046, .055, .062][r];
    key(x + lead / 2, z, lead, r === 0 ? escM : modM); x += lead + .004;
    const n = Math.round((.41 - lead - tail - .008) / .026); for (let i = 0; i < n; i++) { key(x + .011, z, .022, capM); x += .026; }
    key(.205 - tail / 2, z, tail, r === 2 ? entM : modM); }
  const z = .056; key(-.19, z, .03, modM); key(-.155, z, .03, modM); key(-.12, z, .03, modM); key(-.005, z, .19, capM); key(.11, z, .03, modM); key(.145, z, .03, modM); key(.18, z, .03, modM);
  // all keys in one draw: a unit-wide key cap, stretched per key, coloured per key
  kb.inst = new THREE.InstancedMesh(new RoundedBoxGeometry(1, .008, .022, 2, .002), M(0xffffff, { roughness: .5 }), kb.keys.length); kb.g.add(kb.inst);
  kb.keys.forEach((k, i) => kb.inst.setColorAt(i, k.userData.c));
  kb.sync = () => { kb.keys.forEach((k, i) => { k.updateMatrix(); kb.inst.setMatrixAt(i, k.matrix); }); kb.inst.instanceMatrix.needsUpdate = true; }; kb.sync(); }
// mouse on a pad, with button split, scroll wheel and a cable to the keyboard
const mouseG = new THREE.Group(); desk.add(mouseG); mouseG.position.set(.49, .775, .03);
mesh(new THREE.BoxGeometry(.19, .003, .17), M(0x1e3a5f, { roughness: 1 }), mouseG, 0, .0015, 0, false);
{ const mb = mesh(new THREE.SphereGeometry(.03, 22, 14), M(0xe5e7eb, { roughness: .35 }), mouseG, 0, .004, .005); mb.scale.set(1, .6, 1.65);
  mesh(new THREE.BoxGeometry(.0018, .006, .036), M(0x9ca3af), mouseG, 0, .019, -.022, false);
  mesh(new THREE.CylinderGeometry(.0065, .0065, .006, 14), M(0x374151, { roughness: .6 }), mouseG, 0, .02, -.024, false).rotation.z = Math.PI / 2;
  const cab = new THREE.CatmullRomCurve3([new THREE.Vector3(0, .006, -.045), new THREE.Vector3(0, .004, -.085), new THREE.Vector3(-.08, .004, -.12), new THREE.Vector3(-.2, .006, -.1), new THREE.Vector3(-.265, .01, -.085)]);
  mesh(new THREE.TubeGeometry(cab, 24, .0022, 5, false), M(0x374151, { roughness: .6 }), mouseG, 0, 0, 0, false); }
function kbTick(dt) { if ((kb.T -= dt) > 0) return; kb.T = .07 + Math.random() * .06;
  kb.keys.forEach(k => k.position.y = .02);
  if (W.state === 'sit' && !W.sitAct && idleVar === 'type' && !away && Math.hypot(W.x - SEAT[0], W.z - SEAT[1]) < .1) for (let i = 0; i < 2; i++) kb.keys[Math.floor(Math.random() * kb.keys.length)].position.y = .016;
  kb.sync(); }
const mug = mesh(new THREE.CylinderGeometry(.05, .045, .11, 22, 1, true), M(0xffffff, { roughness: .3, side: THREE.DoubleSide }), desk, .31, .83, -.07); mug.rotation.y = -Math.PI / 2;
mesh(new THREE.CircleGeometry(.045, 22), M(0xffffff, { roughness: .3 }), mug, 0, -.054, 0).rotation.x = Math.PI / 2;
mesh(new THREE.TorusGeometry(.0495, .0045, 6, 28), M(0xffffff, { roughness: .3 }), mug, 0, .055, 0).rotation.x = Math.PI / 2;
mesh(new THREE.TorusGeometry(.03, .009, 8, 16, Math.PI), M(0xffffff, { roughness: .3 }), mug, .046, -.002, 0).rotation.z = -Math.PI / 2;
// the books I'm reading: three slots between the keyboard and the monitor (centre, left, right), covers up, titles toward the worker
const BOOKS = [
  { key: 'onepct-book', def: './book.jpg', x: -.04, z: -.37, ry: .1, name: '가운데' },
  { key: 'onepct-book2', def: './book2.jpg', x: -.245, z: -.38, ry: -.12, name: '왼쪽' },
  { key: 'onepct-book3', def: './book3.jpg', x: .145, z: -.375, ry: .2, name: '오른쪽' }];
{ const pages = M(0xf3ead6, { roughness: .95 }), spine = M(0xe5e7eb, { roughness: .6 }), back = M(0xe5e7eb);
  for (const B of BOOKS) { B.g = new THREE.Group(); desk.add(B.g); B.g.position.set(B.x, .775, B.z); B.g.rotation.y = B.ry;
    B.mat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: .55 });
    mesh(new THREE.BoxGeometry(.15, .028, .21), [pages, spine, B.mat, back, pages, pages], B.g, 0, .014, 0); } }
function setBookTex(B, src) {
  new THREE.TextureLoader().load(src, t => { t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = MAXANI;
    const asp = t.image.width / t.image.height; B.g.scale.set(Math.min(1.6, Math.max(.5, asp * .21 / .15)), 1, 1);
    if (B.mat.map) B.mat.map.dispose(); B.mat.map = t; B.mat.needsUpdate = true; }, undefined, () => { if (src !== B.def) setBookTex(B, B.def); });
}
for (const B of BOOKS) { let src = null; try { src = localStorage.getItem(B.key); } catch (_) { } setBookTex(B, src || B.def); }
const bookIn = document.createElement('input'); bookIn.type = 'file'; bookIn.accept = 'image/*'; bookIn.hidden = true; document.body.appendChild(bookIn);
let bookSlot = 0;
bookIn.addEventListener('change', () => { const f = bookIn.files && bookIn.files[0]; bookIn.value = ''; if (!f) return; const B = BOOKS[bookSlot];
  const url = URL.createObjectURL(f), img = new Image();
  img.onload = () => { const sc = Math.min(1, 520 / Math.max(img.width, img.height)), cv = document.createElement('canvas'); cv.width = Math.round(img.width * sc); cv.height = Math.round(img.height * sc);
    cv.getContext('2d').drawImage(img, 0, 0, cv.width, cv.height); URL.revokeObjectURL(url); const data = cv.toDataURL('image/jpeg', .82);
    try { localStorage.setItem(B.key, data); } catch (_) { A.toast('저장 공간이 부족해서 이번만 보여요'); }
    setBookTex(B, data); A.toast(`📚 ${B.name} 책을 바꿔 놨어요`); if (typeof say === 'function') say('오, 새 책이다! 📚 읽어봐야지', 1.8); };
  img.onerror = () => { URL.revokeObjectURL(url); A.toast('이미지를 열 수 없어요'); }; img.src = url; });
const pickBook = (i = 0) => { bookSlot = i; bookIn.click(); };
{ const pm = M(0xffffff, { roughness: .9 }), ps = []; for (let i = 0; i < 5; i++) { const s = mesh(new THREE.BoxGeometry(.3, .012, .4), pm, desk, .62 + (i % 2) * .01, .785 + i * .013, -.55); s.rotation.y = i * .06; ps.push(s); } mergeStatic(ps); } // paper stack: one draw
const deskPot = mesh(new THREE.CylinderGeometry(.14, .11, .26, 12), M(0xb45309), scene, -1.55, .13, -1.2);
const plant = mesh(new THREE.IcosahedronGeometry(.28, 0), M(0x3f8f4f, { flatShading: true }), scene, -1.55, .5, -1.2); plant.scale.y = 1.3;
{ const pg = new THREE.Group(); scene.add(pg); pg.position.set(-1.55, 0, -1.2); pg.rotation.y = .6; // Blender rubber plant; the old blob stays as an invisible block so people still walk around it
  swapModel('models/plant.glb', pg, [deskPot], () => { plant.material.visible = false; plant.castShadow = false; }); }
// waste bin under the desk (with a few crumpled drafts)
{ const bin = new THREE.Group(); desk.add(bin); bin.position.set(.55, 0, -.42);
  mesh(new THREE.CylinderGeometry(.17, .13, .38, 22, 1, true), M(0x6b7280, { roughness: .5, metalness: .3, side: THREE.DoubleSide }), bin, 0, .19, 0); mesh(new THREE.CircleGeometry(.13, 22), M(0x4b5563), bin, 0, .005, 0).rotation.x = -Math.PI / 2;
  mesh(new THREE.TorusGeometry(.17, .012, 6, 24), M(0x9ca3af, { metalness: .5 }), bin, 0, .38, 0).rotation.x = Math.PI / 2;
  [[0, .3, 0], [.06, .36, .05], [-.06, .34, -.04], [.02, .41, -.02]].forEach(([x, y, z]) => mesh(new THREE.IcosahedronGeometry(.06, 0), M(0xf8fafc, { flatShading: true }), bin, x, y, z));
  mesh(new THREE.IcosahedronGeometry(.055, 0), M(0xf8fafc, { flatShading: true }), bin, .28, .05, .12);
  swapModel('models/bin.glb', bin, bin.children.slice()); }
// chair
const chair = new THREE.Group(); scene.add(chair); chair.position.set(0, 0, .78);
const chairM = M(0x2d3748, { roughness: .6 });
mesh(new THREE.BoxGeometry(.52, .08, .5), chairM, chair, 0, .47, 0); mesh(new THREE.BoxGeometry(.5, .62, .07), chairM, chair, 0, .84, .25);
mesh(new THREE.CylinderGeometry(.03, .03, .4, 8), metal, chair, 0, .24, 0);
for (let i = 0; i < 5; i++) { const a = i / 5 * TAU; const leg = mesh(new THREE.BoxGeometry(.04, .03, .3), metal, chair, Math.sin(a) * .15, .04, Math.cos(a) * .15); leg.rotation.y = a; }
{ const old = chair.children.slice(); swapModel('models/wchair_top.glb', chair, old); swapModel('models/wchair_base.glb', chair, []); } // Blender task chair (seat+back / wheeled base)
// ceiling lamp shade (floating)


/* ---------- pneumatic tube + station ---------- */
const station = new THREE.Group(); scene.add(station); station.position.set(STATION[0], 0, STATION[1]);
mesh(new THREE.BoxGeometry(.44, 1.02, .42), M(0xaeb8c4, { roughness: .35, metalness: .5 }), station, 0, .51, 0);
const hatch = new THREE.Group(); station.add(hatch); hatch.position.set(-.17, .62, .215);
mesh(new THREE.BoxGeometry(.34, .38, .025), M(0xc9ced4, { roughness: .45, metalness: .35 }), hatch, .17, 0, 0);
mesh(new THREE.BoxGeometry(.035, .1, .035), M(0x1f2937, { roughness: .5 }), hatch, .3, 0, .025);
// dark inside, seen when the door is open
mesh(new THREE.BoxGeometry(.32, .36, .01), M(0x1f2937, { roughness: .9 }), station, 0, .62, .2);
const STATION_TOP = new THREE.Vector3(STATION[0], 1.075, STATION[1] + .17);
const lampM = new THREE.MeshStandardMaterial({ color: 0x7f1d1d, emissive: 0xff2222, emissiveIntensity: 0 });
const alarmLamp = mesh(new THREE.SphereGeometry(.07, 16, 12), lampM, station, 0, 1.08, 0);
const tubeCurve = new THREE.CatmullRomCurve3([[1.45, .62, -.3], [1.45, 1.6, -.3], [1.45, 2.9, -.3], [1.7, 3.9, -1.1], [2.5, 4.7, -3.6], [3.4, 5.6, -6.6], [3.9, 7.6, -9.5], [4.0, 11, -11]].map(p => new THREE.Vector3(...p)));
const tube = mesh(new THREE.TubeGeometry(tubeCurve, 160, .13, 18, false), new THREE.MeshPhysicalMaterial({ color: 0xe6f6ff, roughness: .05, metalness: 0, transparent: true, opacity: .3, depthWrite: false, clearcoat: 1 }), scene, 0, 0, 0, false);
for (let u = .06; u < .95; u += .085) { const p = tubeCurve.getPointAt(u), t = tubeCurve.getTangentAt(u); const r = mesh(new THREE.TorusGeometry(.14, .02, 8, 20), metal, scene, p.x, p.y, p.z, false); r.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), t); }
const cap = new THREE.Group(); scene.add(cap); cap.visible = false;
mesh(new THREE.CapsuleGeometry(.085, .2, 6, 16), M(0xf59e0b, { roughness: .2, transparent: true, opacity: .85 }), cap, 0, 0, 0);
const capLid = new THREE.Group(); cap.add(capLid); capLid.position.set(.085, .16, 0);
mesh(new THREE.SphereGeometry(.088, 16, 10, 0, TAU, 0, Math.PI / 2), M(0x9ca3af, { metalness: .7, roughness: .3 }), capLid, -.085, 0, 0);
mesh(new THREE.TorusGeometry(.088, .012, 6, 20), M(0x9ca3af, { metalness: .7, roughness: .3 }), cap, 0, -.04, 0).rotation.x = Math.PI / 2;
const Y = new THREE.Vector3(0, 1, 0), X = new THREE.Vector3(1, 0, 0);
const capSpinQ = new THREE.Quaternion(), capN = new THREE.Vector3();
function setCapU(u, spin = 0, wob = 0) { const uu = clamp(u, 0, 1), tn = tubeCurve.getTangentAt(uu); cap.position.copy(tubeCurve.getPointAt(uu));
  if (wob) { capN.crossVectors(tn, X); if (capN.lengthSq() < 1e-4) capN.set(0, 0, 1); capN.normalize(); cap.position.addScaledVector(capN, Math.sin(spin * 2.3) * wob); }
  cap.quaternion.setFromUnitVectors(Y, tn).multiply(capSpinQ.setFromAxisAngle(Y, spin)); }
// travel profile: slow push-off, gravity run, then the pneumatic brake (0 → 1 over time k)
const chuteS = k => k < .78 ? .9 * Math.pow(k / .78, 1.7) : .9 + .1 * (1 - Math.pow(1 - (k - .78) / .22, 3));
const RINGS = []; for (let u = .06; u < .95; u += .085) RINGS.push(u);

/* ---------- scroll + note props ---------- */
const parch = M(0xf3e6c4, { roughness: .9 });
const rolled = new THREE.Group(); scene.add(rolled); rolled.visible = false;
mesh(new THREE.CylinderGeometry(.045, .045, .34, 16), parch, rolled, 0, 0, 0).rotation.z = Math.PI / 2;
for (const s of [-1, 1]) mesh(new THREE.CylinderGeometry(.02, .02, .06, 10), M(0x8a5420), rolled, s * .19, 0, 0).rotation.z = Math.PI / 2;
const notePlane2 = new THREE.Mesh(new THREE.PlaneGeometry(NOTE_W, NOTE_H), new THREE.MeshStandardMaterial({ roughness: .9, transparent: true, side: THREE.DoubleSide }));
const notePlane = new THREE.Mesh(new THREE.PlaneGeometry(NOTE_W, NOTE_H), new THREE.MeshStandardMaterial({ roughness: .9, transparent: true, side: THREE.DoubleSide }));
notePlane.castShadow = true; notePlane.visible = false; scene.add(notePlane);

/* ---------- the worker ---------- */
const shirt = M(0xf8f8f6, { roughness: .7 }), pants = M(0x2f3a4f), skin = M(0xf0c6a0, { roughness: .6 }), hairM = M(0x2b2118), shoe = M(0x1a1a1a, { roughness: .4 }), dark = M(0x111111);
const W = { root: new THREE.Group() }; scene.add(W.root);
const cyl = (r1, r2, h) => new THREE.CapsuleGeometry((r1 + r2) / 2, h, 4, 12);
W.pelvis = new THREE.Group(); W.root.add(W.pelvis);
mesh(new THREE.BoxGeometry(.36, .16, .22), pants, W.pelvis, 0, 0, 0);
mesh(new THREE.BoxGeometry(.38, .04, .23), dark, W.pelvis, 0, .07, 0);
W.spine = new THREE.Group(); W.pelvis.add(W.spine); W.spine.position.y = .08;
mesh(new THREE.BoxGeometry(.42, .54, .24), shirt, W.spine, 0, .29, 0);
W.tie = mesh(new THREE.BoxGeometry(.065, .34, .02), M(0xc0392b), W.spine, 0, .3, .125);
W.knot = mesh(new THREE.BoxGeometry(.11, .06, .025), M(0xa93226), W.spine, 0, .49, .125);
/* a real shirt front: the knot sits up in the V of the collar, the blade starts right under it and lies on the chest, two collar wings point down beside the knot */
W.knot.position.set(0, .548, .1); W.knot.rotation.x = -.4; W.tie.position.set(0, .362, .12); W.tie.rotation.x = -.07; W.tie.scale.y = 1.12; /* collar band + points come with the sculpted shirt (people.py) */
mesh(new THREE.BoxGeometry(.03, .03, .01), M(0x60a5fa), W.spine, .12, .42, .125); // badge clip
mesh(new THREE.BoxGeometry(.08, .1, .01), M(0xffffff), W.spine, .12, .35, .125);
W.head = new THREE.Group(); W.spine.add(W.head); W.head.position.y = .6;
mesh(new THREE.CylinderGeometry(.06, .07, .1, 10), skin, W.head, 0, .02, 0);
mesh(new THREE.SphereGeometry(.16, 24, 18), skin, W.head, 0, .2, 0);
const hair = mesh(new THREE.SphereGeometry(.168, 24, 14, 0, TAU, 0, Math.PI * .52), hairM, W.head, 0, .22, -.01); hair.rotation.x = -.25;
for (const s of [-1, 1]) {
  mesh(new THREE.SphereGeometry(.018, 8, 8), dark, W.head, s * .055, .22, .145, false);
  const brow = mesh(new THREE.BoxGeometry(.06, .014, .01), hairM, W.head, s * .057, .265, .152, false); brow.rotation.z = s * -.35; // furrowed
  const lens = mesh(new THREE.TorusGeometry(.035, .007, 6, 16), dark, W.head, s * .057, .22, .158, false);
  mesh(new THREE.SphereGeometry(.03, 8, 8), skin, W.head, s * .16, .2, 0, false);
}
mesh(new THREE.BoxGeometry(.04, .007, .01), dark, W.head, 0, .22, .162, false);
const mouth = mesh(new THREE.TorusGeometry(.03, .007, 6, 12, Math.PI), dark, W.head, 0, .13, .148, false); // frown
mesh(new THREE.SphereGeometry(.022, 8, 8), skin, W.head, 0, .18, .16, false);
function arm(s) {
  const sh = new THREE.Group(); W.spine.add(sh); sh.position.set(s * .27, .5, 0);
  mesh(cyl(.06, .055, .2), shirt, sh, 0, -.14, 0);
  const el = new THREE.Group(); sh.add(el); el.position.y = -.3;
  mesh(cyl(.052, .046, .18), shirt, el, 0, -.12, 0);
  const hand = mesh(new THREE.SphereGeometry(.052, 12, 10), skin, el, 0, -.28, 0);
  return { sh, el, hand };
}
function leg(s) {
  const hip = new THREE.Group(); W.pelvis.add(hip); hip.position.set(s * .1, -.04, 0);
  mesh(cyl(.075, .068, .32), pants, hip, 0, -.22, 0);
  const kn = new THREE.Group(); hip.add(kn); kn.position.y = -.44;
  mesh(cyl(.064, .056, .3), pants, kn, 0, -.2, 0);
  mesh(new THREE.BoxGeometry(.11, .07, .22), shoe, kn, 0, -.43, .04);
  return { hip, kn };
}
W.L = arm(1); W.R = arm(-1); W.LL = leg(1); W.LR = leg(-1);
W.root.traverse(o => { if (o.isMesh) o.userData.worker = 1; });
dressRig('models/worker.glb', { pelvis: [W.pelvis], spine: [W.spine], head: [W.head], sh: [W.L.sh, W.R.sh], el: [W.L.el, W.R.el], hip: [W.LL.hip, W.LR.hip], kn: [W.LL.kn, W.LR.kn] }, { shirt, pants, skin, hair: hairM, shoe, dark },
  [W.pelvis.children[0], W.pelvis.children[1], W.spine.children[0], hair, ...W.head.children.filter(c => c.material === skin), ...[W.L, W.R].map(a => [a.sh.children[0], a.el.children[0]]).flat(), ...[W.LL, W.LR].map(l => [l.hip.children[0], l.kn.children[0], l.kn.children[1]]).flat()], { worker: 1 },
  ms => { const h = ms.find(o => o.name.startsWith('head__skin')); if (h) { W.mz = [surfZ(h, 0, .13, .148) + .006, surfZ(h, 0, .145, .148) + .006]; mouth.position.z = W.mz[0]; } }, W.root); // the frown/smile sits ON the sculpted face
Object.assign(W, { x: SEAT[0], z: SEAT[1], yaw: Math.PI, yawT: Math.PI, state: 'sit', arms: null, carry: false, walking: false, ph: 0 });
const cur = { py: .55, sp: .04, hx: 0, hy: 0, hz: 0, lx: -.6, ly: 0, lz: .05, lex: -.9, rx: -.6, rz: -.05, rex: -.9, hl: -1.5, hr: -1.5, kl: 1.5, kr: 1.5 };
let idleVar = 'type', idleT = 0, idleN = 0;
const IDLE = ['type', 'coffee', 'hair', 'type', 'slam', 'phone', 'type', 'stare', 'coffee', 'facepalm', 'type', 'shake', 'type', 'phone', 'mutter', 'stretch'];
const IDLE_SAY = {
  hair: ['으아아 💢', '이게 왜 안 돼?!', '머리 터지겠다 🤯', '누가 이 파일 만들었어… 아 나구나'],
  slam: ['왜 안 되는 거야!', '컴퓨터야 제발… 🙏', '또 멈췄어?!', '저장… 저장 눌렀었나?!'],
  facepalm: ['하… 😩', '저장을 안 했어…', '다 날아갔다… 😱', '내가 이러려고 취업했나…'],
  shake: ['#REF!?', '수식이 왜 이래…', 'VLOOKUP 너 이 자식…', '숫자가 안 맞아… 왜…'],
  stretch: ['기지개~ 🙆', '허리야… 😣', '거북목 되겠다 🐢'],
  coffee: ['☕ 후루룩…', '카페인 충전 중…', '커피 없으면 못 살아 ☕'],
  phone: ['(5분만 쉬자…) 📱', '오 이거 웃기네 ㅋㅋㅋ', '주식… 또 파랗네 📉', '배달앱 구경만 하는 중 🍗', '(누가 보면 안 되는데…)', '퇴근까지 몇 시간이더라…', '단톡방 폭발했네 💬'],
  stare: ['……(멍)', '나 지금 뭐 하고 있었지?', '(모니터를 멍하니 본다)', '이번 주 왜 이렇게 길어…'],
  mutter: ['야근 각이다…', '이 메일 답장해야 되는데…', '회의는 왜 회의를 위한 회의를…', '집에 가고 싶다… 🏠'],
};
// sip timeline (s): reach .9 | grip .3 | lift 1.0 | drink 1.4 | lower 1.0 | let go .3 | arm back .8
const sm = x => { x = Math.min(1, Math.max(0, x)); return x * x * (3 - 2 * x); };
const CUP_END = 5.8;
function cupPhase(t) {
  const a = t < 4.9 ? sm(t / .9) : 1 - sm((t - 4.9) / .8);
  const b = t < 3.6 ? sm((t - 1.2) / 1.0) : 1 - sm((t - 3.6) / 1.0);
  const k = t < 4.6 ? sm((t - .9) / .3) : 1 - sm((t - 4.6) / .3);
  const tilt = .85 * sm((t - 1.75) / .45) * (1 - sm((t - 3.55) / .4)) + (t > 2.3 && t < 3.5 ? Math.sin((t - 2.3) * 6) * .05 : 0);
  return { a, b, k, tilt };
}
const idleLine = v => { const a = IDLE_SAY[v]; return Array.isArray(a) ? a[Math.floor(Math.random() * a.length)] : a; };
function poseTarget(t) {
  const P = { py: .92, sp: 0, hx: 0, hy: 0, hz: 0, lx: .05, ly: 0, lz: .06, lex: -.12, rx: .05, ry: 0, rz: -.06, rex: -.12, hl: 0, hr: 0, kl: 0, kr: 0 };
  if (W.state === 'sit') {
    Object.assign(P, { py: .55, sp: .04, hl: -1.5, hr: -1.5, kl: 1.5, kr: 1.5, lx: -.6, rx: -.6, lex: -.9, rex: -.9 });
    const lt = idleT;
    if (W.sitAct === 'eat' || W.sitAct === 'eatphone' || W.sitAct === 'sigh') { const b = Math.max(0, Math.sin(t * 2.3));
      if (W.sitAct === 'eat') Object.assign(P, { lx: -.7, lex: -.8, rx: -1.0 - b * 1.05, rex: -1.1 - b * 1.0, rz: .1, hx: .18 - b * .12, sp: .12 });
      else if (W.sitAct === 'eatphone') Object.assign(P, { lx: -.52, ly: -.8, lz: -.014, lex: -1.676, rx: -.52, ry: .8, rz: .014, rex: -1.676, hx: .42, sp: .06 });
      else Object.assign(P, { sp: -.12, hx: -.2, lx: -.4, rx: -.4, lex: -.5, rex: -.5 }); }
    else if (idleVar === 'phone') Object.assign(P, { lx: -.52, ly: -.8, lz: -.014, lex: -1.676, rx: -.52, ry: .8, rz: .014, rex: -1.676, hx: .42, sp: -.04 });
    else if (idleVar === 'stare') Object.assign(P, { sp: -.05, hx: -.05, lex: -1.0, rex: -1.0, hy: Math.sin(t * .4) * .05 });
    else if (idleVar === 'mutter') { P.lex += Math.sin(t * 31) * .06; P.rex += Math.sin(t * 27 + 1) * .06; P.hx = .05; P.hy = Math.sin(t * 2.5) * .12; }
    else if (idleVar === 'type') { P.lex += Math.sin(t * 31) * .09; P.rex += Math.sin(t * 27 + 1) * .09; P.hx = .05 + Math.sin(t * 1.3) * .03; P.hy = Math.sin(t * .7) * .06; }
    else if (idleVar === 'hair') { Object.assign(P, { lx: -2.75, rx: -2.75, lz: .45, rz: -.45, lex: -1.7 + Math.sin(t * 18) * .25, rex: -1.7 + Math.sin(t * 18 + 1.5) * .25, hx: .25, sp: .15 }); }
    else if (idleVar === 'slam') { const k = (lt * 1.6) % 1; const up = k < .6; P.lx = P.rx = up ? -1.5 : -.55; P.lex = P.rex = up ? -1.4 : -.7; P.sp = up ? -.05 : .2; P.hx = up ? -.15 : .25; }
    else if (idleVar === 'facepalm') { Object.assign(P, { rx: -2.15, rex: -2.05, rz: .25, hx: .4, sp: .18 }); P.lex += Math.sin(t * 30) * .05; }
    else if (idleVar === 'coffee' && coffee > 0) { const c = cupPhase(idleT), m = (x, y, z) => x + (y - x) * c.a + (z - y) * c.b;
      Object.assign(P, { rx: m(P.rx, -1.2, -1.65), rz: m(P.rz, -.05, 1.1), rex: m(P.rex, -.45, -1.55), sp: m(P.sp, .32, .02), hx: m(P.hx, .35, -.22) - c.tilt * .12 }); }
    else if (idleVar === 'shake') { P.hy = Math.sin(t * 16) * .38; P.hx = .1; }
    else if (idleVar === 'stretch') { Object.assign(P, { lx: -3.0, rx: -3.0, lz: .2, rz: -.2, lex: -.2, rex: -.2, sp: -.18, hx: -.3 }); }
  } else {
    if (W.walking) { const s = Math.sin(W.ph); P.hl = s * .55; P.hr = -s * .55; P.kl = Math.max(0, -Math.sin(W.ph)) * .85 + .05; P.kr = Math.max(0, s) * .85 + .05; P.py = .92 - Math.abs(Math.cos(W.ph)) * .025; P.lx = -s * .45; P.rx = s * .45; }
    if (W.carry) Object.assign(P, { lx: -1.0, rx: -1.0, lex: -.85, rex: -.85, lz: -.2, rz: .2 });
    const a = W.arms;
    if (a === 'door') Object.assign(P, { rx: -1.05 + doorPull * .55, rex: -.2, rz: .04 - doorPull * .5, sp: .22, hx: .2 });
    else if (a === 'reach') Object.assign(P, { lx: -1.45, rx: -1.45, lex: -.15, rex: -.15, lz: -.1, rz: .1, sp: .12 });
    else if (a === 'read') Object.assign(P, { lx: -.75, rx: -.75, lex: -.55, rex: -.55, sp: .42, hx: .45, lz: .1, rz: -.1 });
    else if (a === 'scratch') { Object.assign(P, { lx: -.75, lex: -.55, lz: .1, sp: .22, hx: .2, hz: .22, rx: -2.8, rz: -.35, rex: -2.0 + Math.sin(t * 17) * .3 }); }
    else if (a === 'plaster') Object.assign(P, { lx: -2.45, rx: -2.45, lex: -.25, rex: -.25, lz: -.12, rz: .12, sp: -.06, hx: -.25 });
    else if (a === 'mug') Object.assign(P, { rx: -.95, rex: -.85, rz: .08 });
    else if (a === 'pour') Object.assign(P, { rx: -1.25, rex: -.35, rz: .05, sp: .12, hx: .25 });
    else if (a === 'drink') Object.assign(P, { rx: -2.0, rex: -2.15, rz: .12, hx: -.35, sp: -.05 });
    else if (a === 'poke') Object.assign(P, { rx: -1.45, rex: -.25 + Math.sin(t * 14) * .15, rz: .1, hx: .1 });
    else if (a === 'stoop') Object.assign(P, { rx: -1.0, rex: -.2, sp: .75, hx: .3 });
    else if (a === 'crouch') Object.assign(P, { py: .42, hl: -1.65, hr: -1.45, kl: 2.45, kr: 2.2, sp: .6, hx: -.05, lx: -.5, lex: -.9, lz: .2 });
    else if (a === 'wallet') Object.assign(P, { rx: .35, rz: -.22, rex: -.75, hx: .15, hy: -.25 });
    else if (a === 'eat') Object.assign(P, { rx: -2.0, rex: -2.1 + Math.sin(t * 9) * .12, rz: .12, hx: .05 + Math.sin(t * 9) * .04 });
    else if (a === 'shake') Object.assign(P, { lx: -1.5, rx: -1.5, lex: -.1, rex: -.1, sp: .1 + Math.sin(t * 20) * .1 });
    else if (a === 'panic') { Object.assign(P, { lx: -2.7, rx: -2.7, lz: .55, rz: -.55, lex: -.25, rex: -.25, hx: -.3, sp: -.12 }); P.py += Math.abs(Math.sin(t * 13)) * .07; }
    else if (a === 'offer') Object.assign(P, { lx: -1.52, rx: -1.52, lex: -.04, rex: -.04, lz: -.07, rz: .07, sp: .04, hx: -.05 });
    else if (a === 'slap') Object.assign(P, { lx: -2.0, rx: -2.0, lex: -.05, rex: -.05, lz: -.12, rz: .12, sp: .05, hx: -.15 });
    else if (a === 'phone') Object.assign(P, { lx: -.52, ly: -.8, lz: -.014, lex: -1.676, rx: -.52, ry: .8, rz: .014, rex: -1.676, hx: .45 });
    else if (a === 'tap') Object.assign(P, { rx: -1.3, rex: -.3 + Math.abs(Math.sin(t * 9)) * .25, rz: -.15, sp: .25, hx: .3 });
    else if (a === 'laugh') Object.assign(P, { sp: -.12 + Math.sin(t * 18) * .06, hx: -.3, lx: -.6, lex: -1.3, rx: -.6, rex: -1.3 });
    else if (a === 'point') Object.assign(P, { rx: -1.5, rex: -.1, rz: -.1, hx: .05 });
    else if (a === 'scold') Object.assign(P, { lx: -1.0, lex: -1.9, lz: .55, rx: -1.0 + Math.sin(t * 7) * .25, rex: -1.4, rz: -.2, hx: .1, sp: .08 });
    else if (a === 'rps') Object.assign(P, { rx: -1.35 + (W.rpsShake ? Math.sin(t * 16) * .35 : 0), rex: -.35, rz: .05 });
    else if (a === 'cheer') Object.assign(P, { lx: -2.9, rx: -2.9, lz: .3, rz: -.3, lex: -.1, rex: -.1, hx: -.25 });
    else if (a === 'facepalm') Object.assign(P, { rx: -2.15, rex: -2.05, rz: .25, hx: .4, sp: .18 });
  }
  if (ONE.look >= 0 && W.state === 'sit' && !W.call) { const a = TH(ONE.look), rel = Math.atan2(Math.sin(a) * AP - W.x, Math.cos(a) * AP - W.z) - W.yaw; P.hy = clamp(Math.atan2(Math.sin(rel), Math.cos(rel)), -1.2, 1.2); P.hx = -.08; }
  if (W.call) callPose(P, t);
  return P;
}
// ---- arms never pass through the torso: push shoulder/elbow angles out of the chest box (spine space) ----
const _mS = new THREE.Matrix4(), _mE = new THREE.Matrix4(), _aq = new THREE.Quaternion(), _ae = new THREE.Euler(), _ap = new THREE.Vector3(), _one = new THREE.Vector3(1, 1, 1), _elp = new THREE.Vector3(0, -.3, 0);
const ARM_R = .052;
function armPen(arm, x, y, z, e, B) {
  _mS.compose(arm.sh.position, _aq.setFromEuler(_ae.set(x, y, z)), _one);
  _mE.compose(_elp, _aq.setFromEuler(_ae.set(e, 0, 0)), _one).premultiply(_mS);
  let f = 0;
  for (let i = 0; i < 12; i++) {
    const up = i < 5, k = up ? .1 + i * .05 : (i - 5) * .046;
    _ap.set(0, -k, 0).applyMatrix4(up ? _mS : _mE);
    const d = Math.min(B[0] + ARM_R - Math.abs(_ap.x), _ap.y - B[1] + ARM_R, B[2] + ARM_R - _ap.y, B[3] + ARM_R - Math.abs(_ap.z));
    if (d > 0) f += d * d;
  }
  return f;
}
function unclip(arm, c, kx, kz, ke, ky, B) {
  if (c[kx] == null) return;
  let x = c[kx], z = c[kz], e = c[ke]; const y = ky ? c[ky] || 0 : 0, h = .015;
  for (let it = 0; it < 8; it++) {
    const f = armPen(arm, x, y, z, e, B); if (f < 1e-7) break;
    const gx = (armPen(arm, x + h, y, z, e, B) - f) / h, gz = (armPen(arm, x, y, z + h, e, B) - f) / h, ge = (armPen(arm, x, y, z, e + h, B) - f) / h;
    const g2 = gx * gx + gz * gz + ge * ge; if (g2 < 1e-12) break;
    let st = 1.6 * f / g2; const n = st * Math.sqrt(g2); if (n > .18) st *= .18 / n;
    x -= gx * st; z -= gz * st; e = Math.min(0, e - ge * st);
  }
  c[kx] = x; c[kz] = z; c[ke] = e;
}
const W_BOX = [.21, .02, .56, .12], I_BOX = [.205, .02, .54, .125];

// worker's right arm reaching a world point (coordinate descent, like the intern's iIK); wIK.k blends the pose to it
const wIK = { k: 0, target: new THREE.Vector3(), sol: [-1.3, 0, .1, -.4] }, _wv = new THREE.Vector3(), _wv2 = new THREE.Vector3();
const W_LIM = [[-3.1, .6], [-1.5, 1.5], [-.8, 1.3], [-2.65, 0]], W_SEEDS = [[-1.2, 0, .1, -1.5], [-.8, .35, .2, -1.2], [-1.6, -.2, 0, -.9], [-.4, .2, .3, -1.8], [-1.0, .25, .15, -2.3], [-1.5, .45, .25, -2.1], [-.6, .1, .35, -2.5], [-2, 1.4, -.2, -1.45], [-1.7, 1.2, 0, -1.9], [-2.3, 1.45, -.4, -1.1], [-1.4, 1.0, .2, -2.2]]; /* the last seven: hand to the face (the shoulder must twist far in) */
function wArmIK() {
  const R = W.R, base = [R.sh.rotation.x, R.sh.rotation.y, R.sh.rotation.z, R.el.rotation.x], q = wIK.sol;
  const set = a => { R.sh.rotation.set(a[0], a[1], a[2]); R.el.rotation.x = a[3]; R.sh.updateMatrixWorld(true); };
  const cost = () => { R.hand.getWorldPosition(_wv); return _wv.distanceToSquared(wIK.target) + 2e-4 * q[1] * q[1]; };
  W.root.updateMatrixWorld(true);
  const solve = (s, n) => { q.splice(0, 4, ...s); set(q); let c = cost(), st = .3; for (let it = 0; it < n; it++) { for (let j = 0; j < 4; j++) for (const d of [st, -st]) { const o = q[j]; q[j] = clamp(o + d, W_LIM[j][0], W_LIM[j][1]); set(q); const c2 = cost(); if (c2 < c) c = c2; else q[j] = o; } st *= .62; } return c; };
  let bc = solve(q.slice(), 14), best = q.slice(); /* copy after the solve: the warm result itself */
  if (bc > 4e-4) for (const s of W_SEEDS) { const c = solve(s, 16); if (c < bc) { bc = c; best = q.slice(); } } /* a straight arm is a local minimum when the target is close: try bent-elbow starts */
  q.splice(0, 4, ...best);
  set(base.map((b, i) => lerp(b, q[i], wIK.k)));
}
function applyPose(dt, t) {
  const P = poseTarget(t), k = REDUCE ? 1 : 1 - Math.exp(-dt * (W.walking ? 18 : 10));
  for (const key in P) cur[key] = cur[key] == null ? P[key] : lerp(cur[key], P[key], k);
  W.pelvis.position.y = cur.py; W.spine.rotation.x = cur.sp; W.head.rotation.set(cur.hx, cur.hy, cur.hz);
  unclip(W.L, cur, 'lx', 'lz', 'lex', 'ly', W_BOX); unclip(W.R, cur, 'rx', 'rz', 'rex', 'ry', W_BOX);
  W.L.sh.rotation.set(cur.lx, cur.ly, cur.lz); W.L.el.rotation.x = cur.lex; W.R.sh.rotation.set(cur.rx, cur.ry || 0, cur.rz); W.R.el.rotation.x = cur.rex;
  W.LL.hip.rotation.x = cur.hl; W.LR.hip.rotation.x = cur.hr; W.LL.kn.rotation.x = cur.kl; W.LR.kn.rotation.x = cur.kr;
  let dy = W.yawT - W.yaw; dy = Math.atan2(Math.sin(dy), Math.cos(dy)); W.yaw += dy * (REDUCE ? 1 : 1 - Math.exp(-dt * 9));
  if (W.tie) { const sw = W.walking ? Math.sin(W.ph * 2) * (W.run ? .09 : .045) : 0; W.tie.rotation.z += (sw - W.tie.rotation.z) * Math.min(1, dt * 10); } /* the tie swings a little as he walks */
  W.root.position.set(W.x, 0, W.z); W.root.rotation.y = W.yaw; W.root.visible = !W.out;
  { const B = BITE.W, spoon = W.sitAct === 'eat' && meal.stage === 'table' && bento.visible && W.state === 'sit' && !heldR, on = spoon || !!(heldR && heldR.userData.bite && (W.arms === 'eat' || W.sitAct === 'eat') && heldR.visible);
    if (on && !B.on) B.t0 = t; B.on = on; if (on) B.item = spoon ? wSpoon : heldR;
    if (on || B.k > 0) { B.k = clamp(B.k + (on ? dt * 5 : -dt * 5), 0, 1); if (B.item) biteAim(B, B.item, mouth, W.yaw, wIK, t); wIK.k = B.k; if (!B.k) B.item = null; } }
  { const on = !!(heldR && heldR.userData.sip && W.arms === 'drink' && heldR.visible);
    if (on && !SIP.on) SIP.t0 = t; SIP.on = on; if (on) SIP.item = heldR;
    if (on || SIP.k > 0) { SIP.k = clamp(SIP.k + (on ? dt * 3.5 : -dt * 3.5), 0, 1); if (SIP.item) sipAim(SIP.item, t); wIK.k = SIP.k; if (!SIP.k) SIP.item = null; } }
  if (wIK.k > 0) wArmIK();
  if (vmHolds.size) vmHoldTick('W');
  mouth.rotation.z = W.state === 'sit' && idleVar !== 'stretch' && W.call !== 'love' ? 0 : Math.PI; mouth.position.y = mouth.rotation.z ? .145 : .13; if (W.mz) mouth.position.z = W.mz[mouth.rotation.z ? 1 : 0]; // frown at desk, smile when moving
}
const handsMid = v => { W.L.hand.getWorldPosition(v); W.R.hand.getWorldPosition(tmp2); return v.add(tmp2).multiplyScalar(.5); };
const tmp = new THREE.Vector3(), tmp2 = new THREE.Vector3(), tmp3 = new THREE.Vector3();

/* ---------- animation runtime ---------- */
let SPEED = 1; const anims = [];
const step = (dur, fn) => new Promise(res => { if (REDUCE) { fn(1); res(); return; } anims.push({ t: 0, dur: Math.max(.001, dur), fn, res }); });
const wait = s => step(s, () => { });
function runAnims(dt) { for (let i = anims.length - 1; i >= 0; i--) { const a = anims[i]; a.t += dt * SPEED; const k = Math.min(1, a.t / a.dur); a.fn(k, dt); if (k >= 1) { anims.splice(i, 1); a.res(); } } }
// solid furniture footprints near the walls [xmin, xmax, zmin, zmax]: walks detour around them
// [x0, x1, z0, z1] boxes people walk around (+ the intern's desk)
// every piece of furniture is solid: footprints are measured from the meshes themselves (decor and the crate included) before each walk is planned
const OBST = [], OBST0 = [[-3.95, -3.15, .25, 2.15], [-3.5, -3.1, -.8, -.4], [-3.54, -3.06, -1.94, -1.16], [2.53, 3.77, -.01, .61]];
let PAD = .3;
const _ob = new THREE.Box3();
function solidList() { const L = []; try { L.push(desk, station, coolerG, vendG, coffeeG, tableG, sodaG, intG, plant, crate.g); } catch (e) { }
  try { L.push(bookStand); } catch (e) { }
  try { L.push(dog.bedG); } catch (e) { }
  try { if (tbag && tbag.g.visible && iHeld !== 'tbag' && !intern.walking) L.push(tbag.g); } catch (e) { } /* the tomato bag on the floor: the dog and the worker walk around it (she sets it down herself, so not for her walks) */
  try { for (const c of decorG.children) if (c.visible) L.push(c); } catch (e) { }
  try { for (const c of themeG.children) if (c.visible && !c.isPoints) L.push(c); } catch (e) { } return L; }
function refreshObst() {
  OBST.length = 0; OBST.push(...OBST0);
  for (const o of solidList()) { if (!o || !o.visible) continue; o.updateMatrixWorld(true); _ob.setFromObject(o); if (_ob.isEmpty()) continue;
    const h = _ob.max.y - _ob.min.y, sx = _ob.max.x - _ob.min.x, sz = _ob.max.z - _ob.min.z; if ((h < .12 && !o.userData.solid) || sx > 4.5 || sz > 4.5 || _ob.min.y > 1.6) continue; // rugs and anything flat are walkable
    OBST.push([_ob.min.x + .03, _ob.max.x - .03, _ob.min.z + .03, _ob.max.z - .03]); }
}
// DYN: the other person, as a box, while a walk is being planned (nobody walks through anybody)
let DYN = [];
const inBox = (o, x, z) => x > o[0] - PAD && x < o[1] + PAD && z > o[2] - PAD && z < o[3] + PAD;
const blockedAt = (x, z) => OBST.some(o => inBox(o, x, z)) || DYN.some(b => inBox(b, x, z));
const personBox = (x, z, r) => [x - r, x + r, z - r, z + r];
function internBox() { try { return intern.here && !intern.gone && !intern.out ? personBox(intern.x, intern.z, intern.state === 'sit' ? .3 : .2) : null; } catch (e) { return null; } }
function workerBox() { return W.out ? null : personBox(W.x, W.z, W.state === 'sit' || W.state === 'lie' ? .3 : .2); }
function segClear(a, b) { const n = Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / .04); for (let i = 1; i < n; i++) { const t = i / n; if (blockedAt(a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t)) return false; } return true; }
function freeNear(p) { if (!blockedAt(p[0], p[1])) return p; for (let r = .05; r < 1.6; r += .05) for (let i = 0; i < 24; i++) { const t = i / 24 * Math.PI * 2, q = [p[0] + Math.sin(t) * r, p[1] + Math.cos(t) * r]; if (!blockedAt(q[0], q[1])) return q; } return p; }
function plan(a0, b0) {
  if (segClear(a0, b0) && !blockedAt(a0[0], a0[1]) && !blockedAt(b0[0], b0[1])) return [b0];
  const a = freeNear(a0), b = freeNear(b0), pre = a !== a0 ? [a] : [], post = b !== b0 ? [b0] : [];
  if (blockedAt(a[0], a[1]) || blockedAt(b[0], b[1])) return [b0];
  if (segClear(a, b)) return [...pre, b, ...post];
  const P = PAD + .08, nodes = [a, b];
  for (const o of OBST.concat(DYN)) for (const x of [o[0] - P, o[1] + P]) for (const z of [o[2] - P, o[3] + P]) if (!blockedAt(x, z)) nodes.push([x, z]);
  const n = nodes.length, dist = Array(n).fill(Infinity), prev = Array(n).fill(-1), done = Array(n).fill(false); dist[0] = 0;
  for (;;) {
    let u = -1; for (let i = 0; i < n; i++) if (!done[i] && dist[i] < Infinity && (u < 0 || dist[i] < dist[u])) u = i;
    if (u < 0 || u === 1) break; done[u] = true;
    for (let v = 0; v < n; v++) if (!done[v] && segClear(nodes[u], nodes[v])) { const d = dist[u] + Math.hypot(nodes[v][0] - nodes[u][0], nodes[v][1] - nodes[u][1]); if (d < dist[v]) { dist[v] = d; prev[v] = u; } }
  }
  if (prev[1] < 0) return [...pre, b, ...post];
  const out = []; for (let v = 1; v !== 0; v = prev[v]) out.unshift(nodes[v]); return [...pre, ...out, ...post];
}
const planAll = (from, pts) => { const out = []; let c = from; for (const p of pts) { out.push(...plan(c, p)); c = p; } return out; };
async function walk(pts) {
  W.walking = true; refreshObst(); DYN = [internBox(), dogBox()].filter(Boolean); try { pts = planAll([W.x, W.z], pts); } finally { DYN = []; }
  for (const [x, z] of pts) {
    const x0 = W.x, z0 = W.z, d = Math.hypot(x - x0, z - z0); if (d < .02) continue;
    W.yawT = Math.atan2(x - x0, z - z0);
    await step(d / (W.run ? 3.4 : 1.55), (k, dt) => { W.x = lerp(x0, x, k); W.z = lerp(z0, z, k); W.ph += (dt || .016) * (W.run ? 16 : 9) * SPEED; });
  }
  W.walking = false;
}
const angOf = (x, z) => Math.atan2(x, z);
function route(from, to) {
  let a = angOf(...from), b = angOf(...to), d = Math.atan2(Math.sin(b - a), Math.cos(b - a)); const n = Math.max(1, Math.ceil(Math.abs(d) / .35)), out = [];
  for (let i = 0; i <= n; i++) { const t = a + d * i / n; out.push([Math.sin(t) * RING, Math.cos(t) * RING]); }
  out.push(to); return out;
}
let sayT = 0, sayTxt = '', bubW = null;
function say(t, dur = 1.4) { sayTxt = t; sayT = dur; bWork.textContent = t; }

/* ---------- sound (alarm on by default; everything else follows the sound setting) ---------- */
let ac = null;
const alarmOn = () => A.S.set.alarm !== 0;
function actx() { try { ac = ac || new (window.AudioContext || window.webkitAudioContext)(); if (ac.state === 'suspended') ac.resume(); return ac; } catch (e) { return null; } }
function beep(f, d, v = .06, type = 'sine', delay = 0) { const c = actx(); if (!c) return; const t = c.currentTime + delay, o = c.createOscillator(), g = c.createGain(); o.type = type; o.frequency.value = f;
  g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + .01); g.gain.exponentialRampToValueAtTime(.0001, t + d); o.connect(g).connect(c.destination); o.start(t); o.stop(t + d + .05); }
// a small bell: a bright partial over a soft fundamental, long gentle decay
function ting() { if (!alarmOn()) return; const c = actx(); if (!c) return; const t = c.currentTime + .02;
  for (const [f, v, d] of [[1975, .05, 1.8], [4950, .012, .7], [2963, .008, 1.1]]) { const o = c.createOscillator(), g = c.createGain(); o.type = 'sine'; o.frequency.value = f;
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + .006); g.gain.exponentialRampToValueAtTime(.0001, t + d); o.connect(g).connect(c.destination); o.start(t); o.stop(t + d + .05); } }
function noise(d, f0, f1, v = .12, delay = 0) { const c = actx(); if (!c) return; const t = c.currentTime + delay, len = Math.ceil(c.sampleRate * d), b = c.createBuffer(1, len, c.sampleRate), ch = b.getChannelData(0);
  for (let i = 0; i < len; i++) ch[i] = Math.random() * 2 - 1; const s = c.createBufferSource(); s.buffer = b; const fl = c.createBiquadFilter(); fl.type = 'bandpass'; fl.Q.value = 1.2;
  fl.frequency.setValueAtTime(f0, t); fl.frequency.exponentialRampToValueAtTime(f1, t + d); const g = c.createGain(); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + d * .3); g.gain.exponentialRampToValueAtTime(.0001, t + d);
  s.connect(fl).connect(g).connect(c.destination); s.start(t); s.stop(t + d); }
const sfx = {
  whoosh: () => alarmOn() && noise(1.1, 300, 2400, .1),
  thunk: () => alarmOn() && (beep(110, .25, .14, 'triangle'), noise(.12, 900, 300, .1)),
  alarm: () => { if (!alarmOn()) return; for (let i = 0; i < 6; i++) { beep(1318, .13, .07, 'square', i * .16); beep(1568, .13, .05, 'square', i * .16 + .08); } },
  pop: () => alarmOn() && beep(660, .12, .05, 'sine'),
  glug: () => { if (!alarmOn()) return; for (let i = 0; i < 6; i++) beep(180 + Math.random() * 120, .09, .06, 'sine', i * .22); },
  coin: () => { if (!alarmOn()) return; beep(1250, .08, .05, 'square'); beep(1650, .12, .04, 'square', .09); },
  ring: () => { if (!alarmOn()) return; for (let i = 0; i < 2; i++) for (let j = 0; j < 12; j++) { beep(440, .045, .045, 'sine', i * 1.1 + j * .05); beep(480, .045, .035, 'sine', i * 1.1 + j * .05); } },
  slap: () => alarmOn() && (noise(.14, 2200, 600, .2), beep(180, .12, .08, 'triangle')),
};

/* ---------- delivery pipeline ---------- */
const queue = []; let busy = false, tubeBusy = false, wDel = false, iDel = false, pumping = false; const delivered = new Set(A.S.logs.map(l => l.id));
const DESK_P = new THREE.Vector3(-.45, .79, .02);
function enqueue(e) { if (delivered.has(e.id)) return; if (W.out && !iCanDeliver()) A.toast('🚻 직원이 화장실에 갔어요. 금방 와서 붙여 줄게요!'); delivered.add(e.id); pending.add(e.id); const k = A.GOALS.findIndex(g => g.id === e.g); if (k >= 0) drawBoard(k); queue.push(e); nextDelivery(); }
// The worker takes the first capsule; while he's busy with it (or on the phone / in the bathroom) the intern takes the next one;
// after that, whoever is free first. Only one capsule rides the tube at a time.
const wCanDeliver = () => !wDel && !calling && !pomoScene && !introOn && !panicOn && !(away && !night.inBag);
const iCanDeliver = () => !iDel && internFree() && !pomoScene && !introOn && !panicOn && nightPhase() !== 'sleep' && (wDel || calling || W.out);
const ffIdle = () => { if (!queue.length && !wDel && !iDel) { $('#bFF').hidden = true; SPEED = 1; $('#bFF').textContent = '⏩ 빨리 감기'; } };
async function nextDelivery() {
  if (pumping) return; pumping = true;
  try {
    while (queue.length) {
      busy = true; $('#bFF').hidden = REDUCE;
      if (tubeBusy) { await new Promise(r => setTimeout(r, 300)); continue; }
      const who = wCanDeliver() ? 'W' : iCanDeliver() ? 'I' : null;
      if (!who) { await new Promise(r => setTimeout(r, 400)); continue; }
      const e = queue.shift(); if (!e) continue;
      tubeBusy = true;
      if (who === 'W') { wDel = true; deliver(e).catch(err => { console.error(err); pending.delete(e.id); resetProps(); if (cap.visible) { cap.visible = false; tubeBusy = false; } }).finally(() => { wDel = false; busy = queue.length > 0; if (!busy) ffIdle(); nextDelivery(); }); }
      else { iDel = true; internDeliver(e).catch(err => { console.error(err); pending.delete(e.id); resetIProps(); if (cap.visible) { cap.visible = false; tubeBusy = false; } }).finally(() => { iDel = false; ffIdle(); nextDelivery(); }); }
      await new Promise(r => setTimeout(r, 300));
    }
  } finally { pumping = false; }
  busy = wDel; ffIdle();
}
// the capsule's ride down the tube (shared by both handlers)
async function dropCapsule() {
  setCapU(1); cap.visible = true; capLid.rotation.z = 0; sfx.whoosh();
  let lastU = 1, spin = 0;
  await step(cine.mode === 'pov' ? 3.9 : cine.mode ? 3.3 : 1.9, (k, dt) => { const u = 1 - chuteS(k), v = Math.abs(lastU - u) / Math.max(1e-3, dt || .016);
    for (const r of RINGS) if (lastU > r && u <= r && alarmOn()) beep(2200 + r * 900, .03, .018, 'square');
    spin += v * (dt || .016) * 40; cine.u = u; cine.k = k; cine.v = v; setCapU(u, spin, Math.min(.03, v * .012)); lastU = u; });
  sfx.thunk(); A.haptic(25);
  await step(.45, k => { setCapU(0, spin); cap.position.y += Math.abs(Math.sin(k * Math.PI * 2.2)) * (1 - k) * .09; });
}
// empty capsule back up the tube; frees the tube for the next one
function sendCapUp() { sfx.whoosh(); return step(1.0, u => setCapU(ease(u))).then(() => { cap.visible = false; tubeBusy = false; nextDelivery(); }); }
function resetProps() { if (!iDel) { cap.visible = false; hatch.rotation.y = 0; capLid.rotation.z = 0; } rolled.visible = false; notePlane.visible = false; W.arms = null; W.carry = false; held = null;
  if (W.state !== 'sit') { W.x = SEAT[0]; W.z = SEAT[1]; W.yawT = W.yaw = Math.PI; W.state = 'sit'; } walls.forEach(w => drawBoard(w.k)); }
let held = null; // 'cap' | 'scroll'
let doorPull = 0; // 0 = hand on the closed door's handle, 1 = door swung open (arm follows it)
const doorOpen = async (pose, on) => { await step(.55, u => { const q = ease(u); hatch.rotation.y = -1.8 * (on ? q : 1 - q); doorPull = on ? q : 1 - q; }); };
const click = () => alarmOn() && (beep(900, .04, .05, 'square'), beep(500, .05, .04, 'square', .05));
let alarmT = 0;
async function deliver(e) {
  const k = A.GOALS.findIndex(g => g.id === e.g), g = A.GOALS[k];
  const tex = noteTexture(e, g); notePlane.material.map = tex; notePlane.material.needsUpdate = true;
  // capsule drops down the tube
  startCine(REDUCE ? null : cine.force || ['follow', 'pov', 'track'][cineN++ % 3]);
  await dropCapsule();
  cine.stage = 'arrive';
  sfx.alarm(); alarmT = 1.8; say('…응? 🔔', 1.2);
  if (night.inBag) { await wait(.6); say('앗, 두루마리다! 🙀 (꼼지락꼼지락)', 1.8); await crawlOut(); }
  await wait(.7);
  W.state = 'stand'; await wait(.55);
  await walk([REACH]); W.yawT = Math.PI; await wait(.25);
  // hand on the handle, swing the station door open
  doorPull = 0; W.arms = 'door'; await wait(.35); click(); await doorOpen('door', true); alarmT = 0;
  W.arms = 'reach'; await wait(.3);
  cine.stage = 'hands';
  const p0 = cap.position.clone(), q0 = cap.quaternion.clone(), q1 = new THREE.Quaternion().setFromUnitVectors(Y, X);
  await step(.45, u => { handsMid(tmp); cap.position.lerpVectors(p0, tmp, ease(u)); cap.quaternion.slerpQuaternions(q0, q1, u); });
  held = 'cap'; W.arms = null; W.carry = true; await wait(.25);
  await step(.35, u => capLid.rotation.z = -2.2 * ease(u)); sfx.pop();
  // scroll out, set it on top of the station for a moment
  rolled.visible = true; handsMid(rolled.position); rolled.rotation.y = W.yaw;
  { const r0 = rolled.position.clone(); await step(.35, u => rolled.position.lerpVectors(r0, STATION_TOP, ease(u))); }
  await step(.25, u => capLid.rotation.z = -2.2 * (1 - ease(u)));
  // empty capsule back in through the door, close it
  W.carry = false; W.arms = 'reach'; await wait(.3); held = null;
  { const p1 = cap.position.clone(), q2 = cap.quaternion.clone(), base = tubeCurve.getPointAt(0), qB = new THREE.Quaternion().setFromUnitVectors(Y, tubeCurve.getTangentAt(0));
    await step(.45, u => { cap.position.lerpVectors(p1, base, ease(u)); cap.quaternion.slerpQuaternions(q2, qB, ease(u)); }); }
  doorPull = 1; W.arms = 'door'; await wait(.2); await doorOpen('door', false); sfx.thunk(); W.arms = null;
  if (cine.mode === 'follow' || cine.mode === 'track') endCine(); else if (cine.mode === 'pov') cine.stage = 'desk';
  sendCapUp();
  // pick the scroll up again
  W.arms = 'reach'; await wait(.3); held = 'scroll'; W.arms = null; W.carry = true; await wait(.2);
  // to the desk: plop + read
  await walk([HUB]); W.carry = false; W.yawT = Math.PI; await wait(.15);
  held = null; const r0 = rolled.position.clone(); await step(.3, u => rolled.position.lerpVectors(r0, DESK_P, ease(u)));
  rolled.visible = false; notePlane.visible = true; notePlane.position.copy(DESK_P).y += .004; notePlane.rotation.set(-Math.PI / 2, 0, 0); notePlane.scale.set(.42, .001, 1);
  sfx.pop(); await step(.35, u => notePlane.scale.set(.42, Math.max(.001, .42 * ease(u)), 1));
  W.arms = 'read'; say('📜 어디 보자…', 1.4); await wait(1.5); endCine();
  W.arms = 'scratch'; say('흠… 🤔', 1.6); await wait(1.7);
  W.arms = 'read'; say(['아하! 💡', '오, 제법인데? 👍', `${g.e} ${g.n} 벽이군!`][hash(e.id) % 3], 1.1); await wait(.9);
  // roll it up and carry to the wall
  notePlane.visible = false; rolled.visible = true; held = 'scroll'; W.arms = null; W.carry = true;
  if (performance.now() - lastUser > 2500 && mode === 'over') { cam.tphi = TH(k) + Math.PI; }
  const T = [Math.sin(TH(k)) * (AP - .85), Math.cos(TH(k)) * (AP - .85)];
  await walk(route(HUB, T)); W.yawT = TH(k); await wait(.3);
  const exists = A.S.logs.some(l => l.id === e.id);
  if (!exists) { say('앗, 취소됐네 🙃', 1.4); rolled.visible = false; held = null; pending.delete(e.id); await wait(1.2); }
  else {
    W.arms = 'plaster'; await wait(.45);
    held = null; rolled.visible = false;
    // slot for this note
    pending.delete(e.id); const si = slotIndexOf(k, e);
    const s = slotRect(clamp(si, 0, PER - 1)); pending.add(e.id);
    // board-space → world, computed without the wall's cutaway scale
    const target = new THREE.Vector3(-(s.cx / BCW - .5) * BW, BY + (.5 - s.cy / BCH) * BH, -.235).applyAxisAngle(Y, TH(k)).add(walls[k].grp.position);
    const qT = new THREE.Quaternion().setFromAxisAngle(Y, TH(k) + Math.PI).multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 0, 1), -slotRot(e)));
    handsMid(tmp3); notePlane.visible = true; notePlane.scale.set(.5, .5, 1); notePlane.position.copy(tmp3); notePlane.quaternion.copy(qT);
    const from = tmp3.clone();
    await step(.32, u => { const q = ease(u); notePlane.position.lerpVectors(from, target, q); const s2 = lerp(.5, 1, q); notePlane.scale.set(s2, s2, 1); });
    W.arms = 'slap'; sfx.slap(); A.haptic(14);
    pending.delete(e.id); drawBoard(k); notePlane.visible = false; walls[k].flash = 1; holos[k] && holos[k].cheer();
    const lb = labelEls[k]; lb.classList.remove('flash'); void lb.offsetWidth; lb.classList.add('flash');
    say('📌 붙였다!', 1.1); await wait(.55);
    if (wallOpen === k) renderWall(k);
  }
  W.arms = null; W.carry = false; await wait(.25);
  if (meal.stage === 'table' && bento.visible && mealPhase() && !queue.length) { // back to the unfinished meal
    say(['자, 밥 마저 먹으러 가자 🍱', '밥 식기 전에! 🏃', '다 붙였다~ 이제 밥!! 🥄'][Math.floor(Math.random() * 3)], 1.6);
    await walk(route(T, HUB).concat([BREAK_WP, COFFEE_AT, TABLE_SEAT])); W.yawT = Math.PI; await wait(.25);
    W.state = 'sit'; meal.resume = true; idleVar = 'type'; idleT = 0; await wait(.3); return;
  }
  await walk(route(T, HUB).concat([SEAT])); W.yawT = Math.PI; await wait(.2);
  W.state = 'sit'; idleVar = 'type'; idleT = 0; await wait(.5);
}

/* ---------- camera ---------- */
const cam = { phi: .62, ph: .9, r: 26, tphi: .62, tph: .86, tr: 26, tgt: new THREE.Vector3(0, .9, 0), ttgt: new THREE.Vector3(0, .9, 0), vphi: 0, off: 0 };
let mode = 'over', wallOpen = -1, lastUser = 0;
const hfov = () => Math.atan(Math.tan(camera.fov * Math.PI / 360) * camera.aspect);
const overR = () => clamp(4.5 / Math.tan(hfov()), 12, 30);
let follow = null; // 'W' | 'I' | 'D': the camera rides with that character until released
const FNAME = { W: '직원', I: '인턴', D: '강아지' };
function followHead(v) { const o = follow === 'W' ? (W.root.visible ? W.head : null) : follow === 'I' ? (I.root.visible ? I.head : null) : follow === 'D' ? (dog.root.visible ? dog.head : null) : null; if (!o) return null; o.getWorldPosition(v); v.y = Math.max(.35, v.y - (follow === 'D' ? .12 : .32)); return v; }
function lockOn(who) { if (wallOpen >= 0) closeWall(true); const was = follow === who; follow = who; mode = 'follow'; if (!was) { if (who === 'D') { cam.tr = clamp(1.25 / Math.tan(hfov()), 2.3, 3.6); cam.tph = 1.16; cam.tphi = dog.yaw + .55; } else { cam.tr = clamp(2.4 / Math.tan(hfov()), 4.2, 8); cam.tph = 1.08; } } /* the puppy is small: come close enough to see its face */ fchip.hidden = false; fchip.querySelector('b').textContent = FNAME[who]; fchip.setAttribute('aria-label', `${FNAME[who]} 따라가기 끄기`); A.haptic(6); }
function unFollow() { if (!follow) return; follow = null; fchip.hidden = true; if (mode === 'follow') { mode = 'over'; cam.tph = .9; cam.tr = overR(); cam.ttgt.set(0, .9, 0); } }
function resetCam() { follow = null; fchip.hidden = true; mode = 'over'; cam.tph = .9; cam.tr = overR(); cam.ttgt.set(0, .9, 0); A.haptic(5); }
function aimWall(k) { if (follow) { follow = null; fchip.hidden = true; } mode = 'wall'; cam.tphi = TH(k) + Math.PI; cam.tph = 1.38; cam.tr = clamp(3.1 / Math.tan(hfov()), 7.5, 16) ; const d = dirOf(k); cam.ttgt.set(d.x * (AP - .3), BY + .25, d.z * (AP - .3)); }
// delivery cinematics, picked at random per scroll: 'follow' = chase the capsule down the pipe,
// 'pov' = ride inside the capsule, then the worker's face as he takes it out, then the desk as he puts the scroll down
let cineN = Math.floor(Math.random() * 3);
const cine = { mode: null, stage: null, u: 1, k: 0, v: 0, look: new THREE.Vector3(), blend: 0, pos: new THREE.Vector3(), lookEnd: new THREE.Vector3() };
const cp = new THREE.Vector3(), cl = new THREE.Vector3(), UP = new THREE.Vector3(0, 1, 0);
function startCine(m) { if (!m) return; if (wallOpen >= 0) closeWall(true); cine.mode = m; cine.stage = 'tube'; cine.u = 1; cine.k = 0; cine.cut = 0; cine.look.copy(cam.tgt); cine.blend = 0; }
function endCine() { if (!cine.mode) return; cine.mode = null; cine.blend = 1; cine.pos.copy(camera.position); cine.lookEnd.copy(cine.look); }
function fovTick(dt) {
  // near plane: tight only while the camera is inside the pipe / close-ups; far in the overview keeps depth precision (no wall flicker)
  const nearT = cine.mode ? .03 : clamp(camera.position.distanceTo(cam.tgt) * .02, .1, .5);
  if (Math.abs(camera.near - nearT) > .005) { camera.near = nearT; camera.updateProjectionMatrix(); }
  const f = cine.stage === 'tube' ? (cine.mode === 'pov' ? 72 : cine.mode === 'track' && (cine.k || 0) < .42 ? 38 : 50 + Math.min(10, (cine.v || 0) * 2)) : 45; if (Math.abs(camera.fov - f) > .05) { camera.fov = lerp(camera.fov, f, REDUCE ? 1 : 1 - Math.exp(-dt * 4)); camera.updateProjectionMatrix(); } }
function cineCam(dt) {
  let snap = false; const st = cine.stage, pov = cine.mode === 'pov';
  if (st === 'tube') { const p = tubeCurve.getPointAt(cine.u), tn = tubeCurve.getTangentAt(cine.u), kk = cine.k || 0;
    if (pov) { cp.copy(p).addScaledVector(tn, -.2); cl.copy(p).addScaledVector(tn, -1.5); snap = true; }
    else if (cine.mode === 'track') { // crane shot from the ceiling corner, then a side-on dolly down the drop, then low at the hatch
      if (kk < .42) { cp.set(6.2, 6.8, 3.8); cl.copy(p); }
      else if (kk < .8) { cp.set(p.x + 2.3, p.y + .25, p.z + 1.6); cl.copy(p); if (cine.cut !== 1) { cine.cut = 1; snap = true; } }
      else { cp.set(2.7, .45, 1.5); cl.set(1.45, .75 + (p.y - .62) * .4, -.3); if (cine.cut !== 2) { cine.cut = 2; snap = true; } } }
    else { // chase: ride behind and a little above, swinging wide, then drop to a low angle for the landing
      const side = tmp3.crossVectors(tn, UP); if (side.lengthSq() < 1e-4) side.set(1, 0, 0); side.normalize();
      const sw = Math.sin(kk * Math.PI) * .9;
      cp.copy(p).addScaledVector(tn, 1.25 + (cine.v || 0) * .05).addScaledVector(side, .55 + sw).add(tmp2.set(0, .35, 0)); cl.copy(p).addScaledVector(tn, -.7);
      if (kk > .72) { const b = ease((kk - .72) / .28); cp.lerp(tmp2.set(2.9, .55, 1.6), b); cl.lerp(tmp3.set(1.45, .8, -.3), b); } } }
  else if (st === 'arrive') { W.head.getWorldPosition(cl);
    if (cine.mode === 'track') { cp.set(3.3, 1.6, 2.1); cl.lerp(tmp2.set(1.45, .8, -.3), .45); }
    else if (pov) { cp.copy(cap.position).add(tmp2.set(0, .22, .12)); } // peeking out of the open hatch
    else { cp.set(3.7, 2.3, 2.3); cl.lerp(tmp2.set(1.45, .7, -.3), .5); } }
  else if (st === 'hands') { W.head.getWorldPosition(cl);
    if (cine.mode === 'track') { cp.set(2.6, 2.0, 2.3); }
    else if (pov) { cp.set(Math.sin(W.yaw), 0, Math.cos(W.yaw)).multiplyScalar(1.2).add(cl); cp.y += .08; cl.y -= .06; } // the worker's face, from the capsule in his hands
    else cp.set(3.3, 1.7, .5); }
  else if (st === 'desk') { cp.set(-1.05, 1.95, -.95); W.head.getWorldPosition(cl); cl.lerp(DESK_P, .75); }
  else if (st === 'introI') { I.head.getWorldPosition(cl); if (holdWatch) cl.lerp(watch3d.position, .4); cp.set(Math.sin(intern.yaw), 0, Math.cos(intern.yaw)).multiplyScalar(cine.dist || 2.7).add(cl); cp.y += .12; cl.y -= .3; }
  else if (st === 'intro') { W.head.getWorldPosition(cl); cp.set(Math.sin(W.yaw), 0, Math.cos(W.yaw)).multiplyScalar(cine.dist || 3).add(cl); cp.y += .15; cl.y -= .28; } // face to face with the new user
  const k = snap || REDUCE ? 1 : 1 - Math.exp(-dt * (st === 'tube' && cine.mode === 'follow' ? 7 : 5));
  camera.position.lerp(cp, k); cine.look.lerp(cl, k); camera.lookAt(cine.look);
  if (st === 'tube' && pov && !REDUCE) { camera.rotateZ(Math.sin(t * 1.4) * .35); const sh = Math.min(.012, (cine.v || 0) * .004); camera.position.x += (Math.random() - .5) * sh; camera.position.y += (Math.random() - .5) * sh; }
  if (camera.view && camera.view.enabled) camera.clearViewOffset();
}
function updateCam(dt) {
  fovTick(dt);
  if (cine.mode) { cineCam(dt); return; }
  if (cine.peek) { camera.position.set(...cine.peek[0]); camera.lookAt(...cine.peek[1]); return; } // test hook (ROOM.peek)
  const k = REDUCE ? 1 : 1 - Math.exp(-dt * 4.5);
  if (!drag.on) { const f = dt * 60; cam.tphi += cam.vphi * f; cam.vphi *= Math.pow(.9, f); } // swipe inertia per second, not per frame (same glide on 60 and 120 Hz screens)
  if (follow) { if (followHead(tmpF)) cam.ttgt.copy(tmpF); else unFollow(); }
  cam.tph = clamp(cam.tph, .35, 1.42); cam.tr = clamp(cam.tr, follow === 'D' ? 1.5 : follow ? 2.6 : 5, 40);
  let dp = cam.tphi - cam.phi; dp = Math.atan2(Math.sin(dp), Math.cos(dp)); cam.phi += dp * k;
  cam.ph = lerp(cam.ph, cam.tph, k); cam.r = lerp(cam.r, cam.tr, k); cam.tgt.lerp(cam.ttgt, k);
  const s = Math.sin(cam.ph);
  camera.position.set(cam.tgt.x + cam.r * s * Math.sin(cam.phi), cam.tgt.y + cam.r * Math.cos(cam.ph), cam.tgt.z + cam.r * s * Math.cos(cam.phi));
  camera.lookAt(cam.tgt);
  if (cine.blend > 0) { cine.blend = Math.max(0, cine.blend - dt * 1.3); const b = ease(cine.blend); camera.position.lerp(cine.pos, b); tmp2.copy(cam.tgt).lerp(cine.lookEnd, b); camera.lookAt(tmp2); }
  cam.off = lerp(cam.off, wallOpen >= 0 ? .2 : 0, k);
  if (cam.off > .002) camera.setViewOffset(innerWidth, innerHeight, 0, cam.off * innerHeight, innerWidth, innerHeight); else if (camera.view && camera.view.enabled) camera.clearViewOffset();
}

/* ---------- input ---------- */
const tmpF = new THREE.Vector3();
const drag = { on: false, x: 0, y: 0, moved: 0, pts: new Map(), pinch: 0 };
const ray = new THREE.Raycaster(), ndc = new THREE.Vector2();
canvas.addEventListener('pointerdown', e => { try { canvas.setPointerCapture(e.pointerId); } catch (_) { } drag.pts.set(e.pointerId, [e.clientX, e.clientY]); drag.on = true; drag.x = e.clientX; drag.y = e.clientY; drag.moved = 0; $('#menu').hidden = true;
  if (drag.pts.size === 2) { const [a, b] = [...drag.pts.values()]; drag.pinch = Math.hypot(a[0] - b[0], a[1] - b[1]); } });
canvas.addEventListener('pointermove', e => {
  if (!drag.pts.has(e.pointerId)) return; drag.pts.set(e.pointerId, [e.clientX, e.clientY]); lastUser = performance.now();
  if (drag.pts.size === 2) { const [a, b] = [...drag.pts.values()]; const d = Math.hypot(a[0] - b[0], a[1] - b[1]); if (drag.pinch) cam.tr *= drag.pinch / d; drag.pinch = d; drag.moved += 10; return; }
  const dx = e.clientX - drag.x, dy = e.clientY - drag.y; drag.x = e.clientX; drag.y = e.clientY; drag.moved += Math.abs(dx) + Math.abs(dy);
  if (drag.moved > 8 && wallOpen >= 0) closeWall(true);
  cam.tphi -= dx * .007; cam.tph -= dy * .004; cam.vphi = -dx * .004;
});
const up = e => { drag.pts.delete(e.pointerId); if (drag.pts.size) return; drag.on = false; if (drag.moved < 8 && e.type === 'pointerup') pick(e.clientX, e.clientY); };
canvas.addEventListener('pointerup', up); canvas.addEventListener('pointercancel', up);
canvas.addEventListener('wheel', e => { e.preventDefault(); cam.tr *= 1 + Math.sign(e.deltaY) * .08; lastUser = performance.now(); }, { passive: false });
const pickables = walls.flatMap(w => [w.board, w.w]);
function pick(x, y) {
  ndc.set(x / innerWidth * 2 - 1, -(y / innerHeight) * 2 + 1); ray.setFromCamera(ndc, camera);
  { const vis = holos.filter(h => h && h.root.visible); const hh = vis.length && ray.intersectObjects(vis.map(h => h.hit), true).find(x => x.object.type !== 'Points');
    if (hh) { const h = vis.find(v => { for (let o = hh.object; o; o = o.parent) if (o === v.hit) return true; return false; }); if (h) { h.perform(); const k = holos.indexOf(h), pz = ideasFor(A.GOALS[k], A.GOALS).persona; A.toast(`✨ 2027년의 나 · ${pz.name}`); A.haptic(10); return; } } }
  if (ball.state === 'rest' && ray.intersectObject(ball.hit)[0]) { playBall(); return; }
  if (dog.root.visible && ray.intersectObject(dog.root, true)[0]) { lockOn('D'); dogPet(); return; }
  if (I.root.visible && ray.intersectObject(I.root, true)[0]) { lockOn('I'); if (intern.act === 'nap') sayI(['(꾸벅꾸벅…) 앗 안 잤어요!! 😳', 'zzz… 아 네 선배님…? 💤'][Math.floor(Math.random() * 2)], 1.8); else sayI(['넵! 부르셨어요? 🙋', '오늘도 1% 성장 중입니다! 💪', '뽀모도로 한 판 어때요? 🍅', '저 벽, 오늘 하나 채워 봐요! 📜'][Math.floor(Math.random() * 4)], 1.8); A.haptic(6); return; }
  if (ray.intersectObjects([phone, handset], true)[0]) { if (!calling && !busy && W.state === 'sit') startCall(); else if (!calling) say('지금은 바빠요! 📵', 1.2); return; }
  { const bi = BOOKS.findIndex(B => ray.intersectObject(B.g, true)[0]); if (bi >= 0) { pickBook(bi); return; } }
  if (ray.intersectObject(ethosG, true)[0]) { openEthos(); return; }
  if (ray.intersectObject(bookStand, true)[0]) { openRules(); return; }
  for (const [g2, kind] of [[coolerG, 'cooler'], [vendG, 'vend'], [coffeeG, 'coffee'], [sodaG, 'soda']]) if (ray.intersectObject(g2, true)[0]) { errand(kind).then(ok => { if (!ok) say('지금은 못 가요! 😵', 1.2); }); return; }
  const hw = ray.intersectObject(W.root, true)[0];
  const h = ray.intersectObjects(pickables, false).find(h => walls[h.object.userData.wall].cut < .5);
  if (hw && (!h || hw.distance < h.distance)) { lockOn('W'); if (W.state === 'lie' || night.inBag) { say(['음냐… 5분만 더… 💤', 'zzz… 마감… 내일…', '(뒤척뒤척) 😪'][Math.floor(Math.random() * 3)], 1.6); return; } if (!busy) say(['일하는 중이에요… 😤', '마감이 내일이라고요?!', '두루마리 언제 와요?', '엑셀이 또 멈췄어…'][Math.floor(Math.random() * 4)], 1.6); return; }
  if (h) openWall(h.object.userData.wall); else if (wallOpen >= 0) closeWall(); else if (follow) unFollow();
}
addEventListener('keydown', e => {
  if (e.key === 'Escape' && !$('#menu').hidden) { $('#menu').hidden = true; return; }
  if (e.key === 'Escape' && follow && !document.querySelector('.pomov,.tdo,.onev') && $('#scroll').hidden && wallOpen < 0) { unFollow(); return; }
  if (e.key === 'Escape') { const pv = $('.pomov'); if (pv) { closePomo(); return; } const td = $('.tdo .x'); if (td) { td.click(); return; } }
  if (!document.body.classList.contains('m3d') || document.body.classList.contains('holo') || ($('#sheet') && $('#sheet').classList.contains('on'))) return;
  if (!$('#scroll').hidden) { if (e.key === 'Escape') closeScroll(); else if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) sendScroll(); else if (/^[1-8]$/.test(e.key) && e.altKey) pickGoal(+e.key - 1); return; }
  if (/INPUT|TEXTAREA|SELECT/.test(e.target.tagName) || e.metaKey || e.ctrlKey || e.altKey || document.querySelector('.tdo,.pomov,.onev,.rules,.wedit')) return;
  if (e.key === 'n' || e.key === 'N') { e.preventDefault(); openScroll(); }
  else if (e.key === 'p' || e.key === 'P') $('#bPomo').click();
  else if (e.key === 'l' || e.key === 'L') lightsToggle();
  else if (e.key === 't' || e.key === 'T') { if (todos().length) openTodoList(); else panicScene(); }
  else if (e.key === 'd' || e.key === 'D') panicScene();
  else if (e.key === 'o' || e.key === 'O') ONE.open();
  else if (e.key === '?') showKeys();
  else if (e.key === 'r' || e.key === 'R') { closeWall(); resetCam(); }
  else if (/^[1-8]$/.test(e.key)) openWall(+e.key - 1);
  else if (e.key === 'Escape') closeWall();
  else if (e.key === 'ArrowLeft') cam.tphi -= .3; else if (e.key === 'ArrowRight') cam.tphi += .3;
});

/* ---------- scroll (write a log) ---------- */
const scrollEl = $('#scroll'), scr = $('#scr'), paper = $('#paper'), stext = $('#stext'), sSend = $('#sSend');
let selG = -1;
function pickGoal(k) { selG = k; document.querySelectorAll('#gpick button').forEach(b => { const on = +b.dataset.g === k; b.classList.toggle('on', on); b.setAttribute('aria-pressed', on); }); canSend(); A.haptic(5); }
function canSend() { sSend.disabled = !(selG >= 0 && stext.value.trim()); const c = $('#sCnt'); if (c) c.textContent = stext.value.length ? `${stext.value.length}/500` : ''; }
function openScroll(k) {
  if (!scrollEl.hidden) return; document.querySelector('.onev')?.remove(); closeWall(true); $('#menu').hidden = true;
  scrollEl.classList.remove('go'); scr.style.transition = 'none'; scr.style.transform = ''; scr.style.opacity = ''; paper.style.transform = ''; paper.style.opacity = ''; $('#rodB').style.transform = '';
  void scr.offsetWidth; scr.style.transition = '';
  $('#sDate').textContent = A.fmtD(A.today()) + ' · 어떤 벽에 붙일까요?';
  stext.value = localStorage.getItem('onepct.draft') || ''; const lg = localStorage.getItem('onepct.lastg'); const o1 = ONE.cur(), k1 = o1 && !o1.done ? A.GOALS.findIndex(g => g.id === o1.g) : -1; pickGoal(k != null ? k : k1 >= 0 ? k1 : lg != null && +lg >= 0 && +lg < 8 ? +lg : -1); scrollEl.hidden = false; scr.style.animation = 'none'; void scr.offsetWidth; scr.style.animation = '';
  scrRet = document.activeElement; setTimeout(() => { if (k != null) stext.focus(); else if (matchMedia('(hover:hover)').matches && !scrollEl.hidden) (scrollEl.querySelector('#gpick button.on') || stext).focus({ preventScroll: true }); }, 380);
}
let scrRet = null;
const SR = window.SpeechRecognition || window.webkitSpeechRecognition; let rec = null, recOn = false, recFail = 0;
const PH0 = stext.placeholder;
const IOS = /iP(hone|ad|od)/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
const STANDALONE = navigator.standalone === true || matchMedia('(display-mode: standalone)').matches;
function micUI() { const b = $('#sMic'); b.classList.toggle('on', recOn); b.setAttribute('aria-pressed', recOn); b.setAttribute('aria-label', recOn ? '듣는 중, 누르면 멈춤' : '말로 적기'); stext.placeholder = recOn ? '듣고 있어요… 말해 보세요 🎙️\n(다 말했으면 🎤를 한 번 더 눌러요)' : PH0; }
function micStop() { const r = rec; recOn = false; micUI(); if (r) { try { r.stop(); } catch (e) { } } }
// The keyboard's own dictation always works: open the keyboard and show where its mic key is
function micKb() {
  stext.focus(); const n = stext.value.length; try { stext.setSelectionRange(n, n); } catch (e) { }
  let c = $('#sMicTip'); if (!c) { c = document.createElement('div'); c.id = 'sMicTip'; c.className = 'mictip'; scrollEl.querySelector('.sacts').before(c); }
  c.innerHTML = IOS ? '⌨️ 키보드 <b>맨 아래의 🎤</b>(스페이스 옆이나 오른쪽 아래)를 누르고 말해 보세요.<br><small>안 보이면: 설정 › 일반 › 키보드 › <b>받아쓰기 켜기</b></small>'
    : '⌨️ 키보드의 <b>🎤 마이크 키</b>를 누르고 말해 보세요.';
  c.hidden = false; clearTimeout(micKb.t); micKb.t = setTimeout(() => { c.hidden = true; }, 12000);
}
$('#sMic').onclick = () => {
  if (recOn) { micStop(); return; }
  // Home-screen apps on iPhone have no working web speech recognition → go straight to keyboard dictation
  if (!SR || (IOS && STANDALONE) || recFail >= 2) { micKb(); return; }
  let base = stext.value.trim() ? stext.value.replace(/\s*$/, ' ') : '', fin = '', got = false, started = false;
  const r = rec = new SR(); r.lang = 'ko-KR'; r.interimResults = true; r.continuous = !IOS; r.maxAlternatives = 1;
  const fail = msg => { recFail++; if (rec === r) { recOn = false; micUI(); } A.toast(msg); micKb(); };
  r.onstart = r.onaudiostart = () => { started = true; };
  r.onresult = e => { let tmp = ''; for (let i = e.resultIndex; i < e.results.length; i++) { const t = e.results[i][0].transcript; if (e.results[i].isFinal) fin += t.trim() + ' '; else tmp += t; } got = true; stext.value = (base + fin + tmp).replace(/\s+$/, tmp ? '' : ' ').slice(0, 500); canSend(); };
  r.onerror = e => {
    if (rec !== r) return;
    if (e.error === 'not-allowed' || e.error === 'service-not-allowed') { recFail = 2; fail('마이크 권한이 막혀 있어요 · 키보드 받아쓰기로 해 볼게요'); }
    else if (e.error === 'no-speech') { if (!got) { recOn = false; micUI(); A.toast('소리가 안 들렸어요 · 🎤를 누르고 바로 말해 보세요'); } }
    else if (e.error !== 'aborted') fail('음성 인식 오류(' + e.error + ') · 키보드 받아쓰기로 해 볼게요');
  };
  // iPhone Safari stops after each sentence: keep listening until the button is tapped again
  r.onend = () => { if (rec !== r) return; if (recOn && IOS && started) { base = (base + fin); fin = ''; try { r.start(); return; } catch (e) { } } recOn = false; micUI(); stext.value = stext.value.replace(/\s+$/, ''); canSend(); };
  try { r.start(); recOn = true; micUI(); A.haptic(10); } catch (err) { fail('음성 입력을 시작하지 못했어요'); return; }
  setTimeout(() => { if (rec === r && recOn && !started) { try { r.abort(); } catch (e) { } fail('마이크가 켜지지 않았어요 · 키보드 받아쓰기로 해 볼게요'); } }, 3000);
};
let scrTodo = null, scrTodoT = '', scrDraft0 = null;
function closeScroll(keep = true) { const d0 = scrDraft0; scrDraft0 = null; if (keep !== false) scrTodo = null; micStop(); if (keep !== false) { if (d0 && (!stext.value.trim() || stext.value.trim() === scrTodoT)) localStorage.setItem('onepct.draft', d0); else if (stext.value.trim()) localStorage.setItem('onepct.draft', stext.value); else localStorage.removeItem('onepct.draft'); } scrollEl.hidden = true; stext.blur(); if (scrRet && document.contains(scrRet) && scrRet !== document.body) try { scrRet.focus({ preventScroll: true }); } catch (e) { } scrRet = null; }
async function sendScroll() {
  micStop(); if (sSend.disabled || sendScroll.on) return; sendScroll.on = true; sSend.disabled = true; setTimeout(() => { sendScroll.on = false; }, 1500); const g = A.GOALS[selG], text = stext.value.trim(); stext.blur();
  const e = A.addNote(g.id, text); delivered.add(e.id); pending.add(e.id); drawBoard(selG);
  if (scrTodo) { const td = (A.S.todo || []).find(y => y.id === scrTodo); scrTodo = null; if (td && !td.done && td.text.trim() === text) { td.done = Date.now(); A.save(); drawCap(); } }
  actx(); A.haptic(12);
  // roll up: paper collapses toward the top rod, bottom rod follows
  const h = paper.offsetHeight; paper.style.transform = 'scaleY(0)'; paper.style.opacity = '.4'; $('#rodB').style.transform = `translateY(${-h - 4}px)`;
  await new Promise(r => setTimeout(r, REDUCE ? 0 : 560));
  // fly into the tube mouth
  const top = tubeCurve.getPointAt(.9).clone().project(camera);
  const tx = clamp((top.x * .5 + .5) * innerWidth, 30, innerWidth - 30), ty = clamp((-top.y * .5 + .5) * innerHeight, 30, innerHeight - 30);
  const r = scr.getBoundingClientRect(); scrollEl.classList.add('go');
  scr.style.transform = `translate(${tx - (r.left + r.width / 2)}px,${ty - (r.top + 12)}px) scale(.12) rotate(-25deg)`; scr.style.opacity = '0';
  await new Promise(r => setTimeout(r, REDUCE ? 0 : 650));
  const d0 = scrDraft0; closeScroll(false); if (d0) localStorage.setItem('onepct.draft', d0); else localStorage.removeItem('onepct.draft'); localStorage.setItem('onepct.lastg', String(selG));
  delivered.delete(e.id); pending.delete(e.id); enqueue(e);
}
document.getElementById('gpick').addEventListener('click', e => { const b = e.target.closest('[data-g]'); if (b) { pickGoal(+b.dataset.g); stext.focus(); } });
stext.addEventListener('input', canSend);
let draftT = 0; stext.addEventListener('input', () => { clearTimeout(draftT); draftT = setTimeout(() => { if (scrollEl.hidden || sendScroll.on) return; if (stext.value.trim()) localStorage.setItem('onepct.draft', stext.value); else localStorage.removeItem('onepct.draft'); }, 600); });
sSend.onclick = sendScroll;
$('#sLater').onclick = closeScroll;
$('#sNum').onclick = () => { if (selG < 0) { A.toast('어느 벽인지 먼저 골라 주세요 👆'); const gp = $('#gpick'); gp.animate([{ transform: 'translateX(0)' }, { transform: 'translateX(-6px)' }, { transform: 'translateX(6px)' }, { transform: 'translateX(0)' }], { duration: 300 }); return; } const k = selG; closeScroll(); A.openLog(A.GOALS[k].id); };
scrollEl.addEventListener('click', e => { if (e.target === scrollEl) closeScroll(); });

/* ---------- wall panel (everything pinned to a wall) ---------- */
const wallp = $('#wallp');
const wallScroller = () => getComputedStyle(wallp).overflowY === 'auto' ? wallp : wallp.querySelector('.wlist');
function renderWall(k) {
  const g = A.GOALS[k], L = A.logsOf(g.id).slice().sort((a, b) => (a.d > b.d ? -1 : a.d < b.d ? 1 : (b.t || 0) - (a.t || 0))), k_ = A.kr(g), [st, cl] = A.status(g, k_);
  wallp.style.setProperty('--gc', g.c);
  let h = `<div class="wh"><div class="t"><span class="e">${A.esc(g.e)}</span><div><b>${A.esc(g.n)} 벽</b><span>${A.esc(g.t)}</span></div><button class="x" data-wx aria-label="닫기">✕</button></div>
   <div class="k"><b>📝 ${L.length}장</b><span>붙어 있어요 · 이번 달 ${L.filter(l => l.d.startsWith(A.today().slice(0, 7))).length}장</span></div>
   <div class="btns"><button data-wsend>📜 이 벽에 두루마리 보내기</button><button data-wgoal>목표 상세</button></div>
   <div class="wtabs" role="tablist"><button role="tab" aria-controls="wtp" data-wtab="notes" class="${wallTab === 'notes' ? 'on' : ''}" aria-selected="${wallTab === 'notes'}">📝 메모 ${L.length}</button><button role="tab" aria-controls="wtp" data-wtab="ideas" class="sp ${wallTab === 'ideas' ? 'on' : ''}" aria-selected="${wallTab === 'ideas'}">✨ 목표 너머</button></div></div><div class="wlist" id="wtp" role="tabpanel">`;
  if (wallTab === 'ideas') { wallp.innerHTML = h + ideasHTML(g) + '</div>'; return; }
  if (!L.length) h += `<div class="none">아직 이 벽은 비어 있어요.<br>첫 두루마리를 보내면 직원이 붙여 줄 거예요.</div>`;
  let day = '';
  for (const l of L) {
    if (l.d !== day) { day = l.d; const [y, m, d] = l.d.split('-').map(Number); h += `<h4>${m}월 ${d}일 (${DOW[new Date(y, m - 1, d).getDay()]})</h4>`; }
    const tm = l.t ? new Date(l.t) : null, tt = tm ? String(tm.getHours()).padStart(2, '0') + ':' + String(tm.getMinutes()).padStart(2, '0') : '';
    const sm = A.summ(g, l), note = l.note && l.note.trim();
    h += `<div class="row2"><button class="it" data-lid="${l.id}"><time>${tt}</time><div><p>${A.esc(note || sm)}${l.d === A.today() ? '<em class="new">오늘</em>' : ''}</p>${note && sm !== '완료' ? `<small>${A.esc(sm)}</small>` : ''}${pending.has(l.id) ? '<small>📨 배달 중…</small>' : ''}</div></button><button class="del" data-dlid="${l.id}" aria-label="이 메모 삭제">🗑</button></div>`;
  }
  if (L.length) h += `<div class="dl2"><button data-wdelall>🗑 이 벽 메모 전부 삭제</button></div>`;
  wallp.innerHTML = h + '</div>';
}
// ---- ✨ 목표 너머: the goal's character + how it can grow past the finish line ----
let wallTab = 'notes', ideaRoll = 0, wallIdeas = [];
function ideasHTML(g) {
  const I = ideasFor(g, A.GOALS, +A.today().replace(/-/g, '') + ideaRoll * 13), have = new Set(todos().map(t => t.text)); wallIdeas = [];
  const row = (x, w) => { const i = wallIdeas.push(x) - 1, got = have.has(`${g.e} ${x}`);
    return `<div class="idr"><p>${w ? `<i>${A.esc(w.e)}</i>` : ''}${A.esc(x)}</p><button data-idea="${i}" ${got ? 'disabled' : ''} aria-label="${got ? '할 일 캡슐에 담겨 있어요' : '할 일 캡슐에 담기'}">${got ? '✓ 담음' : '+ 할 일'}</button></div>`; };
  let h = `<div class="wid"><div class="pc"><small>이 목표의 성격</small><b>${A.esc(I.persona.name)}</b><p>${A.esc(I.persona.desc)}</p><div class="tg">${I.persona.tags.map(t => `<span>${A.esc(t)}</span>`).join('')}</div></div>`;
  I.levels.forEach((L, i) => { h += `<h5>${LEVELS[i][0]} ${LEVELS[i][1]}<em>${LEVELS[i][2]}</em></h5>` + L.map(x => row(x)).join(''); });
  if (I.combos.length) h += `<h5>🔀 다른 벽과 섞으면<em>목표끼리 시너지</em></h5>` + I.combos.map(c => row(c.text, c.with)).join('');
  return h + `<button class="roll" data-roll>🎲 다른 아이디어 보기</button><p class="note">마음에 드는 건 「+ 할 일」로 오른쪽 아래 캡슐에 담아 두세요</p></div>`;
}
function openWall(k, tab) { if (k < 0 || k > 7) return; if (tab) wallTab = tab; if (wallOpen < 0) wallRet = document.activeElement; wallOpen = k; renderWall(k); wallp.setAttribute('aria-label', A.GOALS[k].n + ' 벽'); wallp.hidden = false; aimWall(k); A.haptic(6);
  if (matchMedia('(hover:hover)').matches) setTimeout(() => { if (wallOpen === k && !wallp.contains(document.activeElement)) wallp.querySelector('[data-wx]')?.focus({ preventScroll: true }); }, 60); }
let wallRet = null;
function closeWall(keepCam) { if (wallOpen < 0) return; wallOpen = -1; const hadF = wallp.contains(document.activeElement); wallp.hidden = true; if (hadF && wallRet && document.contains(wallRet)) try { wallRet.focus({ preventScroll: true }); } catch (e) { } wallRet = null; if (!keepCam) resetCam(); else mode = 'over'; }
wallp.addEventListener('keydown', e => { const t = e.target.closest && e.target.closest('[role=tab]'); if (!t || !/^Arrow(Left|Right)$/.test(e.key)) return; e.preventDefault(); const o = wallp.querySelector(`[data-wtab="${t.dataset.wtab === 'notes' ? 'ideas' : 'notes'}"]`); if (o) { o.click(); setTimeout(() => wallp.querySelector(`[data-wtab="${o.dataset.wtab}"]`)?.focus({ preventScroll: true }), 0); } });
wallp.addEventListener('click', e => {
  const b = e.target.closest('button'); if (!b) return; const k = wallOpen;
  if (b.dataset.wx != null) closeWall();
  else if (b.dataset.wsend != null) openScroll(k);
  else if (b.dataset.wtab) { wallTab = b.dataset.wtab; renderWall(k); if (wallTab === 'ideas' && !busy && !away && !calling) say(['이 목표, 더 크게 키워 볼까요? ✨', '목표 너머엔 뭐가 있을까요? 🔭', '이거 다 하면… 그다음은요? 😏'][Math.floor(Math.random() * 3)], 2.2); }
  else if (b.dataset.roll != null) { ideaRoll++; renderWall(k); const wl = wallScroller(); if (wl) wl.scrollTop = 0; A.haptic(8); }
  else if (b.dataset.idea != null) { const x = wallIdeas[+b.dataset.idea], g = A.GOALS[k]; if (!x) return;
    todos().push({ id: tid(), text: `${g.e} ${x}`, done: 0, t: Date.now() }); A.save(); drawCap(true); A.toast('🧪 할 일 캡슐에 담았어요'); A.haptic(12);
    const wl = wallScroller(), sc = wl ? wl.scrollTop : 0; renderWall(k); const wl2 = wallScroller(); if (wl2) wl2.scrollTop = sc; }
  else if (b.dataset.wgoal != null) A.openGoal(A.GOALS[k].id);
  else if (b.dataset.lid) A.editLog(b.dataset.lid);
  else if (b.dataset.dlid) A.delLog(b.dataset.dlid);
  else if (b.dataset.wdelall != null) A.delLogs(A.logsOf(A.GOALS[k].id).map(l => l.id), `${A.GOALS[k].e} ${A.GOALS[k].n} 벽의 메모 전부`);
});

/* ---------- HUD ---------- */
/* ---------- holograms: the ideal "future me" for each goal, floating above its title ---------- */
const holos = [];
function buildHolo(k) {
  const old = holos[k]; if (old) { scene.remove(old.root); old.root.traverse(o => { o.geometry && o.geometry.dispose(); }); }
  const g = A.GOALS[k]; if (!g) return;
  const h = makeHolo(goalKind(g), g), d = dirOf(k); h.root.position.set(d.x * (AP - .25), H + .72, d.z * (AP - .25)); h.root.rotation.y = Math.atan2(-d.x, -d.z); h.root.scale.setScalar(1.8); h.show = 1;
  h.root.renderOrder = 5; scene.add(h.root); holos[k] = h;
}
for (let k = 0; k < 8; k++) buildHolo(k);
/* ---------- word of the day: one word from the list, a 3D hologram slowly floating top-centre (different on every visit) ---------- */
const WORD0 = 'WRITE THE FUTURE', wordOf = () => String((A.S.set && A.S.set.word) || WORD0).trim().slice(0, 24) || WORD0;
const word = (() => {
  try { localStorage.removeItem('onepct.word'); } catch (e) { }
  let raw = wordOf(), main = raw; const sub = '';
  // canvas text: a glowing face and a solid extrusion colour
  const W = 1024, Hc = sub ? 300 : 220; let big, F, FS, tw;
  const measure = document.createElement('canvas').getContext('2d');
  const fonts = () => { const lat = /^[\x00-\x7f]+$/.test(main); big = lat ? 150 : main.length > 8 ? 84 : 112; F = lat ? `400 ${big}px "Anton","Impact","Arial Narrow",sans-serif` : `900 ${big}px "Pretendard","Noto Sans KR","Apple SD Gothic Neo","Malgun Gothic",sans-serif`; FS = `800 ${Math.round(big * .42)}px "Noto Sans KR","Malgun Gothic",sans-serif`; measure.font = F; tw = Math.min(W - 40, measure.measureText(main).width); };
  fonts();
  const draw = (face) => { const c = document.createElement('canvas'); c.width = W; c.height = Hc; const x = c.getContext('2d'); x.textAlign = 'center'; x.textBaseline = 'middle';
    const y0 = sub ? Hc * .42 : Hc / 2;
    if (face) { x.font = F; x.shadowColor = '#22d3ee'; x.shadowBlur = 30; x.fillStyle = '#67e8f9'; x.fillText(main, W / 2, y0, W - 40); x.shadowBlur = 8; x.fillStyle = '#ecfeff'; x.fillText(main, W / 2, y0, W - 40);
      if (sub) { x.font = FS; x.shadowBlur = 14; x.fillStyle = '#a5f3fc'; x.fillText(sub, W / 2, Hc * .82, W - 40); } }
    else { x.font = F; x.fillStyle = '#0e7490'; x.fillText(main, W / 2, y0, W - 40); if (sub) { x.font = FS; x.fillText(sub, W / 2, Hc * .82, W - 40); } }
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = MAXANI; return t; };
  const faceT = draw(true), aspect = W / Hc; let sideT = draw(false);
  const grpW = new THREE.Group(); camera.add(grpW); if (!camera.parent) scene.add(camera);
  const inner = new THREE.Group(); grpW.add(inner);
  const geo = new THREE.PlaneGeometry(aspect, 1), U = { t: { value: 0 }, a: { value: 0 }, rev: { value: 0 } };
  const face = new THREE.ShaderMaterial({ uniforms: { map: { value: faceT }, t: U.t, a: U.a, rev: U.rev }, transparent: true, depthWrite: false, depthTest: false,
    vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.); }`,
    fragmentShader: `uniform sampler2D map; uniform float t; uniform float a; uniform float rev; varying vec2 vUv;
      void main(){ vec4 c = texture2D(map, vUv); float scan = .78 + .22 * sin(vUv.y * 160. - t * 6.);
        float sweep = smoothstep(.0, .04, abs(fract(vUv.x * .6 - t * .18) - .5) - .46) * .8;
        float build = smoothstep(rev - .04, rev, vUv.y); // materialises from the bottom up on arrival
        float flick = .9 + .1 * sin(t * 33.) * sin(t * 7.3);
        gl_FragColor = vec4(c.rgb * (scan + sweep * .9), c.a * a * flick * (1. - build)); }` });
  const LAY = 10;
  for (let i = LAY; i >= 1; i--) { const mm = new THREE.MeshBasicMaterial({ map: sideT, transparent: true, depthWrite: false, depthTest: false, opacity: 0, color: new THREE.Color().setHSL(.53, .7, .45 - i * .025) });
    const l = new THREE.Mesh(geo, mm); l.position.z = -i * .012; l.renderOrder = 900 + LAY - i; l.userData.op = .9 - i * .045; inner.add(l); }
  const front = new THREE.Mesh(geo, face); front.renderOrder = 920; inner.add(front);
  // sparkles drifting around it
  const N = 26, pg = new THREE.BufferGeometry(), pp = new Float32Array(N * 3), ps = Array.from({ length: N }, () => [Math.random() * 2 - 1, Math.random(), Math.random() * .4 + .2]);
  pg.setAttribute('position', new THREE.BufferAttribute(pp, 3));
  const pm = new THREE.PointsMaterial({ color: 0xa5f3fc, size: .025, transparent: true, opacity: 0, depthWrite: false, depthTest: false, blending: THREE.AdditiveBlending });
  const pts = new THREE.Points(pg, pm); pts.renderOrder = 921; inner.add(pts);
  let show = 0, born = 0;
  function tick(dt, t) {
    born += dt; U.t.value = t;
    const want = (mode === 'over' && !cine.mode && !introOn && wallOpen < 0 && (scrollEl ? scrollEl.hidden : true) ? 1 : 0) * (1 - .6 * night.dim) * (1 - .4 * LTS.k);
    show = lerp(show, want, 1 - Math.exp(-dt * 3)); grpW.visible = show > .02;
    if (!grpW.visible) return;
    U.a.value = show; U.rev.value = Math.min(1.05, born / 2.2);
    inner.children.forEach(l => { if (l.material.opacity !== undefined && l.userData.op) l.material.opacity = l.userData.op * show * Math.min(1, born / 2.2); });
    pm.opacity = .8 * show;
    // landscape: top-centre, between the date (left) and the growth index (right). Portrait phones have no room there, so it
    // floats in the clear band just under the HUD instead of on top of it
    const d = 4, th = Math.tan(camera.fov * Math.PI / 360), vh = th * d, vw = vh * camera.aspect, port = camera.aspect < .9;
    const wWorld = vw * 2 * (port ? .78 : .46), sc = Math.min(vh * (port ? .1 : .22), wWorld / (aspect * (tw / W)));
    grpW.position.set(0, vh * (port ? .64 : .74), -d); inner.scale.setScalar(sc * (innerHeight < 720 ? .8 : 1) * (innerWidth < 360 ? .88 : 1));
    // slow levitation: bob, sway, a little tilt — clearly 3D as the extrusion layers shift
    const T = REDUCE ? 0 : t;
    inner.position.y = Math.sin(T * .9) * .06 * sc; inner.rotation.set(Math.sin(T * .55) * .12, Math.sin(T * .37) * .42, Math.sin(T * .7) * .03);
    for (let i = 0; i < N; i++) { const s = ps[i]; s[1] = (s[1] + (REDUCE ? 0 : dt) * s[2] * .25) % 1; pp[i * 3] = s[0] * aspect * .55; pp[i * 3 + 1] = (s[1] - .5) * 1.3; pp[i * 3 + 2] = Math.sin(t + i) * .1; }
    pg.attributes.position.needsUpdate = true;
  }
  function setText(r, force) { if (!r || (r === raw && !force)) return; raw = main = r; fonts();
    const f2 = draw(true), s2 = draw(false); face.uniforms.map.value.dispose(); face.uniforms.map.value = f2; inner.children.forEach(l => { if (l.material && l.material.map && l !== front && l.material !== pm) { if (l.material.map !== s2) l.material.map = s2; l.material.needsUpdate = true; } }); sideT.dispose(); sideT = s2; born = 0; }
  addEventListener('onepct:data', () => setText(wordOf()));
  try { document.fonts.load('400 150px "Anton"').then(() => setText(raw, true)).catch(() => { }); } catch (e) { } // canvas text: redraw once the poster font is in
  return { tick, set: setText, get text() { return raw; } };
})();
/* ---------- 🎯 One Thing Today: pick one action each morning; its wall glows, the worker keeps glancing at it, logging that goal completes it ---------- */
const ONE = (() => {
  const st = document.createElement('style'); st.textContent = `
#fchip{position:absolute;left:50%;transform:translateX(-50%);bottom:calc(var(--sa-b) + 124px);z-index:4;display:flex;align-items:center;gap:6px;padding:8px 14px;border:0;border-radius:99px;background:rgba(15,23,42,.86);color:#fff;font:800 13px/1.2 ${FONT};box-shadow:0 6px 18px rgba(0,0,0,.35)}#fchip[hidden]{display:none}#fchip b{color:#fde68a}#fchip i{font-style:normal;opacity:.7;margin-left:2px}
#oneBar{position:absolute;left:50%;transform:translateX(-50%);bottom:calc(var(--sa-b) + 78px);max-width:calc(100% - 180px);z-index:3;display:flex;align-items:center;gap:6px;padding:8px 14px;border:0;border-radius:99px;background:rgba(15,23,42,.82);color:#fde68a;font:800 13px/1.2 ${FONT};box-shadow:0 6px 18px rgba(0,0,0,.35),inset 0 0 0 1.5px rgba(253,224,71,.55);cursor:pointer;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
#oneBar span{overflow:hidden;text-overflow:ellipsis}
#oneBar.set{animation:onePulse 2.4s ease-in-out infinite}
#oneBar.done{color:#bbf7d0;box-shadow:0 6px 18px rgba(0,0,0,.35),inset 0 0 0 1.5px rgba(74,222,128,.7)}
@keyframes onePulse{50%{box-shadow:0 6px 22px rgba(250,204,21,.45),inset 0 0 0 2px rgba(253,224,71,.95)}}
.wl.one{box-shadow:0 0 0 3px #facc15,0 0 18px 4px rgba(250,204,21,.75)!important;animation:oneWl 1.6s ease-in-out infinite}
.wl.one::before{content:'🎯';margin-right:2px}
@keyframes oneWl{50%{box-shadow:0 0 0 4px #fde047,0 0 28px 8px rgba(250,204,21,.9)!important}}
.onev{position:fixed;inset:0;z-index:57;background:rgba(2,6,23,.62);display:flex;align-items:flex-end;justify-content:center;backdrop-filter:blur(3px)}
.onev .c{width:min(520px,100%);max-height:86vh;max-height:86dvh;overflow:auto;background:#0f172a;color:#e2e8f0;border-radius:22px 22px 0 0;padding:20px 18px calc(env(safe-area-inset-bottom) + 18px);font:600 14px/1.45 ${FONT};box-shadow:0 -10px 40px rgba(0,0,0,.5)}
.onev h3{margin:0 0 2px;font-size:19px;color:#fde68a}.onev p{margin:0 0 14px;color:#94a3b8;font-size:12.5px}
.onev .gs{display:flex;flex-wrap:wrap;gap:6px;margin-bottom:12px}
.onev .gs button{border:0;border-radius:99px;padding:7px 11px;background:#1e293b;color:#e2e8f0;font:700 13px ${FONT};cursor:pointer}
.onev .gs button.on{background:var(--gc);color:#0b0f19}
.onev .gs .tk{font-style:normal;color:#4ade80;font-weight:900}.onev .gs button.on .tk{color:#14532d}
.onev .as{display:flex;flex-direction:column;gap:6px;margin-bottom:12px}
.onev .as button{text-align:left;border:0;border-radius:12px;padding:10px 12px;background:#1e293b;color:#e2e8f0;font:600 13.5px ${FONT};cursor:pointer}
.onev .as button.on{background:#facc15;color:#0b0f19}
.onev input{width:100%;box-sizing:border-box;border:1.5px solid #334155;background:#0b1220;color:#fff;border-radius:12px;padding:11px 12px;font:600 14px ${FONT};margin-bottom:14px}
.onev .bt{display:flex;gap:8px}.onev .bt button{flex:1;border:0;border-radius:14px;padding:13px;font:800 15px ${FONT};cursor:pointer;background:#1e293b;color:#cbd5e1}
.onev .send{width:100%;border:0;border-radius:14px;padding:13px;margin-bottom:8px;font:800 15px ${FONT};cursor:pointer;background:#fef3c7;color:#78350f;box-shadow:inset 0 0 0 1.5px #d6a861}.onev .send:disabled{opacity:.4}
@media (min-width:700px) and (min-height:560px){.onev{align-items:center}.onev .c{border-radius:22px;padding-bottom:20px}}
.onev button:focus-visible,.onev input:focus-visible,.tdo button:focus-visible,.tdo input:focus-visible{outline:2.5px solid #facc15;outline-offset:2px}
.onev .clr1{display:block;margin:10px auto 0;border:0;background:none;color:#64748b;font:700 12.5px ${FONT};text-decoration:underline;cursor:pointer}
body.pomo-on .bub,body.pomo-on #oneBar,body.pomo-on #fchip{visibility:hidden}
body.ndim .wl{filter:brightness(.62) saturate(.8)}body.ndim .bub{filter:brightness(.86)}body.ndim #oneBar{opacity:.6}
.onev .bt .go{background:#facc15;color:#0b0f19}.onev .bt .go:disabled{opacity:.4}`;
  document.head.appendChild(st);
  const bar = document.createElement('button'); bar.id = 'oneBar'; $('.rm-bar').parentElement.appendChild(bar);
  // each wall gets its own glow material so the chosen one can pulse gold
  walls.forEach(w => { const gl = w.ups[0]; gl.material = gl.material.clone(); });
  const cur = () => { const o = A.S.one; return o && o.d === A.today() && A.GOALS.some(g => g.id === o.g) ? o : null; };
  const kOf = o => o ? A.GOALS.findIndex(g => g.id === o.g) : -1;
  function draw() {
    const o = cur(), k = kOf(o);
    bar.className = o ? (o.done ? 'done' : 'set') : ''; bar.hidden = !!A.sample;
    bar.innerHTML = !o ? '🎯 <span>한 가지 정하기</span>' : o.done ? `✅ <span>오늘의 한 가지 완료! · ${A.esc(o.t)}</span>` : `🎯 <span>${A.GOALS[k] ? A.GOALS[k].e + ' ' : ''}${A.esc(o.t)}</span>`;
    bar.setAttribute('aria-label', !o ? '오늘의 한 가지 정하기' : `오늘의 한 가지: ${o.t}${o.done ? ' (완료)' : ''}`);
    document.querySelectorAll('.wl').forEach(b => b.classList.toggle('one', !!o && !o.done && +b.dataset.wall === k));
  }
  function open() {
    if (document.querySelector('.onev')) return; closeWall(true); $('#menu').hidden = true;
    const o = cur(); let gk = o ? kOf(o) : -1, act = o ? o.t : '';
    const ov = document.createElement('div'); ov.className = 'onev'; ov.setAttribute('role', 'dialog'); ov.setAttribute('aria-modal', 'true'); ov.setAttribute('aria-label', '오늘의 한 가지');
    ov.innerHTML = `<div class="c"><h3>🎯 오늘, 딱 한 가지만 한다면?</h3><p>다른 건 다 못 해도 이것 하나만은 해낸다. 그 벽이 하루 종일 빛나고, 그 목표로 두루마리를 보내면 완료돼요.</p>
      <div class="gs">${A.GOALS.map((g, k) => `<button data-k="${k}" style="--gc:${g.c}">${A.esc(g.e)} ${A.esc(g.n)}${(A.S.logs || []).some(l => l.g === g.id && l.d === A.today()) ? ' <i class="tk" title="오늘 이미 기록했어요">✓</i>' : ''}</button>`).join('')}</div><div class="as"></div>
      <input id="oneIn" maxlength="60" placeholder="직접 적기 (예: 영어 원서 10쪽)"><button class="send">📜 두루마리로 보내기</button><div class="bt"><button class="later">${o ? '닫기' : '나중에'}</button><button class="go">정하기</button></div>${o && !o.done ? '<button class="clr1">오늘의 한 가지 지우기</button>' : ''}</div>`;
    document.body.appendChild(ov);
    const inp = ov.querySelector('#oneIn'), go = ov.querySelector('.go'), sendB = ov.querySelector('.send');
    const sync = () => { ov.querySelectorAll('.gs button').forEach(b => b.classList.toggle('on', +b.dataset.k === gk));
      const g = A.GOALS[gk], acts = g && g.acts || []; ov.querySelector('.as').innerHTML = acts.map((a, i) => `<button data-i="${i}" class="${a === act ? 'on' : ''}">${A.esc(a)}</button>`).join('');
      ov.querySelectorAll('.as button').forEach(b => b.onclick = () => { act = acts[+b.dataset.i]; inp.value = ''; sync(); });
      go.disabled = sendB.disabled = gk < 0 || !(inp.value.trim() || act); };
    ov.querySelectorAll('.gs button').forEach(b => b.onclick = () => { if (gk !== +b.dataset.k) act = ''; gk = +b.dataset.k; sync(); A.haptic(5); });
    inp.oninput = () => { if (inp.value.trim()) { act = ''; ov.querySelectorAll('.as button').forEach(b => b.classList.remove('on')); } go.disabled = sendB.disabled = gk < 0 || !(inp.value.trim() || act); };
    if (o && !(A.GOALS[gk] && (A.GOALS[gk].acts || []).includes(act))) { inp.value = act; act = ''; }
    sync();
    const onKey = e => { if (e.key === 'Escape') close(); }; addEventListener('keydown', onKey);
    const close = () => { ov.remove(); removeEventListener('keydown', onKey); };
    setTimeout(() => ov.querySelector('.gs button.on, .gs button')?.focus(), 50);
    ov.onclick = e => { if (e.target === ov) close(); };
    ov.querySelector('.later').onclick = close;
    inp.onkeydown = e => { if (e.key === 'Enter' && !e.isComposing && !go.disabled) { e.preventDefault(); go.click(); } };
    const c1 = ov.querySelector('.clr1'); if (c1) c1.onclick = () => { A.S.one = null; A.save(); close(); draw(); A.toast('🎯 오늘의 한 가지를 지웠어요'); };
    // send it straight away: it becomes today's one thing (if none yet) and the scroll opens on that wall with the text filled in
    sendB.onclick = () => { const t = inp.value.trim() || act; if (gk < 0 || !t) return; const c0 = cur();
      if (!c0 || (!c0.done && (c0.g !== A.GOALS[gk].id || c0.t !== t))) { A.S.one = { d: A.today(), g: A.GOALS[gk].id, t, at: Date.now(), done: false }; A.save(); draw(); }
      close(); A.haptic(15); openScroll(gk); setTimeout(() => { stext.value = t; canSend(); stext.focus(); }, 60); };
    go.onclick = () => { const t = inp.value.trim() || act; if (gk < 0 || !t) return;
      A.S.one = { d: A.today(), g: A.GOALS[gk].id, t, at: Date.now(), done: false }; A.save(); close(); draw(); A.haptic(20);
      A.toast(`🎯 오늘의 한 가지: ${t}`); if (calm()) say(['좋아, 오늘은 이것 하나만큼은 한다 🎯', '딱 하나! 이건 꼭 해낸다 💪', '오케이, 저 벽만 보고 간다 👀'][Math.floor(Math.random() * 3)], 2.4);
      };
  }
  bar.onclick = open;
  function complete() { const o = cur(); if (!o || o.done) return; o.done = true; A.save(); draw();
    const k = kOf(o); { const sh = () => A.toast('🎯 오늘의 한 가지 완료! 오늘은 이미 이겼어요 🏆'); if (document.querySelector('#toast.on')) setTimeout(sh, 3400); else sh(); } A.haptic(40);
    if (alarmOn()) [0, .15, .3].forEach((t, i) => beep([784, 988, 1319][i], .22, .05, 'triangle', t));
    try { holos[k] && holos[k].cheer(); } catch (e) { }
    setTimeout(() => { if (calm()) { say('오늘의 한 가지 해냈다!! 🎯🔥', 2.6); if (W.state === 'sit' || W.state === 'stand') { W.arms = 'cheer'; setTimeout(() => { if (W.arms === 'cheer') W.arms = null; }, 1800); } } }, 2500); }
  // any record for that goal made today after it was chosen completes it (scroll, quick log or 2D log)
  const check = () => { const o = cur(); if (o && !o.done && (A.S.logs || []).some(l => l.g === o.g && l.d === o.d && (l.t || 0) >= (o.at || 0) - 1000)) complete(); };
  addEventListener('onepct:saved', () => setTimeout(check, 0)); addEventListener('onepct:logged', () => setTimeout(check, 0));
  // glow + glances
  let glance = 0, nextG = 12 + Math.random() * 15, nagT = 90 + Math.random() * 90;
  function tick(dt, t) {
    const o = cur(), k = o && !o.done ? kOf(o) : -1;
    const gf = (1 - .5 * night.dim) * (1 - .62 * LTS.k), gk = GLOW_K * gf; stripM.color.copy(STRIP0).multiplyScalar(.35 + .65 * gf);
    if (k >= 0 || tick.k0 !== k || Math.abs(gk - (tick.gk || 0)) > .004) { tick.gk = gk; walls.forEach((w, i) => { const m = w.ups[0].material; if (i === k) { const p = .5 + .5 * Math.sin(t * 2.2), nf = (1 - .45 * night.dim) * (1 - .5 * LTS.k); m.color.setRGB((1.5 + .9 * p) * nf, (1.15 + .55 * p) * nf, (.35 + .2 * p) * nf); } else m.color.setRGB(gk, gk, gk); }); }
    tick.k0 = k; if (glance > 0) glance -= dt;
    if (k >= 0 && W.state === 'sit' && calm()) { nextG -= dt; nagT -= dt;
      if (nextG <= 0) { glance = 1.8; nextG = 18 + Math.random() * 20; }
      if (nagT <= 0) { nagT = 150 + Math.random() * 120; say([`"${o.t}"… 오늘 이건 꼭 한다 🎯`, `저 벽 보여? 오늘의 한 가지 🎯`, `하나만 하자, 하나만. ${A.GOALS[k].e}`][Math.floor(Math.random() * 3)], 2.6); glance = 2.6; } }
    ONE.look = glance > 0 && k >= 0 ? k : -1;
    const tc = tcap, mw = tc && !tc.hidden ? 'calc(100% - 180px)' : 'calc(100% - 40px)'; if (bar.style.maxWidth !== mw) bar.style.maxWidth = mw;
  }
  // morning ask: once a day, when nothing else is on screen
  let askT = 0;
  function ask() {
    clearTimeout(askT); if (cur() || localStorage.getItem('onepct.oneAsk') === A.today() || new Date().getHours() < 5) return;
    const busyUI = !scrollEl.hidden || wallOpen >= 0 || introOn || cine.mode || document.hidden || document.body.classList.contains('holo') || document.body.classList.contains('plan') || ($('#sheet') && $('#sheet').classList.contains('on')) || document.querySelector('.ov,#onb,#intro,#a4wrap,[class*=chooser],.pomov,.onev,.tdo,.ethos,.rules') || (!A.S.set.intro && !(A.S.logs || []).length && !A.sample);
    if (A.sample) return;
    if (busyUI) { askT = setTimeout(ask, 4000); return; }
    localStorage.setItem('onepct.oneAsk', A.today()); open();
  }
  { let k0 = false; const kick = () => { if (k0) return; k0 = true; setTimeout(ask, 7000); }; addEventListener('pointerdown', kick, { once: true }); setTimeout(kick, 15000); }
  addEventListener('onepct:data', () => { draw(); check(); });
  let dayK = A.today(); setInterval(() => { if (A.today() !== dayK) { dayK = A.today(); draw(); } }, 15e3);
  document.addEventListener('visibilitychange', () => { if (!document.hidden) { draw(); setTimeout(ask, 8000); } });
  draw();
  return { tick, open, draw, complete, look: -1, cur };
})();
function holoTick(dt, t) {
  for (const w of walls) { const h = holos[w.k]; if (!h) continue;
    const want = (cine.mode || w.cut > .5 || (wallOpen >= 0 && wallOpen !== w.k) || A.S.set.holo === 0 ? 0 : 1) * (1 - .5 * night.dim);
    h.show = REDUCE ? want : lerp(h.show, want, 1 - Math.exp(-dt * 6)); h.root.visible = h.show > .02;
    if (h.root.visible) { h.root.position.y = H + .72 - w.cut * 3; h.tick(REDUCE ? 0 : t, REDUCE ? 0 : dt, h.show); } }
}
const labelEls = [...document.querySelectorAll('.wl')], bWork = $('#bWork'), bAlarm = $('#bAlarm');
document.getElementById('rlabels').addEventListener('click', e => { const b = e.target.closest('[data-wall]'); if (b) { openWall(+b.dataset.wall, 'ideas'); if (!busy && !away && !calling) say(['이 목표, 더 크게 키워 볼까요? ✨', '목표 너머엔 뭐가 있을까요? 🔭', '이거 다 하면… 그다음은요? 😏'][Math.floor(Math.random() * 3)], 2.2); } });
$('#bScroll').onclick = () => openScroll();
$('#bReset').onclick = () => { closeWall(); resetCam(); };
$('#bPanic').onclick = () => panicScene();
$('#bPomo').onclick = () => pomoEnd ? openPomo(false) : pomoBegin();
$('#bFF').onclick = () => { SPEED = SPEED > 1 ? 1 : 3.5; $('#bFF').textContent = SPEED > 1 ? '▶ 보통 속도' : '⏩ 빨리 감기'; $('#bFF').setAttribute('aria-pressed', String(SPEED > 1)); };
$('#hIdx').onclick = () => A.openHolo('capsule');
$('#hTheme').onclick = () => A.toast(`${THEME[0]} · 매달 사무실이 새 테마로 바뀌어요 🗓️`);
$('#hTheme').onkeydown = e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); $('#hTheme').click(); } };
const menu = $('#menu');
const tg = (id, on, txt) => { const b = $(id); b.textContent = txt; const s = document.createElement('span'); s.className = 'srh'; s.textContent = on ? ' (지금 켜짐)' : ' (지금 꺼짐)'; b.appendChild(s); };
function drawMenu() { tg('#mLights', A.S.set.lights !== 0, A.S.set.lights === 0 ? '💡 사무실 불 켜기' : '🌑 사무실 불 끄기'); tg('#mHolo', A.S.set.holo !== 0, A.S.set.holo === 0 ? '✨ 홀로그램 다시 켜기' : '✨ 홀로그램 끄기'); tg('#mHq', HQ.on, HQ.on ? '💎 고화질 끄기' : '💎 고화질 켜기 (배터리 더 사용)'); tg('#mDog', A.S.set.dog !== 0, A.S.set.dog === 0 ? '🐕 강아지 데려오기' : '🐕 강아지 잠깐 집에 보내기'); tg('#mCalls', A.S.set.calls !== 0, A.S.set.calls === 0 ? '📞 전화 다시 받기' : '📵 걸려 오는 전화 끄기'); tg('#mAlarm', alarmOn(), alarmOn() ? '🔕 알람 소리 끄기' : '🔔 알람 소리 켜기'); $('#mKeys').hidden = !matchMedia('(hover: hover) and (pointer: fine)').matches; $('#mCloud').textContent = window.CLOUD && window.CLOUD.label ? window.CLOUD.label() : '☁️ 클라우드 동기화'; }
addEventListener('onepct:cloud', () => { if (!menu.hidden) drawMenu(); });
$('#bMenu').onclick = () => { drawMenu(); menu.hidden = !menu.hidden; };
new MutationObserver(() => $('#bMenu').setAttribute('aria-expanded', String(!menu.hidden))).observe(menu, { attributes: true, attributeFilter: ['hidden'] });
addEventListener('pointerdown', e => { if (!menu.hidden && !e.target.closest('#menu,#bMenu')) menu.hidden = true; }, true);
menu.addEventListener('click', e => { const b = e.target.closest('[data-m]'); if (!b) return; const m = b.dataset.m; menu.hidden = !(m === 'cloud' && window.CLOUD && window.CLOUD.user && !window.CLOUD.offArm);
  if (m === 'lights') lightsToggle();
  else if (m === 'word') editWord();
  else if (m === 'ethos') openEthos();
  else if (m === 'planner') A.openPlanner();
  else if (m === 'keys') showKeys();
  else if (m === 'holo') { A.S.set.holo = A.S.set.holo === 0 ? 1 : 0; A.save(); A.toast(A.S.set.holo === 0 ? '✨ 홀로그램을 껐어요' : '✨ 홀로그램이 다시 떠요'); }
  else if (m === 'hq') setHQ(!HQ.on, true);
  else if (m === 'dog') { A.S.set.dog = A.S.set.dog === 0 ? 1 : 0; A.save(); A.toast(A.S.set.dog === 0 ? '🐕 강아지는 집에서 쉬어요' : '🐕 강아지가 출근했어요! 멍!'); if (A.S.set.dog !== 0) { dogArrive(); dog.x = BED[0]; dog.z = BED[1]; dog.pose = 'stand'; } }
  else if (m === 'calls') { A.S.set.calls = A.S.set.calls === 0 ? 1 : 0; A.save(); A.toast(A.S.set.calls === 0 ? '📵 이제 전화가 걸려 오지 않아요' : '📞 다시 전화를 받아요'); }
  else if (m === 'alarm') { A.S.set.alarm = alarmOn() ? 0 : 1; A.save(); A.toast(alarmOn() ? '🔔 알람 소리 켬' : '🔕 알람 소리 끔'); if (alarmOn()) sfx.pop(); }
  else if (m === 'cloud') { if (window.CLOUD && window.CLOUD.toggle) window.CLOUD.toggle(); else A.toast('잠시 후 다시 눌러 주세요'); }
  else if (m.startsWith('book')) pickBook(+m.slice(4)); else if (m === '2d') A.set2D(); else if (m === 'notes') A.exportNotes(); else if (m === 'paper') introScene(true); else A.openHolo(m); });
function hud() {
  const t = A.today(), ser = A.series(), v = ser[ser.length - 1].v, a = A.areasOn(t), T = A.S.set.daily, pre = t < A.Y0;
  $('#hDate').textContent = A.fmtD(t); $('#hDay').textContent = pre ? '2027까지 D-' + A.diffD(t, A.Y0) : t > A.Y1 ? '2027 완주 🎉' : 'Day ' + (A.dayIdx(t) + 1) + ' / 365';
  $('#hIdxV').textContent = v.toFixed(2) + '×'; $('#hTheme').textContent = THEME[0]; const pm = (A.S.pomo || {})[t] || 0; $('#hToday').innerHTML = `<b>${a >= T ? '✓ ' : ''}${a}/${T}</b> 오늘 · 연속 ${A.streak()}일${pm ? ` · 🍅 ${pm}` : ''}`;
  $('#hIdx').setAttribute('aria-label', `성장 지수 ${v.toFixed(2)}배, 오늘 ${a}/${T}개 영역, 연속 ${A.streak()}일. 타임캡슐 열기`);
}
function sync() { walls.forEach(w => drawBoard(w.k)); hud(); if (wallOpen >= 0) renderWall(wallOpen); }
let hudDay = A.today(); setInterval(() => { if (A.today() !== hudDay) { hudDay = A.today(); sync(); } }, 20e3);
addEventListener('onepct:data', sync);
// detail-sheet / quick logs also travel through the tube
addEventListener('onepct:logged', e => { const gid = e.detail && e.detail.g; const l = A.S.logs.filter(x => x.g === gid && !delivered.has(x.id)).sort((a, b) => (b.t || 0) - (a.t || 0))[0]; if (l) enqueue(l); });

/* ---------- labels + bubbles projection ---------- */
function proj(v) { tmp2.copy(v).project(camera); if (tmp2.z > 1) return null; return [(tmp2.x * .5 + .5) * innerWidth, (-tmp2.y * .5 + .5) * innerHeight]; }
let HUDR = [], hudN = 0;
function hudRects() { const now = performance.now(); if (now - hudN < 400) return HUDR; hudN = now; HUDR = ['.rm-top .l', '#hIdx', '.sbanner'].map(s => document.querySelector(s)).filter(Boolean).map(e => e.getBoundingClientRect()); { const b = document.querySelector('.rm-bar'), o = document.querySelector('#oneBar'); let top = innerHeight; for (const e of [b, o]) if (e && e.offsetParent) top = Math.min(top, e.getBoundingClientRect().top); HUDR.botTop = top; } return HUDR; } /* botTop: where the bottom toolbar (and the One Thing pill) begins */
function placeEl(el, q, op, dy = 0) { if (!q || op <= 0) { if (el._op !== 0) { el._op = 0; el._tf = ''; el.style.opacity = 0; el.style.pointerEvents = 'none'; if (el.tagName === 'BUTTON') { el.tabIndex = -1; el.setAttribute('aria-hidden', 'true'); } } return; }
  if (el._op === 0 && el.tagName === 'BUTTON') { el.tabIndex = 0; el.removeAttribute('aria-hidden'); }
  const hw = (el.offsetWidth || 0) / 2 + 6, x = hw * 2 < innerWidth ? clamp(q[0], hw, innerWidth - hw) : innerWidth / 2; let y = Math.max((el.offsetHeight || 0) + 4, q[1] + dy);
  if (el.classList.contains('bub')) { const h = el.offsetHeight || 0; for (const r of hudRects()) if (x + hw - 6 > r.left && x - hw + 6 < r.right && y - h < r.bottom + 4) y = r.bottom + h + 6;
    if (placeEl.ft !== t) { placeEl.ft = t; placeEl.B = []; }
    for (let it = 0; it < 4; it++) { const o = placeEl.B.find(b => x + hw - 6 > b.l && x - hw + 6 < b.r && y > b.t - 2 && y - h < b.b + 2); if (!o) break; y = o.t - 6; }
    y = Math.min(y, (hudRects().botTop || innerHeight) - 6); if (y - h < 4) y = h + 4; placeEl.B.push({ l: x - hw + 6, r: x + hw - 6, t: y - h, b: y }); }
  if (el.classList.contains('wl')) { const h = el.offsetHeight || 0; if (y > (hudRects().botTop || innerHeight) + 2) op = Math.min(op, .12); for (const r of hudRects()) if (x + hw - 6 > r.left && x - hw + 6 < r.right && y - h < r.bottom + 4 && y > r.top) { op = Math.min(op, .12); break; } }
  const tf = `translate(${x.toFixed(1)}px,${y.toFixed(1)}px) translate(-50%,-100%)`; op = Math.round(op * 100) / 100; if (tf !== el._tf) { el._tf = tf; el.style.setProperty('--tf', tf); el.style.transform = tf; } if (op !== el._op) { el._op = op; el.style.opacity = op; el.style.pointerEvents = el.classList.contains('wl') && op > .3 ? 'auto' : 'none'; } }

/* ---------- context loss + resize ---------- */
let lost = false;
canvas.addEventListener('webglcontextlost', e => { e.preventDefault(); lost = true; $('#glfail').hidden = false; });
canvas.addEventListener('webglcontextrestored', () => location.reload());
$('#glre').onclick = () => location.reload(); $('#gl2d').onclick = () => A.set2D();
function resize() { renderer.setPixelRatio(HQ.fx && HQ.dpr1 ? 1 : HQ.fx && HQ.dprUp ? Math.min(devicePixelRatio || 1, 2.5) : dprMax()); renderer.setSize(innerWidth, innerHeight, false); if (HQ.fx) HQ.fx.size(innerWidth, innerHeight); camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix(); if (mode === 'over' && wallOpen < 0) cam.tr = overR(); }
addEventListener('resize', resize);

/* ---------- 💎 high quality (this device only): loaded on demand, switches itself off if the device cannot keep up ---------- */
const HQ = { on: false, fx: null, n: 0, acc: 0 };
async function setHQ(on, tell) {
  if (on && A.S.set.lite) { if (tell) A.toast('설정에서 \'가벼운 그래픽\'을 끄면 고화질을 쓸 수 있어요'); return; } // the automatic low-end guess never blocks an explicit choice
  HQ.on = on; try { localStorage.setItem('onepct.hq', on ? '1' : '0'); } catch (_) { }
  if (!on) { if (HQ.fx) HQ.fx.dispose(); HQ.fx = null; HQ.dpr1 = false; HQ.dprUp = false; resize(); if (tell) A.toast('💎 고화질을 껐어요'); return; }
  if (tell) A.toast('💎 고화질을 불러오는 중…');
  try { const fx = await highQuality({ renderer, scene, camera, hemi, sun }); HQ.dprUp = true; resize(); if (!HQ.on) { fx.dispose(); return; } HQ.fx = fx; HQ.n = HQ.acc = 0; HQ.lvl = 0; fx.size(innerWidth, innerHeight); if (tell) A.toast('💎 고화질 켜짐'); }
  catch (e) { console.warn('hq', e); HQ.on = false; if (tell) A.toast('고화질을 불러오지 못했어요'); }
}
// when it is slow, step down (cheaper AO, then no AO, then pixel ratio 1) before giving up; only a truly struggling device (< ~12 fps) turns it off
function hqWatch(dt) { if (!HQ.fx) return; HQ.acc += dt; if (++HQ.n < 120) return; const f = HQ.acc / HQ.n; HQ.n = HQ.acc = 0; if (f < .045 || window.__keepHQ) return;
  HQ.lvl = (HQ.lvl || 0) + 1;
  if (HQ.lvl <= 3 && HQ.fx.degrade && HQ.fx.degrade(HQ.lvl)) { if (HQ.lvl === 1) A.toast('💎 기기에 맞게 고화질을 조금 낮췄어요'); return; }
  if (HQ.lvl === 4 && renderer.getPixelRatio() > 1) { HQ.dpr1 = true; resize(); return; }
  if (f > .085) { setHQ(false); A.toast('기기가 너무 힘들어해서 고화질을 껐어요'); } }
try { if (localStorage.getItem('onepct.hq') === '1') setTimeout(() => setHQ(true), 4000); } catch (_) { }

/* ---------- loop ---------- */
let t = 0, last = performance.now(), scrT = 0, scrF = 0, scrF0 = 0, perfAcc = 0, perfN = 0, perfDone = false, perfCap = 0, perfSlow = 0;
// performance overlay, only when the app is opened with ?stats: stats-gl graphs (FPS, CPU and GPU ms per frame) plus what one frame costs.
// Counters add up over the whole frame (shadow pass and the high-quality passes included), so the numbers are the real per-frame totals.
let STATS = null, statsEl = null, statsT = 0;
if (/[?&]stats\b/.test(location.search)) import('https://cdn.jsdelivr.net/npm/stats-gl@4.2.3/dist/main.js').then(({ default: Stats }) => {
  const s = new Stats({ trackGPU: true, horizontal: true }); s.init(renderer);
  Object.assign(s.dom.style, { top: 'auto', bottom: '96px', left: '8px', zIndex: 99999, pointerEvents: 'none' }); document.body.appendChild(s.dom);
  statsEl = Object.assign(document.createElement('div'), { id: 'statsLine' }); Object.assign(statsEl.style, { position: 'fixed', left: '8px', bottom: '150px', zIndex: 99999, font: '600 11px/1.3 ui-monospace, monospace', color: '#fff', background: 'rgba(15,23,42,.75)', padding: '3px 6px', borderRadius: '6px', pointerEvents: 'none' });
  document.body.appendChild(statsEl); renderer.info.autoReset = false; STATS = s; }).catch(e => console.warn('stats', e));
function statsTick(now) { const i = renderer.info;
  if (now - statsT > 500) { statsT = now; statsEl.textContent = `${i.render.calls} draws · ${Math.round(i.render.triangles / 1e3)}k tris · ${i.memory.geometries} geo · ${i.memory.textures} tex · ${i.programs ? i.programs.length : 0} shaders · dpr ${renderer.getPixelRatio().toFixed(2)}${HQ.fx ? ' · HQ' : ''}${lite ? ' · lite' : ''}`; }
  STATS.update(); i.reset(); }
const paused = () => document.hidden || document.body.classList.contains('holo') || document.body.classList.contains('plan') || lost || !document.body.classList.contains('m3d');
let lastIn = 0, lastDraw = 0; ['pointerdown', 'pointermove', 'wheel', 'keydown', 'touchstart'].forEach(ev => addEventListener(ev, () => { lastIn = performance.now(); }, { passive: true, capture: true }));
const TICKS = []; /* small per-frame animations (candle flame) ride the main loop instead of their own endless rAF */
function frame(now) {
  requestAnimationFrame(frame);
  if (paused()) { last = now; return; }
  /* battery: when nobody is touching the room and the camera isn't flying, draw at ~30 fps instead of 60-120 */
  const idle = now - lastIn > 4000 && !cine.mode && !follow; if (idle && now - lastDraw < 30) return; lastDraw = now;
  for (const f of TICKS) f(now);
  if (STATS) statsTick(now);
  const dt = Math.min(.05, (now - last) / 1000); last = now; t += dt;
  /* slow-device check keeps watching (a phone that heats up later slows down too); the idle 30 fps cap is allowed for */
  if (!lite && t > 2 && !HQ.fx) { perfAcc += dt; perfN++; if (idle) perfCap++; if (perfN >= 90) { const slow = perfAcc / perfN > (perfCap > perfN / 2 ? .05 : .03); perfSlow = slow ? perfSlow + 1 : 0; if (slow && (!perfDone || perfSlow >= 2)) { lite = true; renderer.shadowMap.enabled = false; scene.traverse(o => { if (o.material) o.material.needsUpdate = true; }); resize(); } perfDone = true; perfAcc = perfN = perfCap = 0; } }
  hqWatch(dt); runAnims(dt);
  // idle frustration cycle
  if (W.state === 'sit' && !W.sitAct) { idleT += dt; if (idleT > (idleVar === 'type' ? 3.4 : idleVar === 'phone' ? 7 : idleVar === 'stare' ? 3.2 : idleVar === 'coffee' ? CUP_END : 2.2)) { const was = idleVar; if (idleVar === 'coffee' && coffee > 0) { coffee = Math.max(0, coffee - .25); if (!coffee) errandT = Math.min(errandT, 5); } idleT = 0; idleN++; idleVar = busy || away ? 'type' : IDLE[idleN % IDLE.length]; if (busy || calling || away) { } else if (was === 'phone') say(['…다시 일하자 😮‍💨', '(폰 내려놓기) 집중!', '헉 벌써 10분 지났네 😱'][idleN % 3], 1.5); else if (IDLE_SAY[idleVar]) say(idleVar === 'coffee' && coffee <= 0 ? '커피가 없네… 😩' : idleLine(idleVar), idleVar === 'phone' ? 2.2 : 1.7); }
    W.smart = idleVar === 'phone' && !busy && !away; }
  else if (W.sitAct) W.smart = W.sitAct === 'eatphone';
  applyPose(dt, t);
  if (held === 'cap') { handsMid(cap.position); }
  if (held === 'scroll') { handsMid(rolled.position); rolled.rotation.y = W.yaw; }
  chair.position.z = lerp(chair.position.z, W.state === 'sit' ? .78 : 1.3, 1 - Math.exp(-dt * 6));
  if (introOn || panicOn || chair.rotation.y) { chair.rotation.y = Math.abs(chair.rotation.y - chairTurn) < .002 ? chairTurn : lerp(chair.rotation.y, chairTurn, 1 - Math.exp(-dt * 8)); introTick(); }
  // monitor error flicker
  // spreadsheet for a while, then an error popup for a couple of seconds (was flipping every .9s, read as a glitch)
  if (night.inBag || W.out) { if (scrF !== -1) { scrF = -1; sx.fillStyle = '#05070d'; sx.fillRect(0, 0, 512, 300); sx.fillStyle = '#334155'; sx.font = `800 34px ${FONT}`; sx.textAlign = 'center'; sx.fillText(W.out ? '자리 비움 🚻' : 'z Z z', 256, 160); sx.textAlign = 'left'; scrTex.needsUpdate = true; } }
  else if (scrF === -1 || (scrT += dt) > (scrF ? 2.4 : 4 + (scrF0 % 3))) { scrT = 0; scrF = scrF ? 0 : 1 + ((scrF0 += 1 + Math.floor(Math.random() * 2)) % 3); drawScreen(scrF); } /* error popups in a varied order, not the same 3-step loop */
  // alarm lamp
  if (alarmT > 0) alarmT -= dt * SPEED;
  lampM.emissiveIntensity = alarmT > 0 ? (Math.sin(t * 22) > 0 ? 3 : .4) : .15;
  updateCam(dt);
  // cutaway: walls whose plane the camera is outside of drop to a low stub
  const cx = camera.position.x, cz = camera.position.z;
  walls.forEach(w => { const d = dirOf(w.k), out = cx * d.x + cz * d.z > AP - .2 ? 1 : 0; w.cut = lerp(w.cut, out, REDUCE ? 1 : 1 - Math.exp(-dt * 7));
    w.grp.scale.y = 1 - w.cut * .92; w.board.visible = w.frame.visible = w.cut < .5; for (const u of w.ups) u.visible = w.cut < .5;
    if (w.flash > 0) { w.flash -= dt * .8; w.board.material.emissiveIntensity = .12 + Math.max(0, w.flash) * .5; } });
  pillars.forEach((p, i) => { const a = walls[(i + 7) % 8], b = walls[i]; const s = 1 - Math.max(a.cut, b.cut) * .9; p.scale.y = s; /* the stub stays ~5 cm taller than the wall stubs and skirting: equal tops z-fought (blinking), e.g. at the open door's hinge */ p.position.y = H * s / 2; });
  holoTick(dt, t); word.tick(dt, t); ONE.tick(dt, t); dogTick(dt, t); ballTick(dt); themeTick(dt, t); phoneTick(dt, t); breakTick(dt, t); decorTick(dt, t); officeTick(dt, t);
  if (HQ.fx) HQ.fx.render(dt); else renderer.render(scene, camera);
  // DOM layer: wall labels, speech bubbles
  walls.forEach(w => { const d = dirOf(w.k); tmp.set(d.x * (AP - .25), H + .35 - (w.cut * 3), d.z * (AP - .25)); const q = proj(tmp);
    placeEl(labelEls[w.k], q, cine.mode || follow || (wallOpen >= 0 && wallOpen !== w.k) ? 0 : Math.max(0, 1 - w.cut * 2)); }); /* fades with the wall instead of popping at the halfway point */
  if (sayT > 0 && W.out) sayT = 0;
  if (sayT > 0) { sayT -= dt * SPEED; W.head.getWorldPosition(tmp); tmp.y += .55; const q = proj(tmp); bubW = sayT > 0 && q ? q : null; placeEl(bWork, q, Math.min(1, sayT * 3)); } else { placeEl(bWork, null, 0); bubW = null; }
  if (alarmT > 0) { alarmLamp.getWorldPosition(tmp); tmp.y += .3; placeEl(bAlarm, proj(tmp), 1); } else placeEl(bAlarm, null, 0);
}

/* ---------- little desk photo frame ("HANG IN THERE!" kitten), between the monitor and the phone ---------- */
{
  const pf = new THREE.Group(); desk.add(pf); pf.position.set(-.6, .775, -.6); pf.rotation.y = .3;
  const fw = .13, fh = fw * 497 / 320, wood2 = M(0x6b4423, { roughness: .5 });
  const tilt = new THREE.Group(); pf.add(tilt); tilt.rotation.x = -.16;
  BP.pfTilt = tilt; BP.pfF = mesh(new THREE.BoxGeometry(fw + .03, fh + .03, .014), wood2, tilt, 0, (fh + .03) / 2, 0);
  const ptex = new THREE.TextureLoader().load('./frame.jpg', () => { /* loaded */ }); ptex.colorSpace = THREE.SRGBColorSpace; ptex.anisotropy = MAXANI;
  mesh(new THREE.PlaneGeometry(fw, fh), new THREE.MeshStandardMaterial({ map: ptex, roughness: .35, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }), tilt, 0, (fh + .03) / 2, .009, false);
  const leg = mesh(new THREE.BoxGeometry(.03, fh * .8, .008), wood2, pf, 0, fh * .38, -.06, false); leg.rotation.x = .38; // easel stand behind
}

/* ---------- desk phone: every so often it rings (lover, boss, client, phishing, prank) ---------- */
const bPhone = $('#bPhone');
const phone = new THREE.Group(); desk.add(phone); phone.position.set(-.72, .775, -.36); phone.rotation.y = Math.atan2(.72, 1.02); // keypad faces the worker's seat
const phM = M(0x1f2937, { roughness: .35 });
BP.phB = mesh(new THREE.BoxGeometry(.26, .045, .21), phM, phone, 0, .0225, 0);
{ const kp = new THREE.Group(); phone.add(kp); kp.position.set(.045, .055, .0); kp.rotation.x = .28; // keypad slopes toward the worker
  BP.kp = kp; BP.phK = mesh(new THREE.BoxGeometry(.15, .03, .19), phM, kp, 0, 0, 0);
  mesh(new THREE.PlaneGeometry(.13, .17), new THREE.MeshBasicMaterial({ toneMapped: false, map: canvasTex(130, 170, (x, w, h) => { x.fillStyle = '#1f2937'; x.fillRect(0, 0, w, h); x.fillStyle = '#a7f3d0'; x.fillRect(12, 8, 106, 30); x.fillStyle = '#065f46'; x.font = '700 13px ui-monospace,monospace'; x.fillText('LINE 1  10:42', 18, 28);
    for (let i = 0; i < 12; i++) { const bx = 18 + (i % 3) * 34, by = 50 + Math.floor(i / 3) * 28; x.fillStyle = '#e5e7eb'; x.fillRect(bx, by, 26, 20); x.fillStyle = '#111827'; x.font = '800 13px sans-serif'; x.textAlign = 'center'; x.fillText('123456789*0#'[i], bx + 13, by + 15); x.textAlign = 'left'; } }) }), kp, 0, .0155, 0, false).rotation.x = -Math.PI / 2; }
BP.phC = mesh(new THREE.BoxGeometry(.075, .03, .21), M(0x111827, { roughness: .35 }), phone, -.085, .055, 0); // cradle
const phLed = mesh(new THREE.SphereGeometry(.011, 8, 6), new THREE.MeshStandardMaterial({ color: 0x14532d, emissive: 0x22c55e, emissiveIntensity: 0 }), phone, .1, .05, .1, false);
const handset = new THREE.Group(); scene.add(handset);
mesh(new THREE.BoxGeometry(.2, .035, .045), phM, handset, 0, 0, 0);
for (const s of [-1, 1]) mesh(new THREE.BoxGeometry(.055, .05, .06), phM, handset, s * .09, -.012, 0);
const CN = 16, cord = new THREE.Line(new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(new Float32Array(CN * 3), 3)), new THREE.LineBasicMaterial({ color: 0x111827 }));
cord.frustumCulled = false; scene.add(cord);
// Blender props (tools/blender/props.py): monitor, keyboard case, mug, desk phone + handset, photo frame, tube station, wall frames + trims
gltfL.load('models/props.glb', g => { const S = n => g.scene.getObjectByName(n);
  const add = (n, par, hide) => { const s = S(n); if (!s || !par) return null; const m = s.clone(); m.traverse(o => { if (o.isMesh) { o.castShadow = !lite; o.receiveShadow = true; } }); par.add(m); for (const o of hide) if (o) o.visible = false; return m; };
  add('monitor', desk, [BP.monB, BP.monN, BP.monP]); add('kbCase', kb.g, [BP.kbCase]);
  if (add('mug', mug, mug.children.slice(0, 3))) mug.material.visible = false;
  add('phoneBase', phone, [BP.phB]); add('phoneCradle', phone, [BP.phC]); add('phoneKeys', BP.kp, [BP.phK]); add('handset', handset, handset.children.slice(0, 3));
  add('photoFrame', BP.pfTilt, [BP.pfF]);
  add('laptopBase', intG, [BP.lapB]); add('laptopLid', BP.lid, [BP.lapL]); add('cactus', intG, [BP.pot, BP.cac]); add('thermos', intG, [BP.can]); if (BP.case) add('bookcase', bookStand, BP.case);
  add('stationBody', station, [station.children[0]]); add('stationHatch', hatch, hatch.children.slice(0, 2));
  const geo = n => { const s = S(n); let m = null; if (s) s.traverse(o => { if (o.isMesh && !m) m = o; }); return m && m.geometry; };
  const fG = geo('wallFrame'), sG = geo('skirting'), cG = geo('crown'), pG = geo('pillar'); if (pG) pillars.forEach(p => p.geometry = pG);
  walls.forEach(w => { const [, sk, cr] = w.grp.children; if (fG) w.frame.geometry = fG; if (sG) sk.geometry = sG; if (cG) cr.geometry = cG; });
}, undefined, e => console.warn('model props', e));
const cradle = new THREE.Vector3(), cradleQ = new THREE.Quaternion(), qEar = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 0, 1), Math.PI / 2);
const CALLS = [
  { who: '💕 자기', mood: 'love', lines: ['응 자기야~ 😊', '아니 아직 회사지 ㅠㅠ', '나도 보고 싶어 💕', '이따 저녁 뭐 먹을까?', '응응 끊어~ 사랑해 😘'] },
  { who: '😠 김 부장님', mood: 'boss', lines: ['네! 부장님!', '아… 그 보고서요? 지금 하고…', '네, 네, 네… 죄송합니다 🙇', '오늘까지요?! …네 알겠습니다', '(뚝) …하아 😮‍💨'] },
  { who: '🤝 거래처 박 사장님', mood: 'bow', lines: ['아이고~ 사장님! 😁', '그럼요 그럼요, 저희가 최선을…', '하하하 역시 사장님 안목이 👍', '다음 주 골프요? 당연히 가야죠!', '네~ 들어가십시오 🙇🙇'] },
  { who: '☎️ 02-1234-XXXX', mood: 'phish', lines: ['네 여보세요?', '…서울중앙지검이요?', '제 계좌가 범죄에 연루됐다고요?', '…저 지금 엑셀 하느라 바빠요 😑', '(쾅) 보이스피싱이잖아 🚫'] },
  { who: '❓ 발신자 표시 제한', mood: 'prank', lines: ['여보세요?', '……여보세요?', '누구세요??', '(킥킥 웃음소리) …', '장난전화 하지 마세요! 💢'] },
];
let calling = null, ringing = 0, onEar = false, callT = 60 + Math.random() * 90, lastCall = -1;
async function startCall(c) {
  if (calling || busy || away || pomoScene || W.state !== 'sit' || Math.hypot(W.x - SEAT[0], W.z - SEAT[1]) > .1) return;
  if (!c) { let i; do i = Math.floor(Math.random() * CALLS.length); while (i === lastCall); lastCall = i; c = CALLS[i]; }
  calling = c; ringing = 1; idleVar = 'type'; idleT = 0; bPhone.textContent = '📞 따르릉! ' + c.who; sfx.ring();
  await wait(2.4);
  W.call = 'pick'; await wait(.35); ringing = 0; onEar = true; W.call = c.mood;
  if (c.mood === 'bow') W.state = 'stand';
  for (const ln of c.lines) { say(ln, 1.75); await wait(1.9); }
  if (c.mood === 'phish') { sfx.thunk(); A.haptic(20); }
  W.state = 'sit'; W.call = 'pick'; await wait(.35); onEar = false; W.call = null; idleVar = 'type'; idleT = 0;
  calling = null; callT = 180 + Math.random() * 240;
}
function callPose(P, t) {
  const m = W.call;
  if (m === 'pick') { Object.assign(P, { lx: -1.1, ly: -.1, lz: .15, lex: -1.0 }); return; }
  // handset at the cheek: upper arm forward at shoulder height, forearm folded up (solved so the hand lands by the ear)
  Object.assign(P, { lx: -2.2, ly: -.2, lz: -.1, lex: -2.0, hz: -.06 });
  if (m === 'love') { P.sp = -.1; P.hy = Math.sin(t * 1.5) * .22; P.hz = -.28; P.rx = -.45; P.rex = -1.5 + Math.sin(t * 3) * .2; }
  else if (m === 'boss') { P.sp = .3; P.hx = .25 + Math.sin(t * 7) * .15; }
  else if (m === 'bow') { const b = Math.max(0, Math.sin(t * 3.2)); P.sp = .12 + b * .6; P.hx = .2 + b * .2; P.rx = -.25; P.rex = -.35; }
  else if (m === 'phish') { P.hx = -.05; P.hy = Math.sin(t * .8) * .15; P.sp = .05; }
  else if (m === 'prank') { P.hy = Math.sin(t * 9) * .3; P.hx = .05; }
}
const cradleTurn = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), Math.PI / 2);
const cordA = new THREE.Vector3(), cordB = new THREE.Vector3(), cordLastA = new THREE.Vector3(), cordLastB = new THREE.Vector3(1e3, 0, 0), cordPts = [], cordN = new THREE.Vector3(), cordS = new THREE.Vector3();
const cordMat = M(0x1b1f27, { roughness: .45 });
const coil = new THREE.Mesh(new THREE.BufferGeometry(), cordMat); scene.add(coil); coil.frustumCulled = false; scene.remove(cord);
const RING_MAX = 320, RING_GAP = .0078, RING_R = .0102;
const rings = new THREE.InstancedMesh(new THREE.TorusGeometry(RING_R, .0036, 6, 14), cordMat, RING_MAX); rings.frustumCulled = false; rings.castShadow = true; scene.add(rings);
const ringO = new THREE.Object3D(), ringT = new THREE.Vector3(), ringZ = new THREE.Vector3(0, 0, 1), ringTilt = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), .12);
function buildCord(onE) {
  const a = cordA, b = cordB, N = 120; cordPts.length = 0;
  // worker frame: L = his left (the handset hand), F = facing
  const F = tmp.set(Math.sin(W.yaw), 0, Math.cos(W.yaw)).clone(), L = new THREE.Vector3(Math.cos(W.yaw), 0, -Math.sin(W.yaw));
  const at = (l, f, y) => new THREE.Vector3(W.x + L.x * l + F.x * f, y, W.z + L.z * l + F.z * f);
  let curve;
  if (onE) {
    // jack -> toward him on the desk -> over the desk's front edge on his left -> sags beside the chair -> up outside his arm -> handset
    const m = a.clone().lerp(b, .5).addScaledVector(L, .1); m.y = Math.min(a.y, b.y) + .02;
    curve = new THREE.CatmullRomCurve3([a.clone(), new THREE.Vector3(a.x, a.y + .05, a.z), a.clone().lerp(m, .6).setY(m.y + .03), m,
      b.clone().addScaledVector(L, .08).add(new THREE.Vector3(0, -.14, 0)), b.clone()], false, 'centripetal');
  } else { // resting: the coil lies on the desk in a loose U beside the phone
    const mid = a.clone().add(b).multiplyScalar(.5); const dy = .79 + RING_R;
    curve = new THREE.CatmullRomCurve3([a.clone(), new THREE.Vector3(a.x - .02, dy, a.z + .07), new THREE.Vector3(mid.x - .05, dy, mid.z + .17), new THREE.Vector3(b.x - .06, dy, b.z + .08), b.clone()], false, 'centripetal'); }
  W.spine.updateWorldMatrix(true, false); const cq = new THREE.Vector3(), CB = [.21 + .022, -.02, .58, .12 + .022];
  for (let i = 0; i <= N; i++) { const k = i / N, p = curve.getPoint(k);
    if (Math.abs(p.x) < 1.07 && p.z > -.82 && p.z < .22) p.y = Math.max(p.y, .79 + RING_R); // rests on the desk top, never through it
    if (onE) { // never inside his torso: push the cord out through the nearest face of the chest box (it may rest on his shirt)
      W.spine.worldToLocal(cq.copy(p));
      if (Math.abs(cq.x) < CB[0] && cq.y > CB[1] && cq.y < CB[2] && Math.abs(cq.z) < CB[3]) {
        const ox = CB[0] - Math.abs(cq.x), oz = CB[3] - Math.abs(cq.z);
        if (oz <= ox) cq.z = Math.sign(cq.z || 1) * CB[3]; else cq.x = Math.sign(cq.x || 1) * CB[0];
        W.spine.localToWorld(p.copy(cq)); } }
    cordPts.push(p); }
  // core wire along the whole path (shows as the straight tails at both plugs)
  coil.geometry.dispose(); coil.geometry = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(cordPts), 160, .0026, 6, false);
  // packed rings, spread evenly along the coiled stretch; a long pull stretches the spacing like a real cord
  const cum = [0]; for (let i = 1; i < cordPts.length; i++) cum.push(cum[i - 1] + cordPts[i].distanceTo(cordPts[i - 1]));
  const len = cum[cum.length - 1], tail = Math.min(.06, len * .12), span = Math.max(0, len - tail * 2);
  const n = Math.min(RING_MAX, Math.floor(span / RING_GAP)), gap = n > 1 ? span / (n - 1) : 0; let j = 1;
  for (let i = 0; i < n; i++) { const d = tail + i * gap; while (j < cum.length - 1 && cum[j] < d) j++;
    const p0 = cordPts[j - 1], p1 = cordPts[j], u = (d - cum[j - 1]) / Math.max(1e-6, cum[j] - cum[j - 1]);
    ringO.position.lerpVectors(p0, p1, u); ringT.subVectors(p1, p0).normalize();
    ringO.quaternion.setFromUnitVectors(ringZ, ringT).multiply(ringTilt); ringO.updateMatrix(); rings.setMatrixAt(i, ringO.matrix); }
  rings.count = n; rings.instanceMatrix.needsUpdate = true; }
function phoneTick(dt, t) {
  phone.updateWorldMatrix(true, false); cradle.set(-.085, .085, 0).applyMatrix4(phone.matrixWorld); phone.getWorldQuaternion(cradleQ); cradleQ.multiply(cradleTurn);
  if (onEar) { W.L.hand.getWorldPosition(handset.position); W.head.getWorldQuaternion(handset.quaternion); handset.quaternion.multiply(qEar); }
  else { handset.position.copy(cradle); handset.quaternion.copy(cradleQ); if (ringing && !REDUCE) { handset.position.y += Math.abs(Math.sin(t * 40)) * .015; handset.rotateZ(Math.sin(t * 55) * .07); } }
  cordA.set(-.12, .02, .1).applyMatrix4(phone.matrixWorld);                       // jack on the base's front-left corner
  handset.updateMatrixWorld(true); cordB.set(-.1, -.012, 0).applyMatrix4(handset.matrixWorld); // mouthpiece end of the handset
  if (cordA.distanceToSquared(cordLastA) > 1e-6 || cordB.distanceToSquared(cordLastB) > 1e-6) { cordLastA.copy(cordA); cordLastB.copy(cordB); buildCord(onEar); }
  phLed.material.emissiveIntensity = ringing ? (Math.sin(t * 16) > 0 ? 2.2 : 0) : .25;
  if (A.S.set.calls !== 0 && !calling && !busy && !away && W.state === 'sit' && !W.sitAct && scrollEl.hidden && Math.hypot(W.x - SEAT[0], W.z - SEAT[1]) < .1 && !nightPhase() && !mealPhase() && !pomoEnd && !pomoScene && !panicOn && !introOn) { callT -= dt; if (callT <= 0) startCall(); }
  if (ringing) { phone.getWorldPosition(tmp); tmp.y += .4; placeEl(bPhone, proj(tmp), 1); } else placeEl(bPhone, null, 0);
}

/* ---------- break area: water cooler + snack vending machine, and the coffee mug ---------- */
const coolerG = new THREE.Group(); scene.add(coolerG); coolerG.position.set(-3.3, 0, -.6); coolerG.rotation.y = Math.PI / 2;
mesh(new THREE.BoxGeometry(.4, .95, .4), M(0xf1f5f9, { roughness: .4 }), coolerG, 0, .475, 0);
mesh(new THREE.BoxGeometry(.26, .03, .1), M(0x94a3b8), coolerG, 0, .62, .23);
mesh(new THREE.BoxGeometry(.05, .06, .06), M(0x3b82f6), coolerG, -.07, .86, .22); mesh(new THREE.BoxGeometry(.05, .06, .06), M(0xef4444), coolerG, .07, .86, .22);
mesh(new THREE.CylinderGeometry(.07, .1, .1, 16), M(0xe2e8f0), coolerG, 0, 1.0, 0);
swapModel('models/cooler.glb', coolerG, coolerG.children.slice(0, 5), null, true); // Blender cabinet, taps, tray, collar; the bottle, bubbles and stream stay (animated)
const bottle = mesh(new THREE.CylinderGeometry(.17, .17, .5, 24), new THREE.MeshPhysicalMaterial({ color: 0x7dd3fc, transparent: true, opacity: .55, roughness: .05, clearcoat: 1 }), coolerG, 0, 1.3, 0, false);
const bubbles = Array.from({ length: 6 }, (_, i) => mesh(new THREE.SphereGeometry(.018, 8, 6), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: .8 }), coolerG, (i % 3 - 1) * .06, 1.08, ((i >> 1) % 2 - .5) * .08, false));
bubbles.forEach(b => b.visible = false);
const stream = mesh(new THREE.CylinderGeometry(.008, .008, .16, 6), new THREE.MeshBasicMaterial({ color: 0x93c5fd, transparent: true, opacity: .8 }), coolerG, -.07, .76, .24, false); stream.visible = false;
const cup = mesh(new THREE.CylinderGeometry(.032, .022, .075, 14), M(0xffffff, { roughness: .9 }), scene, 0, 0, 0); cup.visible = false; cup.userData.sip = { h: .0375, r: .03 };

const vendG = new THREE.Group(); scene.add(vendG); vendG.position.set(-3.55, 0, .7); vendG.rotation.y = Math.PI / 2;
// US-style glass-front snack machine: hollow cabinet, lit white interior, 5 rows x 5 spiral coils (A1..E5),
// wrapped snacks 3 deep per coil, price strips, keypad + LCD, coin slot, bill acceptor, card reader, pickup bin
function E(c, i = 1.2) { return new THREE.MeshStandardMaterial({ color: c, emissive: c, emissiveIntensity: i, roughness: .4 }); }
function canvasTex(w, h, draw) { const cv = document.createElement('canvas'); cv.width = w; cv.height = h; draw(cv.getContext('2d'), w, h); const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = MAXANI; return t; }
const body = M(0x1f2937, { roughness: .4, metalness: .3 }), trim = M(0xdc2626, { roughness: .35, metalness: .2 });
const VX = -.1, VW = .57, VY = 1.09, VH = 1.14; // window
mesh(new THREE.BoxGeometry(.85, .5, .7), body, vendG, 0, .25, 0);                 // base
mesh(new THREE.BoxGeometry(.85, .14, .7), trim, vendG, 0, 1.73, 0);               // top band
mesh(new THREE.BoxGeometry(.04, VH, .7), body, vendG, -.405, VY, 0);              // left side
mesh(new THREE.BoxGeometry(.24, VH, .7), trim, vendG, .305, VY, 0);               // control column
mesh(new THREE.BoxGeometry(VW, VH, .03), M(0xf8fafc, { roughness: .8 }), vendG, VX, VY, -.335, false); // white interior back
mesh(new THREE.BoxGeometry(VW - .02, .015, .02), E(0xffffff, .9), vendG, VX, 1.648, .3, false);         // LED strip
swapModel('models/vend_snack.glb', vendG, vendG.children.slice(0, 4), () => flatten(vendG, new Set([glass])), true); // Blender cabinet (tools/blender/vending.py); everything else stays
const glass = mesh(new THREE.PlaneGeometry(VW, VH), new THREE.MeshPhysicalMaterial({ color: 0xdbeafe, transparent: true, opacity: .1, roughness: 0, clearcoat: 1, depthWrite: false }), vendG, VX, VY, .352, false);
const SNACKS = [{ n: '🍫 초코바' }, { n: '🥔 감자칩' }, { n: '🍪 쿠키' }, { n: '🍬 젤리' }];
// fake brands only (no real trademarks)
const WRAP = [
  [['CHOCO', '#4a2511', '#fbbf24'], ['NUTZ', '#dc2626', '#fff'], ['CARAMEL', '#f59e0b', '#4a2511'], ['PEANUT', '#1e3a8a', '#fde047'], ['WAFER', '#be185d', '#fff']],
  [['GUMMY', '#a21caf', '#fde047'], ['SOUR', '#16a34a', '#fff'], ['MINTS', '#e0f2fe', '#0369a1'], ['FRUIT', '#f97316', '#fff'], ['GUM', '#0ea5e9', '#fff']],
  [['CRUNCH', '#facc15', '#b91c1c'], ['NACHO', '#ea580c', '#fff'], ['SALT+V', '#e0f2fe', '#1d4ed8'], ['BBQ', '#7f1d1d', '#fde68a'], ['CHEESE', '#fb923c', '#7c2d12']],
  [['PRETZEL', '#92400e', '#fef3c7'], ['POPCORN', '#fef08a', '#dc2626'], ['RIPPLE', '#2563eb', '#fff'], ['ONION', '#15803d', '#fef9c3'], ['TORTILLA', '#dc2626', '#fde047']],
  [['COOKIE', '#1d4ed8', '#fff'], ['MUFFIN', '#7c3aed', '#fef3c7'], ['OATMEAL', '#d97706', '#fff'], ['DONUT', '#ec4899', '#fff'], ['BROWNIE', '#3f1d0b', '#fcd34d']],
];
const ROWCAT = [0, 3, 1, 1, 2], ROWGEO = [[.085, .1, .02], [.07, .09, .02], [.09, .13, .035], [.09, .13, .035], [.09, .11, .03]];
const coilGeo = (() => { const pts = []; for (let i = 0; i <= 120; i++) { const a = i / 120 * TAU * 5; pts.push(new THREE.Vector3(Math.cos(a) * .036, Math.sin(a) * .036 + .036, .19 - i / 120 * .42)); } return new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 160, .0035, 5); })();
const coilM = M(0xcbd5e1, { metalness: .85, roughness: .25 }), side = M(0xe5e7eb, { roughness: .6 });
const shelf = [], ROWY = [1.5, 1.285, 1.07, .855, .64];
// all 25 wrappers share one 480x640 atlas (5x5 tiles of 96x128), so every snack is a single-material box and all 75 merge into
// one draw (they were 6 materials each: 450 draws). The 25 front ones stay as hidden placeholders: the snack errand copies one.
const ATL = document.createElement('canvas'); ATL.width = 480; ATL.height = 640; const atx = ATL.getContext('2d');
const atlas = new THREE.CanvasTexture(ATL); atlas.colorSpace = THREE.SRGBColorSpace; atlas.anisotropy = MAXANI;
const snackM = new THREE.MeshStandardMaterial({ map: atlas, roughness: .45, metalness: .12 }), snacks = [], coils = [];
ROWY.forEach((y, r) => {
  mesh(new THREE.BoxGeometry(VW - .01, .012, .5), M(0x94a3b8, { metalness: .5, roughness: .4 }), vendG, VX, y, -.04, false);
  mesh(new THREE.PlaneGeometry(VW - .01, .032), new THREE.MeshBasicMaterial({ map: canvasTex(512, 32, (x, w, h) => { x.fillStyle = '#111827'; x.fillRect(0, 0, w, h); x.font = `800 19px ${FONT}`; x.textBaseline = 'middle'; x.textAlign = 'center';
    for (let c = 0; c < 5; c++) { x.fillStyle = '#fde047'; x.fillText(`${'ABCDE'[r]}${c + 1}`, w / 5 * c + 30, h / 2 + 1); x.fillStyle = '#fff'; x.fillText(`$${(1 + ((r * 5 + c) % 4) * .25).toFixed(2)}`, w / 5 * c + 72, h / 2 + 1); } }), toneMapped: false }), vendG, VX, y - .022, .214, false);
  const [gw, gh, gd] = ROWGEO[r];
  for (let c = 0; c < 5; c++) {
    const cx = VX - VW / 2 + VW / 10 + c * VW / 5, [word, bg, fg] = WRAP[r][c];
    { const x = atx, w = 96, h = 128; x.save(); x.translate(c * w, r * h); x.fillStyle = bg; x.fillRect(0, 0, w, h); x.fillStyle = fg; x.globalAlpha = .9; x.fillRect(0, h * .62, w, h * .1); x.globalAlpha = 1;
      x.font = `900 ${word.length > 6 ? 17 : 22}px ${FONT}`; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(word, w / 2, h * .4); x.fillStyle = 'rgba(255,255,255,.35)'; x.fillRect(0, 0, w, 6); x.restore(); }
    // front face (+z, vertices 16..19) shows the tile; the other faces sample a plain patch of the wrapper colour inside it
    const geo = new THREE.BoxGeometry(gw, gh, gd), uv = geo.attributes.uv, top = 1 - r * 128 / 640, bu = (c * 96 + 4) / 480, bv = 1 - (r * 128 + 72) / 640;
    for (let i = 0; i < uv.count; i++) { if (i >= 16 && i < 20) uv.setXY(i, (c * 96 + uv.getX(i) * 96) / 480, top - (1 - uv.getY(i)) * .2); else uv.setXY(i, bu, bv); }
    geo.clearGroups();
    const coil = new THREE.Mesh(coilGeo, coilM); coil.position.set(cx, y + .006, 0); vendG.add(coil); coils.push(coil);
    for (let d = 0; d < 3; d++) { const m = new THREE.Mesh(geo, snackM); m.position.set(cx, y + .006 + gh / 2, .15 - d * .14); m.rotation.z = (hash(word + d) % 7 - 3) * .01; vendG.add(m); snacks.push(m);
      if (d === 0) { m.userData.snack = ROWCAT[r]; shelf.push(m); } }
  }
});
atlas.needsUpdate = true;
mergeStatic(coils); mergeStatic(snacks, { hide: true }); for (const m of snacks) if (!m.userData.snack && m.userData.snack !== 0) vendG.remove(m); // back rows go; front ones stay hidden
// control column (front face z .352)
const CZ = .356;
mesh(new THREE.PlaneGeometry(.17, .06), new THREE.MeshBasicMaterial({ map: canvasTex(170, 60, (x, w, h) => { x.fillStyle = '#052e16'; x.fillRect(0, 0, w, h); x.fillStyle = '#4ade80'; x.font = `800 30px ui-monospace,monospace`; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText('$1.25', w / 2, h / 2 + 2); }), toneMapped: false }), vendG, .305, 1.56, CZ, false);
{ const keys = []; for (let i = 0; i < 12; i++) keys.push(mesh(new THREE.BoxGeometry(.042, .03, .012), side, vendG, .245 + (i % 3) * .06, 1.45 - Math.floor(i / 3) * .042, CZ, false)); mergeStatic(keys); }
mesh(new THREE.PlaneGeometry(.17, .17), new THREE.MeshBasicMaterial({ map: canvasTex(170, 170, (x, w, h) => { x.fillStyle = 'rgba(0,0,0,0)'; x.clearRect(0, 0, w, h); x.fillStyle = '#111827'; x.font = `800 22px ${FONT}`; x.textAlign = 'center'; x.textBaseline = 'middle';
  ['A', 'B', 'C', 'D', 'E', '1', '2', '3', '4', '5', '*', '#'].forEach((s, i) => x.fillText(s, 26 + (i % 3) * 60, 22 + Math.floor(i / 3) * 42)); }), transparent: true, toneMapped: false }), vendG, .305, 1.387, CZ + .007, false);
mesh(new THREE.BoxGeometry(.012, .06, .012), M(0x0b0f19), vendG, .37, 1.24, CZ, false);                    // coin slot
mesh(new THREE.BoxGeometry(.13, .055, .02), M(0x0b0f19), vendG, .29, 1.15, CZ, false);                     // bill acceptor
mesh(new THREE.BoxGeometry(.1, .008, .022), E(0x22c55e, 1.4), vendG, .29, 1.14, CZ + .002, false);
mesh(new THREE.BoxGeometry(.09, .12, .02), M(0x374151), vendG, .305, .99, CZ, false);                      // card reader
mesh(new THREE.PlaneGeometry(.06, .06), new THREE.MeshBasicMaterial({ map: canvasTex(64, 64, (x, w, h) => { x.fillStyle = '#374151'; x.fillRect(0, 0, w, h); x.strokeStyle = '#93c5fd'; x.lineWidth = 4; for (let i = 1; i < 4; i++) { x.beginPath(); x.arc(14, 32, i * 11, -.8, .8); x.stroke(); } }), toneMapped: false }), vendG, .305, 1.0, CZ + .011, false);
mesh(new THREE.BoxGeometry(.08, .05, .04), M(0x0b0f19), vendG, .305, .7, CZ, false);                        // coin return
mesh(new THREE.BoxGeometry(.52, .19, .02), M(0x0b0f19), vendG, VX, .3, .351, false);                        // pickup bin
mesh(new THREE.BoxGeometry(.5, .15, .012), M(0x374151, { roughness: .3, metalness: .4 }), vendG, VX, .31, .362, false);
mesh(new THREE.PlaneGeometry(.2, .04), new THREE.MeshBasicMaterial({ map: canvasTex(200, 40, (x, w, h) => { x.fillStyle = '#374151'; x.fillRect(0, 0, w, h); x.fillStyle = '#fff'; x.font = `900 26px ${FONT}`; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText('PUSH', w / 2, h / 2 + 1); }), toneMapped: false }), vendG, VX, .31, .37, false);
mesh(new THREE.PlaneGeometry(.78, .11), new THREE.MeshBasicMaterial({ map: canvasTex(390, 56, (x, w, h) => { x.fillStyle = '#dc2626'; x.fillRect(0, 0, w, h); x.fillStyle = '#fff'; x.font = `900 40px ${FONT}`; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText('SNACKS', w / 2, h / 2 + 2); }), toneMapped: false }), vendG, 0, 1.73, .352, false);

/* ---------- coffee station: small table next to the cooler, drip coffee maker, cups, napkins ---------- */
const coffeeG = new THREE.Group(); scene.add(coffeeG); coffeeG.position.set(-3.3, 0, -1.55); coffeeG.rotation.y = Math.PI / 2;
{ const tw = M(0xb08355, { roughness: .55 });
  mesh(new THREE.BoxGeometry(.78, .04, .48), tw, coffeeG, 0, .78, 0);
  for (const [x, z] of [[-.35, -.2], [.35, -.2], [-.35, .2], [.35, .2]]) mesh(new THREE.BoxGeometry(.04, .76, .04), metal, coffeeG, x, .38, z);
  mesh(new THREE.BoxGeometry(.72, .02, .42), tw, coffeeG, 0, .25, 0);
  const blk = M(0x111827, { roughness: .35 });
  mesh(new THREE.BoxGeometry(.26, .035, .24), blk, coffeeG, 0, .818, 0);          // base / warming plate
  mesh(new THREE.BoxGeometry(.26, .4, .1), blk, coffeeG, 0, 1.0, -.07);           // tower
  mesh(new THREE.BoxGeometry(.26, .08, .24), blk, coffeeG, 0, 1.24, 0);           // hood
  mesh(new THREE.SphereGeometry(.011, 8, 6), E(0xef4444, 2), coffeeG, .09, 1.12, -.018, false); // power LED
  mesh(new THREE.PlaneGeometry(.15, .045), new THREE.MeshBasicMaterial({ map: canvasTex(150, 45, (x, w, h) => { x.fillStyle = '#111827'; x.fillRect(0, 0, w, h); x.fillStyle = '#fbbf24'; x.font = `800 24px ${FONT}`; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText('COFFEE', w / 2, h / 2 + 1); }), toneMapped: false }), coffeeG, -.02, 1.24, .129, false);
}
swapModel('models/coffee.glb', coffeeG, coffeeG.children.slice(0, 9), () => flatten(coffeeG), true); // Blender table + machine body; LED, label, carafe, cups stay
const carafe = new THREE.Group(); coffeeG.add(carafe); carafe.position.set(0, .836, .04);
mesh(new THREE.CylinderGeometry(.062, .068, .15, 18), new THREE.MeshPhysicalMaterial({ color: 0xe0f2fe, transparent: true, opacity: .35, roughness: .05, depthWrite: false }), carafe, 0, .075, 0, false);
const brew = mesh(new THREE.CylinderGeometry(.058, .064, .08, 18), M(0x3b1f0e, { roughness: .25 }), carafe, 0, .042, 0, false);
mesh(new THREE.BoxGeometry(.02, .09, .03), M(0x111827), carafe, .075, .08, 0, false);
mesh(new THREE.CylinderGeometry(.064, .062, .025, 18), M(0x111827), carafe, 0, .155, 0, false);
const napkins = M(0xffffff, { roughness: 1 });
for (let i = 0; i < 6; i++) { const n = mesh(new THREE.BoxGeometry(.13, .008, .13), napkins, coffeeG, .25, .806 + i * .009, .07, false); n.rotation.y = (i % 3 - 1) * .08; }
for (let i = 0; i < 5; i++) mesh(new THREE.CylinderGeometry(.036, .027, .085, 14), M(0xffffff, { roughness: .9 }), coffeeG, -.26, .843 + i * .022, .06, i === 0);
mesh(new THREE.BoxGeometry(.08, .06, .06), M(0xd97706, { roughness: .6 }), coffeeG, -.26, .83, -.12);   // sugar caddy
const COFFEE_AT = [-2.62, -1.55];
// coffee in the mug + steam
let coffee = 1, mugK = 0, mugCarry = false;
const MUG_HOME = mug.position.clone();
const coffeeTop = mesh(new THREE.CircleGeometry(.043, 20), M(0x3b1f0e, { roughness: .3 }), mug, 0, .045, 0, false); coffeeTop.rotation.x = -Math.PI / 2;
const steam = Array.from({ length: 3 }, (_, i) => mesh(new THREE.SphereGeometry(.025, 8, 6), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: .35, depthWrite: false }), scene, 0, 0, 0, false));

let away = false, errandT = 40 + Math.random() * 30, heldR = null;
const COOL_AT = [-2.62, -.6], VEND_AT = [-2.72, .7], BREAK_WP = [-1.45, .85];
async function errand(kind) {
  if (away || busy || calling || pomoScene || panicOn || W.state !== 'sit') return false;
  away = true; idleVar = 'type'; idleT = 0;
  if (kind === 'cooler') {
    say(coffee <= .25 ? '커피 리필하러… ☕' : '목 마르다… 💧', 1.3); W.state = 'stand'; await wait(.55);
    await walk([HUB, BREAK_WP, COOL_AT]); W.yawT = -Math.PI / 2; await wait(.3);
    cup.visible = true; heldR = cup; W.arms = 'pour'; await wait(.45);
    stream.visible = true; bubbles.forEach(b => b.visible = true); sfx.glug(); await wait(1.5); stream.visible = false; bubbles.forEach(b => b.visible = false);
    W.arms = 'drink'; say('꿀꺽꿀꺽 💧', 1.2); await wait(1.4); W.arms = null; say('캬~ 살 것 같다 😌', 1.2);
    await wait(.5); cup.visible = false; heldR = null;
  } else if (kind === 'coffee') {
    say(coffee <= .25 ? '커피 수혈이 필요해… ☕' : '커피 한 잔 더… ☕', 1.3); W.state = 'stand'; await wait(.45);
    mugCarry = true; W.arms = 'mug'; await walk([HUB, BREAK_WP, COFFEE_AT]); W.yawT = -Math.PI / 2; await wait(.3);
    W.arms = 'pour'; await wait(.35);
    // lift the carafe and tip it toward the mug
    const c0 = carafe.position.clone(); await step(.4, u => { carafe.position.set(c0.x, c0.y + .12 * ease(u), c0.z + .1 * ease(u)); carafe.rotation.x = .9 * ease(u); });
    sfx.glug(); await step(1.3, u => { coffee = Math.max(coffee, u); brew.scale.y = 1 - u * .35; });
    await step(.35, u => { carafe.position.set(c0.x, c0.y + .12 * (1 - u), c0.z + .1 * (1 - u)); carafe.rotation.x = .9 * (1 - u); });
    coffee = 1; W.arms = 'mug'; say('갓 내린 커피 ☕✨', 1.2); await wait(.5);
  } else if (kind === 'soda') { await sodaErrand();
  } else if (kind === 'break') { await snackBreak();
  } else {
    const pick = Math.floor(Math.random() * 4), sn = SNACKS[pick], stuck = Math.random() < .25;
    say(['출출하네… 🍫', '당 떨어진다…', '간식 타임! 🍪'][Math.floor(Math.random() * 3)], 1.3); W.state = 'stand'; await wait(.55);
    await walk([HUB, BREAK_WP, VEND_AT]);
    const got = await vmSnack(stuck); W.arms = 'eat'; say(`냠냠 ${got.word} 😋`, 1.6); await wait(1.8);
    W.arms = null; say(stuck ? '고생해서 먹으니 더 맛있네 😋' : '역시 이 맛이지 😋', 1.2); await wait(.6); heldR = null; scene.remove(got.item);
  }
  await walk([BREAK_WP, HUB, SEAT]); W.yawT = Math.PI; await wait(.2); W.state = 'sit'; W.arms = null; mugCarry = false; idleVar = 'coffee'; idleT = 4.0;
  away = false; errandT = 150 + Math.random() * 150; return true;
}
// ---- snack break (~5 min): crackers from the machine, eaten at the dining table; the intern sometimes joins ----
function mkCrackers() {
  const g = new THREE.Group(); scene.add(g); g.visible = false;
  mesh(new THREE.CylinderGeometry(.1, .085, .014, 24), M(0xffffff, { roughness: .35 }), g, 0, .007, 0, false);
  const crM = M(0xd99a3e, { roughness: .85 }), cr = [];
  for (let i = 0; i < 7; i++) { const r = i ? .045 : 0, c = mesh(new THREE.BoxGeometry(.046, .008, .046), crM, g, Math.cos(i * 2.4) * r, .019 + (i % 3) * .008, Math.sin(i * 2.4) * r, false); c.rotation.y = i * .7; cr.push(c); }
  const box = new THREE.Group(); g.add(box); box.position.set(.17, .065, -.03); box.rotation.y = -.3;
  mesh(new THREE.BoxGeometry(.085, .13, .04), M(0xb91c1c, { roughness: .5 }), box, 0, 0, 0, false);
  mesh(new THREE.BoxGeometry(.06, .045, .041), M(0xfbbf24, { roughness: .5 }), box, 0, .012, 0, false);
  g.userData.cr = cr; return g;
}
const mkCracker = () => { const c = mesh(new THREE.BoxGeometry(.046, .008, .046), M(0xd99a3e, { roughness: .85 }), scene, 0, 0, 0, false); c.visible = false; return c; };
const wPlate = mkCrackers(), iPlate = mkCrackers(), wCrk = mkCracker(), iCrk = mkCracker();
wCrk.userData.bite = iCrk.userData.bite = { axis: 'z', L: .023 };
const wBox = mesh(new THREE.BoxGeometry(.085, .13, .04), M(0xb91c1c, { roughness: .5 }), scene, 0, 0, 0, false); wBox.visible = false;
const crunch = () => alarmOn() && noise(.09, 2200, 5200, .04);
let lastBreak = performance.now() - 17 * 60e3;   // first break possible after a few minutes, then at most every ~20 min
const breakStop = () => queue.length > 0 || calling || introOn || panicOn || mealPhase() || nightPhase();
const W_BREAK = ['(바삭) 이 맛이야 😋', '잠깐 쉬어야 일도 잘 되지 ☕', '5분만… 딱 5분만 🙏', '크래커엔 역시 커피지', '아~ 머리 식는다 😌', '(창밖 멍…) ☁️', '(바삭바삭) 🍘', '쉬는 것도 일이다… 암 그렇고 말고'];
const CRACKER_TALK = [['인턴도 간식 타임이야?', '네! 선배님 따라 하는 중이에요 😆'], ['그 과자 맛있어?', '하나 드실래요? 🍪', '…고마워 (바삭)'], ['5분만 쉬고 다시 달리자', '넵! 딱 5분만요 🫡'], ['부스러기 흘리지 마~', '선배님 입가에 묻었어요 😂', '헉 (슥슥)'], ['요즘 일은 할 만해?', '선배님 덕분에요! (진심 반 아부 반) 😇'], ['이거 먹고 보고서 마무리하자', '(바삭) …넵 🥲']];
async function snackBreak() {
  lastBreak = performance.now();
  say(['슬슬 당 떨어진다… 간식 타임 🍘', '5분만 쉬었다 할까? 🍪', '크래커 먹으면서 잠깐 쉬자~'][Math.floor(Math.random() * 3)], 1.6); W.state = 'stand'; await wait(.6);
  if (intern.here && !intern.gone && intern.where === 'desk' && !intern.errand && !intern.meal && !inter.on && Math.random() < .5) {
    say('인턴! 같이 과자 먹을래? 🍪', 1.6); await wait(1.4); sayI('좋아요!! 금방 갈게요 😋', 1.6); internErrand('snackbreak');
  }
  await walk([HUB, BREAK_WP, VEND_AT]);
  await vmSnack(false, wBox, [2, 0]); W.arms = null; say('크래커 득템 🍘', 1.1);
  await walk([COFFEE_AT, TABLE_SEAT]); W.yawT = Math.PI; await wait(.25);
  heldR = null; wBox.visible = false; wPlate.position.set(TABLE[0], .765, TABLE[1] + .26); wPlate.userData.cr.forEach(c => c.visible = true); wPlate.visible = true;
  W.state = 'sit'; W.sitAct = null; say('잘 먹겠습니다~ 🍘', 1.4); await wait(1.2);
  const T0 = performance.now(), dur = (250 + Math.random() * 90) * 1000; let i = 0, left = 7, talk = [...CRACKER_TALK].sort(() => Math.random() - .5), tn = 0;
  while (performance.now() - T0 < dur && !breakStop()) {
    const both = intern.atTable && intern.errand === 'snackbreak';
    if (left > 0) { wCrk.visible = true; heldR = wCrk; W.sitAct = 'eat'; W.smart = false; crunch(); setTimeout(crunch, 1400);
      if (both && i % 3 === 0 && tn < talk.length) { const b = talk[tn++]; for (let j = 0; j < b.length && !breakStop(); j++) { if (j % 2 === 0) say(b[j], 2.1); else sayI(b[j], 2.1); await wait(2.4); } }
      else { if (i % 3 === 0) say(W_BREAK[Math.floor(Math.random() * W_BREAK.length)], 2); await wait(3.2); }
      if (i % 3 === 2) wPlate.userData.cr[--left].visible = false; }
    heldR = null; wCrk.visible = false;
    W.sitAct = i % 4 === 1 ? 'eatphone' : 'sigh'; W.smart = W.sitAct === 'eatphone'; await wait(W.sitAct === 'eatphone' ? 6 : 2.6); i++;
  }
  heldR = null; wCrk.visible = false; W.smart = false; W.sitAct = null;
  say(queue.length ? '앗, 두루마리다! 간식은 여기까지 🏃' : left ? '휴~ 충전 완료! 다시 일하자 💪' : '다 먹었다! 다시 일하자 💪', 1.6); await wait(.9);
  wPlate.visible = false; W.state = 'stand'; await wait(.3); await walk([COFFEE_AT]);
}
const mugQ = new THREE.Quaternion(), mugQt = new THREE.Quaternion(), MUG_Q0 = mug.quaternion.clone(), mugU = new THREE.Vector3(), mugAx = new THREE.Vector3(), Y_UP = new THREE.Vector3(0, 1, 0);
function mugGrip(tilt) {
  W.R.hand.getWorldPosition(tmp3);
  const fx = Math.sin(W.yaw), fz = Math.cos(W.yaw); let lx = W.x - tmp3.x, lz = W.z - tmp3.z; const p = lx * fx + lz * fz; lx -= p * fx; lz -= p * fz;
  mugU.set(fx, 0, fz); // fingers through the handle, cup just in front of the hand
  tmp3.addScaledVector(mugU, .07); tmp3.y -= .015;
  mugQ.setFromAxisAngle(Y_UP, Math.atan2(mugU.z, -mugU.x));
  mugAx.set(Math.cos(W.yaw), 0, -Math.sin(W.yaw)); mugQt.setFromAxisAngle(mugAx, -tilt); mugQ.premultiply(mugQt);
}
function breakTick(dt, t) {
  if (heldR) { W.R.hand.getWorldPosition(heldR.position); heldR.rotation.y = W.yaw; if (BITE.W.k > 0 && BITE.W.item === heldR) biteItem(BITE.W, heldR, W.R.hand, mouth); else if (SIP.k > 0 && SIP.item === heldR) sipItem(heldR); }
  const cp = W.state === 'sit' && idleVar === 'coffee' && coffee > 0 && !mugCarry ? cupPhase(idleT) : null;
  mugK = cp ? cp.k : lerp(mugK, 0, 1 - Math.exp(-dt * 7));
  mugGrip(mugCarry || !cp ? 0 : cp.tilt); mug.parent.worldToLocal(tmp3);
  if (mugCarry) { mug.position.copy(tmp3); mug.quaternion.copy(mugQ); }
  else { mug.position.lerpVectors(MUG_HOME, tmp3, mugK); mug.quaternion.slerpQuaternions(MUG_Q0, mugQ, mugK); }
  coffeeTop.visible = coffee > 0; coffeeTop.position.y = -.045 + coffee * .085;
  steam.forEach((s, i) => { const k = ((t * .45 + i / 3) % 1); s.visible = coffee > 0 && mugK < .15; s.position.set(mug.position.x + Math.sin(t * 2 + i) * .02, mug.position.y + .07 + k * .28, mug.position.z); s.material.opacity = .35 * (1 - k); s.scale.setScalar(.6 + k * 1.4); });
  if (bubbles[0].visible) bubbles.forEach((b, i) => { b.position.y = 1.08 + ((t * .6 + i / 6) % 1) * .42; });
  wcTick();
  if (!away && !busy && !calling && !pomoEnd && W.state === 'sit' && scrollEl.hidden && !mealPhase()) { errandT -= dt; if (errandT <= 0) errand(coffee <= .25 ? 'coffee' : performance.now() - lastBreak > 20 * 60e3 && !nightPhase() && Math.random() < .45 ? 'break' : ['cooler', 'vend', 'coffee', 'soda'][Math.floor(Math.random() * 4)]); }
}

/* ---------- monthly theme: the office redecorates itself and the worker dresses up ---------- */
const MONTH = +A.today().slice(5, 7);
const themeG = new THREE.Group(); scene.add(themeG);
const blink = [], spin = [], flap = [];
const corner = (i, r = 6.4) => { const a = i * Math.PI / 4; return [Math.sin(a) * r, Math.cos(a) * r]; };
const grp = (x, z, s = 1) => { const g = new THREE.Group(); g.position.set(x, 0, z); g.scale.setScalar(s); g.rotation.y = Math.atan2(-x, -z); themeG.add(g); return g; };
const BULB = [0xef4444, 0xfacc15, 0x22c55e, 0x60a5fa, 0xf472b6, 0xffffff];
const PROPS = {
  tree(x, z, s = 1.3) { const g = grp(x, z, s); mesh(new THREE.CylinderGeometry(.12, .15, .4, 8), M(0x6b4423), g, 0, .2, 0);
    [[1.1, 1.0, .75], [.85, .9, 1.35], [.6, .8, 1.9]].forEach(([r, h, y]) => mesh(new THREE.ConeGeometry(r, h, 10), M(0x1f6f3a, { flatShading: true }), g, 0, y, 0));
    for (let i = 0; i < 26; i++) { const y = .45 + Math.random() * 1.75, r = (2.35 - y) * .43 + .04, a = Math.random() * TAU; blink.push(mesh(new THREE.SphereGeometry(.05, 10, 8), E(BULB[i % 6], .9), g, Math.sin(a) * r, y, Math.cos(a) * r, false)); }
    mesh(new THREE.OctahedronGeometry(.17, 0), E(0xffd34d, 2), g, 0, 2.42, 0, false); },
  gifts(x, z) { const g = grp(x, z); [[0, 0, .42, 0xdc2626], [.5, .15, .32, 0x2563eb], [-.35, .35, .28, 0x16a34a], [.15, -.45, .24, 0xfacc15]].forEach(([dx, dz, s, c]) => {
    mesh(new THREE.BoxGeometry(s, s * .8, s), M(c, { roughness: .5 }), g, dx, s * .4, dz); mesh(new THREE.BoxGeometry(s + .01, s * .8 + .01, .05), M(0xffffff), g, dx, s * .4, dz); mesh(new THREE.BoxGeometry(.05, s * .8 + .01, s + .01), M(0xffffff), g, dx, s * .4, dz); }); },
  snowman(x, z) { const g = grp(x, z); const w = M(0xffffff, { roughness: .9 }); mesh(new THREE.SphereGeometry(.42, 20, 16), w, g, 0, .4, 0); mesh(new THREE.SphereGeometry(.3, 20, 16), w, g, 0, .98, 0); mesh(new THREE.SphereGeometry(.21, 20, 16), w, g, 0, 1.4, 0);
    mesh(new THREE.ConeGeometry(.04, .2, 8), M(0xf97316), g, 0, 1.4, .27).rotation.x = Math.PI / 2; for (const s of [-1, 1]) mesh(new THREE.SphereGeometry(.025, 8, 8), M(0x111111), g, s * .07, 1.47, .19);
    mesh(new THREE.CylinderGeometry(.17, .17, .03, 16), M(0x111111), g, 0, 1.58, 0); mesh(new THREE.CylinderGeometry(.12, .12, .22, 16), M(0x111111), g, 0, 1.7, 0); mesh(new THREE.TorusGeometry(.22, .05, 8, 20), M(0xdc2626), g, 0, 1.2, 0).rotation.x = Math.PI / 2; },
  garland() { walls.forEach(w => { for (let x = -SIDE / 2 + .4, i = 0; x < SIDE / 2 - .3; x += .42, i++) blink.push(mesh(new THREE.SphereGeometry(.055, 10, 8), E(BULB[(i + w.k) % 6], 1), w.grp, x, H - .38 - Math.sin((x + SIDE / 2) / SIDE * Math.PI) * .18, -.2, false)); }); },
  balloons(x, z, cols = [0xfacc15, 0xe5e7eb, 0x60a5fa]) { const g = grp(x, z); cols.forEach((c, i) => { const dx = (i - 1) * .32, h = 1.9 + (i % 2) * .35; const b = mesh(new THREE.SphereGeometry(.26, 18, 14), M(c, { roughness: .25, metalness: .2 }), g, dx, h, 0); b.scale.y = 1.2; flap.push(b);
    const st = mesh(new THREE.CylinderGeometry(.006, .006, h, 4), M(0x999999), g, dx * .5, h / 2, 0, false); st.rotation.z = dx * .25; }); mesh(new THREE.BoxGeometry(.15, .08, .15), M(0x6b7280), g, 0, .04, 0); },
  lantern(x, z, c = 0xdc2626, y = 2.6) { const g = grp(x, z); mesh(new THREE.CylinderGeometry(.005, .005, H - y, 4), M(0x444444), g, 0, (H + y) / 2 + .2, 0, false);
    const l = mesh(new THREE.SphereGeometry(.3, 16, 12), E(c, .9), g, 0, y, 0); l.scale.y = 1.25; mesh(new THREE.CylinderGeometry(.14, .14, .08, 12), M(0xd4a017, { metalness: .6 }), g, 0, y + .38, 0); mesh(new THREE.CylinderGeometry(.14, .14, .08, 12), M(0xd4a017, { metalness: .6 }), g, 0, y - .38, 0); flap.push(l); },
  pouch(x, z) { const g = grp(x, z, .8); const p = mesh(new THREE.SphereGeometry(.3, 16, 12), M(0xdc2626, { roughness: .5 }), g, 0, .3, 0); p.scale.set(1, .9, .8); mesh(new THREE.TorusGeometry(.12, .025, 8, 16), M(0xd4a017, { metalness: .6 }), g, 0, .55, 0).rotation.x = Math.PI / 2; mesh(new THREE.ConeGeometry(.13, .14, 12), M(0xdc2626), g, 0, .65, 0); },
  flowers(x, z, cols = [0xfacc15, 0xf472b6, 0xffffff]) { const g = grp(x, z); mesh(new THREE.CylinderGeometry(.3, .22, .4, 14), M(0xb45309), g, 0, .2, 0);
    for (let i = 0; i < 9; i++) { const a = i * 2.4, r = .08 + (i % 3) * .08, h = .55 + (i % 4) * .12; mesh(new THREE.CylinderGeometry(.01, .01, h - .4, 4), M(0x15803d), g, Math.sin(a) * r, .4 + (h - .4) / 2, Math.cos(a) * r, false); mesh(new THREE.SphereGeometry(.06, 10, 8), M(cols[i % cols.length], { roughness: .6 }), g, Math.sin(a) * r, h, Math.cos(a) * r); } },
  blossom(x, z) { const g = grp(x, z); const t = mesh(new THREE.CylinderGeometry(.09, .16, 1.7, 8), M(0x5b3a1e), g, 0, .85, 0);
    [[0, 2.0, 0, .75], [.45, 1.8, .2, .55], [-.4, 1.85, -.15, .6], [.1, 2.3, -.3, .5], [-.2, 1.6, .35, .45]].forEach(([a, b, c, r]) => mesh(new THREE.IcosahedronGeometry(r, 1), M(0xf9a8d4, { flatShading: true, roughness: .8 }), g, a, b, c)); },
  umbrella(x, z, c = 0x3b82f6) { const g = grp(x, z); mesh(new THREE.CylinderGeometry(.015, .015, 1.6, 6), M(0x333333), g, 0, .8, 0); const u = mesh(new THREE.ConeGeometry(.75, .35, 8, 1, true), M(c, { side: THREE.DoubleSide, roughness: .5 }), g, 0, 1.7, 0); g.rotation.z = .12; mesh(new THREE.TorusGeometry(.06, .012, 6, 12, Math.PI), M(0x333333), g, .06, .02, 0); },
  palm(x, z) { const g = grp(x, z); for (let i = 0; i < 7; i++) mesh(new THREE.CylinderGeometry(.09, .11, .36, 8), M(0x8b5a2b), g, Math.sin(i * .25) * .15 * i / 3, .18 + i * .33, 0).rotation.z = -i * .04;
    for (let i = 0; i < 7; i++) { const lf = new THREE.Group(); g.add(lf); lf.position.set(.35, 2.35, 0); lf.rotation.y = i * TAU / 7; const leaf = mesh(new THREE.BoxGeometry(1.1, .02, .22), M(0x22a052, { roughness: .7 }), lf, .55, -.15, 0); leaf.rotation.z = -.35; }
    mesh(new THREE.SphereGeometry(.09, 8, 8), M(0x6b4423), g, .3, 2.25, .08); },
  beachball(x, z) { const g = grp(x, z); const cv = document.createElement('canvas'); cv.width = 128; cv.height = 64; const c = cv.getContext('2d'); ['#ef4444', '#fff', '#3b82f6', '#fff', '#facc15', '#fff'].forEach((col, i) => { c.fillStyle = col; c.fillRect(i * 128 / 6, 0, 128 / 6 + 1, 64); });
    const tx = new THREE.CanvasTexture(cv); tx.colorSpace = THREE.SRGBColorSpace; const b = mesh(new THREE.SphereGeometry(.35, 24, 16), new THREE.MeshStandardMaterial({ map: tx, roughness: .4 }), g, 0, .35, 0); spin.push([b, .3]); },
  fan(x, z) { const g = grp(x, z); mesh(new THREE.CylinderGeometry(.22, .25, .05, 16), M(0xe5e7eb), g, 0, .03, 0); mesh(new THREE.CylinderGeometry(.03, .03, 1.1, 8), M(0xe5e7eb), g, 0, .58, 0);
    const head = new THREE.Group(); g.add(head); head.position.set(0, 1.2, .05); mesh(new THREE.TorusGeometry(.32, .015, 6, 28), M(0x93c5fd), head, 0, 0, .04, false); const bl = new THREE.Group(); head.add(bl);
    for (let i = 0; i < 3; i++) { const b = mesh(new THREE.BoxGeometry(.12, .28, .01), M(0x60a5fa, { transparent: true, opacity: .85 }), bl, 0, 0, 0, false); b.geometry.translate(0, .16, 0); b.rotation.z = i * TAU / 3; } spin.push([bl, 14, 'z']); },
  watermelon(x, z) { const g = grp(x, z); const r = mesh(new THREE.SphereGeometry(.34, 24, 12, 0, TAU, 0, Math.PI / 2), M(0x15803d, { roughness: .5 }), g, 0, 0, 0); r.rotation.x = Math.PI; r.position.y = .34;
    mesh(new THREE.CircleGeometry(.33, 24), M(0xef4444, { roughness: .6 }), g, 0, .341, 0).rotation.x = -Math.PI / 2; for (let i = 0; i < 7; i++) mesh(new THREE.SphereGeometry(.015, 6, 6), M(0x111111), g, Math.sin(i) * .18, .345, Math.cos(i * 1.7) * .18, false); },
  pumpkin(x, z, s = 1) { const g = grp(x, z, s); const p = mesh(new THREE.SphereGeometry(.38, 20, 14), M(0xf97316, { roughness: .6 }), g, 0, .3, 0); p.scale.y = .78;
    mesh(new THREE.CylinderGeometry(.04, .05, .14, 6), M(0x166534), g, 0, .63, 0); for (const sx of [-1, 1]) blink.push(mesh(new THREE.ConeGeometry(.06, .08, 3), E(0xfde047, 1.6), g, sx * .12, .38, .33, false)); blink.push(mesh(new THREE.BoxGeometry(.2, .04, .02), E(0xfde047, 1.6), g, 0, .22, .35, false)); },
  bats() { for (let i = 0; i < 6; i++) { const b = new THREE.Group(); themeG.add(b); const a = i / 6 * TAU, r = 3.5 + (i % 3); b.position.set(Math.sin(a) * r, 3.2 + (i % 2) * .5, Math.cos(a) * r);
    mesh(new THREE.SphereGeometry(.08, 8, 6), M(0x111111), b, 0, 0, 0, false); for (const s of [-1, 1]) { const w = mesh(new THREE.BoxGeometry(.28, .02, .14), M(0x1f1f1f), b, s * .17, 0, 0, false); w.userData.s = s; flap.push(w); } spin.push([b, .25, 'orbit', a, r]); } },
  moonlamp() { mesh(new THREE.CylinderGeometry(.006, .006, 1, 4), M(0x555555), themeG, -.9, 3.6, -1.6, false); mesh(new THREE.SphereGeometry(.45, 24, 18), E(0xfff1b0, 1.3), themeG, -.9, 2.95, -1.6, false); },
  songpyeon() { const cols = [0xffffff, 0xf9a8d4, 0x86efac, 0xfde68a]; mesh(new THREE.CylinderGeometry(.2, .16, .03, 20), M(0xffffff), desk, -.75, .79, .02); for (let i = 0; i < 7; i++) { const s = mesh(new THREE.SphereGeometry(.045, 10, 8), M(cols[i % 4], { roughness: .7 }), desk, -.75 + Math.sin(i) * .1, .82, .02 + Math.cos(i * 1.3) * .1); s.scale.set(1.3, .7, .8); } },
  leaves(x, z) { const g = grp(x, z); const cols = [0xdc2626, 0xf97316, 0xfacc15, 0xb45309]; for (let i = 0; i < 26; i++) { const r = Math.random() * .7, a = Math.random() * TAU; const l = mesh(new THREE.BoxGeometry(.16, .01, .12), M(cols[i % 4], { roughness: .8 }), g, Math.sin(a) * r, .01 + Math.random() * .12 * (1 - r), Math.cos(a) * r, false); l.rotation.set(Math.random(), Math.random() * 3, Math.random() * .4); } },
};
// falling particles (snow / petals / leaves / rain / confetti)
const fx = { pts: null, vel: null, kind: null };
function particles(kind, n) {
  n = lite ? Math.round(n / 2) : n; const pos = new Float32Array(n * 3), col = new Float32Array(n * 3), c = new THREE.Color();
  const pal = { snow: [0xffffff], petals: [0xfbcfe8, 0xf9a8d4, 0xffffff], leaves: [0xdc2626, 0xf97316, 0xfacc15], rain: [0x93c5fd], confetti: [0xef4444, 0xfacc15, 0x22c55e, 0x60a5fa, 0xf472b6] }[kind];
  for (let i = 0; i < n; i++) { const a = Math.random() * TAU, r = Math.sqrt(Math.random()) * (AP - .4); pos.set([Math.sin(a) * r, Math.random() * 6, Math.cos(a) * r], i * 3); c.set(pal[i % pal.length]); col.set([c.r, c.g, c.b], i * 3); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  const dot = document.createElement('canvas'); dot.width = dot.height = 32; const x = dot.getContext('2d'); x.fillStyle = '#fff'; x.beginPath(); x.arc(16, 16, 14, 0, TAU); x.fill();
  const tex = new THREE.CanvasTexture(dot);
  fx.pts = new THREE.Points(g, new THREE.PointsMaterial({ size: { snow: .09, petals: .1, leaves: .12, rain: .045, confetti: .08 }[kind], map: tex, vertexColors: true, transparent: true, alphaTest: .4, depthWrite: false }));
  fx.kind = kind; fx.speed = { snow: .45, petals: .35, leaves: .5, rain: 7, confetti: .55 }[kind]; fx.sway = kind === 'rain' ? 0 : kind === 'snow' ? .25 : .6; scene.add(fx.pts);
}
// outfits
function hat(parent, parts) { const g = new THREE.Group(); parent.add(g); parts.forEach(([geo, mat, x, y, z, rx = 0, rz = 0]) => { const m = mesh(geo, mat, g, x, y, z, false); m.rotation.set(rx, 0, rz); }); g.traverse(o => { if (o.isMesh) o.userData.worker = 1; }); return g; }
const OUTFIT = {
  santa() { shirt.color.set(0xc62828); pants.color.set(0xc62828); W.tie.visible = W.knot.visible = false;
    mesh(new THREE.BoxGeometry(.44, .07, .26), M(0x111111), W.spine, 0, .1, 0); mesh(new THREE.BoxGeometry(.09, .07, .02), M(0xd4a017, { metalness: .7 }), W.spine, 0, .1, .135);
    mesh(new THREE.BoxGeometry(.06, .5, .02), M(0xffffff), W.spine, 0, .32, .125);
    const red = M(0xc62828), wh = M(0xffffff, { roughness: 1 });
    // balanced Santa hat: wide upright crown that swallows the hair, fur brim level on the brow, short tip flopping back
    hat(W.head, [
      [new THREE.CylinderGeometry(.15, .178, .1, 24), red, 0, .345, -.005],                 // crown base hugs the skull
      [new THREE.ConeGeometry(.15, .22, 24), red, 0, .5, -.02, -.12],                        // upright cone
      [new THREE.ConeGeometry(.055, .14, 16), red, 0, .6, -.1, -1.25],                       // floppy tip, falls backward
      [new THREE.TorusGeometry(.172, .042, 10, 28), wh, 0, .3, 0, Math.PI / 2],              // fur brim
      [new THREE.SphereGeometry(.045, 12, 10), wh, 0, .57, -.18]]);                          // pompom
    const beard = mesh(new THREE.SphereGeometry(.14, 16, 12), wh, W.head, 0, .1, .07, false); beard.scale.set(1, 1.05, .7); mesh(new THREE.BoxGeometry(.13, .035, .04), wh, W.head, 0, .16, .155, false); },
  party() { hat(W.head, [[new THREE.ConeGeometry(.1, .28, 16), M(0xfacc15, { metalness: .3, roughness: .3 }), .03, .48, 0, 0, -.2], [new THREE.SphereGeometry(.035, 8, 8), M(0xef4444), .06, .63, 0]]); },
  hanbok(top = 0xf9a8d4, bot = 0x1e3a8a) { shirt.color.set(top); pants.color.set(bot); W.tie.visible = W.knot.visible = false; mesh(new THREE.BoxGeometry(.04, .3, .02), M(0xdc2626), W.spine, .05, .3, .126); mesh(new THREE.BoxGeometry(.43, .06, .25), M(0xfde68a), W.spine, 0, .5, 0); },
  cardigan(c) { shirt.color.set(c); },
  crown() { const cols = [0xf9a8d4, 0xffffff]; for (let i = 0; i < 10; i++) { const a = i / 10 * TAU; mesh(new THREE.SphereGeometry(.035, 8, 8), M(cols[i % 2]), W.head, Math.sin(a) * .155, .31, Math.cos(a) * .155, false); } },
  carnation() { mesh(new THREE.SphereGeometry(.04, 10, 8), M(0xdc2626, { roughness: .8 }), W.spine, -.11, .43, .13, false); mesh(new THREE.BoxGeometry(.015, .07, .01), M(0x15803d), W.spine, -.11, .37, .128, false); },
  raincoat() { shirt.color.set(0xfacc15); pants.color.set(0x1e3a8a); W.tie.visible = W.knot.visible = false; hat(W.head, [[new THREE.SphereGeometry(.18, 18, 12, 0, TAU, 0, Math.PI * .55), M(0xfacc15), 0, .22, -.03, -.3]]); },
  hawaii() { const cv = document.createElement('canvas'); cv.width = cv.height = 128; const x = cv.getContext('2d'); x.fillStyle = '#0ea5a4'; x.fillRect(0, 0, 128, 128);
    for (let i = 0; i < 16; i++) { x.fillStyle = ['#fb923c', '#f472b6', '#fde047'][i % 3]; x.beginPath(); x.arc((i * 37) % 128, (i * 53) % 128, 9, 0, TAU); x.fill(); }
    const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; shirt.map = t; shirt.color.set(0xffffff); shirt.needsUpdate = true; W.tie.visible = W.knot.visible = false;
    mesh(new THREE.BoxGeometry(.19, .055, .012), M(0x111111, { roughness: .2 }), W.head, 0, .22, .17, false); },
  headband() { mesh(new THREE.TorusGeometry(.163, .022, 8, 24), M(0xdc2626), W.head, 0, .28, 0, false).rotation.x = Math.PI / 2 - .2; shirt.color.set(0xe0f2fe); },
  witch() { W.tie.visible = W.knot.visible = false; shirt.color.set(0x7c3aed); hat(W.head, [[new THREE.CylinderGeometry(.27, .27, .02, 24), M(0x111111), 0, .35, 0], [new THREE.ConeGeometry(.14, .42, 16), M(0x111111), 0, .57, -.02, -.15, .2], [new THREE.CylinderGeometry(.145, .145, .05, 16), M(0xf97316), 0, .39, 0]]);
    const cape = mesh(new THREE.BoxGeometry(.5, .75, .02), M(0x111111), W.spine, 0, .2, -.14); mesh(new THREE.BoxGeometry(.46, .7, .005), M(0x991b1b), cape, 0, 0, .012, false); },
  scarf() { shirt.color.set(0x92400e); mesh(new THREE.TorusGeometry(.1, .04, 8, 20), M(0xdc2626), W.spine, 0, .6, 0, false).rotation.x = Math.PI / 2; mesh(new THREE.BoxGeometry(.07, .22, .03), M(0xdc2626), W.spine, .06, .46, .13, false); },
};
const THEMES = {
  1: ['🎉 새해 사무실', () => { OUTFIT.party(); [0, 2, 4, 6].forEach((i, n) => PROPS.balloons(...corner(i), [[0xfacc15, 0xe5e7eb, 0x60a5fa], [0xf472b6, 0xfacc15, 0xffffff]][n % 2])); particles('confetti', 260); }],
  2: ['🧧 설날 사무실', () => { OUTFIT.hanbok(0xf9a8d4, 0x1e3a8a); [1, 3, 5, 7].forEach(i => PROPS.lantern(...corner(i, 6.2))); [0, 4].forEach(i => PROPS.pouch(...corner(i))); particles('snow', 160); }],
  3: ['🌱 새봄 사무실', () => { OUTFIT.cardigan(0x86c79a); [0, 2, 4, 6].forEach(i => PROPS.flowers(...corner(i))); particles('petals', 120); }],
  4: ['🌸 벚꽃 사무실', () => { OUTFIT.crown(); [1, 3, 5, 7].forEach(i => PROPS.blossom(...corner(i))); particles('petals', 420); }],
  5: ['💐 가정의 달 사무실', () => { OUTFIT.carnation(); [0, 4].forEach(i => PROPS.balloons(...corner(i), [0xf472b6, 0xfacc15, 0x60a5fa])); [2, 6].forEach(i => PROPS.flowers(...corner(i), [0xdc2626, 0xf472b6])); }],
  6: ['☔ 장마 사무실', () => { OUTFIT.raincoat(); [1, 3, 5, 7].forEach((i, n) => PROPS.umbrella(...corner(i), [0x3b82f6, 0xef4444, 0x22c55e, 0xfacc15][n])); particles('rain', 700); }],
  7: ['🏝️ 여름 휴가 사무실', () => { OUTFIT.hawaii(); [1, 5].forEach(i => PROPS.palm(...corner(i))); [3, 7].forEach(i => PROPS.beachball(...corner(i))); }],
  8: ['🍉 한여름 사무실', () => { OUTFIT.headband(); [1, 5].forEach(i => PROPS.fan(...corner(i))); [3, 7].forEach(i => PROPS.watermelon(...corner(i))); }],
  9: ['🌕 추석 사무실', () => { OUTFIT.hanbok(0x34d399, 0x7c2d12); PROPS.moonlamp(); PROPS.songpyeon(); [1, 3, 5, 7].forEach(i => PROPS.lantern(...corner(i, 6.2), 0xf59e0b)); }],
  10: ['🎃 할로윈 사무실', () => { OUTFIT.witch(); [0, 2, 4, 6].forEach((i, n) => PROPS.pumpkin(...corner(i), [1, .8, 1.15, .9][n])); PROPS.bats(); }],
  11: ['🍂 가을 사무실', () => { OUTFIT.scarf(); [0, 2, 4, 6].forEach(i => PROPS.leaves(...corner(i))); particles('leaves', 220); }],
  12: ['🎄 크리스마스 사무실', () => { OUTFIT.santa(); PROPS.tree(...corner(5)); PROPS.gifts(...corner(5, 5.1)); PROPS.snowman(...corner(3)); PROPS.gifts(...corner(1)); PROPS.garland(); particles('snow', 380); }],
};
const THEME = THEMES[MONTH] || THEMES[12];
document.addEventListener('visibilitychange', () => { if (!document.hidden && +A.today().slice(5, 7) !== MONTH && !document.querySelector('.onev,.tdo,.pomov') && $('#scroll').hidden && !($('#sheet') && $('#sheet').classList.contains('on'))) location.reload(); });
const preKids = new Set([...W.head.children, ...W.spine.children]);
THEME[1]();
// tiny parts (pens, buttons, keys) cost a shadow-pass draw each for a shadow nobody sees: the baked floor AO grounds them instead.
// Flat things (paper, books, pads, posters) only shadow the surface they lie on, so they skip the shadow pass too.
const SHV = new THREE.Vector3(), SHB = new THREE.Box3();
function tinyNoShadow(root) { root.updateMatrixWorld(true); root.traverseVisible(o => { if (!o.isMesh || !o.castShadow || o.isSkinnedMesh || o.isInstancedMesh) return; const g = o.geometry; if (!g.boundingSphere) g.computeBoundingSphere(); const s = o.getWorldScale(SHV); if (g.boundingSphere.radius * Math.max(s.x, s.y, s.z) < .08) { o.castShadow = false; return; } SHB.setFromObject(o); SHB.getSize(SHV); if (Math.min(SHV.x, SHV.y, SHV.z) < .03) o.castShadow = false; }); }
setTimeout(() => { compactGroups(scene); tinyNoShadow(scene); }, 4000); setTimeout(() => { compactGroups(scene); tinyNoShadow(scene); }, 15000);
{ const moving = new Set([...blink, ...spin.map(s => s[0]), ...flap]); const groups = []; themeG.traverse(o => { if (!o.isMesh) groups.push(o); });
  for (const gr of groups) mergeStatic(gr.children.filter(c => !moving.has(c)), { look: true }); }
const themeKids = [...W.head.children, ...W.spine.children].filter(c => !preKids.has(c));
let blinkT = 0;
function themeTick(dt, t) {
  if (fx.pts) { const p = fx.pts.geometry.attributes.position, a = p.array; for (let i = 0; i < a.length; i += 3) { a[i + 1] -= fx.speed * dt * (.7 + (i % 7) * .06); if (fx.sway) { a[i] += Math.sin(t * 1.3 + i) * fx.sway * dt; a[i + 2] += Math.cos(t + i * .7) * fx.sway * dt * .6; } if (a[i + 1] < 0) a[i + 1] += 6; } p.needsUpdate = true; }
  if ((blinkT += dt) > .45) { blinkT = 0; for (const b of blink) b.material.emissiveIntensity = Math.random() < .3 ? .15 : 1.2; }
  for (const [o, s, ax, a0, r] of spin) { if (ax === 'z') o.rotation.z += dt * s; else if (ax === 'orbit') { const a = a0 + t * s; o.position.x = Math.sin(a) * r; o.position.z = Math.cos(a) * r; o.rotation.y = a + Math.PI / 2; } else o.rotation.y += dt * s; }
  for (const f of flap) { if (f.userData.s) f.rotation.z = f.userData.s * Math.sin(t * 14) * .6; else f.position.y += Math.sin(t * 1.5 + f.id) * .0015; }
}
/* ---------- shop decor: items bought with record points (APP.SHOP) appear in the office ---------- */
// placed on the diagonals (angle a, radius r) between the worker's walking ring (2.35) and the corner theme props (6.4)
const decorG = new THREE.Group(); scene.add(decorG);
const decorAnim = { fish: [], platter: null, tail: null, neon: null };
function spot(a, r) { const g = new THREE.Group(); const t = a * Math.PI / 180; g.position.set(Math.sin(t) * r, 0, Math.cos(t) * r); g.rotation.y = t + Math.PI; decorG.add(g); return g; }
const DECOR = {
  plant() { const g = spot(45, 3.4); mesh(new THREE.CylinderGeometry(.22, .16, .36, 18, 1, true), M(0xc2410c, { roughness: .8, side: THREE.DoubleSide }), g, 0, .18, 0); mesh(new THREE.CircleGeometry(.205, 18), M(0x3f2a1a, { roughness: 1 }), g, 0, .32, 0, false).rotation.x = -Math.PI / 2; /* open pot, soil sits 4cm below the rim: no coplanar faces left to flicker */
    const lf = M(0x15803d, { roughness: .6 }); for (let i = 0; i < 8; i++) { const a = i / 8 * TAU, s = mesh(new THREE.CylinderGeometry(.012, .012, .5 + (i % 3) * .15, 6), M(0x166534), g, Math.sin(a) * .06, .55 + (i % 3) * .07, Math.cos(a) * .06); s.rotation.set(Math.cos(a) * .45, 0, -Math.sin(a) * .45);
      const l = mesh(new THREE.SphereGeometry(.15, 12, 8), lf, g, Math.sin(a) * .22, .8 + (i % 3) * .14, Math.cos(a) * .22); l.scale.set(1, .25, .7); l.rotation.set(Math.cos(a) * .6, a, -Math.sin(a) * .6); } return g; },
  poster() { const g = spot(315, 3.6), wd = M(0x92400e);
    for (const [x, rz] of [[-.28, -.12], [.28, .12]]) { const l = mesh(new THREE.BoxGeometry(.04, 1.6, .04), wd, g, x, .8, 0); l.rotation.z = rz; }
    // back leg: foot behind, top leaning forward onto the hinge at the top of the front legs
    const b = mesh(new THREE.BoxGeometry(.04, 1.6, .04), wd, g, 0, .79, -.17); b.rotation.x = .2;
    mesh(new THREE.BoxGeometry(.44, .05, .06), wd, g, 0, 1.56, -.01); // top crossbar + hinge
    mesh(new THREE.BoxGeometry(.78, .035, .09), wd, g, 0, .62, .03); mesh(new THREE.BoxGeometry(.78, .04, .012), wd, g, 0, .655, .075); // ledge the poster stands on
    mesh(new THREE.PlaneGeometry(.72, .96), new THREE.MeshStandardMaterial({ roughness: .8, map: canvasTex(360, 480, (x, w, h) => { const gr = x.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, '#1e3a8a'); gr.addColorStop(1, '#f59e0b'); x.fillStyle = gr; x.fillRect(0, 0, w, h);
      x.fillStyle = '#0f172a'; x.beginPath(); x.moveTo(0, h * .78); x.lineTo(w * .45, h * .38); x.lineTo(w * .62, h * .55); x.lineTo(w * .8, h * .42); x.lineTo(w, h * .62); x.lineTo(w, h); x.lineTo(0, h); x.fill();
      x.fillStyle = '#ef4444'; x.fillRect(w * .45 - 2, h * .26, 4, h * .13); x.beginPath(); x.moveTo(w * .45 + 2, h * .26); x.lineTo(w * .45 + 40, h * .29); x.lineTo(w * .45 + 2, h * .32); x.fill();
      x.fillStyle = '#fff'; x.textAlign = 'center'; x.font = `900 38px ${FONT}`; x.fillText('오늘의 1%가', w / 2, 70); x.fillText('정상을 만든다', w / 2, 116); x.font = `700 20px ${FONT}`; x.fillText('KEEP CLIMBING', w / 2, h - 34); }) }), g, 0, 1.12, .03, false); mesh(new THREE.BoxGeometry(.74, .98, .01), M(0x3f3f46), g, 0, 1.12, .022); /* backing board so the poster has a back */ return g; },
  rug() { const g = new THREE.Group(); decorG.add(g); const r = mesh(new THREE.PlaneGeometry(3.4, 2.6), new THREE.MeshStandardMaterial({ roughness: 1, map: canvasTex(340, 260, (x, w, h) => { x.fillStyle = '#9f1239'; x.fillRect(0, 0, w, h); x.strokeStyle = '#fde68a'; x.lineWidth = 8; x.strokeRect(14, 14, w - 28, h - 28); x.strokeStyle = '#fb7185'; x.lineWidth = 4; x.strokeRect(30, 30, w - 60, h - 60);
      x.fillStyle = '#fde68a'; for (let i = 0; i < 5; i++) { x.save(); x.translate(w / 2, h / 2); x.rotate(i / 5 * TAU); x.fillRect(-6, -60, 12, 40); x.restore(); } x.beginPath(); x.arc(w / 2, h / 2, 16, 0, TAU); x.fill(); }) }), g, 0, .012, .05, false);
    r.rotation.x = -Math.PI / 2; r.receiveShadow = true; return g; },
  bear() { const g = new THREE.Group(); desk.add(g); g.position.set(.9, .775, -.2); g.rotation.y = -.5; const fur = M(0xb45309, { roughness: 1 }), lt = M(0xfde68a, { roughness: 1 });
    mesh(new THREE.SphereGeometry(.07, 14, 10), fur, g, 0, .07, 0).scale.set(1, 1.1, .9); mesh(new THREE.SphereGeometry(.055, 14, 10), fur, g, 0, .18, 0);
    for (const s of [-1, 1]) { mesh(new THREE.SphereGeometry(.022, 8, 6), fur, g, s * .042, .225, 0); mesh(new THREE.SphereGeometry(.026, 8, 6), fur, g, s * .07, .07, .03); mesh(new THREE.SphereGeometry(.028, 8, 6), fur, g, s * .04, .01, .05); mesh(new THREE.SphereGeometry(.007, 6, 4), M(0x111111), g, s * .02, .195, .05, false); }
    mesh(new THREE.SphereGeometry(.022, 8, 6), lt, g, 0, .175, .048, false); mesh(new THREE.BoxGeometry(.05, .02, .01), M(0xef4444), g, 0, .13, .055, false); return g; },
  lamp() { const g = spot(135, 3.4); mesh(new THREE.CylinderGeometry(.18, .2, .04, 20), M(0x1f2937), g, 0, .02, 0); mesh(new THREE.CylinderGeometry(.018, .018, 1.55, 8), M(0xd4a017, { metalness: .8, roughness: .3 }), g, 0, .8, 0);
    mesh(new THREE.CylinderGeometry(.17, .27, .3, 20, 1, true), new THREE.MeshStandardMaterial({ color: 0xfef3c7, emissive: 0xfde68a, emissiveIntensity: .7, side: THREE.DoubleSide, roughness: .9 }), g, 0, 1.62, 0); mesh(new THREE.SphereGeometry(.06, 10, 8), E(0xfff7d6, 2.2), g, 0, 1.55, 0, false);
    const pl = new THREE.PointLight(0xffd59a, lite ? 0 : 1.6, 3.2, 2); pl.position.set(0, 1.5, 0); g.add(pl); return g; },
  books() { const g = spot(180, 5.3), wd = M(0x78350f, { roughness: .7 });
    mesh(new THREE.BoxGeometry(1.3, 1.9, .04), wd, g, 0, .95, -.18); for (const x of [-.63, .63]) mesh(new THREE.BoxGeometry(.04, 1.9, .4), wd, g, x, .95, 0);
    for (let s = 0; s < 5; s++) { const y = .05 + s * .44; mesh(new THREE.BoxGeometry(1.26, .03, .38), wd, g, 0, y, 0);
      if (s < 4) { let x = -.58; while (x < .5) { const bw = .04 + (hash('b' + s + x) % 5) * .012, bh = .26 + (hash('h' + s + x) % 6) * .02; mesh(new THREE.BoxGeometry(bw, bh, .26), M([0xdc2626, 0x2563eb, 0x16a34a, 0xf59e0b, 0x7c3aed, 0x0f766e, 0xf8fafc][hash(s + 'c' + x) % 7], { roughness: .7 }), g, x + bw / 2, y + .015 + bh / 2, .02, false); x += bw + .006; } } }
    return g; },
  fish() { const g = spot(225, 3.6); mesh(new THREE.BoxGeometry(1.0, .7, .45), M(0x334155, { roughness: .5 }), g, 0, .35, 0);
    mesh(new THREE.BoxGeometry(.96, .5, .4), new THREE.MeshPhysicalMaterial({ color: 0x7dd3fc, transparent: true, opacity: .32, roughness: .05, depthWrite: false }), g, 0, .96, 0, false);
    mesh(new THREE.BoxGeometry(.94, .06, .38), M(0xfde68a, { roughness: 1 }), g, 0, .74, 0, false); mesh(new THREE.BoxGeometry(1.0, .04, .45), M(0x111827), g, 0, 1.23, 0);
    for (let i = 0; i < 4; i++) mesh(new THREE.ConeGeometry(.025, .22 + i * .05, 6), M(0x22c55e), g, -.35 + i * .23, .86 + i * .025, -.08, false);
    for (let i = 0; i < 4; i++) { const f = new THREE.Group(); g.add(f); mesh(new THREE.SphereGeometry(.035, 10, 8), M([0xf97316, 0xfacc15, 0xef4444, 0x60a5fa][i], { roughness: .4 }), f, 0, 0, 0, false).scale.set(1.5, 1, .6); const tl = mesh(new THREE.ConeGeometry(.025, .05, 6), M([0xf97316, 0xfacc15, 0xef4444, 0x60a5fa][i]), f, -.065, 0, 0, false); tl.rotation.z = Math.PI / 2; decorAnim.fish.push([f, i]); }
    return g; },
  trophy() { const g = spot(180, 3.5); mesh(new THREE.BoxGeometry(.8, 1.0, .35), M(0x7c2d12, { roughness: .5 }), g, 0, .5, 0); mesh(new THREE.BoxGeometry(.8, .5, .35), new THREE.MeshPhysicalMaterial({ color: 0xffffff, transparent: true, opacity: .18, roughness: 0, depthWrite: false }), g, 0, 1.25, 0, false);
    const au = M(0xfbbf24, { metalness: .9, roughness: .25 }); [[-.24, .9], [0, 1.15], [.24, .8]].forEach(([x, s]) => { mesh(new THREE.BoxGeometry(.08, .04, .08), M(0x111827), g, x, 1.02, 0); mesh(new THREE.CylinderGeometry(.015, .015, .1 * s, 8), au, g, x, 1.08, 0); const c = mesh(new THREE.CylinderGeometry(.07 * s, .035 * s, .12 * s, 16), au, g, x, 1.16 + .03 * s, 0); for (const sd of [-1, 1]) { const hd = mesh(new THREE.TorusGeometry(.03 * s, .007, 6, 12), au, g, x + sd * .075 * s, 1.17 + .03 * s, 0); hd.rotation.y = Math.PI / 2; } });
    mesh(new THREE.BoxGeometry(.82, .03, .37), M(0x451a03), g, 0, 1.51, 0); return g; },
  sofa() { const g = spot(0, 4.3), cl = M(0x0f766e, { roughness: .9 }), cu = M(0x14b8a6, { roughness: .9 });
    mesh(new THREE.BoxGeometry(1.7, .4, .75), cl, g, 0, .25, 0); mesh(new THREE.BoxGeometry(1.7, .55, .2), cl, g, 0, .65, -.28); for (const x of [-.8, .8]) mesh(new THREE.BoxGeometry(.18, .55, .75), cl, g, x, .4, 0);
    for (const x of [-.36, .36]) mesh(new THREE.BoxGeometry(.7, .12, .55), cu, g, x, .5, .06); mesh(new THREE.BoxGeometry(.32, .3, .1), M(0xfbbf24, { roughness: 1 }), g, -.5, .66, -.13).rotation.z = .2; return g; },
  arcade() { const g = spot(90, 4.6), cb = M(0x312e81, { roughness: .4 });
    mesh(new THREE.BoxGeometry(.7, 1.7, .7), cb, g, 0, .85, -.05); mesh(new THREE.BoxGeometry(.7, .14, .3), M(0x1e1b4b), g, 0, .95, .36);
    const scr = mesh(new THREE.PlaneGeometry(.52, .42), new THREE.MeshBasicMaterial({ toneMapped: false, map: canvasTex(208, 168, (x, w, h) => { x.fillStyle = '#020617'; x.fillRect(0, 0, w, h); x.fillStyle = '#facc15'; x.font = `900 20px ui-monospace,monospace`; x.textAlign = 'center'; x.fillText('1% RUNNER', w / 2, 26);
      x.fillStyle = '#22c55e'; x.fillRect(0, h - 30, w, 4); for (let i = 0; i < 5; i++) x.fillRect(30 + i * 40, h - 30 - (i % 2 ? 22 : 12), 12, i % 2 ? 22 : 12); x.fillStyle = '#f472b6'; x.fillRect(46, h - 60, 14, 18); x.fillStyle = '#fff'; x.font = `700 14px ui-monospace,monospace`; x.fillText('HI 1.01^365', w / 2, 50); }) }), g, 0, 1.3, .29, false); scr.rotation.x = -.18;
    mesh(new THREE.PlaneGeometry(.7, .16), new THREE.MeshBasicMaterial({ toneMapped: false, map: canvasTex(280, 64, (x, w, h) => { x.fillStyle = '#db2777'; x.fillRect(0, 0, w, h); x.fillStyle = '#fff'; x.font = `900 40px ${FONT}`; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText('ARCADE', w / 2, h / 2 + 2); }) }), g, 0, 1.62, .305, false);
    mesh(new THREE.CylinderGeometry(.012, .012, .09, 8), M(0x111827), g, -.15, 1.06, .38); mesh(new THREE.SphereGeometry(.03, 10, 8), M(0xef4444), g, -.15, 1.11, .38);
    for (let i = 0; i < 3; i++) mesh(new THREE.CylinderGeometry(.025, .025, .02, 12), M([0x22c55e, 0x3b82f6, 0xfacc15][i]), g, .05 + i * .08, 1.03, .4); return g; },
  record() { const g = spot(315, 5.2), wd = M(0x7c2d12, { roughness: .6 });
    mesh(new THREE.BoxGeometry(.9, .6, .45), wd, g, 0, .3, 0); mesh(new THREE.BoxGeometry(.5, .1, .38), M(0x1f2937), g, 0, .65, 0);
    const pt = new THREE.Group(); g.add(pt); pt.position.set(-.04, .705, 0); mesh(new THREE.CylinderGeometry(.15, .15, .012, 28), M(0x0b0b0b, { roughness: .3 }), pt, 0, 0, 0, false); mesh(new THREE.CylinderGeometry(.05, .05, .014, 16), M(0xdc2626), pt, 0, .001, 0, false); decorAnim.platter = pt;
    const arm = mesh(new THREE.BoxGeometry(.015, .012, .22), M(0xd1d5db, { metalness: .8 }), g, .16, .72, -.02, false); arm.rotation.y = .35;
    for (const x of [-.65, .65]) { mesh(new THREE.BoxGeometry(.3, .55, .3), M(0x111827), g, x, .275, 0); mesh(new THREE.CylinderGeometry(.09, .09, .01, 18), M(0x374151), g, x, .3, .151, false).rotation.x = Math.PI / 2; } return g; },
  cat() { const g = spot(45, 5.0), fur = M(0xf59e0b, { roughness: 1 }), st = M(0xb45309, { roughness: 1 });
    mesh(new THREE.CylinderGeometry(.38, .4, .12, 24), M(0x7c3aed, { roughness: 1 }), g, 0, .06, 0); mesh(new THREE.TorusGeometry(.33, .07, 10, 24), M(0x8b5cf6, { roughness: 1 }), g, 0, .14, 0).rotation.x = Math.PI / 2;
    const b = mesh(new THREE.SphereGeometry(.2, 16, 12), fur, g, 0, .24, 0); b.scale.set(1.2, .65, .9);
    const hd = new THREE.Group(); g.add(hd); hd.position.set(.18, .32, .12); mesh(new THREE.SphereGeometry(.11, 14, 10), fur, hd, 0, 0, 0);
    for (const s of [-1, 1]) { const e = mesh(new THREE.ConeGeometry(.04, .08, 8), fur, hd, s * .06, .1, 0); e.rotation.z = -s * .25; mesh(new THREE.BoxGeometry(.04, .006, .01), M(0x111111), hd, s * .04, .01, .1, false); }
    for (let i = 0; i < 3; i++) mesh(new THREE.BoxGeometry(.05, .2, .01), st, g, -.12 + i * .1, .32, 0, false).rotation.x = Math.PI / 2;
    const tail = new THREE.Group(); g.add(tail); tail.position.set(-.22, .2, 0); mesh(new THREE.CylinderGeometry(.03, .035, .32, 8), fur, tail, 0, .14, 0, false).rotation.z = .3; decorAnim.tail = tail; return g; },
  neon() { const g = spot(135, 5.2); for (const x of [-.75, .75]) mesh(new THREE.CylinderGeometry(.025, .025, 2.4, 8), M(0x374151, { metalness: .7 }), g, x, 1.2, 0);
    mesh(new THREE.BoxGeometry(1.6, .7, .05), M(0x0b0b14, { roughness: .4 }), g, 0, 2.05, 0);
    const m = new THREE.MeshBasicMaterial({ toneMapped: false, transparent: true, map: canvasTex(480, 210, (x, w, h) => { x.clearRect(0, 0, w, h); x.textAlign = 'center'; x.textBaseline = 'middle'; x.shadowColor = '#ff2fd2'; x.shadowBlur = 22; x.fillStyle = '#ffd1f4'; x.font = `900 110px ${FONT}`; x.fillText('1%', w / 2 - 70, h / 2 - 6);
      x.shadowColor = '#38bdf8'; x.fillStyle = '#e0f7ff'; x.font = `900 34px ${FONT}`; x.fillText('EVERY', w / 2 + 120, h / 2 - 26); x.fillText('DAY', w / 2 + 120, h / 2 + 18); }) });
    mesh(new THREE.PlaneGeometry(1.5, .66), m, g, 0, 2.05, .03, false); decorAnim.neon = m; return g; },
  gold() { const au = M(0xfbbf24, { metalness: .85, roughness: .25 }); chair.traverse(o => { if (o.isMesh) o.material = au; }); return null; },
};
const built = new Set();
function buildDecor(id, pop) {
  if (built.has(id) || !DECOR[id]) return; built.add(id); const g = DECOR[id]();
  if (g && pop && !REDUCE) { g.scale.setScalar(.01); step(.6, u => g.scale.setScalar(Math.max(.01, 1 + Math.sin(u * Math.PI) * .15 * (1 - u) - (1 - ease(u))))).then(() => g.scale.setScalar(1)); }
}
const ownedDecor = () => ((A.S.set.shop && A.S.set.shop.own) || []);
ownedDecor().forEach(id => buildDecor(id, false));
addEventListener('onepct:shop', e => { const id = e.detail && e.detail.id, it = (A.SHOP || []).find(s => s.id === id); buildDecor(id, true); if (it && !busy) say(`오! ${it.e} ${it.n}! 👀✨`, 2); sfx.pop(); });
function decorTick(dt, t) {
  for (const [f, i] of decorAnim.fish) { const a = t * (.5 + i * .12) + i * 1.7; f.position.set(Math.sin(a) * .34, .92 + Math.sin(t * 1.3 + i) * .08, Math.cos(a) * .1); f.rotation.y = -a + (Math.cos(a) > 0 ? 0 : Math.PI); }
  if (decorAnim.platter) decorAnim.platter.rotation.y -= dt * 3.5;
  if (decorAnim.tail) decorAnim.tail.rotation.x = Math.sin(t * 2.2) * .5;
  if (decorAnim.neon) decorAnim.neon.opacity = Math.random() < .012 ? .35 : 1;
}

/* ---------- intro: the worker hands the new user an A4 SMART sheet; afterwards he updates every wall ---------- */
const a4 = mesh(new THREE.PlaneGeometry(.21, .297), new THREE.MeshStandardMaterial({ side: THREE.DoubleSide, roughness: .9, map: canvasTex(210, 297, (x, w, h) => { x.fillStyle = '#fff'; x.fillRect(0, 0, w, h); x.fillStyle = '#111827'; x.font = `900 17px ${FONT}`; x.fillText('목표 작성지', 14, 30); x.fillStyle = '#2563eb'; x.font = `900 13px ui-monospace,monospace`; x.fillText('S M A R T', 14, 50);
  x.strokeStyle = '#cbd5e1'; x.lineWidth = 2; for (let y = 72; y < h - 14; y += 18) { x.beginPath(); x.moveTo(14, y); x.lineTo(w - 14, y); x.stroke(); } }) }), scene, 0, 0, 0, false); a4.visible = false;
const pen = new THREE.Group(); scene.add(pen); pen.visible = false;
mesh(new THREE.CylinderGeometry(.012, .012, .16, 10), M(0x1d4ed8, { roughness: .3 }), pen, 0, 0, 0, false); mesh(new THREE.ConeGeometry(.012, .03, 10), M(0xe5e7eb, { metalness: .7 }), pen, 0, -.095, 0, false); mesh(new THREE.BoxGeometry(.004, .05, .008), M(0xd1d5db, { metalness: .8 }), pen, .013, .05, 0, false);
let introOn = false, armS = 1, holdA4 = false;
function refreshGoalUI(k) {
  buildHolo(k);
  const g = A.GOALS[k], lb = labelEls[k]; lb.innerHTML = `<span>${A.esc(g.e)}</span>${A.esc(g.n)}<b>${walls[k].n || 0}</b>`; lb.setAttribute('aria-label', `${g.n} 벽 열기, 메모 ${walls[k].n || 0}장`);
  const gb = document.querySelector(`#gpick [data-g="${k}"]`); if (gb) gb.innerHTML = `<span>${A.esc(g.e)}</span>${A.esc(g.n)}`;
  drawBoard(k); walls[k].flash = 1; lb.classList.remove('flash'); void lb.offsetWidth; lb.classList.add('flash');
}
function introTick() {
  W.L.sh.scale.y = W.R.sh.scale.y = armS; W.L.hand.scale.y = W.R.hand.scale.y = 1 / armS;
  if (holdA4) { handsMid(a4.position); a4.position.y += .04; W.root.getWorldQuaternion(a4.quaternion); a4.rotateX(-.25); }
  if (pen.visible) { W.R.hand.getWorldPosition(pen.position); pen.position.y += .03; W.root.getWorldQuaternion(pen.quaternion); pen.rotateX(.9); pen.rotateZ(-.4); }
}
const towardCam = () => Math.atan2(camera.position.x - W.x, camera.position.z - W.z);
async function introScene(again) {
  if (introOn) return; introOn = true;
  while (busy || calling || away) await new Promise(r => setTimeout(r, 400));
  busy = true; closeWall(true); menu.hidden = true;
  try {
    // desk: pick up the A4 sheet and a pen
    a4.visible = true; a4.position.copy(DESK_P).y += .005; a4.rotation.set(-Math.PI / 2, 0, 0);
    say(again ? '목표를 더 넣으시게요? 📋' : '어? 새로 오신 분이네요! 👋', 1.8); await wait(1.2);
    W.state = 'stand'; await wait(.5); W.arms = 'reach'; await wait(.45);
    holdA4 = true; pen.visible = true; W.arms = null; W.carry = true; sfx.pop(); await wait(.3);
    // walk to the edge of the rug, toward the viewer
    const a = cam.phi, P = [Math.sin(a) * 1.9, Math.cos(a) * 1.9];
    { const a0 = angOf(...HUB), d = Math.atan2(Math.sin(a - a0), Math.cos(a - a0)), n = Math.max(1, Math.ceil(Math.abs(d) / .3)), arc = [HUB];
      for (let i = 0; i <= n; i++) { const q = a0 + d * i / n; arc.push([Math.sin(q) * 1.9, Math.cos(q) * 1.9]); } await walk(arc); }
    W.yawT = towardCam(); await wait(.45);
    // close-up on him
    cine.mode = 'intro'; cine.stage = 'intro'; cine.look.copy(cam.tgt); cine.dist = 3.1; cine.blend = 0;
    await wait(.6);
    if (!again) { say('꿈의 사무실에 오신 것을 환영합니다! 🎉', 2.6); await wait(2.7); }
    say('여기 리스트가 있어요. 이걸 채워 주셔야 저희가 일을 시작할 수 있어요 📋', 3.4); await wait(3.2);
    // arms stretch out of the screen, the sheet comes to you
    W.carry = false; W.arms = 'offer'; await wait(.35); sfx.whoosh();
    await step(.9, u => { armS = 1 + ease(u) * 3.2; cine.dist = 3.1 - ease(u) * .6; });
    holdA4 = false; a4.visible = false;
    const res = await new Promise(r => A.openPaper(r));
    // arms come back with the sheet
    a4.visible = true; holdA4 = true; await step(.7, u => { armS = 4.2 - ease(u) * 3.2; cine.dist = 2.5 + ease(u) * .6; }); armS = 1;
    W.arms = 'read'; say('어디 보자… 📄', 1.6); await wait(1.7);
    const complete = !!(res && res.complete);
    if (complete) { W.arms = null; say('완벽해요! 바로 벽마다 붙일게요 👍', 2.4); await wait(2.4); }
    else { W.arms = 'scratch'; say('좀 미완성 같은데… 나중에 다시 채워 주실 거죠? 🤔', 3.2); await wait(3.2); }
    endCine(); W.arms = null; W.carry = true;
    // visit every wall and update its goal
    let from = [W.x, W.z];
    for (let k = 0; k < 8; k++) {
      const T = [Math.sin(TH(k)) * (AP - .85), Math.cos(TH(k)) * (AP - .85)];
      if (performance.now() - lastUser > 2500 && mode === 'over') cam.tphi = TH(k) + Math.PI;
      await walk(route(from, T));
      W.yawT = TH(k); await wait(.25); W.arms = 'plaster'; await wait(.3); W.arms = 'slap'; sfx.slap(); refreshGoalUI(k);
      const g = A.GOALS[k]; say(`${g.e} ${g.n}`, .9); await wait(.45); W.arms = null; from = T;
    }
    W.carry = false; holdA4 = false; a4.visible = false; pen.visible = false;
    await walk(route(from, HUB).concat([SEAT])); W.yawT = Math.PI; await wait(.2); W.state = 'sit'; idleVar = 'type'; idleT = 0; await wait(.6);
    // turn around in the chair
    const yc = towardCam(); W.yawT = yc; chairTurn = Math.atan2(Math.sin(yc - Math.PI), Math.cos(yc - Math.PI)); await wait(.6);
    say(complete ? '목표를 더 넣고 싶으시면 언제든 말씀해 주세요! 😊' : '목표를 더 넣을 준비가 되면 저한테 말씀해 주세요! 😊', 3.4); await wait(3.6);
    W.yawT = Math.PI; chairTurn = 0; await wait(.5);
  } catch (err) { console.error(err); }
  armS = 1; holdA4 = false; a4.visible = false; pen.visible = false; W.carry = false; W.arms = null; if (cine.mode) endCine();
  introOn = false; if (queue.length) nextDelivery(); else busy = false;
}
/* ---------- 패닉 To-do: the worker jumps up, sprints to you and hands over paper + pen; the list lives in a capsule (bottom right) ---------- */
/* ---------- 🍅 5-minute pomodoro: the intern runs up, stretches out a stopwatch, and it fills the screen ---------- */
const POMO_MS = 5 * 60e3;
let pomoEnd = +localStorage.getItem('onepct.pomo') || 0, pomoHalf = pomoEnd > 0 && pomoEnd - Date.now() < POMO_MS / 2, iArmS = 1, holdWatch = false, pomoScene = false;
{ const st = document.createElement('style'); st.textContent = `
.rm-bar .pomo{background:linear-gradient(180deg,#fff,#ffe4e6);color:#b91c1c;flex-direction:column;gap:2px;font-size:19px;border:1.5px solid #fecdd3}
.rm-bar .pomo small{font:900 9px/1 ${FONT};font-variant-numeric:tabular-nums}
.rm-bar .pomo.run{border-color:#ef4444;background:radial-gradient(closest-side,#fff 76%,transparent 79%),conic-gradient(#ef4444 calc(var(--p,0) * 360deg),#fecaca 0)}
.rm-bar .pomo.run small{font-size:10.5px;color:#991b1b}
@media (max-width:430px){.rm-bar{gap:7px;padding:0 10px}.rm-bar .sq{width:46px}.rm-bar .main{font-size:14px;gap:4px}}
@media (max-width:345px){.rm-bar{gap:5px;padding:0 6px}.rm-bar .sq{width:42px}.rm-bar .main{font-size:12.5px;white-space:nowrap;letter-spacing:-.4px;padding-left:6px;padding-right:6px}}
.pomov{position:fixed;inset:0;z-index:58;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:20px;padding:calc(env(safe-area-inset-top) + 14px) 16px calc(env(safe-area-inset-bottom) + 18px);background:radial-gradient(circle at 50% 42%,rgba(153,27,27,.6),rgba(8,10,18,.9));animation:pwIn .5s cubic-bezier(.2,1.25,.4,1)}
@keyframes pwIn{from{transform:scale(.12);opacity:0}}
.pomov.out{animation:pwOut .3s forwards}@keyframes pwOut{to{transform:translate(30vw,40vh) scale(.08);opacity:0}}
.pomov svg{width:min(90vw,66vh);height:auto;filter:drop-shadow(0 22px 40px rgba(0,0,0,.55))}
.pomov .pt{color:#fff;font:900 clamp(44px,13vw,64px)/1 ${FONT};font-variant-numeric:tabular-nums;letter-spacing:-.02em;margin-top:-6px;text-shadow:0 4px 18px rgba(0,0,0,.4)}
.pomov .pcap{color:#fff;font:850 16px/1.3 ${FONT};text-align:center;opacity:.92;max-width:100%;box-sizing:border-box;padding:0 18px;word-break:keep-all}
.pomov .pb{display:flex;gap:10px;width:min(90vw,420px)}.pomov .pb button{flex:1;height:52px;border-radius:16px;font:850 15px/1 ${FONT}}
.pomov .mini{background:rgba(18,14,24,.78);-webkit-backdrop-filter:blur(8px);backdrop-filter:blur(8px);color:#fff;border:1.5px solid rgba(255,255,255,.35)}.pomov .stop{background:#fff;color:#b91c1c}
.pomov.done .stop{background:#22c55e;color:#fff}`; document.head.appendChild(st); }
// the 3D stopwatch in the intern's hand
const watch3d = new THREE.Group(); scene.add(watch3d); watch3d.visible = false;
{ const chrome = M(0xe5e7eb, { metalness: .85, roughness: .2 });
  const body = mesh(new THREE.CylinderGeometry(.075, .075, .03, 32), M(0xdc2626, { roughness: .35 }), watch3d, 0, 0, 0, false); body.rotation.x = Math.PI / 2;
  const face = mesh(new THREE.CircleGeometry(.062, 32), M(0xffffff, { roughness: .6 }), watch3d, 0, 0, .0155, false);
  mesh(new THREE.BoxGeometry(.004, .05, .002), M(0xdc2626), face, 0, .022, .002, false);
  mesh(new THREE.CylinderGeometry(.012, .012, .03, 12), chrome, watch3d, 0, .09, 0, false); mesh(new THREE.CylinderGeometry(.02, .02, .012, 16), chrome, watch3d, 0, .108, 0, false); watch3d.scale.setScalar(1.5); }
const pomoBtn = () => $('#bPomo');
const fmtMS = ms => { const sec = Math.ceil(Math.max(0, ms) / 1000); return `${Math.floor(sec / 60)}:${String(sec % 60).padStart(2, '0')}`; };
const TITLE0 = document.title;
function pomoDraw() {
  const b = pomoBtn(); if (!b) return; const sm = b.querySelector('small');
  document.title = pomoEnd ? `🍅 ${fmtMS(pomoEnd - Date.now())} · ${TITLE0}` : TITLE0;
  if (!pomoEnd) { b.classList.remove('run'); sm.textContent = '5분'; b.setAttribute('aria-label', '5분 뽀모도로 시작'); return; }
  const left = pomoEnd - Date.now(); b.classList.add('run'); b.style.setProperty('--p', Math.min(1, 1 - left / POMO_MS).toFixed(3));
  sm.textContent = fmtMS(left); b.setAttribute('aria-label', `뽀모도로 진행 중, ${fmtMS(left)} 남음. 누르면 크게 보기`);
}
const calm = () => !busy && !away && !calling && !panicOn && !introOn;
function swSVG() {
  let ticks = ''; for (let i = 0; i < 60; i++) { const a = i / 60 * TAU, r0 = i % 12 === 0 ? 62 : i % 3 === 0 ? 68 : 71; ticks += `<line x1="${100 + Math.sin(a) * r0}" y1="${128 - Math.cos(a) * r0}" x2="${100 + Math.sin(a) * 77}" y2="${128 - Math.cos(a) * 77}" stroke="${i % 12 === 0 ? '#111827' : '#9ca3af'}" stroke-width="${i % 12 === 0 ? 3 : 1.4}" stroke-linecap="round"/>`; }
  let nums = ''; for (let m = 0; m < 5; m++) { const a = m / 5 * TAU; nums += `<text x="${100 + Math.sin(a) * 50}" y="${128 - Math.cos(a) * 50 + 5}" text-anchor="middle" font-size="14" font-weight="800" fill="#374151">${m}</text>`; }
  return `<svg viewBox="0 0 200 232" role="img" aria-label="5분 스톱워치">
   <rect x="88" y="2" width="24" height="16" rx="4" fill="#d1d5db"/><rect x="82" y="14" width="36" height="12" rx="5" fill="#e5e7eb"/>
   <rect x="158" y="36" width="20" height="12" rx="4" fill="#d1d5db" transform="rotate(40 168 42)"/>
   <circle cx="100" cy="128" r="98" fill="#dc2626"/><circle cx="100" cy="128" r="98" fill="none" stroke="#7f1d1d" stroke-width="3"/>
   <circle cx="100" cy="128" r="86" fill="#fffaf5"/>
   <circle id="swArc" cx="100" cy="128" r="58" fill="none" stroke="#fecaca" stroke-width="16" stroke-dasharray="0 999" transform="rotate(-90 100 128)"/>
   ${ticks}${nums}
   <g id="swH"><line x1="100" y1="142" x2="100" y2="54" stroke="#dc2626" stroke-width="3.2" stroke-linecap="round"/><circle cx="100" cy="128" r="7" fill="#dc2626"/><circle cx="100" cy="128" r="3" fill="#fff"/></g>
  </svg>`;
}
let swRAF = 0;
function swTick() {
  const ov = $('.pomov'); if (!ov) { swRAF = 0; return; }
  if (pomoEnd) { const left = pomoEnd - Date.now(), p = Math.min(1, Math.max(0, 1 - left / POMO_MS));
    ov.querySelector('#swH').setAttribute('transform', `rotate(${p * 360} 100 128)`); ov.querySelector('#swArc').setAttribute('stroke-dasharray', `${p * TAU * 58} 999`); ov.querySelector('#swT').textContent = fmtMS(left); }
  swRAF = requestAnimationFrame(swTick);
}
function openPomo(start) {
  actx();
  if (start) { pomoEnd = Date.now() + POMO_MS; pomoHalf = false; localStorage.setItem('onepct.pomo', pomoEnd); pomoDraw(); A.haptic(15); if (alarmOn()) beep(880, .12, .05, 'sine'), beep(1320, .16, .05, 'sine', .14); }
  if ($('.pomov')) return;
  const ov = document.createElement('div'); ov.className = 'pomov'; ov.setAttribute('role', 'dialog'); ov.setAttribute('aria-modal', 'true'); ov.setAttribute('aria-label', '5분 뽀모도로');
  ov.innerHTML = `${swSVG()}<div class="pt" id="swT">5:00</div><div class="pcap">${(() => { const o = ONE.cur(); return o && !o.done ? `🎯 ${A.esc(o.t)}<br>` : ''; })()}🍅 5분만 집중! 딱 이것만 해 봐요 · 오늘 ${((A.S.pomo || {})[A.today()] || 0) + 1}번째</div><div class="pb"><button class="mini">작게 보기</button><button class="stop">그만하기</button></div>`;
  if (window.__pomoOrigin) { ov.style.transformOrigin = window.__pomoOrigin.map(n => n.toFixed(1) + '%').join(' '); window.__pomoOrigin = null; }
  document.body.appendChild(ov); document.body.classList.add('pomo-on');
  ov.querySelector('.mini').onclick = () => closePomo();
  ov.querySelector('.stop').onclick = () => { if (ov.classList.contains('done')) return closePomo(); const sb = ov.querySelector('.stop'); if (!sb.dataset.sure) { sb.dataset.sure = 1; sb.textContent = '정말 멈출까요? 한 번 더'; setTimeout(() => { if (sb.isConnected) { delete sb.dataset.sure; sb.textContent = '그만하기'; } }, 3000); return; } pomoEnd = 0; localStorage.removeItem('onepct.pomo'); pomoDraw(); closePomo(); if (calm()) say('괜찮아요, 다음에 다시 해요 🙂', 1.6); };
  if (!swRAF) swTick();
  pomoWake();
  setTimeout(() => { const b = ov.querySelector('.mini'); if (b && ov.isConnected && !matchMedia('(pointer:coarse)').matches) try { b.focus({ preventScroll: true }); } catch (e) { } }, 60);
}
function pomoWake() { if (pomoLock && !pomoLock.released) return; try { navigator.wakeLock && navigator.wakeLock.request('screen').then(l => { if (document.querySelector('.pomov:not(.done)') && pomoEnd && !document.hidden) pomoLock = l; else l.release(); }).catch(() => { }); } catch (e) { } }
function pomoUnwake() { if (pomoLock) { try { pomoLock.release(); } catch (e) { } pomoLock = null; } }
document.addEventListener('visibilitychange', () => { if (!document.hidden && pomoEnd && $('.pomov:not(.done)')) pomoWake(); });
let pomoLock = null;
function closePomo() { pomoUnwake(); document.body.classList.remove('pomo-on'); const ov = $('.pomov'); if (!ov) return; ov.classList.add('out'); setTimeout(() => ov.remove(), 280); }
const internFree = () => intern.here && !intern.gone && !intern.out && intern.where === 'desk' && !intern.errand && !intern.meal && !inter.on && !night.leaving;
async function pomoBegin() {
  actx(); // unlock audio inside the tap, so the end-of-timer ting can play later (iOS keeps a context made outside a gesture silent)
  if (pomoScene) return;
  if (REDUCE || !internFree() || introOn || panicOn || cine.mode) { openPomo(true); if (calm()) say('5분 집중! 저도 같이 일할게요 💪', 2); return; }
  pomoScene = true; intern.where = 'away'; intern.act = 'listen'; intern.pose = null; drawLaptop('off'); menu.hidden = true; closeWall(true);
  try {
    sayI(['제가 타이머 맡을게요!! ⏱️', '뽀모도로요? 제 특기예요! 🍅', '시간 재 드릴게요, 선배님도 같이요!'][Math.floor(Math.random() * 3)], 1.6);
    intern.state = 'stand'; intern.pose = 'jolt'; await wait(.45); intern.pose = null;
    const a = cam.phi; let spot = null; refreshObst(); DYN = [workerBox(), dogBox()].filter(Boolean);
    try { for (const r of [1.9, 2.3, 1.6, 2.7]) { for (const da of [0, .25, -.25, .5, -.5, .8, -.8]) { const q = [Math.sin(a + da) * r, Math.cos(a + da) * r]; if (!blockedAt(q[0], q[1]) && Math.hypot(q[0] - W.x, q[1] - W.z) > 1.3 && Math.hypot(q[0] - SEAT[0], q[1] - SEAT[1]) > 1.3) { spot = q; break; } } if (spot) break; } } finally { DYN = []; }
    intern.run = true; await walkI([spot || [2.4, 1.6]]); intern.run = false;
    intern.yawT = Math.atan2(camera.position.x - intern.x, camera.position.z - intern.z); await wait(.35);
    watch3d.visible = true; holdWatch = true; intern.pose = 'watch';
    cine.mode = 'intro'; cine.stage = 'introI'; cine.look.copy(cam.tgt); cine.dist = 2.7; cine.blend = 0; await wait(.5);
    sayI('5분 시작합니다! 집중~ 🍅', 1.6); if (alarmOn()) noise(.25, 3000, 1500, .03);
    await step(.6, u => { iArmS = 1 + ease(u) * 1.1; cine.dist = 2.7 + ease(u) * .2; });
    { const v = new THREE.Vector3(); I.R.hand.getWorldPosition(v); v.project(camera); window.__pomoOrigin = [(v.x + 1) * 50, (1 - v.y) * 50]; }
    openPomo(true); await wait(.35); watch3d.visible = false; holdWatch = false;
    await step(.5, u => { iArmS = 2.1 - ease(u) * 1.1; }); iArmS = 1; endCine(); intern.pose = null;
    if (calm()) say('나도 5분 집중한다! 💪', 1.6);
    await walkI([[2.4, 1.6], INT_SEAT]);
  } catch (e) { console.error(e); if (!pomoEnd) openPomo(true); }
  iArmS = 1; holdWatch = false; watch3d.visible = false; intern.run = false; if (cine.mode) endCine();
  Object.assign(intern, { pose: null, state: 'sit', where: 'desk', yawT: Math.PI, act: pomoEnd ? 'focus' : 'nap', actT: pomoEnd ? 9e9 : 0 }); if (pomoEnd) drawLaptop('doc');
  if (Math.hypot(intern.x - INT_SEAT[0], intern.z - INT_SEAT[1]) > .05) { intern.x = INT_SEAT[0]; intern.z = INT_SEAT[1]; }
  pomoScene = false;
}
function pomoDone() {
  if (Date.now() - pomoEnd > 90e3) { pomoEnd = 0; localStorage.removeItem('onepct.pomo'); pomoDraw(); const d = A.today(); A.S.pomo = A.S.pomo || {}; A.S.pomo[d] = (A.S.pomo[d] || 0) + 1; A.save(); closePomo(); A.toast('🍅 지난번 뽀모도로도 완료로 세어 뒀어요'); crateRun(); return; }
  pomoEnd = 0; localStorage.removeItem('onepct.pomo'); pomoDraw();
  const d = A.today(); A.S.pomo = A.S.pomo || {}; const n = A.S.pomo[d] = (A.S.pomo[d] || 0) + 1; A.save();
  ting();
  A.toast(`🍅 5분 완료! 오늘 ${n}번째 뽀모도로 🎉`); A.haptic(30);
  pomoUnwake(); const ov = $('.pomov'); if (ov) { ov.classList.add('done'); ov.querySelector('#swT').textContent = '완료!'; ov.querySelector('#swH').setAttribute('transform', 'rotate(360 100 128)'); ov.querySelector('.pcap').textContent = `🎉 해냈어요! 오늘 ${n}번째 뽀모도로`; const pb = ov.querySelector('.pb'); pb.innerHTML = '<button class="mini again">🔁 5분 더</button><button class="mini log">📜 한 일 기록</button><button class="stop">닫기</button>';
    pb.querySelector('.again').onclick = () => { pomoUnwake(); ov.remove(); document.body.classList.remove('pomo-on'); openPomo(true); }; pb.querySelector('.log').onclick = () => { closePomo(); setTimeout(() => openScroll(), 300); }; pb.querySelector('.stop').onclick = () => closePomo(); }
  hud(); setTimeout(crateRun, 2500);
  if (calm()) { say(n === 1 ? '5분 완료!! 시작이 반이에요 🎉' : `벌써 ${n}번째! 오늘 집중력 미쳤다 🔥`, 2.6);
    if (W.state === 'sit' || W.state === 'stand') { W.arms = 'cheer'; setTimeout(() => { if (W.arms === 'cheer') W.arms = null; }, 1800); } }
  if (internFree()) setTimeout(() => { if (internFree()) sayI('짝짝짝 👏 해냈다!', 1.6); }, 900);
}
setInterval(() => {
  if (!pomoEnd) return;
  const left = pomoEnd - Date.now();
  if (left <= 0) return pomoDone();
  if (!pomoHalf && left < POMO_MS / 2) { pomoHalf = true; if (calm()) say('반 왔어요! 조금만 더 🔥', 1.6); }
  pomoDraw();
}, 500);
pomoDraw();
let panicOn = false;
async function panicScene() {
  if (panicOn || document.querySelector('.tdo')) return;
  if (REDUCE || introOn || busy || calling || away || pomoScene || night.inBag || night.running || cine.mode) { openTodoPad(); return; } // no time for theatre
  panicOn = true; busy = true; closeWall(true); menu.hidden = true; let n = 0;
  try {
    sfx.pop(); say('헉!! 😱 할 일이요?!', 1.1); W.state = 'stand'; W.arms = 'panic'; await wait(.8);
    a4.visible = true; a4.position.copy(DESK_P).y += .005; a4.rotation.set(-Math.PI / 2, 0, 0);
    holdA4 = true; pen.visible = true; W.arms = null; W.carry = true; say('잠깐만요, 지금 갑니다!! 🏃💨', 1.3);
    const a = cam.phi; W.run = true;
    { const a0 = angOf(...HUB), d = Math.atan2(Math.sin(a - a0), Math.cos(a - a0)), m = Math.max(1, Math.ceil(Math.abs(d) / .3)), arc = [HUB];
      for (let i = 0; i <= m; i++) { const q = a0 + d * i / m; arc.push([Math.sin(q) * 1.9, Math.cos(q) * 1.9]); } await walk(arc); }
    W.run = false; W.yawT = towardCam(); await wait(.3);
    cine.mode = 'intro'; cine.stage = 'intro'; cine.look.copy(cam.tgt); cine.dist = 3.1; cine.blend = 0; await wait(.45);
    W.carry = false; W.arms = 'offer'; sfx.whoosh();
    say('해야 하는 일을 여기 바로 적으세요! 하고 싶은 것들이라도 지금 머리에 있다면 바로 적어놓으세요. 뭐든 좋아요! ✍️', 3.2);
    await step(.7, u => { armS = 1 + ease(u) * 3.2; cine.dist = 3.1 - ease(u) * .6; }); await wait(1.4);
    holdA4 = false; a4.visible = false;
    n = await new Promise(r => openTodoPad(r));
    a4.visible = true; holdA4 = true; await step(.6, u => { armS = 4.2 - ease(u) * 3.2; cine.dist = 2.5 + ease(u) * .6; }); armS = 1;
    say(n ? `${n}개 접수! 캡슐에 잘 넣어둘게요 🫡` : '휴… 괜찮아요. 생각나면 또 불러 주세요 😮‍💨', 2.2); await wait(1.8);
    endCine(); W.carry = true;
    await walk(route([W.x, W.z], HUB).concat([SEAT])); W.yawT = Math.PI; await wait(.2); W.state = 'sit';
  } catch (err) { console.error(err); }
  armS = 1; holdA4 = false; a4.visible = false; pen.visible = false; W.carry = false; W.arms = null; W.run = false; if (cine.mode) endCine();
  idleVar = 'type'; idleT = 0; panicOn = false; if (queue.length) nextDelivery(); else busy = false;
}
{ const st = document.createElement('style'); st.textContent = `
.rm-bar .panic{background:linear-gradient(180deg,#ff7a7a,#e11d48);color:#fff;flex-direction:column;gap:2px;font-size:19px;border:1.5px solid #9f1239}
.rm-bar .panic small{font:900 9px/1 ${FONT};letter-spacing:.02em}
.tcap{position:absolute;right:14px;bottom:calc(var(--sa-b) + 76px);width:66px;height:34px;padding:0;display:flex;background:none;filter:drop-shadow(0 6px 10px rgba(0,0,0,.4));z-index:3}
.tcap[hidden]{display:none}
.tcap .sc{position:absolute;left:12px;top:9px;width:42px;height:16px;border-radius:4px;background:linear-gradient(90deg,#d9bf82,#fff7df 45%,#d9bf82);box-shadow:inset 0 0 0 1px #b08537;transition:transform .35s cubic-bezier(.3,1.5,.5,1)}
.tcap .h1,.tcap .h2{position:relative;width:50%;height:100%;transition:transform .35s cubic-bezier(.3,1.5,.5,1)}
.tcap .h1{border-radius:17px 0 0 17px;background:linear-gradient(180deg,rgba(255,255,255,.7),rgba(190,225,255,.35));border:1.5px solid rgba(255,255,255,.95);border-right:1px dashed rgba(255,255,255,.6)}
.tcap .h2{border-radius:0 17px 17px 0;background:linear-gradient(180deg,#fb7185,#be123c);border:1.5px solid #9f1239;border-left:none}
.tcap b{position:absolute;top:-9px;right:-7px;min-width:20px;height:20px;padding:0 5px;border-radius:10px;background:#111827;color:#fff;font:900 11px/20px ${FONT};z-index:2}
.tcap.open .h1{transform:translateX(-16px) rotate(-14deg)}.tcap.open .h2{transform:translateX(16px) rotate(14deg)}.tcap.open .sc{transform:translateY(-20px) scale(1.25)}
.tcap.pop{animation:tcpop .6s}@keyframes tcpop{30%{transform:scale(1.4)}60%{transform:scale(.9)}}
.tdo{position:fixed;inset:0;z-index:60;background:rgba(10,12,20,.55);display:flex;align-items:center;justify-content:center;padding:calc(env(safe-area-inset-top) + 12px) 10px calc(env(safe-area-inset-bottom) + 12px)}
.tdo .pp{width:100%;max-width:540px;height:100%;max-height:860px;display:flex;flex-direction:column;background:#fffaf0;border-radius:8px;box-shadow:0 20px 60px rgba(0,0,0,.55);overflow:hidden;transform-origin:var(--ox) var(--oy);animation:tdIn .45s cubic-bezier(.2,1.15,.4,1)}
@keyframes tdIn{from{transform:scale(.05);opacity:.3}}
.tdo.out .pp{animation:tdOut .28s forwards}@keyframes tdOut{to{transform:scale(.05);opacity:0}}
.tdo .rod{height:16px;flex:none;background:linear-gradient(180deg,#a86a17,#f6d28b 45%,#a86a17)}
.tdo header{padding:14px 16px 8px;display:flex;gap:10px;align-items:flex-start;border-bottom:2px solid #f0e2c4}
.tdo header div{flex:1}.tdo h3{margin:0;font:900 21px/1.2 ${FONT};color:#9f1239}
.tdo header p{margin:5px 0 0;font:650 13.5px/1.5 ${FONT};color:#6b4f2a}
.tdo .x{width:42px;height:42px;border-radius:12px;background:#f3e8d2;color:#5a3d12;font-size:18px;flex:none}
.tdo textarea{flex:1;margin:0;padding:6px 18px;border:none;outline:none;resize:none;color:#1d2333;font:650 17px/32px ${FONT};background:repeating-linear-gradient(transparent 0 31px,#eadfc6 31px 32px);background-attachment:local}
.tdo .ft{display:flex;gap:8px;padding:10px 14px 14px;border-top:2px solid #f0e2c4}
.tdo .ft button{flex:1;height:50px;border-radius:14px;font:850 15px/1 ${FONT};background:#f3e8d2;color:#5a3d12}
.tdo .ft .ok{flex:2;background:linear-gradient(180deg,#fb7185,#e11d48);color:#fff}
.tdo ul{list-style:none;margin:0;padding:4px 12px;overflow:auto;flex:1;-webkit-overflow-scrolling:touch}
.tdo li{display:flex;align-items:center;gap:10px;min-height:48px;padding:4px;border-bottom:1px dashed #eadfc6}
.tdo li .ck{width:30px;height:30px;border-radius:9px;border:2px solid #be123c;background:#fff;color:#fff;font:900 16px/1 ${FONT};flex:none}
.tdo li.done .ck{background:#be123c}
.tdo li span{flex:1;min-width:0;font:650 16px/1.4 ${FONT};color:#1d2333;word-break:keep-all;overflow-wrap:anywhere}
@media (max-width:360px){.tdo li{gap:6px}.tdo li span{font-size:15px}.tdo li .sc2,.tdo li .dl{width:32px;height:32px}.tdo li time{font-size:10px}}
.tdo li.done span{text-decoration:line-through;color:#a3a3a3}
.tdo li time{font:700 11px/1 ${FONT};color:#a8916a;flex:none}
.tdo li .sc2{width:36px;height:36px;border-radius:10px;background:#fff7df;flex:none;font-size:15px}
.tdo .tbar{height:6px;background:#f3e8d2;flex:none}.tdo .tbar i{display:block;height:100%;width:0;background:linear-gradient(90deg,#fb7185,#22c55e);transition:width .3s}
.rm-bar .panic{position:relative}.rm-bar .panic .bd{position:absolute;top:-7px;right:-7px;min-width:20px;height:20px;padding:0 5px;border-radius:10px;background:#111827;color:#fff;font:900 11px/20px ${FONT};font-style:normal}
.rm-bar .panic .bd[hidden]{display:none}
.paper .cnt{display:block;text-align:right;font:650 11.5px/1 ${FONT};color:#a8916a;margin-top:4px}
.wlist .it em.new{display:inline-block;margin-left:6px;padding:2px 6px;border-radius:6px;background:var(--gc);color:#fff;font:800 10.5px/1.2 ${FONT};font-style:normal;vertical-align:middle}
#hTheme{pointer-events:auto;cursor:pointer}
.tdo li .dl{width:36px;height:36px;border-radius:10px;background:#fff1f2;color:#be123c;flex:none;font-size:15px}
.tdo .add{display:flex;gap:8px;padding:10px 12px 14px;border-top:2px solid #f0e2c4}
.tdo .add input{flex:1;min-width:0;height:48px;border-radius:12px;border:1.5px solid #eadfc6;background:#fff;padding:0 12px;font:600 16px ${FONT};color:#1d2333}
.tdo .add button{width:56px;border-radius:12px;background:#e11d48;color:#fff;font:900 22px/1 ${FONT}}
.tdo .clr{margin:0 12px;padding:8px;border-radius:10px;background:transparent;color:#9f1239;font:750 13px/1 ${FONT}}
.tdo .pp.sm{height:auto}.tdo .empty{padding:44px 10px;text-align:center;color:#a8916a;font:650 14.5px/1.7 ${FONT}}`; document.head.appendChild(st); }
const todos = () => { let L = A.S.todo || []; if (L.some(x => !x || !String(x.text || '').trim())) L = L.filter(x => x && String(x.text || '').trim()); return (A.S.todo = L); };
const tid = () => 't' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
const tcap = document.createElement('button'); tcap.className = 'tcap'; tcap.innerHTML = '<i class="sc"></i><i class="h1"></i><i class="h2"></i><b></b>'; root.appendChild(tcap);
function drawCap(pop) {
  const L = todos(), n = L.filter(x => !x.done).length; tcap.hidden = !L.length; tcap.querySelector('b').textContent = n || '✓';
  const bd = $('#bPanic .bd'); if (bd) { bd.hidden = !n; bd.textContent = n; }
  tcap.setAttribute('aria-label', `패닉 To-do 캡슐 열기, 남은 일 ${n}개`);
  if (pop) { tcap.classList.remove('pop'); void tcap.offsetWidth; tcap.classList.add('pop'); }
}
drawCap();
function tdoShell(label, ox, oy, inner) {
  const ov = document.createElement('div'); ov.className = 'tdo'; ov.setAttribute('role', 'dialog'); ov.setAttribute('aria-modal', 'true'); ov.setAttribute('aria-label', label);
  ov.innerHTML = `<div class="pp" style="--ox:${ox};--oy:${oy}"><div class="rod"></div>${inner}</div>`; document.body.appendChild(ov); return ov;
}
const closeTdo = (ov, cb) => { ov.classList.add('out'); setTimeout(() => { ov.remove(); cb && cb(); }, 260); };
function openTodoPad(cb) {
  const ov = tdoShell('패닉 To-do 적기', '50%', '45%', `<header><div><h3>😱 패닉 To-do</h3><p>해야 하는 일을 여기 바로 적으세요.<br>하고 싶은 것들이라도 지금 머리에 있다면 바로 적어놓으세요. 뭐든 좋아요!</p></div><button class="x" aria-label="닫기 (적은 건 저장돼요)">✕</button></header>
    <textarea aria-label="할 일, 한 줄에 하나씩" placeholder="한 줄에 하나씩 적어요&#10;예) 엄마한테 전화하기&#10;예) 우유 사기&#10;예) 언젠가 제주도 한 달 살기"></textarea>
    <div class="ft"><button class="ok">🧪 캡슐에 넣기</button></div>`);
  const ta = ov.querySelector('textarea'); setTimeout(() => ta.focus(), 380);
  const finish = () => { if (finish.done) return; finish.done = 1; let n = 0; const now = Date.now();
    for (const line of ta.value.split('\n')) { const t = line.trim().replace(/^[-•*·]\s*/, '').slice(0, 200); if (t) todos().push({ id: tid(), text: t, done: 0, t: now + n++ }); }
    if (n) A.save(); closeTdo(ov, () => { drawCap(n > 0); if (n) A.toast(`🧪 ${n}개를 캡슐에 넣었어요 (오른쪽 아래)`); cb && cb(n); }); };
  ov.querySelector('.ok').onclick = finish; ov.querySelector('.x').onclick = finish;
  ta.addEventListener('keydown', e => { if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) { e.preventDefault(); finish(); } });
}
const mdT = t => { if (!t || t < 1e11) return ''; const d = new Date(t); if (isNaN(d)) return ''; const n = new Date(); return d.toDateString() === n.toDateString() ? '오늘' : `${d.getMonth() + 1}/${d.getDate()}`; };
function openTodoList() {
  if (openTodoList.on || $('.tdo')) return; openTodoList.on = true; setTimeout(() => { openTodoList.on = false; }, 700);
  tcap.classList.add('open'); sfx.pop();
  setTimeout(() => {
    tcap.classList.remove('open');
    const ov = tdoShell('패닉 To-do 목록', '100%', '100%', `<header><div><h3>😱 패닉 To-do</h3><p id="tdN"></p></div><button class="x" aria-label="닫기">✕</button></header><div class="tbar" aria-hidden="true"><i></i></div>
      <ul></ul><button class="clr" hidden>✔ 끝낸 일 지우기</button><form class="add"><input aria-label="할 일 추가" placeholder="생각난 거 바로 추가…" maxlength="200" enterkeyhint="done"><button aria-label="추가">＋</button></form>`);
    const ul = ov.querySelector('ul'), clr = ov.querySelector('.clr'), inp = ov.querySelector('input');
    const del = ids => { const g = new Set(ids); A.S.todo = todos().filter(x => !g.has(x.id)); (A.S.del = A.S.del || []).push(...ids); };
    const draw = () => {
      const L = todos().slice().sort((a, b) => (!!a.done - !!b.done) || a.t - b.t), left = L.filter(x => !x.done).length;
      ov.querySelector('.pp').classList.toggle('sm', !L.length); ov.querySelector('#tdN').textContent = L.length ? `남은 일 ${left}개 · 끝낸 일 ${L.length - left}개` : ''; ov.querySelector('.tbar i').style.width = (L.length ? (L.length - left) / L.length * 100 : 0) + '%';
      ul.innerHTML = L.length ? L.map(x => `<li class="${x.done ? 'done' : ''}" data-id="${x.id}"><button class="ck" aria-pressed="${!!x.done}" aria-label="${x.done ? '다시 할 일로' : '끝냈어요'}">${x.done ? '✓' : ''}</button><span>${A.esc(x.text)}</span><time>${x.done ? '✓ ' + mdT(x.done) : mdT(x.t)}</time><button class="sc2" aria-label="두루마리로 기록하기">📜</button><button class="dl" aria-label="삭제">🗑</button></li>`).join('')
        : '<div class="empty">캡슐이 텅 비었어요 🎉<br>생각나는 게 있으면 아래에 바로 적어요</div>';
      clr.hidden = !(L.length - left);
    };
    ul.onclick = e => { const li = e.target.closest('li'); const x = li && todos().find(y => y.id === li.dataset.id); if (!x) return;
      if (e.target.closest('.ck')) { x.done = x.done ? 0 : Date.now(); if (x.done) A.haptic && A.haptic(15); A.save(); draw(); }
      else if (e.target.closest('.dl')) { const keep = { ...x }; del([x.id]); A.save(); draw(); drawCap();
        A.toast('🗑 할 일을 지웠어요', () => { todos().push(keep); A.S.del = (A.S.del || []).filter(i => i !== keep.id); drawCap(); if (document.body.contains(ov)) draw(); }); }
      else if (e.target.closest('.sc2')) { closeTdo(ov, () => { drawCap(); openScroll(); scrDraft0 = stext.value.trim() && stext.value.trim() !== x.text.trim() ? stext.value : null; stext.value = x.text; scrTodo = x.done ? null : x.id; scrTodoT = x.text.trim(); canSend(); stext.focus(); }); } };
    clr.onclick = () => { const gone = todos().filter(x => x.done).map(x => ({ ...x })); del(gone.map(x => x.id)); A.save(); draw();
      A.toast(`✔ 끝낸 일 ${gone.length}개를 지웠어요`, () => { const ids = new Set(gone.map(x => x.id)); todos().push(...gone); A.S.del = (A.S.del || []).filter(i => !ids.has(i)); drawCap(); if (document.body.contains(ov)) draw(); }); };
    ov.querySelector('.add').onsubmit = e => { e.preventDefault(); const t = inp.value.trim().slice(0, 200); if (!t) return; todos().push({ id: tid(), text: t, done: 0, t: Date.now() }); inp.value = ''; A.save(); draw(); const nl = ul.lastElementChild && [...ul.children].filter(li => !li.classList.contains('done')).pop(); if (nl) nl.scrollIntoView({ block: 'nearest' }); };
    ov.querySelector('.x').onclick = () => closeTdo(ov, () => drawCap(true));
    draw();
  }, 330);
}
tcap.onclick = openTodoList;
/* ---------- office life: microwave meals (8·12·18시), soft-drink machine, the smartphone, and the intern ---------- */
// microwave on the lower shelf of the coffee table (door faces the room)
const mwG = new THREE.Group(); coffeeG.add(mwG); mwG.position.set(0, .27, -.01);
const mwBody = M(0xe5e7eb, { roughness: .35, metalness: .25 }), mwDark = M(0x111827, { roughness: .3 });
mesh(new THREE.BoxGeometry(.5, .29, .36), mwBody, mwG, 0, .145, 0);
const mwInLight = new THREE.MeshStandardMaterial({ color: 0x1f2937, emissive: 0xffb347, emissiveIntensity: 0, roughness: .2 });
mesh(new THREE.PlaneGeometry(.29, .19), mwInLight, mwG, -.07, .15, .179, false);
const mwDoor = new THREE.Group(); mwG.add(mwDoor); mwDoor.position.set(-.245, 0, .182);
mesh(new THREE.BoxGeometry(.37, .27, .012), mwDark, mwDoor, .185, .145, 0);
const mwGlass = mesh(new THREE.PlaneGeometry(.28, .18), new THREE.MeshStandardMaterial({ color: 0x0b0f19, roughness: .05, emissive: 0xff9a3c, emissiveIntensity: 0 }), mwDoor, .175, .15, .007, false);
mesh(new THREE.BoxGeometry(.018, .2, .02), M(0x9ca3af, { metalness: .6, roughness: .3 }), mwDoor, .345, .15, .018);
mesh(new THREE.BoxGeometry(.11, .27, .012), M(0x374151, { roughness: .4 }), mwG, .19, .145, .182);
const mwLcdTex = canvasTex(96, 36, () => { }), mwLcdCtx = mwLcdTex.image.getContext('2d');
mesh(new THREE.PlaneGeometry(.09, .034), new THREE.MeshBasicMaterial({ map: mwLcdTex, toneMapped: false }), mwG, .19, .245, .189, false);
for (let i = 0; i < 9; i++) mesh(new THREE.BoxGeometry(.022, .016, .006), M(0xd1d5db), mwG, .165 + (i % 3) * .025, .2 - Math.floor(i / 3) * .024, .19, false);
mesh(new THREE.BoxGeometry(.075, .028, .008), M(0x16a34a), mwG, .19, .1, .19, false);
const turn = new THREE.Group(); mwG.add(turn); turn.position.set(-.07, .025, 0);
mesh(new THREE.CylinderGeometry(.13, .13, .008, 24), M(0xf1f5f9, { roughness: .1 }), turn, 0, 0, 0, false);
// Blender microwave (tools/blender/microwave.py): real cavity behind the door, so the glow moves to the back wall
gltfL.load('models/microwave.glb', g => { const b = g.scene.getObjectByName('mwBody'), d = g.scene.getObjectByName('mwDoor'); if (!b || !d) return;
  for (const m of [b, d]) m.traverse(o => { if (o.isMesh) { o.castShadow = !lite; o.receiveShadow = true; } });
  const glow = mwG.children[1]; mwG.add(b); mwDoor.add(d); [mwG.children[0], mwG.children[3], mwDoor.children[0], mwDoor.children[2]].forEach(o => o.visible = false);
  glow.position.set(-.055, .145, -.154); glow.scale.set(1.2, 1.25, 1); flatten(mwG, new Set([glow])); flatten(mwDoor, new Set([mwGlass])); }, undefined, e => console.warn('model microwave', e));
function drawLcd(txt, on) { const x = mwLcdCtx; x.fillStyle = '#04130a'; x.fillRect(0, 0, 96, 36); x.fillStyle = on ? '#4ade80' : '#166534'; x.font = '800 24px ui-monospace,monospace'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(txt, 48, 19); mwLcdTex.needsUpdate = true; }
drawLcd('12:00', false);
// the meal: a microwavable tray (food changes by meal)
const FOODS = { 8: ['🍙 아침 죽', 0xf8fafc, 0xfbbf24], 12: ['🍱 도시락', 0xf8fafc, 0xdc2626], 18: ['🍛 카레', 0xfef3c7, 0xd97706] };
const bento = new THREE.Group(); scene.add(bento); bento.visible = false;
mesh(new THREE.BoxGeometry(.2, .05, .15), M(0x111827, { roughness: .4 }), bento, 0, .025, 0);
const foodA = mesh(new THREE.BoxGeometry(.11, .02, .12), M(0xf8fafc, { roughness: .9 }), bento, -.04, .05, 0, false);
const foodB = mesh(new THREE.BoxGeometry(.065, .022, .055), M(0xdc2626, { roughness: .8 }), bento, .06, .05, -.03, false);
mesh(new THREE.BoxGeometry(.065, .022, .055), M(0x65a30d, { roughness: .8 }), bento, .06, .05, .032, false);
const bentoSteam = Array.from({ length: 3 }, () => { const s = mesh(new THREE.SphereGeometry(.022, 8, 6), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: .3, depthWrite: false }), scene, 0, 0, 0, false); s.visible = false; return s; });
// a small dining table with one chair
const TABLE = [-1.2, -2.7], TABLE_SEAT = [-1.2, -1.86];
const tableG = new THREE.Group(); scene.add(tableG); tableG.position.set(TABLE[0], 0, TABLE[1]);
{ const tw = M(0xe7d3b0, { roughness: .5 });
  mesh(new THREE.CylinderGeometry(.44, .44, .04, 32), tw, tableG, 0, .74, 0); mesh(new THREE.CylinderGeometry(.04, .05, .72, 12), metal, tableG, 0, .37, 0); mesh(new THREE.CylinderGeometry(.24, .26, .03, 24), metal, tableG, 0, .015, 0);
  mesh(new THREE.BoxGeometry(.09, .07, .05), M(0xffffff, { roughness: 1 }), tableG, .25, .795, -.12); mesh(new THREE.CylinderGeometry(.03, .03, .1, 10), M(0xdc2626), tableG, -.28, .81, -.15); }
swapModel('models/table.glb', tableG, tableG.children.slice(0, 3)); // Blender café table (top, column, foot); the napkins and can stay
const dChair = new THREE.Group(); scene.add(dChair); dChair.position.set(TABLE_SEAT[0], 0, TABLE_SEAT[1] + .12);
{ const cm = M(0x0f766e, { roughness: .6 }); mesh(new THREE.BoxGeometry(.46, .05, .44), cm, dChair, 0, .47, 0); mesh(new THREE.BoxGeometry(.44, .45, .05), cm, dChair, 0, .75, .21);
  for (const [x, z] of [[-.19, -.18], [.19, -.18], [-.19, .18], [.19, .18]]) mesh(new THREE.CylinderGeometry(.018, .018, .46, 8), metal, dChair, x, .23, z); }
swapModel('models/chair.glb', dChair, dChair.children.slice());
// soft-drink machine next to the snack machine
const sodaG = new THREE.Group(); scene.add(sodaG); sodaG.position.set(-3.55, 0, 1.68); sodaG.rotation.y = Math.PI / 2;
const SODA = [['FIZZ', '#dc2626'], ['LEMON', '#facc15'], ['GRAPE', '#7c3aed'], ['SODA', '#0ea5e9'], ['ORANGE', '#f97316'], ['ZERO', '#111827']];
{ const sb = M(0x1d4ed8, { roughness: .35, metalness: .25 });
  mesh(new THREE.BoxGeometry(.85, 1.82, .7), sb, sodaG, 0, .91, 0);
  mesh(new THREE.PlaneGeometry(.56, 1.2), new THREE.MeshBasicMaterial({ toneMapped: false, map: canvasTex(280, 600, (x, w, h) => {
    const g = x.createLinearGradient(0, 0, 0, h); g.addColorStop(0, '#38bdf8'); g.addColorStop(1, '#1e3a8a'); x.fillStyle = g; x.fillRect(0, 0, w, h);
    x.fillStyle = 'rgba(255,255,255,.35)'; for (let i = 0; i < 60; i++) { x.beginPath(); x.arc((i * 53) % w, (i * 97) % h, 2 + (i % 5), 0, TAU); x.fill(); }
    x.save(); x.translate(w / 2, h * .58); x.rotate(-.18); x.fillStyle = '#dc2626'; x.fillRect(-55, -120, 110, 240); x.fillStyle = '#e5e7eb'; x.fillRect(-55, -132, 110, 14); x.fillRect(-55, 118, 110, 12);
    x.fillStyle = '#fff'; x.font = `900 40px ${FONT}`; x.textAlign = 'center'; x.fillText('FIZZ', 0, 10); x.font = `700 16px ${FONT}`; x.fillText('ICE COLD', 0, 40); x.restore();
    x.fillStyle = '#fff'; x.font = `900 46px ${FONT}`; x.textAlign = 'center'; x.fillText('COLD', w / 2, 70); x.fillText('DRINKS', w / 2, 122); }) }), sodaG, -.1, 1.15, .352, false);
  SODA.forEach(([n, c], i) => { const y = 1.62 - i * .17;
    mesh(new THREE.BoxGeometry(.18, .13, .02), M(0xf8fafc, { roughness: .4 }), sodaG, .3, y, .355, false);
    mesh(new THREE.PlaneGeometry(.16, .11), new THREE.MeshBasicMaterial({ toneMapped: false, map: canvasTex(160, 110, (x, w, h) => { x.fillStyle = c; x.fillRect(0, 0, w, h); x.fillStyle = c === '#facc15' ? '#111' : '#fff'; x.font = `900 30px ${FONT}`; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(n, w / 2, h / 2 - 12); x.font = `800 24px ${FONT}`; x.fillText('$1.50', w / 2, h / 2 + 24); }) }), sodaG, .3, y, .367, false); });
  mesh(new THREE.BoxGeometry(.012, .06, .012), M(0x0b0f19), sodaG, .36, .55, .356, false);
  mesh(new THREE.BoxGeometry(.13, .055, .02), M(0x0b0f19), sodaG, .27, .46, .356, false);
  mesh(new THREE.BoxGeometry(.5, .2, .02), M(0x0b0f19), sodaG, -.1, .3, .351, false);
  mesh(new THREE.BoxGeometry(.48, .16, .012), M(0x374151, { roughness: .3, metalness: .4 }), sodaG, -.1, .31, .362, false);
  const sCap = mesh(new THREE.BoxGeometry(.87, .12, .72), M(0xdc2626, { roughness: .35 }), sodaG, 0, 1.79, 0); swapModel('models/vend_soda.glb', sodaG, [sodaG.children[0], sCap], () => flatten(sodaG), true); }
/* ---------- side / back advertisements: fake brands, "fast, quick energy" ---------- */
function adTex(w, h, o) {
  return canvasTex(w, h, (x) => {
    const g = x.createLinearGradient(0, 0, w, h); g.addColorStop(0, o.c1); g.addColorStop(.55, o.c2); g.addColorStop(1, o.c3); x.fillStyle = g; x.fillRect(0, 0, w, h);
    // speed streaks
    x.save(); x.globalAlpha = .18; x.fillStyle = '#fff'; for (let i = 0; i < 22; i++) { const y = (i * 97) % h, l = 80 + (i * 53) % 260; x.fillRect((i * 131) % w - 60, y, l, 6 + i % 3 * 3); } x.restore();
    // sunburst behind the hero
    x.save(); x.translate(w / 2, h * .5); x.globalAlpha = .16; x.fillStyle = '#fff'; for (let i = 0; i < 18; i++) { x.rotate(Math.PI / 9); x.beginPath(); x.moveTo(0, 0); x.lineTo(-40, -h); x.lineTo(40, -h); x.fill(); } x.restore();
    x.textAlign = 'center'; x.textBaseline = 'middle';
    // brand
    x.save(); x.translate(w / 2, h * .1); x.rotate(-.06); x.font = `italic 900 ${o.bs}px ${FONT}`; x.lineWidth = 14; x.strokeStyle = '#0b0f19'; x.strokeText(o.brand, 0, 0); x.fillStyle = o.ink; x.fillText(o.brand, 0, 0); x.restore();
    x.font = `900 40px ${FONT}`; x.fillStyle = '#fff'; x.fillText(o.sub, w / 2, h * .175);
    o.hero(x, w / 2, h * .5);
    // slogan block
    x.save(); x.translate(w / 2, h * .8); x.rotate(-.05); x.fillStyle = '#0b0f19'; x.fillRect(-w * .46, -70, w * .92, 140); x.fillStyle = o.ink;
    x.font = `italic 900 64px ${FONT}`; x.fillText('FAST.', -w * .2, -24); x.fillStyle = '#fff'; x.fillText('QUICK.', w * .2, -24); x.fillStyle = o.ink; x.font = `italic 900 52px ${FONT}`; x.fillText('ENERGY!', 0, 38); x.restore();
    x.font = `800 30px ${FONT}`; x.fillStyle = '#fff'; x.fillText(o.tag, w / 2, h * .93);
    x.font = `600 16px ${FONT}`; x.globalAlpha = .7; x.fillText('* 가상의 브랜드입니다', w / 2, h * .975);
  });
}
function bolt(x, cx, cy, s, c) { x.save(); x.translate(cx, cy); x.scale(s, s); x.beginPath(); x.moveTo(20, -120); x.lineTo(-50, 10); x.lineTo(-5, 10); x.lineTo(-25, 120); x.lineTo(55, -20); x.lineTo(8, -20); x.closePath(); x.lineWidth = 10; x.strokeStyle = '#0b0f19'; x.stroke(); x.fillStyle = c; x.fill(); x.restore(); }
// soda machine side (world +z face, the one you see from the office): VOLT RUSH energy drink
{
  const tex = adTex(560, 1400, { c1: '#1e1b4b', c2: '#2563eb', c3: '#06b6d4', ink: '#facc15', brand: 'VOLT RUSH', bs: 96, sub: '에너지 드링크', tag: '3초 충전 · 하루 종일 직진',
    hero: (x, cx, cy) => {
      // tilted can with a lightning bolt
      x.save(); x.translate(cx, cy); x.rotate(.12);
      const cw = 190, ch = 400; x.fillStyle = '#0b0f19'; x.fillRect(-cw / 2 - 8, -ch / 2 - 8, cw + 16, ch + 16);
      const cg = x.createLinearGradient(-cw / 2, 0, cw / 2, 0); cg.addColorStop(0, '#94a3b8'); cg.addColorStop(.25, '#f8fafc'); cg.addColorStop(.6, '#cbd5e1'); cg.addColorStop(1, '#64748b');
      x.fillStyle = cg; x.fillRect(-cw / 2, -ch / 2, cw, 26); x.fillRect(-cw / 2, ch / 2 - 26, cw, 26);
      const bg = x.createLinearGradient(-cw / 2, 0, cw / 2, 0); bg.addColorStop(0, '#1d4ed8'); bg.addColorStop(.3, '#60a5fa'); bg.addColorStop(1, '#1e3a8a'); x.fillStyle = bg; x.fillRect(-cw / 2, -ch / 2 + 26, cw, ch - 52);
      bolt(x, 0, 0, 1.15, '#facc15'); x.font = `italic 900 34px ${FONT}`; x.fillStyle = '#fff'; x.fillText('VOLT', 0, -ch / 2 + 60); x.restore();
      bolt(x, cx - 175, cy - 150, .55, '#facc15'); bolt(x, cx + 180, cy + 120, .6, '#fde047');
      x.save(); x.font = `900 44px ${FONT}`; x.fillStyle = '#facc15'; x.strokeStyle = '#0b0f19'; x.lineWidth = 8; x.translate(cx + 150, cy - 210); x.rotate(.25); x.strokeText('ZAP!', 0, 0); x.fillText('ZAP!', 0, 0); x.restore();
    } });
  const ad = mesh(new THREE.PlaneGeometry(.64, 1.6), new THREE.MeshStandardMaterial({ map: tex, roughness: .45, emissive: 0xffffff, emissiveMap: tex, emissiveIntensity: .35 }), sodaG, -.427, .93, 0, false); ad.rotation.y = -Math.PI / 2;
  const fr = M(0xcbd5e1, { metalness: .6, roughness: .3 });
  for (const [y, h] of [[.12, .02], [1.74, .02]]) mesh(new THREE.BoxGeometry(.01, h, .66), fr, sodaG, -.43, y, 0, false);
}
// snack machine back: TURBO CRUNCH energy bar
{
  const tex = adTex(620, 1400, { c1: '#450a0a', c2: '#ea580c', c3: '#facc15', ink: '#fde047', brand: 'TURBO CRUNCH', bs: 74, sub: '에너지 바', tag: '한 입에 부스트 · 오후 3시 구원투수',
    hero: (x, cx, cy) => {
      x.save(); x.translate(cx, cy); x.rotate(-.18);
      const bw = 420, bh = 150; x.fillStyle = '#0b0f19'; x.fillRect(-bw / 2 - 8, -bh / 2 - 8, bw + 16, bh + 16);
      const wg = x.createLinearGradient(0, -bh / 2, 0, bh / 2); wg.addColorStop(0, '#fb923c'); wg.addColorStop(.5, '#dc2626'); wg.addColorStop(1, '#7f1d1d'); x.fillStyle = wg; x.fillRect(-bw / 2, -bh / 2, bw, bh);
      x.fillStyle = '#fde68a'; for (let i = 0; i < 9; i++) { x.beginPath(); x.moveTo(-bw / 2 - 16, -bh / 2 + i * bh / 9); x.lineTo(-bw / 2, -bh / 2 + (i + .5) * bh / 9); x.lineTo(-bw / 2 - 16, -bh / 2 + (i + 1) * bh / 9); x.fill(); x.beginPath(); x.moveTo(bw / 2 + 16, -bh / 2 + i * bh / 9); x.lineTo(bw / 2, -bh / 2 + (i + .5) * bh / 9); x.lineTo(bw / 2 + 16, -bh / 2 + (i + 1) * bh / 9); x.fill(); }
      x.font = `italic 900 58px ${FONT}`; x.fillStyle = '#fde047'; x.strokeStyle = '#0b0f19'; x.lineWidth = 8; x.strokeText('TURBO', 0, 4); x.fillText('TURBO', 0, 4); x.restore();
      // a bitten bar piece with crumbs flying
      x.save(); x.translate(cx + 40, cy + 200); x.rotate(.3); x.fillStyle = '#92400e'; x.fillRect(-90, -40, 180, 80); x.fillStyle = '#d97706'; for (let i = 0; i < 14; i++) x.fillRect(-80 + (i * 37) % 160, -30 + (i * 23) % 60, 14, 10); x.fillStyle = '#ea580c'; x.beginPath(); x.arc(90, 0, 34, 0, Math.PI * 2); x.fill(); x.restore();
      x.fillStyle = '#fbbf24'; for (let i = 0; i < 12; i++) x.fillRect(cx + 150 + (i * 29) % 80, cy + 150 + (i * 41) % 110, 10, 8);
      bolt(x, cx - 190, cy - 190, .5, '#fde047'); bolt(x, cx + 200, cy - 160, .45, '#fff');
      x.save(); x.font = `900 46px ${FONT}`; x.fillStyle = '#fff'; x.strokeStyle = '#0b0f19'; x.lineWidth = 8; x.translate(cx - 150, cy + 160); x.rotate(-.2); x.strokeText('CRUNCH!', 0, 0); x.fillText('CRUNCH!', 0, 0); x.restore();
    } });
  const ad = mesh(new THREE.PlaneGeometry(.8, 1.66), new THREE.MeshStandardMaterial({ map: tex, roughness: .45, emissive: 0xffffff, emissiveMap: tex, emissiveIntensity: .35 }), vendG, 0, .92, -.352, false); ad.rotation.y = Math.PI;
}
const SODA_AT = [-2.72, 1.68];

/* ---------- vending for real: pay (bill + quarters), key in the code or press the drink, it drops, bend down, push the flap, take it ----------
   Dynamic parts live in their own group that copies the machine's transform (flatten() merges everything inside vendG/sodaG). */

/* ---------- eating = the snack really touches the mouth: the arm (IK) brings it up until its end meets the lips, holds for the bite,
   lowers it to the chest while chewing. Items say how to hold them: userData.bite = { axis: 'y'|'z', L: half length along that axis } ---------- */
const BITE = { W: { on: false, k: 0, t0: 0, up: 0 }, I: { on: false, k: 0, t0: 0, up: 0 } }, _bm = new THREE.Vector3(), _bh = new THREE.Vector3(), _bf = new THREE.Vector3(), _bd = new THREE.Vector3(), _bq = new THREE.Quaternion(), _bq2 = new THREE.Quaternion(), _bY = new THREE.Vector3(0, 1, 0), _bZ = new THREE.Vector3(0, 0, 1);
function biteAim(B, item, mouthObj, yaw, ik, t) {
  mouthObj.getWorldPosition(_bm); _bf.set(Math.sin(yaw), 0, Math.cos(yaw));
  const L = item.userData.bite.L, ph = ((t - B.t0) / 2.4) % 1;
  B.up = ph < .3 ? ease(ph / .3) : ph < .58 ? 1 : 1 - ease((ph - .58) / .42);
  _bh.copy(_bm).addScaledVector(_bf, .27); _bh.y -= .3;                       // resting in front of the chest
  _bd.copy(_bm).addScaledVector(_bf, .03 + L); _bd.y -= .02;                  // the hand, one snack-length in front of the lips
  ik.target.lerpVectors(_bh, _bd, B.up);
}
function biteItem(B, item, hand, mouthObj) { // the snack sits between the fingers and the mouth, its end pointing at the lips
  hand.getWorldPosition(_bh); mouthObj.getWorldPosition(_bm); _bd.subVectors(_bm, _bh); const dist = _bd.length(); _bd.normalize();
  const L = item.userData.bite.L; item.position.copy(_bh).addScaledVector(_bd, clamp(dist - L, .02, .05));
  _bq.setFromUnitVectors(item.userData.bite.axis === 'z' ? _bZ : _bY, _bd); item.quaternion.slerp(_bq, B.k);
}

/* drinking = the rim on the lips: the can (or cup) tilts toward his face, its top edge resting on the mouth, his right hand on its side.
   Items say how: userData.sip = { h: half height, r: radius } */
const SIP = { on: false, k: 0, t0: 0, item: null }, _sr = new THREE.Vector3(), _sa = new THREE.Vector3();
function sipAim(item, t) {
  const { h, r } = item.userData.sip, u = ((t - SIP.t0) / 2.4) % 1, phi = .55 + .75 * (.5 - .5 * Math.cos(u * TAU)); // tip up, sip, ease back
  mouth.getWorldPosition(_bm); _bf.set(Math.sin(W.yaw), 0, Math.cos(W.yaw)); _sr.set(-Math.cos(W.yaw), 0, Math.sin(W.yaw));
  _sa.set(0, Math.cos(phi), 0).addScaledVector(_bf, -Math.sin(phi)).normalize(); SIP.ax = _sa;
  _bd.copy(_bm).addScaledVector(_bf, r * .75).addScaledVector(_sa, -h);      // can centre: its top edge on the lips
  wIK.target.copy(_bd).addScaledVector(_sr, r + .012);                        // the hand holds its side
}
function sipItem(item) {
  const { r } = item.userData.sip; W.R.hand.getWorldPosition(_bh); _sr.set(-Math.cos(W.yaw), 0, Math.sin(W.yaw));
  item.position.copy(_bh).addScaledVector(_sr, -(r + .012)); _bq.setFromUnitVectors(_bY, SIP.ax || _bY); item.quaternion.slerp(_bq, SIP.k);
}
const VZ = .37;
function vmMake(g, o) {
  const x = new THREE.Group(); scene.add(x); x.position.copy(g.position); x.rotation.copy(g.rotation);
  const chrome = M(0xd4d4d8, { metalness: .85, roughness: .22 }), blk = M(0x05070c, { roughness: .6 });
  const [cx, cy] = o.panel;
  mesh(new THREE.BoxGeometry(.2, .17, .008), chrome, x, cx, cy, VZ, false);
  mesh(new THREE.PlaneGeometry(.188, .158), new THREE.MeshBasicMaterial({ toneMapped: false, map: canvasTex(188, 158, (c, w, h) => {
    c.fillStyle = '#111827'; c.beginPath(); c.roundRect(0, 0, w, h, 10); c.fill(); c.textAlign = 'center'; c.textBaseline = 'middle';
    c.fillStyle = '#fde047'; c.font = '800 13px ' + FONT; c.fillText('COINS', 154, 14); c.fillStyle = '#e5e7eb'; c.font = '700 11px ' + FONT; c.fillText('25¢ · 100₩', 152, 68);
    c.fillStyle = '#fca5a5'; c.font = '800 10px ' + FONT; c.fillText('RETURN', 54, 68);
    c.fillStyle = '#86efac'; c.font = '800 13px ' + FONT; c.fillText('▼ BILLS ▼', w / 2, 96);
    for (let i = 0; i < 3; i++) { c.fillStyle = ['#16a34a', '#22c55e', '#15803d'][i]; c.fillRect(22 + i * 54, 140, 36, 14); c.fillStyle = '#dcfce7'; c.font = '800 10px ' + FONT; c.fillText(['$1', '$5', '$10'][i], 40 + i * 54, 148); } }) }), x, cx, cy, VZ + .0045, false);
  // bill acceptor: black mouth, slot, green lip that glows while it pulls a bill in
  const bY = cy - .045, cX = cx + .055, cY = cy + .042;
  mesh(new THREE.BoxGeometry(.14, .042, .016), blk, x, cx, bY, VZ + .012, false);
  mesh(new THREE.BoxGeometry(.115, .006, .004), M(0x000000, { roughness: 1 }), x, cx, bY + .005, VZ + .0205, false);
  const ledM = E(0x22c55e, .5); mesh(new THREE.BoxGeometry(.115, .004, .004), ledM, x, cx, bY - .008, VZ + .0205, false);
  // coin slot in a round chrome escutcheon, coin-return button
  mesh(new THREE.CylinderGeometry(.021, .021, .01, 24), chrome, x, cX, cY, VZ + .01, false).rotation.x = Math.PI / 2;
  mesh(new THREE.BoxGeometry(.005, .026, .004), M(0x000000), x, cX, cY, VZ + .016, false);
  mesh(new THREE.CylinderGeometry(.011, .011, .01, 16), M(0xdc2626, { roughness: .4 }), x, cx - .045, cY, VZ + .01, false).rotation.x = Math.PI / 2;
  // live display
  const cv = document.createElement('canvas'); cv.width = 192; cv.height = 64; const cc = cv.getContext('2d'), lt = new THREE.CanvasTexture(cv); lt.colorSpace = THREE.SRGBColorSpace;
  mesh(new THREE.PlaneGeometry(.17, .056), new THREE.MeshBasicMaterial({ map: lt, toneMapped: false }), x, o.lcd[0], o.lcd[1], o.lcdZ, false);
  function lcd(a, b = '') { cc.fillStyle = '#052e16'; cc.fillRect(0, 0, 192, 64); cc.fillStyle = '#4ade80'; cc.textAlign = 'center'; cc.textBaseline = 'middle';
    cc.font = '800 30px ui-monospace,monospace'; cc.fillText(a, 96, b ? 24 : 33, 184); if (b) { cc.font = '700 15px ui-monospace,monospace'; cc.fillStyle = '#86efac'; cc.fillText(b, 96, 50, 184); } lt.needsUpdate = true; }
  lcd(...o.idle);
  // pickup flap: hinged on its top edge, swings in when pushed
  const flap = new THREE.Group(); x.add(flap); flap.position.set(o.bin[0], o.bin[1] + .075, VZ - .004);
  mesh(new THREE.BoxGeometry(.48, .15, .006), M(0x4b5563, { roughness: .3, metalness: .5 }), flap, 0, -.075, 0, false);
  mesh(new THREE.PlaneGeometry(.18, .036), new THREE.MeshBasicMaterial({ toneMapped: false, map: canvasTex(180, 36, (c, w, h) => { c.fillStyle = '#4b5563'; c.fillRect(0, 0, w, h); c.fillStyle = '#fff'; c.font = '900 24px ' + FONT; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('PUSH', w / 2, h / 2 + 1); }) }), flap, 0, -.075, .0035, false);
  // a press shows as a short glow on the key / button
  const flash = mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ color: 0xfff7cc, transparent: true, opacity: 0, toneMapped: false, depthWrite: false }), x, 0, 0, 0, false);
  // money: a (fake) dollar bill and a quarter
  const bill = mesh(new THREE.PlaneGeometry(.12, .052), new THREE.MeshStandardMaterial({ side: THREE.DoubleSide, roughness: .9, map: canvasTex(240, 104, (c, w, h) => { c.fillStyle = '#bbd8b0'; c.fillRect(0, 0, w, h); c.strokeStyle = '#2f6b3a'; c.lineWidth = 6; c.strokeRect(6, 6, w - 12, h - 12);
    c.fillStyle = '#2f6b3a'; c.font = '900 40px ' + FONT; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('1', 30, 30); c.fillText('1', w - 30, h - 28); c.beginPath(); c.ellipse(w / 2, h / 2, 30, 36, 0, 0, Math.PI * 2); c.stroke(); c.font = '800 14px ' + FONT; c.fillText('OFFICE BUCK', w / 2, h - 18); }) }), x, 0, 0, 0, false);
  const coin = mesh(new THREE.CylinderGeometry(.012, .012, .0028, 20), M(0xcbd5e1, { metalness: .9, roughness: .25 }), x, 0, 0, 0, false);
  bill.visible = coin.visible = false;
  return { x, g, lcd, flap, flash, bill, coin, ledM, bill0: [cx, bY], coin0: [cX, cY], o,
    pt: (lx, ly, lz) => x.localToWorld(new THREE.Vector3(lx, ly, lz)),
    press(px, py, z, w, h) { flash.position.set(px, py, z); flash.scale.set(w, h, 1); flash.material.opacity = .85; step(.35, u => flash.material.opacity = .85 * (1 - u)); } };
}
const VMS = {
  snack: vmMake(vendG, { panel: [.305, 1.2], lcd: [.305, 1.56], lcdZ: .3585, bin: [-.1, .31], idle: ['$1.00-1.75', 'SELECT A1-E5'], pay: [-2.76, .58], binAt: [-2.6, .92] }),
  soda: vmMake(sodaG, { panel: [.3, .51], lcd: [.3, .652], lcdZ: .3585, bin: [-.1, .31], idle: ['$1.50', 'ICE COLD'], pay: [-2.76, 1.56], binAt: [-2.6, 1.9] }),
};
const SNACK_KEYS = ['A', 'B', 'C', 'D', 'E', '1', '2', '3', '4', '5', '*', '#'];
const keyAt = ch => { const i = SNACK_KEYS.indexOf(ch); return [.245 + (i % 3) * .06, 1.45 - Math.floor(i / 3) * .042]; };
// who is at the machine: the worker or the intern, behind one small interface (their own IK, poses, walk, speech, held item)
const VA = {
  W: { k: 'W', ik: wIK, walk: p => walk(p), face: y => W.yawT = y, pose: v => W.arms = v, say: (t, d) => say(t, d), hold: o => heldR = o, hand: () => W.R.hand, head: () => W.head, carry: 'mug', shake: 'shake' },
  I: { k: 'I', get ik() { return iIK; }, walk: p => walkI(p), face: y => intern.yawT = y, pose: v => intern.pose = v, say: (t, d) => sayI(t, d), hold: o => heldI = o, hand: () => I.R.hand, head: () => I.head, carry: 'can', shake: 'push' },
};
const vmHolds = new Set(); // a bill or coin riding in someone's hand, in its machine's frame
function vmHoldTick(who) { for (const h of vmHolds) if (h.a.k === who) { h.a.hand().getWorldPosition(_wv2); h.vm.x.worldToLocal(_wv2); h.o.position.set(_wv2.x + h.off[0], _wv2.y + h.off[1], _wv2.z + h.off[2]); } }
const ikOn = a => { if (a.k === 'I') { iIK.mode = 'reach'; iIK.item = null; } };
async function aReach(a, v, dur = .45) { ikOn(a); a.ik.target.copy(v); const k0 = a.ik.k; await step(dur, u => a.ik.k = lerp(k0, 1, ease(u))); a.ik.k = 1; }
async function aDrop(a, dur = .35) { const k0 = a.ik.k; await step(dur, u => a.ik.k = k0 * (1 - ease(u))); a.ik.k = 0; }
async function aGlide(a, vm, p0, p1, dur) { await step(dur, u => a.ik.target.copy(vm.pt(lerp(p0[0], p1[0], u), lerp(p0[1], p1[1], u), lerp(p0[2], p1[2], u)))); }
const aFace = a => a.face(-Math.PI / 2);
async function vmPay(a, vm, price) {
  const bills = Math.floor(price + 1e-6), coins = Math.round((price - bills) / .25); let paid = 0;
  vm.lcd('$' + price.toFixed(2), 'INSERT MONEY'); await wait(.3);
  const [bx, by] = vm.bill0, [kx, ky] = vm.coin0;
  for (let i = 0; i < bills; i++) {
    if (a.ik.k > 0) await aDrop(a, .3);
    a.pose('wallet'); await wait(.45); vm.bill.rotation.set(-Math.PI / 2, 0, 0); vm.bill.visible = true; const h = { a, o: vm.bill, vm, off: [0, .004, -.042] }; vmHolds.add(h); if (alarmOn()) noise(.2, 3000, 1500, .03); await wait(.15); a.pose(null);
    await aReach(a, vm.pt(bx, by + .002, VZ + .09), .55); vmHolds.delete(h); vm.bill.position.set(bx, by + .006, VZ + .045);
    vm.ledM.emissiveIntensity = 2.2; if (alarmOn()) noise(.8, 140, 110, .07);
    await step(.85, u => { vm.bill.position.z = lerp(VZ + .045, VZ - .06, ease(u)); if (u < .35) a.ik.target.copy(vm.pt(bx, by + .002, VZ + .09 - .03 * u / .35)); });
    vm.bill.visible = false; vm.ledM.emissiveIntensity = .5; paid += 1; vm.lcd('$' + paid.toFixed(2), paid < price ? '/ $' + price.toFixed(2) : 'MAKE SELECTION');
  }
  for (let i = 0; i < coins; i++) {
    await aDrop(a, .3); a.pose('wallet'); await wait(.35); vm.coin.rotation.set(0, 0, Math.PI / 2); vm.coin.visible = true; const h = { a, o: vm.coin, vm, off: [0, .006, -.03] }; vmHolds.add(h); await wait(.12); a.pose(null);
    await aReach(a, vm.pt(kx, ky - .004, VZ + .07), .45); vmHolds.delete(h); vm.coin.position.set(kx, ky, VZ + .04);
    await step(.22, u => vm.coin.position.z = lerp(VZ + .04, VZ - .02, u)); vm.coin.visible = false;
    if (alarmOn()) { beep(2600, .05, .03, 'triangle'); beep(1900, .06, .025, 'triangle', .07); beep(1500, .08, .02, 'triangle', .16); }
    paid += .25; vm.lcd('$' + paid.toFixed(2), paid < price - 1e-6 ? '/ $' + price.toFixed(2) : 'MAKE SELECTION');
  }
}
async function vmPush(a, vm, px, py, zf, w, h) { // fingertip just touches the key; the hand never goes past the panel
  const out = [px, py - .006, zf + .065], inn = [px, py - .006, zf + .045];
  if (a.ik.k < .99) await aReach(a, vm.pt(...out), .4); else { const c = vm.x.worldToLocal(a.ik.target.clone()); await aGlide(a, vm, [c.x, c.y, c.z], out, .3); }
  await aGlide(a, vm, out, inn, .1); vm.press(px, py, zf + .0015, w, h); if (alarmOn()) beep(1500, .06, .035, 'square'); await aGlide(a, vm, inn, out, .12); await wait(.12);
}
async function vmGrab(a, vm, item, lp) { // to the bin, squat, push the flap, take it out
  await a.walk([vm.o.binAt]); aFace(a); await wait(.3);
  a.pose('crouch'); await wait(.6);
  const fx = lp[0], p0 = [fx, .31, VZ + .07], p1 = [fx, .29, VZ + .02]; // the hand stops at the opening: the flap swings in, it doesn't go through the cabinet
  await aReach(a, vm.pt(...p0), .45);
  await step(.4, u => { const e = ease(u); vm.flap.rotation.x = 1.15 * e; a.ik.target.copy(vm.pt(lerp(p0[0], p1[0], e), lerp(p0[1], p1[1], e), lerp(p0[2], p1[2], e))); });
  const s0 = item.position.clone(), hp = new THREE.Vector3(); a.hand().getWorldPosition(hp); await step(.15, u => item.position.lerpVectors(s0, hp, u)); // it comes to the fingers
  a.hold(item); item.visible = true;
  await step(.45, u => { const e = ease(u); a.ik.target.copy(vm.pt(lerp(p1[0], p0[0], e), lerp(p1[1], p0[1] + .03, e), lerp(p1[2], p0[2] + .05, e))); vm.flap.rotation.x = 1.15 * (1 - Math.max(0, (u - .55) / .45)); });
  vm.flap.rotation.x = 0; if (alarmOn()) noise(.08, 700, 300, .05);
  await aDrop(a, .35); a.pose(a.carry); await wait(.25);
  await a.walk([[vm.o.binAt[0] + .42, vm.o.binAt[1]]]); aFace(a); await wait(.2); /* a step back before eating or drinking: no elbow in the machine */
}
// one person per machine: the second one waits a step back until it's free
async function vmTurn(a, vm) {
  if (!vm.busy) { vm.busy = a.k; return; }
  await a.walk([[vm.o.pay[0] + .75, vm.o.pay[1] + .2]]); aFace(a);
  for (let k = 0; k < 120 && vm.busy; k++) await wait(.5);
  vm.busy = a.k;
}
const vmDone = (a, vm) => { if (vm.busy === a.k) vm.busy = null; if (a.k === 'I') { iIK.k = 0; iIK.mode = null; } else wIK.k = 0; vmHolds.forEach(h => h.a === a && vmHolds.delete(h)); };
// snack: pay, key the code, the snack turns off its coil and drops behind the glass into the bin
async function vmSnack(stuck, itemOv, pick, a = VA.W) {
  const vm = VMS.snack, r = pick ? pick[0] : Math.floor(Math.random() * 5), c = pick ? pick[1] : Math.floor(Math.random() * 5), code = 'ABCDE'[r] + (c + 1), price = 1 + ((r * 5 + c) % 4) * .25, word = WRAP[r][c][0];
  const src = shelf[r * 5 + c], item = itemOv || new THREE.Mesh(src.geometry, src.material);
  await vmTurn(a, vm);
  try {
    await a.walk([vm.o.pay]); aFace(a); await wait(.35);
    a.say(one([code + '번… 너로 정했다 👉', '오늘은 ' + word + '. ' + code + '!', '음… ' + code + ' 가자']), 1.4); await wait(.6);
    await vmPay(a, vm, price);
    let typed = '';
    for (const ch of code) { const [px, py] = keyAt(ch); await vmPush(a, vm, px, py, .362, .046, .034); typed += ch; vm.lcd(typed, typed.length < 2 ? 'SELECT' : '$' + price.toFixed(2) + ' ✓'); }
    await aDrop(a, .35); vm.lcd('VENDING…'); if (alarmOn()) noise(1.2, 120, 90, .06);
    if (!itemOv) { scene.add(item); item.userData.bite = { axis: 'y', L: ROWGEO[r][1] / 2 }; } item.visible = true; item.castShadow = true;
    const s0 = src.position.clone(), put = (lx, ly, lz, rz) => { item.position.copy(vm.pt(lx, ly, lz)); item.rotation.set(0, vendG.rotation.y, rz); };
    await step(1.2 * (stuck ? .6 : 1), u => put(s0.x, s0.y, lerp(s0.z, stuck ? .23 : .27, u), Math.sin(u * TAU * 2) * .03));
    if (stuck) { a.say('어…? 걸렸다 😱', 1.3); await wait(1.0); a.pose(a.shake); a.say(a.k === 'I' ? '앗 제 과자…!! 😭' : '으아아 내 과자!! 💢', 1.5); const v0 = vendG.position.clone();
      await step(1.4, u => { vendG.position.x = v0.x + Math.sin(u * 60) * .025 * (1 - u); vm.x.position.copy(vendG.position); put(s0.x, s0.y, .23 + .04 * u, Math.sin(u * 50) * .1); }); vendG.position.copy(v0); vm.x.position.copy(v0); a.pose(null); }
    const end = [lerp(s0.x, -.1, .5), .26, .26];
    await step(.5, u => put(lerp(s0.x, end[0], u), lerp(s0.y, end[1], u * u), lerp(.27, end[2], u), u * 2.6)); sfx.thunk(); vm.lcd('THANK YOU', 'TAKE ITEM ↓');
    await wait(.35); await vmGrab(a, vm, item, end);
  } finally { vmDone(a, vm); }
  setTimeout(() => vm.lcd(...vm.o.idle), 2500);
  return { item, word, code };
}
// soda: pay, press the drink's button, the can tumbles into the bin
async function vmSoda(picks, items, a = VA.W) {
  const vm = VMS.soda, price = 1.5 * picks.length;
  await vmTurn(a, vm);
  try {
    await a.walk([vm.o.pay]); aFace(a); await wait(.35);
    a.say(one([SODA[picks[0]][0] + '! 너로 정했다 🥤', '오늘은 ' + SODA[picks[0]][0] + ' 땡긴다', '음… ' + SODA[picks[0]][0] + ' 가자 🥤']), 1.4); await wait(.5);
    await vmPay(a, vm, price);
    for (const i of picks) { await vmPush(a, vm, .3, 1.62 - i * .17, .367, .17, .12); vm.lcd(SODA[i][0], 'VENDING…'); await wait(.25);
      if (alarmOn()) noise(.6, 600, 150, .12); await wait(.45); sfx.thunk(); await wait(.2); }
    await aDrop(a, .3); vm.lcd('THANK YOU', 'TAKE DRINK ↓');
    const end = [-.12, .26, .26]; items.forEach((it, k) => { it.userData.vm = true; it.visible = true; it.position.copy(vm.pt(end[0] + k * .08, end[1], end[2])); it.rotation.set(Math.PI / 2, 0, 0); });
    await vmGrab(a, vm, items[0], end);
  } finally { items.forEach(it => { it.rotation.set(0, 0, 0); it.userData.vm = false; }); vmDone(a, vm); }
  setTimeout(() => vm.lcd(...vm.o.idle), 2500);
}

const can = new THREE.Group(); scene.add(can); can.visible = false; can.userData.sip = { h: .066, r: .033 };
const canM = M(0xdc2626, { roughness: .3, metalness: .5 });
mesh(new THREE.CylinderGeometry(.033, .033, .12, 16), canM, can, 0, 0, 0); mesh(new THREE.CylinderGeometry(.03, .033, .012, 16), M(0xd1d5db, { metalness: .8, roughness: .2 }), can, 0, .066, 0);
// smartphone (held in both hands)
function makeSmart(caseC) { const g = new THREE.Group(); scene.add(g); g.visible = false;
  mesh(new THREE.BoxGeometry(.078, .155, .011), M(caseC, { roughness: .35 }), g, 0, 0, 0, false);
  const tex = canvasTex(96, 192, () => { }); g.userData.ctx = tex.image.getContext('2d'); g.userData.tex = tex; g.userData.app = 0; g.userData.t = Math.random() * 10;
  mesh(new THREE.PlaneGeometry(.07, .142), new THREE.MeshBasicMaterial({ map: tex, toneMapped: false }), g, 0, 0, .0062, false);
  return g; }
const smart = makeSmart(0x111827), smartI = makeSmart(0xf472b6);
const POSTS = ['#f472b6', '#60a5fa', '#fbbf24', '#34d399', '#a78bfa', '#fb923c'];
function cat(x, cx, cy, r, t) { x.fillStyle = '#f59e0b'; x.beginPath(); x.arc(cx, cy, r, 0, TAU); x.fill(); x.beginPath(); x.moveTo(cx - r * .9, cy - r * .3); x.lineTo(cx - r * .7, cy - r * 1.3); x.lineTo(cx - r * .2, cy - r * .85); x.fill(); x.beginPath(); x.moveTo(cx + r * .9, cy - r * .3); x.lineTo(cx + r * .7, cy - r * 1.3); x.lineTo(cx + r * .2, cy - r * .85); x.fill();
  x.fillStyle = '#111'; const bl = (t % 3) < .15 ? .15 : 1; x.beginPath(); x.ellipse(cx - r * .35, cy - r * .1, r * .1, r * .14 * bl, 0, 0, TAU); x.ellipse(cx + r * .35, cy - r * .1, r * .1, r * .14 * bl, 0, 0, TAU); x.fill();
  x.fillStyle = '#f472b6'; x.beginPath(); x.arc(cx, cy + r * .15, r * .09, 0, TAU); x.fill(); x.strokeStyle = '#111'; x.lineWidth = 1.5; x.beginPath(); x.arc(cx - r * .12, cy + r * .28, r * .12, 0, Math.PI); x.arc(cx + r * .12, cy + r * .28, r * .12, 0, Math.PI); x.stroke(); }
function drawPhone(g, dt) { const u = g.userData; u.t += dt; const x = u.ctx, w = 96, h = 192, t = u.t; if (u.game) { gameScr(x, w, h, t); u.tex.needsUpdate = true; return; } if ((u.app = Math.floor(t / 6) % 3) < 0) return;
  if (u.app === 0) { // feed: posts scroll up
    x.fillStyle = '#fff'; x.fillRect(0, 0, w, h); const off = (t * 22) % 112;
    for (let i = 0; i < 3; i++) { const y = 22 + i * 112 - off; x.fillStyle = '#e5e7eb'; x.beginPath(); x.arc(10, y + 6, 5, 0, TAU); x.fill(); x.fillStyle = '#111'; x.fillRect(19, y + 3, 30, 5);
      const c = POSTS[(i + Math.floor(t * 22 / 112)) % POSTS.length]; x.fillStyle = c; x.fillRect(0, y + 14, w, 72); if ((i + Math.floor(t * 22 / 112)) % 3 === 1) cat(x, w / 2, y + 52, 20, t);
      x.fillStyle = '#ef4444'; x.font = '16px sans-serif'; x.fillText('♥', 4, y + 102); x.fillStyle = '#111'; x.fillText('💬', 22, y + 102); }
    x.fillStyle = '#fff'; x.fillRect(0, 0, w, 18); const gr = x.createLinearGradient(0, 0, w, 0); gr.addColorStop(0, '#f59e0b'); gr.addColorStop(.5, '#ec4899'); gr.addColorStop(1, '#8b5cf6'); x.fillStyle = gr; x.font = 'italic 900 13px serif'; x.fillText('Instaglam', 5, 14); }
  else if (u.app === 1) { // short-form video: a dancing blob, hearts floating up
    const gr = x.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, '#1e1b4b'); gr.addColorStop(1, '#be185d'); x.fillStyle = gr; x.fillRect(0, 0, w, h);
    const b = Math.sin(t * 8); x.fillStyle = '#fde047'; x.beginPath(); x.ellipse(w / 2 + b * 8, 96 + Math.abs(b) * -10, 22, 28 - Math.abs(b) * 4, b * .3, 0, TAU); x.fill();
    x.fillStyle = '#111'; x.beginPath(); x.arc(w / 2 + b * 8 - 8, 88, 3, 0, TAU); x.arc(w / 2 + b * 8 + 8, 88, 3, 0, TAU); x.fill();
    x.fillStyle = '#ef4444'; x.font = '14px sans-serif'; for (let i = 0; i < 5; i++) { const k = (t * .7 + i / 5) % 1; x.globalAlpha = 1 - k; x.fillText('♥', 74 + Math.sin(k * 9 + i) * 6, 170 - k * 120); } x.globalAlpha = 1;
    x.fillStyle = '#fff'; x.font = '800 10px sans-serif'; x.fillText('Reels', 6, 14); x.fillText('♥ 12.4K', 58, 186); x.fillRect(0, h - 3, w * ((t % 6) / 6), 3); }
  else { // video site: a funny cat clip, title, progress
    x.fillStyle = '#0f0f0f'; x.fillRect(0, 0, w, h); x.fillStyle = '#ff0000'; x.fillRect(4, 4, 16, 11); x.fillStyle = '#fff'; x.beginPath(); x.moveTo(10, 6.5); x.lineTo(16, 9.5); x.lineTo(10, 12.5); x.fill(); x.font = '800 9px sans-serif'; x.fillText('TubeYou', 23, 13);
    x.fillStyle = '#7dd3fc'; x.fillRect(0, 22, w, 56); x.fillStyle = '#a3e635'; x.fillRect(0, 66, w, 12); const jump = Math.max(0, Math.sin(t * 3)) * 14; cat(x, 30 + (t * 14) % 40, 54 - jump, 13, t);
    x.fillStyle = '#ef4444'; x.fillRect(0, 78, w * ((t % 6) / 6), 2); x.fillStyle = '#fff'; x.font = '700 8px sans-serif'; x.fillText('고양이 점프 실패 모음 😹', 4, 92); x.fillStyle = '#9ca3af'; x.fillText('조회수 380만회', 4, 103);
    for (let i = 0; i < 3; i++) { x.fillStyle = POSTS[i + 2]; x.fillRect(4, 112 + i * 26, 34, 20); x.fillStyle = '#d1d5db'; x.fillRect(42, 114 + i * 26, 46, 4); x.fillRect(42, 122 + i * 26, 30, 4); } }
  u.tex.needsUpdate = true; }
const _sx = new THREE.Vector3(), _sy = new THREE.Vector3(), _sz = new THREE.Vector3(), _sm = new THREE.Matrix4();
function holdSmart(g, L, R, head, dt) { // gripped by both hands on its long edges, screen tilted toward the eyes
  L.getWorldPosition(tmp); R.getWorldPosition(tmp2); g.position.copy(tmp).add(tmp2).multiplyScalar(.5); head.localToWorld(tmp3.set(0, .2, .1));
  _sz.subVectors(tmp3, g.position).normalize(); _sx.subVectors(tmp2, tmp); _sx.addScaledVector(_sz, -_sx.dot(_sz)).normalize(); _sy.crossVectors(_sz, _sx);
  g.quaternion.setFromRotationMatrix(_sm.makeBasis(_sx, _sy, _sz)); g.visible = true; if ((g.userData.fr = (g.userData.fr || 0) + dt) > .1) { drawPhone(g, g.userData.fr); g.userData.fr = 0; } }

// microwave meals on the real clock: heat 20 min, eat 40 min (8–9, 12–13, 18–19)
const meal = { force: null, key: '', stage: 'none', on: false, hour: 12, running: false };
function mealPhase() {
  if (meal.force) return meal.force;
  const d = new Date(), h = d.getHours();
  if (h !== 8 && h !== 12 && h !== 18) return null;
  return d.getMinutes() < 20 ? 'heat' : 'eat';
}
const heatLeft = () => { if (meal.force) return 20 * 60 - Math.floor((performance.now() - (meal.t0 || 0)) / 1000) % 1200; const d = new Date(); return Math.max(0, (19 - d.getMinutes()) * 60 + (59 - d.getSeconds())); };
const qBreak = () => queue.length > 0 || !scrollEl.hidden;
async function holdFor(sec) { let s = 0; while (s < sec) { if (qBreak()) return false; await wait(.25); s += .25; } return true; }
async function mealRun() {
  meal.on = true; away = true; idleVar = 'type'; idleT = 0; meal.t0 = meal.t0 || performance.now();
  const hr = meal.force ? (meal.hour || 12) : new Date().getHours(), food = FOODS[hr] || FOODS[12];
  foodA.material.color.set(food[1]); foodB.material.color.set(food[2]);
  const key = A.today() + '-' + hr; if (meal.key !== key) { meal.key = key; meal.stage = 'none'; }
  try {
    const seated = meal.stage === 'table' && W.state === 'sit' && Math.hypot(W.x - TABLE_SEAT[0], W.z - TABLE_SEAT[1]) < .3;
    if (!seated) { W.state = 'stand'; await wait(.5); }
    if (meal.stage === 'none' || meal.stage === 'in') {
      say(meal.stage === 'in' ? '아 맞다, 밥 데우던 중이었지 🍱' : { 8: '아침은 먹고 일해야지… 🍙', 12: '점심시간이다!! 🍱', 18: '저녁… 오늘도 회사 밥이네 🍛' }[hr] || '밥 먹자! 🍱', 1.8);
      await walk([HUB, BREAK_WP, COFFEE_AT]); W.yawT = -Math.PI / 2; await wait(.3);
      if (meal.stage === 'none') { // pop the tray in
        W.arms = 'stoop'; await step(.4, u => mwDoor.rotation.y = -1.6 * ease(u));
        bento.visible = true; wFood = 1; meal.portion = 1; turn.add(bento); bento.position.set(0, .006, 0); bento.rotation.set(0, 0, 0);
        await step(.35, u => mwDoor.rotation.y = -1.6 * (1 - ease(u))); sfx.pop();
        if (alarmOn()) for (let i = 0; i < 4; i++) beep(1900, .05, .03, 'square', i * .12);
        meal.stage = 'in'; W.arms = null; say(`${food[0]} 데우는 중… ⏲️`, 1.6); await wait(1.2);
      }
      meal.running = true;
      const HEAT_LINES = [['phone', '기다리는 동안 폰이나… 📱'], ['peek', '빙글빙글~ 언제 다 돼… 🌀'], ['phone', '(쇼츠 하나만 더…)'], ['stand', '배고파서 손이 떨린다 🤤'], ['peek', '아직 가운데가 차갑겠지…'], ['phone', '메뉴 리뷰나 볼까 ⭐'], ['stand', '전자레인지 앞이 제일 평화롭다 😌']];
      let n = 0;
      while (mealPhase() === 'heat') {
        const [act, ln] = HEAT_LINES[n++ % HEAT_LINES.length];
        if (intern.here && n % 4 === 3) { say('인턴! 밥은 먹었어? 🍚', 1.6); setTimeout(() => intern.here && !intern.gone && sayI(['아직요… 일이 너무 많아서요 (거짓말)', '편의점 다녀왔어요! 🍜', '다이어트 중입니다… 🥲'][n % 3], 2), 1400); }
        else say(ln, 1.8);
        W.arms = act === 'phone' ? 'phone' : act === 'peek' ? 'stoop' : null; W.smart = act === 'phone';
        if (!(await holdFor(act === 'phone' ? 9 : 6))) { W.smart = false; return; }
      }
      meal.running = false; W.smart = false; W.arms = null;
      if (alarmOn()) for (let i = 0; i < 3; i++) beep(1568, .18, .05, 'sine', i * .35);
      say('띵! 다 됐다 🔔', 1.2); await wait(.6);
      W.arms = 'stoop'; await step(.4, u => mwDoor.rotation.y = -1.6 * ease(u));
      turn.remove(bento); scene.add(bento); heldR = bento; meal.stage = 'hand'; W.arms = 'mug';
      await step(.3, u => mwDoor.rotation.y = -1.6 * (1 - ease(u))); say('앗 뜨거 🔥', 1.1); await wait(.4);
    }
    if (!mealPhase()) return;
    if (meal.stage === 'hand' || meal.stage === 'table') {
      if (!(meal.stage === 'table' && Math.hypot(W.x - TABLE_SEAT[0], W.z - TABLE_SEAT[1]) < .3)) { await walk(meal.stage === 'table' ? [HUB, BREAK_WP, COFFEE_AT, TABLE_SEAT] : [TABLE_SEAT]); W.yawT = Math.PI; await wait(.25); }
      else if (meal.resume) { meal.resume = false; say(['자, 다시 먹자 🍱', '어디까지 먹었더라… 🥄', '밥이 좀 식었네… 그래도 냠 😋'][Math.floor(Math.random() * 3)], 1.6); }
      if (meal.stage === 'hand') { heldR = null; bento.position.set(TABLE[0], .765, TABLE[1] + .2); bento.rotation.set(0, 0, 0); meal.stage = 'table'; }
      W.arms = null; W.state = 'sit'; W.sitAct = 'eat';
      if (intern.here && !intern.meal && !inter.on && intern.where === 'desk') internMeal();
      const EAT_LINES = [['eat', '잘 먹겠습니다 🙏'], ['eat', '냠냠… 역시 데운 밥이 최고 😋'], ['phone', '밥 먹을 땐 유튜브지 📱'], ['eat', '오늘 반찬 괜찮네?'], ['sigh', '오후 회의 생각하니 체할 것 같다… 😮‍💨'], ['eat', '천천히 먹자, 일은 안 도망가'], ['phone', '(먹방 보면서 먹방 중) 🍜'], ['sigh', '이 시간이 제일 행복해… 🥹']];
      let m = 0;
      while (mealPhase()) {
        const [act, ln] = EAT_LINES[m++ % EAT_LINES.length]; if (!intern.meal) say(ln, 2);
        W.sitAct = act === 'phone' ? 'eatphone' : act === 'sigh' ? 'sigh' : 'eat'; W.smart = act === 'phone';
        if (!(await holdFor(act === 'phone' ? 10 : 7))) return;
        if (wFood <= .06 && (meal.portion || 1) < 2 && mealPhase()) await secondHelping();
      }
      W.smart = false; W.sitAct = null; say('잘 먹었습니다! 🙏', 1.4); await wait(1);
      W.state = 'stand'; await wait(.4); heldR = bento; meal.stage = 'done'; W.arms = 'mug';
      await walk([COFFEE_AT, BREAK_WP, HUB]); heldR = null; bento.visible = false; say('(분리수거까지 완벽 ♻️)', 1.3); await wait(.5);
    }
  } catch (e) { console.error(e); }
  finally {
    W.smart = false; W.sitAct = null; meal.running = false;
    const toScroll = qBreak() && meal.stage === 'table' && mealPhase() && Math.hypot(W.x - TABLE_SEAT[0], W.z - TABLE_SEAT[1]) < .3;
    if (toScroll) { say(['앗, 두루마리다! 밥은 잠깐만… 🥄', '헉, 배달 왔다! 금방 먹으러 올게 🏃', '(숟가락 내려놓고) 일이 먼저지… 📜'][Math.floor(Math.random() * 3)], 1.6); meal.on = false; away = false; return; }
    if (Math.hypot(W.x - SEAT[0], W.z - SEAT[1]) > .05) { W.state = 'stand'; await wait(.3); W.arms = meal.stage === 'hand' ? 'mug' : null; await walk(Math.hypot(W.x - TABLE_SEAT[0], W.z - TABLE_SEAT[1]) < .3 ? [COFFEE_AT, BREAK_WP, HUB, SEAT] : [HUB, SEAT]); }
    if (meal.stage === 'hand') { heldR = null; bento.visible = false; meal.stage = 'none'; }
    W.yawT = Math.PI; await wait(.2); W.state = 'sit'; W.arms = null; idleVar = 'type'; idleT = 0;
    meal.on = false; away = false; errandT = Math.max(errandT, 40);
  }
}
let mwT = 0;
function mkSpoon() { const g = new THREE.Group(); scene.add(g); g.visible = false; const m = M(0xd1d5db, { metalness: .8, roughness: .25 });
  mesh(new THREE.BoxGeometry(.008, .12, .004), m, g, 0, 0, 0, false);
  const bowl = mesh(new THREE.SphereGeometry(.018, 12, 8), m, g, 0, .075, 0, false); bowl.scale.set(1, 1.3, .35);
  g.userData.rice = mesh(new THREE.SphereGeometry(.012, 8, 6), M(0xf8fafc, { roughness: .9 }), g, 0, .075, .007, false); return g; }
function mkFork() { const g = new THREE.Group(); scene.add(g); g.visible = false; const m = M(0xd1d5db, { metalness: .8, roughness: .25 });
  mesh(new THREE.BoxGeometry(.008, .11, .004), m, g, 0, 0, 0, false); mesh(new THREE.BoxGeometry(.02, .012, .004), m, g, 0, .058, 0, false);
  for (const x of [-.0075, 0, .0075]) mesh(new THREE.BoxGeometry(.0028, .032, .003), m, g, x, .079, 0, false); return g; }
const wSpoon = mkSpoon(), wFork = mkFork(), iSpoon = mkSpoon(), iFork = mkFork(); wSpoon.userData.bite = iSpoon.userData.bite = { axis: 'y', L: .085 };
let wFood = 1, iFood = 1;
const _ua = new THREE.Vector3(), _ub = new THREE.Vector3(), _uY = new THREE.Vector3(0, 1, 0);
function inHand(u, arm, out) { arm.el.getWorldPosition(_ua); arm.hand.getWorldPosition(_ub); _ua.subVectors(_ub, _ua).normalize(); u.position.copy(_ub).addScaledVector(_ua, out); u.quaternion.setFromUnitVectors(_uY, _ua); u.visible = true; }
function onTable(u, x, z, ax, az) { u.position.set(x, .764, z); u.quaternion.setFromUnitVectors(_uY, _ua.set(ax, 0, az).normalize()); u.visible = true; if (u.userData.rice) u.userData.rice.visible = false; }
const mealEnd = () => { if (meal.force) return Date.now() + 150e3; const d = new Date(); d.setMinutes(60, 0, 0); return d.getTime(); };
const eatRate = (f, k = .5) => (f - .04) / (Math.max(30, (mealEnd() - Date.now()) / 1000) * k);   // finish just before the meal hour ends (smaller k = sooner)
function setFood(box, f, y0, h) { box.scale.set(.55 + .45 * f, Math.max(.06, f), .55 + .45 * f); box.position.y = y0 - h / 2 + h * Math.max(.06, f) / 2; }
function cutleryTick(dt, t) {
  // the worker at the table with his bento
  const wAt = bento.visible && meal.stage === 'table' && W.state === 'sit' && Math.hypot(W.x - TABLE_SEAT[0], W.z - TABLE_SEAT[1]) < .3;
  if (wAt && W.sitAct === 'eat') { inHand(wSpoon, W.R, .035); if (BITE.W.k > 0 && BITE.W.item === wSpoon) biteItem(BITE.W, wSpoon, W.R.hand, mouth); /* bowl to the lips, not up the forearm */ inHand(wFork, W.L, .035); const ph = t * 2.3; wSpoon.userData.rice.visible = wFood > .08 && (BITE.W.item === wSpoon ? ((t - BITE.W.t0) / 2.4) % 1 < .42 : Math.sin(ph) > 0 && Math.cos(ph) > 0); wFood = Math.max(.04, wFood - dt * eatRate(wFood, (meal.portion || 1) < 2 ? .2 : .5)); }
  else if (wAt) { onTable(wSpoon, TABLE[0] + .14, TABLE[1] + .22, 0, -1); onTable(wFork, TABLE[0] + .175, TABLE[1] + .22, 0, -1); }
  else { wSpoon.visible = wFork.visible = false; }
  setFood(foodA, wFood, .05, .02); setFood(foodB, Math.min(1, wFood * 1.25), .05, .022);
  // the intern with her tray
  const iAt = tray2.visible && intern.atTable && intern.meal && !heldI;
  if (iAt && intern.pose === 'eat') { inHand(iSpoon, I.R, .035); if (BITE.I.k > 0 && BITE.I.item === iSpoon) biteItem(BITE.I, iSpoon, I.R.hand, I.mouth); inHand(iFork, I.L, .035); const ph = t * 2.6 + 1; iSpoon.userData.rice.visible = iFood > .08 && (BITE.I.item === iSpoon ? ((t - BITE.I.t0) / 2.4) % 1 < .42 : Math.sin(ph) > 0 && Math.cos(ph) > 0); iFood = Math.max(.04, iFood - dt * eatRate(iFood)); }
  else if (iAt) { onTable(iSpoon, TABLE[0] + .2, TABLE[1] + .1, 1, 0); onTable(iFork, TABLE[0] + .2, TABLE[1] + .13, 1, 0); }
  else { iSpoon.visible = iFork.visible = false; }
  setFood(tray2.children[1], iFood, .05, .022); setFood(tray2.children[2], Math.min(1, iFood * 1.3), .055, .024);
}
// he is always starving: the first bento never fills him up, so he heats a second one
async function secondHelping() {
  meal.portion = 2; W.smart = false; W.sitAct = null;
  say(['아직도 배고파… 😩', '이걸로는 어림도 없다… 🤤', '한 그릇 더!! 🍱'][Math.floor(Math.random() * 3)], 1.8); await wait(1.5);
  if (intern.atTable && intern.meal) { sayI(['선배님 또 드세요?! 😳', '와… 대식가시네요 👀', '그게 다 어디로 들어가요?! 😮'][Math.floor(Math.random() * 3)], 1.7); await wait(1.5); say(['아침을 굶었거든… 🥲', '머리를 많이 써서 그래 🧠', '한국인은 밥심이야 💪'][Math.floor(Math.random() * 3)], 1.7); await wait(1.3); }
  W.state = 'stand'; await wait(.4); heldR = bento; W.arms = 'mug'; meal.stage = 'hand';
  await walk([COFFEE_AT]); W.yawT = -Math.PI / 2; await wait(.3);
  W.arms = 'stoop'; await step(.4, u => mwDoor.rotation.y = -1.6 * ease(u));
  heldR = null; turn.add(bento); bento.position.set(0, .006, 0); bento.rotation.set(0, 0, 0); wFood = 1;
  await step(.35, u => mwDoor.rotation.y = -1.6 * (1 - ease(u))); sfx.pop(); if (alarmOn()) for (let i = 0; i < 4; i++) beep(1900, .05, .03, 'square', i * .12);
  W.arms = null; meal.reheat = true; say('두 번째 판 데우는 중… ⏲️ (꼬르륵)', 1.8); await wait(2.2);
  W.arms = 'phone'; W.smart = true; await wait(4); W.smart = false; W.arms = null; meal.reheat = false;
  if (alarmOn()) for (let i = 0; i < 3; i++) beep(1568, .18, .05, 'sine', i * .35);
  say('띵! 2차전 시작이다 🔔', 1.2); await wait(.5);
  W.arms = 'stoop'; await step(.4, u => mwDoor.rotation.y = -1.6 * ease(u)); turn.remove(bento); scene.add(bento); heldR = bento; W.arms = 'mug';
  await step(.3, u => mwDoor.rotation.y = -1.6 * (1 - ease(u))); say('앗 뜨거 🔥', 1.0);
  await walk([TABLE_SEAT]); W.yawT = Math.PI; await wait(.25);
  heldR = null; bento.position.set(TABLE[0], .765, TABLE[1] + .2); bento.rotation.set(0, 0, 0); meal.stage = 'table'; W.arms = null; W.state = 'sit'; W.sitAct = 'eat';
  say('잘 먹겠습니다… 두 번째로 🙏', 1.6); await wait(1.2);
}
function mealTick(dt, t) {
  cutleryTick(dt, t);
  const ph = mealPhase();
  if (ph && !meal.on && !away && !busy && !calling && !introOn && W.state === 'sit' && scrollEl.hidden && !queue.length && meal.stage !== 'done') mealRun();
  if (!ph && meal.stage === 'done') meal.stage = 'none';
  const on = (meal.running && ph === 'heat' && meal.stage === 'in') || intern.heating || meal.reheat;
  if (on) turn.rotation.y += dt * 1.6;
  mwInLight.emissiveIntensity = mwGlass.material.emissiveIntensity = on ? .9 + Math.sin(t * 9) * .05 : 0;
  if ((mwT -= dt) < 0) { mwT = .5; if (on) { const s = intern.heating ? Math.max(0, Math.ceil(intern.heatLeft)) : heatLeft(); drawLcd(`${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`, true); } else { const d = new Date(); drawLcd(`${d.getHours()}:${String(d.getMinutes()).padStart(2, '0')}`, false); } }
  const hot = bento.visible && (meal.stage === 'table' || meal.stage === 'hand');
  bentoSteam.forEach((s, i) => { const k = (t * .4 + i / 3) % 1; s.visible = hot; if (hot) { bento.getWorldPosition(tmp); s.position.set(tmp.x + Math.sin(t * 2 + i) * .03, tmp.y + .08 + k * .3, tmp.z); s.material.opacity = .3 * (1 - k); s.scale.setScalar(.6 + k * 1.5); } });
  if (W.smart) holdSmart(smart, W.L.hand, W.R.hand, W.head, dt); else smart.visible = false;
  if (intern.here && intern.pose === 'phone') holdSmart(smartI, I.L.hand, I.R.hand, I.head, dt); else smartI.visible = false;
  if (can.visible && heldR !== can && !can.userData.vm) can.visible = false;
}
async function sodaErrand() {
  const i = Math.floor(Math.random() * SODA.length); canM.color.set(SODA[i][1]);
  say(['탄산이 땡긴다… 🥤', '시원한 거 하나만! 🧊', '당 충전 + 카페인… 🥤'][Math.floor(Math.random() * 3)], 1.3); W.state = 'stand'; await wait(.5);
  await walk([HUB, BREAK_WP, SODA_AT]);
  await vmSoda([i], [can]); W.arms = 'mug'; await wait(.3); if (alarmOn()) noise(.35, 5000, 2500, .08); say('치익— 🥤', .9); await wait(.7);
  W.arms = 'drink'; await wait(1.4); W.arms = null; say(`캬~ ${SODA[i][0]} 최고 😆`, 1.3); await wait(.6); heldR = null; can.visible = false;
}

// the intern: sits a little away, mostly napping or doing anything but work
const INT_DESK = [3.15, .3], INT_SEAT = [3.15, 1.06], INT_STAND = [1.85, 1.38]; /* ~1.35 m from her chair: a colleague's distance, not leaning over her */ /* ~0.95 m from her chair: a colleague's polite desk-side distance */
const intern = { here: true, where: 'desk', state: 'sit', walking: false, ph: 0, meal: false, atTable: false, heating: false, heatLeft: 0, act: 'nap', actT: 4, x: INT_SEAT[0], z: INT_SEAT[1], yaw: Math.PI, yawT: Math.PI, pose: null, blink: 0, blinkT: 2 };
const bIntern = document.createElement('div'); bIntern.className = 'bub'; bIntern.id = 'bIntern'; bWork.parentNode.appendChild(bIntern);
let sayIT = 0; function sayI(txt, dur = 1.6) { sayIT = dur; bIntern.textContent = '🧑‍🎓 ' + txt; }
const intG = new THREE.Group(); scene.add(intG); intG.position.set(INT_DESK[0], 0, INT_DESK[1]);
{ const dw = M(0xd6c3a5, { roughness: .6 });
  mesh(new THREE.BoxGeometry(1.25, .05, .62), dw, intG, 0, .72, 0);
  for (const [x, z] of [[-.58, -.26], [.58, -.26], [-.58, .26], [.58, .26]]) mesh(new THREE.BoxGeometry(.04, .7, .04), metal, intG, x, .35, z);
  swapModel('models/desk_intern.glb', intG, intG.children.slice(0, 5), () => flatten(intG), true); // Blender desk with hairpin legs
  BP.lapB = mesh(new THREE.BoxGeometry(.36, .012, .25), M(0x9ca3af, { metalness: .6, roughness: .3 }), intG, 0, .752, .06);
  const lid = new THREE.Group(); intG.add(lid); lid.position.set(0, .755, -.065); lid.rotation.x = -.25;
  BP.lid = lid; BP.lapL = mesh(new THREE.BoxGeometry(.36, .24, .01), M(0x9ca3af, { metalness: .6, roughness: .3 }), lid, 0, .12, -.006);
  intern.scrTex = canvasTex(384, 252, () => { }); intern.scrCtx = intern.scrTex.image.getContext('2d'); intern.scrCtx.setTransform(1.5, 0, 0, 1.5, 0, 0);
  mesh(new THREE.PlaneGeometry(.33, .215), new THREE.MeshBasicMaterial({ map: intern.scrTex, toneMapped: false }), lid, 0, .12, .001, false);
  mesh(new THREE.BoxGeometry(.14, .2, .05), M(0xf97316, { roughness: .5 }), intG, .45, .845, .05).rotation.z = .2;
  BP.can = mesh(new THREE.CylinderGeometry(.03, .03, .13, 14), M(0x22c55e, { metalness: .5, roughness: .3 }), intG, -.42, .81, .12);
  BP.pot = mesh(new THREE.CylinderGeometry(.045, .04, .07, 12), M(0xb45309), intG, -.45, .78, -.18); BP.cac = mesh(new THREE.CapsuleGeometry(.025, .06, 4, 8), M(0x15803d), intG, -.45, .86, -.18);
  for (let i = 0; i < 3; i++) mesh(new THREE.BoxGeometry(.07, .003, .07), M([0xfde047, 0xf9a8d4, 0x93c5fd][i]), intG, .25 - i * .05, .748, .2 - i * .02, false).rotation.y = i * .4;
  mesh(new THREE.PlaneGeometry(.22, .06), new THREE.MeshBasicMaterial({ toneMapped: false, map: canvasTex(220, 60, (x, w, h) => { x.fillStyle = '#1f2937'; x.fillRect(0, 0, w, h); x.fillStyle = '#fde68a'; x.font = `800 30px ${FONT}`; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText('인턴', w / 2, h / 2 + 2); }) }), intG, 0, .705, .312, false);
}
const iChair = new THREE.Group(); scene.add(iChair); iChair.position.set(INT_SEAT[0], 0, INT_SEAT[1] + .12);
{ const pm = M(0x7c3aed, { roughness: .6 }); const seat = new THREE.Group(); iChair.add(seat); iChair.userData.seat = seat;
  mesh(new THREE.BoxGeometry(.5, .08, .48), pm, seat, 0, .47, 0); mesh(new THREE.BoxGeometry(.48, .58, .07), pm, seat, 0, .82, .24);
  mesh(new THREE.CylinderGeometry(.03, .03, .4, 8), metal, iChair, 0, .24, 0);
  for (let i = 0; i < 5; i++) { const a = i / 5 * TAU; mesh(new THREE.BoxGeometry(.04, .03, .3), metal, iChair, Math.sin(a) * .15, .04, Math.cos(a) * .15).rotation.y = a; }
  swapModel('models/ichair_top.glb', seat, seat.children.slice()); swapModel('models/wchair_base.glb', iChair, iChair.children.filter(o => o !== seat)); }
// the intern's body (same build as the worker, younger: hoodie, messy hair pulled back into a ponytail)
const I = { root: new THREE.Group() }; scene.add(I.root);
{ const hood = M(0xfbbf24, { roughness: .8 }), jeans = M(0x3b5b8a, { roughness: .8 }), hair2 = M(0x6b3f1d), sneak = M(0xf8fafc, { roughness: .5 }); I.mats = { hood, jeans };
  I.pelvis = new THREE.Group(); I.root.add(I.pelvis); mesh(new THREE.BoxGeometry(.34, .16, .21), jeans, I.pelvis);
  I.spine = new THREE.Group(); I.pelvis.add(I.spine); I.spine.position.y = .08;
  mesh(new THREE.BoxGeometry(.41, .52, .25), hood, I.spine, 0, .28, 0); mesh(new THREE.BoxGeometry(.25, .1, .02), M(0xf59e0b), I.spine, 0, .14, .13);
  for (const s of [-1, 1]) mesh(new THREE.CylinderGeometry(.006, .006, .16, 6), M(0xffffff), I.spine, s * .04, .42, .13, false);
  mesh(new THREE.TorusGeometry(.13, .04, 8, 20), hood, I.spine, 0, .53, -.03).rotation.x = Math.PI / 2;
  I.head = new THREE.Group(); I.spine.add(I.head); I.head.position.y = .58;
  mesh(new THREE.CylinderGeometry(.055, .065, .1, 10), skin, I.head, 0, .02, 0); mesh(new THREE.SphereGeometry(.155, 24, 18), skin, I.head, 0, .2, 0);
  mesh(new THREE.SphereGeometry(.165, 20, 12, 0, TAU, 0, Math.PI * .5), hair2, I.head, 0, .22, -.01).rotation.x = -.15;
  I.tufts = []; I.phones = [];
  for (let i = 0; i < 7; i++) I.tufts[i] = mesh(new THREE.IcosahedronGeometry(.05, 0), hair2, I.head, Math.sin(i * 1.7) * .11, .35 + (i % 3) * .015, Math.cos(i * 1.7) * .08 - .02, false);
  I.eyes = [];
  for (const s of [-1, 1]) { I.eyes.push(mesh(new THREE.SphereGeometry(.019, 8, 8), dark, I.head, s * .055, .21, .142, false)); mesh(new THREE.SphereGeometry(.028, 8, 8), skin, I.head, s * .155, .2, 0, false);
    I.phones.push(mesh(new THREE.SphereGeometry(.045, 12, 10), M(0x111827), I.head, s * .16, .21, 0, false)); }
  I.phones.push(mesh(new THREE.TorusGeometry(.17, .014, 6, 20, Math.PI), M(0x111827), I.head, 0, .21, 0));
  I.mouth = mesh(new THREE.TorusGeometry(.026, .007, 6, 12, Math.PI), dark, I.head, 0, .135, .146, false); I.mouth.rotation.z = Math.PI;
  const arm2 = s => { const sh = new THREE.Group(); I.spine.add(sh); sh.position.set(s * .265, .48, 0); mesh(cyl(.06, .055, .2), hood, sh, 0, -.14, 0);
    const el = new THREE.Group(); sh.add(el); el.position.y = -.3; mesh(cyl(.052, .046, .18), hood, el, 0, -.12, 0); const hand = mesh(new THREE.SphereGeometry(.05, 12, 10), skin, el, 0, -.28, 0); return { sh, el, hand }; };
  const leg2 = s => { const hip = new THREE.Group(); I.pelvis.add(hip); hip.position.set(s * .1, -.04, 0); mesh(cyl(.072, .066, .32), jeans, hip, 0, -.22, 0);
    const kn = new THREE.Group(); hip.add(kn); kn.position.y = -.44; mesh(cyl(.062, .055, .3), jeans, kn, 0, -.2, 0); mesh(new THREE.BoxGeometry(.11, .08, .23), sneak, kn, 0, -.43, .04); return { hip, kn }; };
  I.L = arm2(1); I.R = arm2(-1); I.LL = leg2(1); I.LR = leg2(-1);
  I.phones.forEach(m => m.visible = false); /* no headphones: they read as black discs on her ears */
  I.tufts.forEach(m => m.visible = false); /* hair is pulled back into the ponytail: no spiky low-poly tufts on top */
  { /* ponytail: gathered at the back of the head above the nape, a pink scrunchie, then a tapering tail that curves out and falls */
    const P = I.pony = new THREE.Group(); I.head.add(P); P.position.set(0, .275, -.185);
    mesh(new THREE.SphereGeometry(.05, 16, 12), hair2, P, 0, .004, .012, false).scale.set(1, .85, .7);
    mesh(new THREE.TorusGeometry(.028, .012, 10, 20), M(0xf472b6, { roughness: .6 }), P, 0, -.004, -.02, false);
    const C = u => [0, -.012 - u * .2, -.045 - Math.sin(u * Math.PI * .85) * .04], Rr = u => .032 * (1 - u * .6) * (1 + .22 * Math.sin(u * Math.PI));
    const tg = new THREE.CylinderGeometry(1, 1, 1, 16, 20, false), q = tg.attributes.position; /* one smooth tapered tail bent along the curve */
    for (let i = 0; i < q.count; i++) { const u = .5 - q.getY(i), c = C(u), r = Rr(u); q.setXYZ(i, c[0] + q.getX(i) * r, c[1], c[2] + q.getZ(i) * r * .9); } tg.computeVertexNormals();
    const tail = new THREE.Mesh(tg, hair2); tail.castShadow = true; P.add(tail);
    { const c = C(1); mesh(new THREE.SphereGeometry(Rr(1), 14, 10), hair2, P, c[0], c[1], c[2], false).scale.set(1, 1.3, .9); } }
  dressRig('models/intern.glb', { pelvis: [I.pelvis], spine: [I.spine], head: [I.head], sh: [I.L.sh, I.R.sh], el: [I.L.el, I.R.el], hip: [I.LL.hip, I.LR.hip], kn: [I.LL.kn, I.LR.kn] }, { shirt: hood, pants: jeans, skin, hair: hair2, sneak },
    [I.pelvis.children[0], I.spine.children[0], I.spine.children.find(c => c.geometry && c.geometry.type === 'TorusGeometry'), I.head.children[2], ...I.head.children.filter(c => c.material === skin), ...[I.L, I.R].map(a => [a.sh.children[0], a.el.children[0]]).flat(), ...[I.LL, I.LR].map(l => [l.hip.children[0], l.kn.children[0], l.kn.children[1]]).flat()], {}, ms => { const h = ms.find(o => o.name.startsWith('head__skin')); if (h) I.mouth.position.z = surfZ(h, 0, .135, .146) + .006; }, I.root);
}
const iCur = {};
const zzz = Array.from({ length: 3 }, () => { const s = mesh(new THREE.PlaneGeometry(.12, .12), new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false, toneMapped: false, map: canvasTex(64, 64, (x, w, h) => { x.fillStyle = '#60a5fa'; x.font = `900 52px ${FONT}`; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText('Z', w / 2, h / 2 + 3); }) }), scene, 0, 0, 0, false); s.visible = false; return s; });
const plane = new THREE.Mesh(new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(new Float32Array([0, 0, .12, -.07, 0, -.06, 0, .02, -.06, 0, 0, .12, .07, 0, -.06, 0, .02, -.06]), 3)), new THREE.MeshStandardMaterial({ color: 0xffffff, side: THREE.DoubleSide, roughness: .9 }));
plane.geometry.computeVertexNormals(); scene.add(plane); plane.visible = false;
const paperSheet = mesh(new THREE.PlaneGeometry(.21, .297), new THREE.MeshStandardMaterial({ color: 0xffffff, side: THREE.DoubleSide, roughness: .9 }), scene, 0, 0, 0, false); paperSheet.visible = false;
/* ---------- 💻 the intern's laptop is live: a real cat clip, a brick-breaker she actually plays, a shop she browses, fake-work Excel,
   and a browser tab bar she flips to Excel the second the worker comes near (then sneaks back to shopping). Redrawn ~15 fps while she's at it. ---------- */
const LAP = { kind: 'doc', show: 'doc', back: null, t0: 0, acc: 0, peekT: 3, peekOn: 0, g: null, cart: 0, typed: 0, safeT: 0, caught: 0 };
function drawLaptop(kind) { if ((kind === 'shop' || kind === 'sneak') && LAP.kind !== kind) { LAP.cart = 0; LAP.so = Math.floor(Math.random() * 9) * 20.67; } /* each shopping trip starts at a different product */ LAP.kind = kind; LAP.show = kind === 'sneak' ? 'shop' : kind; LAP.t0 = performance.now() / 1000; LAP.back = null; LAP.peekT = 2 + Math.random() * 3; if (kind === 'game') LAP.g = null; lapDraw(); }
const lapRR = (x, X, Y, W, H, r) => { x.beginPath(); x.roundRect ? x.roundRect(X, Y, W, H, r) : x.rect(X, Y, W, H); };
function lapTabs(x, act) { // a little browser chrome: three tabs, the active one bright
  x.fillStyle = '#dee1e6'; x.fillRect(0, 0, 256, 15); const T = [['📊 3분기_매출.xlsx', 'excel'], ['🛒 최저가몰', 'shop'], ['▶ TubeYou', 'video']];
  T.forEach(([n, k], i) => { const X = 3 + i * 84; x.fillStyle = k === act ? '#fff' : '#cfd3d9'; lapRR(x, X, 2, 80, 13, 3); x.fill(); x.fillStyle = k === act ? '#111' : '#555'; x.font = '600 7px ' + FONT; x.fillText(n, X + 5, 11); }); }
function lapCat(x, X, Y, sq, look) { // an orange tabby, side view, facing right; sq squashes it (landing / smack)
  x.save(); x.translate(X, Y); x.scale(1 + sq * .25, 1 - sq * .3);
  x.strokeStyle = '#ea8a2a'; x.lineWidth = 4; x.lineCap = 'round'; x.beginPath(); x.moveTo(-14, -6); x.quadraticCurveTo(-26, -10 + Math.sin(performance.now() / 180) * 4, -22, -22); x.stroke();
  x.fillStyle = '#f59e3b'; x.beginPath(); x.ellipse(0, -8, 15, 8, 0, 0, TAU); x.fill();
  x.fillStyle = '#d9771f'; for (let i = -1; i <= 1; i++) x.fillRect(i * 6 - 1, -15, 2.5, 7);
  x.fillStyle = '#f59e3b'; x.fillRect(-11, -3, 4, 6); x.fillRect(7, -3, 4, 6);
  x.beginPath(); x.arc(15, -15, 8, 0, TAU); x.fill(); x.beginPath(); x.moveTo(10, -20); x.lineTo(11, -28); x.lineTo(16, -22); x.fill(); x.beginPath(); x.moveTo(17, -22); x.lineTo(21, -28); x.lineTo(22, -19); x.fill();
  x.fillStyle = '#111'; x.beginPath(); x.arc(18 + (look || 0), -16, 1.4, 0, TAU); x.fill(); x.fillStyle = '#f9a8d4'; x.fillRect(21.5, -13.5, 2, 1.5); x.restore(); }
function lapDraw() {
  const x = intern.scrCtx, now = performance.now() / 1000, t = now - LAP.t0, k = LAP.show; if (!x) return;
  const tabs = LAP.kind === 'sneak' || k === 'excel' || k === 'shop' || k === 'video' || LAP.back, top = tabs ? 15 : 0; /* shop + video live in the browser, so its tab bar stays put */
  x.save(); x.beginPath(); x.rect(0, 0, 256, 168); x.clip();
  if (k === 'video') { // TubeYou player: a cat-fail clip on a 6 s loop
    x.fillStyle = '#0f0f0f'; x.fillRect(0, 0, 256, 168); const V = [8, top + 4, 240, 118 - top * .4], u = t % 6;
    x.fillStyle = '#e9dcc7'; x.fillRect(V[0], V[1], V[2], V[3]); x.fillStyle = '#b88a5a'; x.fillRect(V[0], V[1] + V[3] - 18, V[2], 18); // wall + floor
    const cx = V[0] + 168, cy = V[1] + V[3] * .42; x.fillStyle = '#8b5a2b'; x.fillRect(cx, cy, 72, V[3] - (cy - V[1]) - 18); x.fillStyle = '#6d4520'; x.fillRect(cx - 4, cy - 4, 76, 6); // counter
    x.fillStyle = '#60a5fa'; x.fillRect(cx + 30, cy - 18, 12, 14); // a cup on the counter (the goal)
    const fy = V[1] + V[3] - 18; let px, py, sq = 0, look = 0;
    if (u < 2) { px = V[0] + 52 + Math.sin(u * 22) * 1.5; py = fy; sq = .25 + Math.sin(u * 22) * .08; }                    // crouch, butt wiggle
    else if (u < 2.75) { const e = (u - 2) / .75; px = V[0] + 52 + e * 104; py = fy - Math.sin(e * Math.PI) * 62 - e * 14; }   // the leap
    else if (u < 3.05) { px = cx - 14; py = cy + 6; sq = .7; }                                                              // smack into the edge
    else if (u < 4.2) { const e = (u - 3.05) / 1.15; px = cx - 14 - e * 6; py = lerp(cy + 6, fy, e * e); sq = .15; }        // slide down the front
    else { px = cx - 26; py = fy; look = -2.5; }                                                                             // sit, look away, pretend it never happened
    lapCat(x, px, py, sq, look);
    if (u > 2.9 && u < 3.5) { x.fillStyle = '#fff'; x.font = '900 18px ' + FONT; x.fillText('쾅!', cx - 36, cy - 6); }
    if (u > 4.4) { x.fillStyle = 'rgba(0,0,0,.55)'; lapRR(x, V[0] + 70, V[1] + 8, 100, 18, 9); x.fill(); x.fillStyle = '#fff'; x.font = '700 9px ' + FONT; x.fillText('…원래 안 하려던 거임 😼', V[0] + 76, V[1] + 20); }
    const pY = V[1] + V[3] + 4, es = Math.floor(now + 7777) % 36000, pr = es / 36000; /* one clock: 10 h clip, real seconds */ x.fillStyle = '#444'; x.fillRect(8, pY, 240, 3); x.fillStyle = '#ff0033'; x.fillRect(8, pY, 240 * pr, 3); x.beginPath(); x.arc(8 + 240 * pr, pY + 1.5, 3, 0, TAU); x.fill();
    x.fillStyle = '#fff'; x.font = '700 10px ' + FONT; x.fillText('고양이 점프 실패 모음 10시간 😹', 8, pY + 17); x.fillStyle = '#aaa'; x.font = '600 7.5px ' + FONT;
    const tt = Math.floor(es / 3600) + ':' + String(Math.floor(es / 60) % 60).padStart(2, '0') + ':' + String(es % 60).padStart(2, '0'); x.fillText('조회수 1,284만회 · ' + tt + ' / 10:00:00 · 👍 31만', 8, pY + 28); }
  else if (k === 'game') { // a brick-breaker, actually simulated; the paddle "AI" is her, so she misses now and then
    const G = LAP.g || (LAP.g = { bx: 128, by: 120, vx: 95, vy: -120, px: 128, err: 0, sc: 0, lives: 3, over: 0, br: Array.from({ length: 32 }, () => 1), last: now, lvl: 1 });
    let dt = Math.min(.08, now - G.last); G.last = now; x.fillStyle = '#0b1026'; x.fillRect(0, 0, 256, 168);
    if (G.over > 0) { G.over -= dt; if (G.over <= 0) { Object.assign(G, { bx: 128, by: 120, vx: 95, vy: -120, sc: 0, lives: 3, lvl: 1, br: G.br.map(() => 1) }); } }
    else for (let s2 = 0; s2 < 2; s2++) { const d = dt / 2, py0 = G.by; G.bx += G.vx * d; G.by += G.vy * d;
      if (G.bx < 4 || G.bx > 252) { G.vx *= -1; G.bx = clamp(G.bx, 4, 252); } if (G.by < 18) { G.vy = Math.abs(G.vy); }
      const tgt = G.bx + G.err; G.px += clamp(tgt - G.px, -150 * d, 150 * d); G.px = clamp(G.px, 22, 234);
      if (py0 <= 152 && G.by >= 150 && G.vy > 0 && Math.abs(G.bx - G.px) < 22) { G.by = 150; G.vy = -Math.min(210, Math.abs(G.vy) * 1.01); G.vx = clamp((G.bx - G.px) * 5.5, -170, 170); G.err = (Math.random() - .5) * (Math.random() < .12 ? 70 : 24); }
      if (G.by > 172) { G.lives--; G.bx = G.px; G.by = 140; G.vy = -120; G.vx = (Math.random() - .5) * 160; if (intern.here && intern.act === 'game' && LAP.show === 'game' && !inter.on && Math.random() < .6) sayI(G.lives > 0 ? ['아 진짜!! 😤', '렉 걸렸어 렉!', '방금 건 무효야'][Math.floor(Math.random() * 3)] : '게임 오버… 한 판만 더 🥲', 1.4); if (G.lives <= 0) G.over = 2; }
      for (let i = 0; i < 32; i++) if (G.br[i]) { const X = 12 + (i % 8) * 29, Y = 26 + Math.floor(i / 8) * 11; if (G.bx > X && G.bx < X + 26 && G.by > Y && G.by < Y + 8) { G.br[i] = 0; G.vy *= -1; G.sc += 10; break; } }
      if (G.br.every(v => !v)) { G.br = G.br.map(() => 1); G.lvl++; G.vy = clamp(G.vy * 1.1, -210, 210); } }
    G.br.forEach((v, i) => { if (!v) return; x.fillStyle = ['#f43f5e', '#f59e0b', '#22c55e', '#3b82f6'][Math.floor(i / 8)]; x.fillRect(12 + (i % 8) * 29, 26 + Math.floor(i / 8) * 11, 26, 8); });
    x.fillStyle = '#e2e8f0'; x.fillRect(G.px - 20, 152, 40, 5); x.fillStyle = '#fff'; x.beginPath(); x.arc(G.bx, G.by, 3, 0, TAU); x.fill();
    x.font = '800 9px ' + FONT; x.fillText('SCORE ' + G.sc, 8, 12); x.fillText('STAGE ' + (86 + G.lvl), 104, 12); x.fillText('♥'.repeat(Math.max(0, G.lives)), 220, 12);
    if (G.over > 0) { x.fillStyle = 'rgba(0,0,0,.6)'; x.fillRect(0, 60, 256, 40); x.fillStyle = '#f43f5e'; x.font = '900 20px ' + FONT; x.fillText('GAME OVER', 74, 88); } }
  else if (k === 'shop') { // 최저가몰: products scroll by, the cursor picks one, 담기 → the cart badge counts up
    x.fillStyle = '#fff'; x.fillRect(0, top, 256, 168);
    const P = [['니트', '#fca5a5', '19,900'], ['운동화', '#93c5fd', '39,000'], ['머그', '#fde68a', '8,900'], ['후드티', '#c4b5fd', '24,500'], ['가방', '#86efac', '32,000'], ['목도리', '#f9a8d4', '12,900'], ['키보드', '#cbd5e1', '45,000'], ['쿠션', '#fdba74', '15,800'], ['양말 5켤레', '#a5f3fc', '6,900']];
    const sc = (t * 9 + (LAP.so || 0)) % 186, y0 = top + 22 - sc; /* 3 rows = one full lap of the 9 products, so the loop is seamless */
    for (let i = 0; i < 24; i++) { const p = P[i % P.length], X = 6 + (i % 3) * 83, Y = y0 + Math.floor(i / 3) * 62; if (Y > 168 || Y < top - 60) continue;
      x.fillStyle = '#f3f4f6'; lapRR(x, X, Y, 78, 58, 5); x.fill(); x.fillStyle = p[1]; lapRR(x, X + 18, Y + 5, 42, 28, 6); x.fill();
      x.fillStyle = '#111'; x.font = '700 8px ' + FONT; x.fillText(p[0], X + 4, Y + 43); x.fillStyle = '#ef4444'; x.font = '800 8.5px ' + FONT; x.fillText(p[2] + '원', X + 4, Y + 54); }
    x.fillStyle = '#fff'; x.fillRect(0, top, 256, 18); x.fillStyle = '#f97316'; x.fillRect(0, top, 256, 18); x.fillStyle = '#fff'; x.font = '800 10px ' + FONT; x.fillText('최저가몰  🔍 겨울 니트', 6, top + 13); x.fillText('🛒', 226, top + 13);
    x.fillStyle = '#ef4444'; x.beginPath(); x.arc(242, top + 6, 5, 0, TAU); x.fill(); x.fillStyle = '#fff'; x.font = '800 7px ' + FONT; x.fillText(String(LAP.cart), 240, top + 9);
    const cu = (t % 4) / 4, mx = 40 + Math.sin(t * .8) * 60 + 80 * cu, my = 70 + Math.cos(t * 1.1) * 30; // the mouse pointer
    if (cu > .85 && !LAP.clicked) { LAP.clicked = 1; LAP.cart = Math.min(99, LAP.cart + 1); if (LAP.cart === 6 && intern.here && !inter.on && LAP.show === 'shop') sayI('장바구니 6개… 월급날까지 참자 😇', 1.6); } if (cu < .1) LAP.clicked = 0;
    if (cu > .85) { x.fillStyle = '#16a34a'; lapRR(x, mx - 20, my - 22, 52, 14, 7); x.fill(); x.fillStyle = '#fff'; x.font = '800 7.5px ' + FONT; x.fillText('담았어요! ✓', mx - 15, my - 12); }
    x.fillStyle = '#111'; x.beginPath(); x.moveTo(mx, my); x.lineTo(mx, my + 11); x.lineTo(mx + 3, my + 8); x.lineTo(mx + 7, my + 12); x.lineTo(mx + 8.5, my + 11); x.lineTo(mx + 5, my + 7.5); x.lineTo(mx + 9, my + 7); x.closePath(); x.fill(); }
  else if (k === 'excel') { // fake work: a spreadsheet with a wandering selection and a formula being typed
    x.fillStyle = '#fff'; x.fillRect(0, top, 256, 168); x.fillStyle = '#107c41'; x.fillRect(0, top, 256, 14); x.fillStyle = '#fff'; x.font = '700 8px ' + FONT; x.fillText('엑셀 — 3분기_매출분석_최종_진짜최종.xlsx', 5, top + 10);
    x.fillStyle = '#f3f3f3'; x.fillRect(0, top + 14, 256, 13); x.fillStyle = '#333'; x.font = '600 7.5px ' + FONT; const fm = '=SUMIF(B2:B14,"서울",D2:D14)', nT = Math.floor((t * 7) % (fm.length + 14)); x.fillText('fx  ' + fm.slice(0, Math.min(nT, fm.length)) + (Math.floor(t * 2) % 2 ? '|' : ''), 6, top + 23);
    const gy = top + 28, cw = [16, 44, 34, 40, 40, 40, 42], rows = 8; /* header + 7 rows end above the sheet tabs */ let cx = 0; x.font = '600 7px ' + FONT;
    x.fillStyle = '#e8eaed'; x.fillRect(0, gy, 256, 10); x.fillRect(0, gy, 16, 168);
    'ABCDEF'.split('').forEach((c, i) => { cx = cw.slice(0, i + 1).reduce((p, q) => p + q, 0); x.fillStyle = '#555'; x.fillText(c, cx + cw[i + 1] / 2 - 2, gy + 8); });
    const H = ['지역', '담당', '목표', '실적', '달성률', '비고'], R = ['서울', '부산', '대구', '인천', '광주', '대전', '울산', '세종', '수원'];
    const sel = Math.floor(t / .7), sr = 1 + sel % (rows - 1), sc2 = 1 + Math.floor(sel / 3) % 5;
    for (let r = 0; r < rows; r++) { const Y = gy + 10 + r * 12; x.fillStyle = '#555'; x.fillText(String(r + 1), 4, Y + 9);
      let X = 16; for (let c = 0; c < 6; c++) { const w = cw[c + 1]; x.strokeStyle = '#e2e2e2'; x.lineWidth = .6; x.strokeRect(X, Y, w, 12);
        let v = r === 0 ? H[c] : c === 0 ? R[r - 1] : c === 1 ? ['김', '이', '박', '최', '정'][r % 5] + '대리' : c === 5 ? (r % 4 ? '' : '확인 필요') : c === 4 ? (60 + (r * 37) % 55) + '%' : ((r * 7919 + c * 104729) % 9000 + 1000).toLocaleString();
        x.fillStyle = r === 0 ? '#111' : c === 4 && parseInt(v) < 80 ? '#dc2626' : '#222'; x.font = (r === 0 ? '700 ' : '500 ') + '7px ' + FONT; x.fillText(v, X + 3, Y + 9); X += w; } }
    let sx = 16; for (let c = 1; c < sc2; c++) sx += cw[c]; x.strokeStyle = '#107c41'; x.lineWidth = 1.6; x.strokeRect(sx, gy + 10 + sr * 12, cw[sc2], 12);
    x.fillStyle = '#f3f3f3'; x.fillRect(0, 158, 256, 10); x.fillStyle = '#107c41'; x.font = '700 7px ' + FONT; x.fillText('Sheet1   피벗(망함)   Sheet3', 6, 166); }
  else if (k === 'off') { // screensaver: a bouncing 1% logo
    x.fillStyle = '#05070d'; x.fillRect(0, 0, 256, 168); const bx2 = 20 + Math.abs(((t * 38) % 360) - 180), by2 = 20 + Math.abs(((t * 27) % 228) - 114);
    x.fillStyle = 'hsl(' + Math.floor(t * 40) % 360 + ',80%,60%)'; x.font = '900 22px ' + FONT; x.fillText('1%', bx2, by2 + 20); }
  else { // 'doc': the assignment, typed in bursts with a blinking caret
    x.fillStyle = '#f8fafc'; x.fillRect(0, 0, 256, 168); x.fillStyle = '#2563eb'; x.fillRect(0, 0, 256, 18); x.fillStyle = '#fff'; x.font = '700 9px ' + FONT; x.fillText('과제_인턴_v3_수정본.docx', 6, 12);
    const L = ['1. 시장 조사', ' - 2027년 소비 트렌드: 가성비 → 가심비', ' - 경쟁사 3곳 비교 (표 첨부 예정)', '2. 개선 아이디어', ' - 사내 간식 자판기에 토마토 추가', ' - 회의는 15분 이내로', '3. 결론', ' - 열심히 하겠습니다 (진심)'];
    const n = Math.floor(t * 9); let left = n, y = 34; x.font = '600 9px ' + FONT;
    for (const line of L) { if (left <= 0) break; const sub = line.slice(0, left); x.fillStyle = line.startsWith(' ') ? '#374151' : '#111'; x.fillText(sub, 12, y); left -= line.length + 4; if (left <= 0 && Math.floor(now * 2) % 2) x.fillRect(12 + x.measureText(sub).width + 1, y - 8, 1, 10); y += 15; } }
  if (tabs) lapTabs(x, k);
  x.restore(); intern.scrTex.needsUpdate = true; }
// danger = the worker is up and close, or he's talking to her: Excel goes up at once; when it's safe for a moment she flips back
function lapTick(dt) {
  if (!intern.scrCtx) return; const vis = I.root.visible && intern.where === 'desk', anim = intern.here && !intern.gone;
  const near = W.state !== 'sit' && !W.out && Math.hypot(W.x - intern.x, W.z - intern.z) < 2.4, danger = vis && (near || inter.on);
  const slack = ['shop', 'video', 'game'].includes(LAP.show);
  if (danger && slack) { LAP.back = LAP.show; LAP.show = 'excel'; LAP.safeT = 0; LAP.caught++; if (!inter.on && Math.random() < .55) sayI(['(후다닥) 📊', '(Alt+Tab) 엑셀 최고~', '아 이 셀이 좀…🤔'][LAP.caught % 3], 1.2); lapDraw(); }
  else if (!danger && LAP.back) { LAP.safeT += dt; if (LAP.safeT > 1.6) { LAP.show = LAP.back; LAP.back = null; lapDraw(); } }
  if (LAP.kind === 'sneak' && !LAP.back && vis) { LAP.peekT -= dt; // nervous habit: a quick flip to Excel and straight back
    if (LAP.peekT <= 0) { if (LAP.show === 'shop') { LAP.show = 'excel'; LAP.peekT = .7 + Math.random() * 1.1; } else { LAP.show = 'shop'; LAP.peekT = 2.5 + Math.random() * 4; } lapDraw(); } }
  { const shut = !intern.here || intern.gone, lid = BP.lid; if (lid) { const to = shut ? 1.5 : -.25; if (Math.abs(lid.rotation.x - to) > .002) lid.rotation.x += (to - lid.rotation.x) * Math.min(1, dt * 3); } /* nobody at the laptop: lid closed */ }
  /* away from the desk for a while (errand, soda): the laptop locks, like a real one; back at the desk it wakes */
  if (anim && !vis) { const nw = performance.now(); LAP.awayAt = LAP.awayAt || nw; if (nw - LAP.awayAt > 12e3) { if (!LAP.locked) { LAP.locked = true; lapLock(); } return; } } else if (vis) { LAP.awayAt = 0; if (LAP.locked) { LAP.locked = false; lapDraw(); } }
  if (!anim) return; LAP.acc += dt; if (LAP.acc < 1 / 15) return; LAP.acc = 0; lapDraw(); }
function lapLock() { const x = intern.scrCtx; if (!x) return; const g = x.createLinearGradient(0, 0, 256, 168); g.addColorStop(0, '#1e293b'); g.addColorStop(1, '#312e81'); x.fillStyle = g; x.fillRect(0, 0, 256, 168);
  const d = new Date(); x.fillStyle = '#f8fafc'; x.textAlign = 'center'; x.textBaseline = 'alphabetic'; x.font = `700 34px ${FONT}`; x.fillText(d.getHours() + ':' + String(d.getMinutes()).padStart(2, '0'), 128, 78); x.font = `600 12px ${FONT}`; x.fillStyle = '#cbd5e1'; x.fillText('🔒 잠김 · 자리 비움', 128, 104); x.textAlign = 'left'; intern.scrTex.needsUpdate = true; }
const IACTS = { sneak: ['(쇼핑… 아니 엑셀 중) 📊', 'sneak', 16], focus: ['(집중 모드) ⌨️', 'doc', 20], nap: ['…zzZ 💤', 'off', 14], game: ['한 판만 더… 🎮', 'game', 11], snack: ['(바스락바스락) 🍿', 'shop', 9], video: ['ㅋㅋㅋㅋㅋ 이거 뭐야', 'video', 12], spin: ['우와아아~ 🌀', 'video', 4], plane: ['날아라~ ✈️', 'doc', 5], doodle: ['(과제 대신 낙서 중) ✏️', 'doc', 8] };
IACTS.tomato = ['(가져온 토마토 하나 🍅)', 'doc', 7];
const ILIST = ['nap', 'video', 'game', 'sneak', 'snack', 'tomato', 'nap', 'spin', 'sneak', 'plane', 'video', 'game', 'doodle', 'tomato'];
/* she eats one of the tomatoes she brought: out of the bag by her chair, bite by bite, then back to work */
const iTom = (() => { const g = new THREE.Group(); scene.add(g); const b = new THREE.Mesh(new THREE.SphereGeometry(.03, 16, 12), M(0xdc2626, { roughness: .35 })); b.scale.y = .85; g.add(b); const c = new THREE.Mesh(new THREE.ConeGeometry(.014, .012, 5), M(0x15803d, { roughness: .7 })); c.position.y = .026; g.add(c); g.visible = false; g.userData.bite = { axis: 'y', L: .026 }; return g; })();
async function tomatoSnack() { if (heldI || !tbag || !tbag.g.visible || iHeld === 'tbag') return; const k = intern.act; iTom.visible = true; heldI = iTom; intern.pose = 'snack';
  for (let i = 0; i < 12 && intern.act === k && !inter.on && intern.where === 'desk'; i++) { if (i === 4 && Math.random() < .6) sayI(['역시 우리 집 토마토가 최고 🍅', '(와앙) 달다!! 😋', '선배님도 하나 드실래요? 🍅'][Math.floor(Math.random() * 3)], 1.8); await wait(.5); }
  if (heldI === iTom) heldI = null; iTom.visible = false; if (intern.pose === 'snack') intern.pose = null; }
let iN = 0;
function setIAct(a) { intern.act = a; intern.actT = IACTS[a][2] * (.8 + Math.random() * .4); drawLaptop(IACTS[a][1]); if (Math.random() < .7) sayI(IACTS[a][0], 1.8);
  if (a === 'plane') setTimeout(throwPlane, 1800);
  if (a === 'tomato') { if (!tbag || !tbag.g.visible) { intern.actT = 0; return; } tomatoSnack(); }
  if (a === 'spin' && !away && !busy && W.state === 'sit' && Math.random() < .6) setTimeout(() => intern.act === 'spin' && !away && !busy && W.state === 'sit' && say(['…저기요? 😑', '의자 부서진다… 😤', '나도 저 나이 땐…'][Math.floor(Math.random() * 3)], 1.6), 1400); }
async function throwPlane() { if (!intern.here || intern.act !== 'plane' || inter.on) return; I.R.hand.getWorldPosition(tmp); const p0 = tmp.clone(), p1 = new THREE.Vector3(1.2 + Math.random(), .02, 2.6 + Math.random());
  plane.visible = true; await step(1.6, u => { plane.position.lerpVectors(p0, p1, u); plane.position.y = lerp(p0.y, p1.y, u) + Math.sin(u * Math.PI) * .9; plane.lookAt(lerp(p0.x, p1.x, u + .02), plane.position.y - .01, lerp(p0.z, p1.z, u + .02)); });
  if (intern.here && !intern.gone && !inter.on) sayI('…추락했다 😅', 1.2); await wait(6); plane.visible = false; }
function internPose(dt, t) {
  if (I.pony) { const w = intern.walking ? Math.sin(intern.ph) : 0; I.pony.rotation.z += ((intern.walking ? w * .14 : Math.sin(t * 1.1) * .02) - I.pony.rotation.z) * Math.min(1, dt * 8); I.pony.rotation.x += ((intern.run ? -.35 : intern.walking ? -.12 : intern.state === 'sit' ? .38 : 0) - I.pony.rotation.x) * Math.min(1, dt * 4); }
  const P = { py: .55, sp: .04, sz: 0, hx: 0, hy: 0, hz: 0, ly: 0, ry: 0, lx: -.6, lz: .05, lex: -.9, rx: -.6, rz: -.05, rex: -.9, hl: -1.5, hr: -1.5, kl: 1.5, kr: 1.5 };
  const a = intern.pose || (intern.where === 'desk' ? intern.act : null);
  if (intern.state === 'stand') { Object.assign(P, { py: .92, sp: 0, lx: .05, rx: .05, lz: .06, rz: -.06, lex: -.12, rex: -.12, hl: 0, hr: 0, kl: 0, kr: 0 });
    if (intern.walking) { const w = Math.sin(intern.ph); P.hl = w * .55; P.hr = -w * .55; P.kl = Math.max(0, -w) * .85 + .05; P.kr = Math.max(0, w) * .85 + .05; P.py = .92 - Math.abs(Math.cos(intern.ph)) * .025; P.lx = -w * .45; P.rx = w * .45; } }
  if (a === 'stoop') Object.assign(P, { rx: -1.0, rex: -.2, lx: -1.0, lex: -.2, sp: .75, hx: .3 });
  else if (a === 'carry') Object.assign(P, { lx: -1.0, rx: -1.0, lex: -.85, rex: -.85, lz: -.2, rz: .2 });
  else if (a === 'drink') Object.assign(P, { rx: -2.0, rex: -2.15, rz: .12, hx: -.35, sp: -.05 });
  else if (a === 'can') Object.assign(P, { rx: -.95, rex: -.85, rz: .08 });
  else if (a === 'wallet') Object.assign(P, { rx: .35, rz: -.22, rex: -.75, hx: .15, hy: -.25 });
  else if (a === 'crouch') Object.assign(P, { py: .44, hl: -1.6, hr: -1.4, kl: 2.35, kr: 2.1, sp: .6, hx: -.1, lx: -.5, lex: -.9, lz: .2 });
  else if (a === 'toss0' || a === 'toss1' || a === 'toss2') { Object.assign(P, { lx: -1.15, lex: -1.25 + Math.sin(t * 14) * .06, lz: .22, hx: .3, sp: .12 }); if (a === 'toss0') Object.assign(P, { sz: .45, sp: .3, hz: -.4, hx: .2 });
    if (a === 'toss1') Object.assign(P, { rx: -2.55, rex: -1.95, rz: -.12 }); else if (a === 'toss2') Object.assign(P, { rx: -3.35, rex: -.15, rz: -.05 }); }
  else if (a === 'phone') Object.assign(P, { lx: -.525, ly: -.8, lz: .012, lex: -1.704, rx: -.525, ry: .8, rz: -.012, rex: -1.704, hx: .45 });
  else if (a === 'eat') { const b = Math.max(0, Math.sin(t * 2.6 + 1)); Object.assign(P, { lx: -.7, lex: -.8, rx: -1.0 - b * 1.05, rex: -1.1 - b * 1.0, rz: .1, hx: .18 - b * .12, sp: .12 }); }
  else if (a === 'nap') { const br = Math.sin(t * 1.1); Object.assign(P, { py: .5, sp: -.38 + br * .02, hx: -.2, hy: .15, hz: .42, lx: .66, rx: .66, ly: -1.28, ry: 1.28, lz: 1.2, rz: -1.2, lex: -1.55 + br * .03, rex: -1.55 + br * .03, hl: -1.05, hr: -1.15, kl: .55, kr: .7 }); }
  else if (a === 'focus') Object.assign(P, { lx: -1.15, rx: -1.15, lex: -1.25 + Math.sin(t * 14) * .06, rex: -1.25 + Math.sin(t * 17 + 1) * .06, lz: .22, rz: -.22, hx: .32, sp: .08 });
  else if (a === 'game') Object.assign(P, { lx: -1.2, rx: -1.2, lex: -1.35 + Math.sin(t * 22) * .05, rex: -1.35 + Math.sin(t * 19) * .05, lz: .28, rz: -.28, hx: .35 });
  else if (a === 'snack') { const b = Math.max(0, Math.sin(t * 2.4)); Object.assign(P, { rx: -1.0 - b * 1.0, rex: -1.0 - b * 1.1, rz: .1, lx: -1.0, lex: -1.0, lz: .2, hx: .1 - b * .1 }); }
  else if (a === 'video') Object.assign(P, { sp: -.2 + (Math.sin(t * 13) > .6 ? .06 : 0), lx: -2.9, rx: -2.9, lex: -2.3, rex: -2.3, lz: .65, rz: -.65, hx: -.05 });
  else if (a === 'spin') Object.assign(P, { lz: 1.25, rz: -1.25, lex: -.1, rex: -.1, kl: .7, kr: .7, hx: -.2 });
  else if (a === 'plane') Object.assign(P, { rx: -2.4, rex: -.3, rz: .1, lx: -.9, lex: -.9, hx: -.1 });
  else if (a === 'doodle') Object.assign(P, { rx: -.8, rex: -1.0 + Math.sin(t * 20) * .1, lx: -.7, lex: -1.0, hx: .4, sp: .15 });
  else if (a === 'listen') Object.assign(P, { hx: .05, lx: -.5, rx: -.5, lex: -.8, rex: -.8 });
  else if (a === 'bow') Object.assign(P, { sp: .55, hx: .3, lx: -.3, rx: -.3, lex: -.5, rex: -.5 });
  else if (a === 'jolt') Object.assign(P, { sp: -.25, hx: -.25, lx: -2.3, rx: -2.3, lz: .5, rz: -.5, lex: -.2, rex: -.2 });
  else if (a === 'rps') Object.assign(P, { rx: -1.35 + (intern.rpsShake ? Math.sin(t * 16) * .35 : 0), rex: -.35, rz: .05 });
  else if (a === 'browse') Object.assign(P, { lx: .45, rx: .45, lz: -.12, rz: .12, lex: -.7, rex: -.7, hx: -.22, hy: Math.sin(t * .6) * .25 });
  else if (a === 'watch') Object.assign(P, { rx: -1.72, rex: -.05, rz: .2, lx: .1, lex: -.25, lz: .05, hx: -.05 });
  else if (a === 'push') Object.assign(P, { lx: -1.55, rx: -1.55, lex: -.25, rex: -.25, lz: -.05, rz: .05, sp: .12 });
  else if (a === 'door') Object.assign(P, { rx: -1.05 + doorPull * .55, rex: -.2, rz: .04 - doorPull * .5, sp: .22, hx: .2 });
  else if (a === 'plaster') Object.assign(P, { lx: -2.45, rx: -2.45, lex: -.25, rex: -.25, lz: -.12, rz: .12, sp: -.06, hx: -.25 });
  else if (a === 'slap') Object.assign(P, { lx: -2.0, rx: -2.0, lex: -.05, rex: -.05, lz: -.12, rz: .12, sp: .05, hx: -.15 });
  else if (a === 'read') Object.assign(P, { lx: -.75, rx: -.75, lex: -.55, rex: -.55, sp: .3, hx: .45, lz: .1, rz: -.1 });
  else if (a === 'take') Object.assign(P, { lx: -1.45, rx: -1.45, lex: -.1, rex: -.1, lz: -.08, rz: .08 });
  else if (a === 'laugh') Object.assign(P, { sp: -.1 + Math.sin(t * 18) * .06, hx: -.25, lx: -.9, lex: -1.2, rx: -.9, rex: -1.2 });
  else if (a === 'cheer') Object.assign(P, { lx: -2.9, rx: -2.9, lz: .3, rz: -.3, lex: -.1, rex: -.1, hx: -.25 });
  else if (a === 'sad') Object.assign(P, { sp: .35, hx: .45, lx: -.3, rx: -.3, lex: -.4, rex: -.4 });
  const k = REDUCE ? 1 : 1 - Math.exp(-dt * 9);
  for (const key in P) iCur[key] = iCur[key] == null ? P[key] : lerp(iCur[key], P[key], k);
  I.pelvis.position.y = iCur.py; I.spine.rotation.x = iCur.sp; I.spine.rotation.z = iCur.sz; I.head.rotation.set(iCur.hx, iCur.hy, iCur.hz || 0);
  { /* while he is talking, she glances his way (head only, clamped), then back to her screen */ let to = 0; if (sayT > 0 && !W.out && intern.where === 'desk' && !intern.walking && I.root.visible) { const a = Math.atan2(W.x - intern.x, W.z - intern.z) - intern.yaw; to = clamp(Math.atan2(Math.sin(a), Math.cos(a)), -.75, .75); } internPose.look = (internPose.look || 0) + (to - (internPose.look || 0)) * Math.min(1, dt * 3.5); I.head.rotation.y += internPose.look; }
  unclip(I.L, iCur, 'lx', 'lz', 'lex', 'ly', I_BOX); unclip(I.R, iCur, 'rx', 'rz', 'rex', 'ry', I_BOX);
  I.R.sh.scale.y = iArmS; I.R.hand.scale.y = 1 / iArmS; if (holdWatch) { I.R.hand.getWorldPosition(watch3d.position); watch3d.position.lerp(camera.position, .07); watch3d.lookAt(camera.position); }
  I.L.sh.rotation.set(iCur.lx, iCur.ly, iCur.lz); I.L.el.rotation.x = iCur.lex; I.R.sh.rotation.set(iCur.rx, iCur.ry, iCur.rz); I.R.el.rotation.x = iCur.rex;
  I.LL.hip.rotation.x = iCur.hl; I.LR.hip.rotation.x = iCur.hr; I.LL.kn.rotation.x = iCur.kl; I.LR.kn.rotation.x = iCur.kr;
  if (a === 'spin') intern.yaw += dt * 7; else { let dy = intern.yawT - intern.yaw; dy = Math.atan2(Math.sin(dy), Math.cos(dy)); intern.yaw += dy * (1 - Math.exp(-dt * 8)); }
  I.root.position.set(intern.x, 0, intern.z); I.root.rotation.y = intern.yaw; if (intern.where === 'desk') iChair.userData.seat.rotation.y = intern.yaw - Math.PI;
  if ((intern.blinkT -= dt) < 0) { intern.blink = .13; intern.blinkT = 2 + Math.random() * 3; } intern.blink -= dt;
  const shut = a === 'nap' || intern.blink > 0; I.eyes.forEach(e => e.scale.y = shut ? .15 : 1);
  I.mouth.rotation.z = a === 'sad' || a === 'bow' ? 0 : Math.PI;
  if (iIK.k > 0 && iIK.mode) iArmIK();
}
/* ---------- intern: real reach → lips → sip → back (no more can at the ear) ----------
   The right arm is solved each frame (coordinate descent on shoulder x/y/z + elbow) so the hand really holds the cup and
   the cup's rim touches her lips while it tilts. iIK.k blends from the normal pose (0) to the solved arm (1). */
const iIK = { k: 0, mode: null, item: null, h: .05, phi: .5, target: new THREE.Vector3(), sol: [-1.7, 0, .35, -1.9] };
const ikV = new THREE.Vector3(), ikM = new THREE.Vector3(), ikC = new THREE.Vector3(), ikQ = new THREE.Quaternion(), ikQ0 = new THREE.Quaternion(), ikA = new THREE.Vector3();
const IK_LIM = [[-3.1, .6], [-1.5, 1.5], [-.6, 1.3], [-2.65, 0]];
const iRight = v => v.set(-Math.cos(intern.yaw), 0, Math.sin(intern.yaw));
const iFwd = v => v.set(Math.sin(intern.yaw), 0, Math.cos(intern.yaw));
function ikSet(q) { I.R.sh.rotation.set(q[0], q[1], q[2]); I.R.el.rotation.x = q[3]; I.R.sh.updateMatrixWorld(true); }
function ikSolve(target, q) {
  const cost = () => { I.R.hand.getWorldPosition(ikV); return ikV.distanceToSquared(target) + 2e-4 * q[1] * q[1]; };
  ikSet(q); let c = cost(), st = .3;
  for (let it = 0; it < 14; it++) { for (let j = 0; j < 4; j++) for (const d of [st, -st]) { const o = q[j]; q[j] = clamp(o + d, IK_LIM[j][0], IK_LIM[j][1]); ikSet(q); const c2 = cost(); if (c2 < c) c = c2; else q[j] = o; } st *= .62; }
  return c;
}
function iArmIK() {
  const k = iIK.k, base = [I.R.sh.rotation.x, I.R.sh.rotation.y, I.R.sh.rotation.z, I.R.el.rotation.x];
  iRight(ikA);
  if (iIK.mode === 'drink') {
    // head tips back a little as the cup tilts up
    I.head.rotation.x += -.32 * k * clamp((iIK.phi - .45) / .9, 0, 1);
    I.root.updateMatrixWorld(true);
    I.mouth.getWorldPosition(ikM); iFwd(ikV);
    // cup axis (bottom → top) leans toward her face by phi; its rim sits on the lips
    const ax = tmp3.set(0, Math.cos(iIK.phi), 0).addScaledVector(ikV, -Math.sin(iIK.phi)).normalize();
    ikC.copy(ikM).addScaledVector(ikV, .014).addScaledVector(ax, -iIK.h); iIK.axis = ax.clone();
    iIK.target.copy(ikC).addScaledVector(ikA, .042);
  } else I.root.updateMatrixWorld(true);
  if (ikSolve(iIK.target, iIK.sol) > 4e-4 && (iIK.mode === 'reach' || iIK.mode === 'bite' || iIK.mode === 'drink')) { let best = iIK.sol.slice(), bc = ikSolve(iIK.target, best); for (const sd of W_SEEDS) { const q = sd.slice(), c = ikSolve(iIK.target, q); if (c < bc) { bc = c; best = q; } } iIK.sol = best; ikSet(best); }
  const q = base.map((b, i) => lerp(b, iIK.sol[i], k)); ikSet(q);
  // the held cup follows the hand: beside the palm, tilted toward the lips
  if (heldI && heldI === iIK.item) {
    I.R.hand.getWorldPosition(heldI.position); heldI.position.addScaledVector(ikA, -.042 * k);
    ikQ0.setFromAxisAngle(Y, intern.yaw);
    if (iIK.mode === 'drink' && iIK.axis) { ikQ.setFromUnitVectors(Y, iIK.axis); heldI.quaternion.slerpQuaternions(ikQ0, ikQ, k); } else heldI.quaternion.copy(ikQ0);
  }
}
const gulp = () => { if (!alarmOn()) return; for (let i = 0; i < 3; i++) beep(160 + Math.random() * 60, .09, .05, 'sine', i * .35); };
// fromTable: reach for it where it stands, lift it to the lips, sip, lower it, put it back down on the same spot
async function iDrink(item, h, fromTable) {
  if (iIK.mode) return; iIK.item = item; iIK.h = h;
  const spot = item.position.clone();
  try {
    if (fromTable) {
      iIK.mode = 'reach'; iRight(ikA); iIK.target.copy(spot).addScaledVector(ikA, .042);
      await step(.5, u => iIK.k = ease(u)); heldI = item; await wait(.12);
      await step(.35, u => iIK.k = 1 - ease(u) * .6); // lift it off the table toward her
    }
    iIK.mode = 'drink'; iIK.phi = .45; const k0 = iIK.k;
    await step(.55, u => iIK.k = lerp(k0, 1, ease(u)));         // up to the lips
    gulp();
    await step(1.5, u => iIK.phi = .45 + Math.sin(u * Math.PI) * .85); // tilt, sip, tilt back
    await step(.5, u => iIK.k = 1 - ease(u) * (fromTable ? .4 : 1)); // away from the mouth
    if (fromTable) {
      iIK.mode = 'reach'; iRight(ikA); iIK.target.copy(spot).addScaledVector(ikA, .042); const k1 = iIK.k;
      await step(.45, u => iIK.k = lerp(k1, 1, ease(u)));        // back down to the table
      heldI = null; item.position.copy(spot); item.rotation.set(0, 0, 0); await wait(.1);
      await step(.35, u => iIK.k = 1 - ease(u));
    }
  } finally { iIK.k = 0; iIK.mode = null; iIK.axis = null; }
}
// worker ↔ intern moments
const inter = { on: false, T: 35 + Math.random() * 40 };
const JOKES = [['야 인턴, 엑셀이 제일 무서워하는 게 뭔지 알아?', '…뭔데요?', '#REF! ㅋㅋㅋㅋ', '(억지웃음) 하… 하하… 😅', '…미안, 일하자 😶'],
  ['인턴, 회사에서 제일 빠른 게 뭔지 알아?', '…와이파이요?', '퇴근하는 부장님 발걸음 ㅋㅋ', 'ㅋㅋㅋㅋ 그건 인정이요 😂', '쉿, 못 들은 걸로 해 🤫'],
  ['너 오늘 머리 왜 그래? 폭탄 맞았어?', '이거 요즘 유행이에요 😎', '…요즘 애들이란 😑', '선배님도 젊었을 때 있었잖아요~', '…있었지. 아주 옛날에 🥲']];
const SCOLD = [['이거 네가 만든 자료야? 오타가 몇 개야… 😤', '헉… 죄송합니다 ㅠㅠ', '파일명은 또 왜 "최종_최최종_진짜" 야!', '다시 꼼꼼하게 할게요… 🙇', '…괜찮아, 나도 처음엔 그랬어. 밥은 먹었어? 🍚'],
  ['인턴! 복사를 거꾸로 했잖아…! 📄🙃', '아 ㅠㅠ 뒤집어서 넣었나 봐요…', '50부 전부 다?!', '죄송합니다아… 🙇', '…다음엔 한 장 먼저 뽑아 보고 해 😮‍💨'],
  ['회의실 예약 내일로 했더라… 오늘이었는데 😤', '앗…!! 😱', '부장님한테 내가 대신 혼났잖아', '정말 죄송합니다… 🙇🙇', '…됐어, 실수하면서 배우는 거야. 다음엔 두 번 확인!']];
const ASSIGN = [['인턴, 금요일까지 시장 조사 정리해 줄 수 있지? 📊', '네…? 아 넵!! 💦', '모르는 거 있으면 꼭 물어보고!', '(벌써 모르겠다…) 넵! 😅'],
  ['이 엑셀 표, 피벗으로 정리 좀 부탁해 📈', '피벗이요…? (검색해 봐야지)', '30분이면 되지?', '…넵! (3시간 각) 🥲'],
  ['오늘 회의록 네가 써 봐. 연습이야 📝', '제가요?! 🫢', '할 수 있어. 내가 봐 줄게 👍', '감사합니다 선배님!! 🥹']];
async function walkToIntern() { W.state = 'stand'; await wait(.45); await walk([HUB, [.55, 1.3], INT_STAND]); W.yawT = Math.atan2(intern.x - W.x, intern.z - W.z); intern.yawT = Math.atan2(W.x - intern.x, W.z - intern.z); await wait(.3); }
async function talkSeq(lines, wPose, iPose) { for (let i = 0; i < lines.length; i++) { if (i % 2 === 0) { W.arms = wPose ? wPose(i) : null; say(lines[i], 2); } else { intern.pose = iPose ? iPose(i) : 'listen'; sayI(lines[i], 2); } await wait(2.1); } }
async function interact(kind) {
  if (inter.on || away || busy || calling || pomoScene || panicOn || !intern.here || intern.gone || intern.out || intern.meal || intern.where !== 'desk') return;
  inter.on = true; away = true; idleVar = 'type'; idleT = 0;
  const act0 = intern.act;
  try {
    if (kind === 'paper') { W.state = 'stand'; await wait(.4); W.yawT = Math.PI; W.arms = 'reach'; await wait(.5); paperSheet.visible = true; W.carryPaper = true; W.arms = 'offer'; say('이거 좀 맡겨야겠다 📄', 1.3); await wait(.4); }
    await walkToIntern();
    if (act0 === 'nap' && kind !== 'paper' && kind !== 'soda') kind = 'wake';
    intern.act = 'listen';
    if (kind === 'wake') { W.arms = 'tap'; /* he calls her from his spot, no leaning in */ say('인턴…? 인턴!!', 1.4); await wait(1.4); intern.pose = 'jolt'; sayI('안 잤습니다!!! 😳', 1.6); await wait(1.7); intern.pose = 'listen'; W.arms = null; W.arms = null; say('…침이나 닦아 😑', 1.6); await wait(1.8); sayI('넵… (쓱쓱) 🫠', 1.4); await wait(1.5); }
    else if (kind === 'joke') { const j = JOKES[Math.floor(Math.random() * JOKES.length)]; await talkSeq(j, i => i === 2 ? 'laugh' : null, i => i === 3 ? 'laugh' : 'listen'); }
    else if (kind === 'rps') {
      say('심심한데 가위바위보 한 판? 지는 사람이 커피 사기! ☕', 2); await wait(2); intern.pose = 'cheer'; sayI('콜!! 😆', 1.2); await wait(1.2);
      W.arms = 'rps'; intern.pose = 'rps'; intern.rpsShake = W.rpsShake = true;
      for (const w of ['가위!', '바위!', '보!']) { say(w, .7); sayI(w, .7); await wait(.75); }
      intern.rpsShake = W.rpsShake = false;
      const H = ['✊', '✌️', '✋'], a = Math.floor(Math.random() * 3); let b = Math.floor(Math.random() * 3); if (a === b && Math.random() < .6) b = (b + 1) % 3;
      say(H[a], 1.4); sayI(H[b], 1.4); await wait(1.5);
      const win = a === b ? 'D' : (a + 1) % 3 === b ? 'W' : 'I'; // ✊ beats ✌️, ✌️ beats ✋, ✋ beats ✊
      if (win === 'W') { W.arms = 'cheer'; say('이겼다!! 커피는 아이스 아메리카노로 ☕😎', 2); intern.pose = 'sad'; await wait(1.2); sayI('으아아 한 판만 더요!! 😭', 1.8); }
      else if (win === 'I') { intern.pose = 'cheer'; sayI('이겼다!! 선배님 잘 먹겠습니다 😋', 2); W.arms = 'facepalm'; await wait(1.2); say('…인턴한테 지다니 🫠', 1.8); }
      else { say('비겼네… 다음에 다시 붙자 🤝', 1.8); W.arms = null; intern.pose = 'laugh'; await wait(1.2); sayI('다음엔 안 봐 드려요 😏', 1.6); }
      await wait(2);
    }
    else if (kind === 'paper') {
      say(['이거 복사 10부만 부탁해 📄', '이 서류 스캔해서 메일로 보내 줘 📧', '이거 부장님 결재 받아 와 줄래? ✍️'][Math.floor(Math.random() * 3)], 2); await wait(1.2);
      intern.pose = 'take'; await wait(.5); W.carryPaper = false; paperSheet.position.set(INT_DESK[0] + .3, .752, INT_DESK[1] + .05); paperSheet.rotation.set(-Math.PI / 2, 0, .3); W.arms = null; intern.pose = 'listen';
      sayI(['넵! …근데 복사기가 어디 있죠? 😅', '스캔… 넵! (스캔 어떻게 하더라)', '넵!! 다녀오겠습니다 🫡'][Math.floor(Math.random() * 3)], 2); await wait(2.2);
      say('모르면 언제든 물어봐 👍', 1.6); await wait(1.7);
    }
    else if (kind === 'soda') {
      if (act0 === 'nap') { intern.pose = 'jolt'; sayI('네?! 안 잤어요!! 😳', 1.4); await wait(1.4); }
      say(['인턴, 음료수 한 잔 할래? 내가 쏜다 🥤', '잠 깨러 가자. 음료수 사 줄게 🥤', '5분만 쉬었다 하자, 따라와 🥤'][Math.floor(Math.random() * 3)], 2); intern.pose = 'cheer'; await wait(1.6);
      sayI(['오 진짜요?! 감사합니다 🥹', '선배님 최고!! 😆', '저 콜라요 콜라!! 🥤'][Math.floor(Math.random() * 3)], 1.6); await wait(1.2);
      intern.pose = null; intern.where = 'away'; intern.state = 'stand'; await wait(.35);
      /* he walks over first; she only sets off once he is at the machine, so they never walk in step, and waits ~1.4 m back */
      await walk([[.1, 1.75], SODA_AT]); W.yawT = -Math.PI / 2;
      const iw = walkI([[2.4, 1.7], [.1, 2.05], [-.85, 2.45]]); /* ~1.4 m from where he steps back to with the cans */
      const i2 = Math.floor(Math.random() * SODA.length); can2M.color.set(SODA[i2][1]); canM.color.set(SODA[(i2 + 2) % SODA.length][1]);
      await vmSoda([i2, (i2 + 2) % SODA.length], [can, can2]); await iw; intern.yawT = Math.atan2(W.x - intern.x, W.z - intern.z); heldR = null; can.visible = false;
      { /* colleagues keep a polite arm's length: she stands ~1.35 m away, they hand the can across with arms out */ const dx = intern.x - W.x, dz = intern.z - W.z, d = Math.hypot(dx, dz) || 1, R = 1.35; await walkI([[W.x + dx / d * R, W.z + dz / d * R]]); }
      W.yawT = Math.atan2(intern.x - W.x, intern.z - W.z); intern.yawT = Math.atan2(W.x - intern.x, W.z - intern.z); await wait(.45);
      can2.visible = true; can2.position.copy(handsMid(tmp)); W.arms = 'offer'; await wait(.45);
      intern.pose = 'take'; await wait(.35); { const c0 = can2.position.clone(), h = new THREE.Vector3(); await step(.4, u => { I.R.hand.getWorldPosition(h); can2.position.lerpVectors(c0, h, ease(u)); }); } heldI = can2; intern.pose = 'can'; can.visible = true; heldR = can; W.arms = 'mug'; if (alarmOn()) noise(.35, 5000, 2500, .08); say('치익— 건배 🥤', 1.2); sayI('건배! 🥂', 1.2); await wait(1.3);
      const CHAT = [['요즘 회사 생활 어때? 할 만해?', '솔직히… 엑셀이 제일 무서워요 😅'], ['주말에 뭐 해?', '그냥 집에서 누워 있으려고요 🛌', '…그게 최고지 👍'], ['처음엔 다 어려워. 천천히 해도 돼', '감사합니다 선배님… 🥹'], ['인턴 끝나면 뭐 하고 싶어?', '선배님처럼 일 잘하는 사람이요! (진심)', '…아부는 커피로 받는다 😏'], ['퇴근하고 뭐 해?', '헬스장 등록했어요! 이번 달 3번 갔어요 💪', 'ㅋㅋ 나랑 똑같네']];
      const chat = [...CHAT].sort(() => Math.random() - .5).slice(0, 2);
      for (const c of chat) for (let i = 0; i < c.length; i++) { if (i % 2 === 0) { W.arms = i ? 'laugh' : 'drink'; say(c[i], 2); } else { intern.pose = 'can'; iDrink(can2, .06, false); sayI(c[i], 2.1); } await wait(2.2); W.arms = 'mug'; intern.pose = 'can'; }
      say('자, 이제 다시 일하자! 💪', 1.6); sayI('넵! 충전 완료 🔋', 1.6); await wait(1.4);
      W.arms = 'mug'; intern.pose = null;
      await walk([[-1.95, 1.05], HUB, SEAT]); heldR = null; /* back along the inside, not brushing past her */ can.visible = false; W.arms = null; /* he goes back to his desk first; she follows once he's clear, never shoulder to shoulder */
      const back = walkI([[.1, 2.05], [2.4, 1.7], INT_SEAT]).then(() => { heldI = null; can2.visible = false; intern.state = 'sit'; intern.where = 'desk'; intern.yawT = Math.PI; });
      await back;
    }
    else if (kind === 'assign') { const s = ASSIGN[Math.floor(Math.random() * ASSIGN.length)]; await talkSeq(s, i => i === 0 ? 'point' : null, () => 'listen'); }
    else if (kind === 'scold') { const s = SCOLD[Math.floor(Math.random() * SCOLD.length)]; await talkSeq(s, i => i === 4 ? null : 'scold', i => i === 3 ? 'bow' : 'sad'); }
    W.arms = null; intern.pose = null; intern.yawT = Math.PI; intern.act = act0 === 'nap' ? 'doodle' : act0; drawLaptop(IACTS[intern.act][1]);
    if (Math.hypot(W.x - SEAT[0], W.z - SEAT[1]) > .05) await walk([[.55, 1.3], HUB, SEAT]); W.yawT = Math.PI; await wait(.2); W.state = 'sit'; W.arms = null; idleVar = 'type'; idleT = 0;
  } catch (e) { console.error(e); }
  if (intern.where !== 'desk') { intern.x = INT_SEAT[0]; intern.z = INT_SEAT[1]; intern.state = 'sit'; intern.where = 'desk'; intern.walking = false; heldI = null; can2.visible = false; }
  if (paperSheet.visible && !W.carryPaper) { clearTimeout(interact.pT); interact.pT = setTimeout(() => { if (!W.carryPaper) paperSheet.visible = false; }, 30000); }
  W.carryPaper = false; W.rpsShake = false; intern.pose = null; inter.on = false; away = false; inter.T = 150 + Math.random() * 120; errandT = Math.max(errandT, 25);
}
function internTick(dt, t) {
  lapTick(dt);
  const vis = intern.here && !intern.gone && !intern.out; I.root.visible = vis; if (iHeld === 'tbag') tbag.g.visible = vis; if (!vis) { placeEl(bIntern, null, 0); sayIT = 0; zzz.forEach(z => z.visible = false); return; }
  if (pomoEnd && intern.where === 'desk' && !inter.on && intern.act !== 'focus') { intern.act = 'focus'; intern.actT = 9e9; drawLaptop('doc'); }
  else if (!pomoEnd && intern.act === 'focus' && intern.where === 'desk') intern.actT = Math.min(intern.actT, 1.5);
  if (!inter.on && intern.where === 'desk' && (intern.actT -= dt) < 0) setIAct(ILIST[iN++ % ILIST.length]);
  if (performance.now() > (intern.wcAt ??= performance.now() + wcGap()) && !pomoEnd && !inter.on && !intern.errand && intern.where === 'desk' && !intern.meal && !intern.gone && !introOn && !night.leaving && nightPhase() !== 'sleep') { intern.wcAt = performance.now() + wcGap(); internWC(Math.random() < .35); }
  if (!inter.on && !intern.errand && intern.where === 'desk' && !intern.meal && !intern.gone && !introOn && !mealPhase() && nightPhase() !== 'sleep' && !pomoEnd && (intern.errT = (intern.errT ?? 60) - dt) <= 0) {
    intern.errT = 150 + Math.random() * 150; internErrand(performance.now() - (intern.lastBreak ?? performance.now() - 15 * 60e3) > 18 * 60e3 && !nightPhase() && Math.random() < .4 ? 'snackbreak' : ['cooler', 'coffee', 'vend', 'soda', 'stroll', 'stroll'][Math.floor(Math.random() * 6)]); }
  if (heldI && !(iIK.k > 0 && heldI === iIK.item)) { I.R.hand.getWorldPosition(heldI.position); heldI.rotation.y = intern.yaw; }
  { const B = BITE.I, spoon = intern.pose === 'eat' && intern.atTable && intern.meal && tray2.visible && !heldI && (!iIK.mode || iIK.mode === 'bite'), on = spoon || !!(heldI && heldI.userData.bite && (intern.pose === 'snack' || intern.pose === 'eat') && heldI.visible && (!iIK.mode || iIK.mode === 'bite'));
    if (on && !B.on) B.t0 = t; B.on = on; if (on) B.item = spoon ? iSpoon : heldI;
    if (on || B.k > 0) { B.k = clamp(B.k + (on ? dt * 5 : -dt * 5), 0, 1); if (B.item) { iIK.mode = 'bite'; iIK.item = null; biteAim(B, B.item, I.mouth, intern.yaw, iIK, t); iIK.k = B.k; } if (!B.k) { B.item = null; if (iIK.mode === 'bite') { iIK.mode = null; iIK.k = 0; } } } }
  internPose(dt, t);
  if (vmHolds.size) vmHoldTick('I');
  if (BITE.I.k > 0 && BITE.I.item && heldI === BITE.I.item) biteItem(BITE.I, heldI, I.R.hand, I.mouth);
  if (iHeld === 'cap') iHandsMid(cap.position);
  else if (iHeld === 'scroll') { iHandsMid(rolled2.position); rolled2.rotation.y = intern.yaw; }
  else if (iHeld === 'tbag') { iHandsMid(tbag.g.position); tbag.g.position.y -= tbag.H * .55 * tbag.sc; tbag.g.position.addScaledVector(iFwd(tmp2), .06); tbag.g.rotation.y = intern.yaw; }
  const napping = (intern.pose || intern.act) === 'nap';
  zzz.forEach((z, i) => { const k = (t * .35 + i / 3) % 1; z.visible = napping; if (napping) { I.head.getWorldPosition(tmp); z.position.set(tmp.x + .15 + k * .25, tmp.y + .25 + k * .45, tmp.z); z.lookAt(camera.position); z.material.opacity = 1 - k; z.scale.setScalar(.6 + k); } });
  if (sayIT > 0) { sayIT -= dt * SPEED; I.head.getWorldPosition(tmp); tmp.y += .55; const q = proj(tmp); let dy = 0;
    if (q && bubW && Math.abs(q[0] - bubW[0]) < (bWork.offsetWidth + bIntern.offsetWidth) / 2 + 8 && Math.abs(q[1] - bubW[1]) < bWork.offsetHeight + 8) dy = (q[1] <= bubW[1] ? -1 : 1) * (bWork.offsetHeight + 10) - (q[1] - bubW[1]);
    placeEl(bIntern, q, Math.min(1, sayIT * 3), dy); } else placeEl(bIntern, null, 0);
  if (W.carryPaper) { handsMid(paperSheet.position); paperSheet.rotation.set(-1.2, W.yaw, 0); }
  if (!inter.on && !away && !busy && !calling && !introOn && !pomoEnd && !panicOn && W.state === 'sit' && scrollEl.hidden && !mealPhase() && !nightPhase() && intern.where === 'desk' && !intern.meal) { inter.T -= dt; if (inter.T <= 0) interact(intern.act === 'nap' && Math.random() < .55 ? 'wake' : ['joke', 'rps', 'paper', 'assign', 'scold', 'soda', 'soda'][Math.floor(Math.random() * 7)]); }
}
let heldI = null, iHeld = null; // iHeld: 'cap' | 'scroll' held in both hands
const iHandsMid = v => { I.L.hand.getWorldPosition(v); I.R.hand.getWorldPosition(tmp2); return v.add(tmp2).multiplyScalar(.5); };
const rolled2 = rolled.clone(); scene.add(rolled2); rolled2.visible = false; scene.add(notePlane2); notePlane2.visible = false;
function resetIProps() { iHeld = null; rolled2.visible = false; notePlane2.visible = false; intern.pose = null; intern.walking = false; intern.x = INT_SEAT[0]; intern.z = INT_SEAT[1]; intern.yaw = intern.yawT = Math.PI; intern.state = 'sit'; intern.where = 'desk'; }
// the intern helps when a second capsule arrives while the worker is still busy with the first
async function internDeliver(e) {
  const k = A.GOALS.findIndex(g => g.id === e.g), g = A.GOALS[k];
  intern.where = 'deliver'; intern.pose = null; drawLaptop('off');
  await dropCapsule();
  sfx.alarm(); alarmT = 1.8;
  if (intern.act === 'nap') { intern.pose = 'jolt'; sayI('헉! 안 잤어요!! 😳', 1.2); await wait(1.2); intern.pose = null; }
  sayI(W.out ? '선배님 화장실 가셨네… 제가 받을게요! 🙋' : calling ? '선배님 통화 중이시니까 제가! 🙋' : ['이건 제가 받을게요! 🙋', '두 개째다! 제가 할게요 🏃', '선배님, 이건 제가 붙일게요! 💪'][hash(e.id) % 3], 1.8);
  if (!wDel && !W.out && !calling) {} else if (wDel && Math.random() < .6) setTimeout(() => !W.out && say(['오, 고마워 인턴! 👍', '부탁해! 🙏', '역시 우리 인턴 😎'][Math.floor(Math.random() * 3)], 1.4), 1500);
  intern.state = 'stand'; await wait(.45);
  await walkI([REACH]); intern.yawT = Math.PI; await wait(.3);
  doorPull = 0; intern.pose = 'door'; await wait(.35); click(); await doorOpen('door', true); alarmT = 0;
  intern.pose = 'take'; await wait(.3);
  const p0 = cap.position.clone(), q0 = cap.quaternion.clone(), q1 = new THREE.Quaternion().setFromUnitVectors(Y, X);
  await step(.45, u => { iHandsMid(tmp); cap.position.lerpVectors(p0, tmp, ease(u)); cap.quaternion.slerpQuaternions(q0, q1, u); });
  iHeld = 'cap'; intern.pose = 'carry'; await wait(.25);
  await step(.35, u => capLid.rotation.z = -2.2 * ease(u)); sfx.pop();
  rolled2.visible = true; iHandsMid(rolled2.position); rolled2.rotation.y = intern.yaw;
  { const r0 = rolled2.position.clone(); await step(.35, u => rolled2.position.lerpVectors(r0, STATION_TOP, ease(u))); }
  await step(.25, u => capLid.rotation.z = -2.2 * (1 - ease(u)));
  intern.pose = 'take'; await wait(.3); iHeld = null;
  { const p1 = cap.position.clone(), q2 = cap.quaternion.clone(), base = tubeCurve.getPointAt(0), qB = new THREE.Quaternion().setFromUnitVectors(Y, tubeCurve.getTangentAt(0));
    await step(.45, u => { cap.position.lerpVectors(p1, base, ease(u)); cap.quaternion.slerpQuaternions(q2, qB, ease(u)); }); }
  doorPull = 1; intern.pose = 'door'; await wait(.2); await doorOpen('door', false); sfx.thunk();
  sendCapUp();
  intern.pose = 'take'; await wait(.3); iHeld = 'scroll'; intern.pose = 'read'; await wait(.2);
  sayI(['어디 보자… 📜', `${g.e} ${g.n}! 오~ 👀`, '(꼼꼼히 읽는 중) 🧐'][hash(e.id + 'i') % 3], 1.5); await wait(1.6);
  intern.pose = 'carry';
  // to the wall, a little to the side so she never stands where the worker pins
  const a = TH(k) + .22, T = [Math.sin(a) * (AP - .85), Math.cos(a) * (AP - .85)];
  await walkI(route([intern.x, intern.z], T)); intern.yawT = TH(k); await wait(.3);
  if (!A.S.logs.some(l => l.id === e.id)) { sayI('어, 취소됐네요 🙃', 1.4); rolled2.visible = false; iHeld = null; pending.delete(e.id); await wait(1.2); }
  else {
    intern.pose = 'plaster'; await wait(.45);
    iHeld = null; rolled2.visible = false;
    notePlane2.material.map = noteTexture(e, g); notePlane2.material.needsUpdate = true;
    pending.delete(e.id); const si = slotIndexOf(k, e); const sr = slotRect(clamp(si, 0, PER - 1)); pending.add(e.id);
    const target = new THREE.Vector3(-(sr.cx / BCW - .5) * BW, BY + (.5 - sr.cy / BCH) * BH, -.234).applyAxisAngle(Y, TH(k)).add(walls[k].grp.position);
    const qT = new THREE.Quaternion().setFromAxisAngle(Y, TH(k) + Math.PI).multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 0, 1), -slotRot(e)));
    iHandsMid(tmp3); notePlane2.visible = true; notePlane2.scale.set(.5, .5, 1); notePlane2.position.copy(tmp3); notePlane2.quaternion.copy(qT);
    const from = tmp3.clone();
    await step(.32, u => { const q = ease(u); notePlane2.position.lerpVectors(from, target, q); const s2 = lerp(.5, 1, q); notePlane2.scale.set(s2, s2, 1); });
    intern.pose = 'slap'; sfx.slap(); A.haptic(14);
    pending.delete(e.id); drawBoard(k); notePlane2.visible = false; walls[k].flash = 1; holos[k] && holos[k].cheer();
    const lb = labelEls[k]; lb.classList.remove('flash'); void lb.offsetWidth; lb.classList.add('flash');
    sayI(['📌 붙였어요!', '📌 완벽하게 붙였다! 😎', '📌 선배님, 다 했어요!'][hash(e.id) % 3], 1.2); await wait(.6);
    if (wallOpen === k) renderWall(k);
  }
  intern.pose = null; await wait(.25);
  await walkI(route(T, [INT_STAND[0], INT_STAND[1]]).concat([INT_SEAT])); intern.yawT = Math.PI; await wait(.2);
  intern.state = 'sit'; intern.where = 'desk'; intern.act = 'doodle'; intern.actT = 6; drawLaptop(IACTS.doodle[1]);
}
const can2 = new THREE.Group(); scene.add(can2); can2.visible = false;
const can2M = M(0x0ea5e9, { roughness: .3, metalness: .5 });
mesh(new THREE.CylinderGeometry(.033, .033, .12, 16), can2M, can2, 0, 0, 0); mesh(new THREE.CylinderGeometry(.03, .033, .012, 16), M(0xd1d5db, { metalness: .8, roughness: .2 }), can2, 0, .066, 0);
const tray2 = new THREE.Group(); scene.add(tray2); tray2.visible = false;
mesh(new THREE.BoxGeometry(.19, .05, .14), M(0xf8fafc, { roughness: .4 }), tray2, 0, .025, 0);
mesh(new THREE.BoxGeometry(.17, .022, .12), M(0xea580c, { roughness: .8 }), tray2, 0, .05, 0, false);
mesh(new THREE.BoxGeometry(.05, .024, .05), M(0xfacc15, { roughness: .7 }), tray2, .04, .055, .02, false);
// second chair at the table (east side), for the intern
const I_TSEAT = [-.36, -2.7];
const dChair2 = new THREE.Group(); scene.add(dChair2); dChair2.position.set(I_TSEAT[0] + .12, 0, I_TSEAT[1]); dChair2.rotation.y = Math.PI / 2;
{ const cm = M(0x0f766e, { roughness: .6 }); mesh(new THREE.BoxGeometry(.46, .05, .44), cm, dChair2, 0, .47, 0); mesh(new THREE.BoxGeometry(.44, .45, .05), cm, dChair2, 0, .75, .21);
  for (const [x, z] of [[-.19, -.18], [.19, -.18], [-.19, .18], [.19, .18]]) mesh(new THREE.CylinderGeometry(.018, .018, .46, 8), metal, dChair2, x, .23, z); }
swapModel('models/chair.glb', dChair2, dChair2.children.slice());
async function walkI(pts) { intern.state = 'stand'; intern.walking = true; refreshObst(); DYN = [workerBox(), dogBox()].filter(Boolean); try { pts = planAll([intern.x, intern.z], pts); } finally { DYN = []; }
  for (const [x, z] of pts) { const x0 = intern.x, z0 = intern.z, d = Math.hypot(x - x0, z - z0); if (d < .02) continue; intern.yawT = Math.atan2(x - x0, z - z0);
    await step(d / (intern.run ? 3.3 : 1.6), (k, dt) => { intern.x = lerp(x0, x, k); intern.z = lerp(z0, z, k); intern.ph += (dt || .016) * (intern.run ? 16 : 9) * SPEED; }); }
  intern.walking = false; }
const I_TO_MW = [[2.4, 1.7], [.1, 2.05], [-1.45, 1.25], [-2.1, -.3], COFFEE_AT];
const I_MW_TO_T = [[-2.1, -.3], [-1.45, 1.25], [.5, 1.35], [2.0, 1.15], [2.1, -1.3], [.3, -1.75], I_TSEAT];
const I_T_TO_DESK = [[.3, -1.75], [2.1, -1.3], [2.0, 1.15], [2.4, 1.6], INT_SEAT];
const BANTER = [
  ["주말에 뭐 했어?","하루 종일 누워서 숏폼만 봤어요… 📱","그게 진정한 휴식이지 😌"],
  ["@선배님은 주말에 뭐 하셨어요?","등산 갔다가 막걸리 한 잔 🍶","역시 등산은 하산주 때문에 가는 거죠 😂"],
  ["요즘 날씨 미쳤다, 그치?","아침엔 패딩, 점심엔 반팔이에요 🥵🥶","옷장이 사계절을 다 겪는 중이야"],
  ["고향이 어디라고 했지?","부산이요! 사투리 숨기는 중이에요 🌊","가끔 「아이고」 할 때 들통나던데? 😆"],
  ["@선배님 고향 내려가실 때 뭐 사 가세요?","무조건 과일 세트지 🍎","저는 엄마가 용돈이 최고래요 💸","…현실적이네"],
  ["명절에 친척들이 결혼 언제 하냐고 안 물어봐?","매년 물어보세요… 이번엔 「취업했냐」에서 승급했어요 🥲","축하해, 다음은 「집은 샀냐」야 😂"],
  ["요즘 전세 구하는 거 진짜 힘들더라","저 지금 고시원 탈출 프로젝트 중이에요 🏠","응원한다… 청약 꼭 넣어 둬"],
  ["연말 회식 장소 어디로 할까?","고기요!! 무조건 고기 🥩","부장님은 또 횟집 가자고 하실걸…"],
  ["@선배님, 올해 성과급 나와요?","그건 대표님만 아시는 비밀이야 🤫","저는 이미 마음속으로 다 썼는데요… 🛍️"],
  ["어제 야근 몇 시까지 했어?","열한 시요… 막차 놓칠 뻔했어요 🚇","오늘은 칼퇴하자. 내가 보내 줄게"],
  ["요즘 웹툰 뭐 봐?","「퇴사한 용사의 두 번째 출근」이요! ⚔️","제목부터 남 일 같지 않다…"],
  ["@선배님 게임 하세요?","옛날엔 PC방 죽돌이였지 🎮","헐, 랭크 몇이셨어요?","…그건 묻지 마 😶"],
  ["콘서트 티켓팅 성공했어?","피켓팅 실패… 대기 번호 4만 번이었어요 😭","4만 명이 너랑 같은 마음이었구나"],
  ["너는 MBTI 뭐야?","ENFP요! 선배님은 딱 ISTJ 같아요","…어떻게 알았어? 😳"],
  ["@선배님 다이어트 중이세요?","내일부터… 매일 내일부터 🍱","저도요! 내일 같이 시작해요 🤝"],
  ["로또 사 봤어?","매주 사요. 아직 5천 원이 최고 기록이에요 🎰","5천 원이면 본전은 했네 😂"],
  ["요즘 짠테크 하는 거 있어?","앱 출석 체크해서 하루 30원씩 모아요 🪙","티끌 모아 티끌이라던데…","그래도 1년이면 만 원이에요!"],
  ["@선배님 부업 같은 거 하세요?","주말에 중고 거래 장사 조금 해 📦","오, 사업가시네요!"],
  ["AI 때문에 우리 일 없어지는 거 아니야?","선배님 메일은 AI가 못 따라 해요. 너무 길어서요 😂","…칭찬이지?"],
  ["핸드폰 바꿨어?","네! 근데 카메라만 세 개 늘었어요 📸","그 카메라로 셀카만 찍잖아 😆"],
  ["@선배님 차 바꾸신다면서요?","견적만 열 번 봤어. 결국 버스 타 🚌","대중교통이 최고죠 🌱"],
  ["출근길 지하철 오늘 괜찮았어?","사람이 너무 많아서 공중부양으로 왔어요 🚇","나도 오늘 발이 땅에 안 닿았어"],
  ["비 오는 날엔 역시 파전인데","퇴근하고 파전에 막걸리 어떠세요? 🌧️","좋지! 그럼 오늘은 칼퇴다 🏃"],
  ["@선배님 올해 새해 목표 뭐였어요?","벽에 다 붙어 있잖아 😏 (가리키며)","아 맞다, 선배님 벽 대단해요 👀"],
  ["헬스장 등록했다며?","등록만 했어요… 기부 천사예요 💸","나도 3년째 기부 중이야 😇"],
  ["요즘 무슨 책 읽어?","「돈 걱정 없이 사는 법」이요 📚","다 읽으면 나도 빌려줘…"],
  ["@선배님 영화 「서울 좀비 출근기」 보셨어요?","봤지! 좀비보다 월요일이 더 무섭더라 🧟","ㅋㅋㅋ 그게 명대사였어요"],
  ["어제 야구 봤어? 9회 말 역전","봤어요!! 소리 질러서 옆집에서 벽 쳤어요 ⚾","나도 치킨 떨어뜨렸어 🍗"],
  ["강아지 키운다고 했지?","네, 이름이 「월급」이에요 🐶","…맨날 기다리겠네 😂"],
  ["@선배님 고양이 좋아하세요?","좋아하는데 고양이들이 날 안 좋아해 🐈","츤데레인 거예요! 원래 그래요"],
  ["요즘 커피 하루에 몇 잔 마셔?","세 잔이요… 피가 아메리카노예요 ☕","건강검진 때 카페인 수치 나오겠다"],
  ["건강검진 결과 나왔어?","비타민D 부족이래요… 해를 못 봐서 🌞","점심 먹고 같이 산책하자"],
  ["@선배님 여름휴가 어디 가세요?","집. 에어컨 앞이 최고의 리조트야 ❄️","오, 가성비 여행이네요 😆"],
  ["해외여행 가고 싶은 데 있어?","오로라 보러 북유럽이요! 🌌","저축 벽 열심히 채워야겠네"],
  ["친구 결혼식 축의금 얼마 해?","밥값 생각하면 고민돼요… 💌","친한 정도로 정하는 거야. 진심이 제일 중요해"],
  ["@선배님 신혼 때 어떠셨어요?","…그건 다음 점심에 얘기해 줄게 😳","아 궁금해요!!"],
  ["요즘 유행하는 디저트 먹어 봤어?","두바이 쫀득 쿠키요? 줄이 두 시간이래요 🍪","기다릴 시간에 그냥 붕어빵 먹자 🐟"],
  ["@선배님 탕수육 부먹이에요, 찍먹이에요?","당연히 찍먹이지 🥢","저도요! 우리 통했다 🤝"],
  ["오늘 메뉴 괜찮아?","전자레인지 3분이면 미슐랭이에요 ⭐","그 정도면 우리 전자레인지 셰프다"],
  ["우리 회사 엘리베이터 왜 맨날 고장 나지?","계단 오르면서 하체 운동하라는 회사의 배려예요 🦵","배려가 너무 깊다…"],
  ['그 배우 K씨 이혼했다며? 기사 봤어?', '봤어요! 결혼 3년 만이래요… 😮', '사람 일 모른다니까. 우린 밥이나 먹자 🍚'],
  ['아이돌 □□ 열애설 떴던데, 진짜일까?', '소속사가 「친한 동료 사이」래요 ㅋㅋ', '그 말 나오면 거의 맞던데… 🤔'],
  ['요즘 볼 만한 예능 있어?', '「무인도 반찬 대결」이요! 완전 웃겨요 🤣', '오, 그거 우리 엄마도 보시더라'],
  ['요즘 주식 좀 해?', '조금요… 근데 사면 떨어지고 팔면 올라요 📉', '그게 국룰이야. 나도 존버 중이다 😂'],
  ['요즘 코인은 어때?', '그 얘기는 하지 말아 주세요… 😇', '아… 미안 🫢'],
  ['요즘 MZ들은 문제라고들 하던데, 넌 어떻게 생각해?', '저희가 문제가 아니라 세상이 빨라진 거죠! 😤', '하하, 맞는 말이다. 나 때는 말이야…', '선배님, 그게 바로 꼰대 멘트예요 🤭'],
  ['@MZ 오피스 영상 보셨어요? 저랑 똑같대요', '이어폰 끼고 일하는 거? 너 맞던데 😂', '그건 집중하려고 그런 거예요!! 🎧'],
  ['부모님은 잘 지내셔?', '네! 아빠가 요즘 등산에 푹 빠지셨어요 ⛰️', '좋다~ 나도 이번 주말엔 본가 가 봐야겠다'],
  ['@선배님 어머님은 건강하세요?', '응, 요즘 동네 탁구 모임 나가셔 🏓', '와, 멋지세요! 저희 엄마한테도 추천해 드려야지'],
  ['@선배님 아버님 허리는 좀 괜찮으세요?', '덕분에 많이 좋아지셨어. 기억해 줘서 고마워 🙏', '다행이에요! 😊'],
  ['@선배님, 드라마 「회사 탈출 시즌2」 보세요?', '봤지! 마지막 회 반전 미쳤더라', '스포 금지예요!! 🙉'],
  ['@가수 □□ 결혼 소식 들으셨어요?', '진짜? 아… 내 학창 시절이 끝났구나 💔', 'ㅋㅋㅋ 선배님 팬이셨어요?'],
  ['연말정산 준비는 했어?', '그게 뭐예요…? 😳', '…이따 나랑 같이 보자 📋'],['인턴은 뭐 데워 왔어?', '편의점 김치볶음밥이요! 🍳'], ['회사 밥보다 이게 낫지?', '전자레인지 요리는 과학이죠 🔬'], ['나 신입 때는 말이야…', '(또 시작이다…) 네네 😆'], ['천천히 먹어, 체한다', '선배님도요! 🍚'], ['오후엔 같이 보고서 보자', '넵! 밥 먹고 바로요 🫡'], ['그거 맛있어 보인다', '한 입 드실래요? 🥄', '…아니야 됐어 (침 꿀꺽)'], ['같이 먹으니까 좋네', '저도요! 혼밥 너무 외로웠어요 🥲']];
async function internMeal() {
  if (intern.meal || !intern.here) return; intern.meal = true; intern.where = 'away';
  try {
    say('인턴! 너도 밥 데워 와, 같이 먹자 🍱', 2); intern.act = 'listen'; intern.pose = 'cheer'; await wait(1.6);
    sayI('넵!! 저도 도시락 싸 왔어요 😋', 1.8); intern.pose = null; await wait(.6);
    await walkI(I_TO_MW); intern.yawT = -Math.PI / 2; await wait(.3);
    intern.pose = 'stoop'; await step(.4, u => mwDoor.rotation.y = -1.6 * ease(u));
    tray2.visible = true; iFood = 1; turn.add(tray2); tray2.position.set(0, .006, 0); tray2.rotation.set(0, 0, 0);
    await step(.35, u => mwDoor.rotation.y = -1.6 * (1 - ease(u))); sfx.pop(); if (alarmOn()) for (let i = 0; i < 3; i++) beep(1900, .05, .03, 'square', i * .12);
    intern.pose = null; sayI('2분이면 돼요~ ⏲️', 1.6);
    intern.heating = true; intern.heatLeft = 120;
    const IL = [['phone', '(기다리면서 폰… 📱)'], [null, '빨리 돼라~ 🙏'], ['stoop', '빙글빙글 돌아간다 🌀'], ['phone', '배고파요 선배님… 🤤']];
    for (let i = 0; i < 8 && mealPhase(); i++) { const [p, ln] = IL[i % IL.length]; intern.pose = p; if (i % 2 === 0) sayI(ln, 1.8); await step(4, (k, dt) => { intern.heatLeft = Math.max(0, intern.heatLeft - (dt || .016) * 3.75 * SPEED); }); }
    intern.heating = false; intern.heatLeft = 0; intern.pose = null;
    if (alarmOn()) for (let i = 0; i < 3; i++) beep(1568, .18, .05, 'sine', i * .35);
    sayI('띵! 됐다 🔔', 1.2); await wait(.5);
    intern.pose = 'stoop'; await step(.4, u => mwDoor.rotation.y = -1.6 * ease(u)); turn.remove(tray2); scene.add(tray2); heldI = tray2; intern.pose = 'carry';
    await step(.3, u => mwDoor.rotation.y = -1.6 * (1 - ease(u))); sayI('앗 뜨거뜨거 🔥', 1.1);
    if (!mealPhase()) throw 0;
    await walkI(I_MW_TO_T); intern.yawT = -Math.PI / 2; await wait(.3);
    heldI = null; tray2.position.set(TABLE[0] + .2, .765, TABLE[1]); tray2.rotation.set(0, Math.PI / 2, 0);
    intern.state = 'sit'; intern.pose = 'eat'; intern.atTable = true;
    sayI('잘 먹겠습니다! 🙏', 1.5); if (W.sitAct) setTimeout(() => { if (W.sitAct && intern.atTable) say('그래, 많이 먹어 😊', 1.5); }, 1300); await wait(2.5);
    const order = [...BANTER].sort(() => Math.random() - .5); let n = 0;
    while (mealPhase()) {
      if (W.sitAct && Math.hypot(W.x - TABLE_SEAT[0], W.z - TABLE_SEAT[1]) < .2) { const b = order[n++ % order.length];
        const iFirst = b[0][0] === '@';
        for (let i = 0; i < b.length && mealPhase(); i++) { const ln = b[i].replace(/^@/, ''), dur = Math.min(3.4, 1.6 + ln.length * .045); if ((i % 2 === 0) !== iFirst) say(ln, dur); else sayI(ln, dur); await wait(dur + .3); } }
      else { if (n++ % 3 === 0) sayI(['선배님 일하러 가셨네… 혼밥 🥲', '(냠냠) 🍳', '(먹방 보면서) 📱'][n % 3], 1.8); }
      intern.pose = n % 4 === 2 ? 'phone' : 'eat'; await wait(4.5); intern.pose = 'eat';
    }
    intern.pose = null; sayI('잘 먹었습니다! 😋', 1.4); await wait(1);
    intern.state = 'stand'; intern.atTable = false; heldI = tray2; intern.pose = 'carry'; await wait(.3);
  } catch (e) { if (e !== 0) console.error(e); }
  intern.heating = false; intern.atTable = false;
  if (tray2.parent === turn) { turn.remove(tray2); scene.add(tray2); heldI = tray2; intern.pose = 'carry'; }
  const near = (p, r) => Math.hypot(intern.x - p[0], intern.z - p[1]) < r;
  await walkI(near(COFFEE_AT, .4) ? [[-2.1, -.3], [-1.45, 1.25], [.1, 2.05], [2.4, 1.7], INT_SEAT] : I_T_TO_DESK);
  heldI = null; tray2.visible = false; intern.pose = null; intern.state = 'sit'; intern.where = 'desk'; intern.yawT = Math.PI; intern.meal = false; intern.act = 'nap'; intern.actT = 3; drawLaptop('off');
}
drawLaptop('off');
// ---- the intern's own breaks: cooler / coffee / snack / soda (then eats or drinks at the dining table), and strolls along the walls reading notes aloud ----
const iCup = mesh(new THREE.CylinderGeometry(.032, .022, .075, 14), M(0xffffff, { roughness: .9 }), scene, 0, 0, 0); iCup.visible = false;
const iWater = mesh(new THREE.CircleGeometry(.029, 14), M(0x7dd3fc, { roughness: .2 }), iCup, 0, .03, 0, false); iWater.rotation.x = -Math.PI / 2;
const iCoffee = new THREE.Group(); scene.add(iCoffee); iCoffee.visible = false;
mesh(new THREE.CylinderGeometry(.035, .028, .085, 16, 1, true), M(0xf8fafc, { roughness: .6, side: THREE.DoubleSide }), iCoffee, 0, 0, 0, false);
mesh(new THREE.CircleGeometry(.028, 16), M(0xf8fafc), iCoffee, 0, -.042, 0, false).rotation.x = Math.PI / 2;
mesh(new THREE.CircleGeometry(.033, 16), M(0x3b1f0e, { roughness: .3 }), iCoffee, 0, .03, 0, false).rotation.x = -Math.PI / 2;
mesh(new THREE.CylinderGeometry(.037, .036, .025, 16), M(0x92400e, { roughness: .9 }), iCoffee, 0, -.005, 0, false);   // cardboard sleeve
const iSnack = new THREE.Group(); scene.add(iSnack); iSnack.visible = false; iSnack.userData.bite = { axis: 'y', L: .065 };
mesh(new THREE.BoxGeometry(.1, .13, .03), M(0xf59e0b, { roughness: .5 }), iSnack, 0, 0, 0, false); mesh(new THREE.BoxGeometry(.1, .03, .031), M(0xdc2626), iSnack, 0, .03, 0, false);
const I_TO_BREAK = [[2.4, 1.7], [.1, 2.05], [-1.45, 1.25]], I_TBL_ITEM = new THREE.Vector3(TABLE[0] + .22, .765, TABLE[1] + .1);
const ERR = {
  cooler: { at: COOL_AT, item: iCup, pose: 'drink', go: '물 마시러 가야지 💧', get: '(졸졸졸…) 🚰', tbl: ['(꿀꺽꿀꺽) 살 것 같다 💧', '물이 제일 맛있어…', '하루 2리터 챌린지 중 💪'] },
  coffee: { at: COFFEE_AT, item: iCoffee, pose: 'drink', go: '선배님 커피 한 잔만 훔쳐 마실게요 ☕', get: '(쪼르륵) 향 좋다~', tbl: ['쓰다… 이게 어른의 맛? 😖', '카페인 들어간다 ⚡', '(후 불면서) 앗 뜨거'] },
  vend: { at: VEND_AT, item: iSnack, pose: 'snack', go: '과자 타임 🍪', get: '앗 두 개 나왔다!! 럭키 🍀', tbl: ['(바삭바삭) 🍪', '이 맛에 회사 다니지 😋', '선배님한테는 비밀… 🤫'] },
  soda: { at: SODA_AT, item: can2, pose: 'drink', go: '탄산 충전하러 🥤', get: '치익— 🥤', tbl: ['크으~ 🥤', '(트림 참는 중) 😳', '역시 탄산이 최고야'] },
};
/* ---------- tomato crate behind the intern: one tomato per finished pomodoro, counter on the side ---------- */
const CRATE_AT = [3.5, 2.0], CRATE_STAND = [4.42, 2.0];
const pomoTotal = () => Object.values(A.S.pomo || {}).reduce((s, v) => s + (+v || 0), 0);
const crate = (() => {
  const g = new THREE.Group(); scene.add(g); g.position.set(CRATE_AT[0], 0, CRATE_AT[1]);
  const wood = canvasTex(256, 64, (x, w, h) => { x.fillStyle = '#e8c48f'; x.fillRect(0, 0, w, h); for (let i = 0; i < 26; i++) { x.strokeStyle = `rgba(150,100,50,${.12 + (i % 4) * .05})`; x.lineWidth = 1 + (i % 3); x.beginPath(); const y = (i * 37) % h; x.moveTo(0, y); x.bezierCurveTo(w * .3, y + 6, w * .6, y - 6, w, y + 3); x.stroke(); }
    x.fillStyle = 'rgba(120,70,30,.5)'; x.beginPath(); x.ellipse(w * .7, h * .5, 7, 4, 0, 0, Math.PI * 2); x.fill(); });
  const wm = new THREE.MeshStandardMaterial({ map: wood, roughness: .85, color: 0xf3d6a6 }), endM = wm;
  const L = .64, D = .36, Hh = .3, t = .016;
  // long sides: 3 slats with gaps
  for (const s of [-1, 1]) for (let i = 0; i < 3; i++) mesh(new THREE.BoxGeometry(L, .075, t), wm, g, 0, .045 + i * .1, s * (D / 2 - t / 2));
  // ends: two wide boards with a handle gap between them, plus the handle hole bar
  for (const s of [-1, 1]) { mesh(new THREE.BoxGeometry(t * 1.5, .17, D - t * 2), endM, g, s * (L / 2 - t), .09, 0); mesh(new THREE.BoxGeometry(t * 1.5, .06, D - t * 2), endM, g, s * (L / 2 - t), .27, 0);
    mesh(new THREE.BoxGeometry(t * 1.5, .05, .07), endM, g, s * (L / 2 - t), .215, -.11); mesh(new THREE.BoxGeometry(t * 1.5, .05, .07), endM, g, s * (L / 2 - t), .215, .11); }
  // corner posts + bottom
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) mesh(new THREE.BoxGeometry(.035, Hh, .035), M(0xdcb07a, { roughness: .9 }), g, sx * (L / 2 - .045), Hh / 2, sz * (D / 2 - .03));
  for (let i = 0; i < 4; i++) mesh(new THREE.BoxGeometry(L - .02, .012, .075), wm, g, 0, .012, -.12 + i * .08);
  // nail heads
  const nail = M(0x6b5a45, { metalness: .4 }); for (const sx of [-1, 1]) for (const sz of [-1, 1]) for (let i = 0; i < 3; i++) mesh(new THREE.CylinderGeometry(.005, .005, .004, 6), nail, g, sx * (L / 2 - .045), .045 + i * .1, sz * (D / 2 + .001), false).rotation.x = Math.PI / 2;
  mergeStatic(g.children.slice()); // slats, ends, posts, nails: one draw per material
  // counter plaque on the front side (facing the room)
  const cv = document.createElement('canvas'); cv.width = 256; cv.height = 96; const ctx = cv.getContext('2d'), ct = new THREE.CanvasTexture(cv); ct.colorSpace = THREE.SRGBColorSpace; ct.anisotropy = MAXANI;
  const plaque = mesh(new THREE.PlaneGeometry(.2, .075), new THREE.MeshStandardMaterial({ map: ct, roughness: .7 }), g, 0, .145, D / 2 + .002, false);
  function drawCount(n) { const x = ctx, w = 256, h = 96; x.clearRect(0, 0, w, h); x.fillStyle = '#3b2412'; x.beginPath(); x.roundRect(4, 4, w - 8, h - 8, 14); x.fill(); x.strokeStyle = '#d6a861'; x.lineWidth = 4; x.stroke();
    x.fillStyle = '#ef4444'; x.beginPath(); x.arc(58, 50, 26, 0, Math.PI * 2); x.fill(); x.fillStyle = 'rgba(255,255,255,.35)'; x.beginPath(); x.arc(49, 42, 7, 0, Math.PI * 2); x.fill();
    x.fillStyle = '#16a34a'; for (let i = 0; i < 5; i++) { x.save(); x.translate(58, 26); x.rotate(i / 5 * Math.PI * 2); x.fillRect(-3, -12, 6, 12); x.restore(); }
    x.fillStyle = '#fef3c7'; x.font = `900 ${String(n).length > 3 ? 40 : 52}px ${FONT}`; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText('× ' + n, 160, 52, 150); ct.needsUpdate = true; }
  // tomatoes: real-ish size (r 8.5cm) in their own unscaled group, instanced so hundreds stay cheap
  g.scale.setScalar(1.6); // about 1m x 0.58m x 0.48m
  const tg = new THREE.Group(); scene.add(tg); tg.position.copy(g.position);
  const TR = .045, tGeo = new THREE.SphereGeometry(TR, 16, 12), tM = M(0xdc2626, { roughness: .35 }), cGeo = new THREE.ConeGeometry(TR * .5, TR * .35, 5), cM = M(0x15803d, { roughness: .7 });
  const makeTom = () => { const m = new THREE.Group(); const b = new THREE.Mesh(tGeo, tM); b.scale.y = .82; b.castShadow = true; m.add(b); const c = new THREE.Mesh(cGeo, cM); c.position.y = TR * .85; c.rotation.x = Math.PI; m.add(c); return m; };
  const NX = 9, NZ = 5, PER = NX * NZ, MAXV = PER * 5;
  const body = new THREE.InstancedMesh(tGeo, tM, MAXV), cal = new THREE.InstancedMesh(cGeo, cM, MAXV); body.castShadow = true; body.receiveShadow = true; body.count = cal.count = 0; tg.add(body, cal);
  /* a loose heap, not a grid: every other layer sits in the gaps of the one below and nests lower, each tomato is knocked off its spot, sizes and tilts vary, and the middle mounds up */
  const slot = i => { const l = Math.floor(i / PER), r = i % PER, h = hash('tom' + i), h2 = hash('tz' + i), sh = l % 2 ? .05 : 0;
    const x = clamp(-.4 + (r % NX) * .1 + sh + ((h % 21) - 10) * .0034, -.41, .41), z = clamp(-.2 + Math.floor(r / NX) * .1 + sh + ((h2 % 17) - 8) * .0036, -.21, .21);
    const mound = l ? (1 - Math.min(1, Math.hypot(x / .46, z / .26))) * .022 : 0;
    return [x, .03 + TR * .82 + l * .063 + (((h >> 3) % 9) - 4) * .0022 + mound, z, (h % 360) * Math.PI / 180]; };
  const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _e = new THREE.Euler(), _p = new THREE.Vector3(), _s = new THREE.Vector3(1, .82, 1), _s1 = new THREE.Vector3(1, 1, 1), _c = new THREE.Vector3();
  function put(i) { if (i >= MAXV) return; const [x, y, z, ry] = slot(i), hr = hash('r' + i), k = .9 + (hr % 13) * .014; _e.set(((hr % 9) - 4) * .09, ry, (((hr >> 4) % 9) - 4) * .08); _q.setFromEuler(_e); _p.set(x, y, z);
    _s.set(k, .82 * k, k); _s1.setScalar(k); body.setMatrixAt(i, _m.compose(_p, _q, _s)); _c.set(0, TR * .85 * k, 0).applyQuaternion(_q).add(_p); _e.x += Math.PI; _q.setFromEuler(_e); cal.setMatrixAt(i, _m.compose(_c, _q, _s1));
    body.count = cal.count = Math.max(body.count, i + 1); body.instanceMatrix.needsUpdate = cal.instanceMatrix.needsUpdate = true; body.computeBoundingSphere(); cal.computeBoundingSphere(); }
  let shown = pomoTotal(); for (let i = 0; i < Math.min(shown, MAXV); i++) put(i); drawCount(shown);
  function reset(n) { body.count = cal.count = 0; for (let i = 0; i < Math.min(n, MAXV); i++) put(i); shown = n; drawCount(n); }
  return { g, makeTom, put, reset, drawCount, MAXV, get shown() { return shown; }, set shown(v) { shown = v; }, slotWorld(i) { const [x, y, z] = slot(Math.min(i, MAXV - 1)); return new THREE.Vector3(x, y + (i >= MAXV ? .08 : 0), z).add(tg.position); }, busy: false };
})();
const handTom = crate.makeTom(); scene.add(handTom); handTom.visible = false;

/* ---------- the intern's paper bag of tomatoes: she brings it in every morning (10-15, weekends 30-35) and, on each finished
   pomodoro, grabs one without looking and lobs it backwards over her head into the crate ---------- */
const TBAG_AT = [3.72, .92];
/* the bag stands ON the rug (top at y .02), not inside it: sunk into the rug its floor vanished and it looked bottomless */
const TBAG_Y = Math.hypot(TBAG_AT[0], TBAG_AT[1]) < RV * .62 * Math.cos(Math.PI / 8) ? .021 : 0;
const tbag = (() => {
  const g = new THREE.Group(); scene.add(g); g.visible = false;
  const W = .25, D = .16, H = .3; /* a paper grocery bag: thin walls, folded-in sides, zig-zag cut top */
  const fib = (x, w, h) => { x.fillStyle = '#b8895a'; x.fillRect(0, 0, w, h); for (let i = 0; i < 500; i++) { x.fillStyle = i % 2 ? 'rgba(95,60,28,.09)' : 'rgba(245,215,170,.1)'; x.fillRect((i * 97) % w, (i * 61) % h, 1 + (i % 3), 5 + (i % 11)); }
    x.strokeStyle = 'rgba(80,48,18,.13)'; x.lineWidth = 1.5; for (let i = 0; i < 6; i++) { const X = (i * 53 + 17) % w; x.beginPath(); x.moveTo(X, 0); x.lineTo(X + ((i % 3) - 1) * 6, h); x.stroke(); } /* soft vertical creases */ };
  const front = canvasTex(256, 308, (x, w, h) => { fib(x, w, h);
    x.fillStyle = 'rgba(150,32,22,.8)'; x.beginPath(); x.arc(w / 2, h * .36, 30, 0, Math.PI * 2); x.fill(); x.fillStyle = 'rgba(40,110,40,.85)'; for (let i = 0; i < 5; i++) { x.save(); x.translate(w / 2, h * .36 - 26); x.rotate(i / 5 * Math.PI * 2); x.fillRect(-4, -12, 8, 12); x.restore(); }
    x.fillStyle = 'rgba(110,30,18,.85)'; x.textAlign = 'center'; x.font = `900 32px ${FONT}`; x.fillText('토마토 농장', w / 2, h * .68); x.font = `800 17px ${FONT}`; x.fillText('FRESH · 산지직송', w / 2, h * .8); });
  const plain = canvasTex(160, 300, fib);
  const fm = new THREE.MeshStandardMaterial({ map: front, roughness: .95 }) /* print on the outside only */, pm = new THREE.MeshStandardMaterial({ map: plain, roughness: .95, side: THREE.DoubleSide });
  /* a paper panel: a little wrinkled; front/back bulge out with the tomatoes, the sides fold in along the middle (the gusset), the top is the zig-zag cut edge, flared out a touch */
  const panel = (w, nx, gus, seed) => { const g = new THREE.PlaneGeometry(w, H, nx, 12), q = g.attributes.position;
    for (let i = 0; i < q.count; i++) { const x = q.getX(i), y = q.getY(i), u = (y + H / 2) / H, ex = 1 - Math.abs(x) / (w / 2);
      let z = ex < 1e-4 || u < 1e-4 ? 0 : ((hash(seed + i) % 1000) / 1000 - .5) * .006;
      z += gus ? -.04 * ex * (.2 + .8 * u) : .012 * (1 - (2 * x / w) ** 2) * Math.sin(Math.PI * Math.min(1, u * 1.15));
      z += .01 * Math.max(0, (u - .86) / .14) ** 2;
      let Y = y; if (u > .999) Y += Math.round((x + w / 2) / (w / nx)) % 2 ? .008 : -.003;
      q.setXYZ(i, x, Y, z); } g.computeVertexNormals(); return g; };
  for (const s of [1, -1]) { const f = mesh(panel(W, 16, false, 'bf' + s), fm, g, 0, H / 2, s * D / 2); f.rotation.y = s > 0 ? 0 : Math.PI; f.receiveShadow = true; const fi = mesh(f.geometry, pm, g, 0, H / 2, s * (D / 2 - .002), false); fi.rotation.y = s > 0 ? Math.PI : 0; /* plain kraft inside */
    const sd = mesh(panel(D, 10, true, 'bs' + s), pm, g, s * W / 2, H / 2, 0); sd.rotation.y = s * Math.PI / 2; sd.receiveShadow = true; }
  mesh(new THREE.BoxGeometry(W + .004, .01, D + .004), pm, g, 0, .005, 0, false); /* a real, solid floor */
  /* tomatoes: always filled to the brim (a packed top layer + a little heap above the zig-zag edge), whatever the count (real size: r 4.5cm in the world, whatever the bag scale) */
  const MAXT = 40, TR = .045, tGeo = new THREE.SphereGeometry(TR, 16, 12), cGeo = new THREE.ConeGeometry(TR * .5, TR * .35, 5);
  const body = new THREE.InstancedMesh(tGeo, M(0xffffff, { roughness: .35 }), MAXT), cal = new THREE.InstancedMesh(cGeo, M(0x15803d, { roughness: .7 }), MAXT);
  { const TC = [0xdc2626, 0xdc2626, 0xe0352a, 0xc81e1e, 0xb91c1c, 0xe5482a, 0xea580c, 0xd6361f], c = new THREE.Color(); for (let i = 0; i < MAXT; i++) body.setColorAt(i, c.setHex(TC[hash('tc' + i) % TC.length])); body.instanceColor.needsUpdate = true; } /* not all the same red: a few riper, a couple still orange */
  body.castShadow = true; body.receiveShadow = true; body.count = cal.count = 0; body.frustumCulled = cal.frustumCulled = false; g.add(body, cal);
  const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _e = new THREE.Euler(), _p = new THREE.Vector3(), _s = new THREE.Vector3(), _c = new THREE.Vector3();
  let sc = 1, n0 = 0;
  /* slot i in bag units: layers of nx × nz, every other layer in the gaps of the one below, each one nudged and tilted */
  function slot(i) { const r = TR / sc, nx = Math.max(1, Math.floor((W - .012) / (2 * r))), nz = Math.max(1, Math.floor((D - .012) / (2 * r))), per = nx * nz, l = Math.floor(i / per), k = i % per, h = hash('tb' + i), off = l % 2 ? r * .5 : 0;
    const x = clamp(-(nx - 1) * r + (k % nx) * 2 * r + off + ((h % 11) - 5) * r * .06, -W / 2 + r + .004, W / 2 - r - .004), z = clamp(-(nz - 1) * r + Math.floor(k / nx) * 2 * r + off + (((h >> 4) % 11) - 5) * r * .06, -D / 2 + r + .004, D / 2 - r - .004);
    const top = H - r * .55, y = l === 0 ? top - ((h >> 8) % 5) * r * .05 : top + r * 1.2; /* layer 0 = the top layer, layer 1 = the heap on it */
    return [l ? x * .6 : x, y, l ? z * .5 : z, h]; }
  const full = () => { const r = TR / sc, nx = Math.max(1, Math.floor((W - .012) / (2 * r))), nz = Math.max(1, Math.floor((D - .012) / (2 * r))); return Math.min(MAXT, nx * nz + Math.max(1, Math.round(nx * nz * .35))); };
  function set(n) { n = n > 0 ? full() : 0; n0 = n; const k = 1 / sc;
    for (let i = 0; i < n; i++) { const [x, y, z, h] = slot(i); _e.set(((h % 9) - 4) * .09, (h % 360) * Math.PI / 180, (((h >> 5) % 9) - 4) * .08); _q.setFromEuler(_e); _p.set(x, y, z); _s.set(k, .82 * k, k);
      body.setMatrixAt(i, _m.compose(_p, _q, _s)); _c.set(0, TR * .85 * k, 0).applyQuaternion(_q).add(_p); _e.x += Math.PI; _q.setFromEuler(_e); _s.setScalar(k); cal.setMatrixAt(i, _m.compose(_c, _q, _s)); }
    body.count = cal.count = n; body.instanceMatrix.needsUpdate = cal.instanceMatrix.needsUpdate = true; }
  g.position.set(TBAG_AT[0], TBAG_Y, TBAG_AT[1]); g.rotation.y = -.35;
  return { g, set, H, get sc() { return sc; }, set sc(v) { sc = v; g.scale.setScalar(v); },
    top(v) { const [x, y, z] = slot(Math.max(0, n0 - 1)); g.updateMatrixWorld(true); return v.set(x, y, z).applyMatrix4(g.matrixWorld); } };
})();
let TB = (() => { try { return JSON.parse(localStorage.getItem('onepct.tbag')) || null; } catch (e) { return null; } })();
const tbSave = () => { try { localStorage.setItem('onepct.tbag', JSON.stringify(TB)); } catch (e) { } };
const isWeekend = () => { const [y, m, d] = A.today().split('-').map(Number); const w = new Date(y, m - 1, d).getDay(); return w === 0 || w === 6; };
function tbFresh() { const d = A.today(), wk = isWeekend(), h = hash('tbag' + d); TB = { d, n: wk ? 30 + h % 6 : 10 + h % 6, cap: wk ? 35 : 15, wk, placed: false }; tbSave(); }
function tbShow() { const ok = !!(TB && TB.placed && TB.d === A.today()); tbag.g.visible = ok; if (TB) { tbag.sc = TB.wk ? 1.85 : 1.5; /* a proper grocery bag, easy to spot next to her chair */ tbag.set(TB.n, TB.cap); } }
const tbReady = () => !!(TB && TB.placed && TB.n > 0 && tbag.g.visible);
if (!TB || TB.d !== A.today() || !TB.placed) intern.out = true; // a new day: she isn't in yet, she walks in with today's bag
async function internArrive() {
  if (intern.errand === 'arrive') return;
  Object.assign(intern, { gone: false, out: true, errand: 'arrive', where: 'away', state: 'stand', pose: null, act: 'listen', walking: false }); drawLaptop('off');
  if (!TB || TB.d !== A.today()) tbFresh(); tbShow(); tbag.g.visible = true; iHeld = 'tbag'; /* same day + not placed yet (arrival was cut short): same bag, she brings it again */
  try {
    for (let k = 0; k < 90 && (introOn || pomoScene || night.swapping); k++) await wait(1);
    /* the ethos letter opens on every launch: she walks in with her bag only after it's closed, so the arrival is never hidden behind it */
    for (let k = 0; k < 600 && (document.querySelector('.ethos,.rules') || (ethosN === 0 && k < 14)); k++) await wait(.5);
    await wait(1.2 + Math.random());
    intern.x = DOUT[0]; intern.z = DOUT[1]; intern.yaw = intern.yawT = yawOut() + Math.PI; intern.pose = 'carry'; intern.out = false;
    if (doorA > -.1) await doorTo(-.16, .9);
    await walkI([DIN]); intern.yawT = yawOut(); await wait(.25);
    sayI(TB.wk ? '좋은 주말 아침이에요~ 🙋‍♀️' : one(['안녕하세요~ 출근했습니다! 🙋‍♀️', '좋은 아침이에요 선배님! ☀️', '굿모닝~ 🍅']), 1.6);
    try { if (A.S.set.dog !== 0 && !dogStop() && !dog.hold && !(dog.sayT > 0)) { dog.wag = 2.6; setTimeout(() => { if (!dogStop() && !(dog.sayT > 0)) sayD(['멍! 🐾 (꼬리 살랑살랑)', '왈! 왔어요? 🐶'][Math.floor(Math.random() * 2)], 1.4); }, 1700); } } catch (e) { } /* the dog notices her coming in */
    await doorTo(0, .9); sfx.thunk(); openers.clear();
    await walkI([[4.2, 1.1], [3.6, 1.55], INT_SEAT]);
    intern.yawT = Math.PI / 2; await wait(.45);                       // turn to the side of the desk
    intern.pose = 'stoop'; await wait(.3); iHeld = null;
    const a = tbag.g.position.clone(), b = new THREE.Vector3(TBAG_AT[0], TBAG_Y, TBAG_AT[1]), r0 = tbag.g.rotation.y;
    await step(.55, u => { const e = ease(u); tbag.g.position.lerpVectors(a, b, e); tbag.g.rotation.y = lerp(r0, -.35, e); });
    if (alarmOn()) noise(.35, 1400, 500, .05); TB.placed = true; tbSave(); tbShow(); await wait(.3);
    intern.pose = null; intern.yawT = Math.PI; intern.state = 'sit'; await wait(.5);
    if (TB.wk) { intern.pose = 'cheer'; sayI('오늘은 혹시 몰라서 토마토 넉넉히 가져왔어요! 🍅🍅🍅', 2.8); await wait(1.4); intern.pose = null;
      setTimeout(() => { if (calm()) say(`${TB.n}개…? 오늘 하루 종일 집중하라는 거지? 😅`, 2.2); }, 1700); }
    else sayI(one([`오늘 몫 토마토 ${TB.n}개 챙겨 왔어요 🍅`, '뽀모도로 하실 때마다 하나씩 넣을게요 🍅', '토마토 장전 완료! 🍅']), 2.2);
  } catch (e) { console.error(e); }
  iHeld = null; if (TB) { TB.placed = true; tbSave(); } tbShow(); intern.out = false;
  Object.assign(intern, { errand: null, pose: null, state: 'sit', where: 'desk', yawT: Math.PI, act: pomoEnd ? 'focus' : 'nap', actT: pomoEnd ? 9e9 : 2 });
  if (Math.hypot(intern.x - INT_SEAT[0], intern.z - INT_SEAT[1]) > .05) { intern.x = INT_SEAT[0]; intern.z = INT_SEAT[1]; }
}
const tbDue = () => !TB || TB.d !== A.today() || !TB.placed; /* today's bag isn't beside her chair yet */
/* the home-screen app often resumes without reloading, so a new morning (or a cut-short arrival) is also caught here: she steps out and walks in with today's bag */
const tbCheck = () => { if (document.hidden || !tbDue() || intern.errand || intern.gone || inter.on || introOn || pomoScene || panicOn || night.swapping || nightPhase() === 'sleep') return; if (intern.where === 'desk' || intern.out) internArrive(); };
setInterval(tbCheck, 20e3); document.addEventListener('visibilitychange', () => { if (!document.hidden) setTimeout(tbCheck, 2500); });
setTimeout(() => { if (tbDue()) { if (nightPhase() === 'sleep') { intern.out = false; tbag.g.visible = false; } else internArrive(); } else { tbShow(); if (nightPhase() === 'sleep') tbag.g.visible = false; } }, 900);
let tossN = 0;
async function tossTomato(i) {
  intern.errand = 'toss';
  try {
    intern.pose = 'toss0'; await wait(.2);
    iIK.item = handTom; iIK.mode = 'reach'; iIK.target.copy(tbag.g.position); iIK.target.y = Math.max(tbag.top(tmp3).y + .02, .02 + tbag.H * tbag.sc - .04);
    await step(.6, u => iIK.k = ease(u));
    handTom.visible = true; heldI = handTom; TB.n = Math.max(0, TB.n - 1); tbSave(); tbShow(); if (alarmOn()) noise(.18, 2200, 900, .035);
    await wait(.12);
    intern.pose = 'toss1'; await step(.4, u => iIK.k = 1 - ease(u)); iIK.k = 0; iIK.mode = null; iIK.item = null;
    await wait(.22);
    intern.pose = 'toss2'; await wait(.1);
    heldI = null; const from = handTom.position.clone(), to = crate.slotWorld(i), top = Math.max(from.y, to.y) + .5, c = 2 * top - (from.y + to.y) / 2;
    if (alarmOn()) noise(.12, 900, 400, .03);
    await step(.85, u => { handTom.position.set(lerp(from.x, to.x, u), (1 - u) * (1 - u) * from.y + 2 * u * (1 - u) * c + u * u * to.y, lerp(from.z, to.z, u)); handTom.rotation.x += .25; handTom.rotation.z += .11; });
    crate.put(i); handTom.visible = false; if (alarmOn()) { noise(.1, 420, 160, .12); beep(880, .08, .04, 'sine', .05); }
    await wait(.2); intern.pose = 'toss0'; await wait(.35);
  } catch (e) { console.error(e); }
  heldI = null; handTom.visible = false; if (iIK.item === handTom) { iIK.k = 0; iIK.mode = null; iIK.item = null; }
  intern.pose = null; intern.errand = null; tossN++;
}
addEventListener('onepct:data', () => { const n = pomoTotal(); if (crate.busy) return; if (n < crate.shown) { crate.reset(n); } else if (n > crate.shown) { for (let i = crate.shown; i < n; i++) crate.put(i); crate.shown = n; crate.drawCount(n); } });
async function crateRun() {
  if (crate.busy) return; crate.busy = true;
  try {
    while (crate.shown < pomoTotal()) {
      const i = crate.shown;
      let ok = false, toss = false;
      if (intern.here && !intern.gone) for (let k = 0; k < 40; k++) { if (internFree() && !iIK.mode && tbReady()) { toss = true; break; } if (ok = internFree() && !pomoEnd) break; await wait(3); }
      if (toss) { await tossTomato(i); crate.shown = i + 1; crate.drawCount(crate.shown); const n = crate.shown;
        sayI(TB.n === 0 ? '앗, 오늘 토마토 다 썼어요! 내일 또 가져올게요 🥲' : n % 10 === 0 ? `벌써 ${n}개! 🍅🎉` : tossN === 1 ? '(안 보고) 골인~ 🍅' : one([`${n}개째 🍅`, '(쳐다도 안 봄) 🍅', '들어갔죠? 😎', `${n}개째~ 오늘도 순항 🍅`]), 1.8);
        if (tossN === 1 && calm()) setTimeout(() => { if (calm()) say('…방금 안 보고 던진 거야? 👀', 1.8); }, 1500); continue; }
      if (!ok) { // nobody to carry it: it drops in by itself
        const to = crate.slotWorld(i); handTom.visible = true; await step(.6, u => handTom.position.set(to.x, to.y + (1 - u) * (1 - u) * .8, to.z)); handTom.visible = false; crate.put(i);
        crate.shown = i + 1; crate.drawCount(crate.shown); continue;
      }
      intern.errand = 'tomato'; intern.where = 'away'; intern.pose = null; intern.act = 'listen'; drawLaptop('off');
      try {
        sayI(['🍅 하나 넣고 올게요!', '뽀모도로 적립하러 가요 🍅', '토마토 배달~ 🍅'][i % 3], 1.6); await wait(.6);
        handTom.visible = true; heldI = handTom; intern.pose = 'can';
        await walkI([INT_STAND, CRATE_STAND]); intern.yawT = -Math.PI / 2; await wait(.45); intern.pose = 'can'; await wait(.3);
        heldI = null; const from = handTom.position.clone(), to = crate.slotWorld(i);
        intern.pose = 'cheer'; await step(.6, u => { const h = u; handTom.position.set(lerp(from.x, to.x, h), lerp(from.y, to.y, u) + 4 * .45 * u * (1 - u), lerp(from.z, to.z, h)); handTom.rotation.x += .2; });
        crate.put(i); handTom.visible = false;
        crate.shown = i + 1; crate.drawCount(crate.shown); if (alarmOn()) beep(880, .08, .04, 'sine', 0);
        sayI(crate.shown % 10 === 0 ? `벌써 ${crate.shown}개! 🍅🎉` : `${crate.shown}개째 🍅`, 1.6); await wait(.6); intern.pose = null;
        await walkI([INT_STAND, INT_SEAT]);
      } catch (e) { console.error(e); }
      heldI = null; handTom.visible = false;
      Object.assign(intern, { errand: null, pose: null, state: 'sit', where: 'desk', yawT: Math.PI, act: 'nap', actT: 0 });
      if (Math.hypot(intern.x - INT_SEAT[0], intern.z - INT_SEAT[1]) > .05) { intern.x = INT_SEAT[0]; intern.z = INT_SEAT[1]; }
    }
  } finally { crate.busy = false; }
}
/* ---------- 🐕 golden retriever: own bed, roams, runs, barks, scratches the vending machines, peeks into the tomato crate, begs at meals ----------
   solid against furniture (planner with a dog-sized pad) and against people (they are boxes in its plan, it waits/yields at runtime, and people plan around it) */
const BED = [-1.35, 3.2], _ny = new THREE.Vector3(0, 1, 0), _nv = new THREE.Vector3();
const dog = (() => {
  const fur = M(0xd4953f, { roughness: .92 }), light = M(0xeac48a, { roughness: .95 }), darkF = M(0xb8772e, { roughness: .92 }), blk = M(0x111111, { roughness: .3 }), pink = M(0xe56b7a, { roughness: .6 });
  const root = new THREE.Group(); scene.add(root);
  const rollG = new THREE.Group(); root.add(rollG); // rolls the whole body onto its side / back for sleeping
  const hipG = new THREE.Group(); rollG.add(hipG); hipG.position.set(0, .42, -.2);
  const spine = new THREE.Group(); hipG.add(spine);
  const cap = (r, l, mat, par, x, y, z, rx = 0) => { const m = mesh(new THREE.CapsuleGeometry(r, l, 6, 12), mat, par, x, y, z); m.rotation.x = rx; return m; };
  const torso = cap(.15, .36, fur, spine, 0, .05, .2, Math.PI / 2); torso.scale.x = .88; // torso
  const chest = mesh(new THREE.SphereGeometry(.14, 16, 12), light, spine, 0, .02, .36); chest.scale.set(.85, 1, .9); // chest fluff
  const belly = cap(.06, .2, light, spine, 0, -.07, .18, Math.PI / 2); belly.scale.x = .9;        // belly feathering
  const neck = cap(.085, .14, fur, spine, 0, .15, .43, -.75);               // neck
  const head = new THREE.Group(); spine.add(head); head.position.set(0, .25, .5);
  const skull = mesh(new THREE.SphereGeometry(.115, 18, 14), fur, head, 0, 0, 0); skull.scale.set(.95, 1, 1.05);
  const muzzle = cap(.055, .08, light, head, 0, -.035, .12, Math.PI / 2);   // muzzle
  const noseM = mesh(new THREE.SphereGeometry(.026, 10, 8), blk, head, 0, -.012, .205); // nose
  const jaw = new THREE.Group(); head.add(jaw); jaw.position.set(0, -.07, .06);
  const jawM = mesh(new THREE.BoxGeometry(.07, .022, .1), light, jaw, 0, 0, .05);
  const tongue = mesh(new THREE.CapsuleGeometry(.019, .035, 6, 14), M(0xf07a8c, { roughness: .3 }), jaw, 0, .01, .1, false); tongue.rotation.x = Math.PI / 2 + .25; tongue.scale.set(1.05, 1, .3); // soft, wet, a little droopy
  const eyes = [-1, 1].map(s => mesh(new THREE.SphereGeometry(.017, 10, 8), blk, head, s * .05, .04, .088, false));
  const ears = [-1, 1].map(s => { const e = new THREE.Group(); head.add(e); e.position.set(s * .095, .06, -.005); const m = mesh(new THREE.SphereGeometry(.07, 12, 10), darkF, e, s * .018, -.075, 0); m.scale.set(.35, 1, .72); e.rotation.z = s * .22; return e; });
  const leg = (par, x, y, z, thick) => { const g = new THREE.Group(); par.add(g); g.position.set(x, y, z);
    cap(thick, .12, fur, g, 0, -.1, 0); const k = new THREE.Group(); g.add(k); k.position.y = -.21;
    cap(.036, .13, fur, k, 0, -.09, 0); mesh(new THREE.SphereGeometry(.044, 10, 8), light, k, 0, -.185, .02).scale.set(1, .6, 1.3); return { g, k }; };
  const FL = [leg(spine, -.085, 0, .4, .046), leg(spine, .085, 0, .4, .046)], BL = [leg(hipG, -.085, 0, 0, .062), leg(hipG, .085, 0, 0, .062)];
  const tail = []; { let par = hipG, pz = -.06; for (let i = 0; i < 4; i++) { const g = new THREE.Group(); par.add(g); g.position.set(0, i ? 0 : .07, pz); cap(.034 - i * .006, .09, i ? light : fur, g, 0, 0, -.06, Math.PI / 2); tail.push(g); par = g; pz = -.12; } }
  const collar = mesh(new THREE.TorusGeometry(.08, .014, 6, 18), M(0xdc2626, { roughness: .5 }), spine, 0, .13, .45, false); collar.rotation.x = Math.PI / 2 - .75;
  const tag = mesh(new THREE.CylinderGeometry(.018, .018, .006, 10), M(0xfacc15, { metalness: .8, roughness: .3 }), spine, 0, .07, .5, false); tag.rotation.x = Math.PI / 2 - .3;
  // neck joint: from the shoulders to the head, re-aimed every frame (dogTick); it carries the collar
  const nk = new THREE.Group(); spine.add(nk); nk.position.set(0, .12, .39);
  collar.geometry = new THREE.TorusGeometry(.112, .012, 8, 36); collar.rotation.set(Math.PI / 2, 0, 0); collar.position.set(0, .1, 0); nk.add(collar);
  tag.position.set(0, .078, .125); tag.rotation.set(Math.PI / 2, 0, 0); nk.add(tag);
  // the visible dog is one skinned mesh on this rig (corner.js, tools/blender/dog_skin.py); these shapes are its stand-in until it loads
  setTimeout(() => dressDog({ gltf: gltfL, renderer, dog, S0, isLite: () => lite, eyes, hide: [torso, chest, belly, neck, skull, muzzle, noseM, jawM, ...ears.map(e => e.children[0]), ...[...FL, ...BL].flatMap(l => [l.g.children[0], l.k.children[0], l.k.children[1]]), ...tail.map(t => t.children[0])],
    bones: { spine, neck: nk, head, jaw, earL: ears[0], earR: ears[1], fL: FL[0].g, fkL: FL[0].k, fR: FL[1].g, fkR: FL[1].k, bL: BL[0].g, bkL: BL[0].k, bR: BL[1].g, bkR: BL[1].k, t0: tail[0], t1: tail[1], t2: tail[2], t3: tail[3] } }));
  // bed: round cushion with a soft rim, a bone toy and a water bowl
  const bedG = new THREE.Group(); scene.add(bedG); bedG.position.set(BED[0], 0, BED[1]); bedG.userData.solid = true;
  const rim = mesh(new THREE.TorusGeometry(.56, .12, 10, 32), M(0x9a3412, { roughness: 1 }), bedG, 0, .1, 0); rim.rotation.x = Math.PI / 2; rim.scale.z = .9;
  const bedBase = mesh(new THREE.CylinderGeometry(.6, .62, .07, 32), M(0x7c2d12, { roughness: 1 }), bedG, 0, .035, 0);
  const bedCush = mesh(new THREE.CylinderGeometry(.5, .5, .05, 32), new THREE.MeshStandardMaterial({ roughness: 1, map: canvasTex(128, 128, (x, w, h) => { x.fillStyle = '#fde68a'; x.fillRect(0, 0, w, h); x.fillStyle = 'rgba(180,83,9,.35)';
    for (const [px, py] of [[40, 40], [86, 70], [46, 92]]) { x.beginPath(); x.arc(px, py, 9, 0, Math.PI * 2); x.fill(); for (let i = 0; i < 4; i++) { x.beginPath(); x.arc(px - 10 + i * 7, py - 12 - (i % 3 ? 2 : 0), 3.5, 0, Math.PI * 2); x.fill(); } } }) }), bedG, 0, .075, 0);
  const bone = new THREE.Group(); bedG.add(bone); bone.position.set(.8, .02, -.28); bone.rotation.y = .7; const bm = M(0xf5f5f4, { roughness: .6 });
  mesh(new THREE.CylinderGeometry(.015, .015, .14, 8), bm, bone, 0, 0, 0, false).rotation.z = Math.PI / 2; for (const sx of [-1, 1]) for (const sz of [-1, 1]) mesh(new THREE.SphereGeometry(.022, 8, 6), bm, bone, sx * .07, 0, sz * .016, false);
  swapModel('models/bone.glb', bone, bone.children.slice(), m => m.position.y = -.02);
  const bowl = mesh(new THREE.CylinderGeometry(.11, .085, .06, 18, 1, true), M(0x94a3b8, { metalness: .8, roughness: .25, side: THREE.DoubleSide }), bedG, -.82, .03, -.24, false);
  const water = mesh(new THREE.CircleGeometry(.094, 24), M(0x7dd3fc, { roughness: .1, transparent: true, opacity: .8 }), bedG, -.82, .045, -.24, false); water.rotation.x = -Math.PI / 2; bedG.userData.water = water;
  swapModel('models/bowl.glb', bedG, [bowl], m => m.position.set(-.82, 0, -.24));
  const S0 = { hipY: .42, pitch: 0, fl: 0, bl: 0, fk: 0, bk: 0, hp: 0, hy: 0, hz: 0, tailUp: -.35, tailY: 0, jaw: 0, roll: 0, rollY: 0, bend: 0, fs: 0, bs: 0, fks: 0, bks: 0, neck: 0, cx: 0, cz: 0 };
  const aimNeck = () => { _nv.subVectors(head.position, nk.position); const l = _nv.length() || 1; nk.quaternion.setFromUnitVectors(_ny, _nv.divideScalar(l)); nk.scale.set(1, l / .17, 1); return l; };
  return { neckG: nk, aimNeck, collarM: collar, tagM: tag, bedOld: [rim, bedBase, bedCush], root, rollG, torso, chest, belly, sleepPose: 'flop', hipG, spine, head, jaw, tongue, eyes, ears, FL, BL, tail, bedG, bowl, cur: { ...S0 }, S0,
    x: BED[0], z: BED[1], yaw: .6, yawT: .6, pose: 'lie', path: null, speed: 1, run: false, ph: 0, moving: false, waitT: 0, wag: 1, scratch: false, bark: 0, sayT: 0, look: null, sleep: false, beg: null, mode: 'bed', y: 0, inBed: true };
})();
const bDog = document.createElement('div'); bDog.className = 'bub'; bDog.id = 'bDog'; bDog.setAttribute('aria-hidden', 'true'); bWork.parentNode.appendChild(bDog);
function sayD(t, d = 1.4) { dog.sayT = d; bDog.textContent = '🐕 ' + t; }
function woof(delay = 0, big = 1) { if (!alarmOn()) return; const c = actx(); if (!c) return; const t = c.currentTime + delay, o = c.createOscillator(), o2 = c.createOscillator(), f = c.createBiquadFilter(), g = c.createGain();
  o.type = 'sawtooth'; o2.type = 'square'; o.frequency.setValueAtTime(560 * big, t); o.frequency.exponentialRampToValueAtTime(190, t + .14); o2.frequency.setValueAtTime(280 * big, t); o2.frequency.exponentialRampToValueAtTime(120, t + .14);
  f.type = 'bandpass'; f.frequency.value = 850; f.Q.value = 1.1; g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(.16, t + .012); g.gain.exponentialRampToValueAtTime(.0001, t + .17);
  o.connect(f); o2.connect(f); f.connect(g); g.connect(c.destination); o.start(t); o2.start(t); o.stop(t + .2); o2.stop(t + .2); noise(.06, 1800, 600, .05, delay); }
function whine(delay = 0) { if (!alarmOn()) return; const c = actx(); if (!c) return; const t = c.currentTime + delay, o = c.createOscillator(), g = c.createGain(); o.type = 'sine';
  o.frequency.setValueAtTime(850, t); o.frequency.linearRampToValueAtTime(1350, t + .25); o.frequency.linearRampToValueAtTime(950, t + .55); g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(.035, t + .06); g.gain.exponentialRampToValueAtTime(.0001, t + .6);
  o.connect(g); g.connect(c.destination); o.start(t); o.stop(t + .65); }
function dogBox() { try { return dog.root.visible ? personBox(dog.x, dog.z, .36) : null; } catch (e) { return null; } }
const people = () => { const L = []; if (!W.out) L.push([W.x, W.z, W.walking]); try { if (intern.here && !intern.gone && !intern.out) L.push([intern.x, intern.z, intern.walking]); } catch (e) { } return L; };
// furniture only, dog-sized pad: used for the runtime checks (yielding, sliding)
const dogSolid = (x, z) => OBST.some(o => x > o[0] - .3 && x < o[1] + .3 && z > o[2] - .3 && z < o[3] + .3) || Math.hypot(x, z) > AP - .9;
function dogPlan(to) {
  const P0 = PAD; PAD = .42; refreshObst(); DYN = [workerBox(), internBox()].filter(Boolean);
  try { return plan([dog.x, dog.z], to); } finally { PAD = P0; DYN = []; }
}
function dogGo(to, run = false) {
  return new Promise(res => { const prev = dog.res; dog.res = null; if (prev) prev(); dog.inBed = false; dog.run = run; dog.target = to; dog.path = dogPlan(to); dog.replan = 0; dog.waitT = 0; dog.res = res; dog.pose = 'walk'; });
}
const dogArrive = () => { const r = dog.res; dog.res = null; dog.path = null; dog.moving = false; if (r) r(); };
function dogFree() { // a random open spot in the room
  for (let i = 0; i < 40; i++) { const a = Math.random() * Math.PI * 2, r = 1.2 + Math.random() * 4.6, p = [Math.sin(a) * r, Math.cos(a) * r];
    const P0 = PAD; PAD = .42; const ok = !blockedAt(p[0], p[1]); PAD = P0; if (ok && Math.hypot(p[0] - dog.x, p[1] - dog.z) > 1.2) return p; }
  return [BED[0] + .9, BED[1] - .9];
}
const faceTo = (x, z) => { dog.yawT = Math.atan2(x - dog.x, z - dog.z); };
const dogDine = () => { const L = [];
  if (!W.out && W.state === 'sit' && Math.hypot(W.x - TABLE_SEAT[0], W.z - TABLE_SEAT[1]) < .45) L.push(['W', W.x, W.z]);
  try { if (intern.atTable && !intern.out) L.push(['I', intern.x, intern.z]); } catch (e) { } return L; };
const dogStop = () => nightPhase() === 'sleep' || !!pomoEnd || W.state === 'lie';
// sleeps in slices so meals/night interrupt quickly
async function dogWait(s, until) { for (let k = 0; k < s; k += .5) { await wait(.5); if (until && until()) return true; } return false; }
async function dogBed(minS, maxS) {
  if (Math.hypot(dog.x - BED[0], dog.z - BED[1]) > .15) await dogGo(BED);
  dog.inBed = true; dog.yawT = .6 + Math.random() * .6; dog.pose = 'lie'; dog.wag = .2;
  const bossAsleep = () => nightPhase() === 'sleep' || W.state === 'lie';
  const fallAsleep = () => { if (dog.sleep) return; dog.sleepPose = ['flop', 'belly', 'paws'][Math.floor(Math.random() * 3)]; dog.sleep = true; sayD(['Zzz… 💤', '(쿨쿨) 💤', '(꿈나라) 🌙'][Math.floor(Math.random() * 3)], 1.6); };
  const napT = bossAsleep() ? .8 : Math.random() < .65 ? 3 + Math.random() * 5 : 1e9;
  const dur = minS + Math.random() * (maxS - minS); let t0 = 0;
  while (t0 < dur || dogStop()) { await wait(bossAsleep() && !dog.sleep ? .4 : 1); t0 += 1; if (t0 >= napT || bossAsleep()) fallAsleep(); if (dog.sleep && Math.random() < .04) sayD('Zzz… 💤', 1.4);
    if (dog.hold && !dogStop()) break; if (!dogStop() && dogDine().length && t0 > 3) break; if (t0 > 600 && !dogStop()) break; }
  if (dog.sleep) { dog.sleep = false; dog.pose = 'lie'; await wait(1.2); dog.pose = 'stretch'; await wait(1.4); } dog.pose = 'stand'; dog.wag = 1; await wait(.6);
}
async function dogBeg() {
  const L = dogDine(); if (!L.length) return; const [who, px, pz] = L[Math.floor(Math.random() * L.length)];
  // a spot beside the diner, on the open side, facing them
  const dx = px - TABLE[0], dz = pz - TABLE[1], n = Math.hypot(dx, dz) || 1, ux = dx / n, uz = dz / n;
  const cands = [[px + uz * .62 + ux * .12, pz - ux * .62 + uz * .12], [px - uz * .62 + ux * .12, pz + ux * .62 + uz * .12]];
  const spot = cands.find(c => !dogSolid(c[0], c[1])) || cands[0];
  sayD(['킁킁… 냄새 좋다 🍱', '(꼬리 살랑살랑)', '저 여기 있어요… 👀'][Math.floor(Math.random() * 3)], 1.6);
  await dogGo(spot); faceTo(px, pz); dog.pose = 'beg'; dog.look = who; dog.wag = 1.3;
  for (let s = 0; s < 240 && dogDine().some(d => d[0] === who) && !dogStop(); s += 1) {
    await wait(1); faceTo(who === 'W' ? W.x : intern.x, who === 'W' ? W.z : intern.z);
    if (Math.random() < .12) { whine(); sayD(['낑… 🥺', '한 입만요… 🥺', '(초롱초롱 👀)', '(침 꼴깍)'][Math.floor(Math.random() * 4)], 1.6); dog.paw = 1.2; }
    if (Math.random() < .04 && who === 'W' && calm() && Math.random() < .5) say(['안 돼, 이건 사람 밥이야 😅', '그 눈빛 반칙이다…', '아까 사료 먹었잖아 🐶'][Math.floor(Math.random() * 3)], 2);
  }
  dog.look = null; dog.pose = 'stand'; dog.wag = 1;
}
async function dogVend() {
  const m = Math.random() < .5 ? vendG : sodaG; const mz = m.position.z;
  sayD(['간식 냄새…! 🍪', '킁킁킁 🐽'][Math.floor(Math.random() * 2)], 1.2);
  await dogGo([-2.74, mz + (Math.random() - .5) * .2]); faceTo(-3.6, dog.z); await wait(.4);
  dog.pose = 'rear'; dog.rearH = .62; dog.scratch = true; dog.wag = 1.5;
  for (let i = 0; i < 6; i++) { await wait(.55); if (alarmOn()) noise(.07, 2600, 1400, .03); if (i === 2) { whine(); sayD(['멍! 이거 열어줘!', '낑낑… 간식…', '(박박박)'][Math.floor(Math.random() * 3)], 1.4); } }
  dog.scratch = false; dog.pose = 'stand'; await wait(.4);
  if (!W.out && W.state === 'sit' && calm() && Math.random() < .5) say(['야, 자판기 긁지 마~ 🐶', '거기 네 간식 없어 😂'][Math.floor(Math.random() * 2)], 1.8);
}
async function dogCrate() {
  const cx = CRATE_AT[0], cz = CRATE_AT[1];
  await dogGo([cx + (Math.random() - .5) * .3, cz + .29 + .5]); faceTo(cx, cz - 1); await wait(.3);
  dog.pose = 'rear'; dog.rearH = .46; dog.peek = true; dog.wag = 1.4; sayD(['토마토다…! 🍅', '(킁킁) 이건 뭐지? 🍅', '몇 개야 이거… 👀'][Math.floor(Math.random() * 3)], 1.6);
  await wait(2.6); dog.peek = false; dog.pose = 'stand'; await wait(.4);
}
async function dogRoam() { const n = 1 + Math.floor(Math.random() * 3);
  for (let i = 0; i < n && !dogStop() && !dog.hold; i++) { await dogGo(dogFree()); dog.pose = 'sniff'; if (await dogWait(1.5 + Math.random() * 2, () => dog.hold || dogDine().length || dogStop())) break; dog.pose = 'stand';
    if (Math.random() < .25) await dogBark(); } }
async function dogZoom() { sayD(['우다다다!! 💨', '신난다!!! 🐕💨'][Math.floor(Math.random() * 2)], 1.4); for (let i = 0; i < 3 + Math.floor(Math.random() * 3) && !dogStop() && !dog.hold; i++) await dogGo(dogFree(), true); dog.pose = 'stand'; dog.wag = 2; await wait(.8); if (!dogStop() && !dogDine().length && Math.random() < .5) await dogDrink(); }
async function dogBark() { if (pomoEnd || nightPhase() === 'sleep') return; dog.pose = 'bark'; const n = 2 + Math.floor(Math.random() * 2); sayD(Array(n).fill('멍!').join(' '), 1.3);
  for (let i = 0; i < n; i++) { dog.bark = .22; woof(0, .9 + Math.random() * .2); await wait(.33); } dog.pose = 'stand'; await wait(.3);
  if (Math.random() < .35) { if (calm() && !W.out) say(['쉿— 조용! 🤫', '누가 왔나?', '괜찮아 괜찮아 😅'][Math.floor(Math.random() * 3)], 1.5); else if (internFree()) sayI('멍멍이 귀여워 🥰', 1.5); } }
async function dogDrink() {
  const bw = new THREE.Vector3(); dog.bowl.getWorldPosition(bw);
  await dogGo([bw.x - .02, bw.z + .55]); faceTo(bw.x, bw.z); await wait(.3); dog.pose = 'drink'; dog.wag = 1.2;
  for (let i = 0; i < 7; i++) { await wait(.35); if (alarmOn() && i % 2) noise(.05, 1200, 500, .025); }
  dog.pose = 'stand'; sayD(['(할짝할짝) 💧', '캬~ 시원하다 💦'][Math.floor(Math.random() * 2)], 1.3); waterSet(Math.max(.25, waterLv() - .18)); await wait(.5);
}
/* the water goes down a bit with every drink and is topped up each morning */
function waterLv() { try { const s = JSON.parse(localStorage.getItem('onepct.water') || 'null'); return s && s.d === A.today() ? s.v : 1; } catch (e) { return 1; } }
function waterSet(v) { try { localStorage.setItem('onepct.water', JSON.stringify({ d: A.today(), v })); } catch (e) { } const w = dog.bedG && dog.bedG.userData.water; if (w) { w.position.y = .014 + .031 * v; w.scale.setScalar(.8 + .2 * v); } }
async function dogLife() {
  for (;;) {
    try {
      if (dog.hold || A.S.set.dog === 0) { dog.acting = false; await wait(.25); continue; }
      dog.acting = true;
      if (dogStop()) { await dogBed(20, 30); continue; }
      if (dogDine().length && Math.random() < .9) { await dogBeg(); await wait(1); continue; }
      const r = Math.random();
      if (r < .22) await dogBed(12, 35);
      else if (r < .5) await dogRoam();
      else if (r < .6) await dogZoom();
      else if (r < .72) await dogVend();
      else if (r < .84) await dogCrate();
      else if (r < .9) await dogDrink();
      else await dogBark();
      await wait(.5);
    } catch (e) { console.error(e); dog.path = null; dog.res = null; await wait(2); }
  }
}
function dogPet() { if (dog.sleep) { dog.wag = .7; dog.pet = .8; sayD(['(쿨쿨…) 꼬리만 살랑 💤', '(잠결에 낑…) 💤', '음냐… 5분만… 💤'][Math.floor(Math.random() * 3)], 1.6); A.haptic(6); return; }
  if (pomoEnd || nightPhase() === 'sleep') { dog.wag = 2; dog.pet = 1.2; sayD(['(조용히 꼬리 프로펠러) 🐾', '(소리 없이 헥헥) 😛'][Math.floor(Math.random() * 2)], 1.6); A.haptic(8); return; }
  dog.wag = 2.2; dog.pet = 1.2; dog.bark = .22; woof(0, 1.1); sayD(['멍! 🐾', '(꼬리 프로펠러)', '헥헥 😛 쓰다듬어 줘서 고마워요!'][Math.floor(Math.random() * 3)], 1.6); A.haptic(10); }
// movement + animation
const _dv = new THREE.Vector3();
let dogWout = false;
function dogTick(dt, t) {
  const D = dog; if (dogWout && !W.out && !D.sleep && D.root.visible && D.pose !== 'beg' && !pomoEnd && nightPhase() !== 'sleep') { D.wag = 2.2; D.bark = .22; woof(0, 1.15); sayD(['멍! 🐾 왔다!', '(꼬리 프로펠러) 반가워요!'][Math.floor(Math.random() * 2)], 1.5); } dogWout = W.out; D.root.visible = A.S.set.dog !== 0; if (!D.root.visible) { placeEl(bDog, null, 0); return; }
  // follow the path; hold (then replan) if a person is in the way, never step into furniture
  if (D.path && D.path.length) {
    const [tx, tz] = D.path[0], dx = tx - D.x, dz = tz - D.z, d = Math.hypot(dx, dz), sp = (D.run ? 3.0 : 1.05) * SPEED;
    if (d < .03) { D.path.shift(); if (!D.path.length) dogArrive(); }
    else { const s = Math.min(d, sp * dt), nx = D.x + dx / d * s, nz = D.z + dz / d * s;
      const blockP = people().some(([px, pz, wk]) => Math.hypot(nx - px, nz - pz) < (wk ? .62 : .48) && Math.hypot(nx - px, nz - pz) < Math.hypot(D.x - px, D.z - pz));
      D.yawT = Math.atan2(dx, dz);
      if (blockP) { D.moving = false; D.waitT += dt; if (D.waitT > 1.2) { D.waitT = 0; D.replan++; if (D.replan > 4) dogArrive(); else D.path = dogPlan(D.target); } }
      else { D.moving = true; D.waitT = 0; D.x = nx; D.z = nz; D.ph += dt * (D.run ? 15 : 8.5) * SPEED; } }
  } else D.moving = false;
  // yield: a walking person coming close pushes the dog aside (never into furniture)
  if (!D.moving) for (const [px, pz, walking] of people()) { const d = Math.hypot(D.x - px, D.z - pz); if (walking && d < .66 && !D.inBed) { const ux = (D.x - px) / (d || 1), uz = (D.z - pz) / (d || 1), nx = D.x + ux * dt * 2.2, nz = D.z + uz * dt * 2.2;
    if (!dogSolid(nx, nz)) { D.x = nx; D.z = nz; D.ph += dt * 9; D.moving = true; } else { const tx = D.x - uz * dt * 2.2, tz = D.z + ux * dt * 2.2; if (!dogSolid(tx, tz)) { D.x = tx; D.z = tz; D.moving = true; } } } }
  let dy = D.yawT - D.yaw; dy = Math.atan2(Math.sin(dy), Math.cos(dy)); D.yaw += dy * Math.min(1, dt * (D.run ? 10 : 6));
  const inBed = D.inBed && Math.hypot(D.x - BED[0], D.z - BED[1]) < .3;
  D.root.position.set(D.x, lerp(D.root.position.y, inBed ? .085 : 0, Math.min(1, dt * 6)), D.z); D.root.rotation.y = D.yaw;
  // pose targets
  const walking = D.moving, P = { ...D.S0 }, run = D.run && walking;
  const pose = walking ? 'walk' : D.pose;
  if (pose === 'sit' || pose === 'beg') Object.assign(P, { hipY: .2, pitch: -.55, bl: -.9, bk: 1.9, fl: .55, hp: pose === 'sit' ? .3 : -.45, tailUp: .25 });
  else if (pose === 'lie' && D.sleep && D.sleepPose === 'flop') Object.assign(P, { hipY: 0, rollY: .15, roll: 1.5, pitch: 0, fl: -.45, fk: .55, bl: -.25, bk: .7, fs: .2, bs: .18, hp: .05, hz: 0, hy: 0, tailUp: .05, tailY: .25 }); // flat on its side, legs loose and bent
  else if (pose === 'lie' && D.sleep && D.sleepPose === 'belly') Object.assign(P, { hipY: 0, rollY: .22, roll: 2.55, pitch: 0, fl: -1.0, fk: 2.2, bl: -.35, bk: 1.6, fs: .2, bs: .35, fks: .2, bks: .25, hp: -.1, hy: .45, hz: .45, tailUp: .1, tailY: .4 }); // belly-up, paws folded over the chest, hind legs frogged
  else if (pose === 'lie' && D.sleep && D.sleepPose === 'paws') Object.assign(P, { hipY: .12, pitch: .04, fl: -1.4, fk: 0, fs: .08, bl: -1.3, bk: 2.4, bs: .2, bks: .2, hp: .05, neck: .19, hy: .2, hz: .1, tailUp: -.05, tailY: 1.4 }); // flat on its tummy, chin resting on its front paws
  else if (pose === 'lie') Object.assign(P, { hipY: .16, pitch: .02, fl: -1.05, fk: .1, bl: -1.3, bk: 2.4, hp: D.sleep ? .42 : .15, tailUp: .5 });
  else if (pose === 'rear') { const p = D.rearH > .55 ? -1.0 : -.6; Object.assign(P, { hipY: .4, pitch: p, bl: .12, bk: -.05, fl: D.rearH > .55 ? -.42 : -.6, fk: .15, hp: D.peek ? .75 : -.15, tailUp: -.5 }); }
  else if (pose === 'drink') Object.assign(P, { hp: .95, pitch: .12, fl: -.15, tailUp: -.2 });
  else if (pose === 'stretch') Object.assign(P, { hipY: .42, pitch: .42, fl: 1.05, fk: 0, hp: -.3, tailUp: -.8 });
  else if (pose === 'sniff') Object.assign(P, { hp: .75, hy: Math.sin(t * 2.3) * .35, pitch: .06 });
  else if (pose === 'bark') Object.assign(P, { hp: -.3, pitch: -.05 - D.bark * .5, tailUp: -.7 });
  const k = 1 - Math.exp(-dt * 7);
  for (const key in P) D.cur[key] = lerp(D.cur[key], P[key], k);
  const C = D.cur;
  D.rollG.rotation.z = C.roll; D.rollG.position.set(C.cx, C.rollY, C.cz); D.head.position.set(0, .25 - C.neck, .5 - C.neck * .35);
  D.collarM.visible = D.tagM.visible = D.aimNeck() > .12; // collar tucks away when the chin is down
  { const ph = t * (D.sleep ? 1.3 : walking ? 0 : 2.4), b = walking ? 0 : Math.pow(.5 - .5 * Math.cos(ph), 1.4) * (D.sleep ? 1 : .35); // 0..1, a little pause at the bottom of each breath
    const g = 1 + b * .085; D.torso.scale.set(.88 * g, 1, g); D.chest.scale.set(.85 * (1 + b * .07), 1 + b * .06, .9 * (1 + b * .05)); D.belly.scale.set(.9 * (1 + b * .1), 1, 1 + b * .12); if (D.bodyM) D.bodyM.scale.set(1 + b * .07, 1 + b * .08, 1); D.breath = b; }
  D.hipG.position.y = C.hipY + (walking ? Math.abs(Math.sin(D.ph)) * (run ? .05 : .015) : 0); D.spine.rotation.x = C.pitch + (run ? Math.sin(D.ph * 2) * .06 : 0); D.spine.rotation.y = C.bend;
  // legs: diagonal trot while moving, scratching paws on the machine, a begging paw now and then
  const A1 = run ? .75 : .42, sw = walking ? Math.sin(D.ph) : 0;
  D.FL.forEach((L, i) => { const s = i ? -sw : sw; let a = C.fl - s * A1, kn = walking ? Math.max(0, s) * (run ? 1.0 : .6) : C.fk;
    if (D.scratch && D.pose === 'rear') { const sc = Math.sin(t * 13 + i * Math.PI); a += sc * .3; kn = .35 + Math.max(0, sc) * .6; }
    if (D.pose === 'beg' && !walking && i === 1 && D.paw > 0) { a = -.9; kn = .9; }
    if (!walking) { a += (i ? -1 : 1) * C.fs; kn += (i ? -1 : 1) * C.fks; }
    L.g.rotation.x = a; L.k.rotation.x = kn; });
  D.BL.forEach((L, i) => { const s = i ? sw : -sw, o = walking ? 0 : i ? -1 : 1; L.g.rotation.x = C.bl - s * A1 + o * C.bs; L.k.rotation.x = (walking ? -Math.max(0, -s) * (run ? .9 : .5) + C.bk : C.bk) + o * C.bks; });
  if (D.sleep && D.pose === 'lie' && Math.sin(t * .23) > .93) { const tw = Math.sin(t * 9) * .12; D.FL.forEach((L, i) => L.g.rotation.x += i ? tw : -tw); D.BL.forEach((L, i) => L.g.rotation.x += i ? -tw : tw); }
  if (D.paw > 0) D.paw -= dt;
  // head: look at the diner while begging, ears flop with motion, panting tongue, bark jaw
  let hy = C.hy, hz = C.hz; if (D.look && D.pose === 'beg') { const px = D.look === 'W' ? W.x : intern.x, pz = D.look === 'W' ? W.z : intern.z; let a = Math.atan2(px - D.x, pz - D.z) - D.yaw; hy = clamp(Math.atan2(Math.sin(a), Math.cos(a)), -.9, .9); }
  D.head.rotation.set(C.hp + (D.pose === 'beg' ? Math.sin(t * 1.3) * .06 : 0) - (D.sleep ? (D.breath || 0) * .03 : 0), hy, D.pose === 'beg' ? Math.sin(t * .9) * .18 : hz);
  D.ears.forEach((e, i) => { e.rotation.x = (walking ? Math.sin(D.ph * 2 + i) * (run ? .45 : .18) : 0) + (run ? .5 : 0); });
  if (D.bark > 0) D.bark -= dt;
  const pant = !D.sleep && (run || D.pose === 'beg' || D.wag > 1.2);
  if (D.pose === 'drink') { D.tongue.visible = true; D.jaw.rotation.x = .18 + Math.max(0, Math.sin(t * 14)) * .15; } else
  D.jaw.rotation.x = D.bark > 0 ? .55 : pant ? .22 + Math.sin(t * 9) * .08 : 0; D.tongue.visible = pant || D.bark > 0 || D.pose === 'drink';
  D.eyes.forEach(e => e.scale.y = D.sleep ? .12 : (Math.sin(t * .7 + 1) > .996 ? .12 : .95));
  // tail
  const wagA = D.sleep ? 0 : Math.min(1, D.wag) * (D.pose === 'beg' ? .55 : .7), wagF = 7 + D.wag * 4;
  D.tail.forEach((g, i) => { g.rotation.y = Math.sin(t * wagF - i * .6) * wagA * (i ? .6 : 1) + C.tailY * (i ? .55 : 1); g.rotation.x = i ? .22 : C.tailUp; });
  if (D.pet > 0) D.pet -= dt; if (D.wag > 1) D.wag = Math.max(1, D.wag - dt * .25);
  if (D.furTick) D.furTick(camera);
  // bubble
  if (D.sayT > 0) { D.sayT -= dt * SPEED; D.head.getWorldPosition(_dv); _dv.y += .45; const q = proj(_dv); let dy = 0; if (q && bubW && sayT > 0 && Math.abs(q[0] - bubW[0]) < (bWork.offsetWidth + bDog.offsetWidth) / 2 + 8 && Math.abs(q[1] - bubW[1]) < bWork.offsetHeight + 8) dy = (q[1] <= bubW[1] ? -1 : 1) * (bWork.offsetHeight + 10) - (q[1] - bubW[1]); placeEl(bDog, q, Math.min(1, D.sayT * 3), dy); } else placeEl(bDog, null, 0);
}
setTimeout(() => dogLife(), 6000);
/* ---------- 🎾 ball by the dog bed: tap it, it flies off and bounces around the furniture, the dog brings it back ---------- */
const BALL_HOME = [-.52, 3.72];
const ball = makeBall({ scene, home: BALL_HOME, radius: .062, apothem: AP, obstacles: () => { refreshObst(); return OBST; }, onBounce: k => { if (alarmOn()) beep(150 + k * 90, .07, .05 * k, 'triangle'); } });
let ballBusy = false;
async function playBall() {
  if (ballBusy || ball.state !== 'rest') return; ballBusy = true; const D = dog;
  try {
    const at = dogFree(); try { await ball.throwTo(at[0], at[1]); } catch (e) { console.warn('ball', e); A.toast('공을 불러오지 못했어요. 인터넷 연결을 확인해 주세요'); return; }
    A.haptic(10); const settle = async s => { for (let i = 0; i < s * 5 && ball.state === 'fly'; i++) await wait(.2); };
    if (A.S.set.dog === 0 || dogStop() || dogDine().length) { await settle(8); return; } // asleep, begging or at home: the ball just rolls
    D.hold = true; D.wag = 2.2; for (let i = 0; i < 60 && D.acting; i++) await wait(.2); if (D.acting) { await settle(8); return; }
    sayD('공이다!! 🎾', 1.3); await settle(2.5);
    for (let i = 0; i < 4 && ball.state !== 'held'; i++) { const p = ball.mesh.position, a = Math.atan2(D.x - p.x, D.z - p.z); await dogGo([p.x + Math.sin(a) * .34, p.z + Math.cos(a) * .34], true); await settle(3); if (Math.hypot(D.x - ball.mesh.position.x, D.z - ball.mesh.position.z) < 1) { faceTo(ball.mesh.position.x, ball.mesh.position.z); D.pose = 'drink'; await wait(.7); ball.take(); } }
    if (ball.state !== 'held') { D.pose = 'stand'; /* out of reach (behind furniture / in a corner): it rolls back out toward the middle, so it never stays stuck */ if (ball.state === 'rest') { const p = ball.mesh.position.clone(); ball.take(); ball.mesh.position.set(p.x * .72, .1, p.z * .72); ball.drop(); sayD('낑… 🐾 (공이 안 닿아요)', 1.5); } return; }
    D.pose = 'stand'; await wait(.3); await dogGo([BALL_HOME[0] + .1, BALL_HOME[1] - .45], false); faceTo(BALL_HOME[0], BALL_HOME[1]); D.pose = 'drink'; await wait(.8);
    ball.mesh.position.set(BALL_HOME[0], .1, BALL_HOME[1]); ball.drop(); D.pose = 'sit'; D.wag = 2.2; sayD(['한 번 더! 🎾', '(헥헥) 또 던져 주세요!'][Math.floor(Math.random() * 2)], 1.6); await wait(2); D.pose = 'stand';
  } finally { D.hold = false; ballBusy = false; }
}
function ballTick(dt) { if (ball.state === 'held') { dog.head.localToWorld(ball.mesh.position.set(0, -.075, .185)); } else ball.tick(dt * SPEED); }
async function internErrand(kind) {
  if (intern.errand || intern.where !== 'desk' || inter.on || intern.gone) return false;
  intern.errand = kind; intern.where = 'away'; intern.pose = null; intern.act = 'listen'; drawLaptop('off');
  const back = async () => { await walkI(I_T_TO_DESK); };
  try {
    if (kind === 'stroll') {
      sayI(['잠깐 산책 좀… 🚶', '다리 좀 풀어야지~', '선배님 벽 구경 가도 돼요? 👀'][Math.floor(Math.random() * 3)], 1.8); await wait(.8);
      const ks = [...Array(8).keys()].sort(() => Math.random() - .5).slice(0, 2 + Math.floor(Math.random() * 2));
      for (const k of ks) {
        if (nightPhase() === 'sleep' || introOn) break;
        const T = [Math.sin(TH(k)) * (AP - 1.05), Math.cos(TH(k)) * (AP - 1.05)];
        await walkI(route([intern.x, intern.z], T)); intern.yawT = TH(k); await wait(.4); intern.pose = 'browse';
        const g = A.GOALS[k], logs = (A.S.logs || []).filter(l => l.g === g.id).slice(-6);
        if (!logs.length) { sayI(`${g.e} ${g.n}… 아직 텅 비었네`, 2); await wait(2.4); }
        else { const l = logs[Math.floor(Math.random() * logs.length)], tx = String(textOf(g, l)).replace(/\s+/g, ' ').trim(); const snip = tx.length > 26 ? tx.slice(0, 26) + '…' : tx;
          sayI(`"${snip}"`, 2.8); await wait(3.1);
          sayI(['오~ 선배님 대단하다 👀', '이건 나도 해봐야지 ✍️', `${g.e} ${g.n}… 멋있다`, '(메모 메모) 📝', '와 꾸준하시네…'][Math.floor(Math.random() * 5)], 2); await wait(2.3); }
        intern.pose = null; await wait(.4);
      }
      await walkI(route([intern.x, intern.z], [2.4, 1.6]).concat([INT_SEAT]));
    } else if (kind === 'snackbreak') {
      intern.lastBreak = performance.now();
      if (!(W.sitAct === null && away)) sayI(['저 5분만 쉬다 올게요~ 🍘', '크래커 타임! 🍪', '당 충전하러 갑니다 ⚡'][Math.floor(Math.random() * 3)], 1.8);
      await wait(.6); await walkI(I_TO_BREAK.concat([VEND_AT])); intern.yawT = -Math.PI / 2; await wait(.35);
      await vmSnack(false, iSnack, [2, 0], VA.I); intern.pose = 'carry'; await wait(.3);
      await walkI([[-2.1, -.3], [-1.45, 1.25], [.5, 1.35], [2.0, 1.15], [2.1, -1.3], [.3, -1.75], I_TSEAT]); intern.yawT = -Math.PI / 2; await wait(.3);
      heldI = null; iSnack.visible = false; iPlate.position.set(TABLE[0] + .21, .765, TABLE[1] - .02); iPlate.rotation.y = -Math.PI / 2; iPlate.userData.cr.forEach(c => c.visible = true); iPlate.visible = true;
      intern.state = 'sit'; intern.atTable = true; intern.pose = null; await wait(.6);
      const T0 = performance.now(), dur = (250 + Math.random() * 90) * 1000, IB = ['(바삭바삭) 🍘', '이 맛에 회사 다니지 😋', '쉬는 시간 최고… 😌', '(먹방 보면서 바삭) 📱', '크래커 하나 더…', '선배님한텐 비밀이에요 🤫'];
      let i = 0, left = 7;
      while (performance.now() - T0 < dur && !introOn && !mealPhase() && !nightPhase() && !intern.gone) {
        const withW = W.sitAct && Math.hypot(W.x - TABLE_SEAT[0], W.z - TABLE_SEAT[1]) < .2;
        if (left > 0) { iCrk.visible = true; heldI = iCrk; intern.pose = 'snack'; if (!withW && i % 3 === 0) sayI(IB[Math.floor(Math.random() * IB.length)], 2); await wait(3.2);
          heldI = null; iCrk.visible = false; if (i % 3 === 2) iPlate.userData.cr[--left].visible = false; }
        intern.pose = i % 4 === 1 ? 'phone' : null; await wait(i % 4 === 1 ? 6 : 2.5); i++;
      }
      heldI = null; iCrk.visible = false; intern.pose = null; sayI('충전 완료! 다시 일하러~ 💪', 1.4); await wait(.8);
      iPlate.visible = false; intern.state = 'stand'; intern.atTable = false; await back();
    } else {
      const E = ERR[kind]; sayI(E.go, 1.8); await wait(.6);
      await walkI(I_TO_BREAK.concat([E.at])); intern.yawT = -Math.PI / 2; await wait(.35);
      if (kind === 'vend' || kind === 'soda') {
        if (kind === 'vend') await vmSnack(Math.random() < .15, E.item, null, VA.I); else { can2M.color.set(SODA[Math.floor(Math.random() * SODA.length)][1]); await vmSoda([Math.floor(Math.random() * SODA.length)], [E.item], VA.I); }
        sayI(E.get, 1.4); intern.pose = kind === 'vend' ? 'carry' : 'can'; await wait(.4);
      } else {
      intern.pose = 'stoop'; sayI(E.get, 1.4);
      if (kind === 'cooler') { stream.visible = true; bubbles.forEach(b => b.visible = true); if (alarmOn()) noise(1.2, 900, 400, .05); }
      else if (kind === 'coffee') { if (alarmOn()) noise(1.2, 700, 300, .05); }
      else { if (alarmOn()) noise(.5, 600, 150, .1); const G = kind === 'vend' ? vendG : sodaG, g0 = G.position.clone(); await step(.3, u => G.position.x = g0.x + Math.sin(u * 40) * .01 * (1 - u)); G.position.copy(g0); sfx.thunk(); }
      await wait(1.3); stream.visible = false; bubbles.forEach(b => b.visible = false);
      E.item.visible = true; heldI = E.item; intern.pose = kind === 'vend' ? 'carry' : 'can'; await wait(.4);
      }
      // to the dining table (east chair), sit, enjoy it
      await walkI([[-2.1, -.3], [-1.45, 1.25], [.5, 1.35], [2.0, 1.15], [2.1, -1.3], [.3, -1.75], I_TSEAT]); intern.yawT = -Math.PI / 2; await wait(.3);
      heldI = null; E.item.position.copy(I_TBL_ITEM).y += kind === 'vend' ? .015 : .04; E.item.rotation.set(kind === 'vend' ? -Math.PI / 2 : 0, 0, 0);
      intern.state = 'sit'; intern.atTable = true; intern.pose = null; await wait(.6);
      for (let i = 0; i < 4 && !introOn && nightPhase() !== 'sleep'; i++) {
        if (E.pose === 'drink') { intern.pose = null; if (i % 2 === 0) sayI(E.tbl[(i / 2) % E.tbl.length], 2); await wait(.3); await iDrink(E.item, E.item === can2 ? .06 : E.item === iCoffee ? .0425 : .0375, true); await wait(.3); }
        else { heldI = E.item; E.item.rotation.set(0, 0, 0); intern.pose = E.pose; if (i % 2 === 0) sayI(E.tbl[(i / 2) % E.tbl.length], 2); await wait(2.4);
        heldI = null; E.item.position.copy(I_TBL_ITEM).y += .04; } intern.pose = i === 1 ? 'phone' : null; await wait(i === 1 ? 4 : 1.6); }
      intern.pose = null; sayI('잘 먹었다~ 😌', 1.3); await wait(.8);
      intern.state = 'stand'; intern.atTable = false; heldI = E.item; intern.pose = kind === 'vend' ? 'carry' : 'can'; await wait(.3);
      await back(); heldI = null; E.item.visible = false;
    }
  } catch (e) { console.error(e); }
  heldI = null; [iCup, iCoffee, iSnack, iCrk, iPlate].forEach(o => o.visible = false); if (intern.errand === 'soda') can2.visible = false;
  stream.visible = false; bubbles.forEach(b => b.visible = false);
  Object.assign(intern, { errand: null, pose: null, state: 'sit', where: 'desk', atTable: false, yawT: Math.PI, act: 'nap', actT: 0 });
  if (Math.hypot(intern.x - INT_SEAT[0], intern.z - INT_SEAT[1]) > .05) { intern.x = INT_SEAT[0]; intern.z = INT_SEAT[1]; }
  return true;
}
// ---- night ----
const night = { force: null, pj: false, swapping: false, running: false, inBag: false, lie: 0, dim: 0, leaving: false, bag: 0 };
function nightPhase() {
  if (night.force) return night.force;
  const d = new Date(), m = d.getHours() * 60 + d.getMinutes();
  return m >= 22 * 60 || m < 7 * 60 ? 'sleep' : m >= 21 * 60 + 30 ? 'pj' : null;
}
// pajamas
function pjTex(a, b, dots) { const tx = canvasTex(64, 64, (x, w, h) => { x.fillStyle = a; x.fillRect(0, 0, w, h); x.fillStyle = b;
  if (dots) { for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) { x.beginPath(); x.arc(8 + i * 16 + (j % 2) * 8, 8 + j * 16, 3.5, 0, TAU); x.fill(); } } else for (let i = 0; i < 4; i++) x.fillRect(i * 16, 0, 7, h); });
  tx.wrapS = tx.wrapT = THREE.RepeatWrapping; tx.repeat.set(2, 2); return tx; }
const PJW = pjTex('#dbeafe', '#93c5fd', false), PJI = pjTex('#fce7f3', '#f472b6', true);
function nightcap(head, c) { // pivots on the head centre, tipped back: brim on the brow in front, low over the hair at the back
  const g = new THREE.Group(); head.add(g); g.position.set(0, .185, -.005); g.rotation.x = -.3; g.scale.setScalar(1.14); g.visible = false; /* big and low enough that the sculpted hair stays inside (it poked out past a smaller cap) */
  const fur = M(0xffffff, { roughness: 1 }), cm = M(c, { roughness: .9 });
  mesh(new THREE.CylinderGeometry(.16, .186, .15, 26), cm, g, 0, .11, 0, false);                          // crown swallows all the hair
  mesh(new THREE.ConeGeometry(.16, .3, 26), cm, g, 0, .27, -.04, false).rotation.x = -.15;               // cap body
  mesh(new THREE.ConeGeometry(.06, .17, 16), cm, g, 0, .4, -.13, false).rotation.x = -1.2;               // floppy tip
  mesh(new THREE.SphereGeometry(.045, 12, 10), fur, g, 0, .36, -.21, false);                             // pompom
  mesh(new THREE.TorusGeometry(.182, .044, 10, 30), fur, g, 0, .04, 0, false).rotation.x = Math.PI / 2;  // fur brim
  return g; }
const capW = nightcap(W.head, 0x93c5fd), capI = nightcap(I.head, 0xf472b6);
let pjSave = null;
function applyPJ(on) {
  if (!pjSave) pjSave = { sc: shirt.color.getHex(), sm: shirt.map, pc: pants.color.getHex(), pm: pants.map, tie: W.tie.visible, hc: I.mats.hood.color.getHex(), jc: I.mats.jeans.color.getHex() };
  const S = pjSave, H = I.mats.hood, J = I.mats.jeans;
  if (on) { shirt.map = PJW; pants.map = PJW; shirt.color.set(0xffffff); pants.color.set(0xffffff); W.tie.visible = W.knot.visible = false; H.map = J.map = PJI; H.color.set(0xffffff); J.color.set(0xffffff); }
  else { shirt.map = S.sm; pants.map = S.pm; shirt.color.setHex(S.sc); pants.color.setHex(S.pc); W.tie.visible = W.knot.visible = S.tie; H.map = J.map = null; H.color.setHex(S.hc); J.color.setHex(S.jc); }
  themeKids.forEach(c => c.visible = !on); capW.visible = capI.visible = on;
  I.tufts.forEach(m => m.visible = false); if (I.pony) I.pony.visible = !on; // hair tucked under the nightcap for bed
  [shirt, pants, H, J].forEach(m => m.needsUpdate = true);
}
function poof(obj) { obj.getWorldPosition(tmp); const c = tmp.clone();
  const ps = Array.from({ length: 10 }, (_, i) => { const m = mesh(new THREE.SphereGeometry(.12, 10, 8), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: .9, depthWrite: false }), scene, c.x, c.y, c.z, false); m.userData.a = i / 10 * TAU; return m; });
  return step(.9, k => ps.forEach((m, i) => { const a = m.userData.a + k * 2.5, r = .22 + k * .3; m.position.set(c.x + Math.cos(a) * r, c.y - .35 + (i % 3) * .35 + k * .15, c.z + Math.sin(a) * r); m.scale.setScalar(.7 + k * 1.3); m.material.opacity = .9 * (1 - k); }))
    .then(() => ps.forEach(m => { scene.remove(m); m.geometry.dispose(); m.material.dispose(); })); }
async function swapPJ(on) {
  night.swapping = true; night.pj = on; const withI = intern.here && !intern.gone;
  if (on) say('벌써 9시 반… 잠옷으로 갈아입자 🌙', 2.2); else say('굿모닝! 출근 복장 장착 👔', 1.8);
  poof(W.spine); if (withI) poof(I.spine); sfx.pop(); await wait(.45); applyPJ(on); await wait(.9);
  if (on && withI) sayI('저도 잠옷 챙겨 왔어요! 🩷 (곰돌이 무늬)', 2);
  night.swapping = false;
}
// the secret door: wall 1 (behind the intern) swings outward on its far edge
const DK = 1, dW = walls[DK], dTh = TH(DK), dD = dirOf(DK), dC = dD.clone().multiplyScalar(AP + .12), dEx = new THREE.Vector3(Math.cos(dTh), 0, -Math.sin(dTh)), dPiv = dC.clone().addScaledVector(dEx, -SIDE / 2);
function setDoor(a) { const r = dTh + a; dW.grp.rotation.y = r; dW.grp.position.copy(dPiv).addScaledVector(tmp.set(Math.cos(r), 0, -Math.sin(r)), SIDE / 2); }
const DOOR_IN = dC.clone().addScaledVector(dEx, SIDE / 2 - .45).addScaledVector(dD, -1.0), DOOR_OUT = dC.clone().addScaledVector(dEx, SIDE / 2 - .3).addScaledVector(dD, .45);
// ---- bathroom trips through the same door: ~4 an hour each at random; a real emergency is a sprint that leaves the door open ----
let doorA = 0; const openers = new Set();   // who dashed out and left the door open
const wcGap = () => (7 + Math.random() * 16) * 60e3;
const doorTo = (a, dur) => { const a0 = doorA; if (alarmOn()) noise(dur * .8, 250, 90, .08); return step(dur, u => { doorA = a0 + (a - a0) * ease(u); setDoor(doorA); }); };
const one = a => a[Math.floor(Math.random() * a.length)];
const DIN = [DOOR_IN.x, DOOR_IN.z], DOUT = [DOOR_OUT.x, DOOR_OUT.z], yawOut = () => Math.atan2(dD.x, dD.z);
function wcTick() {
  if (W.wcAt == null) W.wcAt = performance.now() + wcGap();
  if (performance.now() < W.wcAt || away || busy || calling || pomoEnd || pomoScene || W.state !== 'sit' || W.sitAct || !scrollEl.hidden || mealPhase() || night.running || nightPhase() === 'sleep' || introOn || panicOn) return;
  W.wcAt = performance.now() + wcGap(); wcTrip(Math.random() < .35);
}
async function wcTrip(urgent) {
  away = true; idleVar = 'type'; idleT = 0;
  try {
    W.state = 'stand';
    if (urgent) { say(one(['헉… 신호가 왔다!! 🚽💨', '으아아 급해 급해!!', '비켜!! (아무도 없지만) 비켜!! 🏃']), 1.4); W.arms = 'panic'; await wait(.5); W.arms = null; W.run = true; }
    else { say(one(['잠깐 화장실 좀… 🚻', '커피를 너무 마셨나 ☕', '화장실 다녀올게~']), 1.4); await wait(.6); }
    await walk([HUB, [4.2, 1.1], DIN]); W.yawT = yawOut(); await wait(urgent ? .12 : .35);
    if (doorA > -.1) { W.arms = 'offer'; await doorTo(-.16, urgent ? .4 : 1.0); }
    W.arms = null; await walk([DOUT]); W.run = false; W.out = true;
    if (urgent) openers.add('W'); else if (!openers.size) await doorTo(0, .9), sfx.thunk();
    await wait(35 + Math.random() * 45);
    W.x = DOUT[0]; W.z = DOUT[1]; W.yaw = W.yawT = yawOut() + Math.PI; W.out = false;
    if (doorA > -.1) await doorTo(-.16, .9);
    await walk([DIN]); W.yawT = yawOut(); await wait(.3);
    if (openers.has('W')) { W.arms = 'scratch'; say('앗… 너무 급해서 문 열어 놓고 갔네 😅', 2.2); await wait(2.0); }
    else if (openers.has('I')) { say('인턴 또 문 열어 놓고 갔구만 🤨', 1.8); await wait(1.4); }
    W.arms = 'offer'; await doorTo(0, .9); sfx.thunk(); openers.clear();
    W.arms = null; say(urgent ? '휴… 살았다 😮‍💨' : '개운하다~ ✨', 1.4);
    await walk([[4.2, 1.1], HUB, SEAT]); W.yawT = Math.PI; await wait(.2); W.state = 'sit';
  } catch (e) { console.error(e); }
  W.out = false; W.run = false; W.arms = null; if (Math.hypot(W.x - SEAT[0], W.z - SEAT[1]) > .05) { W.x = SEAT[0]; W.z = SEAT[1]; W.yaw = W.yawT = Math.PI; }
  W.state = 'sit'; away = false; errandT = Math.max(errandT, 30); idleVar = 'type'; idleT = 0;
}
async function internWC(urgent) {
  if (intern.errand || intern.where !== 'desk' || intern.gone) return;
  intern.errand = 'wc'; intern.where = 'away'; intern.pose = null; intern.act = 'listen'; drawLaptop('off');
  try {
    intern.state = 'stand';
    if (urgent) { sayI(one(['선배님 저 잠깐만요!! 🚽💨', '급해급해급해!!', '으앗 화장실!! 🏃‍♀️']), 1.4); intern.pose = 'jolt'; await wait(.5); intern.pose = null; intern.run = true;
      if (!away && !busy && Math.random() < .5) setTimeout(() => { if (!away && !busy && !W.out) say('뛰지 마~ 넘어진다 😂', 1.5); }, 700); }
    else { sayI(one(['화장실 다녀오겠습니다~ 🚻', '잠깐 손 좀 씻고 올게요 🧼', '물을 너무 마셨나 봐요 💧']), 1.6); await wait(.6); }
    await walkI([[4.2, 1.1], DIN]); intern.yawT = yawOut(); await wait(urgent ? .12 : .35);
    if (doorA > -.1) { intern.pose = 'push'; await doorTo(-.16, urgent ? .4 : 1.0); }
    intern.pose = null; await walkI([DOUT]); intern.run = false; intern.out = true;
    if (urgent) openers.add('I'); else if (!openers.size) await doorTo(0, .9), sfx.thunk();
    await wait(35 + Math.random() * 45);
    intern.x = DOUT[0]; intern.z = DOUT[1]; intern.yaw = intern.yawT = yawOut() + Math.PI; intern.out = false;
    if (doorA > -.1) await doorTo(-.16, .9);
    await walkI([DIN]); intern.yawT = yawOut(); await wait(.3);
    if (openers.has('I')) { intern.pose = 'sad'; sayI('앗… 너무 급해서 문 열어 두고 갔네요 😳', 2.2); await wait(2.0); }
    else if (openers.has('W')) { sayI('선배님 또 문 열어 두셨네… 🤭', 1.8); await wait(1.4); }
    intern.pose = 'push'; await doorTo(0, .9); sfx.thunk(); openers.clear();
    intern.pose = null; sayI(urgent ? '휴~ 살았다 😮‍💨' : '다녀왔습니다~', 1.4);
    await walkI([[4.2, 1.1], [2.4, 1.6], INT_SEAT]);
  } catch (e) { console.error(e); }
  intern.out = false; intern.run = false;
  Object.assign(intern, { errand: null, pose: null, state: 'sit', where: 'desk', atTable: false, yawT: Math.PI, act: 'nap', actT: 0 });
  if (Math.hypot(intern.x - INT_SEAT[0], intern.z - INT_SEAT[1]) > .05) { intern.x = INT_SEAT[0]; intern.z = INT_SEAT[1]; }
}
async function internLeave() {
  night.leaving = true; intern.where = 'away'; intern.pose = null; intern.act = 'listen'; drawLaptop('off');
  try {
    sayI('선배님, 저 먼저 들어가 보겠습니다! 🙇', 2); intern.pose = 'bow'; await wait(1.5); intern.pose = null;
    say(night.inBag ? '(침낭 속에서) 그래, 잘 가~ 👋' : '그래, 조심히 들어가~ 👋', 1.7); await wait(.6);
    await walkI([[4.2, 1.1], [DOOR_IN.x, DOOR_IN.z]]); intern.yawT = Math.atan2(dD.x, dD.z); await wait(.35);
    intern.pose = 'push'; sayI('영차… 🚪', 1.1); if (alarmOn()) noise(.9, 260, 90, .1);
    await step(1.2, u => setDoor(-.16 * ease(u)));
    intern.pose = null; await walkI([[DOOR_OUT.x, DOOR_OUT.z]]);
    sayI('내일 봬요~ 🌙', 1.3); await wait(.5); intern.gone = true; tbag.g.visible = false; await wait(.5);
    if (alarmOn()) noise(.7, 220, 80, .08); await step(1.0, u => setDoor(-.16 * (1 - ease(u))));
    setDoor(0); sfx.thunk();
  } catch (e) { console.error(e); setDoor(0); }
  night.leaving = false;
}
// the makeshift sleeping bag between the snack machine and the desk (rolled up by day)
const BAG_SIDE = [-2.2, .55], BAG_ROOT = [-3.0, 1.35];
const bagG = new THREE.Group(); scene.add(bagG); bagG.position.set(-3.08, 0, 1.35);
{ const bm = M(0x166534, { roughness: .85 }), lin = M(0xf59e0b, { roughness: .9 });
  mesh(new THREE.BoxGeometry(1.95, .06, .8), bm, bagG, .975, .03, 0);
  mesh(new THREE.BoxGeometry(1.3, .3, .78), bm, bagG, .65, .21, 0);
  mesh(new THREE.BoxGeometry(.3, .04, .76), lin, bagG, 1.45, .08, 0).rotation.z = .05;
  mesh(new THREE.BoxGeometry(.34, .1, .5), M(0xf8fafc, { roughness: 1 }), bagG, 1.73, .11, 0); }
const bagRoll = mesh(new THREE.CylinderGeometry(.15, .15, .78, 18), M(0x166534, { roughness: .85 }), scene, -2.93, .15, 1.35); bagRoll.rotation.x = Math.PI / 2;
mesh(new THREE.TorusGeometry(.152, .012, 6, 20), M(0x111827), bagRoll, 0, .2, 0, false).rotation.x = Math.PI / 2;
mesh(new THREE.TorusGeometry(.152, .012, 6, 20), M(0x111827), bagRoll, 0, -.2, 0, false).rotation.x = Math.PI / 2;
swapModel('models/sleepbag.glb', bagG, bagG.children.slice()); // soft quilted bag (tools/blender/sleepbag.py)
swapModel('models/bagroll.glb', bagRoll, [], () => { bagRoll.material.visible = false; }); // rolled: spiral ends, pinched under the straps
function setBag(k) { night.bag = k; bagG.visible = k > .02; bagG.scale.set(Math.max(.02, k), 1, 1); bagRoll.visible = k < .2; bagRoll.scale.setScalar(1 - k * 2); }
setBag(0);
const phoneGlow = new THREE.PointLight(0x93c5fd, 0, 1.6, 2); scene.add(phoneGlow);
const BAG_GO = ['오늘도 사무실 캠핑이다… ⛺', '집 가는 시간에 한 판 더 하지 뭐 🎮', '침낭이 제일 편해… 😪'];
const BAG_SAY = ['(한 판만 더…) 🎮', '아 이 판 깨야 자는데!', '콤보 x5!! 🔥', '(하품) 😪', '내일 9시 회의… 알람 맞췄나?', '하트가 다 떨어졌어… 😭', '(이불 속 꼼지락)'];
async function goBag() {
  away = true; W.smart = false; W.state = 'stand'; await wait(.45);
  say(BAG_GO[Math.floor(Math.random() * BAG_GO.length)], 1.9);
  await walk([HUB, [-1.6, .5], BAG_SIDE]); W.yawT = 0; await wait(.3);
  if (night.bag < 1) { W.arms = 'stoop'; await wait(.3); await step(1.0, u => setBag(ease(u))); setBag(1); W.arms = null; await wait(.2); }
  const x0 = W.x, z0 = W.z; W.yawT = -Math.PI / 2;
  await step(1.7, u => { const e = ease(u); W.x = lerp(x0, BAG_ROOT[0], e); W.z = lerp(z0, BAG_ROOT[1], e); night.lie = e; });
  night.lie = 1; W.state = 'lie'; W.arms = 'phone'; night.inBag = true;
  say('(이불 속 게임 타임 🎮)', 1.6);
}
async function crawlOut() {
  night.inBag = false; W.arms = null; W.smart = false; const x0 = W.x, z0 = W.z; W.yawT = 0;
  await step(1.4, u => { const e = ease(u); W.x = lerp(x0, BAG_SIDE[0], e); W.z = lerp(z0, BAG_SIDE[1], e); night.lie = 1 - e; });
  night.lie = 0; W.state = 'stand'; await wait(.2);
}
async function bagToDesk() { if (night.inBag) await crawlOut(); W.state = 'stand'; await walk([[-1.6, .5], HUB, SEAT]); W.yawT = Math.PI; await wait(.2); W.state = 'sit'; W.arms = null; idleVar = 'type'; idleT = 0; }
async function nightRun() {
  night.running = true;
  try {
    while (nightPhase() === 'sleep') {
      if (busy && !night.inBag) { await wait(1); continue; }            // a delivery owns him (or is about to pull him out)
      if (introOn) { if (night.inBag) await bagToDesk(); away = false; await wait(1); continue; }
      if (busy || calling || meal.on || inter.on || W.state !== (night.inBag ? 'lie' : 'sit')) { await wait(1); continue; }
      if (!night.inBag) { await goBag(); continue; }
      await wait(1); if (Math.random() < .07) say(BAG_SAY[Math.floor(Math.random() * BAG_SAY.length)], 1.9);
    }
    if (night.inBag) { await bagToDesk(); say('으… 허리야. 굿모닝 ☀️', 1.8); }
    await step(1.0, u => setBag(1 - ease(u))); setBag(0);
  } catch (e) { console.error(e); }
  away = false; night.running = false;
}
function gameScr(x, w, h, t) { // a falling-block puzzle
  x.fillStyle = '#0f172a'; x.fillRect(0, 0, w, h); const C = ['#ef4444', '#f59e0b', '#22c55e', '#3b82f6', '#a855f7'], s = 15, ox = 3, oy = 40;
  for (let r = 0; r < 9; r++) for (let c = 0; c < 6; c++) { if (r < 4) continue; x.fillStyle = C[(r * 7 + c * 3 + Math.floor(t / 4)) % 5]; x.fillRect(ox + c * s + 1, oy + r * s + 1, s - 2, s - 2); }
  const fy = (t * 30) % 60, col = Math.floor(t / 2) % 5; x.fillStyle = C[Math.floor(t / 2) % 5]; x.fillRect(ox + col * s + 1, oy + fy + 1, s - 2, s - 2); x.fillRect(ox + (col + 1) * s + 1, oy + fy + 1, s - 2, s - 2);
  x.fillStyle = '#fde047'; x.font = '800 10px sans-serif'; x.fillText('SCORE ' + (12000 + Math.floor(t * 37)).toLocaleString(), 4, 16);
  x.fillStyle = '#f472b6'; x.fillText('♥♥♡', 66, 16); if (Math.sin(t * 2) > .8) { x.fillStyle = '#fff'; x.font = '900 14px sans-serif'; x.fillText('COMBO x' + (2 + Math.floor(t) % 5), 14, 32); }
}
function nightTick(dt, t) {
  const ph = nightPhase();
  if (!!ph !== night.pj && !night.swapping && !introOn) swapPJ(!!ph);
  night.dim = lerp(night.dim, ph === 'sleep' ? 1 : 0, 1 - Math.exp(-dt * .7)); { const nd = night.dim > .5 || LTS.k > .5; if (nd !== night.cls) { night.cls = nd; document.body.classList.toggle('ndim', nd); } }
  const lk = LTS.k; hemi.intensity = 1.15 * (1 - .72 * night.dim) * (1 - .78 * lk); sun.intensity = 1.9 * (1 - .86 * night.dim) * (1 - .93 * lk); cornerLight((1 - .8 * night.dim) * (1 - .85 * lk)); lamp.intensity = 6 * (1 - .8 * night.dim) * (1 - .97 * lk);
  if (ph === 'sleep' && !night.running && !introOn) nightRun();
  if (ph === 'sleep' && intern.here && !intern.gone && !night.leaving && intern.where === 'desk' && !inter.on && !intern.meal) internLeave();
  if (!ph && intern.gone && intern.errand !== 'arrive') { if (tbDue()) internArrive(); else { Object.assign(intern, { gone: false, where: 'desk', state: 'sit', x: INT_SEAT[0], z: INT_SEAT[1], yaw: Math.PI, yawT: Math.PI, act: 'nap', actT: 3, pose: null }); tbShow(); } }
  const r = W.root;
  if (night.lie > .001) { r.rotation.order = 'YXZ'; r.rotation.x = -Math.PI / 2 * night.lie; r.position.y = .2 * night.lie; } else if (r.rotation.x) r.rotation.x = 0;
  if (night.inBag) W.smart = true;
  smart.userData.game = night.inBag;
  phoneGlow.intensity = night.inBag && smart.visible ? .9 : 0; if (phoneGlow.intensity) smart.getWorldPosition(phoneGlow.position);
  kbTick(dt);
}
function officeTick(dt, t) { lampTick(dt); nightTick(dt, t); mealTick(dt, t); internTick(dt, t); }

let chairTurn = 0;
addEventListener('onepct:intro', e => introScene(!!(e.detail && e.detail.again)));


/* ---------- boot ---------- */
cam.r = 40; cam.tr = 26; cam.ph = .5;
resize(); cam.tr = overR(); sync(); drawMenu();
requestAnimationFrame(frame);
window.__orbitReady = true; document.body.classList.add('orbit-ready');
/* ---------- 📚 bookshelf near the front edge of the rug (right of the dog bed from above): "40 Rules for Life" — tap it to read the list ---------- */
const RULES = ["Tell the truth.","Do not do things that you hate.","Act so that you can tell the truth about how you act.","Pursue what is meaningful, not what is expedient.","If you have to choose, be the one who does things, instead of the one who is seen to do things.","Pay attention.","Assume that the person you are listening to might know something you need to know. Listen to them hard enough so that they will share it with you.","Plan and work diligently to maintain the romance in your relationships.","Be careful who you share good news with.","Be careful who you share bad news with.","Make at least one thing better every single place you go.","Imagine who you could be, and then aim single-mindedly at that.","Do not allow yourself to become arrogant or resentful.","Try to make one room in your house as beautiful as possible.","Compare yourself to who you were yesterday, not to who someone else is today.","Work as hard as you possibly can on at least one thing and see what happens.","If old memories still make you cry, write them down carefully and completely.","Maintain your connections with people.","Do not carelessly denigrate social institutions or artistic achievement.","Treat yourself as if you were someone that you are responsible for helping.","Ask someone to do you a small favour, so that he or she can ask you to do one in the future.","Make friends with people who want the best for you.","Do not try to rescue someone who does not want to be rescued, and be very careful about rescuing someone who does.","Nothing well done is insignificant.","Set your house in perfect order before you criticize the world.","Dress like the person you want to be.","Be precise in your speech.","Stand up straight with your shoulders back.","Don't avoid something frightening if it stands in your way -- and don't do unnecessarily dangerous things.","Do not let your children do anything that makes you dislike them.","Do not transform your wife into a maid.","Do not hide unwanted things in the fog.","Notice that opportunity lurks where responsibility has been abdicated.","Read something written by someone great.","Pet a cat when you encounter one on the street.","Do not bother children when they are skateboarding.","Don't let bullies get away with it.","Write a letter to the government if you see something that needs fixing -- and propose a solution.","Remember that what you do not yet know is more important than what you already know.","Be grateful in spite of your suffering."];
const STAND_AT = [0, 4.3];
const bookStand = new THREE.Group(); scene.add(bookStand); bookStand.position.set(STAND_AT[0], 0, STAND_AT[1]);
function paintCover(c) { const x = c.getContext('2d'), w = c.width, h = c.height, dy = (h - 660) / 2; /* any height: the frame fills it, the title stays centred */
    const gr = x.createLinearGradient(0, 0, w, h); gr.addColorStop(0, '#1c2a4a'); gr.addColorStop(1, '#0d1526'); x.fillStyle = gr; x.fillRect(0, 0, w, h);
    x.fillStyle = 'rgba(0,0,0,.35)'; x.fillRect(0, 0, 34, h); // spine shadow
    x.strokeStyle = '#d4a94a'; x.lineWidth = 6; x.strokeRect(58, 34, w - 92, h - 68); x.lineWidth = 2; x.strokeRect(70, 46, w - 116, h - 92);
    x.fillStyle = '#e9c46a'; x.textAlign = 'center'; x.textBaseline = 'alphabetic'; const cx = (w + 34) / 2, F = '"Anton","Impact","Arial Narrow",sans-serif';
    x.font = `400 210px ${F}`; x.fillText('40', cx, 300 + dy, w - 150);
    x.font = `400 92px ${F}`; x.fillText('RULES', cx, 420 + dy, w - 150);
    x.font = `400 66px ${F}`; x.fillText('FOR LIFE', cx, 500 + dy, w - 150);
    x.fillStyle = 'rgba(233,196,106,.7)'; x.fillRect(cx - 60, 540 + dy, 120, 4); }
const bookCover = (() => { const c = document.createElement('canvas'); c.width = 512; c.height = 660; const tx = new THREE.CanvasTexture(c); tx.colorSpace = THREE.SRGBColorSpace; tx.anisotropy = MAXANI;
  const paint = () => { paintCover(c); tx.needsUpdate = true; };
  paint(); try { document.fonts.load('400 100px "Anton"').then(paint).catch(() => { }); } catch (e) { } return tx; })();
{ // a small bookcase, open side toward the viewer; the "40 Rules for Life" book stands face-out on the top shelf
  const wd = M(0x6b4423, { roughness: .55 }), wd2 = M(0x4a2e16, { roughness: .7 }), SW = .9, SH = 1.15, SD = .3, T = .03;
  for (const sx of [-1, 1]) mesh(new THREE.BoxGeometry(T, SH, SD), wd, bookStand, sx * (SW - T) / 2, SH / 2, 0);
  mesh(new THREE.BoxGeometry(SW, T, SD), wd, bookStand, 0, SH - T / 2, 0);
  mesh(new THREE.BoxGeometry(SW - 2 * T, .06, SD), wd2, bookStand, 0, .03, 0); // plinth
  mesh(new THREE.BoxGeometry(SW - 2 * T, SH - .06, .012), wd2, bookStand, 0, SH / 2, -SD / 2 + .006, false); // back panel
  const SHELF_Y = [.06, .43, .8];
  for (const y of SHELF_Y.slice(1)) mesh(new THREE.BoxGeometry(SW - 2 * T, .025, SD - .02), wd, bookStand, 0, y, .005);
  BP.case = bookStand.children.slice(); // sides, top, plinth, back, shelves: Blender bookcase replaces them (props.glb)
  // spines on the two lower shelves (seeded so it looks the same every visit)
  let sd = 7; const rnd = () => (sd = (sd * 16807) % 2147483647) / 2147483647;
  const COLS = [0x7f1d1d, 0x1e3a8a, 0x14532d, 0x78350f, 0x4c1d95, 0x334155, 0x9a3412, 0x0f766e, 0xa16207, 0x1f2937, 0xbe123c, 0x3f6212];
  const pageM = M(0xf5ecd7, { roughness: .9 });
  for (const y0 of SHELF_Y.slice(0, 2)) { let x = -SW / 2 + T + .015; const yb = y0 + (y0 < .1 ? .03 : .0125);
    while (x < SW / 2 - T - .05) { const w = .025 + rnd() * .03, h = .2 + rnd() * .1, d = .17 + rnd() * .06, lean = rnd() < .12 && x > -.2 ? .18 : 0;
      const c = M(COLS[Math.floor(rnd() * COLS.length)], { roughness: .7 }), b = mesh(new THREE.BoxGeometry(w, h, d), [c, c, pageM, c, c, c], bookStand, x + w / 2, yb + h / 2, .02 + (SD - d) / 2 - .02);
      if (lean) { b.rotation.z = -lean; b.position.x += Math.sin(lean) * h / 2; x += .04; }
      if (rnd() < .3) mesh(new THREE.BoxGeometry(w * .7, .012, .01), M(0xe9c46a, { roughness: .4, metalness: .3 }), b, 0, h * .3, d / 2 + .001, false);
      x += w + .002; } }
  // top shelf: the featured book, face-out and leaning back a touch, between two little stacks
  const spine = M(0x121c33, { roughness: .6 }), cov = new THREE.MeshStandardMaterial({ map: bookCover, roughness: .55 });
  const book = mesh(new THREE.BoxGeometry(.25, .32, .045), [pageM, spine, pageM, pageM, cov, spine], bookStand, 0, .8 + .0125 + .16, .04);
  book.rotation.x = -.12; bookStand.userData.book = book;
  for (const [x, n] of [[-.29, 3], [.29, 2]]) for (let i = 0; i < n; i++) { const c = M(COLS[(i * 5 + (x > 0 ? 3 : 0)) % COLS.length], { roughness: .7 });
    mesh(new THREE.BoxGeometry(.2 - i * .02, .035, .16), [c, c, c, c, pageM, c], bookStand, x, .8 + .0125 + .0175 + i * .036, .02).rotation.y = (i % 2 ? .08 : -.06); }
}
try { waterSet(waterLv()); } catch (e) { }
dressFurniture({ gltf: gltfL, renderer, scene, bedG: dog.bedG, bedOld: dog.bedOld, stand: bookStand, keep: bookStand.userData.book, isLite: () => lite, done: () => { BP.case = null; } });
const RULES_CSS = document.createElement('style'); RULES_CSS.textContent = `.rules{position:fixed;inset:0;z-index:60;background:rgba(2,6,23,0);transition:background .5s,backdrop-filter .5s}
.rules.on{background:rgba(2,6,23,.62);backdrop-filter:blur(3px)}
.rules .bk3{position:fixed;perspective:1800px;transform-style:preserve-3d}
.rules .pg{position:absolute;inset:0;display:flex;flex-direction:column;background:#fbf6ea;color:#1f2937;border-radius:3px 14px 14px 3px;box-shadow:0 24px 60px rgba(0,0,0,.5);overflow:hidden}
.rules .pg::before{content:"";position:absolute;left:0;top:0;bottom:0;width:22px;background:linear-gradient(90deg,rgba(0,0,0,.22),rgba(0,0,0,0));pointer-events:none;z-index:2}
.rules .pg>*{opacity:0}
.rules .cv{position:absolute;inset:0;transform-origin:left center;transform-style:preserve-3d;z-index:3;pointer-events:none}
.rules .cv i{position:absolute;inset:0;backface-visibility:hidden;-webkit-backface-visibility:hidden;border-radius:3px 12px 12px 3px}
.rules .cv .cf{background:#16223d center/100% 100% no-repeat;box-shadow:inset 6px 0 10px rgba(0,0,0,.45),0 18px 40px rgba(0,0,0,.45)}
.rules .cv .cb{transform:rotateY(180deg);background:linear-gradient(90deg,#d9c9a3,#efe4c8);box-shadow:inset -6px 0 12px rgba(0,0,0,.25)}
.rules header{padding:20px 22px 14px 30px;background:linear-gradient(135deg,#1c2a4a,#0d1526);color:#e9c46a}
.rules header small{display:block;font:700 12px/1.3 system-ui,sans-serif;letter-spacing:.08em;color:#cbd5e1;text-transform:uppercase}
.rules h3{margin:4px 0 0;font:400 34px/1 "Anton","Impact",sans-serif;letter-spacing:.02em}
.rules ol{margin:0;padding:14px 22px 22px 58px;overflow:auto;font:16px/1.5 Georgia,"Times New Roman",serif;overscroll-behavior:contain;flex:1}
.rules li{padding:7px 0;border-bottom:1px solid #ece3cf}.rules li::marker{color:#b8860b;font-weight:700}
.rules .rx{position:absolute;top:12px;right:12px;width:36px;height:36px;border-radius:50%;border:0;background:rgba(255,255,255,.12);color:#fff;font-size:18px;cursor:pointer;z-index:4}`; document.head.appendChild(RULES_CSS);
let rulesOpen = null;
function openRules() {
  if (rulesOpen && !rulesOpen.isConnected) { rulesOpen = null; if (bookStand.userData.book) bookStand.userData.book.visible = true; }
  if (rulesOpen) return;
  const ov = document.createElement('div'); ov.className = 'rules'; ov.setAttribute('role', 'dialog'); ov.setAttribute('aria-modal', 'true'); ov.setAttribute('aria-label', '40 Rules for Life');
  ov.innerHTML = '<div class="bk3"><div class="pg"><header><small>JP\'s Answer</small><h3>40 Rules for Life</h3></header><ol>' + RULES.map(r => '<li>' + A.esc(r) + '</li>').join('') + '</ol><button class="rx" aria-label="닫기">✕</button></div><div class="cv"><i class="cf"></i><i class="cb"></i></div></div>';
  let url = ''; try { const cc = document.createElement('canvas'); cc.width = 512; cc.height = Math.max(660, Math.round(512 * Math.min(innerHeight * .92, 880) / Math.min(innerWidth * .96, 640))); paintCover(cc); url = cc.toDataURL('image/png'); } catch (e) { }
  if (url) ov.querySelector('.cf').style.backgroundImage = 'url(' + url + ')';
  const bk3 = ov.querySelector('.bk3'), cv = ov.querySelector('.cv'), kids = [...ov.querySelectorAll('.pg>*')];
  const W = Math.min(innerWidth * .96, 640), H = Math.min(innerHeight * .92, 880), r1 = { left: (innerWidth - W) / 2, top: (innerHeight - H) / 2, width: W, height: H };
  const r0 = screenRect(bookStand.userData.book) || { left: innerWidth / 2 - 40, top: innerHeight / 2 - 52, width: 80, height: 104 };
  const px = r => ({ left: r.left + 'px', top: r.top + 'px', width: r.width + 'px', height: r.height + 'px' });
  Object.assign(bk3.style, px(r1)); document.body.appendChild(ov); sfx.pop(); A.haptic && A.haptic(12);
  const book = bookStand.userData.book, fast = REDUCE, anims = [], prevF = document.activeElement;
  const run = (el, k, o) => { const a = el.animate(k, Object.assign({ fill: 'forwards' }, o)); anims.push(a); return a; };
  rulesOpen = ov; requestAnimationFrame(() => ov.classList.add('on'));
  if (book) book.visible = false; // it has left the shelf
  // 1) it flies off the shelf and grows to fill the screen, cover still shut; 2) the cover swings open on its spine, pages appear
  const T1 = fast ? 0 : 560, T2 = fast ? 0 : 900;
  run(bk3, [Object.assign(px(r0), { transform: 'rotateX(-8deg)' }), Object.assign(px(r1), { transform: 'rotateX(0deg)' })], { duration: T1, easing: 'cubic-bezier(.3,.7,.2,1)' });
  run(cv, [{ transform: 'rotateY(0deg)', opacity: 1 }, { transform: 'rotateY(-96deg)', opacity: 1, offset: .55 }, { transform: 'rotateY(-178deg)', opacity: 0 }], { duration: T2, delay: T1 * .85, easing: 'cubic-bezier(.45,.05,.3,1)' });
  kids.forEach((k, i) => run(k, [{ opacity: 0 }, { opacity: 1 }], { duration: fast ? 0 : 380, delay: T1 * .85 + T2 * .45 + i * 60 }));
  if (!fast) setTimeout(() => { if (alarmOn()) noise(.35, 1800, 600, .05); }, T1 * .85 + 60); // the cover's swish
  let closing = false;
  const close = async () => {
    if (closing) return; closing = true; removeEventListener('keydown', onKey, true); ov.classList.remove('on');
    anims.forEach(a => a.cancel());
    const T3 = fast ? 0 : 380, T4 = fast ? 0 : 460, r2 = screenRect(bookStand.userData.book) || r0, list = [];
    kids.forEach(k => list.push(k.animate([{ opacity: 1 }, { opacity: 0 }], { duration: T3 * .5, fill: 'forwards' })));
    list.push(cv.animate([{ transform: 'rotateY(-178deg)', opacity: 0 }, { transform: 'rotateY(-90deg)', opacity: 1, offset: .4 }, { transform: 'rotateY(0deg)', opacity: 1 }], { duration: T3, fill: 'forwards', easing: 'ease-in' }));
    await Promise.all(list.map(a => a.finished.catch(() => { })));
    await bk3.animate([px(r1), px(r2)], { duration: T4, fill: 'forwards', easing: 'cubic-bezier(.5,0,.75,.3)' }).finished.catch(() => { });
    if (book) book.visible = true; ov.remove(); rulesOpen = null; if (prevF && prevF.isConnected && prevF.focus) prevF.focus({ preventScroll: true });
  };
  const onKey = e => { if (e.key === 'Escape') { e.stopPropagation(); close(); } }; addEventListener('keydown', onKey, true);
  ov.querySelector('.rx').onclick = close; ov.addEventListener('pointerdown', e => { if (e.target === ov) close(); });
  setTimeout(() => ov.querySelector('.rx').focus({ preventScroll: true }), T1 + T2);
}
/* ---------- 🕯️ the 2027 ethos: Dostoevsky's letter to his brother (22 Dec 1849, the day his mock execution was called off), framed on top of the bookcase.
   Tap it (or menu) and the letter lifts out of the frame to fill the screen; its sentences come in one by one. It opens by itself on every launch (and after 10+ min away). ---------- */
const ETHOS = {
  en: { date: 'December 22, 1849', body: ['When I look back at the past and think how much time has been wasted in vain,', 'how much time was lost in delusions, in errors, in idleness, in ignorance of how to live,', 'how I did not value time, how often I sinned against my heart and spirit—my heart bleeds.', 'Life is a gift, life is happiness, each minute might have been an eternity of happiness.', '<i>If youth knew!</i>', 'Now, changing my life, I am being reborn into a new form.', 'Brother! I swear to you that I shall not lose hope and shall preserve my spirit and heart in purity.', 'I shall be reborn to a better thing.', 'That is my whole hope, my whole comfort!'], sign: ['Your brother,', 'Fyodor Dostoevsky'], note: 'Letter to his brother Mikhail, written hours after his mock execution was called off.' },
  ko: { date: '1849년 12월 22일', body: ['지나온 날들을 돌아보면, 헛되이 흘려보낸 시간이 얼마나 많았던가.', '망상과 실수와 게으름 속에서, 어떻게 살아야 할지도 모른 채 잃어버린 시간은 또 얼마나 많았던가.', '시간의 소중함을 모르고, 내 마음과 영혼을 거스르며 살았던 날들을 생각하면—가슴이 찢어진다.', '삶은 선물이고, 삶은 행복이다. 매 순간이 영원한 행복이 될 수도 있었다.', '<i>젊어서 이걸 알았더라면!</i>', '이제 나는 삶을 바꾸어, 새로운 모습으로 다시 태어나려 한다.', '형! 맹세컨대 나는 결코 희망을 잃지 않을 것이고, 내 마음과 영혼을 깨끗하게 지켜 낼 것이다.', '나는 더 나은 사람으로 다시 태어날 것이다.', '그것이 내 희망의 전부이고, 내 위안의 전부다!'], sign: ['형의 동생,', '표도르 도스토옙스키'], note: '총살 직전에 사형이 면제된 그날, 형 미하일에게 보낸 편지.' }
};
const ethosG = new THREE.Group(); scene.add(ethosG); ethosG.position.set(STAND_AT[0] + .12, 1.15, STAND_AT[1] - .02);
{ // a small standing frame: walnut moulding, cream letter behind glass, a brass plate, a back strut
  const c = document.createElement('canvas'); c.width = 480; c.height = 620; const tx = new THREE.CanvasTexture(c); tx.colorSpace = THREE.SRGBColorSpace; tx.anisotropy = MAXANI;
  const paint = () => { const x = c.getContext('2d'), w = c.width, h = c.height, E = ETHOS.en;
    const g = x.createRadialGradient(w / 2, h / 2, 60, w / 2, h / 2, h * .75); g.addColorStop(0, '#f7efdc'); g.addColorStop(1, '#e6d6b4'); x.fillStyle = g; x.fillRect(0, 0, w, h);
    x.fillStyle = '#2b2118'; x.textAlign = 'left'; x.textBaseline = 'alphabetic'; x.font = '600 21px Georgia,"Times New Roman",serif'; x.fillText(E.date, 34, 56);
    x.font = '17.5px Georgia,"Times New Roman",serif'; const words = E.body.join(' ').replace(/<\/?i>/g, '').split(' '); let line = '', y = 92; const L = w - 68;
    for (const wd of words) { const t = line ? line + ' ' + wd : wd; if (x.measureText(t).width > L) { x.fillText(line, 34, y); y += 25; line = wd; } else line = t; } x.fillText(line, 34, y);
    x.textAlign = 'right'; x.font = '17.5px Georgia,"Times New Roman",serif'; x.fillText(E.sign[0], w - 34, y + 46); x.font = 'italic 600 19px Georgia,"Times New Roman",serif'; x.fillText(E.sign[1], w - 34, y + 74);
    tx.needsUpdate = true; };
  paint();
  const FW = .26, FH = FW * 620 / 480, B = .022, wood = M(0x3b2414, { roughness: .45 }), brass = M(0xc9a25a, { roughness: .3, metalness: .7 });
  const lean = new THREE.Group(); ethosG.add(lean); lean.rotation.x = -.16; // leans back on its strut
  mesh(new THREE.BoxGeometry(FW + 2 * B, FH + 2 * B, .012), wood, lean, 0, FH / 2 + B, -.004);
  for (const [w, h, x, y] of [[FW + 2 * B, B, 0, B / 2], [FW + 2 * B, B, 0, FH + B * 1.5], [B, FH, -(FW + B) / 2, FH / 2 + B], [B, FH, (FW + B) / 2, FH / 2 + B]]) mesh(new THREE.BoxGeometry(w, h, .02), wood, lean, x, y, .006);
  const paper = mesh(new THREE.PlaneGeometry(FW, FH), new THREE.MeshStandardMaterial({ map: tx, roughness: .85 }), lean, 0, FH / 2 + B, .0035, false);
  mesh(new THREE.BoxGeometry(.11, .022, .004), brass, lean, 0, B / 2, .018, false); // brass plate on the bottom rail
  const strut = mesh(new THREE.BoxGeometry(.03, .214, .008), wood, ethosG, 0, .1, -.092, false); strut.rotation.x = .36; /* from behind the frame top down to the shelf, clear of the leaning back */
  ethosG.userData.paper = paper;
  { const cg = new THREE.Group(); ethosG.add(cg); cg.position.set(.235, 0, .03);
    mesh(new THREE.CylinderGeometry(.045, .05, .008, 24), brass, cg, 0, .004, 0, false);
    mesh(new THREE.TorusGeometry(.03, .004, 8, 20), brass, cg, .052, .02, 0, false).rotation.y = Math.PI / 2; // finger loop
    mesh(new THREE.CylinderGeometry(.017, .018, .09, 20), M(0xf3ead2, { roughness: .6 }), cg, 0, .053, 0, false);
    mesh(new THREE.CylinderGeometry(.0015, .0015, .012, 6), M(0x1a1410), cg, 0, .104, 0, false); // wick
    const fl = new THREE.Mesh(new THREE.SphereGeometry(.0085, 12, 10), new THREE.MeshBasicMaterial({ color: 0xffa53a, transparent: true, opacity: .92, depthWrite: false, toneMapped: false }));
    fl.scale.set(.75, 1.9, .75); fl.position.set(0, .123, 0); cg.add(fl);
    const core = new THREE.Mesh(new THREE.SphereGeometry(.0045, 10, 8), new THREE.MeshBasicMaterial({ color: 0xfff3c4, toneMapped: false })); core.scale.set(.8, 1.6, .8); core.position.set(0, .118, 0); cg.add(core);
    const gc = document.createElement('canvas'); gc.width = gc.height = 64; { const x = gc.getContext('2d'), g = x.createRadialGradient(32, 32, 0, 32, 32, 32); g.addColorStop(0, 'rgba(255,190,110,.9)'); g.addColorStop(.35, 'rgba(255,150,60,.28)'); g.addColorStop(1, 'rgba(255,140,40,0)'); x.fillStyle = g; x.fillRect(0, 0, 64, 64); }
    const glow = new THREE.Sprite(new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(gc), transparent: true, depthWrite: false, toneMapped: false, blending: THREE.AdditiveBlending })); glow.scale.set(.32, .32, 1); glow.position.set(0, .122, 0); cg.add(glow);
    ethosG.userData.flame = fl;
    const tick = t => { const f = .85 + Math.sin(t * .011) * .06 + Math.sin(t * .037) * .05 + (Math.random() - .5) * .06;
      fl.scale.set(.75 * (2 - f) * .55 + .35, 1.9 * f, .75); fl.rotation.z = Math.sin(t * .006) * .08; glow.material.opacity = .55 + (f - .85) * 2.5; glow.scale.setScalar(.3 * f + .04); };
    TICKS.push(tick); }
  try { document.fonts.ready.then(paint).catch(() => { }); } catch (e) { }
}
// the on-screen rectangle of a mesh's front face (projected 3D box), so DOM animations can start right where the object is
function screenRect(obj, ix = .08, iy = .04) {
  if (!obj || !obj.visible) return null; const c = renderer.domElement.getBoundingClientRect(), bx = new THREE.Box3().setFromObject(obj), v = new THREE.Vector3(); let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
  for (let i = 0; i < 8; i++) { v.set(i & 1 ? bx.max.x : bx.min.x, i & 2 ? bx.max.y : bx.min.y, i & 4 ? bx.max.z : bx.min.z).project(camera); if (v.z > 1) return null;
    const px = c.left + (v.x + 1) / 2 * c.width, py = c.top + (1 - v.y) / 2 * c.height; x0 = Math.min(x0, px); x1 = Math.max(x1, px); y0 = Math.min(y0, py); y1 = Math.max(y1, py); }
  const w = x1 - x0, h = y1 - y0; if (w < 4 || x1 < 0 || y1 < 0 || x0 > innerWidth || y0 > innerHeight) return null;
  return { left: x0 + w * ix, top: y0 + h * iy, width: w * (1 - 2 * ix), height: h * (1 - 2 * iy) };
}
const ETHOS_CSS = document.createElement('style'); ETHOS_CSS.textContent = `.ethos{position:fixed;inset:0;z-index:61;background:rgba(8,5,2,0);transition:background .7s,backdrop-filter .7s;overflow:hidden}
.ethos.on{background:radial-gradient(90% 70% at 50% 62%,rgba(70,38,10,.55),rgba(6,3,1,.88));backdrop-filter:blur(5px)}
.ethos .cdl{position:fixed;inset:0;pointer-events:none;background:radial-gradient(60% 45% at 50% 100%,rgba(255,170,80,.22),transparent 70%);opacity:0;transition:opacity 1.2s;animation:ethF 3.2s infinite ease-in-out}
.ethos.on .cdl{opacity:1}@keyframes ethF{0%,100%{filter:brightness(1)}37%{filter:brightness(1.25)}52%{filter:brightness(.85)}71%{filter:brightness(1.12)}}
.ethos .mt{position:fixed;width:3px;height:3px;border-radius:50%;background:rgba(255,214,150,.7);pointer-events:none;animation:ethM linear infinite;opacity:0}
@keyframes ethM{0%{transform:translate(0,0);opacity:0}15%{opacity:.8}85%{opacity:.6}100%{transform:translate(var(--dx),-46vh);opacity:0}}
.ethos .lt{position:fixed;display:flex;flex-direction:column;background:radial-gradient(120% 90% at 50% 45%,#f8f1df 0%,#efe3c6 70%,#dcc79c 100%);color:#2b2118;border-radius:4px;box-shadow:0 30px 90px rgba(0,0,0,.6),0 0 0 1px rgba(120,90,40,.15),inset 0 0 50px rgba(120,80,30,.22);overflow:hidden;transform-origin:50% 60%}
.ethos .lt::after{content:"";position:absolute;inset:0;pointer-events:none;background:repeating-linear-gradient(0deg,rgba(120,90,40,.035) 0 1px,transparent 1px 4px),radial-gradient(80% 60% at 20% 10%,rgba(255,255,255,.25),transparent 60%)}
.ethos .tm{padding:12px 20px 10px;border-bottom:1px solid rgba(120,90,40,.16);font:600 12px/1.45 system-ui,sans-serif;color:#7a6038;letter-spacing:.01em}
.ethos .tm b{color:#3b2414}.ethos .tm .pb{margin-top:7px;height:4px;border-radius:4px;background:rgba(120,90,40,.14);overflow:hidden}.ethos .tm .pb i{display:block;height:100%;width:0;background:linear-gradient(90deg,#c9a25a,#8a5a1c);border-radius:4px;transition:width 1.6s cubic-bezier(.3,.7,.2,1)}
.ethos .in{flex:1;overflow:auto;padding:22px 26px 18px;font:18px/1.62 Georgia,"Times New Roman",serif;overscroll-behavior:contain;position:relative}
.ethos .in.ko{font:17px/1.8 "Nanum Myeongjo","Noto Serif KR","Batang",Georgia,serif;word-break:keep-all}
.ethos .kick{font:700 11px/1.2 system-ui,sans-serif;letter-spacing:.18em;color:#9a7a3c;text-transform:uppercase;margin-bottom:14px}
.ethos .dt{font-weight:700;font-size:1.06em;margin:0 0 14px}
.ethos .bd{margin:0;text-indent:2.2em;text-align:justify}.ethos .ko .bd{text-align:left}
.ethos .s{opacity:0;filter:blur(4px);color:#7a5a2a;transition:opacity 1s,filter 1s,color 2.2s}.ethos .s.v{opacity:1;filter:none;color:#2b2118}
.ethos .s.key.v{color:#6b3d0c;background:linear-gradient(transparent 62%,rgba(214,170,80,.38) 62%) no-repeat;background-size:0 100%;animation:ethU 1.4s .6s forwards}
@keyframes ethU{to{background-size:100% 100%}}
.ethos .s.td{position:relative}.ethos .s.td.v{text-shadow:0 0 14px rgba(255,190,90,.55)}
.ethos .tdl{display:inline-block;margin:0 0 12px;padding:5px 10px;border-radius:999px;background:rgba(201,162,90,.18);font:700 11.5px/1.3 system-ui,sans-serif;color:#7a5422}
.ethos .sg{margin:22px 0 0;text-align:right}.ethos .sg b{display:inline-block;font-style:italic;font-weight:600;font-size:1.12em;clip-path:inset(0 100% 0 0)}.ethos .sg.v b{animation:ethW 1.6s .3s forwards cubic-bezier(.4,0,.3,1)}
@keyframes ethW{to{clip-path:inset(0 0 0 0)}}
.ethos .nt{margin:22px 0 0;font:12.5px/1.5 system-ui,sans-serif;color:#8a7350}
.ethos .seal{position:absolute;left:50%;top:50%;width:84px;height:84px;margin:-42px 0 0 -42px;z-index:3;pointer-events:none}
.ethos .seal i{position:absolute;inset:0;border-radius:50%;background:radial-gradient(circle at 38% 34%,#d2453a,#8e1a14 62%,#5e0d09);box-shadow:0 4px 10px rgba(60,0,0,.45),inset 0 -3px 6px rgba(0,0,0,.35),inset 0 3px 5px rgba(255,160,140,.35);display:grid;place-items:center;font:700 34px/1 Georgia,serif;color:rgba(255,215,200,.55);text-shadow:0 -1px 0 rgba(0,0,0,.4)}
.ethos .seal i:nth-child(1){clip-path:polygon(0 0,58% 0,44% 38%,60% 62%,40% 100%,0 100%)}.ethos .seal i:nth-child(2){clip-path:polygon(58% 0,100% 0,100% 100%,40% 100%,60% 62%,44% 38%)}
.ethos .bar{display:flex;gap:8px;justify-content:flex-end;align-items:center;padding:10px 14px;border-top:1px solid rgba(120,90,40,.18);flex-wrap:wrap}
.ethos .bar button{border:0;border-radius:999px;padding:9px 14px;min-height:44px;font:600 13px system-ui,sans-serif;cursor:pointer;background:#3b2414;color:#f7efdc}
.ethos .bar .lg,.ethos .bar .wr{background:rgba(59,36,20,.1);color:#3b2414}.ethos .bar .lg{margin-right:auto}
@media (max-width:430px){.ethos .bar{flex-wrap:nowrap;gap:6px;padding:9px 10px}.ethos .bar button{padding:9px 10px;font-size:12px;white-space:nowrap}}
.ethos .hint{position:fixed;left:0;right:0;bottom:calc(10px + env(safe-area-inset-bottom));text-align:center;font:600 12px system-ui,sans-serif;color:rgba(255,226,180,.65);pointer-events:none;transition:opacity .5s}
@media (prefers-reduced-motion:reduce){.ethos .s,.ethos .cdl{transition:none;animation:none}.ethos .mt{display:none}.ethos .sg b{clip-path:none;animation:none}.ethos .s.key.v{animation:none;background-size:100% 100%}}`; document.head.appendChild(ETHOS_CSS);
// time awareness, the letter's own subject: which day of 2027 this is, how much of it is left, how much of today is left
function ethosTime(lang) {
  const td = String(A.today()), y = +td.slice(0, 4), d = new Date(td + 'T00:00:00'), now = new Date(), ko = lang === 'ko';
  const left = Math.max(0, 24 * 60 - (now.getHours() * 60 + now.getMinutes())), lh = Math.floor(left / 60), lm = left % 60;
  if (y < 2027) { const dd = Math.round((new Date('2027-01-01T00:00:00') - d) / 864e5);
    return { html: ko ? '<b>2027년까지 D-' + dd + '</b> · 새로운 모습으로 다시 태어나기 직전' : '<b>D-' + dd + ' to 2027</b> · on the eve of being reborn', p: 1 }; }
  const doy = Math.round((d - new Date(y + '-01-01T00:00:00')) / 864e5) + 1, tot = (y % 4 === 0 && y % 100 !== 0) || y % 400 === 0 ? 366 : 365;
  return { html: ko ? '<b>' + y + '년의 ' + doy + '번째 날</b> · 남은 날 ' + (tot - doy) + '일 · 오늘 남은 시간 <b>' + lh + '시간 ' + lm + '분</b>' : '<b>Day ' + doy + ' of ' + y + '</b> · ' + (tot - doy) + ' days left · <b>' + lh + 'h ' + lm + 'm</b> left today', p: doy / tot };
}
const ETHOS_SAY = ['삶은 선물이야. 오늘 1분도 허투루 쓰지 말자 💪', '다시 태어난 기분으로… 오늘도 한 걸음 🕯️', '지나간 시간은 못 돌려도, 오늘은 내 거다', '희망은 안 잃었어. 일하자! ✍️', '매 순간이 영원한 행복일 수 있다… 좋아, 집중!'];
let ethosOpen = null, ethosN = 0;
function openEthos() {
  if (ethosOpen && !ethosOpen.isConnected) { ethosOpen = null; ethosG.userData.paper.visible = true; }
  if (ethosOpen) return;
  let lang = localStorage.getItem('onepct.ethosLang') || 'en';
  const ov = document.createElement('div'); ov.className = 'ethos'; ov.setAttribute('role', 'dialog'); ov.setAttribute('aria-modal', 'true'); ov.setAttribute('aria-label', '2027 에토스');
  ov.innerHTML = '<div class="cdl"></div><div class="lt"><div class="tm"></div><div class="in"></div><div class="bar"><button class="lg"></button><button class="wr">📜 오늘을 기록하기</button><button class="cl">가슴에 새기기</button></div><div class="seal"><i>Д</i><i>Д</i></div></div><div class="hint">탭하면 바로 다 보여요</div>';
  if (!REDUCE) for (let i = 0; i < 18; i++) { const m = document.createElement('i'); m.className = 'mt'; m.style.left = (Math.random() * 100) + 'vw'; m.style.top = (60 + Math.random() * 45) + 'vh'; m.style.setProperty('--dx', ((Math.random() - .5) * 60) + 'px'); m.style.animationDuration = (7 + Math.random() * 8) + 's'; m.style.animationDelay = (Math.random() * 6) + 's'; const z = .6 + Math.random() * 1.2; m.style.width = m.style.height = (2 * z) + 'px'; ov.prepend(m); }
  const lt = ov.querySelector('.lt'), inn = ov.querySelector('.in'), lg = ov.querySelector('.lg'), tm = ov.querySelector('.tm'), seal = ov.querySelector('.seal'), hint = ov.querySelector('.hint'); if (REDUCE) hint.remove();
  const td = String(A.today()), dayN = Math.round(new Date(td + 'T00:00:00') / 864e5), TODAY = [3, 5, 7, 6, 0, 8, 1, 2][dayN % 8]; // today's sentence (the key line most often)
  let timers = [], revealed = false; const prevF = document.activeElement;
  const fill = reveal => { const E = ETHOS[lang]; timers.forEach(clearTimeout); timers = []; inn.className = 'in' + (lang === 'ko' ? ' ko' : '');
    const T = ethosTime(lang); tm.innerHTML = T.html + '<div class="pb"><i></i></div>'; requestAnimationFrame(() => requestAnimationFrame(() => tm.querySelector('.pb i').style.width = (T.p * 100).toFixed(1) + '%'));
    inn.innerHTML = '<div class="kick">2027 · Ethos</div><span class="tdl">' + (lang === 'ko' ? '🕯️ 오늘의 문장: ' : '🕯️ Today: ') + E.body[TODAY].replace(/<\/?i>/g, '') + '</span><p class="dt">' + E.date + '</p><p class="bd">' + E.body.map((t, i) => '<span class="s' + (i === 3 ? ' key' : '') + (i === TODAY ? ' td' : '') + '">' + t + '</span>').join(' ') + '</p><p class="sg s">' + E.sign[0] + '<br><b>' + E.sign[1] + '</b></p><p class="nt s">' + E.note + '</p>';
    lg.textContent = lang === 'en' ? '한국어' : 'English';
    const ss = [...inn.querySelectorAll('.s')]; if (!reveal || REDUCE) { ss.forEach(e => e.classList.add('v')); revealed = true; hint.style.opacity = 0; }
    else ss.forEach((e, i) => timers.push(setTimeout(() => { e.classList.add('v'); if (e.classList.contains('td') || e.classList.contains('key')) e.scrollIntoView({ block: 'nearest', behavior: 'smooth' }); if (i === ss.length - 1) { revealed = true; hint.style.opacity = 0; } }, 150 + i * 560))); };
  const W = Math.min(innerWidth * .94, 600), H = Math.min(innerHeight * .9, 860), r1 = { left: (innerWidth - W) / 2, top: (innerHeight - H) / 2, width: W, height: H };
  const r0 = screenRect(ethosG.userData.paper, 0, 0) || { left: innerWidth / 2 - 45, top: innerHeight / 2 - 58, width: 90, height: 116 };
  const px = r => ({ left: r.left + 'px', top: r.top + 'px', width: r.width + 'px', height: r.height + 'px' });
  Object.assign(lt.style, px(r1)); document.body.appendChild(ov); ethosOpen = ov; ethosN++; requestAnimationFrame(() => ov.classList.add('on'));
  const paper = ethosG.userData.paper; paper.visible = false; // it has left its frame
  const T1 = REDUCE ? 0 : 900, TS = REDUCE ? 0 : 520; inn.style.opacity = 0; tm.style.opacity = 0;
  lt.animate([Object.assign(px(r0), { transform: 'perspective(1400px) rotateX(10deg)' }), Object.assign(px(r1), { transform: 'perspective(1400px) rotateX(-4deg)', offset: .75 }), Object.assign(px(r1), { transform: 'none' })], { duration: T1, easing: 'cubic-bezier(.3,.7,.2,1)', fill: 'forwards' });
  // the wax seal presses, cracks and falls apart, then the ink comes up
  const halves = [...seal.children];
  seal.animate([{ transform: 'scale(1.6)', opacity: 0 }, { transform: 'scale(.94)', opacity: 1, offset: .7 }, { transform: 'scale(1)', opacity: 1 }], { duration: REDUCE ? 0 : 420, delay: T1 * .6, fill: 'both', easing: 'ease-out' });
  timers.push(setTimeout(() => { if (alarmOn()) { noise(.08, 3200, 900, .1); beep(140, .06, .05, 'triangle'); }
    halves.forEach((h, i) => h.animate([{ transform: 'none', opacity: 1 }, { transform: 'translate(' + (i ? 46 : -46) + 'px,90px) rotate(' + (i ? 38 : -42) + 'deg)', opacity: 0 }], { duration: REDUCE ? 0 : 700, fill: 'forwards', easing: 'cubic-bezier(.5,0,.8,.4)' })); }, T1 * .6 + 420 + TS));
  timers.push(setTimeout(() => { inn.style.transition = tm.style.transition = 'opacity .5s'; inn.style.opacity = tm.style.opacity = 1; fill(true); }, T1 * .6 + 420 + TS + 350));
  if (alarmOn()) noise(.5, 1400, 500, .04); // paper slipping out of the frame
  // a tap on the letter while the ink is still coming up shows it all at once (it opens on every launch, so it never makes you wait)
  inn.addEventListener('pointerdown', () => { if (revealed) return; timers.forEach(clearTimeout); timers = []; halves.forEach(h => h.style.opacity = 0); seal.style.display = 'none'; inn.style.opacity = tm.style.opacity = 1; fill(false); });
  const tk = setInterval(() => { if (!ov.isConnected) return clearInterval(tk); const T = ethosTime(lang), b = tm.querySelector('.pb'); tm.innerHTML = T.html; if (b) tm.appendChild(b); }, 30e3);
  lg.onclick = () => { lang = lang === 'en' ? 'ko' : 'en'; localStorage.setItem('onepct.ethosLang', lang); fill(false); };
  let closing = false;
  const close = async then => {
    if (closing) return; closing = true; removeEventListener('keydown', onKey, true); timers.forEach(clearTimeout); clearInterval(tk); ov.classList.remove('on');
    const r2 = screenRect(paper.parent, .1, .08) || r0; inn.style.opacity = 0; tm.style.opacity = 0; seal.style.display = 'none';
    await lt.animate([px(r1), Object.assign(px(r2), { opacity: .6 })], { duration: REDUCE ? 0 : 520, easing: 'cubic-bezier(.5,0,.75,.3)', fill: 'forwards' }).finished.catch(() => { });
    paper.visible = true; ov.remove(); ethosOpen = null; if (!then && prevF && prevF.isConnected && prevF.focus) prevF.focus({ preventScroll: true });
    if (then) then(); else if (W_ok()) setTimeout(() => { if (W_ok() && !document.querySelector('.ethos,.rules,.rm-scroll:not([hidden]),.onev:not([hidden])')) say(ETHOS_SAY[(ethosN + dayN) % ETHOS_SAY.length], 2.6); }, 500);
  };
  const W_ok = () => W.state === 'sit' && !busy && !calling && !W.out && !introOn;
  const onKey = e => { if (e.key === 'Escape') { e.stopPropagation(); close(); } }; addEventListener('keydown', onKey, true);
  ov.querySelector('.cl').onclick = () => close();
  ov.querySelector('.wr').onclick = () => close(() => openScroll());
  ov.addEventListener('pointerdown', e => { if (e.target === ov || e.target.classList.contains('cdl')) close(); });
  setTimeout(() => ov.querySelector('.cl').focus({ preventScroll: true }), T1 + 50);
}
// every time the app is opened, and again on coming back after 10+ minutes away (a home-screen app often resumes without reloading); waits until nothing else is on screen
function ethosAuto(n = 0, n0 = ethosN) {
  if (ethosN !== n0 || (ethosOpen && ethosOpen.isConnected)) return; /* already shown since this was scheduled (opened by hand, or still open): don't show it twice */
  const busyUI = document.querySelector('.rules,.onev:not([hidden]),.rm-scroll:not([hidden]),.pomov,.ethos,.ov,#onb,#intro,.intro,#a4wrap,.tdo') || introOn || cine.mode || panicOn || document.body.classList.contains('holo') || document.body.classList.contains('plan') || document.hidden || ($('#sheet') && $('#sheet').classList.contains('on'));
  if (busyUI) { if (n < 90) setTimeout(() => ethosAuto(n + 1, n0), 2000); return; }
  openEthos();
}
{ const n0 = ethosN; setTimeout(() => ethosAuto(0, n0), 4000); }
{ let hidAt = 0; document.addEventListener('visibilitychange', () => { if (document.hidden) hidAt = Date.now(); else if (hidAt && Date.now() - hidAt > 10 * 60e3) { hidAt = 0; const n0 = ethosN; setTimeout(() => ethosAuto(0, n0), 1200); } }); }
/* ---------- 💡 office lights: switch them off and the worker digs a desk lamp out of his drawer (left of the cat photo, shining on the books + keyboard);
   the intern borrows a smaller one, puts it right of her cactus, runs the plug to the socket on the pipe station (bottom-right of its right side) and only then switches it on ---------- */
const drw = new THREE.Group(); desk.add(drw); drw.position.set(-.72, .6, -.3);
{ const dm = M(0x8b97a5, { roughness: .45 });
  mesh(new THREE.BoxGeometry(.46, .15, .02), dm, drw, 0, 0, .46);
  mesh(new THREE.BoxGeometry(.16, .018, .02), metal, drw, 0, .02, .48, false);
  mesh(new THREE.BoxGeometry(.42, .01, .56), M(0x5b6573, { roughness: .8 }), drw, 0, -.06, .17, false);
  for (const x of [-.205, .205]) mesh(new THREE.BoxGeometry(.01, .1, .56), dm, drw, x, -.015, .17, false); mergeStatic(drw.children.slice(), { look: true }); }
const DRW_Z = drw.position.z;
const openDrw = (o, d = .4) => step(d, u => drw.position.z = DRW_Z + .28 * (o ? ease(u) : 1 - ease(u)));
function makeLamp(s, post, col) {
  const g = new THREE.Group(); scene.add(g); g.visible = false; const inn = new THREE.Group(); g.add(inn);
  const mt = M(col, { roughness: .35, metalness: .5 });
  mesh(new THREE.CylinderGeometry(.06 * s, .07 * s, .022 * s, 20), mt, inn, 0, .011 * s, 0);
  mesh(new THREE.CylinderGeometry(.009 * s, .009 * s, post * s, 8), mt, inn, 0, post * s / 2, 0);
  mesh(new THREE.SphereGeometry(.016 * s, 10, 8), mt, inn, 0, post * s, 0, false);
  const ax = .2 * s, ay = .04 * s, arm = mesh(new THREE.CylinderGeometry(.008 * s, .008 * s, Math.hypot(ax, ay), 8), mt, inn, ax / 2, post * s + ay / 2, 0);
  arm.rotation.z = -Math.atan2(ax, ay);
  const head = new THREE.Group(); inn.add(head); head.position.set(ax, post * s + ay, 0); head.rotation.z = .75;
  mesh(new THREE.CylinderGeometry(.022 * s, .07 * s, .09 * s, 18, 1, true), new THREE.MeshStandardMaterial({ color: col, roughness: .35, metalness: .5, side: THREE.DoubleSide }), head, 0, -.04 * s, 0);
  const bm = new THREE.MeshStandardMaterial({ color: 0xfff7e0, emissive: 0xffd27a, emissiveIntensity: .05, roughness: .3 });
  mesh(new THREE.SphereGeometry(.026 * s, 12, 10), bm, head, 0, -.06 * s, 0, false);
  const spot = new THREE.SpotLight(0xffd9a0, 0, 2.4, .8, .7, 1.6); spot.visible = false; scene.add(spot); scene.add(spot.target);
  return { g, inn, hold: -post * s * .55, head, bm, spot, lv: 0, on: false };
}
const LW = makeLamp(1, .3, 0x1f2937), LI = makeLamp(.8, .42, 0x2dd4bf);
const LW_AT = [-.86, .775, -.62], LW_YAW = -.46, LI_AT = [2.85, .745, .1], LI_YAW = -.9;
LW.spot.target.position.set(-.08, .775, -.22); LW.I = 3.2;
LI.spot.target.position.set(3.15, .745, .38); LI.I = 2.6; LI.spot.angle = 1.0;
// socket plate on the pipe station: right-hand face, bottom-right corner
const SOCK = new THREE.Vector3(STATION[0] + .233, .13, STATION[1] - .14);
{ const pl = mesh(new THREE.BoxGeometry(.014, .08, .1), M(0xf1f5f9, { roughness: .5 }), station, .226, .13, -.14, false);
  for (const dz of [-.018, .018]) mesh(new THREE.CylinderGeometry(.006, .006, .004, 8), M(0x111111), pl, .008, 0, dz, false).rotation.z = Math.PI / 2; }
const plug = new THREE.Group(); scene.add(plug); plug.visible = false;
mesh(new THREE.BoxGeometry(.04, .03, .03), M(0xf8fafc, { roughness: .5 }), plug, 0, 0, 0, false);
for (const dz of [-.008, .008]) mesh(new THREE.BoxGeometry(.018, .004, .003), metal, plug, -.028, 0, dz, false);
const cordM = M(0x1f2937, { roughness: .7 }); let lcord = null;
const CORD_DESK = [[2.8, .748, 0], [2.6, .748, 0], [2.535, .725, 0], [2.51, .4, -.03], [2.48, .012, -.08]].map(a => new THREE.Vector3(...a));
const CORD_SOCK = [[1.95, .012, -.42], [1.75, .02, -.44], [SOCK.x + .045, SOCK.y - .02, SOCK.z]].map(a => new THREE.Vector3(...a));
function setCord(end) { // end: 'hand' | 'sock' | null
  if (lcord) { scene.remove(lcord); lcord.geometry.dispose(); lcord = null; } if (!end) return;
  const a = LI.g.position, pts = [new THREE.Vector3(a.x - .03, a.y + .01, a.z - .04), ...CORD_DESK];
  if (end === 'sock') pts.push(...CORD_SOCK);
  else { const h = plug.position, f = pts[pts.length - 1]; pts.push(new THREE.Vector3((f.x + h.x) / 2, .012, (f.z + h.z) / 2), h.clone()); }
  lcord = mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts, false, 'catmullrom', .2), 48, .006, 5, false), cordM, scene, 0, 0, 0, false);
}
const LT = { off: A.S.set.lights === 0, wRun: false, iRun: false, cordHand: false };
const lclick = () => { if (alarmOn()) { beep(2200, .02, .05, 'square'); beep(900, .03, .04, 'square', .05); } };
const lHold = (l, b) => { l.inn.position.y = b ? l.hold : 0; };
function lseat(l, at, yaw) { lHold(l, false); l.g.position.set(...at); l.g.rotation.set(0, yaw, 0); l.g.visible = true; }
async function larc(l, at, yaw, d = .55) { const f = l.g.position.clone(), y0 = l.g.rotation.y; f.y += l.inn.position.y; lHold(l, false); l.g.position.copy(f);
  await step(d, u => { const e = ease(u); l.g.position.set(lerp(f.x, at[0], e), lerp(f.y, at[1], e) + .18 * Math.sin(Math.PI * u), lerp(f.z, at[2], e)); l.g.rotation.set(0, lerp(y0, yaw, e), 0); }); lseat(l, at, yaw); }
const wReady = () => !(away || busy || calling || pomoScene || panicOn || introOn || W.out || night.inBag || W.state !== 'sit' || nightPhase() === 'sleep');
async function until(ok, n = 40) { for (let k = 0; k < n; k++) { if (ok()) return true; await wait(1.5); } return false; }
async function wLamp(on) {
  LT.wRun = true;
  try {
    if (!on) { if (LW.on) { LW.on = false; lclick(); } if (!LW.g.visible) return; }
    await until(() => wReady() || W.out || on !== LT.off, 1e9); if (on !== LT.off) return;
    if (W.out) { if (on) { lseat(LW, LW_AT, LW_YAW); LW.on = true; } else { LW.on = false; LW.g.visible = false; } return; } // nobody here to see it
    busy = true;
    try {
      say(on ? '어두워졌네… 스탠드 꺼내야지 💡' : '스탠드 정리해야지 🧹', 1.5); W.state = 'stand'; await wait(.55);
      await walk([[-.66, .52]]); W.yawT = Math.PI; await wait(.3);
      if (on) {
        W.arms = 'stoop'; if (alarmOn()) noise(.3, 500, 200, .06); await openDrw(true); await wait(.25);
        LW.g.visible = true; lHold(LW, true); heldR = LW.g; W.arms = 'mug'; await wait(.35); W.arms = 'stoop'; await openDrw(false); W.arms = 'mug'; await wait(.2);
        W.yawT = Math.atan2(LW_AT[0] - W.x, LW_AT[2] - W.z); await wait(.3);
        heldR = null; W.arms = 'offer'; await larc(LW, LW_AT, LW_YAW); sfx.pop(); await wait(.3);
        say('고양이 사진 옆에 딱 🐱', 1.1); await wait(.6); W.arms = 'reach'; await wait(.35); lclick(); LW.on = true; say('딸깍 💡', 1); await wait(.6);
      } else {
        W.yawT = Math.atan2(LW_AT[0] - W.x, LW_AT[2] - W.z); await wait(.3); W.arms = 'offer'; await wait(.35);
        lHold(LW, true); heldR = LW.g; W.arms = 'mug'; W.yawT = Math.PI; await wait(.4);
        W.arms = 'stoop'; await openDrw(true); heldR = null; LW.g.visible = false; await wait(.2); await openDrw(false); sfx.thunk();
      }
      W.arms = null; await walk([SEAT]); W.yawT = Math.PI; await wait(.2); W.state = 'sit'; idleVar = 'type'; idleT = 0;
    } catch (e) { console.error(e); if (heldR === LW.g) heldR = null; if (on) { lseat(LW, LW_AT, LW_YAW); LW.on = true; } else LW.g.visible = false; drw.position.z = DRW_Z; }
    finally { W.arms = null; busy = false; if (queue.length) nextDelivery(); }
  } finally { LT.wRun = false; setTimeout(lampSync, 400); }
}
const iReady = () => internFree() && !pomoEnd && !LT.wRun && !introOn && nightPhase() !== 'sleep';
const I_SOCK = [2.02, -.42], I_LAMP = [2.86, .95], I_DRW = [-.66, .55];
function iSnap(on) { setCord(null); plug.visible = false; LT.cordHand = false; if (on) { lseat(LI, LI_AT, LI_YAW); plug.visible = true; plug.position.copy(SOCK).x += .03; plug.rotation.set(0, 0, 0); setCord('sock'); LI.on = true; } else { LI.on = false; LI.g.visible = false; } }
async function iLamp(on) {
  LT.iRun = true;
  try {
    if (!on) { if (LI.on) { LI.on = false; await wait(.3); sayI('저도 끌게요~', 1); lclick(); } if (!LI.g.visible) return; }
    await wait(on ? 1 : 2.5);
    const iAway = () => !intern.here || intern.gone || intern.out;
    await until(() => iReady() || iAway() || on !== LT.off, 1e9); if (on !== LT.off) return;
    if (!iReady()) { iSnap(on); return; } // she's not in: nobody to see it
    intern.errand = 'lamp'; intern.where = 'away'; intern.pose = null; intern.act = 'listen';
    try {
      if (on) {
        sayI('선배님, 저도 스탠드 하나만 빌릴게요! 💡', 1.8); await wait(.7);
        await walkI([INT_STAND, [.55, 1.3], I_DRW]); intern.yawT = Math.PI; await wait(.35);
        intern.pose = 'stoop'; if (alarmOn()) noise(.3, 500, 200, .06); await openDrw(true); await wait(.25);
        LI.g.visible = true; lHold(LI, true); heldI = LI.g; intern.pose = 'can'; sayI('작은 거 득템 ✨', 1.2); await wait(.35);
        intern.pose = 'stoop'; await openDrw(false); intern.pose = 'can';
        await walkI([[.55, 1.3], INT_STAND, I_LAMP]); intern.yawT = Math.atan2(LI_AT[0] - intern.x, LI_AT[2] - intern.z); await wait(.35);
        heldI = null; intern.pose = 'take'; await larc(LI, LI_AT, LI_YAW); sfx.pop(); await wait(.3);
        sayI('선인장 옆에 딱 🌵', 1.2); await wait(.5);
        intern.pose = 'take'; await wait(.3); lclick(); await wait(.3); sayI('어? 안 켜지네… 🤔', 1.4); await wait(1.5);
        sayI('아 맞다, 플러그! 🔌', 1.3); await wait(.4);
        plug.visible = true; heldI = plug; LT.cordHand = true; intern.pose = 'can'; await wait(.3);
        await walkI([I_SOCK]); intern.yawT = -Math.PI / 2; await wait(.35);
        intern.pose = 'stoop'; await wait(.45); heldI = null; LT.cordHand = false;
        { const f = plug.position.clone(), to = SOCK.clone(); to.x += .03; await step(.35, u => { plug.position.lerpVectors(f, to, ease(u)); plug.rotation.set(0, 0, 0); }); }
        setCord('sock'); sfx.thunk(); sayI('딱! 꽂았다 🔌', 1.2); await wait(.6); intern.pose = null;
        await walkI([INT_STAND, I_LAMP]); intern.yawT = Math.atan2(LI_AT[0] - intern.x, LI_AT[2] - intern.z); await wait(.35);
        intern.pose = 'take'; await wait(.35); lclick(); LI.on = true; sayI('이제야 켜졌다 ✨ 환하다!', 1.6); await wait(.8); intern.pose = null;
      } else {
        sayI('플러그부터 뽑고요 🔌', 1.4); await wait(.6);
        await walkI([I_SOCK]); intern.yawT = -Math.PI / 2; await wait(.35); intern.pose = 'stoop'; await wait(.45);
        heldI = plug; LT.cordHand = true; intern.pose = 'can'; await wait(.3);
        await walkI([INT_STAND, I_LAMP]); intern.yawT = Math.atan2(LI_AT[0] - intern.x, LI_AT[2] - intern.z); await wait(.35);
        heldI = null; LT.cordHand = false; setCord(null); plug.visible = false; intern.pose = 'take'; await wait(.35);
        lHold(LI, true); heldI = LI.g; intern.pose = 'can'; await wait(.3);
        await until(() => !LT.wRun, 20);
        await walkI([INT_STAND, [.55, 1.3], I_DRW]); intern.yawT = Math.PI; await wait(.35);
        intern.pose = 'stoop'; await openDrw(true); heldI = null; LI.g.visible = false; await wait(.2); await openDrw(false); sfx.thunk();
        sayI('제자리에 쏙 👍', 1.1); await wait(.5); intern.pose = null;
      }
      await walkI([[.55, 1.3], INT_STAND, INT_SEAT]);
    } catch (e) { console.error(e); heldI = null; iSnap(on); drw.position.z = DRW_Z; }
    heldI = null; LT.cordHand = false;
    Object.assign(intern, { errand: null, pose: null, state: 'sit', where: 'desk', yawT: Math.PI, act: 'nap', actT: 0 });
    if (Math.hypot(intern.x - INT_SEAT[0], intern.z - INT_SEAT[1]) > .05) { intern.x = INT_SEAT[0]; intern.z = INT_SEAT[1]; }
  } finally { LT.iRun = false; setTimeout(lampSync, 400); }
}
// start whichever trip is needed to match the switch; a trip already under way finishes first, then this runs again
function lampSync() {
  if (!LT.wRun && (LW.g.visible !== LT.off || LW.on !== LT.off)) wLamp(LT.off);
  if (!LT.iRun && (LI.g.visible !== LT.off || LI.on !== LT.off)) iLamp(LT.off);
}
function lightsToggle() {
  const mid = LT.wRun || LT.iRun;
  LT.off = !LT.off; A.S.set.lights = LT.off ? 0 : 1; A.save(); lclick();
  A.toast(mid ? (LT.off ? '🌑 불을 껐어요 · 하던 것 마치고 스탠드를 다시 꺼낼게요' : '💡 불을 켰어요 · 하던 것 마치고 바로 정리할게요') : LT.off ? '🌑 사무실 불을 껐어요 · 스탠드를 꺼낼게요' : '💡 사무실 불을 켰어요');
  lampSync();
}
// 10: a switch flipped on another device shows up here without a reload
const lightsFromData = () => { const off = A.S.set.lights === 0; if (off !== LT.off) { LT.off = off; lampSync(); } };
addEventListener('onepct:data', lightsFromData); addEventListener('onepct:cloud', lightsFromData);
// 12: edit the floating phrase
function editWord() {
  if (document.querySelector('.wedit')) return;
  const ov = document.createElement('div'); ov.className = 'wedit'; ov.setAttribute('role', 'dialog'); ov.setAttribute('aria-modal', 'true'); ov.setAttribute('aria-label', '가운데 문구 바꾸기');
  ov.innerHTML = '<form class="wbox"><h3>✏️ 가운데 문구</h3><p>방 한가운데 떠 있는 문구예요. 24자까지.</p><input maxlength="24" autocomplete="off" spellcheck="false" aria-label="문구"><div class="wbt"><button type="button" class="w0">기본값</button><button type="button" class="wx">취소</button><button type="submit" class="wok">저장</button></div></form>';
  document.body.appendChild(ov); const inp = ov.querySelector('input'); inp.value = word.text;
  const close = () => { removeEventListener('keydown', onKey, true); ov.remove(); $('#bMenu').focus(); };
  const onKey = e => { if (e.key === 'Escape') { e.stopPropagation(); close(); } }; addEventListener('keydown', onKey, true);
  const put = v => { v = v.trim().slice(0, 24); if (!v || v === WORD0) delete A.S.set.word; else A.S.set.word = v; A.save(); word.set(wordOf()); close(); A.toast('✏️ 가운데 문구를 바꿨어요'); };
  ov.querySelector('form').onsubmit = e => { e.preventDefault(); put(inp.value); };
  ov.querySelector('.w0').onclick = () => put(WORD0); ov.querySelector('.wx').onclick = close;
  ov.addEventListener('pointerdown', e => { if (e.target === ov) close(); });
  setTimeout(() => { inp.focus(); inp.select(); }, 30);
}
const KEYS_TXT = '⌨️ N 두루마리 · O 한 가지 · P 뽀모도로 · L 불 · T 할 일 · D 패닉 · 1–8 벽 · R 시점 · ←→ 회전 · ? 도움말';
function showKeys() { A.toast(KEYS_TXT); }
{ const st = document.createElement('style'); st.textContent = `.srh{position:absolute;width:1px;height:1px;overflow:hidden;clip:rect(0 0 0 0);white-space:nowrap}
.wedit{position:fixed;inset:0;z-index:60;display:grid;place-items:center;background:rgba(2,6,23,.55);backdrop-filter:blur(3px)}
.wedit .wbox{width:min(92vw,380px);background:#0f172a;color:#e2e8f0;border:1px solid #1e293b;border-radius:18px;padding:18px;box-shadow:0 20px 50px rgba(0,0,0,.45);font-family:inherit}
.wedit h3{margin:0 0 4px;font-size:17px;color:#fde68a}.wedit p{margin:0 0 12px;font-size:13px;color:#94a3b8}
.wedit input{width:100%;box-sizing:border-box;padding:12px;border-radius:12px;border:1px solid #334155;background:#020617;color:#ecfeff;font:800 17px inherit;letter-spacing:.02em}
.wedit .wbt{display:flex;gap:8px;margin-top:12px}.wedit .wbt button{flex:1;padding:11px;border-radius:12px;border:0;font:700 14px inherit;background:#1e293b;color:#e2e8f0;cursor:pointer}
.wedit .wbt .wok{background:#facc15;color:#0b0f19}`; document.head.appendChild(st); }
if (LT.off) { LTS.k = 1; lseat(LW, LW_AT, LW_YAW); LW.on = true; iSnap(true); }
const cordAt = new THREE.Vector3(1e9, 0, 0);
function lampTick(dt) {
  LTS.k = lerp(LTS.k, LT.off ? 1 : 0, REDUCE ? 1 : 1 - Math.exp(-dt * 2.5));
  const sl = nightPhase() === 'sleep'; if (sl !== LT.sl) { if (LT.sl !== undefined && (LW.on || LI.on)) lclick(); LT.sl = sl; } // lamps off while everyone sleeps, back on in the morning
  for (const l of [LW, LI]) { const want = l.on && l.g.visible && !sl ? 1 : 0; l.lv = lerp(l.lv, want, 1 - Math.exp(-dt * 14)); if (!want && l.lv < .002) l.lv = 0;
    l.spot.visible = l.lv > 0; l.spot.intensity = l.lv * l.I; l.bm.emissiveIntensity = .05 + l.lv * 3;
    if (l.lv > 0) l.head.getWorldPosition(l.spot.position); }
  if (LT.cordHand) { if (plug.position.distanceToSquared(cordAt) > .0004) { cordAt.copy(plug.position); setCord('hand'); } } else cordAt.x = 1e9;
}
window.ROOM = { bakeSrc: () => ({ scene, R: RV + .25, objs: [desk, station, coolerG, vendG, coffeeG, tableG, sodaG, intG, plant, crate.g, ...walls.map(w => w.grp), ...pillars] }), // tools/bake: what the floor lightmap is baked from
  playBall, ball: () => ball, setHQ, get hq() { return !!HQ.fx; }, get mwDoor() { return mwDoor; }, openRules, openEthos, iact: a => setIAct(a), tomReset: n => crate.reset(n), get held() { return { R: heldR, I: heldI }; }, get lap() { return LAP; }, get intG() { return intG; }, editWord, showKeys, lights: () => ({ off: LT.off, k: LTS.k, w: LW.on, i: LI.on, wRun: LT.wRun, iRun: LT.iRun, cord: !!lcord }), lightsToggle, follow: w => w ? lockOn(w) : unFollow(), following: () => follow, iAct: () => intern.act, dog: () => dog, dogDo: async k => { const f = ({ beg: dogBeg, vend: dogVend, crate: dogCrate, roam: dogRoam, zoom: dogZoom, bark: dogBark, drink: dogDrink })[k]; if (!f) return; const h0 = dog.hold; dog.hold = true; try { await f(); } finally { dog.hold = h0; } }, obst: () => (refreshObst(), OBST), one: () => ONE, tomato() { const d = A.today(); A.S.pomo = A.S.pomo || {}; A.S.pomo[d] = (A.S.pomo[d] || 0) + 1; A.save(); crateRun(); return crate.shown; }, get crate() { return [crate.shown, pomoTotal(), crate.busy, intern.errand]; }, arrive: () => internArrive(), get vms() { return VMS; }, get bite() { return BITE; }, get sip() { return SIP; }, ierr: k => internErrand(k), get wik() { return wIK; }, get tbag() { return TB && [TB.d, TB.n, TB.cap, tbag.g.visible, TB.placed]; }, errand, get word() { return word.text; }, holo(k) { holos.forEach((h, i) => (k == null || i === k) && h && h.perform()); }, get ikdbg() { const m = new THREE.Vector3(), h = new THREE.Vector3(), top = new THREE.Vector3(0, iIK.h, 0); I.mouth.getWorldPosition(m); I.R.hand.getWorldPosition(h); if (iIK.item) iIK.item.localToWorld(top); return { k: +iIK.k.toFixed(2), mode: iIK.mode, rimToMouth: +top.distanceTo(m).toFixed(3), handToTarget: +h.distanceTo(iIK.target).toFixed(3), sol: iIK.sol.map(v => +v.toFixed(2)), mouth: m.toArray().map(v => +v.toFixed(2)), hand: h.toArray().map(v => +v.toFixed(2)) }; }, idrink(table) { if (table) { iCup.visible = true; iCup.position.set(INT_SEAT[0] + .17, .745 + .0375, .52); iCup.rotation.set(0, 0, 0); return iDrink(iCup, .0375, true); } heldI = can2; can2.visible = true; intern.pose = 'can'; return iDrink(can2, .06, false); }, get iobj() { return intern; }, get can2() { return can2; }, get dq() { return { q: queue.length, busy, tubeBusy, wDel, iDel, pumping, away, calling, pomoScene, introOn, panicOn, inBag: night.inBag, iw: intern.where, ihere: intern.here, W: W.state }; }, get mug() { return mug; }, set idle(v) { idleVar = v; idleT = 0; }, set cut(v) { cine.force = v; }, set peek(v) { cine.peek = v; }, get cine() { return cine.mode + ':' + cine.stage; },startCall: i => startCall(CALLS[i]), openScroll, closeScroll, openWall, closeWall, resetCam, pickGoal, sendScroll, get busy() { return busy; }, get intro() { return introOn; }, set speed(v) { SPEED = v; }, set meal(v) { meal.force = v; }, set mealHour(v) { meal.hour = v; }, get meal() { return meal.stage + ':' + meal.on; }, set intern(v) { intern.here = v; }, set night(v) { night.force = v; }, get night() { return JSON.stringify({ pj: night.pj, bag: night.inBag, lie: +night.lie.toFixed(2), run: night.running, gone: !!intern.gone, dim: +night.dim.toFixed(2) }); }, interact, setIAct, internMeal, internErrand, get W() { return W; }, get I() { return intern; }, get IR() { return I; }, panic: () => panicScene(), pomo: () => pomoBegin(), set pomoLeft(ms) { pomoEnd = Date.now() + ms; pomoHalf = true; }, snackBreak: () => errand('break'), get door() { return [DIN, DOUT, doorA, [...openers]]; }, doorSet: a => { doorA = a; setDoor(a); }, get dpiv() { return dPiv.toArray(); }, set food(v) { wFood = v; }, get food() { return +wFood.toFixed(2) + '/' + (meal.portion || 1); }, wc: (who, urgent) => who === 'I' ? internWC(!!urgent) : wcTrip(!!urgent), todoList: () => openTodoList(), pen: () => [[W.L, cur, 'lx', 'lz', 'lex', 'ly', W_BOX], [W.R, cur, 'rx', 'rz', 'rex', 'ry', W_BOX], [I.L, iCur, 'lx', 'lz', 'lex', 'ly', I_BOX], [I.R, iCur, 'rx', 'rz', 'rex', 'ry', I_BOX]].map(([a, c, kx, kz, ke, ky, B]) => +armPen(a, c[kx], ky ? c[ky] || 0 : 0, c[kz], c[ke], B).toFixed(5)) };
