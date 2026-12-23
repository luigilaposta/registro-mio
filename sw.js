const CACHE='registro-mio-web-1.20-custom-calendar-icons';
const FILES=['./','./index.html','./style.css','./engine.js','./app.js','./manifest.webmanifest','./icon-192.png','./icon-512.png','./help-oggi.svg','./help-registro.svg','./help-dettaglio.svg','./help-riepiloghi.svg','./help-impostazioni.svg'];
self.addEventListener('install',event=>event.waitUntil(caches.open(CACHE).then(cache=>cache.addAll(FILES)).then(()=>self.skipWaiting())));
self.addEventListener('activate',event=>event.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(key=>key.startsWith('registro-mio-web-')&&key!==CACHE).map(key=>caches.delete(key)))).then(()=>self.clients.claim())));
self.addEventListener('fetch',event=>{if(event.request.method!=='GET'||new URL(event.request.url).origin!==self.location.origin)return;event.respondWith(caches.match(event.request).then(response=>response||fetch(event.request).catch(()=>event.request.mode==='navigate'?caches.match('./index.html'):Response.error())))});
