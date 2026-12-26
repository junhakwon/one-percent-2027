// network-first: fresh files online, cache offline. Bump VERSION on every change.
const VERSION='onepct-53';
const FILES=['./','index.html','manifest.json','icon-180.png','icon-512.png','room.js','sync.js','ideas.js','holo.js','frame.jpg','book.jpg','book2.jpg','book3.jpg'];
self.addEventListener('install',e=>{e.waitUntil(caches.open(VERSION).then(c=>Promise.all(FILES.map(f=>fetch(f,{cache:'reload'}).then(r=>r.ok&&c.put(f,r)).catch(()=>{})))));self.skipWaiting()});
self.addEventListener('activate',e=>{e.waitUntil(caches.keys().then(ks=>Promise.all(ks.filter(k=>k!==VERSION).map(k=>caches.delete(k)))).then(()=>self.clients.claim()))});
const CACHE_OK=u=>u.origin===location.origin||/^(cdn\.jsdelivr\.net)$/.test(u.hostname);
self.addEventListener('fetch',e=>{if(e.request.method!=='GET'||!CACHE_OK(new URL(e.request.url)))return;
 e.respondWith(fetch(e.request,{cache:'no-cache'}).then(r=>{if(r.ok){const c=r.clone();caches.open(VERSION).then(k=>k.put(e.request,c))}return r}).catch(()=>caches.match(e.request,{ignoreSearch:true})))});
