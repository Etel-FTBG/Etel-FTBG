/* ETEL Courier K6 - "Cash you owe Etel" (Phase 2). Phones only.
   One NEW read-only server action, courier_get_cash_held: it returns ONLY the logged-in courier's own cash position
   (cash collected on delivered cash orders - own pay and tips - what staff recorded as handed over). The id comes from the login, never from the page.
   Shown on the Money tab and on the Delivered screens of cash orders. How to pay: hand it to the Etel office, staff record it.
   No limit and no blocking (that needs the owner's decision first). Never shows the food total as the courier's pay.
   Amharic is a DRAFT until a native speaker checks it. */
(function () {
  'use strict';
  var SPRITE = (function () {
    var s = document.querySelector('script[src*="courier-k6.js"]');
    return ((s && s.getAttribute('src')) || '../js/courier-k6.js').replace(/js\/courier-k6\.js.*$/, 'img/etel-icons.svg');
  })();
  var AM = { 'Cash you owe Etel': '\u1208\u12a2\u1274\u120d \u12eb\u1208\u1265\u12ce\u1275 \u1325\u122c \u1308\u1295\u12d8\u1265', 'Cash you owe Etel now': '\u12a0\u1201\u1295 \u1208\u12a2\u1274\u120d \u12eb\u1208\u1265\u12ce\u1275 \u1325\u122c \u1308\u1295\u12d8\u1265', 'cash orders': '\u12e8\u1325\u122c \u1308\u1295\u12d8\u1265 \u1275\u12d5\u12db\u12de\u127d', 'collected': '\u12e8\u1270\u1230\u1260\u1230\u1260', 'your pay': '\u12e8\u12a5\u122d\u1235\u12ce \u12ad\u134d\u12eb', 'kept': '\u12e8\u1270\u12eb\u12d8', 'Last handed over': '\u1218\u1328\u1228\u123b \u12eb\u1235\u1228\u12a8\u1261\u1275', 'You have not handed over any cash yet.': '\u12a5\u1235\u12ab\u1201\u1295 \u121d\u1295\u121d \u1325\u122c \u1308\u1295\u12d8\u1265 \u12a0\u120b\u1235\u1228\u12a8\u1261\u121d\u1362', 'You do not owe Etel any cash.': '\u1208\u12a2\u1274\u120d \u121d\u1295\u121d \u1325\u122c \u1308\u1295\u12d8\u1265 \u12a0\u12ed\u12a8\u134d\u1209\u121d\u1362', 'How to pay': '\u12a5\u1295\u12f4\u1275 \u12ed\u12a8\u134d\u120b\u1209', 'Hand the cash to the Etel office. Staff record it, then this number goes down.': '\u1325\u122c \u1308\u1295\u12d8\u1261\u1295 \u1208\u12a2\u1274\u120d \u1262\u122e \u12eb\u1235\u1228\u12ad\u1261\u1362 \u1220\u122b\u1270\u129e\u127d \u12ed\u1218\u12d8\u130d\u1261\u1273\u120d\u1364 \u12a8\u12da\u12eb \u12ed\u1205 \u1241\u1325\u122d \u12ed\u1240\u1295\u1233\u120d\u1362', 'Etel owes you': '\u12a2\u1274\u120d \u12ed\u12a8\u134d\u120d\u12ce\u1273\u120d', 'Could not load. Showing the last number.': '\u1218\u132b\u1295 \u12a0\u120d\u1270\u127b\u1208\u121d\u1362 \u12e8\u1218\u1328\u1228\u123b\u12cd \u1241\u1325\u122d \u12ed\u1273\u12eb\u120d\u1362', 'Could not load this number.': '\u12ed\u1205\u1295 \u1241\u1325\u122d \u1218\u132b\u1295 \u12a0\u120d\u1270\u127b\u1208\u121d\u1362', 'Try again': '\u12a5\u1295\u12f0\u1308\u1293 \u12ed\u121e\u12ad\u1229', 'Loading...': '\u1260\u1218\u132b\u1295 \u120b\u12ed...' };
  var KEY = 'etel_k6_cash';
  function lang() { try { return (localStorage.getItem('etel_lang') || 'en').indexOf('am') === 0 ? 'am' : 'en'; } catch (e) { return 'en'; } }
  function T(s) { return lang() === 'am' && AM[s] ? AM[s] : s; }
  function esc(s) { return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'); }
  function ic(n) { return '<svg viewBox="0 0 24 24" aria-hidden="true"><use href="' + SPRITE + '#i-' + n + '"/></svg>'; }
  function $(id) { return document.getElementById(id); }
  function q(s) { return document.querySelector(s); }
  function money(n) { return (parseFloat(n) || 0).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 }); }
  function day(s) { try { var d = new Date(String(s).replace(' ', 'T')); return isNaN(d.getTime()) ? '' : d.toLocaleDateString('en-GB', { day: 'numeric', month: 'short' }); } catch (e) { return ''; } }
  var D = null, state = 'loading', inflight = false;
  try { D = JSON.parse(localStorage.getItem(KEY) || 'null'); } catch (e) { D = null; }

  function load(cb) {
    if (inflight) return; inflight = true;
    if (typeof apiGet !== 'function') { inflight = false; state = D ? 'stale' : 'error'; paint(); if (cb) cb(); return; }
    apiGet('courier_get_cash_held', {}).then(function (r) {
      if (!(r && r.success && r.data && r.data.holding != null)) throw new Error('bad');
      D = { holding: +r.data.holding || 0, collected: +r.data.collected || 0, own: +r.data.own_earnings || 0, orders: +r.data.cash_orders || 0, last: r.data.last_handover || '' };
      try { localStorage.setItem(KEY, JSON.stringify(D)); } catch (e) { /* private mode */ }
      state = 'ok';
    }).catch(function () { state = D ? 'stale' : 'error'; }).then(function () { inflight = false; paint(); if (cb) cb(); });
  }

  /* ---- the Money tab card ---- */
  function card() {
    var c = $('k6-cash'); if (c) return c;
    var host = q('.sidebar .earn-card'); if (!host || !host.parentNode) return null;
    c = document.createElement('section'); c.id = 'k6-cash'; c.setAttribute('aria-busy', 'true');
    c.innerHTML = '<div class="k6-h"><b data-k6-l="Cash you owe Etel">Cash you owe Etel</b><span class="k6-money" id="k6-amt">-</span></div>' +
      '<p class="k6-sub" id="k6-sub"></p><p class="k6-note" id="k6-note" role="status"></p>' +
      '<div class="k6-row"><button type="button" class="k6-link" id="k6-how" aria-expanded="false" aria-controls="k6-howbox"><span data-k6-l="How to pay">How to pay</span>' + ic('right') + '</button>' +
      '<button type="button" class="k6-link" id="k6-retry" hidden><span data-k6-l="Try again">Try again</span></button></div>' +
      '<p class="k6-box" id="k6-howbox" hidden data-k6-l="Hand the cash to the Etel office. Staff record it, then this number goes down.">Hand the cash to the Etel office. Staff record it, then this number goes down.</p>';
    host.parentNode.insertBefore(c, host);
    $('k6-how').addEventListener('click', function () { var b = $('k6-howbox'), on = b.hidden; b.hidden = !on; this.setAttribute('aria-expanded', on ? 'true' : 'false'); });
    $('k6-retry').addEventListener('click', function () { state = 'loading'; paint(); load(); });
    return c;
  }
  function paint() {
    var c = card(); if (!c) return;
    c.setAttribute('data-state', state); c.setAttribute('aria-busy', state === 'loading' ? 'true' : 'false');
    var amt = $('k6-amt'), sub = $('k6-sub'), note = $('k6-note'), retry = $('k6-retry');
    retry.hidden = !(state === 'error' || state === 'stale');
    if (!D) { amt.textContent = state === 'loading' ? '...' : '-'; sub.textContent = ''; note.textContent = state === 'loading' ? T('Loading...') : (state === 'error' ? T('Could not load this number.') : ''); }
    else {
      var owed = Math.max(0, D.holding);
      amt.textContent = 'ETB ' + money(owed);
      var s = D.orders + ' ' + T('cash orders') + ': ETB ' + money(D.collected) + ' ' + T('collected') + ', ' + T('your pay') + ' ETB ' + money(D.own) + ' ' + T('kept') + '.';
      s += ' ' + (D.last ? T('Last handed over') + ' ' + day(D.last) + '.' : T('You have not handed over any cash yet.'));
      sub.textContent = D.orders ? s : T('You do not owe Etel any cash.');
      note.textContent = state === 'stale' ? T('Could not load. Showing the last number.') : (D.holding < 0 ? T('Etel owes you') + ' ETB ' + money(-D.holding) + '.' : '');
    }
    labels();
  }
  function labels() {
    var l = document.querySelectorAll('[data-k6-l]');
    for (var i = 0; i < l.length; i++) { var k = l[i].getAttribute('data-k6-l'), v = T(k); if (l[i].textContent !== v) l[i].textContent = v; }
  }

  /* ---- the Delivered screens of a cash order ---- */
  function onDone(ov, anchorSel) {
    setTimeout(function () {
      if (ov.getAttribute('data-k5cash') !== '1' || ov.querySelector('.k6-owe')) return;
      var a = ov.querySelector(anchorSel); if (!a || !a.parentNode) return;
      var row = document.createElement('div'); row.className = 'k6-owe'; row.hidden = true;
      row.innerHTML = '<span>' + esc(T('Cash you owe Etel now')) + '</span><b class="k6-money">ETB 0.00</b>';
      a.parentNode.insertBefore(row, a);
      load(function () { if (D && state !== 'error') { row.querySelector('b').textContent = 'ETB ' + money(Math.max(0, D.holding)); row.hidden = false; } });
    }, 150);
  }
  function init() {
    document.documentElement.setAttribute('data-k6', '1');
    new MutationObserver(function (list) {
      for (var i = 0; i < list.length; i++) for (var j = 0; j < list[i].addedNodes.length; j++) {
        var n = list[i].addedNodes[j]; if (!n || n.nodeType !== 1) continue;
        if (n.id === 'k5-done') onDone(n, '#k5-next'); else if (n.id === 'pkg-done-overlay') onDone(n, '#pkg-done-ok');
      }
    }).observe(document.body, { childList: true });
    var tries = 0, wait = setInterval(function () { if (card() || ++tries > 80) { clearInterval(wait); paint(); load(); } }, 250);
    /* refresh while the Money tab is open */
    setInterval(function () { card(); if (document.documentElement.getAttribute('data-k1') === 'money' && !document.hidden) load(); labels(); }, 30000);
    new MutationObserver(function () { if (document.documentElement.getAttribute('data-k1') === 'money') load(); }).observe(document.documentElement, { attributes: true, attributeFilter: ['data-k1'] });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
})();
