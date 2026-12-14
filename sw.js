const V='aaryavart-v5',FILES=['./','index.html','style.css','app.js','modelcache.js','level1.js','level2.js','level3.js','manifest.json','icon-192.png','icon-512.png','model (2).glb','apartment-room-v2-lod0.glb'];
self.addEventListener('install',e=>{e.waitUntil(caches.open(V).then(c=>Promise.allSettled(FILES.map(f=>c.add(f)))));self.skipWaiting()});
self.addEventListener('activate',e=>{e.waitUntil(caches.keys().then(k=>Promise.all(k.filter(x=>x!=V).map(x=>caches.delete(x)))));self.clients.claim()});
const put=(r,n)=>{if(n.ok){const c=n.clone();caches.open(V).then(x=>x.put(r,c))}return n};
self.addEventListener('fetch',e=>{
  const r=e.request,u=new URL(r.url);if(r.method!='GET')return;
  const cdn=u.hostname=='cdn.jsdelivr.net';if(!cdn&&u.origin!=self.location.origin)return;
  const big=cdn||/\.glb$/.test(u.pathname);                      // model aur three.js: cache pehle
  e.respondWith(big?caches.match(r).then(h=>h||fetch(r).then(n=>put(r,n))):fetch(r).then(n=>put(r,n)).catch(()=>caches.match(r)));  // baaki files: pehle net (naya code), net na ho to cache
});


