// Saves the whole app on the iPad, so that it opens and plays without internet.
// The build fills in the two values below.
const VERSION = '__VERSION__';
const FILES = '__FILES__';

const PREFIX = 'kids-app-';
const CACHE = PREFIX + VERSION;

// All or nothing: if one file does not arrive, this version is not used.
self.addEventListener('install', e => e.waitUntil((async () => {
  const cache = await caches.open(CACHE);
  await cache.addAll(FILES.map(file => new Request(file, { cache: 'reload' })));
})()));

self.addEventListener('activate', e => e.waitUntil((async () => {
  for (const name of await caches.keys()) if (name.startsWith(PREFIX) && name !== CACHE) await caches.delete(name);
  await self.clients.claim();
})()));

// The page sends this only at a moment when nobody is playing. See offline.js.
self.addEventListener('message', e => { if (e.data === 'use this version') self.skipWaiting(); });

self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET' || !e.request.url.startsWith(self.registration.scope)) return;
  e.respondWith((async () => {
    const cache = await caches.open(CACHE);
    const file = e.request.mode === 'navigate' ? 'index.html' : e.request;
    return (await cache.match(file, { ignoreSearch: true })) ?? fetch(e.request);
  })());
});
