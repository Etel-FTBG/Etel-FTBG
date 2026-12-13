/* ETEL Ride R4: "No driver near you" (Phase 2, approved picture 3). Additive layer on Book step 2 (after ride-choose.js).
   When EVERY vehicle type has no driver online (the chips carry vtype-chip-disabled, set by loadVehicleTypeChips from the server's
   driver_availability) the rider is not offered a request nobody can take: a warm banner says so, the three vehicle rows stay (grey,
   "No driver now", prices stay so the rider can plan), "Book for later" becomes the one gold button (it clicks the old
   #etel-schedule-btn), and "Check again" asks the server again. The moment a driver shows up the normal step 2 returns.
   An empty or failed vehicle list is NOT "no driver": the normal screen stays. Sets html[data-r4="none"]; the look is css/ride-nodriver.css.
   v2 (Phase 2 R5): "Notify me when a driver is free" (picture 3) is the one gold button; "Book for later" is outlined under it. Tap = ask for
   notification permission, subscribe this phone to push, then ride_notify_me (server keeps ONE request for 2 hours and pushes when a driver
   goes online near the pickup). The screen then says "We will tell you" with Cancel. No push on this phone = it says so honestly (nothing saved). */
(function () {
'use strict';
if (window.__etelRideNoDriver) return;
window.__etelRideNoDriver = true;
var T = {
  en: { title: 'No driver near you right now', body: 'Prices stay the same so you can plan. Book for later, or check again in a moment.', again: 'Check again', checking: 'Checking...', still: 'Still no driver near you. This screen checks again every 20 seconds.', back: 'A driver is online now. Updating the screen...', fail: 'Could not check. Check your connection and try again.', notify: 'Notify me when a driver is free', saving: 'Saving...', waitT: 'We will tell you when a driver is free', waitB: 'We wait for 2 hours. You get a notification, even if the app is closed.', cancel: 'Cancel', nopush: 'This phone cannot get alerts here. Please use Book for later.', blocked: 'Notifications are blocked. Turn them on in your phone settings, then try again.', offline: 'You are offline. Connect and try again.', nfail: 'Could not save. Try again.', busy: 'You already have a trip.' },
  am: { title: 'አሁን በአቅራቢያዎ ሾፌር የለም', body: 'ዋጋው አይቀየርም፣ ስለዚህ ማቀድ ይችላሉ። በኋላ ይዘዙ፣ ወይም ትንሽ ቆይተው እንደገና ይፈትሹ።', again: 'እንደገና ይፈትሹ', checking: 'በመፈተሽ ላይ...', still: 'አሁንም በአቅራቢያዎ ሾፌር የለም። ይህ ገጽ በየ20 ሰከንዱ እንደገና ይፈትሻል።', back: 'አሁን ሾፌር በመስመር ላይ አለ። ገጹ እየተዘመነ ነው...', fail: 'መፈተሽ አልተቻለም። ግንኙነትዎን ያረጋግጡና እንደገና ይሞክሩ።', notify: 'ሾፌር ሲገኝ አሳውቁኝ', saving: 'በማስቀመጥ ላይ...', waitT: 'ሾፌር ሲገኝ እናሳውቆታለን', waitB: 'ለ2 ሰዓት እንጠብቃለን። መተግበሪያው ቢዘጋም ማሳወቂያ ይደርስዎታል።', cancel: 'ሰርዝ', nopush: 'ይህ ስልክ እዚህ ማሳወቂያ መቀበል አይችልም። እባክዎ በኋላ ይዘዙን ይጠቀሙ።', blocked: 'ማሳወቂያዎች ታግደዋል። በስልክዎ ቅንብር ውስጥ ያብሩና እንደገና ይሞክሩ።', offline: 'ከመስመር ውጭ ነዎት። ከተገናኙ በኋላ እንደገና ይሞክሩ።', nfail: 'ማስቀመጥ አልተቻለም። እንደገና ይሞክሩ።', busy: 'አስቀድሞ ጉዞ አለዎት።' }
};
function lang() { try { return localStorage.getItem('etel_lang') === 'am' ? 'am' : 'en'; } catch (e) { return 'en'; } }
function tx(k) { var v = (T[lang()] || T.en)[k]; return v ? v : T.en[k]; }
function esc(s) { return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'); }
function ic(n) { return '<svg viewBox="0 0 24 24" aria-hidden="true"><use href="../img/etel-icons.svg#i-' + n + '"/></svg>'; }
function view() { return document.getElementById('view-book'); }
var checking = false, msgKey = '', tick = 0;
function base() { return (window.ETEL && ETEL.api) ? ETEL.api : '/delivery/api/boot.php'; }
function token() { try { return (window.Auth && Auth.getToken) ? Auth.getToken() : (localStorage.getItem('etel_token') || ''); } catch (e) { return ''; } }
function post(action, body) {
  var b = body || {}; b.action = action;
  var h = { 'Content-Type': 'application/json' }, t = token(); if (t) h.Authorization = 'Bearer ' + t;
  return fetch(base(), { method: 'POST', headers: h, body: JSON.stringify(b) }).then(function (r) { return r.json().then(function (d) { return { code: r.status, d: d }; }); });
}
function key64(b) { var pad = '='.repeat((4 - b.length % 4) % 4), s = (b + pad).replace(/-/g, '+').replace(/_/g, '/'), raw = window.atob(s), o = new Uint8Array(raw.length), i; for (i = 0; i < raw.length; i++) o[i] = raw.charCodeAt(i); return o; }
/* Real push set-up for this phone. Resolves 'ok', 'unsupported', 'blocked' or 'fail'. The page test replaces window.EtelNotifyPush.ensure. */
window.EtelNotifyPush = { ensure: function () {
  if (!('serviceWorker' in navigator) || !('PushManager' in window) || !('Notification' in window)) return Promise.resolve('unsupported');
  if (Notification.permission === 'denied') return Promise.resolve('blocked');
  var ask = Notification.permission === 'granted' ? Promise.resolve('granted') : Notification.requestPermission();
  return Promise.resolve(ask).then(function (p) {
    if (p !== 'granted') return 'blocked';
    return navigator.serviceWorker.ready.then(function (reg) {
      return reg.pushManager.getSubscription().then(function (ex) {
        if (ex) return ex;
        return fetch(base() + '?action=get_vapid_public_key').then(function (r) { return r.json(); }).then(function (res) {
          if (!res || !res.success || !res.data || !res.data.publicKey) throw new Error('no key');
          return reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: key64(res.data.publicKey) });
        });
      });
    }).then(function (sub) { return post('save_push_subscription', { subscription: sub.toJSON() }); })
      .then(function (r) { return r.d && r.d.success ? 'ok' : 'fail'; });
  }).catch(function () { return 'fail'; });
} };
var nWait = null, nBusy = false, nKey = '', nAsked = false;


function on2() { var v = view(); return !!v && v.getAttribute('data-step') === '2' && getComputedStyle(v).display !== 'none'; }
function allDown() {
  var chips = document.querySelectorAll('#vtype-row .vtype-chip');
  if (!chips.length) return false;
  for (var i = 0; i < chips.length; i++) { if (!chips[i].classList.contains('vtype-chip-disabled')) return false; }
  return true;
}
function parts() {
  var row = document.getElementById('vtype-row'), sch = document.getElementById('etel-schedule-btn');
  if (!row || !row.parentNode) return null;
  var ban = document.getElementById('r4-none');
  if (!ban) {
    ban = document.createElement('div'); ban.id = 'r4-none'; ban.className = 'r4-none'; ban.setAttribute('role', 'status'); ban.setAttribute('data-no-i18n', '1');
    row.parentNode.insertBefore(ban, row);
  }
  var again = document.getElementById('r4-again');
  if (!again) {
    again = document.createElement('button'); again.type = 'button'; again.id = 'r4-again'; again.className = 'r4-again'; again.setAttribute('data-no-i18n', '1');
    var after = sch || row;
    after.parentNode.insertBefore(again, after.nextSibling);
    again.addEventListener('click', function () {
      if (checking) return;
      checking = true; msgKey = ''; paint();
      var done = function (k) { checking = false; msgKey = k; paint(); };
      try {
        if (!window.EtelVehicleInfo) { done('fail'); return; }
        window.EtelVehicleInfo.check().then(function (r) { done(!r || !r.answered ? 'fail' : (r.any ? 'back' : 'still')); }, function () { done('fail'); });
      } catch (e) { done('fail'); }
    });
    var msg = document.createElement('div'); msg.id = 'r4-msg'; msg.className = 'r4-msg'; msg.setAttribute('role', 'status'); msg.setAttribute('aria-live', 'polite'); msg.setAttribute('data-no-i18n', '1');
    again.parentNode.insertBefore(msg, again.nextSibling);
  }
  var nb = document.getElementById('r4-notify');
  if (!nb) {
    nb = document.createElement('button'); nb.type = 'button'; nb.id = 'r4-notify'; nb.className = 'r4-notify'; nb.setAttribute('data-no-i18n', '1');
    var ref = sch || again;
    ref.parentNode.insertBefore(nb, ref);
    nb.addEventListener('click', askNotify);
    var wt = document.createElement('div'); wt.id = 'r4-wait'; wt.className = 'r4-wait'; wt.setAttribute('role', 'status'); wt.setAttribute('data-no-i18n', '1');
    ref.parentNode.insertBefore(wt, ref);
    var nm = document.createElement('div'); nm.id = 'r4-nmsg'; nm.className = 'r4-nmsg'; nm.setAttribute('role', 'status'); nm.setAttribute('aria-live', 'polite'); nm.setAttribute('data-no-i18n', '1');
    ref.parentNode.insertBefore(nm, ref);
  }
  return { ban: ban, again: again, nb: nb };
}
function askNotify() {
  if (nBusy) return;
  nKey = ''; 
  if (navigator.onLine === false) { nKey = 'offline'; paint(); return; }
  nBusy = true; paint();
  var done = function (k) { nBusy = false; nKey = k || ''; paint(); };
  var E = window.EtelNotifyPush;
  Promise.resolve(E && E.ensure ? E.ensure() : 'unsupported').then(function (r) {
    if (r === 'unsupported') return done('nopush');
    if (r === 'blocked') return done('blocked');
    if (r !== 'ok') return done('nfail');
    var rd = window.RIDE || {}, ll = rd.pickupLatLng || {};
    return post('ride_notify_me', { pickup_lat: ll.lat, pickup_lng: ll.lng, lang: lang() }).then(function (x) {
      if (x.d && x.d.success) { nWait = true; return done(''); }
      done(x.code === 409 ? 'busy' : 'nfail');
    });
  }).catch(function () { done('nfail'); });
}
function cancelNotify() {
  if (nBusy) return;
  nBusy = true; paint();
  post('ride_notify_cancel', {}).then(function (x) { nBusy = false; if (x.d && x.d.success) { nWait = false; nKey = ''; } else nKey = 'nfail'; paint(); }, function () { nBusy = false; nKey = 'nfail'; paint(); });
}
function askStatus() {
  nAsked = true;
  post('ride_notify_status', {}).then(function (x) { if (x.d && x.d.success && x.d.data) { nWait = !!x.d.data.waiting; paint(); } }, function () { nAsked = false; });
}
function paint() {
  var h = document.documentElement, now = on2() && allDown();
  if (now) {
    var p = parts(); if (!p) return;
    if (h.getAttribute('data-r4') !== 'none') h.setAttribute('data-r4', 'none');
    var k = lang();
    if (p.ban.getAttribute('data-k') !== k) {
      p.ban.innerHTML = '<span class="r4-i">' + ic('clock') + '</span><span class="r4-x"><b class="r4-t">' + esc(tx('title')) + '</b><span class="r4-b">' + esc(tx('body')) + '</span></span>';
      p.ban.setAttribute('data-k', k);
    }
    var a = checking ? tx('checking') : tx('again');
    if (p.again.textContent !== a) p.again.textContent = a;
    if (p.again.disabled !== checking) p.again.disabled = checking;
    var m = document.getElementById('r4-msg'), mt = msgKey ? tx(msgKey) : '';
    if (m && m.textContent !== mt) m.textContent = mt;
    if (!nAsked) askStatus();
    var wt = document.getElementById('r4-wait'), nm = document.getElementById('r4-nmsg'), nbt = nBusy && !nWait ? tx('saving') : tx('notify');
    var nbh = ic('bell') + '<span>' + esc(nbt) + '</span>';
    if (p.nb.getAttribute('data-h') !== nbh) { p.nb.innerHTML = nbh; p.nb.setAttribute('data-h', nbh); }
    if (p.nb.disabled !== nBusy) p.nb.disabled = nBusy;
    var hide = nWait === true; if (p.nb.hidden !== hide) p.nb.hidden = hide;
    if (wt) {
      var wh = nWait !== true, wsig = k + (nBusy ? 'b' : '');
      if (wt.hidden !== wh) wt.hidden = wh;
      if (!wh && wt.getAttribute('data-k') !== wsig) {
        wt.innerHTML = '<span class="r4-wi">' + ic('check') + '</span><span class="r4-x"><b class="r4-t">' + esc(tx('waitT')) + '</b><span class="r4-b">' + esc(tx('waitB')) + '</span></span><button type="button" class="r4-wc" id="r4-cancel"' + (nBusy ? ' disabled' : '') + '>' + esc(tx('cancel')) + '</button>';
        wt.setAttribute('data-k', wsig);
        var cb = document.getElementById('r4-cancel'); if (cb) cb.addEventListener('click', cancelNotify);
      }
    }
    var nt = nKey ? tx(nKey) : '';
    if (nm && nm.textContent !== nt) nm.textContent = nt;
  } else {
    if (h.getAttribute('data-r4')) h.removeAttribute('data-r4');
    checking = false; msgKey = ''; nAsked = false; nWait = null; nKey = ''; nBusy = false;
  }
}
function later() { window.clearTimeout(tick); tick = window.setTimeout(paint, 80); }
function start() {
  paint();
  var v = view(); if (!v) return;
  new MutationObserver(later).observe(v, { childList: true, subtree: true, attributes: true, attributeFilter: ['data-step', 'class', 'style'] });
  window.setInterval(function () { if (on2() || document.documentElement.getAttribute('data-r4')) paint(); }, 800);   // the chips are redrawn by other scripts: look again while this screen is open
  window.addEventListener('etel:lang', function () { window.setTimeout(function () { var b = document.getElementById('r4-none'); if (b) b.removeAttribute('data-k'); paint(); }, 150); });
}
function boot() {
  var n = 0, iv = window.setInterval(function () {
    if ((document.getElementById('view-book') && document.getElementById('vtype-row')) || ++n > 60) { window.clearInterval(iv); start(); }
  }, 250);
}
if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot); else boot();
})();
