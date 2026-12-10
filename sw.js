'use strict';
const CACHE='tram-on-tap-v1';
const ASSETS=['./','./index.html','./styles.css','./bank.js','./core.js','./app.js','./icon.svg','./sources/FULL.pdf','./sources/MIL1210-original.html','./sources/quiz-original.html'];
self.addEventListener('install',event=>{event.waitUntil(caches.open(CACHE).then(cache=>cache.addAll(ASSETS)).then(()=>self.skipWaiting()));});
self.addEventListener('activate',event=>{event.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(key=>key.startsWith('tram-on-tap-')&&key!==CACHE).map(key=>caches.delete(key)))).then(()=>self.clients.claim()));});
self.addEventListener('fetch',event=>{
  if(event.request.method!=='GET'||new URL(event.request.url).origin!==self.location.origin)return;
  // Range requests for PDF are left to the browser when online. The complete PDF is cached for offline reading.
  event.respondWith(fetch(event.request).then(response=>{if(response.ok&&response.status!==206){const copy=response.clone();caches.open(CACHE).then(cache=>cache.put(event.request,copy));}return response;}).catch(()=>caches.match(event.request).then(cached=>cached||(event.request.mode==='navigate'?caches.match('./index.html'):Response.error()))));
});
