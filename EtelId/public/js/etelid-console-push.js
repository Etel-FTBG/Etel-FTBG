/* Etel-ID Admin Console - phone alerts card on the Notifications page.
   Loaded after etelid-console-inbox.js and before etelid-console.js; it adds itself to window.EtelConsoleExt.
   Turn on: ask the browser for permission, start the service worker (served by the server as etelid_sw), subscribe, tell the server. The server then
   sends an empty push when something critical or important is new; the worker asks the server what to show. */
(function () {
'use strict';
var prev = window.EtelConsoleExt;
window.EtelConsoleExt = function (K) {
  if (prev) prev(K);
  var VIEWS = K.VIEWS, esc = K.esc, api = K.api, toast = K.toast, err = K.err, C = K.C, VIEW = K.view(), $ = function (id) { return document.getElementById(id); };
  var origNt = VIEWS.notifications;
  if (!origNt) return;
  var st = document.createElement('style');
  st.textContent = '.nt-push{padding:10px 0 12px;border-bottom:1px solid var(--line);margin-bottom:6px}.nt-push .desc{margin:4px 0 8px}';
  document.head.appendChild(st);

  function supported() { return !!(navigator.serviceWorker && window.PushManager && window.Notification); }
  function keyBytes(b64) {
    var s = (b64 + '===='.slice(b64.length % 4 || 4)).replace(/-/g, '+').replace(/_/g, '/'), raw = atob(s), out = new Uint8Array(raw.length);
    for (var i = 0; i < raw.length; i++) out[i] = raw.charCodeAt(i);
    return out;
  }
  function swUrl() { return C.ajax + (C.ajax.indexOf('?') < 0 ? '?' : '&') + 'action=etelid_sw'; }
  function current() {
    return navigator.serviceWorker.getRegistration('/').then(function (reg) { return reg && reg.pushManager ? reg.pushManager.getSubscription() : null; });
  }

  function draw(box, state, msg) {
    var h = '<div class="nt-push"><b>&#128241; Phone alerts</b> ';
    if (state === 'nosupport') h += '<div class="desc">This browser cannot get phone alerts. On an iPhone, add the portal to the home screen first (Share, then Add to Home Screen) and open it from there.</div>';
    else if (state === 'blocked') h += '<div class="desc">Alerts are blocked for this site. Allow notifications in the browser settings, then come back here.</div>';
    else if (state === 'on') h += '<div class="desc">Phone alerts are ON for this phone. You get a buzz for critical and important items your role may see.</div><div class="ec-actions"><button type="button" class="btn btn-outline btn-sm" id="np-test">Send a test alert</button> <button type="button" class="btn btn-outline btn-sm" id="np-off">Turn off</button></div>';
    else h += '<div class="desc">Get a buzz on this phone for critical and important items, even when the console is closed.</div><div class="ec-actions"><button type="button" class="btn btn-primary btn-sm" id="np-on">Turn on phone alerts</button></div>';
    if (msg) h += '<div class="desc" id="np-msg">' + esc(msg) + '</div>';
    box.innerHTML = h + '</div>';
    var on = $('np-on'), off = $('np-off'), test = $('np-test');
    if (on) on.addEventListener('click', function () { turnOn(box); });
    if (off) off.addEventListener('click', function () { turnOff(box); });
    if (test) test.addEventListener('click', function () {
      api('etelid_push_test', {}).then(function (r) { if (r.success) toast(r.data.reached > 0 ? 'Test alert sent' : 'No phone could be reached', r.data.reached <= 0); else toast(err(r), true); });
    });
  }

  function refresh(box) {
    if (!supported()) { draw(box, 'nosupport'); return; }
    if (Notification.permission === 'denied') { draw(box, 'blocked'); return; }
    current().then(function (sub) { draw(box, sub && Notification.permission === 'granted' ? 'on' : 'off'); }, function () { draw(box, 'off'); });
  }

  function turnOn(box) {
    var btn = $('np-on'); if (btn) btn.disabled = true;
    Notification.requestPermission().then(function (p) {
      if (p !== 'granted') { draw(box, p === 'denied' ? 'blocked' : 'off', p === 'denied' ? '' : 'Not allowed. Tap again and choose Allow.'); return null; }
      return api('etelid_push_key', {}).then(function (r) {
        if (!r.success) { draw(box, 'off', err(r)); return null; }
        return navigator.serviceWorker.register(swUrl(), { scope: '/' }).then(function () { return navigator.serviceWorker.ready; }).then(function (reg) {
          return reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: keyBytes(r.data.key) });
        }).then(function (sub) {
          return api('etelid_push_subscribe', { endpoint: sub.endpoint }).then(function (s) {
            if (s.success) { toast('Phone alerts are on'); draw(box, 'on'); } else { sub.unsubscribe(); draw(box, 'off', err(s)); }
          });
        });
      });
    }).catch(function (e) { draw(box, 'off', 'Could not turn on phone alerts: ' + ((e && e.message) || 'unknown error')); });
  }

  function turnOff(box) {
    current().then(function (sub) {
      if (!sub) { draw(box, 'off'); return; }
      var ep = sub.endpoint;
      return sub.unsubscribe().then(function () { return api('etelid_push_unsubscribe', { endpoint: ep }); }).then(function () { toast('Phone alerts are off'); draw(box, 'off'); });
    }).catch(function () { draw(box, 'off'); });
  }

  VIEWS.notifications = function () {
    origNt();
    var card = VIEW.querySelector('.ec-card');
    if (!card || $('nt-push')) return;
    var box = document.createElement('div'); box.id = 'nt-push';
    card.insertBefore(box, card.children[2] || null);
    refresh(box);
  };
  /* a tap on an alert while the console is open: show the Notifications page */
  window.addEventListener('hashchange', function () { var h = (location.hash || '').replace('#', ''); if (h && VIEWS[h]) K.show(h); });
};
})();
