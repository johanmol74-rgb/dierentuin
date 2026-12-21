const CACHE='dierentuin-v18';
const FILES=['./','./index.html','./style.css','./three.min.js','./data.js','./audio.js','./assets/apple_cider.ogg','./game.js','./turntable3d.js','./plush3d.js','./models3d.js','./decor3d.js','./env3d.js','./walk3d.js','./dierenshow.html','./manifest.json','./icon.svg','./icon-192.png','./icon-512.png'];
self.addEventListener('install',e=>{e.waitUntil(caches.open(CACHE).then(c=>c.addAll(FILES)).then(()=>self.skipWaiting()));});
self.addEventListener('activate',e=>{e.waitUntil(caches.keys().then(k=>Promise.all(k.filter(x=>x!==CACHE).map(x=>caches.delete(x)))).then(()=>self.clients.claim()));});
// netwerk eerst (altijd de nieuwste versie), de cache alleen als je offline bent
self.addEventListener('fetch',e=>{
  if(e.request.method!=='GET')return;
  e.respondWith(fetch(e.request,{cache:'no-cache'}).then(res=>{if(res.ok){const cp=res.clone();caches.open(CACHE).then(c=>c.put(e.request,cp));}return res;}).catch(()=>caches.match(e.request)));
});
