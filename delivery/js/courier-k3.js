/* ETEL Courier K3 - the job offer sheet (Phase 2, screen 3). No server change. Phones only.
   Tapping a job row (K2) opens a bottom sheet: what you earn (delivery fee only), distance, pickup, drop-off, payment.
   ONE gold Accept button. Accept / Skip / Mute press the REAL buttons on the old card, so every old rule still runs (ring stops, API call, toast).
   Amharic is a DRAFT until a native speaker checks it. */
(function () {
  'use strict';
  var SPRITE = (function () {
    var s = document.querySelector('script[src*="courier-k3.js"]');
    return ((s && s.getAttribute('src')) || '../js/courier-k3.js').replace(/js\/courier-k3\.js.*$/, 'img/etel-icons.svg');
  })();
  var AM = { 'Job offer': '\u12e8\u1225\u122b \u1325\u12eb\u1244', 'You earn': '\u12e8\u121a\u12eb\u1308\u1299\u1275', 'Pickup': '\u121b\u1295\u123b', 'Drop-off': '\u121b\u12f5\u1228\u123b', 'Distance': '\u122d\u1240\u1275', 'Payment': '\u12ad\u134d\u12eb', 'Accept job': '\u1225\u122b\u12cd\u1295 \u1270\u1240\u1260\u120d', 'Skip': '\u12dd\u1208\u120d', 'Mute ring': '\u1325\u122a\u12cd\u1295 \u12dd\u130b', 'Close': '\u12dd\u130b', 'Navigate': '\u1218\u1295\u1308\u12f5 \u1300\u121d\u122d', 'Delivery fee only. The food price is not your pay.': '\u12e8\u121b\u12f5\u1228\u123b \u12ad\u134d\u12eb \u1265\u127b\u1362 \u12e8\u121d\u130d\u1261 \u12cb\u130b \u12e8\u12a5\u122d\u1235\u12ce \u1308\u1262 \u12a0\u12ed\u12f0\u1208\u121d\u1362', 'Shop order': '\u12e8\u1231\u1245 \u1275\u12d5\u12db\u12dd', 'Package': '\u12a5\u123d\u130d', 'Paid by app': '\u1260\u1218\u1270\u130d\u1260\u122a\u12eb \u12e8\u1270\u12a8\u1348\u1208', 'Cash order': '\u1260\u1325\u122c \u1308\u1295\u12d8\u1265', 'Collect cash from the customer': '\u12a8\u12f0\u1295\u1260\u129b\u12cd \u1325\u122c \u1308\u1295\u12d8\u1265 \u12ed\u1240\u1260\u1209' };
  function lang() { try { return (localStorage.getItem('etel_lang') || 'en').indexOf('am') === 0 ? 'am' : 'en'; } catch (e) { return 'en'; } }
  function T(s) { return lang() === 'am' && AM[s] ? AM[s] : s; }
  function esc(s) { return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'); }
  function ic(n) { return '<svg viewBox="0 0 24 24" aria-hidden="true"><use href="' + SPRITE + '#i-' + n + '"/></svg>'; }
  function $(id) { return document.getElementById(id); }
  function phone() { return window.matchMedia && window.matchMedia('(max-width:899px)').matches; }
  var cur = null, lastFocus = null, watch = null;

  function jobOf(item) {
    var c = item.querySelector('.job-id, .pk7-code'), code = c ? (c.textContent || '').trim() : '', l = null;
    try { l = (typeof availableJobs !== 'undefined') ? availableJobs : null; } catch (e) { l = null; }
    for (var i = 0; l && i < l.length; i++) if (String(l[i].order_code) === code) return l[i];
    return null;
  }
  function btn(item, sel) { return item.querySelector(sel); }
  function build() {
    var s = $('k3-sheet'); if (s) return s;
    var sc = document.createElement('div'); sc.id = 'k3-scrim'; sc.hidden = true; sc.addEventListener('click', close);
    s = document.createElement('div'); s.id = 'k3-sheet'; s.hidden = true; s.setAttribute('role', 'dialog'); s.setAttribute('aria-modal', 'true'); s.setAttribute('aria-labelledby', 'k3-h');
    document.body.appendChild(sc); document.body.appendChild(s);
    s.addEventListener('keydown', function (e) {
      if (e.key === 'Escape') { e.preventDefault(); close(); return; }
      if (e.key !== 'Tab') return;
      var f = s.querySelectorAll('button:not([hidden])'); if (!f.length) return;
      var a = f[0], z = f[f.length - 1];
      if (e.shiftKey && document.activeElement === a) { e.preventDefault(); z.focus(); } else if (!e.shiftKey && document.activeElement === z) { e.preventDefault(); a.focus(); }
    });
    return s;
  }
  function row(icon, label, val, cls) { return '<div class="k3-r' + (cls ? ' ' + cls : '') + '"><span class="k3-i">' + ic(icon) + '</span><span class="k3-t"><small>' + esc(T(label)) + '</small><b>' + esc(val) + '</b></span></div>'; }
  function open(item) {
    var o = jobOf(item) || {}, s = build(), pkg = o.order_kind === 'package';
    var fee = parseFloat(o.delivery_fee != null ? o.delivery_fee : 0) || 0, km = null;
    try { km = (typeof jobDistanceKm === 'function') ? jobDistanceKm(o) : null; } catch (e) { km = null; }
    var cash = String(o.payment_method || '').toLowerCase() === 'cash';
    var from = (pkg ? o.pickup_address : '') || o.sg_business_name || o.from_zone || '-', fz = o.from_zone && o.from_zone !== from ? o.from_zone : '';
    var to = o.recipient_address || o.to_zone || '-';
    var pay = pkg ? (cash ? T('Collect cash from the customer') : T('Paid by app')) : (cash ? T('Cash order') : T('Paid by app'));
    var nav = btn(item, '[data-pkg-act="nav"], .nav-btn, button[onclick*="avigate"]');
    s.innerHTML = '<div class="k3-grab" aria-hidden="true"></div><div class="k3-top"><h2 id="k3-h">' + esc(T('Job offer')) + '</h2><button type="button" id="k3-x" aria-label="' + esc(T('Close')) + '">' + ic('x') + '</button></div>' +
      '<div class="k3-pay"><small>' + esc(T('You earn')) + '</small><b class="k3-money">ETB ' + esc(fee.toFixed(2)) + '</b><span>' + esc(T('Delivery fee only. The food price is not your pay.')) + '</span></div>' +
      '<div class="k3-rows">' + row(pkg ? 'package' : 'store', pkg ? 'Package' : 'Shop order', (pkg && o.pkg_size ? o.pkg_size + ' \u00b7 ' + (o.order_code || '') : (o.order_code || ''))) +
      row('pin', 'Pickup', from + (fz ? ' (' + fz + ')' : ''), 'k3-geo') + row('pin', 'Drop-off', to, 'k3-geo') +
      (km !== null && km !== undefined ? row('route', 'Distance', (Math.round(km * 10) / 10).toFixed(1) + ' km', 'k3-geo') : '') + row(cash ? 'cash' : 'wallet', 'Payment', pay) + '</div>' +
      '<button type="button" class="k3-gold" id="k3-acc">' + ic('check') + '<span>' + esc(T('Accept job')) + '</span></button>' +
      '<div class="k3-2"><button type="button" id="k3-skip">' + esc(T('Skip')) + '</button><button type="button" id="k3-mute">' + esc(T('Mute ring')) + '</button>' + (nav ? '<button type="button" id="k3-nav">' + esc(T('Navigate')) + '</button>' : '') + '</div>';
    cur = item; lastFocus = document.activeElement;
    $('k3-x').addEventListener('click', close);
    $('k3-acc').addEventListener('click', function () { var b = btn(item, '[data-pkg-act="accept"], .job-actions .btn-primary'); close(true); if (b) b.click(); });
    $('k3-skip').addEventListener('click', function () { var b = btn(item, '[data-pkg-act="skip"], .job-actions .btn-secondary'); close(true); if (b) b.click(); });
    $('k3-mute').addEventListener('click', function () { var b = btn(item, '[data-pkg-act="mute"], button[onclick^="muteJobRing"]'); if (b) b.click(); close(); });
    if (nav) $('k3-nav').addEventListener('click', function () { close(true); nav.click(); });
    s.removeAttribute('data-k3box'); s.addEventListener('click', onNav);
    $('k3-scrim').hidden = false; s.hidden = false; document.documentElement.setAttribute('data-k3-open', '1');
    $('k3-acc').focus();
    clearInterval(watch); geo(); watch = setInterval(function () { if (cur && !document.body.contains(cur)) { close(true); return; } geo(); }, 500);
  }
  /* Before accepting, the courier must be able to check the trip: the real pickup and drop-off box from courier-job-nav.js (km from you, km from pickup,
     whole trip, addresses and the two Navigate buttons). It is copied into the sheet when it is ready; the Navigate links keep working (one document-level listener). */
  function geo() {
    var s = $('k3-sheet'); if (!s || !cur || s.getAttribute('data-k3box')) return;
    var b = cur.querySelector('.cjn-box'); if (!b) return;
    var c = b.cloneNode(true), rows = s.querySelector('.k3-rows'); if (!rows) return;
    rows.parentNode.insertBefore(c, rows); s.setAttribute('data-k3box', '1');
  }
  function onNav(e) { if (e.target && e.target.closest && e.target.closest('a.cjn-go')) setTimeout(function () { close(true); }, 0); }
  function close(noFocus) {
    var s = $('k3-sheet'), sc = $('k3-scrim'); if (s) { s.hidden = true; s.removeEventListener('click', onNav); } if (sc) sc.hidden = true;
    document.documentElement.removeAttribute('data-k3-open'); clearInterval(watch); cur = null;
    if (noFocus !== true && lastFocus && lastFocus.focus && document.body.contains(lastFocus)) lastFocus.focus();
  }
  document.addEventListener('click', function (e) {
    var b = e.target && e.target.closest ? e.target.closest('.k2-job') : null;
    if (!b || !phone()) return;
    e.preventDefault(); e.stopPropagation(); open(b.closest('.k2-item') || b.parentNode);
  }, true);
  window.addEventListener('resize', function () { if (!phone()) close(true); });
  document.documentElement.setAttribute('data-k3', '1');
})();
