/**
 * sw.js — Offline-First Service Worker for Valence Chemistry PWA (v18)
 * - Pre-caches every local asset individually (one missing file never aborts offline install)
 * - Bypasses external APIs (Supabase) so maintenance/offline errors are handled cleanly by storage_sync.js
 * - Supports offline navigation even with query strings like ?mol=aspirin
 */
const CACHE_NAME = 'valence-hashi-v18';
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
  './svg_renderer.js',
  './puzzles.js',
  './nomenclature_data.js',
  './nomenclature.js',
  './builder_layout.js',
  './builder_engine.js',
  './viewer_3d.js',
  './reactions_data.js',
  './react_engine.js',
  './react_mode.js',
  './quiz_data.js',
  './quiz_pads.js',
  './quiz_mode.js',
  './ui_enhancements.js',
  './tutorial_hand.js',
  './app.js',
  './subj_periodic.js',
  './subj_moles_energy.js',
  './subj_acidbase.js',
  './fun_ux.js',
  './mistake_notebook.js'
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
          .catch(() => cachedPage);
        return cachedPage || net;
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
        .catch(() => cached);
      return cached || net;
    })
  );
});