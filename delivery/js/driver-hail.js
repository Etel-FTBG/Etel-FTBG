/* ETEL Driver D10b: the Street Hail pop-up (Phase 2, screens not drawn yet). Additive script; the frozen bundle is not touched.
   Replaces the old dark box with inline colours (openHailModal) by one clean bottom sheet: who (phone, Etel Code, EtelID, FIN or card number, or scan the EtelID QR),
   the agreed distance (2, 5, 10 km, your own number, or Open = GPS meter), one gold button "Link customer". Same server action as before (driver_hail_customer, same body:
   phone, km, lat, lng, open), same retry on a weak signal, same result: the trip becomes the active ride (renderActiveRide + switchDriverTab). The old fixed price line
   is gone: the server prices a hail trip from the distance and the vehicle type, so a fixed price here could be wrong. Amber for "needs you", never red. */
(function () {
  'use strict';
  if (window.__etelDriverHail) return; window.__etelDriverHail = true;
  var T = {
    en: { title: 'Street Hail', sub: 'Customer flagged you down? Link their ETEL account, agree the km, then Start.', who: 'Customer', ph: 'Phone, Etel Code, EtelID, FIN or card no.', scan: 'Scan EtelID QR instead',
      dist: 'Agreed distance', km: 'km', own: 'Other km', open: 'Open', agreed: 'Agreed:', meter: 'Open trip: the GPS meter counts the km as you drive.', link: 'Link customer', linking: 'Linking...', cancel: 'Cancel', close: 'Close',
      noscan: 'QR scan is not supported here. Type the phone number.', qrok: 'QR read.', needWho: 'Enter the customer phone or scan their QR.', needKm: 'Set the agreed km or tap Open for a GPS meter trip.',
      needGps: 'Waiting for GPS location. Try again in a moment.', weak: 'Weak signal. Trying again', linked: 'Linked:', customer: 'customer', done: 'Customer linked. Press Start when you are moving.', offline: 'No connection. Check mobile data and try again.' },
    am: { title: '\u12e8\u1218\u1295\u1308\u12f5 \u1325\u122a', sub: '\u12f0\u1295\u1260\u129b \u1260\u1218\u1295\u1308\u12f5 \u12a0\u1235\u1241\u121e\u12ce\u1273\u120d? \u12e8\u12a2\u1275\u12a4\u120d \u1218\u1208\u12eb\u12cd\u1295 \u12eb\u1308\u1293\u1299\u1363 \u12aa\u120e \u121c\u1275\u1229\u1295 \u12ed\u1235\u121b\u1219\u1363 \u12a8\u12da\u12eb \u12ed\u1300\u121d\u1229\u1362', who: '\u12f0\u1295\u1260\u129b', ph: '\u1235\u120d\u12ad\u1363 \u12e8\u12a2\u1275\u12a4\u120d \u12ae\u12f5\u1363 \u12a2\u1275\u12a4\u120d \u1218\u1273\u12c8\u1242\u12eb\u1363 FIN \u12c8\u12ed\u121d \u12e8\u12ab\u122d\u12f5 \u1241\u1325\u122d', scan: '\u1260\u121d\u1275\u12a9 \u12e8\u12a2\u1275\u12a4\u120d \u1218\u1273\u12c8\u1242\u12eb QR \u12ed\u1243\u1299',
      dist: '\u12e8\u1270\u1235\u121b\u121b \u122d\u1240\u1275', km: '\u12aa\u121c', own: '\u120c\u120b \u12aa\u121c', open: '\u12ad\u134d\u1275', agreed: '\u12e8\u1270\u1235\u121b\u121b\u1366', meter: '\u12ad\u134d\u1275 \u1309\u12de\u1366 \u1232\u1290\u12f1 \u12e8\u1302\u1352\u12a4\u1235 \u1218\u1208\u12aa\u12eb\u12cd \u12aa\u120e \u121c\u1275\u1229\u1295 \u12ed\u1246\u1325\u122b\u120d\u1362', link: '\u12f0\u1295\u1260\u129b\u12cd\u1295 \u12eb\u1308\u1293\u1299', linking: '\u1260\u121b\u1308\u1293\u1298\u1275 \u120b\u12ed...', cancel: '\u1230\u122d\u12dd', close: '\u12dd\u130b',
      noscan: '\u12e8QR \u1245\u129d\u1275 \u12a5\u12da\u1205 \u12a0\u12ed\u12f0\u1308\u134d\u121d\u1362 \u12e8\u1235\u120d\u12ad \u1241\u1325\u1229\u1295 \u12ed\u133b\u1349\u1362', qrok: 'QR \u1270\u1290\u1265\u1267\u120d\u1362', needWho: '\u12e8\u12f0\u1295\u1260\u129b\u12cd\u1295 \u1235\u120d\u12ad \u12eb\u1235\u1308\u1261 \u12c8\u12ed\u121d QR \u12ed\u1243\u1299\u1362', needKm: '\u12e8\u1270\u1235\u121b\u121b\u12cd\u1295 \u12aa\u121c \u12eb\u12d8\u130b\u1301 \u12c8\u12ed\u121d \u1208\u1302\u1352\u12a4\u1235 \u1218\u1208\u12aa\u12eb \u1309\u12de \u12ad\u134d\u1275 \u12ed\u1295\u12a9\u1362',
      needGps: '\u12e8\u1302\u1352\u12a4\u1235 \u12a0\u12ab\u1263\u1262 \u1260\u1218\u1320\u1260\u1245 \u120b\u12ed\u1362 \u1275\u1295\u123d \u1246\u12ed\u1270\u12cd \u12a5\u1295\u12f0\u1308\u1293 \u12ed\u121e\u12ad\u1229\u1362', weak: '\u12f0\u12ab\u121b \u121d\u120d\u12ad\u1275\u1362 \u12a5\u1295\u12f0\u1308\u1293 \u1260\u1218\u121e\u12a8\u122d \u120b\u12ed', linked: '\u1270\u1308\u1293\u129d\u1277\u120d\u1366', customer: '\u12f0\u1295\u1260\u129b', done: '\u12f0\u1295\u1260\u129b\u12cd \u1270\u1308\u1293\u129d\u1277\u120d\u1362 \u1232\u1295\u1240\u1233\u1240\u1231 \u1300\u121d\u122d\u1295 \u12ed\u132b\u1291\u1362', offline: '\u130d\u1295\u1299\u1290\u1275 \u12e8\u1208\u121d\u1362 \u12e8\u121e\u1263\u12ed\u120d \u12f3\u1273\u12ce\u1295 \u12ed\u1348\u1275\u1239 \u12a5\u1293 \u12a5\u1295\u12f0\u1308\u1293 \u12ed\u121e\u12ad\u1229\u1362' }
  };
  var S = { km: 0, open: false, busy: false, stream: null, timer: null, from: null };
  function lang() { try { return localStorage.getItem('etel_lang') === 'am' ? 'am' : 'en'; } catch (e) { return 'en'; } }
  function tx(k) { var l = T[lang()] || T.en; return l[k] == null ? T.en[k] : l[k]; }
  function $(i) { return document.getElementById(i); }
  function esc(s) { return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'); }
  function ic(n) { return '<svg class="d10b-ic" aria-hidden="true" width="22" height="22"><use href="../img/etel-icons.svg#i-' + n + '"/></svg>'; }
  function msg(t, kind) { var m = $('d10b-msg'); if (!m) return; m.textContent = t || ''; m.setAttribute('data-k', kind || ''); m.hidden = !t; }
  function fare() {
    var f = $('d10b-fare'); if (!f) return;
    f.textContent = S.open ? tx('meter') : (S.km ? tx('agreed') + ' ' + String(S.km) + ' ' + tx('km') : '');
    f.hidden = !f.textContent;
  }
  function pickKm(v, chip) {
    var n = parseFloat(v); S.km = n > 0 ? Math.min(100, n) : 0; S.open = false;
    document.querySelectorAll('#d10b-hail .d10b-chip').forEach(function (c) { c.setAttribute('aria-pressed', c === chip ? 'true' : 'false'); });
    var inp = $('d10b-km'); if (inp && chip) inp.value = '';
    fare();
  }
  function pickOpen(chip) {
    S.km = 0; S.open = true;
    document.querySelectorAll('#d10b-hail .d10b-chip').forEach(function (c) { c.setAttribute('aria-pressed', c === chip ? 'true' : 'false'); });
    var inp = $('d10b-km'); if (inp) inp.value = '';
    fare();
  }
  function html() {
    var chips = [2, 5, 10].map(function (n) { return '<button type="button" class="d10b-chip" data-km="' + n + '" aria-pressed="false"><span data-no-i18n>' + n + '</span> <span>' + esc(tx('km')) + '</span></button>'; }).join('');
    return '<div class="d10b-scrim" data-a="close"></div><div class="d10b-sheet" tabindex="-1">' +
      '<div class="d10b-top"><h2 id="d10b-h">' + esc(tx('title')) + '</h2><button type="button" class="d10b-x" data-a="close" aria-label="' + esc(tx('close')) + '">' + ic('x') + '</button></div>' +
      '<p class="d10b-sub">' + esc(tx('sub')) + '</p>' +
      '<label class="d10b-l" for="d10b-who">' + esc(tx('who')) + '</label><input class="d10b-in" id="d10b-who" type="text" autocomplete="off" autocapitalize="off" spellcheck="false" placeholder="' + esc(tx('ph')) + '">' +
      '<button type="button" class="d10b-scan" data-a="scan">' + ic('camera') + '<span>' + esc(tx('scan')) + '</span></button><div class="d10b-vid" id="d10b-vid" hidden><video id="d10b-video" playsinline muted></video></div>' +
      '<span class="d10b-l">' + esc(tx('dist')) + '</span><div class="d10b-km" role="group" aria-label="' + esc(tx('dist')) + '">' + chips +
      '<input class="d10b-in d10b-kmin" id="d10b-km" type="number" inputmode="decimal" min="1" max="100" step="0.5" placeholder="' + esc(tx('own')) + '" aria-label="' + esc(tx('own')) + '">' +
      '<button type="button" class="d10b-chip" data-a="open" aria-pressed="false">' + esc(tx('open')) + '</button></div>' +
      '<p class="d10b-fare" id="d10b-fare" role="status" hidden></p><p class="d10b-msg" id="d10b-msg" role="status" hidden></p>' +
      '<button type="button" class="d10b-go" id="d10b-go" data-a="go">' + esc(tx('link')) + '</button><button type="button" class="d10b-cancel" data-a="close">' + esc(tx('cancel')) + '</button></div>';
  }
  function open() {
    var el = $('d10b-hail'); if (el) el.parentNode.removeChild(el);
    S.km = 0; S.open = false; S.busy = false; S.from = document.activeElement;
    el = document.createElement('div'); el.id = 'd10b-hail'; el.className = 'd10b'; el.setAttribute('role', 'dialog'); el.setAttribute('aria-modal', 'true'); el.setAttribute('aria-labelledby', 'd10b-h');
    el.innerHTML = html(); document.body.appendChild(el);
    el.addEventListener('click', onClick); el.addEventListener('input', function (e) { if (e.target && e.target.id === 'd10b-km') { pickKm(e.target.value, null); } });
    el.addEventListener('keydown', onKey);
    var w = $('d10b-who'); if (w) w.focus();
  }
  function stopScan() {
    if (S.timer) { clearInterval(S.timer); S.timer = null; }
    if (S.stream) { S.stream.getTracks().forEach(function (t) { t.stop(); }); S.stream = null; }
    var b = $('d10b-vid'); if (b) b.hidden = true;
  }
  function close() { stopScan(); var el = $('d10b-hail'); if (el && el.parentNode) el.parentNode.removeChild(el); var f = S.from; S.from = null; if (!f || !document.body.contains(f)) f = document.querySelector('.hail-btn-full');   /* the Home block redraws its buttons: find the Street Hail button again */
    if (f && f.focus) f.focus(); }
  function scan() {
    if (!('BarcodeDetector' in window) || !navigator.mediaDevices) { msg(tx('noscan'), 'warn'); return; }
    var box = $('d10b-vid'), video = $('d10b-video'); box.hidden = false;
    navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' } }).then(function (stream) {
      S.stream = stream; video.srcObject = stream; try { video.play(); } catch (e) { /* the browser starts it */ }
      var det = new window.BarcodeDetector({ formats: ['qr_code'] });
      S.timer = setInterval(function () { det.detect(video).then(function (codes) { if (codes.length) { var w = $('d10b-who'); if (w) w.value = codes[0].rawValue || ''; stopScan(); msg(tx('qrok'), 'ok'); } }).catch(function () { /* try again on the next tick */ }); }, 400);
    }).catch(function (e) { box.hidden = true; msg(typeof window.cameraAccessMessage === 'function' ? window.cameraAccessMessage(e) : tx('noscan'), 'warn'); });
  }
  function go() {
    if (S.busy) return;
    var who = (($('d10b-who') || {}).value || '').trim(), D = window.DRV || {};
    if (!who) { msg(tx('needWho'), 'warn'); return; }
    if (!S.km && !S.open) { msg(tx('needKm'), 'warn'); return; }
    if (!D.currentLat || !D.currentLng) { msg(tx('needGps'), 'warn'); return; }   /* without a fix the pickup would save as 0/0 and Navigate would fail later */
    var btn = $('d10b-go'); S.busy = true; if (btn) { btn.disabled = true; btn.textContent = tx('linking'); } msg(tx('linking'), 'info');
    var body = { phone: who, km: S.km, lat: D.currentLat, lng: D.currentLng }; if (S.open) body.open = 1;
    var tries = 0;
    function reset() { S.busy = false; var b = $('d10b-go'); if (b) { b.disabled = false; b.textContent = tx('link'); } }
    function attempt() {
      tries++;
      window.drvApi('driver_hail_customer', body, function (data) {
        reset(); msg(tx('linked') + ' ' + ((data && data.passenger_name) || tx('customer')), 'ok');
        setTimeout(function () {
          close(); D.activeRide = data;
          try { if (typeof window.renderActiveRide === 'function') window.renderActiveRide(data); if (typeof window.switchDriverTab === 'function') window.switchDriverTab('active'); } catch (e) { /* the ride list refreshes by itself */ }
          if (typeof window.showDriverToast === 'function') window.showDriverToast(tx('done'), 'ok');
        }, 700);
      }, function (m) {
        if (m === 'Network error' && tries < 3) { msg(tx('weak') + ' (' + (tries + 1) + '/3)', 'info'); setTimeout(attempt, 2000); return; }
        reset(); var f = m === 'Network error' ? tx('offline') : (m || tx('offline')); msg(f, 'warn');
      });
    }
    attempt();
  }
  function onKey(e) {
    if (e.key === 'Escape') { e.stopPropagation(); close(); return; }
    if (e.key !== 'Tab') return; var el = $('d10b-hail'), f = [].filter.call(el.querySelectorAll('button,input'), function (x) { return !x.disabled && x.offsetParent !== null; }); if (!f.length) return;
    var a = document.activeElement, first = f[0], last = f[f.length - 1];
    if (e.shiftKey && a === first) { e.preventDefault(); last.focus(); } else if (!e.shiftKey && a === last) { e.preventDefault(); first.focus(); }
  }
  function onClick(e) {
    var c = e.target.closest && e.target.closest('[data-km]'); if (c) { pickKm(c.getAttribute('data-km'), c); return; }
    var a = e.target.closest && e.target.closest('[data-a]'); if (!a) return; var k = a.getAttribute('data-a');
    if (k === 'close') close(); else if (k === 'scan') scan(); else if (k === 'open') pickOpen(a); else if (k === 'go') go();
  }
  function apply() {
    if (apply.done) return; apply.done = true;
    window.openHailModal = open; window.closeHailModal = close;
  }
  function install() {
    if (typeof window.openHailModal === 'function' && typeof window.drvApi === 'function') apply(); else window.addEventListener('etel:bundle-ready', apply, { once: true });
    window.addEventListener('etel:lang', function () { var el = $('d10b-hail'); if (el && !S.busy) { var who = ($('d10b-who') || {}).value; var km = S.km, op = S.open; el.innerHTML = html(); $('d10b-who').value = who || ''; if (op) pickOpen(el.querySelector('[data-a="open"]')); else if (km) { var c = el.querySelector('[data-km="' + km + '"]'); if (c) pickKm(km, c); else { $('d10b-km').value = km; pickKm(km, null); } } } });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', install); else install();
})();
