// Pulse's service worker: the app opens at the gym without signal. It keeps only the app's own files; workouts are
// kept on the device by the Hypersona SDK, and requests to Hypersona are never cached here.
const CACHE = 'pulse-v1'
const SHELL = ['./', './manifest.webmanifest', './icon.svg', './icon-192.png']

self.addEventListener('install', (event) => {
  event.waitUntil(caches.open(CACHE).then((cache) => cache.addAll(SHELL)).then(() => self.skipWaiting()))
})

self.addEventListener('activate', (event) => {
  event.waitUntil(caches.keys()
    .then((keys) => Promise.all(keys.filter((key) => key.startsWith('pulse-') && key !== CACHE).map((key) => caches.delete(key))))
    .then(() => self.clients.claim()))
})

self.addEventListener('fetch', (event) => {
  const request = event.request
  const url = new URL(request.url)
  if (request.method !== 'GET' || url.origin !== self.location.origin) return
  // The legal pages are pages of their own (scripts/legal.mjs): never kept as the app's page.
  if (url.pathname.includes('/legal/')) return
  if (request.mode === 'navigate') {
    // The page itself: the newest when online, the kept copy when not. A sign-in coming back carries a query, which
    // must reach the page, so only the path is used to find the copy.
    event.respondWith(fetch(request).then((response) => {
      if (response.ok) void caches.open(CACHE).then((cache) => cache.put('./', response.clone()))
      return response
    }).catch(() => caches.match('./')))
    return
  }
  // Built files have a hash in their name, so a kept copy is always right.
  event.respondWith(caches.match(request).then((kept) => kept ?? fetch(request).then((response) => {
    if (response.ok && url.pathname.includes('/assets/')) {
      const copy = response.clone()
      void caches.open(CACHE).then((cache) => cache.put(request, copy))
    }
    return response
  })))
})
