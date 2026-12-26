/* ETEL Courier K8 - History and no signal (Phase 2, screen 11). No server change. Phones only.
   History: title, then the past deliveries by day (Today, Yesterday, dates): "<shop> to <drop-off>", time and how it was paid, and what you earned.
   The data is the same courier_get_my_orders list the old History used (it is copied when the app loads it, so nothing is asked twice).
   No signal: the offline kit's own bar (#eof-bar: saved list time, N waiting to send, Send now, Discard) is the real thing; on History it moves to the top of the list,
   on other tabs it sits above the tab bar. Words are translated here, the buttons are the real ones. Amharic is a DRAFT until a native speaker checks it. */
(function () {
  'use strict';
  var SPRITE = (function () {
    var s = document.querySelector('script[src*="courier-k8.js"]');
    return ((s && s.getAttribute('src')) || '../js/courier-k8.js').replace(/js\/courier-k8\.js.*$/, 'img/etel-icons.svg');
  })();
  var AM = { 'min': '\u12f0\u1242\u1243', 'Try again': '\u12a5\u1295\u12f0\u1308\u1293 \u12ed\u121e\u12ad\u1229', 'History': '\u1273\u122a\u12ad', 'Today': '\u12db\u122c', 'Yesterday': '\u1275\u1293\u1295\u1275', 'No completed deliveries yet': '\u12a5\u1235\u12ab\u1201\u1295 \u12e8\u1270\u1320\u1293\u1240\u1240 \u121b\u12f5\u1228\u1235 \u12e8\u1208\u121d', 'paid by app': '\u1260\u1218\u1270\u130d\u1260\u122a\u12eb \u12e8\u1270\u12a8\u1348\u1208', 'cash': '\u1325\u122c \u1308\u1295\u12d8\u1265', 'Package': '\u12a5\u123d\u130d', 'Last {n} deliveries': '\u12e8\u1218\u1328\u1228\u123b\u12ce\u1279 {n} \u121b\u12f5\u1228\u1236\u127d', 'earned': '\u12e8\u1270\u1308\u1298', 'Could not load your history.': '\u1273\u122a\u12ad\u12ce\u1295 \u1218\u132b\u1295 \u12a0\u120d\u1270\u127b\u1208\u121d\u1362' }, TR = { 'No connection.': '\u130d\u1295\u1299\u1290\u1275 \u12e8\u1208\u121d\u1362', 'Showing saved orders from': '\u12e8\u1270\u1240\u1218\u1321 \u1275\u12d5\u12db\u12de\u127d \u12e8\u1270\u1240\u1218\u1321\u1260\u1275 \u1230\u12d3\u1275\u1366', 'waiting to send': '\u1208\u1218\u120b\u12ad \u1260\u1218\u1320\u1260\u1245 \u120b\u12ed', 'Your work is saved on this phone.': '\u1225\u122b\u12ce \u1260\u12da\u1205 \u1235\u120d\u12ad \u120b\u12ed \u1270\u1240\u121d\u1327\u120d\u1362', 'Send now': '\u12a0\u1201\u1295 \u120b\u12ad', 'Discard': '\u1230\u122d\u12dd', 'Picked up': '\u1270\u12c8\u1235\u12f7\u120d', 'In transit': '\u1260\u1218\u1295\u1308\u12f5 \u120b\u12ed', 'Delivered': '\u12f0\u122d\u1237\u120d' };
  function lang() { try { return (localStorage.getItem('etel_lang') || 'en').indexOf('am') === 0 ? 'am' : 'en'; } catch (e) { return 'en'; } }
  function T(s) { return lang() === 'am' && AM[s] ? AM[s] : s; }
  function esc(s) { return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'); }
  function ic(n) { return '<svg viewBox="0 0 24 24" aria-hidden="true"><use href="' + SPRITE + '#i-' + n + '"/></svg>'; }
  function $(id) { return document.getElementById(id); }
  function q(s) { return document.querySelector(s); }
  function money(n) { return (parseFloat(n) || 0).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 }); }
  function p2(n) { return ('0' + n).slice(-2); }
  function ymd(d) { return d.getFullYear() + '-' + p2(d.getMonth() + 1) + '-' + p2(d.getDate()); }
  var ORDERS = null;   // the last delivered list the app loaded

  /* ---- copy the delivered list when the app loads it ---- */
  function wrapApi() {
    var f = window.apiGet;
    if (typeof f !== 'function' || f.__k8) return;
    var w = function (action, params) {
      var r = f.apply(this, arguments);
      try {
        if (action === 'courier_get_my_orders' && params && params.status === 'delivered' && r && r.then) {
          return r.then(function (res) { try { if (res && res.success && res.data) ORDERS = res.data.orders || []; else ORDERS = 'err'; } catch (e) { ORDERS = 'err'; } return res; }, function (err) { ORDERS = 'err'; throw err; });
        }
      } catch (e) { /* the old History still renders */ }
      return r;
    };
    w.__k8 = true; window.apiGet = w;
  }

  /* ---- the list ---- */
  function when(o) { var s = o.delivered_at || o.placed_at || ''; var d = new Date(String(s).replace(' ', 'T')); return isNaN(d.getTime()) ? null : d; }
  function tripMin(o) {
    var a = o.courier_accepted_at, d = o.delivered_at; if (!a || !d) return 0;
    var m = Math.round((new Date(String(d).replace(' ', 'T')) - new Date(String(a).replace(' ', 'T'))) / 60000);
    return (m >= 1 && m <= 600) ? m : 0;
  }
  function build() {
    var box = $('history-content'); if (!box) return;
    if (!ORDERS) return;
    var sig = ORDERS === 'err' ? 'err' : String(ORDERS.length);
    if (box.querySelector('#k8-list') && box.getAttribute('data-k8src') === sig) return;
    var old = box.querySelector('#k8-list'); if (old) old.remove();
    var list = document.createElement('div'); list.id = 'k8-list';
    if (ORDERS === 'err') { list.innerHTML = '<p class="k8-empty">' + esc(T('Could not load your history.')) + '</p><button type="button" class="k8-link" id="k8-retry"><span>' + esc(T('Try again')) + '</span></button>'; }
    else if (!ORDERS.length) { list.innerHTML = '<p class="k8-empty">' + esc(T('No completed deliveries yet')) + '</p>'; }
    else {
      var today = ymd(new Date()), yest = ymd(new Date(Date.now() - 86400000)), groups = [], gi = {}, total = 0;
      ORDERS.forEach(function (o) {
        var d = when(o), key = d ? ymd(d) : '-', g = gi[key];
        if (!g) { g = gi[key] = { key: key, d: d, rows: [] }; groups.push(g); }
        g.rows.push(o); total += parseFloat(o.delivery_fee != null ? o.delivery_fee : 0) || 0;
      });
      var h = '<p class="k8-sum">' + esc(T('Last {n} deliveries').replace('{n}', ORDERS.length)) + ' \u00b7 ' + esc(T('earned')) + ' <b class="k8-money">ETB ' + esc(money(total)) + '</b></p>';
      groups.forEach(function (g) {
        var title = g.key === today ? T('Today') : g.key === yest ? T('Yesterday') : (g.d ? g.d.toLocaleDateString('en-GB', { day: 'numeric', month: 'short' }) : '-');
        h += '<h3 class="k8-day">' + esc(title) + '</h3>';
        g.rows.forEach(function (o) {
          var pkg = o.order_kind === 'package', from = (pkg ? o.pickup_address : '') || o.sg_business_name || o.from_zone || '-', to = o.to_zone || o.recipient_address || '-';
          var d = when(o), tm = d ? p2(d.getHours()) + ':' + p2(d.getMinutes()) : '', trip = tripMin(o), cash = String(o.payment_method || '').toLowerCase() === 'cash';
          h += '<div class="k8-row"><span class="k8-ok"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg></span><span class="k8-m"><b>' + esc(from) + ' \u2192 ' + esc(to) + (pkg ? ' (' + esc(T('Package')) + ')' : '') + '</b>' +
            '<span>' + esc(tm) + (tm ? ' \u00b7 ' : '') + (trip ? trip + ' ' + esc(T('min')) + ' \u00b7 ' : '') + esc(o.order_code || '') + ' \u00b7 ' + esc(T(cash ? 'cash' : 'paid by app')) + '</span></span><b class="k8-pay">ETB ' + esc(money(o.delivery_fee)) + '</b></div>';
        });
      });
      list.innerHTML = h;
    }
    box.appendChild(list); box.setAttribute('data-k8src', sig);
    var rt = $('k8-retry'); if (rt) rt.addEventListener('click', function () { if (typeof loadHistory === 'function') loadHistory(); });
  }

  /* ---- the no-signal bar ---- */
  function slot() {
    var s = $('k8-slot'); if (s) return s;
    var host = $('history'); if (!host) return null;
    s = document.createElement('div'); s.id = 'k8-slot';
    var h = document.createElement('div'); h.id = 'k8-head'; h.innerHTML = '<h2 data-k8-l="History">History</h2>';
    host.insertBefore(s, host.firstChild); host.insertBefore(h, host.firstChild);
    return s;
  }
  function place() {
    var bar = $('eof-bar'), s = slot(); if (!bar || !s) return;
    var onHist = document.documentElement.getAttribute('data-k1') === 'history';
    if (onHist && bar.parentNode !== s) s.appendChild(bar);
    else if (!onHist && bar.parentNode !== document.body) document.body.appendChild(bar);
  }
  function translate() {
    var bar = $('eof-bar'); if (!bar || lang() !== 'am') return;
    var w = document.createTreeWalker(bar, NodeFilter.SHOW_TEXT, null), n, k;
    while ((n = w.nextNode())) {
      var v = n.nodeValue, o = v;
      for (k in TR) if (v.indexOf(k) >= 0) v = v.split(k).join(TR[k]);
      if (v !== o) n.nodeValue = v;
    }
    var al = bar.querySelectorAll('[aria-label]');
    for (var i = 0; i < al.length; i++) { var a = al[i].getAttribute('aria-label'), b = a; for (k in TR) if (b.indexOf(k) >= 0) b = b.split(k).join(TR[k]); if (b !== a) al[i].setAttribute('aria-label', b); }
  }
  function labels() {
    var l = document.querySelectorAll('[data-k8-l]');
    for (var i = 0; i < l.length; i++) { var k = l[i].getAttribute('data-k8-l'), v = T(k); if (l[i].textContent !== v) l[i].textContent = v; }
  }
  function init() {
    document.documentElement.setAttribute('data-k8', '1');
    var tries = 0, wait = setInterval(function () {
      wrapApi(); slot();
      var box = $('history-content');
      if (box && !box.__k8) { box.__k8 = true; var d = null; new MutationObserver(function () { clearTimeout(d); d = setTimeout(build, 30); }).observe(box, { childList: true }); }
      if ((box && box.__k8 && window.apiGet && window.apiGet.__k8) || ++tries > 80) clearInterval(wait);
    }, 250);
    new MutationObserver(place).observe(document.documentElement, { attributes: true, attributeFilter: ['data-k1'] });
    new MutationObserver(function () { translate(); }).observe(document.body, { childList: true, subtree: true, characterData: true });
    setInterval(function () { wrapApi(); place(); translate(); labels(); build(); }, 1000);
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
})();
