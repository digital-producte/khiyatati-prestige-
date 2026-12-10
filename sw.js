const CACHE_NAME = 'khiyati-v82-official';
const CACHE_PREFIX = 'khiyati-';
const APP_SHELL = [
  './', './index.html', './manifest.json', './offline-tailwind.css', './style.css',
  './script.js', './firebase.js', './lucide-local.js', './privacy.html', './terms.html',
  './icon.png', './prestige-digital.jpg', './sw.js'
];

self.addEventListener('install', event => {
  event.waitUntil((async () => {
    const cache = await caches.open(CACHE_NAME);
    // Cache each local shell asset individually so one transient failure does not
    // prevent the new worker from installing. All app-shell dependencies are local.
    await Promise.all(APP_SHELL.map(async asset => {
      try {
        const response = await fetch(asset, { cache: 'reload' });
        if (response.ok) await cache.put(asset, response);
      } catch (error) {
        console.warn('[Khiyati SW] Shell asset not refreshed:', asset, error);
      }
    }));
    await self.skipWaiting();
  })());
});

self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    const keys = await caches.keys();
    // Delete only previous Khiyati caches; never clear unrelated origin caches.
    await Promise.all(keys.filter(key => key.startsWith(CACHE_PREFIX) && key !== CACHE_NAME).map(key => caches.delete(key)));
    await self.clients.claim();
  })());
});

self.addEventListener('fetch', event => {
  if (event.request.method !== 'GET') return;
  const url = new URL(event.request.url);
  if (url.origin !== self.location.origin) return;
  event.respondWith((async () => {
    const cache = await caches.open(CACHE_NAME);
    try {
      const response = await fetch(event.request, { cache: 'no-store' });
      if (response && response.ok) await cache.put(event.request, response.clone());
      return response;
    } catch (error) {
      const cached = await caches.match(event.request);
      if (cached) return cached;
      if (event.request.mode === 'navigate') {
        return (await caches.match('./index.html')) || new Response('Khiyati is offline. Open the app after it has been loaded once online.', { status: 503, headers: { 'Content-Type': 'text/plain; charset=utf-8' } });
      }
      throw error;
    }
  })());
});

self.addEventListener('notificationclick', event => {
  event.notification.close();
  event.waitUntil(clients.matchAll({ type: 'window', includeUncontrolled: true }).then(windows => {
    for (const client of windows) if ('focus' in client) return client.focus();
    if (clients.openWindow) return clients.openWindow('./index.html');
  }));
});
