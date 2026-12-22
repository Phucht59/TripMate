// Installed only for /road.html in the isolated review build. No runtime
// caching: neither network requests nor application data populate this list.
const shell = __ROAD_SHELL__;
const name = 'tripmate-road-' + __ROAD_VERSION__;
const paths = new Set(shell.map(path => new URL(path,self.location.origin).href));
self.addEventListener('install',event=>event.waitUntil((async()=>{
  const cache = await caches.open(name);
  await cache.addAll(shell.map(path=>new Request(path,{cache:'reload',credentials:'omit'})));
  await self.skipWaiting();
})()));
self.addEventListener('activate',event=>event.waitUntil((async()=>{
  for(const key of await caches.keys()){
    if(key.startsWith('tripmate-road-') && key!==name) await caches.delete(key);
  }
  await self.clients.claim();
})()));
self.addEventListener('fetch',event=>{
  if(event.request.method!=='GET' || !paths.has(event.request.url)) return;
  event.respondWith((async()=>{
    const hit = await (await caches.open(name)).match(event.request.url);
    return hit ?? fetch(event.request);
  })());
});
