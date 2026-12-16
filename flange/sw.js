// Flange rate app: works offline; new version loads by itself when online.
const VERSION='gh-flange-v1';
const SHELL=['./','index.html','manifest.webmanifest','icon-192.png','icon-512.png'];
self.addEventListener('install',e=>{e.waitUntil(caches.open(VERSION).then(c=>c.addAll(SHELL)).then(()=>self.skipWaiting()))});
self.addEventListener('activate',e=>{e.waitUntil(caches.keys().then(ks=>Promise.all(ks.filter(k=>k.startsWith('gh-flange')&&k!==VERSION).map(k=>caches.delete(k)))).then(()=>self.clients.claim()))});
self.addEventListener('fetch',e=>{
  const req=e.request;if(req.method!=='GET')return;
  const url=new URL(req.url);
  if(url.hostname.includes('fonts.g')){e.respondWith(caches.match(req).then(h=>h||fetch(req).then(r=>{const cp=r.clone();caches.open(VERSION).then(c=>c.put(req,cp));return r})));return}
  if(url.origin!==location.origin)return;
  e.respondWith((async()=>{const c=await caches.open(VERSION);
    try{const ctl=new AbortController();const t=setTimeout(()=>ctl.abort(),4000);
      const r=await fetch(req,{signal:ctl.signal,cache:'no-store'});clearTimeout(t);if(r&&r.ok)c.put(req,r.clone());return r}
    catch(err){return (await c.match(req,{ignoreSearch:true}))||(await c.match('index.html'))}})());
});
