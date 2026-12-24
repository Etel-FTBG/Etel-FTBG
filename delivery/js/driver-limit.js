/* ETEL Driver D9: "Over the cash limit" (Phase 2, picture 12). Additive script; the frozen bundle is not touched.
   When the driver owes more than the limit (driver_get_debt via the etel:debt event of driver-debt-note.js: blocked = true) a clear card shows on Home and on Money:
   why (cash trips are paused), how much is owed and the limit, that trips paid in the app still come, the ways to pay that the admin turned on (driver_topup_ways),
   and ONE gold button "Pay ETB X now" that opens the existing Top up with that way chosen and the amount filled in. Nothing changes on the server: the gate
   (etel_ride_debt_gate) only stops cash trips. The plain debt bar is hidden while this card shows. Red is used here only (cash trips paused). No fee percent. */
(function () {
  'use strict';
  if (window.__etelDriverLimit) return; window.__etelDriverLimit = true;
  var T = {
    en: { title: 'Cash trips are paused', owe: 'You owe Etel', limit: 'The limit is', app: 'Trips paid in the app still come.', paywith: 'Pay with', pay: 'Pay', now: 'now',
      etelpay: 'Etel Pay', chapa: 'Mobile money', bank: 'Bank', cash: 'Cash', none: 'No top-up ways are open now. Ask the Etel office.' },
    am: { title: '\u12e8\u1325\u122c \u1308\u1295\u12d8\u1265 \u1309\u12de\u12ce\u127d \u1246\u1218\u12cb\u120d', owe: '\u1208\u12a2\u1275\u12a4\u120d \u12eb\u1208\u1265\u12ce\u1275', limit: '\u1308\u12f0\u1261', app: '\u1260\u1218\u1270\u130d\u1260\u122a\u12eb \u12e8\u121a\u12a8\u1348\u1209 \u1309\u12de\u12ce\u127d \u12a0\u1201\u1295\u121d \u12ed\u1218\u1323\u1209\u1362', paywith: '\u1260\u12da\u1205 \u12ed\u12ad\u1348\u1209', pay: '\u12ed\u12ad\u1348\u1209', now: '\u12a0\u1201\u1295',
      etelpay: '\u12a2\u1275\u12a4\u120d \u1354\u12ed', chapa: '\u121e\u1263\u12ed\u120d \u1308\u1295\u12d8\u1265', bank: '\u1263\u1295\u12ad', cash: '\u1325\u122c \u1308\u1295\u12d8\u1265', none: '\u12a0\u1201\u1295 \u121d\u1295\u121d \u12e8\u1218\u1219\u12eb \u1218\u1295\u1308\u12f5 \u12ad\u134d\u1275 \u12e8\u1208\u121d\u1362 \u12e8\u12a2\u1275\u12a4\u120d \u1262\u122e\u1295 \u12ed\u1320\u12ed\u1241\u1362' }
  };
  var D = null, WAYS = null, WAYSAT = 0, WAYSLOAD = false, PICK = '', OPENED = false;
  var HOSTS = [{ id: 'd9-limit-home', slot: 'd2-slot-debt', fallback: '#d2-home' }, { id: 'd9-limit-money', slot: 'd6-slot-debt', fallback: '#page-money .money-page' }];
  function lang() { try { return localStorage.getItem('etel_lang') === 'am' ? 'am' : 'en'; } catch (e) { return 'en'; } }
  function tx(k) { var l = T[lang()] || T.en; return l[k] == null ? T.en[k] : l[k]; }
  function $(i) { return document.getElementById(i); }
  function esc(s) { return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'); }
  function ic(n) { return '<svg class="d9-ic" aria-hidden="true" width="22" height="22"><use href="../img/etel-icons.svg#i-' + n + '"/></svg>'; }
  function nd(s) { return '<span data-no-i18n>' + esc(s) + '</span>'; }
  function birr(n) { return 'ETB ' + String(Math.round(Number(n) || 0)); }
  function blocked() { return !!(D && D.blocked && D.limit > 0); }
  var ICON = { etelpay: 'wallet', chapa: 'phone', bank: 'receipt', cash: 'cash' };

  function mount() {
    HOSTS.forEach(function (h) {
      if ($(h.id)) return;
      var slot = $(h.slot), host = slot ? slot.parentNode : document.querySelector(h.fallback); if (!host) return;
      var el = document.createElement('section'); el.id = h.id; el.className = 'd9'; el.hidden = true; el.setAttribute('role', 'status'); el.setAttribute('aria-live', 'polite');
      el.addEventListener('click', onClick);
      if (slot) host.insertBefore(el, host.firstChild === slot ? slot : host.firstChild); else host.insertBefore(el, host.firstChild);
    });
  }
  function chips() {
    if (WAYS === null) return '';
    if (!WAYS.length) return '<p class="d9-none">' + esc(tx('none')) + '</p>';
    return '<div class="d9-chips" role="radiogroup" aria-label="' + esc(tx('paywith')) + '">' + WAYS.map(function (w) {
      var on = w.key === PICK;
      return '<button type="button" class="d9-chip' + (on ? ' on' : '') + '" role="radio" aria-checked="' + (on ? 'true' : 'false') + '" data-way="' + esc(w.key) + '">' + ic(ICON[w.key] || 'wallet') + '<span>' + esc(tx(w.key)) + '</span></button>';
    }).join('') + '</div>';
  }
  function html() {
    return '<div class="d9-note">' + ic('alert') + '<div class="d9-nt"><b>' + esc(tx('title')) + '</b>' +
      '<span>' + esc(tx('owe')) + ' ' + nd(birr(D.owed)) + '</span><span>' + esc(tx('limit')) + ' ' + nd(birr(D.limit)) + '</span><span>' + esc(tx('app')) + '</span></div></div>' +
      '<div class="d9-bar" role="img" aria-label="' + esc(birr(D.owed) + ' / ' + birr(D.limit)) + '"><i></i></div>' +
      (WAYS === null || WAYS.length ? '<div class="d9-lbl">' + esc(tx('paywith')) + '</div>' : '') + chips() +
      '<button type="button" class="d9-pay" data-pay="1"><span>' + esc(tx('pay')) + '</span> ' + nd(birr(D.owed)) + ' <span>' + esc(tx('now')) + '</span></button>';
  }
  function paint() {
    mount();
    var on = blocked(), body = document.body; if (body) body.classList.toggle('d9-blocked', on);
    var h = on ? html() : '', sig = on ? lang() + '|' + h : '';
    HOSTS.forEach(function (x) {
      var el = $(x.id); if (!el) return; el.hidden = !on;
      if (el.getAttribute('data-sig') !== sig) { el.setAttribute('data-sig', sig); el.innerHTML = h; if (on) { var bar = el.querySelector('.d9-bar i'); if (bar) bar.style.transform = 'scaleX(' + String(Math.min(1, D.owed / D.limit)) + ')'; } }
    });
  }
  function loadWays() {
    if (!blocked() || WAYSLOAD || (WAYS !== null && Date.now() - WAYSAT < 300000)) return;
    if (typeof window.drvApi !== 'function') return; WAYSLOAD = true;
    window.drvApi('driver_topup_ways', {}, function (d) { WAYSLOAD = false; WAYSAT = Date.now(); WAYS = (d && d.ways) || []; if (WAYS.length && !WAYS.some(function (w) { return w.key === PICK; })) PICK = WAYS[0].key; paint(); },
      function () { WAYSLOAD = false; WAYSAT = Date.now(); WAYS = null; });
  }
  function onClick(e) {
    var c = e.target.closest && e.target.closest('[data-way]'); if (c) { PICK = c.getAttribute('data-way'); paint(); var n = document.querySelector('#' + e.currentTarget.id + ' [data-way="' + PICK + '"]'); if (n && n.focus) n.focus(); return; }
    var p = e.target.closest && e.target.closest('[data-pay]'); if (!p) return;
    if (typeof window.openEtelMoneyTopup === 'function') { try { window.openEtelMoneyTopup(PICK ? { way: PICK, amount: Math.ceil(D.owed) } : null); OPENED = true; } catch (er) { /* the old box shows its own error */ } }
  }
  function tick() {
    mount(); loadWays();
    if (OPENED) { var bg = $('drv-modal-bg'); if (!bg || !bg.classList.contains('open')) { OPENED = false; window.dispatchEvent(new CustomEvent('etel:debt-check')); } }   /* the Top up closed: ask the server for the new debt */
    if (blocked()) paint();
  }
  function start() {
    window.addEventListener('etel:debt', function (e) { D = e.detail || null; if (D && D.limit > 0 && D.blocked) loadWays(); paint(); });
    window.addEventListener('etel:lang', function () { HOSTS.forEach(function (h) { var el = $(h.id); if (el) el.removeAttribute('data-sig'); }); paint(); });
    tick(); setInterval(tick, 1000);
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else start();
})();
