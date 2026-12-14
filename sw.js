const CACHE_NAME = 'madevoca-pwa-v91';
const PRECACHE_ASSETS = [
  './index.html',
  './about.html',
  './privacy.html',
  './theme.css?v=20261214_set89',
  './avatar-ui.css?v=20261214_set89',
  './sfx-engine.js?v=20261214_set89',
  './assets/sfx/sfx_step_bronze.wav?v=20261214_set89',
  './assets/sfx/sfx_step_silver.wav?v=20261214_set89',
  './assets/sfx/sfx_step_gold.wav?v=20261214_set89',
  './assets/sfx/sfx_quiz_correct.wav?v=20261214_set89',
  './assets/sfx/sfx_quiz_wrong.wav?v=20261214_set89',
  './assets/sfx/sfx_equip.wav?v=20261214_set89',
  './assets/sfx/sfx_ticket.wav?v=20261214_set89',
  './assets/sfx/sfx_fanfare.wav?v=20261214_set89',
  './assets/sfx/sfx_quiz_combo.wav?v=20261214_set89',
  './assets/sfx/sfx_gacha_card.wav?v=20261214_set89',
  './assets/sfx/sfx_gacha_legend.wav?v=20261214_set89',
  './assets/sfx/sfx_coach_pop.wav?v=20261214_set89',
  './quiz-pool-100.js?v=20261214_set89',
  './avatar-parts.js?v=20261214_set89',
  './avatar-25d-studio.js?v=20261214_set89',
  './avatar-gacha.js?v=20261214_set89',
  './league.js?v=20261214_set89',
  './ui-minimal.js?v=20261214_set89',
  './avatar-ui.js?v=20261214_set89',
  './achievements.js?v=20261214_set89',
  './friends.js?v=20261214_set89',
  './tutorial.js?v=20261214_set89',
  './summon-tutorial.js?v=20261214_set89',
  './daily-welcome.js?v=20261214_set89',
  './assets/welcome/char_ttokki.webp?v=20261214_set89',
  './assets/welcome/ttokki_wave.webp?v=20261214_set89',
  './assets/welcome/char_angae.webp?v=20261214_set89',
  './assets/welcome/angae_wave.webp?v=20261214_set89',
  './assets/welcome/char_joraengi.webp?v=20261214_set89',
  './assets/avatar/summon_circle.webp?v=20261214_set89',
  './xp-sync-v38.js?v=20261214_set89',
  './assets/avatar/expr_default.webp?v=20261214_set89',
  './assets/avatar/tarot_back.webp?v=20261214_set89',
  './assets/league/badge_01_rookie.webp?v=20261214_set89',
  './assets/badges/ach_vocab_scholar.webp?v=20261214_set89',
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
        if (res && res.ok && (url.pathname.endsWith('.webp') || url.pathname.endsWith('.wav'))) {
          const copy = res.clone();
          caches.open(CACHE_NAME).then((cache) => cache.put(event.request, copy)).catch(() => {});
        }
        return res;
      })
    )
  );
});
