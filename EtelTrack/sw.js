/* ETEL TRACK - service worker. Makes the app installable and shows a friendly page when there is no network.
   Rule: the network always wins. Nothing from /api/ is ever stored (positions and tokens must be fresh).
   Change CACHE when this file or offline.html changes. */
var CACHE = 'etel-track-v10';
var SHELL = ['offline.html', 'icons/icon-192.png', 'fonts/outfit-400.woff2', 'fonts/outfit-700.woff2'];

self.addEventListener('install', function (e) {
  e.waitUntil(caches.open(CACHE).then(function (c) { return c.addAll(SHELL); }).then(function () { return self.skipWaiting(); }));
});
self.addEventListener('activate', function (e) {
  e.waitUntil(caches.keys().then(function (keys) {
    return Promise.all(keys.filter(function (k) { return k !== CACHE; }).map(function (k) { return caches.delete(k); }));
  }).then(function () { return self.clients.claim(); }));
});
self.addEventListener('fetch', function (e) {
  var req = e.request;
  if (req.method !== 'GET') { return; }
  var url = new URL(req.url);
  if (url.origin !== self.location.origin || url.pathname.indexOf('/api/') >= 0) { return; }   // not ours / never cache the API
  if (req.mode === 'navigate') {
    e.respondWith(fetch(req).catch(function () { return caches.match('offline.html'); }));
  }
});
