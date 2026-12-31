/* opens from the copy on the device at once and refreshes that copy in the background */
const V='amircore-v10',REMOTE=['d2ol7oe51mr4n9.cloudfront.net','uisvouqwciybmbtpfbac.supabase.co'];
self.addEventListener('install',()=>self.skipWaiting());
self.addEventListener('activate',e=>e.waitUntil(caches.keys().then(k=>Promise.all(k.filter(x=>x!==V).map(x=>caches.delete(x)))).then(()=>self.clients.claim())));
self.addEventListener('fetch',e=>{
  const r=e.request,u=new URL(r.url);
  if(r.method!=='GET')return;
  const own=u.origin===location.origin;
  // public pictures from the two picture hosts never change under the same address
  const picture=!own&&r.destination==='image'&&REMOTE.includes(u.hostname)&&(u.hostname.endsWith('.net')||u.pathname.startsWith('/storage/v1/object/public/'));
  if(!picture&&(!own||u.pathname.includes('/assets/audio/')||u.pathname.endsWith('.apk')||u.pathname.endsWith('version.json')))return;
  e.respondWith(caches.open(V).then(async c=>{
    const page=r.mode==='navigate',key=page?u.origin+u.pathname:r,hit=await c.match(key);
    if(hit&&(picture||!page&&(/\/assets\//.test(u.pathname)||u.searchParams.has('v'))))return hit;
    const net=fetch(r).then(res=>{if(res.ok||picture&&res.type==='opaque')c.put(key,res.clone());return res});
    if(page&&hit){e.waitUntil(net.catch(()=>{}));return hit}
    try{return await net}catch(err){if(hit)return hit;throw err}
  }));
});
