/**
 * sw.js — Offline-First Service Worker for Valence Organic Chemistry PWA (v10)
 * Caches all modular app files so installed devices work 100% offline.
 */
const CACHE_NAME = 'valence-hashi-v10';
const ASSETS = [
  './',
  './index.html',
  './styles.css',
  './manifest.json',
  './storage_sync.js',
  './chem_i18n_th.js',
  './compounds.js',
  './compounds_bluebook.js',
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
  './app.js'
];

self.addEventListener('install', (ev) => {
  ev.waitUntil(caches.open(CACHE_NAME).then((c) => c.addAll(ASSETS)).catch(() => {}));
  self.skipWaiting();
});

self.addEventListener('activate', (ev) => {
  ev.waitUntil(
    caches.keys().then((keys) => Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k))))
  );
  self.clients.claim();
});

self.addEventListener('fetch', (ev) => {
  if (ev.request.method !== 'GET') return;
  ev.respondWith(
    caches.match(ev.request).then((cached) => {
      const network = fetch(ev.request).then((res) => {
        if (res && res.status === 200 && res.type === 'basic') {
          const clone = res.clone();
          caches.open(CACHE_NAME).then((c) => c.put(ev.request, clone));
        }
        return res;
      }).catch(() => cached);
      return cached || network;
    })
  );
});