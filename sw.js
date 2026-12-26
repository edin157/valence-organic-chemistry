/**
 * sw.js — Offline-First Service Worker for Valence Chemistry PWA (v21)
 * Synced 1-to-1 with all project assets including ui_sidebar.js,
 * complete Pre-Organic subject modules & SKIP_WAITING update trigger.
 */
const CACHE_NAME = 'valence-hashi-v21';
const ASSETS = [
  './',
  './index.html',
  './manifest.json',
  './styles.css',
  './styles_mobile.css',
  './styles_subjects.css',
  './storage_sync.js',
  './admin_analytics.js',
  './chem_i18n_th.js',
  './compounds.js',
  './compounds_additional.js',
  './render.js',
  './puzzles.js',
  './nomenclature_data.js',
  './nomenclature.js',
  './builder_layout.js',
  './builder_engine.js',
  './renderer_3d.js',
  './react_data.js',
  './react_engine.js',
  './react_mode.js',
  './quiz_data.js',
  './quiz_pads.js',
  './quiz_mode.js',
  './learner_tools.js',
  './ui_guides.js',
  './app.js',
  './subj_router.js',
  './ui_sidebar.js',
  './subj_periodic.js',
  './subj_bonding_vsepr.js',
  './subj_imf_resonance.js',
  './subj_moles_energy.js',
  './subj_acidbase.js'
];

self.addEventListener('install', (ev) => {
  ev.waitUntil(
    caches.open(CACHE_NAME).then((cache) =>
      Promise.allSettled(
        ASSETS.map((url) =>
          fetch(url, { cache: 'no-cache' })
          .then((res) => (res && res.ok ? cache.put(url, res) : null))
          .catch(() => null)
        )
      )
    )
  );
  self.skipWaiting();
});

self.addEventListener('activate', (ev) => {
  ev.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k)))
    )
  );
  self.clients.claim();
});

self.addEventListener('message', (ev) => {
  if (ev.data && ev.data.type === 'SKIP_WAITING') {
    self.skipWaiting();
  }
});

self.addEventListener('fetch', (ev) => {
  const req = ev.request;
  if (req.method !== 'GET') return;
  
  const url = new URL(req.url);
  // Never cache or intercept Supabase / cross-origin API requests
  if (url.origin !== self.location.origin || url.hostname.includes('supabase.co')) return;
  
  // Offline-safe page navigation (handles ?mol=... URLs offline)
  if (req.mode === 'navigate') {
    ev.respondWith(
      caches.match('./index.html', { ignoreSearch: true }).then((cachedPage) => {
        const net = fetch(req)
          .then((res) => {
            if (res && res.status === 200) {
              const clone = res.clone();
              caches.open(CACHE_NAME).then((c) => c.put('./index.html', clone));
            }
            return res;
          })
          .catch(() => cachedPage || new Response('Offline', { status: 503 }));
        if (cachedPage) {
          ev.waitUntil(net);
          return cachedPage;
        }
        return net;
      })
    );
    return;
  }
  
  // Stale-while-revalidate for all local static assets
  ev.respondWith(
    caches.match(req, { ignoreSearch: true }).then((cached) => {
      const net = fetch(req)
        .then((res) => {
          if (res && res.status === 200 && res.type === 'basic') {
            const clone = res.clone();
            caches.open(CACHE_NAME).then((c) => c.put(req, clone));
          }
          return res;
        })
        .catch(() => cached || new Response('Offline', { status: 503 }));
      if (cached) {
        ev.waitUntil(net);
        return cached;
      }
      return net;
    })
  );
});