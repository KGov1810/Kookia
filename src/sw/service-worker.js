const VERSION = '__VERSION__';
const PRECACHE = __PRECACHE__;
const LIBRARY_HOSTS = ['cdn.jsdelivr.net'];
const LIBRARY_CACHE = 'kookia-libs';
const TRANSLATION_CACHE = 'kookia-translation';

self.addEventListener('install', (event) => {
  event.waitUntil(caches.open(VERSION)
    .then((cache) => cache.addAll(PRECACHE.map((url) => new Request(url, { cache: 'reload' }))))
    .then(() => self.skipWaiting()));
});

self.addEventListener('activate', (event) => {
  event.waitUntil(self.clients.claim());
});

self.addEventListener('message', (event) => {
  if (event.data !== 'cleanup') return;
  event.waitUntil(caches.keys()
    .then((keys) => Promise.all(keys.filter((k) => k.startsWith('kookia-') && ![VERSION, LIBRARY_CACHE, TRANSLATION_CACHE].includes(k))
      .map((k) => caches.delete(k)))));
});

self.addEventListener('fetch', (event) => {
  const request = event.request;
  if (request.method !== 'GET') return;
  const url = new URL(request.url);

  if (url.origin === self.location.origin) {
    if (url.pathname.includes('/translation/')) {
      event.respondWith(cacheFirst(TRANSLATION_CACHE, request));
      return;
    }
    if (url.pathname.includes('/assets/')) {
      event.respondWith(caches.match(request).then((cached) => cached ?? fetch(request)));
      return;
    }
    event.respondWith(
      fetch(request, { cache: 'no-cache' })
        .then((response) => {
          if (response.ok) {
            const copy = response.clone();
            caches.open(VERSION).then((cache) => cache.put(request, copy));
          }
          return response;
        })
        .catch(async () => (await caches.match(request, { ignoreSearch: true }))
          ?? (request.mode === 'navigate' ? caches.match('./index.html') : Response.error()))
    );
    return;
  }

  if (LIBRARY_HOSTS.includes(url.hostname)) event.respondWith(cacheFirst(LIBRARY_CACHE, request));
});

function cacheFirst(name, request) {
  return caches.open(name).then((cache) => cache.match(request).then((cached) => cached
    ?? fetch(request).then((response) => {
      if (response.ok) cache.put(request, response.clone());
      return response;
    })));
}
