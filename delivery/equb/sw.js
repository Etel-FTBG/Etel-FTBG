/* ETEL Equb service worker. Scope: /delivery/equb/ only (it lives in this folder, so it never touches any other Etel app).
   Keeps the page shell and icons on the phone so the app opens without internet (a Trusted Web Activity needs this to avoid a blank screen).
   API calls (/api/) are NEVER cached: money, balances and status always come from the server.
   Bump CACHE whenever the SHELL list changes. */
var CACHE = 'etel-equb-v1';
var SHELL = ['./', 'index.html', '../css/equb-light.css?v=1', 'equb-signin.css?v=1', 'equb-signin.js?v=1', '../icons/equb-icon-96.png', '../icons/equb-icon-192.png', '../icons/equb-icon-512.png', '../icons/equb-apple-touch-icon.png'];
self.addEventListener('install', function (e) {
  e.waitUntil(caches.open(CACHE).then(function (c) { return Promise.all(SHELL.map(function (u) { return c.add(new Request(u, { cache: 'reload' })).catch(function () { /* one missing file must not block install */ }); })); }).then(function () { return self.skipWaiting(); }));
});
self.addEventListener('activate', function (e) {
  e.waitUntil(caches.keys().then(function (ks) { return Promise.all(ks.filter(function (k) { return k.indexOf('etel-equb-') === 0 && k !== CACHE; }).map(function (k) { return caches.delete(k); })); }).then(function () { return self.clients.claim(); }));
});
self.addEventListener('fetch', function (e) {
  var r = e.request, u = new URL(r.url);
  if (r.method !== 'GET' || u.origin !== location.origin || u.pathname.indexOf('/api/') !== -1) return;     // network only
  if (r.mode === 'navigate') {
    e.respondWith(fetch(r).then(function (res) { var cp = res.clone(); caches.open(CACHE).then(function (c) { c.put('index.html', cp); }); return res; }).catch(function () { return caches.match('index.html'); }));
    return;
  }
  e.respondWith(caches.match(r).then(function (hit) {
    var net = fetch(r).then(function (res) { if (res && res.ok) { var cp = res.clone(); caches.open(CACHE).then(function (c) { c.put(r, cp); }); } return res; }).catch(function () { return hit; });
    return hit || net;
  }));
});
