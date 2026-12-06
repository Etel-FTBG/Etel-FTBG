/* Etel-ID service worker: phone alerts for the admin console.
   The server sends an EMPTY push; this asks the server what to show (it knows who the person is by the session cookie), so no alert text travels through
   the push services. Served by EtelID_Push_API::worker with a first line "var EID={ajax,console,icon};". Plain ASCII. */
self.addEventListener('install', function () { self.skipWaiting(); });
self.addEventListener('activate', function (e) { e.waitUntil(self.clients.claim()); });

self.addEventListener('push', function (e) {
  var generic = { title: 'Etel-ID', body: 'Open the console to see what needs you.', url: EID.console };
  e.waitUntil(
    fetch(EID.ajax + '?action=etelid_push_latest', { credentials: 'include', cache: 'no-store' })
      .then(function (r) { return r.json(); })
      .then(function (j) { return j && j.success && j.data ? j.data : generic; })
      .catch(function () { return generic; })
      .then(function (d) {
        return self.registration.showNotification(d.title || generic.title, {
          body: d.body || generic.body, icon: EID.icon, badge: EID.icon, tag: 'etelid-alerts', renotify: true,
          data: { url: (d.url || EID.console) }
        });
      })
  );
});

self.addEventListener('notificationclick', function (e) {
  e.notification.close();
  var base = (e.notification.data && e.notification.data.url) || EID.console;
  var url = base + (base.indexOf('#') < 0 ? '#notifications' : '');
  e.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(function (list) {
    for (var i = 0; i < list.length; i++) {
      if (list[i].url.indexOf('/console') >= 0 && 'focus' in list[i]) { try { list[i].navigate(url); } catch (x) {} return list[i].focus(); }
    }
    return self.clients.openWindow ? self.clients.openWindow(url) : null;
  }));
});
