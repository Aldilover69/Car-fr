/* =====================================================================
   OFFLINE-ARCADE · Service Worker
   ---------------------------------------------------------------------
   - Beim ersten Öffnen werden ALLE Dateien in den Cache gelegt.
     Danach startet die App komplett ohne Internet.
   - Ist Internet da, holt er neue Versionen leise im Hintergrund;
     sie sind ab dem nächsten Start aktiv.
   - Nach größeren Änderungen VERSION erhöhen (z. B. 'v2'): dann wird
     der komplette Cache neu aufgebaut.
   ===================================================================== */
'use strict';
const VERSION = 'v1';
const CACHE = 'offline-arcade-' + VERSION;
const FILES = [
  './', './index.html', './manifest.webmanifest',
  './icon-192.png', './icon-512.png', './icon-maskable-192.png', './icon-maskable-512.png',
  './apple-touch-icon.png', './favicon-32.png'
];
const INDEX = new URL('./index.html', self.registration.scope).href;

// Installation: alles vorab speichern (am HTTP-Cache vorbei, damit es frisch ist)
self.addEventListener('install', event => {
  event.waitUntil(
    caches.open(CACHE)
      .then(cache => cache.addAll(FILES.map(f => new Request(f, { cache: 'reload' }))))
      .then(() => self.skipWaiting())
  );
});

// Aktivierung: alte Versionen aufräumen und sofort übernehmen
self.addEventListener('activate', event => {
  event.waitUntil(
    caches.keys()
      .then(keys => Promise.all(keys.filter(k => k.startsWith('offline-arcade-') && k !== CACHE).map(k => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

// Anfragen: sofort aus dem Cache antworten, im Hintergrund auffrischen
self.addEventListener('fetch', event => {
  const req = event.request;
  if (req.method !== 'GET') return;
  if (new URL(req.url).origin !== self.location.origin) return;
  const isPage = req.mode === 'navigate';
  const key = isPage ? INDEX : req;
  const network = fetch(isPage ? INDEX : req, { cache: 'no-cache' }).then(res => {
    if (res && res.ok && res.type === 'basic') {
      const copy = res.clone();
      return caches.open(CACHE).then(cache => cache.put(key, copy)).then(() => res, () => res);
    }
    return res;
  });
  event.waitUntil(network.then(() => {}, () => {}));
  event.respondWith(
    caches.match(key, { ignoreSearch: true })
      .then(hit => hit || network)
      .catch(() => new Response(isPage ? 'Offline-Arcade ist noch nicht offline gespeichert. Bitte einmal mit Internet öffnen.' : '', {
        status: 503, headers: { 'Content-Type': 'text/plain; charset=utf-8' }
      }))
  );
});
