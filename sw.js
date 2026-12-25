// network-first: fresh files online, cache offline. Bump VERSION on every change.
const VERSION='onepct-36';
const FILES=['./','index.html','manifest.json','icon-180.png','icon-512.png','orbit.js','room.js','sync.js','ideas.js','frame.jpg','book.jpg','book2.jpg','book3.jpg'];
self.addEventListener('install',e=>{e.waitUntil(caches.open(VERSION).then(c=>Promise.all(FILES.map(f=>fetch(f,{cache:'reload'}).then(r=>r.ok&&c.put(f,r)).catch(()=>{})))));self.skipWaiting()});
self.addEventListener('activate',e=>{e.waitUntil(caches.keys().then(ks=>Promise.all(ks.filter(k=>k!==VERSION).map(k=>caches.delete(k)))).then(()=>self.clients.claim()))});
self.addEventListener('fetch',e=>{if(e.request.method!=='GET')return;
 e.respondWith(fetch(e.request,{cache:'no-cache'}).then(r=>{if(r.ok||r.type==='opaque'){const c=r.clone();caches.open(VERSION).then(k=>k.put(e.request,c))}return r}).catch(()=>caches.match(e.request,{ignoreSearch:true})))});
