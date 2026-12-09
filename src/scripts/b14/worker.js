// The build prepends BUILD and FILES, generated from the exact compiled assets.
const PREFIX = 'tripmate-b14-shell-';
const CACHE = PREFIX + BUILD;
const shell = new Set(FILES);

async function download(path) {
  const response = await fetch(path, {cache: 'reload'});
  if (!response.ok || response.headers.get('x-tripmate-build') !== BUILD) {
    throw new Error('Offline download changed while fetching');
  }
  return response;
}

async function fill(cache, files) {
  const responses = await Promise.all(files.map(download));
  await Promise.all(files.map((path,index) => cache.put(path,responses[index])));
}

self.addEventListener('install', event => {
  event.waitUntil((async () => {
    const cache = await caches.open(CACHE);
    try {
      await fill(cache,FILES);
    } catch (error) {
      await caches.delete(CACHE);
      throw error;
    }
  })());
});

self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    for (const key of await caches.keys()) {
      if (key.startsWith(PREFIX) && key !== CACHE) await caches.delete(key);
    }
    await self.clients.claim();
  })());
});

self.addEventListener('fetch', event => {
  const request = event.request;
  const url = new URL(request.url);
  if (request.method !== 'GET' || url.origin !== self.location.origin || !shell.has(url.pathname)) return;
  event.respondWith((async () => {
    const cache = await caches.open(CACHE);
    const cached = await cache.match(url.pathname);
    if (cached) return cached;
    try { return await download(url.pathname); }
    catch { return new Response(null,{status:503}); }
  })());
});

self.addEventListener('message', event => {
  if (event.data !== 'b14-offline-ready' || !event.ports[0]) return;
  event.waitUntil((async () => {
    try {
      const cache = await caches.open(CACHE);
      const entries = new Set((await cache.keys()).map(request => new URL(request.url).pathname));
      const missing = FILES.filter(path => !entries.has(path));
      if (missing.length) await fill(cache,missing);
      event.ports[0].postMessage(true);
    } catch {
      event.ports[0].postMessage(false);
    }
  })());
});
