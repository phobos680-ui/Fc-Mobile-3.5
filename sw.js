const CACHE='h2h-v3';
const FILES=['./','index.html','scanner.js','app.js','manifest.webmanifest','logo-192.png','logo-512.png'];
self.addEventListener('install',e=>e.waitUntil(caches.open(CACHE).then(c=>c.addAll(FILES)).then(()=>self.skipWaiting())));
self.addEventListener('activate',e=>e.waitUntil(caches.keys().then(k=>Promise.all(k.filter(n=>n.startsWith('h2h-')&&n!==CACHE&&n!=='h2h-ocr').map(n=>caches.delete(n)))).then(()=>self.clients.claim())));
// Network first, so updates arrive; cache when offline.
self.addEventListener('fetch',e=>{
  const host=new URL(e.request.url).hostname;
  // OCR library and models: keep after the first download.
  if(e.request.method==='GET'&&/(^|\.)(jsdelivr\.net|huggingface\.co)$/.test(host)){
    e.respondWith(caches.open('h2h-ocr').then(async c=>{
      const hit=await c.match(e.request);if(hit)return hit;
      const r=await fetch(e.request);if(r.ok)c.put(e.request,r.clone());return r;
    }));return;
  }
  if(e.request.method!=='GET'||new URL(e.request.url).origin!==location.origin)return;
  e.respondWith(fetch(e.request).then(r=>{
    if(r.ok){const copy=r.clone();caches.open(CACHE).then(c=>c.put(e.request,copy))}
    return r;
  }).catch(()=>caches.match(e.request,{ignoreSearch:true})));
});
