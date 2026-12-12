/* Nest service worker — keeps the app shell available offline.
   Bump CACHE when the shell files change so installed copies update. */
const CACHE = 'nest-shell-v12';

const SHELL = [
  './',
  './index.html',
  './manifest.webmanifest',
  './assets/styles.css',
  './assets/pages.css',
  './assets/version.js',
  './assets/splash.js',
  './assets/qrcode.js',
  './assets/install.js',
  './assets/share.js',
  './assets/help.js',
  './assets/update.js',
  './assets/lock.js',
  './icons/logo.svg',
  './assets/store.js',
  './assets/ui.js',
  './assets/app.js',
  './assets/app2.js',
  './assets/views.js',
  './assets/views2.js',
  './assets/views3.js',
  './icons/icon-192.png',
  './icons/icon-512.png',
  './icons/icon-maskable-512.png',
  './icons/apple-touch-icon.png',
];

self.addEventListener('install', (event) => {
  // On a first visit, take over straight away. On an update, keep the new
  // worker waiting so the page can offer a clear refresh prompt.
  const firstInstall = !self.registration.active;
  event.waitUntil(
    caches
      .open(CACHE)
      .then((cache) => cache.addAll(SHELL))
      .then(() => (firstInstall ? self.skipWaiting() : undefined)),
  );
});

self.addEventListener('message', (event) => {
  if (event.data && event.data.type === 'SKIP_WAITING') self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    (async () => {
      const keys = await caches.keys();
      await Promise.all(keys.filter((key) => key !== CACHE).map((key) => caches.delete(key)));

      // Install normally fills the cache. If that step was interrupted (a slow
      // first visit, a flaky connection), top it up here so the app can still
      // open offline.
      const cache = await caches.open(CACHE);
      const cached = new Set((await cache.keys()).map((request) => new URL(request.url).pathname));
      await Promise.all(
        SHELL.map(async (url) => {
          const path = new URL(url, self.location.origin).pathname;
          if (cached.has(path)) return;
          try {
            await cache.add(url);
          } catch {
            /* stay quiet: the next online visit will try again */
          }
        }),
      );

      await self.clients.claim();
    })(),
  );
});

self.addEventListener('fetch', (event) => {
  const request = event.request;
  if (request.method !== 'GET') return;

  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;

  if (request.mode === 'navigate') {
    event.respondWith(
      fetch(request)
        .then((response) => {
          const copy = response.clone();
          caches.open(CACHE).then((cache) => cache.put(request, copy)).catch(() => {});
          return response;
        })
        .catch(async () => (await caches.match(request)) || (await caches.match('./index.html')) || Response.error()),
    );
    return;
  }

  event.respondWith(
    fetch(request)
      .then((response) => {
        if (response && response.ok) {
          const copy = response.clone();
          caches.open(CACHE).then((cache) => cache.put(request, copy)).catch(() => {});
        }
        return response;
      })
      .catch(async () => (await caches.match(request)) || Response.error()),
  );
});
