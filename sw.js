/* speeds up repeat visits: pictures and fonts come from the device; pages and code are fetched fresh, with the copy as fallback */
const V='amircore-v4';
self.addEventListener('install',()=>self.skipWaiting());
self.addEventListener('activate',e=>e.waitUntil(caches.keys().then(k=>Promise.all(k.filter(x=>x!==V).map(x=>caches.delete(x)))).then(()=>self.clients.claim())));
self.addEventListener('fetch',e=>{
  const r=e.request,u=new URL(r.url);
  if(r.method!=='GET'||u.origin!==location.origin||u.pathname.includes('/assets/audio/'))return;
  const still=/\/assets\//.test(u.pathname)||u.searchParams.has('v');
  e.respondWith(caches.open(V).then(async c=>{
    const hit=await c.match(r);
    if(still&&hit)return hit;
    try{const res=await fetch(r);if(res.ok)c.put(r,res.clone());return res}catch(err){if(hit)return hit;throw err}
  }));
});
