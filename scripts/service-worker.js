const prefix = 'robot-academy:' + self.registration.scope + ':';
const cacheName = prefix + '__BUILD_ID__';
const assets = new Map(__PRECACHE_FILES__.map(([file, integrity]) => [new URL(file, self.registration.scope).href, integrity]));
const root = new URL(self.registration.scope);
const index = new URL('index.html', self.registration.scope).href;
const lessonSeven = new URL('lesson7.html', self.registration.scope);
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

self.addEventListener('install', event => event.waitUntil((async () => {
  await prepare();
  await self.skipWaiting();
})()));
self.addEventListener('activate', event => event.waitUntil((async () => {
  const previous = (await caches.keys()).filter(name => name.startsWith(prefix) && name !== cacheName);
  // A tab may still request a hashed asset from the prior page until it reloads.
  await Promise.all(previous.slice(0, -1)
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
  const lessonEntry = event.request.mode === 'navigate' && url.origin === root.origin && url.pathname === lessonSeven.pathname;
  const key = entry ? index : lessonEntry ? lessonSeven.href : event.request.url;
  const hashedAsset = url.origin === root.origin && url.pathname.startsWith(new URL('assets/', root).pathname);
  if (!assets.has(key) && !hashedAsset) return;
  event.respondWith((async () => {
    const cache = await caches.open(cacheName);
    const current = await cache.match(key);
    if (current) return current;
    if (hashedAsset) {
      const previous = (await caches.keys()).filter(name => name.startsWith(prefix) && name !== cacheName).at(-1);
      if (previous) {
        const cached = await caches.match(key, { cacheName: previous });
        if (cached) return cached;
      }
    }
    return fetch(event.request);
  })());
});
