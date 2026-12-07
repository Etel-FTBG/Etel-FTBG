/* Etel Gebeya admin - service worker for phone alerts. Plain ASCII.
   The server sends an EMPTY push. This asks the server what to show, using the per-phone alert key saved
   by the page in IndexedDB (never the admin session token). Scope: this folder. */
self.addEventListener('install', function () { self.skipWaiting(); });
self.addEventListener('activate', function (e) { e.waitUntil(self.clients.claim()); });

function getAk() {
  return new Promise(function (resolve) {
    try {
      var rq = indexedDB.open('eg-push', 1);
      rq.onupgradeneeded = function () { rq.result.createObjectStore('kv'); };
      rq.onerror = function () { resolve(''); };
      rq.onsuccess = function () {
        try {
          var g = rq.result.transaction('kv', 'readonly').objectStore('kv').get('ak');
          g.onsuccess = function () { resolve(g.result || ''); };
          g.onerror = function () { resolve(''); };
        } catch (x) { resolve(''); }
      };
    } catch (x) { resolve(''); }
  });
}

self.addEventListener('push', function (e) {
  var generic = { title: 'Etel Gebeya', body: 'Open the admin to see what needs you.' };
  e.waitUntil(
    getAk().then(function (ak) {
      if (!ak) return generic;
      return fetch('api/admin.php?action=push_latest', { method: 'POST', cache: 'no-store', headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, body: 'ak=' + encodeURIComponent(ak) })
        .then(function (r) { return r.json(); })
        .then(function (j) { return j && j.ok && j.data ? j.data : generic; });
    }).catch(function () { return generic; }).then(function (d) {
      return self.registration.showNotification(d.title || generic.title, {
        body: d.body || generic.body, icon: 'public/icon-192.png', badge: 'public/icon-96.png', tag: 'eg-alerts', renotify: true
      });
    })
  );
});

self.addEventListener('notificationclick', function (e) {
  e.notification.close();
  var url = new URL('admin.html#notifications', self.registration.scope).href;
  e.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(function (list) {
    for (var i = 0; i < list.length; i++) {
      if (list[i].url.indexOf('admin') >= 0 && 'focus' in list[i]) { try { list[i].navigate(url); } catch (x) {} return list[i].focus(); }
    }
    return self.clients.openWindow ? self.clients.openWindow(url) : null;
  }));
});
