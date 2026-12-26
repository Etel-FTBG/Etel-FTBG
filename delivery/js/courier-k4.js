/* ETEL Courier K4 - To the shop and the pickup QR (Phase 2, screens 4 and 5). No server change. Phones only.
   Active tab, an accepted shop order that is waiting for pickup gets: steps strip, "Pick up at <shop>", ONE gold "I am at the shop"
   (it presses the REAL Show Pickup QR button), Open route (the real in-app navigation), Message (order chat) and "Ask the shop to confirm"
   (the REAL Request Pickup Confirmation button). The QR screen becomes a plain full screen with a back button, the QR, the order code and a waiting note.
   Amharic is a DRAFT until a native speaker checks it. */
(function () {
  'use strict';
  var SPRITE = (function () {
    var s = document.querySelector('script[src*="courier-k4.js"]');
    return ((s && s.getAttribute('src')) || '../js/courier-k4.js').replace(/js\/courier-k4\.js.*$/, 'img/etel-icons.svg');
  })();
  var AM = { 'Call shop': '\u1231\u1241\u1295 \u12f0\u12cd\u120d', 'Deliver ': '\u12a0\u12f0\u122d\u1235 ', 'They scan it in their app to confirm delivery': '\u1260\u1218\u1270\u130d\u1260\u122a\u12eb\u1278\u12cd \u12ed\u1243\u1299\u1273\u120d\u1364 \u122d\u12ad\u12ad\u1261 \u12c8\u12f2\u12eb\u12cd \u12ed\u1228\u130b\u1308\u1323\u120d', 'Waiting for the customer to confirm': '\u12f0\u1295\u1260\u129b\u12cd \u12a5\u1235\u12aa\u12eb\u1228\u130b\u130d\u1325 \u1260\u1218\u1320\u1263\u1260\u1245 \u120b\u12ed', 'Ask the customer to confirm in their app': '\u12f0\u1295\u1260\u129b\u12cd \u1260\u1218\u1270\u130d\u1260\u122a\u12eb\u12cd \u12a5\u1295\u12f2\u12eb\u1228\u130b\u130d\u1325 \u12ed\u1320\u12ed\u1241', 'Pick up': '\u1218\u12cd\u1230\u12f5', 'On the way': '\u1260\u1218\u1295\u1308\u12f5', 'Delivered': '\u12f0\u122d\u1237\u120d', 'Pick up at': '\u12a8\u12da\u1205 \u12ed\u12cd\u1230\u12f1\u1366', 'Then deliver to': '\u12a8\u12da\u12eb \u12eb\u12f0\u122d\u1231 \u12c8\u12f0', 'order': '\u1275\u12d5\u12db\u12dd', 'I am at the shop': '\u1231\u1241 \u12f0\u122d\u123b\u1208\u1201', 'Open route': '\u1218\u1295\u1308\u12f5 \u12ad\u1348\u1275', 'Message': '\u1218\u120d\u12a5\u12ad\u1275', 'Ask the shop to confirm in their app': '\u1231\u1241 \u1260\u1218\u1270\u130d\u1260\u122a\u12eb\u12cd \u12a5\u1295\u12f2\u12eb\u1228\u130b\u130d\u1325 \u12ed\u1320\u12ed\u1241', 'Back': '\u1270\u1218\u1208\u1235', 'Show this to': '\u12ed\u1205\u1295 \u12eb\u1233\u12e9\u1366', 'They scan it in their app to confirm pickup': '\u1260\u1218\u1270\u130d\u1260\u122a\u12eb\u1278\u12cd \u12ed\u1243\u1299\u1273\u120d\u1364 \u121b\u1295\u1233\u1271 \u12c8\u12f2\u12eb\u12cd \u12ed\u1228\u130b\u1308\u1323\u120d', 'Waiting for the shop to confirm': '\u1231\u1241 \u12a5\u1235\u12aa\u12eb\u1228\u130b\u130d\u1325 \u1260\u1218\u1320\u1263\u1260\u1245 \u120b\u12ed', 'It moves on by itself when they scan or tap Confirm.': '\u1232\u1243\u1299 \u12c8\u12ed\u121d \u12a0\u1228\u130b\u130d\u1325\u1295 \u1232\u1290\u12a9 \u1260\u122b\u1231 \u12ed\u1240\u1325\u120b\u120d\u1362', 'Pick up ': '\u12eb\u1295\u1231 ' };
  function lang() { try { return (localStorage.getItem('etel_lang') || 'en').indexOf('am') === 0 ? 'am' : 'en'; } catch (e) { return 'en'; } }
  function T(s) { return lang() === 'am' && AM[s] ? AM[s] : s; }
  function esc(s) { return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'); }
  function ic(n) { return '<svg viewBox="0 0 24 24" aria-hidden="true"><use href="' + SPRITE + '#i-' + n + '"/></svg>'; }
  function $(id) { return document.getElementById(id); }
  function steps(n) {
    var l = ['Pick up', 'On the way', 'Delivered'];
    return '<div class="k4-steps" role="img" aria-label="' + esc(T(l[n])) + '">' + l.map(function (x, i) { return '<div class="' + (i < n ? 'done' : i === n ? 'now' : '') + '"><i></i><span>' + esc(T(x)) + '</span></div>'; }).join('') + '</div>';
  }
  function orderOf(code) {
    var l = window._activeOrders || [];
    for (var i = 0; i < l.length; i++) if (String(l[i].order_code) === code) return l[i];
    return null;
  }
  function set(b, icon, text) { b.innerHTML = ic(icon) + '<span>' + esc(T(text)) + '</span>'; }

  function patch() {
    var box = $('active-content'); if (!box) return;
    var cards = box.querySelectorAll('.job-card.accepted:not([data-k4])');
    for (var i = 0; i < cards.length; i++) {
      var card = cards[i], nav = card.querySelector('.nav-btn-shop'); if (!nav) continue;
      var idEl = card.querySelector('.job-id'), code = idEl ? (idEl.textContent || '').trim() : '', o = orderOf(code) || {};
      card.setAttribute('data-k4', '1');
      var shop = o.sg_business_name || o.from_zone || 'Shop', addr = o.sg_address || o.from_zone || '', to = o.recipient_address || o.to_zone || '';
      var head = document.createElement('div'); head.className = 'k4-head';
      head.innerHTML = steps(0) + '<h2>' + esc(T('Pick up at')) + ' ' + esc(shop) + '</h2><p class="k4-sub">' + esc(addr) + (addr ? ' \u00b7 ' : '') + esc(T('order')) + ' ' + esc(code) + '</p>' +
        (to ? '<p class="k4-sub">' + esc(T('Then deliver to')) + ' ' + esc(to) + '</p>' : '');
      card.insertBefore(head, card.firstChild);
      var qr = card.querySelector('button[onclick^="showOrderQR("]'), ask = card.querySelector('button[onclick^="requestPickupConfirmation("]');
      var acts = document.createElement('div'); acts.className = 'k4-acts';
      if (qr) { qr.classList.add('k4-gold'); set(qr, 'check', 'I am at the shop'); acts.appendChild(qr); }
      var tiles = document.createElement('div'); tiles.className = 'k4-tiles';
      nav.classList.add('k4-tile'); set(nav, 'nav', 'Open route'); tiles.appendChild(nav);
      if (window.EtelOrderChat && window.EtelOrderChat.open && o.id) {
        var m = document.createElement('button'); m.type = 'button'; m.className = 'k4-tile'; set(m, 'message', 'Message');
        m.addEventListener('click', function (id) { return function () { window.EtelOrderChat.open(id); }; }(o.id)); tiles.appendChild(m);
      }
      var sph = String(o.sg_phone || '').replace(/[^0-9+]/g, '');
      if (sph.length >= 7) { var ca = document.createElement('a'); ca.className = 'k4-tile'; ca.href = 'tel:' + sph; ca.innerHTML = ic('phone') + '<span>' + esc(T('Call shop')) + '</span>'; tiles.appendChild(ca); }
      acts.appendChild(tiles);
      if (ask) { ask.classList.add('k4-quiet'); set(ask, 'bell', 'Ask the shop to confirm in their app'); acts.appendChild(ask); }
      var wait = card.querySelector('.conf-waiting'); if (wait) { wait.classList.add('k4-wait'); acts.appendChild(wait); }
      card.appendChild(acts);
      var maps = card.querySelectorAll('a[href*="google.com/maps"]');
      for (var j = 0; j < maps.length; j++) { var a = maps[j], p = a.previousElementSibling, n = a.nextElementSibling; a.classList.add('k4-hide'); if (p && !p.querySelector('button')) p.classList.add('k4-hide'); if (n && !n.querySelector('button') && n.tagName === 'DIV') n.classList.add('k4-hide'); }
    }
  }

  /* ---- the pickup QR screen ---- */
  var qrCode = '', qrId = 0, qrType = 'pickup';
  function chrome() {
    var ov = $('order-qr-overlay'); if (!ov || $('k4-qtop')) return ov;
    var inner = ov.firstElementChild; if (inner) inner.classList.add('k4-card');
    var top = document.createElement('div'); top.id = 'k4-qtop'; top.className = 'k4-x';
    top.innerHTML = '<button type="button" id="k4-qback" aria-label="' + esc(T('Back')) + '">' + ic('left') + '</button><b id="k4-qh"></b>';
    var st = document.createElement('div'); st.id = 'k4-qsteps'; st.className = 'k4-x';
    ov.insertBefore(st, ov.firstChild); ov.insertBefore(top, ov.firstChild);
    var note = document.createElement('div'); note.id = 'k4-qnote'; note.className = 'k4-x'; note.setAttribute('role', 'status');
    note.innerHTML = ic('clock') + '<div><b></b><span></span></div>';
    var ask = document.createElement('button'); ask.type = 'button'; ask.id = 'k4-qask'; ask.className = 'k4-x'; ask.innerHTML = ic('bell') + '<span></span>';
    ov.appendChild(note); ov.appendChild(ask);
    var code = document.createElement('b'); code.id = 'k4-qcode'; if (inner) inner.insertBefore(code, inner.querySelector('button'));
    ov.setAttribute('role', 'dialog'); ov.setAttribute('aria-modal', 'true'); ov.setAttribute('aria-labelledby', 'k4-qh');
    $('k4-qback').addEventListener('click', function () { if (typeof closeOrderQR === 'function') closeOrderQR(); });
    ask.addEventListener('click', function () {
      var b = document.querySelector('#active-content button[onclick^="' + (qrType === 'delivery' ? 'requestDeliveryConfirmation(' : 'requestPickupConfirmation(') + qrId + ',"]');
      if (typeof closeOrderQR === 'function') closeOrderQR();
      if (b) b.click();
    });
    ov.addEventListener('keydown', function (e) { if (e.key === 'Escape') { e.preventDefault(); if (typeof closeOrderQR === 'function') closeOrderQR(); } });
    return ov;
  }
  function wrapQR() {
    var f = window.showOrderQR;
    if (typeof f !== 'function' || f.__k4) return;
    var w = function (orderId, type) {
      var r = f.apply(this, arguments);
      try {
        var ov = chrome(), o = (window._activeOrders || []).filter(function (x) { return x.id === orderId; })[0] || {};
        if (ov) {
          qrId = orderId; qrCode = o.order_code || ''; qrType = type; ov.setAttribute('data-k4t', type);
          var del = type === 'delivery', who = del ? (o.recipient_name || '') : (o.sg_business_name || o.from_zone || '');
          $('k4-qh').textContent = (del ? T('Deliver ') : T('Pick up ')) + qrCode;
          $('k4-qsteps').innerHTML = del ? steps(1) : steps(0);
          $('k4-qcode').textContent = qrCode;
          $('order-qr-title').textContent = T('Show this to') + ' ' + who; $('order-qr-sub').textContent = T(del ? 'They scan it in their app to confirm delivery' : 'They scan it in their app to confirm pickup');
          var nb = $('k4-qnote'); nb.querySelector('b').textContent = T(del ? 'Waiting for the customer to confirm' : 'Waiting for the shop to confirm'); nb.querySelector('span').textContent = T('It moves on by itself when they scan or tap Confirm.');
          $('k4-qask').querySelector('span').textContent = T(del ? 'Ask the customer to confirm in their app' : 'Ask the shop to confirm in their app');
          $('k4-qback').focus();
        }
      } catch (e) { /* the old QR box still works */ }
      return r;
    };
    w.__k4 = true; window.showOrderQR = w;
  }
  function init() {
    document.documentElement.setAttribute('data-k4', '1');
    var tries = 0, t = setInterval(function () {
      var box = $('active-content');
      if (box && !box.__k4) { box.__k4 = true; var d = null; new MutationObserver(function () { clearTimeout(d); d = setTimeout(patch, 30); }).observe(box, { childList: true }); patch(); }
      wrapQR();
      if ((box && box.__k4 && typeof window.showOrderQR === 'function' && window.showOrderQR.__k4) || ++tries > 80) clearInterval(t);
    }, 250);
    setInterval(function () { wrapQR(); patch(); }, 1500);
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
})();
