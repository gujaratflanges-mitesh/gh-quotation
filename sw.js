// Bump VERSION when sw.js itself changes. Pages and rates.json update by themselves when online.
const VERSION='gh-quote-v140';
const SHELL=['./','index.html','manifest.webmanifest','icon-192.png','icon-512.png','lib/pdf-lib.min.js','flcalc.js','hyd.js','uhdraw.js','camimg.js','cmd.js','mail.js','sync.js','erp.js','flow.js','orders.js','files.js','bspcad.js'];
const LIBHOSTS=['cdnjs.cloudflare.com','cdn.jsdelivr.net','unpkg.com'];
const CDN=['https://cdnjs.cloudflare.com/ajax/libs/jspdf/2.5.1/jspdf.umd.min.js','https://cdnjs.cloudflare.com/ajax/libs/jspdf-autotable/3.8.2/jspdf.plugin.autotable.min.js','https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.min.js','https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js'];
self.addEventListener('install',e=>{
  e.waitUntil(caches.open(VERSION).then(async c=>{await c.addAll(SHELL);await Promise.all(CDN.map(u=>c.add(u).catch(()=>{})));try{await c.add('tessdata/eng.traineddata')}catch(_){}try{await c.add('rates.json')}catch(_){} }).then(()=>self.skipWaiting()));
});
self.addEventListener('activate',e=>{
  e.waitUntil(caches.keys().then(ks=>Promise.all(ks.filter(k=>k.startsWith('gh-quote')&&k!==VERSION).map(k=>caches.delete(k)))).then(()=>self.clients.claim()));
});
async function networkFirst(req,ms){
  /* try the newest file; if the net is slow use the saved copy, but never give up when there is no saved copy (slow mobile net) */
  const c=await caches.open(VERSION);
  const net=fetch(req,{cache:'no-store'}).then(r=>{if(r&&r.ok)c.put(req,r.clone()).catch(()=>{});return r});
  const hit=await c.match(req,{ignoreSearch:true});
  if(!hit)return net;
  return Promise.race([net.catch(()=>hit),new Promise(res=>setTimeout(()=>res(hit),ms))]);
}
self.addEventListener('fetch',e=>{
  const req=e.request;if(req.method!=='GET')return;
  const url=new URL(req.url);
  if(CDN.includes(req.url)){
    e.respondWith(caches.match(req.url).then(h=>h||fetch(req).then(r=>{const cp=r.clone();caches.open(VERSION).then(c=>c.put(req.url,cp));return r})));return;
  }
  if(LIBHOSTS.includes(url.hostname)){ /* pinned library files: cache after first use, then work offline */
    e.respondWith(caches.match(req.url).then(h=>h||fetch(req).then(r=>{if(r&&r.ok){const cp=r.clone();caches.open(VERSION).then(c=>c.put(req.url,cp))}return r})));return;
  }
  if(url.origin!==location.origin)return;
  if(url.pathname.indexOf('/gh-quotation/')!==0||url.pathname.indexOf('/gh-quotation/flange/')===0)return; /* only the quotation app's own files */
  if(url.pathname.endsWith('rates.json')){
    e.respondWith(networkFirst(new Request('rates.json'),6000));return;
  }
  e.respondWith(networkFirst(req,4000).catch(async()=>(await caches.match('index.html'))||Response.error()));
});
