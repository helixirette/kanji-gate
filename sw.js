/* Offline support: the gate must load with no signal, or you'd be locked out with no way to skip. */
const V = 'kg-v1';
const SHELL = ['./', 'index.html', 'style.css', 'app.js', 'vendor/hanzi-writer.min.js', 'manifest.webmanifest'];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(V).then(c => c.addAll(SHELL)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== V).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', e => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET' || url.origin !== location.origin) return;
  const put = res => { if (res.ok) { const copy = res.clone(); caches.open(V).then(c => c.put(e.request, copy)); } return res; };
  if (url.pathname.includes('/strokes/')) {            // never changes: cache first
    e.respondWith(caches.match(e.request).then(hit => hit || fetch(e.request).then(put)));
  } else {                                             // app + cards: fresh when online, cached when not
    e.respondWith(fetch(e.request).then(put).catch(() =>
      caches.match(e.request, { ignoreSearch: true }).then(hit => hit || caches.match('index.html'))));
  }
});
