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
          // Кешируем только удачный ответ: иначе страница ошибки (500, 404 хостинга)
          // становилась «сайтом без сети» до следующего удачного захода.
          if (res.ok) {
            const copy = res.clone();
            caches.open(CACHE).then((c) => c.put('/', copy));
          }
          return res;
        })
        .catch(() => caches.match('/').then((r) => r || Response.error())),
    );
    return;
  }

  // Файлы сборки с хешем в имени не меняются: из кеша, иначе из сети и в кеш.
  // Остальное (иконки, фоны) — из кеша сразу, а в фоне обновляем.
  // /bg/ тоже не меняются (новая картинка — новое имя, в vercel.json они immutable).
  const immutable = url.pathname.startsWith('/assets/') || url.pathname.startsWith('/bg/');
  const fromNetwork = () => fetch(req).then((res) => {
    if (res.ok) {
      const copy = res.clone();
      caches.open(CACHE).then((c) => c.put(req, copy));
    }
    return res;
  });
  event.respondWith(
    caches.match(req).then((cached) => {
      if (!cached) return fromNetwork();
      // Хешированный файл из кеша не перекачиваем: он никогда не меняется.
      // Остальное обновляем в фоне; без сети ошибку молча гасим.
      if (!immutable) fromNetwork().catch(() => {});
      return cached;
    }),
  );
});

// Пуш-напоминание от сервера (api/push-cron.js): показываем уведомление,
// даже если сайт закрыт. Нажали — открываем Winfinity (или переключаемся на вкладку).
self.addEventListener('push', (event) => {
  let data = {};
  try { data = event.data ? event.data.json() : {}; } catch { data = { title: 'Winfinity', body: event.data?.text() || '' }; }
  event.waitUntil(self.registration.showNotification(data.title || 'Winfinity', {
    body: data.body || '',
    icon: '/icon/app-192.png',
    badge: '/icon/favicon-64.png',
    tag: data.tag || 'winfinity-reminder',
    data: { url: data.url || '/' },
  }));
});

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  // Только адрес своего сайта («/friends»), не «//чужой.сайт» и не https://…
  const raw = String(event.notification.data?.url || '/');
  const url = raw.startsWith('/') && !raw.startsWith('//') && !raw.startsWith('/\\') ? raw : '/';
  event.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((list) => {
      const open = list.find((c) => new URL(c.url).origin === self.location.origin);
      // Открытую вкладку переводим на нужный раздел (например, «Друзья» после огонька).
      if (open) return open.focus().then((c) => (url !== '/' && c?.navigate ? c.navigate(url).catch(() => c) : c));
      return self.clients.openWindow(url);
    }),
  );
});
