const prefix = 'robot-academy:' + self.registration.scope + ':';
const cacheName = prefix + '__BUILD_ID__';
const assets = new Map(__PRECACHE_FILES__.map(([file, integrity]) => [new URL(file, self.registration.scope).href, integrity]));
const root = new URL(self.registration.scope);
const index = new URL('index.html', self.registration.scope).href;
let preparing;

function prepare() {
  preparing ??= (async () => {
    const cache = await caches.open(cacheName);
    const present = new Set((await cache.keys()).map(request => request.url));
    const missing = [...assets].filter(([url]) => !present.has(url));
    if (missing.length) await cache.addAll(missing.map(([url, integrity]) => new Request(url, { cache: 'reload', integrity })));
  })().finally(() => { preparing = undefined; });
  return preparing;
}

self.addEventListener('install', event => event.waitUntil(prepare()));
self.addEventListener('activate', event => event.waitUntil((async () => {
  const names = await caches.keys();
  await Promise.all(names.filter(name => name.startsWith(prefix) && name !== cacheName)
    .map(name => caches.delete(name)));
  await self.clients.claim();
})()));
self.addEventListener('message', event => {
  if (event.data === 'offline-status' && event.ports[0]) {
    event.waitUntil(prepare().then(() => event.ports[0].postMessage(true), () => event.ports[0].postMessage(false)));
  }
});
self.addEventListener('fetch', event => {
  if (event.request.method !== 'GET') return;
  const url = new URL(event.request.url);
  const entry = event.request.mode === 'navigate' && url.origin === root.origin &&
    (url.pathname === root.pathname || url.pathname === new URL(index).pathname);
  const key = entry ? index : event.request.url;
  if (!assets.has(key)) return;
  event.respondWith((async () => {
    const cache = await caches.open(cacheName);
    return await cache.match(key) ?? fetch(event.request);
  })());
});
