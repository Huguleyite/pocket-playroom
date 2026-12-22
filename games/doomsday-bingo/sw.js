const CACHE='doomsday-offline-pocket-v4';
const FILES=['./','index.html','app.js','game.js','print.html','print.js','export.js','atmosphere.css','reference.css','usability.css','nebula.webp','title.webp','emblems.webp'];
self.addEventListener('install',event=>event.waitUntil(caches.open(CACHE).then(cache=>cache.addAll(FILES)).then(()=>self.skipWaiting())));
self.addEventListener('activate',event=>event.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(k=>k.startsWith('doomsday-offline-')&&k!==CACHE).map(k=>caches.delete(k)))).then(()=>self.clients.claim())));
self.addEventListener('fetch',event=>{const url=new URL(event.request.url);if(event.request.method!=='GET'||url.origin!==self.location.origin)return;const asset=FILES.some(f=>new URL(f,self.registration.scope).href===url.href);if(event.request.mode==='navigate'){event.respondWith(fetch(event.request).catch(async()=>await caches.match(event.request)||await caches.match(new URL('index.html',self.registration.scope))));return}if(asset)event.respondWith(caches.open(CACHE).then(async cache=>{const cached=await cache.match(event.request);return cached||fetch(event.request)}))});









