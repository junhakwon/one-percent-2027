/* Device sync over Firestore.
   The app state S is split into small records ("log:<id>", "set:daily", "goal:3" …), one Firestore doc each, newest edit wins.
   The shadow (localStorage) remembers what was last seen per record: key → [hash, edit time, dirty]. hash 0 = deleted.
   localStorage stays the source the app reads, so everything keeps working offline. */
import { firebaseConfig } from './firebase-config.js';

const A = window.APP, SHK = 'onepct27.sync', BAK = 'onepct27.beforeSync';
const CDN = 'https://www.gstatic.com/firebasejs/13.5.1/';
const SETS = ['daily', 'saveM', 'pullBase', 'jptBase', 'mine'];   // the other settings belong to the device
const DEF = { daily: 3, saveM: null, pullBase: null, jptBase: 815 };
const J = JSON.stringify;

function hash(s) { let a = 0xdeadbeef, b = 0x41c6ce57; for (let i = 0; i < s.length; i++) { const c = s.charCodeAt(i); a = Math.imul(a ^ c, 2654435761); b = Math.imul(b ^ c, 1597334677); }
  return (a >>> 0).toString(36) + (b >>> 0).toString(36); }
const hOf = v => v == null ? 0 : hash(v);

/* ---------- state <-> records ---------- */
const filled = c => !!c && (Object.entries(c).some(([k, v]) => k !== 'acts' && v) || (c.acts || []).some(Boolean));
function flatten(S) {
  const m = new Map(), put = (k, v) => m.set(k, J(v));
  for (const l of S.logs) if (l && l.id) put('log:' + l.id, l);
  for (const [d, v] of Object.entries(S.days)) if (v && v.note) put('day:' + d, v);
  for (const [k, v] of Object.entries(S.ms)) if (v) put('ms:' + k, v);
  for (const [k, r] of Object.entries(S.rv)) for (const [f, v] of Object.entries(r || {})) if (v) put('rv:' + k + ':' + f, v);
  if (S.letter && (S.letter.text || S.letter.sealed)) put('letter', S.letter);
  (S.goals || []).forEach((c, k) => { if (filled(c)) put('goal:' + k, c); });
  for (const id of (S.set.shop && S.set.shop.own) || []) put('shop:' + id, 1);
  for (const k of SETS) if (k !== 'mine') put('set:' + k, S.set[k] ?? null);
  // "mine" = own goals instead of the built-in ones. An empty new office says nothing about it yet.
  if (S.set.mine && (S.goals || []).some(c => c && c.n)) put('set:mine', 1); else if (!S.set.mine && S.logs.length) put('set:mine', 0);
  return m;
}
function applyOne(S, key, v) {
  const i = key.indexOf(':'), kind = i < 0 ? key : key.slice(0, i), id = key.slice(i + 1), x = v == null ? null : JSON.parse(v);
  const setIn = (o, k) => { if (x == null) delete o[k]; else o[k] = x; };
  if (kind === 'log') { const n = S.logs.findIndex(l => l.id === id); if (x == null) { if (n >= 0) S.logs.splice(n, 1); } else if (n >= 0) S.logs[n] = x; else S.logs.push(x); }
  else if (kind === 'day') setIn(S.days, id);
  else if (kind === 'ms') setIn(S.ms, id);
  else if (kind === 'rv') { const j = id.lastIndexOf(':'), k = id.slice(0, j); S.rv[k] = S.rv[k] || {}; setIn(S.rv[k], id.slice(j + 1)); }
  else if (kind === 'letter') S.letter = x || {};
  else if (kind === 'goal') { S.goals = S.goals || []; S.goals[+id] = x; }
  else if (kind === 'shop') { const sh = S.set.shop = S.set.shop || { own: [] }; sh.own = sh.own.filter(o => o !== id); if (x != null) sh.own.push(id); }
  else if (kind === 'set' && SETS.includes(id)) { if (id === 'mine' && !x) delete S.set.mine; else S.set[id] = x ?? DEF[id]; }
}

/* ---------- shadow ---------- */
let sh = null;   // {uid, linked, cur: newest server time seen (ms), k: {key: [hash, t, dirty]}}
function readShadow() { try { sh = JSON.parse(localStorage.getItem(SHK)); } catch (_) { sh = null; } }
function writeShadow() { try { if (sh) localStorage.setItem(SHK, J(sh)); } catch (_) { } }
/* deletions are only recorded while the app is running: if entries are simply missing at start-up
   (storage cleared, broken file) this device joins again like a new one instead of deleting them everywhere */
function diff(start) {
  if (!sh || !sh.linked || A.SAMPLE) return;
  const now = Date.now(), m = flatten(A.S); let ch = false;
  if (start && Object.keys(sh.k).some(k => sh.k[k][0] !== 0 && !k.startsWith('set:') && !m.has(k))) { sh = { uid: sh.uid, linked: false, cur: 0, k: {} }; writeShadow(); return; }
  for (const [k, v] of m) { const h = hash(v), o = sh.k[k]; if (!o || o[0] !== h) { sh.k[k] = [h, Math.max(now, o ? o[1] + 1 : 0), 1]; ch = true; } }
  for (const k in sh.k) { const o = sh.k[k]; if (o[0] === 0 || m.has(k) || k.startsWith('set:')) continue;
    sh.k[k] = [0, Math.max(now, o[1] + 1), 1]; ch = true; }
  if (ch) writeShadow();
}
const dirtyKeys = () => sh ? Object.keys(sh.k).filter(k => sh.k[k][2]) : [];

/* ---------- screen ---------- */
let state = 'off', wantDraw = false;
const TEXT = { off: '꺼짐', load: '연결 중…', sync: '동기화 중…', ok: '✓ 최신 상태', offline: '오프라인 · 연결되면 자동 전송', login: '다시 로그인이 필요해요', error: '⚠️ 동기화 오류' };
function setState(s) { state = s; const el = document.getElementById('syncst'); if (el) el.textContent = TEXT[s]; }
const typing = () => { const e = document.activeElement; return !!(e && /^(TEXTAREA|INPUT)$/.test(e.tagName) && e.closest('#app')); };
function draw() { if (typing()) { wantDraw = true; return; } wantDraw = false; A.applyGoals(); A.render(); }
addEventListener('focusout', () => { if (wantDraw) setTimeout(() => { if (wantDraw) draw(); }, 50); });

/* ---------- firebase ---------- */
let F = null, unsub = null, ready = false, pushing = false, pushT = 0;
async function boot() {
  if (F) return F;
  const [app, au, fs] = await Promise.all(['app', 'auth', 'firestore'].map(n => import(CDN + 'firebase-' + n + '.js')));
  const a = app.initializeApp(firebaseConfig), auth = au.getAuth(a), db = fs.getFirestore(a);
  const em = window.__fbEmulator; if (em) { au.connectAuthEmulator(auth, em.auth, { disableWarnings: true }); fs.connectFirestoreEmulator(db, em.host, em.port); }
  F = { au, fs, auth, db };
  au.onAuthStateChanged(auth, u => { if (u) start(u.uid); else { stop(); setState(sh ? 'login' : 'off'); } });
  return F;
}
function stop() { if (unsub) unsub(); unsub = null; ready = false; }
const colOf = uid => F.fs.collection(F.db, 'users', uid, 'r');
function start(uid) {
  stop(); if (A.SAMPLE) return;
  if (!sh || sh.uid !== uid) sh = { uid, linked: false, cur: 0, k: {} };
  setState('load');
  const first = [], q = F.fs.query(colOf(uid), F.fs.where('s', '>', F.fs.Timestamp.fromMillis(Math.max(0, sh.cur - 60000))));
  unsub = F.fs.onSnapshot(q, { includeMetadataChanges: true }, snap => {
    const recs = []; let cur = sh.cur;
    for (const c of snap.docChanges()) { if (c.type === 'removed' || c.doc.metadata.hasPendingWrites) continue; const d = c.doc.data();
      if (!d.s) continue; recs.push({ k: decodeURIComponent(c.doc.id), v: d.v ?? null, t: d.t || 0 }); cur = Math.max(cur, d.s.toMillis()); }
    if (!sh.linked) { first.push(...recs); if (snap.metadata.fromCache) { if (!navigator.onLine) setState('offline'); return; } link(first); }
    else merge(recs);
    sh.cur = cur; writeShadow();
    if (!snap.metadata.fromCache) ready = true;
    if (ready) push();
    setState(snap.metadata.fromCache ? 'offline' : dirtyKeys().length ? 'sync' : 'ok');
  }, e => { console.error('sync', e); unsub = null; ready = false; setState('error'); });
}

/* newest edit wins; equal times are settled by hash so every device picks the same one */
function merge(recs) {
  let ch = false;
  for (const r of recs) { const o = sh.k[r.k], h = hOf(r.v);
    if (o && o[0] === h) { if (r.t >= o[1]) sh.k[r.k] = [h, r.t, 0]; continue; }
    if (o && (o[1] > r.t || (o[1] === r.t && String(o[0]) > String(h)))) { o[2] = 1; continue; }   // ours is newer: send it again
    applyOne(A.S, r.k, r.v); sh.k[r.k] = [h, r.t, 0]; ch = true; }
  if (ch) commit();
}
function commit() {
  A.S.logs.sort((a, b) => a.d < b.d ? -1 : a.d > b.d ? 1 : (a.t || 0) - (b.t || 0));
  // re-read hashes of what was applied so that a differently ordered field never looks like an edit
  const m = flatten(A.S); for (const [k, v] of m) if (sh.k[k] && !sh.k[k][2]) sh.k[k][0] = hash(v);
  A.persist(); writeShadow(); draw();
}

/* first connection of this device: combine both sides, nothing is thrown away */
const joinText = (a, b) => !a || (b && b.includes(a)) ? b : !b || a.includes(b) ? a : b + '\n' + a;
function link(recs) {
  const S = A.S;
  try { if (S.logs.length && !localStorage.getItem(BAK)) localStorage.setItem(BAK, J(S)); } catch (_) { }
  const remote = new Map(recs.map(r => [r.k, r])), now = Date.now(), k = {}, local = flatten(S);
  if (S.set.mine && !local.has('set:mine') && remote.has('set:mine') && remote.get('set:mine').v === '0') delete S.set.mine;
  for (const [key, v] of local) { const r = remote.get(key), h = hash(v), kind = key.split(':')[0];
    if (!r) { k[key] = [h, baseT(key, v), 1]; continue; }
    if (hOf(r.v) === h) { k[key] = [h, r.t, 0]; remote.delete(key); continue; }
    let j = null;
    if (r.v != null && (kind === 'day' || kind === 'rv' || kind === 'letter')) { const a = JSON.parse(v), b = JSON.parse(r.v);
      j = kind === 'rv' ? joinText(a, b) : kind === 'day' ? { ...a, ...b, note: joinText(a.note, b.note) } : { ...a, ...b, text: joinText(a.text, b.text) }; }
    if (j) { const js = J(j); applyOne(S, key, js); k[key] = [hash(js), now, 1]; remote.delete(key); }
    else if (baseT(key, v) > r.t) { k[key] = [h, baseT(key, v), 1]; remote.delete(key); } }
  for (const [key, r] of remote) { applyOne(S, key, r.v); k[key] = [hOf(r.v), r.t, 0]; }
  sh.k = k; sh.linked = true;
  S.set.intro = 1; S.set.onb = 1; const el = document.getElementById('intro'); if (el) el.remove();   // no welcome screen on a joined device
  commit(); A.toast('☁️ 동기화 연결 완료 · 기록 ' + S.logs.length + '개');
}
function baseT(key, v) { if (key.startsWith('log:')) return JSON.parse(v).t || 1;
  if (key.startsWith('set:')) return key === 'set:mine' ? +v : v === J(DEF[key.slice(4)]) ? 0 : 1; return 1; }

async function push() {
  if (pushing || !ready || !sh || !sh.linked) return; const keys = dirtyKeys().slice(0, 400); if (!keys.length) return;
  pushing = true; const uid = sh.uid, m = flatten(A.S), b = F.fs.writeBatch(F.db), sent = [];
  for (const k of keys) { const [h, t] = sh.k[k]; const v = h === 0 ? null : m.get(k); if (h !== 0 && (v == null || hash(v) !== h)) continue;
    b.set(F.fs.doc(colOf(uid), encodeURIComponent(k)), { v, t, s: F.fs.serverTimestamp() }); sent.push([k, h, t]); }
  if (!sent.length) { pushing = false; return; }
  setState(navigator.onLine ? 'sync' : 'offline'); let ok = false;
  try { await b.commit(); ok = true; } catch (e) { console.error('sync push', e); setState('error'); }
  pushing = false; if (!ok || !sh || sh.uid !== uid) return;
  for (const [k, h, t] of sent) { const o = sh.k[k]; if (o && o[0] === h && o[1] === t) o[2] = 0; }
  writeShadow(); if (dirtyKeys().length) push(); else if (ready) setState('ok');
}
function touch() { diff(false); if (dirtyKeys().length) { if (ready) setState('sync'); clearTimeout(pushT); pushT = setTimeout(push, 700); } }

/* ---------- sign-in sheet ---------- */
const ERR = { 'auth/invalid-credential': '이메일이나 비밀번호가 맞지 않아요', 'auth/wrong-password': '이메일이나 비밀번호가 맞지 않아요', 'auth/user-not-found': '이메일이나 비밀번호가 맞지 않아요', 'auth/invalid-email': '이메일 주소를 확인해 주세요', 'auth/too-many-requests': '잠시 후 다시 시도해 주세요', 'auth/network-request-failed': '인터넷 연결을 확인해 주세요' };
function openLogin() {
  if (A.SAMPLE) return;
  const intro = document.getElementById('intro'); if (intro) intro.style.zIndex = 39;   // below the sheet
  if (F && F.auth.currentUser) { A.openSheet(`<div class="sh-h"><span class="e">☁️</span><b>기기 동기화</b><button class="x" data-close aria-label="닫기">✕</button></div>
   <p class="sub" style="font-size:14.5px;line-height:1.6;margin:4px 0 0">${A.esc(F.auth.currentUser.email || '')}<br>같은 계정으로 로그인한 기기끼리 기록이 자동으로 맞춰져요.</p>
   ${localStorage.getItem(BAK) ? '<button class="big-btn ghost" data-sync="bak">연결 전 사본 저장</button>' : ''}<button class="big-btn ghost" data-sync="out">이 기기에서 로그아웃</button>`); return; }
  const inp = 'style="display:block;width:100%;padding:14px;margin-top:10px;border-radius:12px;border:1px solid rgba(0,0,0,.2);background:#fff;color:#1d1206;font-size:16px"';
  A.openSheet(`<form id="syncf"><div class="sh-h"><span class="e">☁️</span><b>기기 동기화</b><button type="button" class="x" data-close aria-label="닫기">✕</button></div>
   <p class="sub" style="font-size:14.5px;line-height:1.6;margin:4px 0 0">휴대폰과 컴퓨터에서 같은 계정으로 로그인하면 기록이 합쳐지고 계속 맞춰져요.</p>
   <input name="em" type="email" autocomplete="username" autocapitalize="off" placeholder="이메일" aria-label="이메일" required ${inp}><input name="pw" type="password" autocomplete="current-password" placeholder="비밀번호" aria-label="비밀번호" required ${inp}>
   <p id="syncerr" role="alert" style="color:#be123c;font-size:14px;min-height:20px;margin:10px 0 0"></p><button class="big-btn" style="margin-top:4px">로그인</button></form>`);
}
document.addEventListener('submit', async e => { if (e.target.id !== 'syncf') return; e.preventDefault(); const f = e.target, b = f.querySelector('.big-btn'), er = f.querySelector('#syncerr'); b.disabled = true; er.textContent = '';
  try { await boot(); await F.au.signInWithEmailAndPassword(F.auth, f.em.value.trim(), f.pw.value); A.closeSheet(); }
  catch (x) { console.error(x); er.textContent = ERR[x.code] || '연결하지 못했어요. 인터넷을 확인하고 다시 시도해 주세요'; } b.disabled = false; });
document.addEventListener('click', async e => { const t = e.target.closest('[data-sync]'); if (!t) return; const d = t.dataset.sync;
  if (d === 'open') openLogin();
  else if (d === 'out') { A.closeSheet(); await F.au.signOut(F.auth); A.toast('로그아웃했어요. 기록은 이 기기에 그대로 있어요'); }
  else if (d === 'bak') { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([localStorage.getItem(BAK)], { type: 'application/json' })); a.download = 'one-percent-2027-before-sync.json'; a.click(); } });

/* ---------- start ---------- */
if (firebaseConfig && !A.SAMPLE) {
  window.SYNC = { touch, on: () => !!(sh && sh.linked), row: () => `<div class="row"><span>☁️ 기기 동기화<br><small id="syncst" class="muted">${TEXT[state]}</small></span><button class="lk" data-sync="open">${sh && state !== 'login' ? '관리' : '로그인'}</button></div>` };
  readShadow(); diff(true);
  // another tab of this browser saved: take over its state so this tab never writes back an older one
  addEventListener('storage', e => { if (e.key !== 'onepct27.v1' && e.key !== SHK) return; readShadow(); if (e.key === 'onepct27.v1') { A.reload(); draw(); } });
  addEventListener('online', () => { if (F && F.auth.currentUser && !unsub) start(F.auth.currentUser.uid); });
  document.addEventListener('visibilitychange', () => { if (document.hidden) { clearTimeout(pushT); push(); } else if (!F && sh) boot().catch(() => setState('offline')); else if (F && F.auth.currentUser && !unsub) start(F.auth.currentUser.uid); });
  const intro = document.querySelector('#intro .box'); if (intro) intro.insertAdjacentHTML('beforeend', '<button class="peek" data-sync="open">☁️ 다른 기기의 기록 불러오기</button>');
  if (sh) { setState('load'); boot().catch(e => { console.error(e); setState('offline'); }); }
  if (!intro) A.render();
}
