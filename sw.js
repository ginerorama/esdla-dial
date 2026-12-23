self.__PRECACHE = ["./","./assets/index-BFFzHnH8.js","./assets/index-BoZb0t-W.css","./img/amenaza.png","./img/cenefa.jpg","./img/cuero.jpg","./img/icon-180.png","./img/icon-192.png","./img/icon-512.png","./img/logo.png","./img/mapa-oscuro.jpg","./img/mapa.jpg","./img/mision.svg","./img/portada.jpg","./img/ring-lit.png","./img/ring.png","./img/simbolos/amenaza.svg","./img/simbolos/espiritu.svg","./img/simbolos/liderazgo.svg","./img/simbolos/neutral.svg","./img/simbolos/saber.svg","./img/simbolos/tactica.svg","./img/simbolos/voluntad.svg","./index.html","./manifest.webmanifest"];
// Service worker: guarda la app entera en el móvil para que funcione sin conexión.
// Al compilar, vite.config.ts rellena PRECACHE con todos los archivos y VERSION con su huella.
const VERSION = '10552a3514';
const PRECACHE = self.__PRECACHE || [];
const CACHE = 'esdla-dial-' + VERSION;
const FONTS = 'esdla-dial-fuentes';

self.addEventListener('install', (e) => {
  self.skipWaiting();
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(PRECACHE.map((u) => new Request(u, { cache: 'reload' })))));
});
self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys()
    .then((ks) => Promise.all(ks.filter((k) => k !== CACHE && k !== FONTS).map((k) => caches.delete(k))))
    .then(() => self.clients.claim()));
});

self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);

  // Fuentes de Google: se usan las guardadas y se actualizan por detrás
  if (url.host === 'fonts.googleapis.com' || url.host === 'fonts.gstatic.com') {
    e.respondWith(caches.open(FONTS).then(async (c) => {
      const hit = await c.match(req);
      const net = fetch(req).then((r) => { c.put(req, r.clone()); return r; }).catch(() => hit);
      return hit || net;
    }));
    return;
  }
  if (url.origin !== location.origin || url.pathname.includes('/melodice/')) return; // YouTube y Melodice: siempre por red

  if (req.cache === 'no-store') return; // comprobación de versión: directa a la red

  // La página: primero la red (para tener la última versión) y, sin conexión, la guardada
  if (req.mode === 'navigate') {
    // no-cache: pregunta siempre a GitHub, que si no deja usar una copia de hasta 10 minutos
    e.respondWith(fetch(req.url, { cache: 'no-cache' }).then((r) => {
      if (r.ok) { const copy = r.clone(); caches.open(CACHE).then((c) => c.put('./', copy)); }
      return r;
    })
      .catch(() => caches.match('./', { ignoreSearch: true, ignoreVary: true }).then((r) => r || caches.match('./index.html', { ignoreVary: true }))));
    return;
  }
  // El resto (código, imágenes, sonidos): lo guardado y, si falta, la red
  e.respondWith(caches.match(req, { ignoreSearch: true, ignoreVary: true }).then((hit) => hit || fetch(req).then((r) => {
    if (r.ok) { const copy = r.clone(); caches.open(CACHE).then((c) => c.put(req, copy)); }
    return r;
  })));
});
