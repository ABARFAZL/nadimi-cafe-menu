// Service Worker for Nadimi Coffee PWA & TV Menu
const CACHE_NAME = 'nadimi-cafe-v13';
const STATIC_ASSETS = [
  '/fonts/fonts.css?v=2',
  '/fonts/Vazirmatn-Regular.woff2',
  '/fonts/Vazirmatn-Bold.woff2',
  '/fonts/Vazirmatn-Black.woff2',
  '/nadimi_logo_mini.png'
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

  // 2. HTML navigation requests: Strict iOS Safari/Chrome WebKit safe Network-First (never returns redirected cached pages)
  if (event.request.mode === 'navigate' || url.pathname.endsWith('.html') || url.pathname === '/' || url.pathname === '/admin' || url.pathname === '/admin/') {
    const cleanPath = (url.pathname === '/admin/' || url.pathname === '/admin.html') ? '/admin' : url.pathname;
    event.respondWith(
      fetch(event.request)
        .then((response) => {
          if (response && response.status === 200 && response.type === 'basic' && !response.redirected) {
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
              fallback || new Response('اتصال اینترنت برقرار نیست؛ لطفاً اینترنت یا فیلترشکن دستگاه را بررسی کنید.', {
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
