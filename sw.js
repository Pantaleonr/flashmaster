/* Service worker de FlashMaster: la app funciona sin conexión.
   Estrategia: primero la red (así siempre llega la última versión) y, si no hay
   conexión, la copia guardada. Sube VERSION cada vez que publiques cambios. */
const VERSION = 'flashmaster-v3.0.0';
const ASSETS = [
  './',
  './index.html',
  './privacidad.html',
  './styles.css',
  './app.js',
  './manifest.webmanifest',
  './fonts/lexend-var.woff2',
  './fonts/barlow-400.woff2',
  './fonts/barlow-600.woff2',
  './fonts/barlow-condensed-500.woff2',
  './fonts/barlow-condensed-700.woff2',
  './img/isotipo-amarillo-96.png',
  './img/logo-horizontal-color.png',
  './icons/favicon-32.png',
  './icons/apple-touch-icon.png',
  './icons/icon-192.png',
  './icons/icon-512.png',
  './icons/icon-maskable-512.png'
];

self.addEventListener('install', (event) => {
  event.waitUntil(caches.open(VERSION).then((cache) => cache.addAll(ASSETS.map((url) => new Request(url, { cache: 'reload' })))).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== VERSION).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET' || new URL(req.url).origin !== self.location.origin) return;
  event.respondWith(
    fetch(req, { cache: 'no-cache' })
      .then((res) => {
        if (res.ok) {
          // Se guarda sin ?v=… para no acumular copias de la misma página
          const key = new URL(req.url);
          key.search = '';
          const copy = res.clone();
          caches.open(VERSION).then((cache) => cache.put(key.href, copy));
        }
        return res;
      })
      .catch(() => caches.match(req, { ignoreSearch: true })
        .then((hit) => hit || (req.mode === 'navigate' ? caches.match('./index.html') : undefined))
        .then((hit) => hit || Response.error()))
  );
});
