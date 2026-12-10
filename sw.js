const CACHE_NAME = 'madevoca-pwa-v70';
const PRECACHE_ASSETS = [
  './index.html',
  './about.html',
  './privacy.html',
  './theme.css?v=20261210_set68',
  './avatar-ui.css?v=20261210_set68',
  './quiz-pool-100.js?v=20261210_set68',
  './avatar-parts.js?v=20261210_set68',
  './avatar-25d-studio.js?v=20261210_set68',
  './avatar-gacha.js?v=20261210_set68',
  './league.js?v=20261210_set68',
  './ui-minimal.js?v=20261210_set68',
  './avatar-ui.js?v=20261210_set68',
  './achievements.js?v=20261210_set68',
  './friends.js?v=20261210_set68',
  './tutorial.js?v=20261210_set68',
  './xp-sync-v38.js?v=20261210_set68',
  './assets/avatar/expr_default.webp?v=20261210_set68',
  './assets/avatar/tarot_back.webp?v=20261210_set68',
  './assets/league/badge_01_rookie.webp?v=20261210_set68',
  './assets/badges/ach_vocab_scholar.webp?v=20261210_set68',
  './manifest.json',
  './icon-192.png',
  './icon-512.png'
];

self.addEventListener('install', (event) => {
  self.skipWaiting();
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll(PRECACHE_ASSETS)).catch(() => {})
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k)))
    ).then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  if (event.request.method !== 'GET') return;
  const url = new URL(event.request.url);
  if (url.origin !== self.location.origin) return;

  if (url.pathname.toLowerCase().endsWith('.mp4')) return;

  if (url.pathname.endsWith('.js') || url.pathname.endsWith('.css')) {
    event.respondWith(
      fetch(event.request, { cache: 'no-cache' })
        .then((res) => {
          if (res && res.ok) {
            const copy = res.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put(event.request, copy)).catch(() => {});
          }
          return res;
        })
        .catch(() => caches.match(event.request))
    );
    return;
  }

  if (event.request.mode === 'navigate' || url.pathname.endsWith('.html') || url.pathname === '/') {
    event.respondWith(
      fetch(event.request, { cache: 'no-cache' })
        .then((res) => {
          if (res && res.ok) {
            const copy = res.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put(event.request, copy)).catch(() => {});
          }
          return res;
        })
        .catch(() => caches.match(event.request).then((cached) => cached || caches.match('./index.html')))
    );
    return;
  }

  event.respondWith(
    caches.match(event.request).then((cached) =>
      cached || fetch(event.request).then((res) => {
        if (res && res.ok && url.pathname.endsWith('.webp')) {
          const copy = res.clone();
          caches.open(CACHE_NAME).then((cache) => cache.put(event.request, copy)).catch(() => {});
        }
        return res;
      })
    )
  );
});
