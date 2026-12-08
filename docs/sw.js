/* tiza calculator: offline cache.
   Downloads skip the browser's HTTP cache (GitHub Pages lets it keep files for 10 minutes), so a new version arrives at once.
   The cache name follows the VERSION file: mac/build.sh writes it here (do not edit by hand).
   Even without a new version, the cache is refreshed in the background on every visit. */
var VERSION = 'tiza-1.0.2';
var FILES = ['./', 'index.html', 'style.css', 'texts.js', 'app.js', 'math.min.js', 'manifest.webmanifest', 'icon.svg', 'icon-180.png', 'icon-192.png', 'icon-512.png'];

self.addEventListener('install', function (ev) {
  ev.waitUntil(caches.open(VERSION).then(function (c) { return c.addAll(FILES.map(function (f) { return new Request(f, { cache: 'reload' }); })); }).then(function () { return self.skipWaiting(); }));
});
self.addEventListener('activate', function (ev) {
  ev.waitUntil(caches.keys().then(function (keys) {
    return Promise.all(keys.filter(function (k) { return k !== VERSION; }).map(function (k) { return caches.delete(k); }));
  }).then(function () { return self.clients.claim(); }));
});
/* Cache first, then refresh the cache in the background */
self.addEventListener('fetch', function (ev) {
  if (ev.request.method !== 'GET' || new URL(ev.request.url).origin !== location.origin) return;
  ev.respondWith(caches.open(VERSION).then(function (c) {
    return c.match(ev.request, { ignoreSearch: true }).then(function (hit) {
      var net = fetch(ev.request.url, { cache: 'no-cache' }).then(function (r) { if (r && r.ok) c.put(ev.request, r.clone()); return r; }).catch(function () { return hit; });
      return hit || net;
    });
  }));
});
