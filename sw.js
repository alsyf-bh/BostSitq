/* ALSYNOVFILM service worker.
   При изменении сайта увеличьте номер версии, чтобы у всех обновился кэш. */
const VERSION = 'alsyf-v4.1';
const PRECACHE = [
  './',
  'index.html',
  'tickets.html',
  'manifest.webmanifest',
  'icons/icon-192.png',
  'icons/icon-512.png',
  'icons/icon-maskable-512.png',
  'icons/apple-touch-icon.png',
  'icons/favicon-96.png',
  'img/logo-220.webp',
  'img/logo-780.webp',
  'img/posters/poster-novye-raboty.jpg',
  'img/posters/poster-poslushat.jpg',
  'img/posters/poster-podarok.jpg',
  'img/posters/poster-blogger.jpg',
  'img/posters/poster-set.jpg'
];

self.addEventListener('install', e => {
  e.waitUntil(
    caches.open(VERSION).then(c =>
      // один отсутствующий файл не должен ломать установку
      Promise.all(PRECACHE.map(u => c.add(u).catch(() => {})))
    ).then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', e => {
  e.waitUntil(
    caches.keys()
      .then(keys => Promise.all(keys.filter(k => k !== VERSION).map(k => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== location.origin) return;          // VK, Рутуб, Дзен, шрифты — напрямую
  if (req.headers.has('range')) return;                // видео/частичные запросы

  // Страницы: сначала сеть (чтобы видеть свежую версию), офлайн — из кэша
  if (req.mode === 'navigate') {
    e.respondWith(
      fetch(req).then(res => {
        const copy = res.clone();
        // каждая страница кэшируется под своим адресом (иначе tickets.html затёр бы index.html)
        if (res.ok) caches.open(VERSION).then(c => c.put(req, copy)).catch(() => {});
        return res;
      }).catch(() => caches.match(req).then(r => r || caches.match('index.html')).then(r => r || caches.match('./')))
    );
    return;
  }

  // Остальное: из кэша, параллельно обновляем
  e.respondWith(
    caches.match(req).then(hit => {
      const net = fetch(req).then(res => {
        if (res && res.ok) {
          const copy = res.clone();
          caches.open(VERSION).then(c => c.put(req, copy)).catch(() => {});
        }
        return res;
      }).catch(() => hit);
      return hit || net;
    })
  );
});
