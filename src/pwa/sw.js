/* Service worker Winfinity: сайт открывается без сети и обновляется по кнопке.
   Собирается плагином в vite.config.js: номер сборки и список файлов подставляются при сборке,
   поэтому каждый деплой даёт новый sw.js — браузер видит «вышла новая версия». */
const BUILD_ID = '__BUILD_ID__';
const CACHE = `winfinity-${BUILD_ID}`;
// eslint-disable-next-line no-undef -- список файлов подставляет сборка
const PRECACHE = __PRECACHE__;

self.addEventListener('install', (event) => {
  // Новая версия скачивается заранее, но не включается сама: ждёт кнопку «Обновить».
  event.waitUntil(caches.open(CACHE).then((cache) => cache.addAll(PRECACHE)).catch(() => {}));
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k.startsWith('winfinity-') && k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener('message', (event) => {
  if (event.data === 'SKIP_WAITING') self.skipWaiting();
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  // Только свой сайт: база (Supabase) и API всегда идут в сеть напрямую.
  if (url.origin !== self.location.origin || url.pathname.startsWith('/api/')) return;

  // Страницы: сначала сеть (свежая версия), без сети — из кеша.
  if (req.mode === 'navigate') {
    event.respondWith(
      fetch(req)
        .then((res) => {
          const copy = res.clone();
          caches.open(CACHE).then((c) => c.put('/', copy));
          return res;
        })
        .catch(() => caches.match('/').then((r) => r || Response.error())),
    );
    return;
  }

  // Файлы сборки с хешем в имени не меняются: из кеша, иначе из сети и в кеш.
  // Остальное (иконки, фоны) — из кеша сразу, а в фоне обновляем.
  event.respondWith(
    caches.match(req).then((cached) => {
      const network = fetch(req).then((res) => {
        if (res.ok) {
          const copy = res.clone();
          caches.open(CACHE).then((c) => c.put(req, copy));
        }
        return res;
      });
      if (cached) {
        if (!url.pathname.startsWith('/assets/')) network.catch(() => {});
        return cached;
      }
      return network;
    }),
  );
});
