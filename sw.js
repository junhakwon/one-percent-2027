// network-first: fresh files online, cache offline. Bump VERSION on every change.
const VERSION='onepct-26';
const FILES=['./','index.html','manifest.json','icon-180.png','icon-512.png','orbit.js','room.js','sync.js','firebase-config.js','frame.jpg','book.jpg','book2.jpg','book3.jpg'];
self.addEventListener('install',e=>{e.waitUntil(caches.open(VERSION).then(c=>Promise.all(FILES.map(f=>fetch(f,{cache:'reload'}).then(r=>r.ok&&c.put(f,r)).catch(()=>{})))));self.skipWaiting()});
self.addEventListener('activate',e=>{e.waitUntil(caches.keys().then(ks=>Promise.all(ks.filter(k=>k!==VERSION).map(k=>caches.delete(k)))).then(()=>self.clients.claim()))});
self.addEventListener('fetch',e=>{if(e.request.method!=='GET')return;
 // only app files and CDN libraries: account and database traffic must never be cached
 const u=new URL(e.request.url);if(u.origin!==location.origin&&u.hostname!=='cdn.jsdelivr.net'&&!(u.hostname==='www.gstatic.com'&&u.pathname.startsWith('/firebasejs/')))return;
 e.respondWith(fetch(e.request,{cache:'no-cache'}).then(r=>{if(r.ok||r.type==='opaque'){const c=r.clone();caches.open(VERSION).then(k=>k.put(e.request,c))}return r}).catch(()=>caches.match(e.request,{ignoreSearch:true})))});
