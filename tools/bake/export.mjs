// Exports the room's static furniture (ROOM.bakeSrc) from the running page to a GLB for the Blender floor bake.
// usage: node tools/bake/export.mjs <out.glb>      (run from the app folder; needs Chrome)
// Plain grey materials, no textures, transparent parts (glass, bottle) left out: the bake only needs shapes.
import { spawn } from 'child_process';
import fs from 'fs';
import http from 'http';
import path from 'path';
import os from 'os';
const OUT = path.resolve(process.argv[2] || 'room_static.glb'), APP = process.cwd();
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.json': 'application/json', '.png': 'image/png', '.jpg': 'image/jpeg' };
const srv = http.createServer((q, r) => { let p = decodeURIComponent(q.url.split('?')[0]); if (p === '/') p = '/index.html'; const f = path.join(APP, p);
  if (!f.startsWith(APP) || !fs.existsSync(f)) { r.writeHead(404); return r.end(); } r.writeHead(200, { 'content-type': TYPES[path.extname(f)] || 'application/octet-stream' }); r.end(fs.readFileSync(f)); }).listen(8792);
const prof = fs.mkdtempSync(path.join(os.tmpdir(), 'bake-'));
const proc = spawn('C:/Program Files/Google/Chrome/Application/chrome.exe', ['--headless=new', '--remote-debugging-port=9472', '--user-data-dir=' + prof, '--use-angle=swiftshader', '--enable-unsafe-swiftshader', 'about:blank'], { stdio: 'ignore' });
const sleep = ms => new Promise(r => setTimeout(r, ms));
let ws, id = 0; const pend = {};
for (let i = 0; i < 160 && !ws; i++) { try { const pg = (await (await fetch('http://127.0.0.1:9472/json')).json()).find(x => x.type === 'page'); if (pg) ws = new WebSocket(pg.webSocketDebuggerUrl); } catch (e) { } await sleep(250); }
if (ws.readyState !== 1) await new Promise(r => ws.onopen = r);
ws.onmessage = m => { const d = JSON.parse(m.data); if (d.id && pend[d.id]) { pend[d.id](d); delete pend[d.id]; } };
const send = (method, params = {}) => new Promise(r => { const i = ++id; pend[i] = r; ws.send(JSON.stringify({ id: i, method, params })); });
await send('Runtime.enable');
await send('Emulation.setDeviceMetricsOverride', { width: 800, height: 600, deviceScaleFactor: 1, mobile: false });
await send('Page.navigate', { url: 'http://127.0.0.1:8792/' }); await sleep(12000); console.log('loaded', JSON.stringify((await send('Runtime.evaluate', { expression: 'typeof ROOM + "/" + typeof ROOM?.bakeSrc', returnByValue: true })).result?.result?.value)); // models load
const r = await send('Runtime.evaluate', { awaitPromise: true, returnByValue: true, expression: `(async () => {
  const THREE = await import('three'), { GLTFExporter } = await import('three/addons/exporters/GLTFExporter.js');
  const { objs, R } = ROOM.bakeSrc(), grey = new THREE.MeshStandardMaterial({ color: 0xbbbbbb }), undo = [];
  for (const o of objs) o.traverse(m => { if (!m.isMesh && !m.isSprite && !m.isPoints && !m.isLine) return; const mt = Array.isArray(m.material) ? m.material[0] : m.material;
    if (!m.isMesh || m.isSkinnedMesh || (mt && (mt.transparent && mt.opacity < .95 || mt.visible === false))) { undo.push([m, 'visible', m.visible]); m.visible = false; return; }
    undo.push([m, 'material', m.material]); m.material = grey; });
  try { const b = await new GLTFExporter().parseAsync(objs, { binary: true, onlyVisible: true }); let s = ''; const u = new Uint8Array(b); for (let i = 0; i < u.length; i += 32768) s += String.fromCharCode(...u.subarray(i, i + 32768)); return JSON.stringify({ R, glb: btoa(s) }); }
  finally { for (const [m, k, v] of undo.reverse()) m[k] = v; } })()` });
const v = r.result?.result?.value; if (!v) { console.error('export failed', JSON.stringify(r.result?.exceptionDetails || r).slice(0, 600)); process.exit(1); }
const { R, glb } = JSON.parse(v); fs.writeFileSync(OUT, Buffer.from(glb, 'base64'));
console.log(JSON.stringify({ out: OUT, bytes: fs.statSync(OUT).size, R }));
ws.close(); proc.kill(); srv.close(); process.exit(0);
