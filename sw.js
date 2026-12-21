const CACHE='japan-winter-2027-v5';
const core=['./','index.html','manifest.webmanifest',...['flights','style','scene','magazine','winter','itinerary','restaurants','costs'].map(x=>'css/'+x+'.css'),...['flight-centre','flight-vault','app','booking','budget','costs','driving','helpers','itinerary','magazine','photos','restaurants','route-map','split','stay-gallery','stay-plan','storage','tools','ui'].map(x=>'js/'+x+'.js'),...['trip-2027','restaurants','stays-2027','cars','expenses','stays'].map(x=>'data/'+x+'.json?rev=2027-04'),'js/app.js?rev=2027-04','data/flight-gate.json','images/sources.json','images/alphard-768.webp','images/icon-192.png','images/icon-512.png'];
self.addEventListener('install',event=>event.waitUntil(caches.open(CACHE).then(cache=>cache.addAll(core.map(url=>new Request(url,{cache:"reload"}))))));
self.addEventListener('activate',event=>event.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(k=>k.startsWith('japan-winter-')&&k!==CACHE).map(k=>caches.delete(k)))).then(()=>self.clients.claim())));
self.addEventListener('message',event=>{if(event.data==='activate')self.skipWaiting()});
self.addEventListener('fetch',event=>{
 const req=event.request,url=new URL(req.url);
 if(url.pathname.includes('/private/')||url.pathname.endsWith('.encrypted.json'))return;
 if(req.method!=='GET'||url.origin!==location.origin||!url.href.startsWith(self.registration.scope))return;
 const image=req.destination==='image';
 event.respondWith((async()=>{
  const cache=await caches.open(CACHE);
  if(image){const old=await cache.match(req);if(old)return old}
  try{const res=await fetch(req);if(res.ok)await cache.put(req,res.clone());return res}
  catch{const old=await cache.match(req);if(old)return old;if(req.mode==='navigate')return (await cache.match('index.html'))||Response.error();return Response.error()}
 })());
});
