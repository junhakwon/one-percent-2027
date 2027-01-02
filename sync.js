// Cloud backup + sync (Firebase Auth with Google + Firestore). Only the signed-in owner can read/write users/{uid}.
// The monthly savings target (S.set.saveM) never leaves the device.
// public web-client identifiers (not secrets); access is enforced by Firestore rules: users/{uid} readable/writable only by that signed-in uid
const FIREBASE_CONFIG = {
  apiKey: 'AIzaSyCV-xj7wypWXEPq7OKbHkGFb2ctHesGRk8',
  authDomain: 'percent-cdb64.firebaseapp.com',
  projectId: 'percent-cdb64',
  storageBucket: 'percent-cdb64.firebasestorage.app',
  messagingSenderId: '805831096516',
  appId: '1:805831096516:web:424d24ff662b4b6c10b191',
};

const V = '10.12.2', CDN = `https://www.gstatic.com/firebasejs/${V}/`;
const A = window.APP, KEY = 'onepct27.v1', DEV = (() => { let d = localStorage.getItem('onepct.dev'); if (!d) { d = Math.random().toString(36).slice(2, 10); localStorage.setItem('onepct.dev', d); } return d; })();
const C = { ready: false, user: null, status: 'off', last: +localStorage.getItem('onepct.cloudLast') || 0 }; // last good sync survives a relaunch
window.CLOUD = C;
const ago = t => { const d = new Date(t), n = new Date(), days = Math.round((new Date(n.getFullYear(), n.getMonth(), n.getDate()) - new Date(d.getFullYear(), d.getMonth(), d.getDate())) / 864e5); return (days === 0 ? '' : days === 1 ? '어제 ' : (d.getMonth() + 1) + '/' + d.getDate() + ' ') + d.toLocaleTimeString('ko-KR', { hour: '2-digit', minute: '2-digit' }); };
const label = () => C.user ? C.status === 'error' ? '⚠️ 동기화 오류 · 눌러서 다시 시도' : C.status !== 'saving' && C.last && Date.now() - C.last > 3 * 864e5 ? `⚠️ ${ago(C.last)} 이후 동기화 안 됨 · 인터넷 연결을 확인해 주세요` : `☁️ 동기화 켜짐 · ${C.status === 'saving' ? '저장 중…' : C.last ? ago(C.last) + ' 저장됨' : '연결됨'}` : '☁️ 클라우드 동기화 (구글 로그인)';
C.label = label;
const emit = () => dispatchEvent(new Event('onepct:cloud'));

// the sample office never touches the cloud (it would upload, or merge into, the sample records)
if (A.sample || A.SAMPLE) C.toggle = () => A.toast('샘플 사무실에서는 동기화를 쓸 수 없어요');
else if (FIREBASE_CONFIG && FIREBASE_CONFIG.apiKey) init().catch(e => { console.error('[cloud]', e); C.status = 'error'; emit(); });
else C.toggle = () => A.toast('클라우드 동기화가 아직 설정되지 않았어요');

async function init() {
  const [{ initializeApp }, AU, FS] = await Promise.all([import(CDN + 'firebase-app.js'), import(CDN + 'firebase-auth.js'), import(CDN + 'firebase-firestore.js')]);
  const app = initializeApp(FIREBASE_CONFIG), auth = AU.getAuth(app), db = FS.getFirestore(app);
  let unsub = null, pushT = 0, applying = false;
  const ref = () => FS.doc(db, 'users', C.user.uid);
  // savings amounts never leave the device: the target (set.saveM) and per-record amounts (f.won)
  const pack = (src = A.S) => { const o = JSON.parse(JSON.stringify(src)); if (o.set) { o.set.saveM = null; delete o.set.lite; } (o.logs || []).forEach(l => { if (l.f && 'won' in l.f) delete l.f.won; }); return o; };
  const canon = v => Array.isArray(v) ? '[' + v.map(canon).join(',') + ']' : v && typeof v === 'object' ? '{' + Object.keys(v).sort().filter(k => k !== 'upd').map(k => JSON.stringify(k) + ':' + canon(v[k])).join(',') + '}' : JSON.stringify(v ?? null);
  // combine both copies: every record from either device (minus deleted ones), per-day notes / milestones / reviews unioned;
  // on a clash the newer copy wins. Local savings amounts are kept.
  function merge(L, R) {
    const lu = L.upd || 0, ru = R.upd || 0, newer = ru > lu ? R : L, older = newer === R ? L : R;
    const del = [...new Set([...(L.del || []), ...(R.del || [])])], gone = new Set(del), by = new Map();
    for (const l of older.logs || []) by.set(l.id, l);
    for (const l of newer.logs || []) by.set(l.id, l);
    const won = new Map((L.logs || []).filter(l => l.f && l.f.won != null).map(l => [l.id, l.f.won]));
    const logs = [...by.values()].filter(l => !gone.has(l.id)).map(l => { l = JSON.parse(JSON.stringify(l)); if (won.has(l.id)) { l.f = l.f || {}; l.f.won = won.get(l.id); } else if (l.f) delete l.f.won; return l; })
      .sort((a, b) => (a.t || 0) - (b.t || 0) || String(a.id).localeCompare(String(b.id)));
    const o = { ...older, ...newer, logs, del };
    const tb = new Map(); for (const x of older.todo || []) tb.set(x.id, x); for (const x of newer.todo || []) tb.set(x.id, x);
    o.todo = [...tb.values()].filter(x => !gone.has(x.id)).sort((a, b) => (a.t || 0) - (b.t || 0) || String(a.id).localeCompare(String(b.id)));
    for (const k of ['days', 'ms', 'rv']) o[k] = { ...(older[k] || {}), ...(newer[k] || {}) };
    { const pm = { ...(older.pomo || {}) }; for (const [d, n] of Object.entries(newer.pomo || {})) pm[d] = Math.max(+pm[d] || 0, +n || 0); o.pomo = pm; }
    o.set = { ...(newer.set || {}), saveM: L.set ? L.set.saveM ?? null : null, lite: L.set ? L.set.lite || 0 : 0 };
    if (L.one && R.one && L.one.d === R.one.d && L.one.g === R.one.g && (L.one.done || R.one.done)) o.one = { ...o.one, done: true };
    o.upd = Math.max(lu, ru);
    return o;
  }
  async function pushObj(S) {
    C.status = 'saving'; emit(); S.upd = S.upd || Date.now();
    try { await FS.setDoc(ref(), { data: JSON.stringify(pack(S)), upd: S.upd, dev: DEV, n: (S.logs || []).length }); C.last = Date.now(); try { localStorage.setItem('onepct.cloudLast', String(C.last)); } catch (e) { } C.status = 'ok'; }
    catch (e) { console.error('[cloud] push', e); C.status = 'error'; }
    emit();
  }
  // a normal save: merge with the cloud first, so a record made on another device is never overwritten
  async function push() {
    if (!C.user || applying) return;
    try { const snap = await FS.getDoc(ref()); if (snap.exists()) return sync(snap.data()); } catch (e) { console.error('[cloud] read', e); }
    await pushObj(A.S);
  }
  const schedule = () => { clearTimeout(pushT); pushT = setTimeout(push, 1500); };
  // merge the cloud copy into this device; reload if anything here changed, upload if the cloud is missing something
  async function sync(remote) {
    let R; try { R = JSON.parse(remote.data); } catch (e) { console.error('[cloud] bad data', e); C.status = 'error'; emit(); return; } if (!R || typeof R !== 'object') return; R.upd = remote.upd || 0;
    const L = A.S, M = merge(L, R), changedHere = canon(pack(M)) !== canon(pack(L)), cloudBehind = canon(pack(M)) !== canon(pack(R));
    if (cloudBehind) { M.upd = Math.max(M.upd, Date.now()); await pushObj(M); }
    if (changedHere) {
      applying = true; localStorage.setItem(KEY, JSON.stringify(M));
      const n = (M.logs || []).length - (L.logs || []).length;
      A.toast(n > 0 ? `☁️ 다른 기기의 기록 ${n}개를 합쳤어요` : '☁️ 다른 기기의 변경을 불러왔어요');
      const typing = () => { const a = document.activeElement; return (a && /INPUT|TEXTAREA|SELECT/.test(a.tagName)) || document.querySelector('.sheet.on,.tdo,.a4wrap,#scroll:not([hidden]),.pomov,.onev,#intro,#wallp:not([hidden])'); };
      const go = () => typing() ? setTimeout(go, 1000) : location.reload(); setTimeout(go, 900);
    } else if (!cloudBehind) { C.last = remote.upd; emit(); }
  }
  addEventListener('onepct:saved', () => { if (C.user && !applying) schedule(); });
  AU.onAuthStateChanged(auth, async u => {
    if (unsub) { unsub(); unsub = null; }
    C.user = u ? { uid: u.uid, name: u.displayName || '' } : null; C.status = u ? 'ok' : 'off'; emit();
    if (!u) return;
    try {
      const snap = await FS.getDoc(ref());
      if (snap.exists()) await sync(snap.data()); else await pushObj(A.S);
      if (applying) return;
      unsub = FS.onSnapshot(ref(), s => { const d = s.data(); if (d && d.dev !== DEV && !applying && !s.metadata.hasPendingWrites) sync(d); });
    } catch (e) { console.error('[cloud] sync', e); C.status = 'error'; emit(); }
  });
  AU.getRedirectResult(auth).catch(e => console.warn('[cloud] redirect', e));
  C.toggle = async () => {
    if (C.user && C.status === 'error') { C.status = 'ok'; emit(); A.toast('☁️ 다시 동기화하는 중…'); return push(); }
    if (C.user) { if (Date.now() - (C.offArm || 0) < 4000) { C.offArm = 0; await AU.signOut(auth); A.toast('☁️ 동기화를 껐어요 (이 기기의 기록은 그대로)'); } else { C.offArm = Date.now(); A.toast('한 번 더 누르면 클라우드 동기화를 꺼요 (기록은 이 기기에 남아요)'); } return; }
    const pv = new AU.GoogleAuthProvider();
    try { await AU.signInWithPopup(auth, pv); A.toast('☁️ 동기화 시작! 이제 다른 기기에서도 같은 기록을 볼 수 있어요'); }
    catch (e) { const c = e.code || ''; if (/popup-closed-by-user|cancelled-popup-request|user-cancelled/.test(c)) return; if (/popup-blocked|operation-not-supported/.test(c)) return AU.signInWithRedirect(auth, pv); console.error(e); A.toast('로그인하지 못했어요: ' + (e.code || e.message)); }
  };
  addEventListener('online', () => { if (C.user && C.status === 'error') { C.status = 'ok'; emit(); push(); } });
  C.push = push; C.ready = true; emit();
}
