/* Etel Gebeya admin - "Phone alerts" card on the Notifications page. Plain ASCII.
   Turn on: ask for permission, start admin-sw.js, subscribe, tell the server (it returns this phone's alert key),
   keep the alert key in IndexedDB for the worker. The session token is never given to the worker. */
(function () {
  function e(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]; }); }
  function supported() { return !!(navigator.serviceWorker && window.PushManager && window.Notification); }
  function keyBytes(b64) {
    var s = (b64 + '===='.slice(b64.length % 4 || 4)).replace(/-/g, '+').replace(/_/g, '/'), raw = atob(s), out = new Uint8Array(raw.length);
    for (var i = 0; i < raw.length; i++) out[i] = raw.charCodeAt(i);
    return out;
  }
  function idb(fn) {
    return new Promise(function (resolve, reject) {
      var rq = indexedDB.open('eg-push', 1);
      rq.onupgradeneeded = function () { rq.result.createObjectStore('kv'); };
      rq.onerror = function () { reject(rq.error); };
      rq.onsuccess = function () { var st = rq.result.transaction('kv', 'readwrite').objectStore('kv'); var r = fn(st); r.onsuccess = function () { resolve(r.result); }; r.onerror = function () { reject(r.error); }; };
    });
  }
  function current() { return navigator.serviceWorker.getRegistration().then(function (reg) { return reg && reg.pushManager ? reg.pushManager.getSubscription() : null; }); }
  function post(a, p) { return api(a, p || {}, 'POST'); }

  function draw(box, state, msg) {
    var h = '<div style="padding:.8rem;border-bottom:1px solid #eee"><b>Phone alerts</b> ';
    if (state === 'nosupport') h += '<div style="margin:.3rem 0">This browser cannot get phone alerts. On an iPhone, add the admin to the home screen first (Share, then Add to Home Screen) and open it from there.</div>';
    else if (state === 'blocked') h += '<div style="margin:.3rem 0">Alerts are blocked for this site. Allow notifications in the browser settings, then come back here.</div>';
    else if (state === 'on') h += '<div style="margin:.3rem 0">Phone alerts are ON for this phone: you get a buzz for critical items and for new payout or seller requests.</div><button class="btn btn-secondary" id="ph-test">Send a test alert</button> <button class="btn btn-secondary" id="ph-off">Turn off</button>';
    else h += '<div style="margin:.3rem 0">Get a buzz on this phone, even when the admin is closed.</div><button class="btn btn-primary" id="ph-on">Turn on phone alerts</button>';
    if (msg) h += '<div style="margin:.4rem 0;opacity:.85" id="ph-msg">' + e(msg) + '</div>';
    box.innerHTML = h + '</div>';
    var on = box.querySelector('#ph-on'), off = box.querySelector('#ph-off'), test = box.querySelector('#ph-test');
    if (on) on.onclick = function () { turnOn(box); };
    if (off) off.onclick = function () { turnOff(box); };
    if (test) test.onclick = function () {
      post('push_test').then(function (r) { draw(box, 'on', r.ok ? (r.data.reached > 0 ? 'Test alert sent.' : 'No phone could be reached' + (r.data.why ? ' (' + r.data.why + ').' : '.')) : (r.error || 'Failed')); });
    };
  }
  function refresh(box) {
    if (!supported()) { draw(box, 'nosupport'); return; }
    if (Notification.permission === 'denied') { draw(box, 'blocked'); return; }
    current().then(function (sub) { draw(box, sub && Notification.permission === 'granted' ? 'on' : 'off'); }, function () { draw(box, 'off'); });
  }
  function turnOn(box) {
    Notification.requestPermission().then(function (p) {
      if (p !== 'granted') { draw(box, p === 'denied' ? 'blocked' : 'off', p === 'denied' ? '' : 'Not allowed. Tap again and choose Allow.'); return null; }
      return post('push_key').then(function (r) {
        if (!r.ok) { draw(box, 'off', r.error || 'Failed'); return null; }
        return navigator.serviceWorker.register('admin-sw.js').then(function () { return navigator.serviceWorker.ready; })
          .then(function (reg) { return reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: keyBytes(r.data.key) }); })
          .then(function (sub) {
            return post('push_subscribe', { endpoint: sub.endpoint }).then(function (s) {
              if (!s.ok) { sub.unsubscribe(); draw(box, 'off', s.error || 'Failed'); return; }
              return idb(function (st) { return st.put(s.data.ak, 'ak'); }).then(function () { draw(box, 'on', 'Phone alerts are on.'); });
            });
          });
      });
    }).catch(function (x) { draw(box, 'off', 'Could not turn on phone alerts: ' + ((x && x.message) || 'unknown error')); });
  }
  function turnOff(box) {
    current().then(function (sub) {
      if (!sub) { draw(box, 'off'); return; }
      var ep = sub.endpoint;
      return sub.unsubscribe().then(function () { return post('push_unsubscribe', { endpoint: ep }); }).then(function () { return idb(function (st) { return st.delete('ak'); }); }).then(function () { draw(box, 'off', 'Phone alerts are off.'); });
    }).catch(function () { draw(box, 'off'); });
  }

  window.egPushCard = function () {
    var root = document.getElementById('notif-root');
    if (!root) return;
    var box = document.getElementById('eg-push-box');
    if (!box) { box = document.createElement('div'); box.id = 'eg-push-box'; root.parentNode.insertBefore(box, root); }
    refresh(box);
  };
  // a tap on an alert opens admin.html#notifications
  function fromHash() {
    if (location.hash !== '#notifications') return;
    var nav = document.querySelector('.nav-item[data-panel="notifications"]');
    if (nav && typeof switchPanel === 'function' && document.getElementById('app') && document.getElementById('app').style.display !== 'none') switchPanel('notifications', nav);
  }
  window.addEventListener('hashchange', fromHash);
  setTimeout(fromHash, 1200);
  // draw the card each time the Notifications page opens
  var prev = window.loadNotifPanel;
  if (typeof prev === 'function') window.loadNotifPanel = function () { prev(); window.egPushCard(); };
})();
