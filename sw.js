const CACHE_NAME = 'madevoca-pwa-v95';
const PRECACHE_ASSETS = [
  './index.html',
  './about.html',
  './privacy.html',
  './404.html',
  './theme.css?v=20261215_set93',
  './avatar-ui.css?v=20261215_set93',
  './tabular-parser-local.js?v=20261215_set93',
  './sfx-engine.js?v=20261215_set93',
  './assets/sfx/sfx_step_bronze.wav?v=20261215_set93',
  './assets/sfx/sfx_step_silver.wav?v=20261215_set93',
  './assets/sfx/sfx_step_gold.wav?v=20261215_set93',
  './assets/sfx/sfx_quiz_correct.wav?v=20261215_set93',
  './assets/sfx/sfx_quiz_wrong.wav?v=20261215_set93',
  './assets/sfx/sfx_equip.wav?v=20261215_set93',
  './assets/sfx/sfx_ticket.wav?v=20261215_set93',
  './assets/sfx/sfx_fanfare.wav?v=20261215_set93',
  './assets/sfx/sfx_quiz_combo.wav?v=20261215_set93',
  './assets/sfx/sfx_gacha_card.wav?v=20261215_set93',
  './assets/sfx/sfx_gacha_legend.wav?v=20261215_set93',
  './assets/sfx/sfx_coach_pop.wav?v=20261215_set93',
  './quiz-pool-100.js?v=20261215_set93',
  './avatar-parts.js?v=20261215_set93',
  './avatar-25d-studio.js?v=20261215_set93',
  './avatar-gacha.js?v=20261215_set93',
  './league.js?v=20261215_set93',
  './ui-minimal.js?v=20261215_set93',
  './avatar-ui.js?v=20261215_set93',
  './achievements.js?v=20261215_set93',
  './friends.js?v=20261215_set93',
  './tutorial.js?v=20261215_set93',
  './summon-tutorial.js?v=20261215_set93',
  './daily-welcome.js?v=20261215_set93',
  './assets/welcome/char_ttokki.webp?v=20261215_set93',
  './assets/welcome/char_angae.webp?v=20261215_set93',
  './assets/welcome/char_joraengi.webp?v=20261215_set93',
  './assets/avatar/summon_circle.webp?v=20261215_set93',
  './xp-sync-v38.js?v=20261215_set93',
  './qa-vocab-guard-v93.js?v=20261215_set93',
  './assets/avatar/expr_default.webp?v=20261215_set93',
  './assets/avatar/tarot_back.webp?v=20261215_set93',
  './assets/league/badge_01_rookie.webp?v=20261215_set93',
  './assets/badges/ach_vocab_scholar.webp?v=20261215_set93',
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

  // Range 부분 스트리밍 요청은 브라우저 네트워크 스택이 직접 처리하도록 통과시키고, 전체 요청만 안전하게 캐시
  if (event.request.headers.get('range')) return;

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
        if (res && res.status === 200 && (url.pathname.endsWith('.webp') || url.pathname.endsWith('.wav') || url.pathname.endsWith('.mp4'))) {
          const copy = res.clone();
          caches.open(CACHE_NAME).then((cache) => cache.put(event.request, copy)).catch(() => {});
        }
        return res;
      })
    )
  );
});
