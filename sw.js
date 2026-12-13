/* Traductor de Señas Dual · Service Worker offline */
const VERSION = 'senas-dual-1.0.3';
const CACHE = 'senas-dual-cache-' + VERSION;

const CORE = [
  './',
  './index.html',
  './app.min.js',
  './datos_senas.js',
  './manifest.json',
  './icon.svg'
];

const VENDOR = [
  './vendor/mediapipe/hands.js',
  './vendor/mediapipe/hands_solution_packed_assets_loader.js',
  './vendor/mediapipe/hands_solution_packed_assets.data',
  './vendor/mediapipe/hands_solution_simd_wasm_bin.js',
  './vendor/mediapipe/hands_solution_simd_wasm_bin.wasm',
  './vendor/mediapipe/hands_solution_wasm_bin.js',
  './vendor/mediapipe/hands_solution_wasm_bin.wasm',
  './vendor/mediapipe/hands.binarypb',
  './vendor/mediapipe/hand_landmark_full.tflite',
  './vendor/mediapipe/hand_landmark_lite.tflite',
  './vendor/three.min.js',
  './vendor/peerjs.min.js'
];

self.addEventListener('install', (event) => {
  event.waitUntil((async () => {
    const cache = await caches.open(CACHE);
    try {
      await cache.addAll(CORE);
    } catch (e) {
      await Promise.allSettled(CORE.map((url) => cache.add(url)));
    }
    await Promise.allSettled(VENDOR.map((url) => cache.add(url)));
    await self.skipWaiting();
  })());
});

self.addEventListener('activate', (event) => {
  event.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(keys.filter((key) => key !== CACHE).map((key) => caches.delete(key)));
    await self.clients.claim();
  })());
});

self.addEventListener('fetch', (event) => {
  const request = event.request;
  if (request.method !== 'GET') return;

  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;

  /* La lista de licencias siempre se consulta en línea para detectar revocaciones. */
  if (url.pathname.endsWith('/licencias.json')) return;

  if (request.mode === 'navigate') {
    event.respondWith((async () => {
      try {
        return await fetch(request);
      } catch (e) {
        const cache = await caches.open(CACHE);
        return (await cache.match('./index.html')) || (await cache.match('./')) || Response.error();
      }
    })());
    return;
  }

  event.respondWith((async () => {
    const cache = await caches.open(CACHE);
    const hit = await cache.match(request);
    if (hit) return hit;
    try {
      const response = await fetch(request);
      if (response && response.ok) {
        cache.put(request, response.clone()).catch(() => {});
      }
      return response;
    } catch (e) {
      return (await cache.match('./index.html')) || Response.error();
    }
  })());
});
