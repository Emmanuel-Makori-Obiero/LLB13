const CACHE_NAME = 'lawhub-shell-v2'

self.addEventListener('install', event => {
  event.waitUntil(caches.open(CACHE_NAME).then(cache => cache.addAll(['/', '/index.html', '/site.webmanifest'])))
  self.skipWaiting()
})
self.addEventListener('activate', event => event.waitUntil(self.clients.claim()))
self.addEventListener('fetch', event => {
  if (event.request.method !== 'GET') return
  const requestUrl = new URL(event.request.url)
  if (requestUrl.origin !== self.location.origin) return
  if (event.request.mode === 'navigate') {
    event.respondWith(fetch(event.request).then(response => {
      const copy = response.clone()
      void caches.open(CACHE_NAME).then(cache => cache.put('/index.html', copy))
      return response
    }).catch(() => caches.match('/index.html').then(response => response || new Response(
      '<!doctype html><meta name="viewport" content="width=device-width,initial-scale=1"><title>Law Hub offline</title><body style="font-family:sans-serif;padding:2rem"><h1>Law Hub is offline</h1><p>Open Saved library in the Android app to read books you downloaded for offline use.</p></body>',
      { headers: { 'Content-Type': 'text/html; charset=utf-8' } },
    ))))
    return
  }
  event.respondWith(caches.match(event.request).then(cached => cached || fetch(event.request).then(response => {
    if (response.ok) {
      const copy = response.clone()
      void caches.open(CACHE_NAME).then(cache => cache.put(event.request, copy))
    }
    return response
  })))
})
