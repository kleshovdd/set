const V = 'set-v2';
const SHELL = ['./', 'index.html', 'style.css', 'app.js', 'seed.js', 'manifest.webmanifest', 'icons/icon-180.png', 'icons/icon-192.png', 'icons/icon-512.png'];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(V).then(c => c.addAll(SHELL)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys()
    .then(ks => Promise.all(ks.filter(k => k !== V && k !== V + '-fonts').map(k => caches.delete(k))))
    .then(() => self.clients.claim()));
});

/* Всё отдаём из кэша мгновенно (работает без интернета),
   а в фоне подтягиваем свежую версию — она появится при следующем открытии. */
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET') return;
  const url = new URL(e.request.url);
  const fonts = /fonts\.(googleapis|gstatic)\.com$/.test(url.host);
  if (url.origin !== location.origin && !fonts) return;
  const name = fonts ? V + '-fonts' : V;
  e.respondWith(caches.open(name).then(async c => {
    const hit = await c.match(e.request, { ignoreSearch: !fonts });
    const net = fetch(e.request).then(r => {
      if (r.ok || r.type === 'opaque') c.put(e.request, r.clone());
      return r;
    }).catch(() => null);
    if (hit) { e.waitUntil(net); return hit; }
    return (await net) || (e.request.mode === 'navigate' ? c.match('index.html') : Response.error());
  }));
});
