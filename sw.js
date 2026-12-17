/* حم — service worker.
   Keeps the app usable offline and lets it be added to a home screen.
   Rules kept deliberately simple:
   - pages and JSON: network first, cache as the fallback
   - static files (css/js/fonts/covers): serve the cached copy, refresh in the background
   - audio: never touched, so the browser's own Range requests keep working (seeking needs them)
   Bump VERSION when you change the shell files. */

const VERSION = 'ham-v21';

const SHELL = [
  './',
  './index.html',
  './story.html',
  './manifest.webmanifest',
  './assets/icon.svg',
  './assets/icons/icon-192.png',
  './assets/icons/icon-512.png',
  './assets/css/style.css',
  './assets/fonts/fonts.css',
  './assets/fonts/Amiri-400.woff2',
  './assets/fonts/Amiri-700.woff2',
  './assets/fonts/NotoKufiArabic-300.woff2',
  './assets/fonts/NotoKufiArabic-400.woff2',
  './assets/fonts/NotoKufiArabic-600.woff2',
  './assets/fonts/NotoKufiArabic-700.woff2',
  './assets/js/app.js',
  './assets/js/story.js',
  './assets/js/player.js'
];

self.addEventListener('install', (event) => {
  event.waitUntil((async () => {
    const cache = await caches.open(VERSION);
    // One file failing must not abort the whole install.
    await Promise.all(SHELL.map((url) =>
      cache.add(new Request(url, { cache: 'reload' })).catch(() => {})
    ));
    await self.skipWaiting();
  })());
});

self.addEventListener('activate', (event) => {
  event.waitUntil((async () => {
    const names = await caches.keys();
    await Promise.all(names.filter((n) => n !== VERSION).map((n) => caches.delete(n)));
    await self.clients.claim();
  })());
});

async function networkFirst(request, fallbackUrl) {
  const cache = await caches.open(VERSION);
  try {
    const fresh = await fetch(request);
    if (fresh && fresh.ok) cache.put(request, fresh.clone()).catch(() => {});
    return fresh;
  } catch (err) {
    const hit = await cache.match(request, { ignoreSearch: true });
    if (hit) return hit;
    if (fallbackUrl) {
      const shell = await cache.match(fallbackUrl);
      if (shell) return shell;
    }
    throw err;
  }
}

async function staleWhileRevalidate(request) {
  const cache = await caches.open(VERSION);
  const hit = await cache.match(request, { ignoreSearch: true });
  const network = fetch(request).then((res) => {
    if (res && res.ok) cache.put(request, res.clone()).catch(() => {});
    return res;
  });
  if (hit) {
    network.catch(() => {});
    return hit;
  }
  return network;
}

self.addEventListener('fetch', (event) => {
  const request = event.request;
  if (request.method !== 'GET') return;

  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;

  // Audio and byte-range requests go straight to the network: the media element
  // needs Range support to seek, and caching a partial response would break it.
  if (request.destination === 'audio' || request.headers.has('range') || /\.mp3$/i.test(url.pathname)) return;

  if (request.mode === 'navigate') {
    event.respondWith(networkFirst(request, './index.html'));
    return;
  }

  if (/\.json$/i.test(url.pathname)) {
    event.respondWith(networkFirst(request));
    return;
  }

  event.respondWith(staleWhileRevalidate(request));
});
