/* ============================================================
   Service Worker — Ảnh sang PDF PWA
   Chiến lược: Cache-first → offline hoàn toàn sau lần đầu tải
   ============================================================ */

const CACHE_NAME = 'anh-sang-pdf-v1';

const PRECACHE_URLS = [
  './index.html',
  './manifest.json',
  './icons/icon-192.png',
  './icons/icon-512.png',
  'https://cdnjs.cloudflare.com/ajax/libs/jspdf/2.5.1/jspdf.umd.min.js',
  'https://cdnjs.cloudflare.com/ajax/libs/Sortable/1.15.0/Sortable.min.js'
];

/* ---- INSTALL: cache tất cả tài nguyên cần thiết ---- */
self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => {
      return cache.addAll(PRECACHE_URLS);
    })
  );
  self.skipWaiting();
});

/* ---- ACTIVATE: xóa cache cũ nếu có version mới ---- */
self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((cacheNames) => {
      return Promise.all(
        cacheNames
          .filter((name) => name !== CACHE_NAME)
          .map((name) => caches.delete(name))
      );
    })
  );
  self.clients.claim();
});

/* ---- FETCH: Cache-first, fallback sang network ---- */
self.addEventListener('fetch', (event) => {
  // Chỉ xử lý GET request
  if (event.request.method !== 'GET') return;

  event.respondWith(
    caches.match(event.request).then((cachedResponse) => {
      // Có cache → trả ngay, không cần mạng
      if (cachedResponse) return cachedResponse;

      // Không có cache → fetch từ network rồi lưu lại
      return fetch(event.request)
        .then((networkResponse) => {
          if (
            !networkResponse ||
            networkResponse.status !== 200 ||
            networkResponse.type === 'opaque'
          ) {
            return networkResponse;
          }
          // Clone vì response chỉ dùng được 1 lần
          const responseToCache = networkResponse.clone();
          caches.open(CACHE_NAME).then((cache) => {
            cache.put(event.request, responseToCache);
          });
          return networkResponse;
        })
        .catch(() => {
          // Mất mạng + không có cache → trả fallback
          if (event.request.destination === 'document') {
            return caches.match('./index.html');
          }
        });
    })
  );
});

/* ---- MESSAGE: cho phép app kích hoạt update thủ công ---- */
self.addEventListener('message', (event) => {
  if (event.data && event.data.type === 'SKIP_WAITING') {
    self.skipWaiting();
  }
});
