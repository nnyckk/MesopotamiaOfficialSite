/* Mesopotamia — service worker.
   Bump CACHE when shipping changes, or clients keep serving the old files. */

var CACHE = 'meso-v17';

/* Only the shell: pages and the assets every page needs. Product images are
   left out on purpose — they are many and heavy, and the runtime cache below
   picks up whatever the visitor actually opens. */
/* Adrese relative la sw.js, ca site-ul să meargă și dintr-un subfolder */
var SHELL = [
  'index.html',
  'meniu.html',
  'locatii.html',
  'contact.html',
  'cariera.html',
  'more.html',
  'produs.html',
  'en/index.html',
  'en/meniu.html',
  'en/locatii.html',
  'en/contact.html',
  'en/cariera.html',
  'en/more.html',
  'en/produs.html',
  'css/layout.css',
  'css/index.css',
  'js/main.js',
  'js/loader.js',
  'icons/LogoMesopotamia_darkmode.svg',
  'icons/LogoMesopotamia_lightmode.svg',
  'manifest.webmanifest',
  'icons/app/icon-192.png',
  'icons/app/icon-512.png'
];

self.addEventListener('install', function (e) {
  /* addAll rejects the whole install if any single file 404s, so each one is
     fetched separately and failures are tolerated. */
  e.waitUntil(
    caches.open(CACHE).then(function (cache) {
      return Promise.all(SHELL.map(function (url) {
        return cache.add(url).catch(function () {});
      }));
    }).then(function () {
      return self.skipWaiting();
    })
  );
});

self.addEventListener('activate', function (e) {
  e.waitUntil(
    caches.keys().then(function (keys) {
      return Promise.all(keys.map(function (k) {
        return k === CACHE ? null : caches.delete(k);
      }));
    }).then(function () {
      return self.clients.claim();
    })
  );
});

self.addEventListener('fetch', function (e) {
  var req = e.request;

  if (req.method !== 'GET') return;

  var url = new URL(req.url);
  if (url.origin !== self.location.origin) return;   /* CDN fonts/icons: leave alone */

  /* Meniul și valorile nutriționale (data/*.json) se schimbă des și nu au
     versiune în adresă: întâi rețeaua, iar offline varianta salvată. */
  if (/\/data\/[^/]+\.json$/.test(url.pathname)) {
    e.respondWith(
      fetch(req).then(function (res) {
        var copy = res.clone();
        caches.open(CACHE).then(function (c) { c.put(req, copy); });
        return res;
      }).catch(function () {
        return caches.match(req);
      })
    );
    return;
  }

  /* Navigations go network-first: a stale page is worse than a slow one, and
     the cache is the fallback when offline. */
  if (req.mode === 'navigate') {
    e.respondWith(
      fetch(req).then(function (res) {
        var copy = res.clone();
        caches.open(CACHE).then(function (c) { c.put(req, copy); });
        return res;
      }).catch(function () {
        return caches.match(req).then(function (hit) {
          return hit || caches.match(/\/en\/[^/]*$/.test(url.pathname) ? 'en/index.html' : 'index.html');
        });
      })
    );
    return;
  }

  /* Everything else is cache-first: CSS, JS and images are versioned or
     stable, so serving them instantly matters more than freshness. */
  e.respondWith(
    caches.match(req).then(function (hit) {
      if (hit) return hit;
      return fetch(req).then(function (res) {
        /* Opaque and error responses are not worth storing */
        if (!res || res.status !== 200 || res.type !== 'basic') return res;
        var copy = res.clone();
        caches.open(CACHE).then(function (c) { c.put(req, copy); });
        return res;
      });
    })
  );
});
