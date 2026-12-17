// Old flange app location (moved to /gh-flange/). This worker removes itself so it can never take over the quotation app.
self.addEventListener('install',()=>self.skipWaiting());
self.addEventListener('activate',e=>{e.waitUntil((async()=>{try{await caches.delete('gh-flange-v1')}catch(_){}
  try{await self.registration.unregister()}catch(_){}
  try{const cs=await self.clients.matchAll({type:'window'});cs.forEach(c=>c.navigate('https://gujaratflanges-mitesh.github.io/gh-flange/').catch(()=>{}))}catch(_){} })())});
