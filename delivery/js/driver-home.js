/* ETEL Driver D2 (Phase 2): the Home sheet, offline and online (pictures 1, 2, 6). Additive script, phones only.
   Offline: Earned today, Trips / Online / Rating, You owe Etel, one gold Go online button.
   Online: Looking for trips, driver code, Busy areas and Post a group trip as chips, Go offline.
   It moves the existing cards (debt, driver code) into place and calls the existing goOnline / goOffline. While a request or a trip is open the block hides. No server change. */
(function () {
  'use strict';
  if (window.__etelDriverHome) return; window.__etelDriverHome = true;
  var T = { en: { earned: 'Earned today', details: 'Details', trips: 'Trips', online: 'Online', rating: 'Rating', go: 'Go online', going: 'Going online', look: 'Looking for trips', sub: 'You are online. Requests near you show here.', busy: 'Busy areas', group: 'Post a group trip', gooff: 'Go offline' }, am: { earned: '\u12db\u122c \u12eb\u1308\u1299\u1275', details: '\u12dd\u122d\u12dd\u122d', trips: '\u1309\u12de\u12ce\u127d', online: '\u1260\u1218\u1235\u1218\u122d', rating: '\u12f0\u1228\u1303', go: '\u1218\u1235\u1218\u122d \u120b\u12ed \u12ed\u130d\u1261', going: '\u1260\u1218\u130d\u1263\u1275 \u120b\u12ed', look: '\u1309\u12de \u1260\u1218\u1348\u1208\u130d \u120b\u12ed', sub: '\u1218\u1235\u1218\u122d \u120b\u12ed \u1290\u12ce\u1275\u1362 \u1260\u12a0\u1245\u122b\u1262\u12eb\u12ce \u12eb\u1209 \u1325\u12eb\u1244\u12ce\u127d \u12a5\u12da\u1205 \u12ed\u1273\u12eb\u1209\u1362', busy: '\u1235\u122b \u12e8\u1260\u12db\u1263\u1278\u12cd \u1266\u1273\u12ce\u127d', group: '\u12e8\u1261\u12f5\u1295 \u1309\u12de \u12eb\u1235\u1240\u121d\u1321', gooff: '\u12a8\u1218\u1235\u1218\u122d \u12cd\u1321' } };
  function lang() { try { return localStorage.getItem('etel_lang') === 'am' ? 'am' : 'en'; } catch (e) { return 'en'; } }
  function tx(k) { var l = T[lang()] || T.en; return l[k] == null ? T.en[k] : l[k]; }
  function $(i) { return document.getElementById(i); }
  function ic(n) { return '<svg class="d2-ic" aria-hidden="true" width="20" height="20"><use href="../img/etel-icons.svg#i-' + n + '"/></svg>'; }
  var root, busyGo = 0;
  function build() {
    var sheet = $('req-sheet'); if (!sheet || $('d2-home')) return;
    root = document.createElement('section'); root.id = 'd2-home'; root.setAttribute('data-state', 'offline'); root.setAttribute('data-no-i18n', '');
    root.innerHTML =
      '<div class="d2-off d2-earn"><div class="d2-row"><span class="d2-lbl" data-k="earned"></span><button type="button" class="d2-link" data-a="details"><span data-k="details"></span> &rsaquo;</button></div>' +
      '<div class="d2-amt" id="d2-amt">ETB 0</div></div>' +
      '<div class="d2-off d2-stats"><div class="d2-cell"><span class="d2-lbl" data-k="trips"></span><b id="d2-trips">0</b></div>' +
      '<div class="d2-cell"><span class="d2-lbl" data-k="online"></span><b id="d2-hours">-</b></div>' +
      '<div class="d2-cell"><span class="d2-lbl" data-k="rating"></span><b id="d2-rating">-</b></div></div>' +
      '<div class="d2-on d2-head"><h2 class="d2-h" data-k="look"></h2><p class="d2-sub" data-k="sub"></p></div>' +
      '<div class="d2-slot-hc d2-on" id="d2-slot-hc"></div>' +
      '<div class="d2-on d2-chips"><button type="button" class="d2-chip" data-a="busy">' + ic('flame') + '<span data-k="busy"></span></button>' +
      '<button type="button" class="d2-chip" data-a="group">' + ic('users') + '<span data-k="group"></span></button></div>' +
      '<div class="d2-slot-debt" id="d2-slot-debt"></div>' +
      '<button type="button" class="d2-main d2-off" data-a="go">' + ic('bolt') + '<span data-k="go"></span></button>' +
      '<button type="button" class="d2-ghost d2-on" data-a="gooff">' + ic('x') + '<span data-k="gooff"></span></button>';
    sheet.insertBefore(root, sheet.firstChild);
    root.addEventListener('click', function (e) {
      var b = e.target.closest && e.target.closest('[data-a]'); if (!b) return; var a = b.getAttribute('data-a');
      try {
        if (a === 'details' && window.switchPage) window.switchPage('money');
        else if (a === 'busy' && window.EtelDemand) window.EtelDemand.open();
        else if (a === 'group') { var g = $('dgp'); if (g) { var on = !g.classList.contains('d2-open'); g.classList.toggle('d2-open', on); if (on && g.scrollIntoView) g.scrollIntoView({ block: 'nearest' }); } }
        else if (a === 'go' && typeof window.goOnline === 'function') { busyGo = Date.now(); window.goOnline(); paint(); }
        else if (a === 'gooff' && typeof window.confirmGoOffline === 'function') window.confirmGoOffline();
      } catch (er) {}
    });
    paint();
  }
  function txt(id) { var e = $(id); return e ? (e.textContent || '').trim() : ''; }
  function paint() {
    if (!root) return; var D = window.DRV || {};
    var busy = !!D.activeRide || (D._nearbyCount > 0);
    var st = busy ? 'busy' : (D.isOnline ? 'online' : 'offline');
    if (root.getAttribute('data-state') !== st) root.setAttribute('data-state', st);
    var hs = busy ? (D.activeRide ? 'trip' : 'request') : st;   /* the page-wide state: offline / online / request (a request is open) / trip */
    if (document.documentElement.getAttribute('data-d2') !== hs) document.documentElement.setAttribute('data-d2', hs);
    if (D.isOnline) busyGo = 0;
    root.querySelectorAll('[data-k]').forEach(function (e) { var k = e.getAttribute('data-k'); if (k === 'go' && busyGo && Date.now() - busyGo < 8000) k = 'going'; var v = tx(k); if (e.textContent !== v) e.textContent = v; });
    var go = root.querySelector('[data-a="go"]'); if (go) go.disabled = !!(busyGo && Date.now() - busyGo < 8000);
    var amt = txt('stat-etb-today'); setT('d2-amt', amt || 'ETB 0');
    var tr = txt('stat-trips-today').replace(/[^0-9]/g, ''); setT('d2-trips', tr || '0');
    var h = txt('kpi-hours'); setT('d2-hours', h && h !== '-' && h.indexOf('\u2014') < 0 ? h : '-');
    var r = txt('prof-rating'); setT('d2-rating', r && r.indexOf('\u2014') < 0 ? r : '-');
    var g = $('dgp'); if (g) g.classList.toggle('d2-keep', !!g.firstChild && !g.querySelector('[data-g="open"]'));   /* a group trip in progress or a form being filled stays visible */
    var debt = $('etel-debt-note'), ds = $('d2-slot-debt'); if (debt && ds && debt.parentNode !== ds) ds.appendChild(debt);
    var hc = $('hc-card'), hs = $('d2-slot-hc'); if (hc && hs && hc.parentNode !== hs) hs.appendChild(hc);
  }
  function setT(id, v) { var e = $(id); if (e && e.textContent !== v) e.textContent = v; }
  function start() { build(); paint(); setInterval(function () { build(); paint(); }, 1000); window.addEventListener('etel:lang', paint); window.addEventListener('etel:debt', paint); }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else start();
})();
