// Service Worker for Nadimi Coffee PWA & TV Menu
const CACHE_NAME = 'nadimi-cafe-v11';
const STATIC_ASSETS = [
  '/',
  '/admin',
  '/fonts/fonts.css',
  '/fonts/Vazirmatn-Regular.woff2',
  '/fonts/Vazirmatn-Bold.woff2',
  '/fonts/Vazirmatn-Black.woff2',
  '/fonts/Sahel.woff2',
  '/fonts/Sahel-Bold.woff2',
  '/fonts/Sahel-Black.woff2',
  '/fonts/Shabnam.woff2',
  '/fonts/Shabnam-Bold.woff2',
  '/fonts/Lalezar-Regular.ttf',
  '/nadimi_logo_vector_hd.png',
  '/manifest.json?v=2',
  '/apple-touch-icon.png?v=2',
  '/icon-192.png?v=2',
  '/icon-512.png?v=2'
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => {
      return cache.addAll(STATIC_ASSETS);
    }).catch(() => {})
  );
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) => {
      return Promise.all(
        keys.filter((key) => key !== CACHE_NAME).map((key) => caches.delete(key))
      );
    })
  );
  self.clients.claim();
});

self.addEventListener('fetch', (event) => {
  if (event.request.method !== 'GET') return;
  const url = new URL(event.request.url);

  // 1. Never cache API price calls; always fetch direct from network with graceful offline JSON fallback
  if (url.pathname.startsWith('/api/') || url.hostname.includes('restful-api.dev') || url.hostname.includes('vercel-storage.com')) {
    event.respondWith(
      fetch(event.request).catch(() =>
        new Response(JSON.stringify({ success: false, offline: true }), {
          status: 503,
          headers: { 'Content-Type': 'application/json' }
        })
      )
    );
    return;
  }

  // 2. HTML navigation requests: ALWAYS Network-First (iOS Safari compatible: no options override on navigate Request)
  if (event.request.mode === 'navigate' || url.pathname.endsWith('.html') || url.pathname === '/' || url.pathname === '/admin' || url.pathname === '/admin/') {
    const cleanPath = (url.pathname === '/admin/' || url.pathname === '/admin.html') ? '/admin' : url.pathname;
    event.respondWith(
      fetch(event.request)
        .then((response) => {
          if (response && response.status === 200) {
            const copy = response.clone();
            caches.open(CACHE_NAME).then((cache) => {
              cache.put(cleanPath, copy).catch(() => {});
            }).catch(() => {});
          }
          return response;
        })
        .catch(() =>
          caches.match(cleanPath).then((matched) =>
            matched || caches.match(event.request).then((fallback) =>
              fallback || new Response('اتصال اینترنت برقرار نیست؛ لطفاً شبکه یا فیلترشکن گوشی را بررسی کنید.', {
                status: 503,
                headers: { 'Content-Type': 'text/html; charset=utf-8' }
              })
            )
          )
        )
    );
    return;
  }

  // 3. Static assets (including all local Persian fonts): Cache-First for instant rendering
  event.respondWith(
    caches.match(event.request).then((cached) => {
      if (cached) return cached;
      return fetch(event.request).then((response) => {
        if (response && response.status === 200) {
          const copy = response.clone();
          caches.open(CACHE_NAME).then((cache) => cache.put(event.request, copy).catch(() => {})).catch(() => {});
        }
        return response;
      }).catch(() => new Response('', { status: 504 }));
    })
  );
});
