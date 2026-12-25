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
const C = { ready: false, user: null, status: 'off', last: 0 };
window.CLOUD = C;
const label = () => C.user ? `☁️ 동기화 켜짐 · ${C.status === 'saving' ? '저장 중…' : C.last ? new Date(C.last).toLocaleTimeString('ko-KR', { hour: '2-digit', minute: '2-digit' }) + ' 저장됨' : '연결됨'}` : '☁️ 클라우드 동기화 (구글 로그인)';
C.label = label;
const emit = () => dispatchEvent(new Event('onepct:cloud'));

if (FIREBASE_CONFIG && FIREBASE_CONFIG.apiKey) init().catch(e => { console.error('[cloud]', e); C.status = 'error'; emit(); });
else C.toggle = () => A.toast('클라우드 동기화가 아직 설정되지 않았어요');

async function init() {
  const [{ initializeApp }, AU, FS] = await Promise.all([import(CDN + 'firebase-app.js'), import(CDN + 'firebase-auth.js'), import(CDN + 'firebase-firestore.js')]);
  const app = initializeApp(FIREBASE_CONFIG), auth = AU.getAuth(app), db = FS.getFirestore(app);
  let unsub = null, pushT = 0, applying = false;
  const ref = () => FS.doc(db, 'users', C.user.uid);
  const pack = () => { const o = JSON.parse(JSON.stringify(A.S)); if (o.set) o.set.saveM = null; return o; };
  async function push() {
    if (!C.user || applying) return; C.status = 'saving'; emit();
    const S = A.S; S.upd = S.upd || Date.now();
    try { await FS.setDoc(ref(), { data: JSON.stringify(pack()), upd: S.upd, dev: DEV, n: (S.logs || []).length }); C.last = Date.now(); C.status = 'ok'; }
    catch (e) { console.error('[cloud] push', e); C.status = 'error'; }
    emit();
  }
  const schedule = () => { clearTimeout(pushT); pushT = setTimeout(push, 1500); };
  function apply(remote) { // replace local state with the cloud copy, keep the device-only savings target
    const o = JSON.parse(remote.data), mine = A.S.set && A.S.set.saveM;
    o.set = o.set || {}; o.set.saveM = mine ?? null; o.upd = remote.upd;
    applying = true; localStorage.setItem(KEY, JSON.stringify(o));
    A.toast('☁️ 다른 기기의 기록을 불러왔어요'); setTimeout(() => location.reload(), 900);
  }
  addEventListener('onepct:saved', () => { if (C.user && !applying) schedule(); });
  AU.onAuthStateChanged(auth, async u => {
    if (unsub) { unsub(); unsub = null; }
    C.user = u ? { uid: u.uid, name: u.displayName || '' } : null; C.status = u ? 'ok' : 'off'; emit();
    if (!u) return;
    try {
      const snap = await FS.getDoc(ref()), local = A.S, lu = local.upd || 0;
      if (snap.exists() && snap.data().upd > lu && snap.data().dev !== DEV) return apply(snap.data());
      if (!snap.exists() || lu > (snap.data().upd || 0)) await push(); else { C.last = snap.data().upd; emit(); }
      unsub = FS.onSnapshot(ref(), s => { const d = s.data(); if (d && d.dev !== DEV && d.upd > (A.S.upd || 0)) apply(d); });
    } catch (e) { console.error('[cloud] sync', e); C.status = 'error'; emit(); }
  });
  AU.getRedirectResult(auth).catch(e => console.warn('[cloud] redirect', e));
  C.toggle = async () => {
    if (C.user) { if (confirm('클라우드 동기화를 끌까요? (이 기기의 기록은 그대로 남아요)')) await AU.signOut(auth); return; }
    const pv = new AU.GoogleAuthProvider();
    try { await AU.signInWithPopup(auth, pv); A.toast('☁️ 동기화 시작! 이제 다른 기기에서도 같은 기록을 볼 수 있어요'); }
    catch (e) { if (/popup/.test(e.code || '')) return AU.signInWithRedirect(auth, pv); console.error(e); A.toast('로그인하지 못했어요: ' + (e.code || e.message)); }
  };
  C.push = push; C.ready = true; emit();
}
