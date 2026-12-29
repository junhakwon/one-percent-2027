// network-first: fresh files online, cache offline. Bump VERSION on every change.
const VERSION='onepct-102';
const CDN=['https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.js','https://cdn.jsdelivr.net/npm/three@0.160.0/examples/jsm/loaders/GLTFLoader.js','https://cdn.jsdelivr.net/npm/three@0.160.0/examples/jsm/utils/BufferGeometryUtils.js','https://cdn.jsdelivr.net/npm/three@0.160.0/examples/jsm/loaders/DRACOLoader.js','https://cdn.jsdelivr.net/npm/three@0.160.0/examples/jsm/libs/draco/gltf/draco_wasm_wrapper.js','https://cdn.jsdelivr.net/npm/three@0.160.0/examples/jsm/libs/draco/gltf/draco_decoder.wasm','https://cdn.jsdelivr.net/npm/@fontsource/anton@5.3.1/latin-400.css','https://cdn.jsdelivr.net/npm/@fontsource/anton@5.3.1/files/anton-latin-400-normal.woff2'];
const FILES=['./','index.html','manifest.json','icon-180.png','icon-512.png','room.js','sync.js','ideas.js','holo.js','frame.jpg','book.jpg','book2.jpg','book3.jpg','models/dogbed.glb','models/plant.glb','models/table.glb','models/chair.glb','models/bin.glb','models/bowl.glb','models/bone.glb','models/cooler.glb','models/coffee.glb','models/wchair_top.glb','models/wchair_base.glb','models/ichair_top.glb','models/desk_worker.glb','models/desk_intern.glb', 'models/dog.glb', 'models/worker.glb', 'models/intern.glb'];
self.addEventListener('install',e=>{e.waitUntil(caches.open(VERSION).then(c=>Promise.all(FILES.map(f=>fetch(f,{cache:'reload'}).then(r=>r.ok&&c.put(f,r)).catch(()=>{})).concat(CDN.map(u=>caches.match(u).then(h=>h?c.put(u,h):fetch(u,{mode:'cors'}).then(r=>r.ok&&c.put(u,r))).catch(()=>{}))))));self.skipWaiting()});
self.addEventListener('activate',e=>{e.waitUntil(caches.keys().then(ks=>Promise.all(ks.filter(k=>k!==VERSION).map(k=>caches.delete(k)))).then(()=>self.clients.claim()))});
const CACHE_OK=u=>u.origin===location.origin||/^(cdn\.jsdelivr\.net)$/.test(u.hostname);
self.addEventListener('fetch',e=>{if(e.request.method!=='GET'||!CACHE_OK(new URL(e.request.url)))return;
 const req=e.request,cached=()=>caches.open(VERSION).then(c=>c.match(req,{ignoreSearch:true})).then(r=>r||caches.match(req,{ignoreSearch:true}));
 const net=fetch(req,{cache:'no-cache'}).then(r=>{if(r.ok){const c=r.clone();caches.open(VERSION).then(k=>k.put(req,c))}return r});
 e.respondWith(new Promise(res=>{let done=false;const fin=r=>{if(!done&&r){done=true;res(r)}};
  const t=setTimeout(()=>cached().then(fin),3500);
  net.then(r=>{clearTimeout(t);fin(r)}).catch(()=>{clearTimeout(t);cached().then(c=>{if(!done){done=true;res(c||Response.error())}})})}))});
