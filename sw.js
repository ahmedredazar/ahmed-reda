/* The publishing page installed as an app.
   Nothing is cached: the page reads the live database and the live repo, and a
   stale copy of either is worse than no copy at all. This worker exists only so
   the browser can offer «تثبيت التطبيق»; every request goes to the network. */
self.addEventListener('install', function () {
  self.skipWaiting();
});

self.addEventListener('activate', function (event) {
  /* drop anything an older worker may have left behind */
  event.waitUntil(
    caches.keys().then(function (keys) {
      return Promise.all(keys.map(function (k) { return caches.delete(k); }));
    }).then(function () { return self.clients.claim(); })
  );
});

/* network only: no respondWith, so the browser fetches as it normally would */
self.addEventListener('fetch', function () {});
