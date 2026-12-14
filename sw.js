self.__PRECACHE = ["./","./assets/index-BvZQ7LCG.js","./assets/index-akHn57PL.css","./img/amenaza.png","./img/icon-180.png","./img/icon-192.png","./img/icon-512.png","./img/mision.svg","./img/portada.jpg","./img/ring-lit.png","./img/ring.png","./index.html","./manifest.webmanifest","./sfx/abrir.m4a","./sfx/amenaza-mas.m4a","./sfx/amenaza-menos.m4a","./sfx/deshacer.m4a","./sfx/eliminado.m4a","./sfx/empate.m4a","./sfx/etapa.m4a","./sfx/exito.m4a","./sfx/fin-ronda.m4a","./sfx/fracaso.m4a","./sfx/inicio.m4a","./sfx/mision-mas.m4a","./sfx/mision-menos.m4a","./sfx/pestana.m4a","./sfx/progreso-mas.m4a","./sfx/progreso-menos.m4a","./sfx/quitar.m4a","./sfx/toque.m4a"];
// Service worker: guarda la app entera en el móvil para que funcione sin conexión.
// Al compilar, vite.config.ts rellena PRECACHE con todos los archivos y VERSION con su huella.
const VERSION = '1525133fb2';
const PRECACHE = self.__PRECACHE || [];
const CACHE = 'esdla-dial-' + VERSION;
const FONTS = 'esdla-dial-fuentes';

self.addEventListener('install', (e) => {
  self.skipWaiting();
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(PRECACHE)));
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

  // La página: primero la red (para tener la última versión) y, sin conexión, la guardada
  if (req.mode === 'navigate') {
    e.respondWith(fetch(req).then((r) => { caches.open(CACHE).then((c) => c.put('./', r.clone())); return r; })
      .catch(() => caches.match('./', { ignoreSearch: true, ignoreVary: true }).then((r) => r || caches.match('./index.html', { ignoreVary: true }))));
    return;
  }
  // El resto (código, imágenes, sonidos): lo guardado y, si falta, la red
  e.respondWith(caches.match(req, { ignoreSearch: true, ignoreVary: true }).then((hit) => hit || fetch(req).then((r) => {
    if (r.ok) { const copy = r.clone(); caches.open(CACHE).then((c) => c.put(req, copy)); }
    return r;
  })));
});
