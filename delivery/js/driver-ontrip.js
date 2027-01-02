/* ETEL Driver D5 (Phase 2): On the trip, and collect the fare (pictures 7 and 8). Additive script, phones only.
   - Trip running (status in_progress): "To <drop-off>", Time / Distance / Price now (gold), waiting row, fare details, Call / Message / Cancel, ONE gold "End trip".
   - Trip billed (status arrived): "Collect ETB x cash" (cash) or "Waiting for <name> to pay", the trip price, "You keep ETB x" (never a percent).
   The old card (#active-ride-container) stays in the page, hidden: the release bundle redraws it and keeps the meter, the waiting clock and the breakdown in it,
   so this screen reads its numbers (#meter-km, #meter-fare, #wait-status-text, #etel-live-breakdown) and presses the real functions
   (arrivedRide, toggleWaitFee, navigateTo, RideChat.open, cancelRide, showRoutePath). No server change.
   Not drawn: the gold cash-received button of the picture. The server has no driver step for it: the RIDER confirms the payment (customer_confirm_arrival).
   Asking the owner whether a driver "cash received" step should be built. The stars for the rider keep coming from driver-rate-rider.js after the trip. */
(function () {
  'use strict';
  if (window.__etelDriverOnTrip) return; window.__etelDriverOnTrip = true;
  var T = { en: { cashin: 'Cash received', cashnote: 'Tap Cash received when you have the money. {n} can also confirm in the Etel app.', cdone: 'Trip finished', cfail: 'Could not finish the trip. Try again.', cend: 'This trip is not ready to be paid yet. Press End trip first.', cinapp: 'This trip is paid in the app. The rider\'s payment finishes it.', creview: 'This fare is high, so the office will check it first. You do not need to do anything.', csend: 'Sending...', showdet: 'Show fare details', hidedet: 'Hide fare details', fbase: 'Base fare', fdist: 'Distance', fwait: 'Waiting', fsub: 'Subtotal', fsurge: 'Surge', fmin: 'Minimum fare applied', ftot: 'Total', fmins: 'min', to: 'To {n}', time: 'Time', dist: 'Distance', price: 'Price now', km: 'km', waiting: 'Waiting for rider', nowait: 'Not waiting', startw: 'Start waiting', stopw: 'Stop waiting', maps: 'Open in Maps', details: 'Fare details', path: 'Route so far', end: 'End trip', call: 'Call', msg: 'Message', cancel: 'Cancel', drop: 'your drop-off', rider: 'the rider', done: 'Trip done', collect: 'Collect', cash: 'cash', waitpay: 'Waiting for {n} to pay', trip: 'Trip', keep: 'You keep', confirm: '{n} confirms the payment in the Etel app. This screen closes by itself.' }, am: { cashin: '\u1308\u1295\u12d8\u1265 \u1270\u1240\u1265\u12eb\u1208\u1201', cashnote: '\u1308\u1295\u12d8\u1261\u1295 \u1232\u1240\u1260\u1209 \u00ab\u1308\u1295\u12d8\u1265 \u1270\u1240\u1265\u12eb\u1208\u1201\u00bb \u12ed\u1295\u12a9\u1362 {n} \u1260\u12a2\u1275\u12a4\u120d \u1218\u1270\u130d\u1260\u122a\u12eb\u121d \u121b\u1228\u130b\u1308\u1325 \u12ed\u127d\u120b\u120d\u1362', cdone: '\u1309\u12de \u1270\u1320\u1293\u124b\u120d', cfail: '\u1309\u12de\u12cd\u1295 \u1218\u1328\u1228\u1235 \u12a0\u120d\u1270\u127b\u1208\u121d\u1362 \u12a5\u1295\u12f0\u1308\u1293 \u12ed\u121e\u12ad\u1229\u1362', cend: '\u12ed\u1205 \u1309\u12de \u1308\u1293 \u12ad\u134d\u12eb \u12a0\u120d\u12f0\u1228\u1230\u121d\u1362 \u1218\u1300\u1218\u122a\u12eb \u00ab\u1309\u12de \u1328\u122d\u1235\u00bb \u12ed\u1295\u12a9\u1362', cinapp: '\u12ed\u1205 \u1309\u12de \u1260\u1218\u1270\u130d\u1260\u122a\u12eb \u12ed\u12a8\u1348\u120b\u120d\u1362 \u12e8\u1270\u1233\u134b\u122a\u12cd \u12ad\u134d\u12eb \u1309\u12de\u12cd\u1295 \u12ed\u1328\u122d\u1230\u12cb\u120d\u1362', creview: '\u12ed\u1205 \u12ad\u134d\u12eb \u12a8\u1270\u12c8\u1230\u1290\u12cd \u1308\u12f0\u1265 \u1260\u120b\u12ed \u1235\u1208\u1206\u1290 \u1218\u1300\u1218\u122a\u12eb \u1262\u122e\u12cd \u12eb\u12e8\u12cb\u120d\u1362 \u121d\u1295\u121d \u121b\u12f5\u1228\u130d \u12a0\u12eb\u1235\u1348\u120d\u130d\u12ce\u1275\u121d\u1362', csend: '\u1260\u1218\u120b\u12ad \u120b\u12ed...', showdet: '\u12e8\u12ad\u134d\u12eb \u12dd\u122d\u12dd\u122d \u12a0\u1233\u12ed', hidedet: '\u12e8\u12ad\u134d\u12eb \u12dd\u122d\u12dd\u122d \u12f0\u1265\u1245', fbase: '\u1218\u1290\u123b \u12cb\u130b', fdist: '\u122d\u1240\u1275', fwait: '\u1218\u1320\u1260\u1245', fsub: '\u1295\u12d1\u1235 \u12f5\u121d\u122d', fsurge: '\u12e8\u1275\u122b\u134a\u12ad \u132d\u121b\u122a', fmin: '\u12dd\u1245\u1270\u129b \u12ad\u134d\u12eb \u1270\u1328\u121d\u122f\u120d', ftot: '\u12f5\u121d\u122d', fmins: '\u12f0\u1242\u1243', to: '\u12c8\u12f0 {n}', time: '\u130a\u12dc', dist: '\u122d\u1240\u1275', price: '\u12a0\u1201\u1295 \u12cb\u130b', km: '\u12aa\u121c', waiting: '\u1270\u1233\u134b\u122a\u1295 \u1218\u1320\u1260\u1245', nowait: '\u12a0\u12ed\u1320\u1265\u1241\u121d', startw: '\u1218\u1320\u1260\u1245 \u1300\u121d\u122d', stopw: '\u1218\u1320\u1260\u1245 \u12a0\u1241\u121d', maps: '\u1260\u12ab\u122d\u1273 \u12ad\u1348\u1275', details: '\u12e8\u12ad\u134d\u12eb \u12dd\u122d\u12dd\u122d', path: '\u12a5\u1235\u12ab\u1201\u1295 \u1218\u1295\u1308\u12f5', end: '\u1309\u12de \u1328\u122d\u1235', call: '\u12f0\u12cd\u120d', msg: '\u1218\u120d\u12a5\u12ad\u1275', cancel: '\u1230\u122d\u12dd', drop: '\u1218\u12f5\u1228\u123b\u12ce', rider: '\u1270\u1233\u134b\u122a\u12cd', done: '\u1309\u12de \u1270\u1320\u1293\u124b\u120d', collect: '\u1270\u1240\u1260\u120d', cash: '\u1260\u1325\u122c \u1308\u1295\u12d8\u1265', waitpay: '\u12ad\u134d\u12eb \u12a8{n} \u1260\u1218\u1320\u1260\u1245 \u120b\u12ed', trip: '\u1309\u12de', keep: '\u12e8\u121a\u1240\u122d\u120d\u12ce\u1275', confirm: '{n} \u12ad\u134d\u12eb\u12cd\u1295 \u1260\u12a2\u1275\u12a4\u120d \u1218\u1270\u130d\u1260\u122a\u12eb \u12eb\u1228\u130b\u130d\u1323\u120d\u1362 \u12ed\u1205 \u1308\u133d \u1260\u122b\u1231 \u12ed\u12d8\u130b\u120d\u1362' } }, root = null, sig = '', rate = null, openDetails = false;
  var detId = 0, turned = false;
  function num2(v) { v = parseFloat(v); return isFinite(v) ? v : 0; }
  function fareRows(r) {
    var wait = num2(r.fare_wait), mult = num2(r.fare_surge_mult) || 1, surge = num2(r.fare_surge_etb), floor = num2(r.fare_floor_topup), km = num2(r.traveled_km != null ? r.traveled_km : r.distance_km);
    function row(l, s, v, c) { return '<div class="d5-fr' + (c ? ' ' + c : '') + '"><span>' + esc(l) + (s ? ' <i data-no-i18n>' + esc(s) + '</i>' : '') + '</span><b data-no-i18n>ETB ' + Math.round(v) + '</b></div>'; }
    var h = row(tx('fbase'), '', num2(r.fare_base)) + row(tx('fdist'), km.toFixed(2) + ' ' + tx('km'), num2(r.fare_distance));
    if (wait > 0) h += row(tx('fwait'), Math.round(num2(r.wait_minutes)) + ' ' + tx('fmins'), wait);
    h += row(tx('fsub'), '', r.fare_subtotal != null ? num2(r.fare_subtotal) : num2(r.fare_base) + num2(r.fare_distance) + wait, 'd5-fsub');
    if (mult > 1 && surge > 0) h += row(tx('fsurge'), mult.toFixed(1) + 'x', surge);
    if (floor > 0) h += row(tx('fmin'), '', floor);
    return h + row(tx('ftot'), '', fareNow(r), 'd5-ftot');
  }
  function lang() { try { return localStorage.getItem('etel_lang') === 'am' ? 'am' : 'en'; } catch (e) { return 'en'; } }
  function tx(k, n) { var l = T[lang()] || T.en; var v = l[k] == null ? T.en[k] : l[k]; return n == null ? v : v.replace('{n}', n); }
  function esc(s) { return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'); }
  function $(i) { return document.getElementById(i); }
  function ic(n) { return '<svg class="d5-ic" aria-hidden="true" width="20" height="20"><use href="../img/etel-icons.svg#i-' + n + '"/></svg>'; }
  function num(v) { v = parseFloat(v); return isFinite(v) ? v : 0; }
  function ride() { var r = window.DRV && DRV.activeRide; return r && r.id && (r.status === 'in_progress' || r.status === 'arrived') ? r : null; }
  function first(n) { var p = String(n || '').trim().split(/\s+/)[0]; return p || tx('rider'); }
  function skey(id) { return 'etel_d5_start_' + id; }
  function startedAt(r) {   /* the server sends no start time on the active ride: the phone remembers when it first saw the trip running */
    var t = Date.parse(r.started_at || r.trip_started_at || ''); if (!isNaN(t)) return t;
    try { var v = parseInt(localStorage.getItem(skey(r.id)), 10); if (v) return v; localStorage.setItem(skey(r.id), String(Date.now())); } catch (e) { /* not saved */ }
    return Date.now();
  }
  function token() { try { return (window.Auth && Auth.getToken) ? Auth.getToken() : (localStorage.getItem('etel_token') || ''); } catch (e) { return ''; } }
  function apiUrl() { return (window.ETEL && window.ETEL.api) ? window.ETEL.api : '/delivery/api/boot.php'; }
  function loadRate() {
    if (!token()) return;
    fetch(apiUrl(), { method: 'POST', headers: { 'Content-Type': 'application/json', 'Authorization': 'Bearer ' + token() }, body: JSON.stringify({ action: 'driver_get_commission' }) })
      .then(function (r) { return r.json(); }).then(function (j) { var v = j && j.success && j.data ? parseFloat(j.data.rate) : NaN; if (v >= 0 && v <= 0.5) { rate = v; sig = ''; paint(); } }).catch(function () {});
  }
  function clock(ms) { var s = Math.max(0, Math.floor(ms / 1000)), m = Math.floor(s / 60); return m + ':' + ('0' + (s - 60 * m)).slice(-2); }
  function txt(id) { var e = $(id); return e ? e.textContent.trim() : ''; }
  function meter(r) {   /* live numbers: the bundle keeps them in the hidden old card */
    var km = parseFloat(txt('meter-km')); if (!isFinite(km)) km = num(r.traveled_km != null ? r.traveled_km : r.distance_km);
    var fare = parseFloat(txt('meter-fare').replace(/[^0-9.]/g, '')); if (!isFinite(fare)) fare = num(r.meter_fare != null ? r.meter_fare : (r.fare_final || r.fare_estimate || r.fare));
    return { km: km, fare: fare };
  }
  function fareNow(r) { return num(r.fare_total != null ? r.fare_total : (r.fare_final || r.meter_fare || r.fare_estimate || r.fare)); }
  /* After End trip the server settles fare_final (cash_due = the cash part of it). fare_total is only the price of the meter.
     arrived + fare = the answer to End trip itself, before the next update brings fare_final. */
  function settled(r) { return r.arrived === true && r.fare != null ? num(r.fare) : (r.fare_final != null ? num(r.fare_final) : fareNow(r)); }
  function toCollect(r) { return r.cash_due != null ? num(r.cash_due) : settled(r); }
  function noKeep(r) { return rate == null || r.is_group === true || num(r.promo_discount) > 0; }   /* a promo is topped up by Etel and a group is paid in shares: no wrong sum here */
  function place(a) { var p = String(a || '').split(',')[0].trim(); return p || tx('drop'); }
  function sheetBg() {   /* End trip sticks above the tab bar: a solid band of the sheet colour keeps the links that scroll under it from showing through */
    var sh = $('req-sheet'), c = sh ? getComputedStyle(sh).backgroundColor : ''; if (!c || /rgba\(.*,\s*0\)$/.test(c) || c === 'transparent') { c = getComputedStyle(document.body).backgroundColor; }
    if (root && c) root.style.setProperty('--d5-sheet', c);
  }
  function build() {
    var sheet = $('req-sheet'); if (!sheet || $('d5-trip')) return;
    root = document.createElement('section'); root.id = 'd5-trip'; root.hidden = true;
    sheet.insertBefore(root, sheet.firstChild);
    root.addEventListener('click', onClick);
  }
  function trio(r, noCancel) {
    var ph = r.passenger_phone || (r.passenger && r.passenger.phone) || '';
    return '<div class="d5-trio">' + (ph ? '<a class="d5-sec" href="tel:' + esc(ph) + '">' + ic('phone') + '<span>' + esc(tx('call')) + '</span></a>' : '<span class="d5-sec" aria-disabled="true">' + ic('phone') + '<span>' + esc(tx('call')) + '</span></span>') +
      '<button type="button" class="d5-sec" data-a="chat">' + ic('message') + '<span>' + esc(tx('msg')) + '</span></button>' +
      (noCancel ? '' : '<button type="button" class="d5-sec" data-a="cancel">' + ic('x') + '<span>' + esc(tx('cancel')) + '</span></button>') + '</div>';
  }
  function renderTrip(r) {
    var m = meter(r), w = txt('wait-status-text') || tx('nowait'), wOn = /^[^\u0000-@]*\s*\d+:\d\d/.test(w) || w.indexOf(':') > 0, btn = txt('wait-toggle-btn').replace(/^[^A-Za-z\u1200-\u137f]+/, '').trim();
    var det = openDetails ? '<div class="d5-det" id="d5-det">' + fareRows(r) + '</div>' : '';
    root.innerHTML = '<h2 class="d5-h">' + esc(tx('to', place(r.dropoff_address))) + '</h2>' +
      '<p class="d5-sub">' + esc(r.dropoff_address || '') + '</p>' +
      '<div class="d5-kpis"><div><span>' + esc(tx('time')) + '</span><b id="d5-time" data-no-i18n>' + clock(Date.now() - startedAt(r)) + '</b></div>' +
      '<div><span>' + esc(tx('dist')) + '</span><b id="d5-km" data-no-i18n>' + m.km.toFixed(1) + ' ' + esc(tx('km')) + '</b></div>' +
      '<div><span>' + esc(tx('price')) + '</span><b class="d5-money" id="d5-fare" data-no-i18n>' + Math.round(m.fare) + '</b></div></div>' +
      '<div class="d5-wait" data-on="' + (wOn ? '1' : '0') + '"><div><span>' + esc(tx('waiting')) + '</span><b id="d5-wtxt" data-no-i18n>' + esc(w) + '</b></div>' +
      '<button type="button" class="d5-sec d5-wbtn" data-a="wait">' + ic('clock') + '<span>' + esc(wOn ? tx('stopw') : tx('startw')) + '</span></button></div>' +
      '<div class="d5-links"><button type="button" class="d5-link" data-a="maps">' + ic('route') + '<span>' + esc(tx('maps')) + '</span></button>' +
      '<button type="button" class="d5-link d5-detbtn" data-a="det" aria-expanded="' + (openDetails ? 'true' : 'false') + '" aria-controls="d5-det">' + ic(openDetails ? 'up' : 'down') + '<span>' + esc(tx(openDetails ? 'hidedet' : 'showdet')) + '</span></button>' +
      '<button type="button" class="d5-link" data-a="path"><span>' + esc(tx('path')) + '</span></button></div>' + det + trio(r) +
      '<button type="button" class="d5-main" data-a="end">' + ic('check') + '<span>' + esc(tx('end')) + '</span></button>';
  }
  function renderPay(r) {
    var fare = settled(r), due = toCollect(r), cash = String(r.payment_method || '').toLowerCase() === 'cash', nm = first(r.passenger_name || (r.passenger && r.passenger.name)), m = meter(r);
    var keep = noKeep(r) ? null : Math.round(fare * (1 - rate) * 100) / 100;
    root.innerHTML = '<p class="d5-sub d5-first">' + esc(tx('done') + ' \u00b7 ' + m.km.toFixed(1) + ' ' + tx('km')) + '</p>' +
      '<h2 class="d5-h">' + (cash ? esc(tx('collect')) + ' <span class="d5-money">ETB ' + Math.round(due) + '</span> ' + esc(tx('cash')) : esc(tx('waitpay', nm)) + ' <span class="d5-money">ETB ' + Math.round(due) + '</span>') + '</h2>' +
      '<div class="d5-rows"><div class="d5-row"><span>' + esc(tx('trip')) + '</span><b data-no-i18n>' + fare.toFixed(2) + '</b></div>' +
      (keep == null ? '' : '<div class="d5-row d5-tot"><span>' + esc(tx('keep')) + '</span><b data-no-i18n>' + keep.toFixed(2) + '</b></div>') + '</div>' +
      '<p class="d5-note">' + esc(tx(cash ? 'cashnote' : 'confirm', nm)) + '</p>' +
      (cash ? '<p class="d5-msg" id="d5-msg" role="status" data-no-i18n></p>' : '') + trio(r, true) +
      (cash ? '<button type="button" class="d5-main" id="d5-cashin" data-a="cashin">' + ic('check') + '<span>' + esc(tx('cashin')) + '</span></button>' : '');   /* the gold button last: it sticks to the bottom, like End trip */
  }
  function toTop() { for (var e = root; e; e = e.parentElement) if (e.scrollTop) e.scrollTop = 0; }
  function paint() {
    build(); if (!root) return;
    var r = ride(), st = r ? (r.status === 'arrived' ? 'pay' : 'trip') : '';
    var cur = document.documentElement.getAttribute('data-d5') || '';
    if (cur !== st) { if (st) document.documentElement.setAttribute('data-d5', st); else document.documentElement.removeAttribute('data-d5'); turned = st === 'pay'; }
    if (!r) { if (!root.hidden) { root.hidden = true; root.innerHTML = ''; } sig = ''; return; }
    if (detId !== r.id) { detId = r.id; openDetails = false; }
    var m = meter(r), s = r.id + '|' + st + '|' + lang() + '|' + txt('wait-status-text') + '|' + txt('wait-toggle-btn') + '|' + openDetails + '|' + (st === 'pay' ? settled(r) + '|' + toCollect(r) + '|' + noKeep(r) + '|' + rate : '') + '|' + (r.dropoff_address || '') + '|' + (r.passenger_name || '') + '|' + (r.payment_method || '');
    if (s !== sig) { sig = s; if (st === 'trip') renderTrip(r); else renderPay(r); root.hidden = false; sheetBg(); }
    if (turned) { turned = false; toTop(); }   /* the money page starts at its amount, also when the trip page was scrolled down */
    if (st === 'trip') {   /* the three live numbers change every second or so: update the text only */
      var a = $('d5-time'), b = $('d5-km'), c = $('d5-fare');
      if (a) { var v = clock(Date.now() - startedAt(r)); if (a.textContent !== v) a.textContent = v; }
      if (b) { var k = m.km.toFixed(1) + ' ' + tx('km'); if (b.textContent !== k) b.textContent = k; }
      if (c) { var f = String(Math.round(m.fare)); if (c.textContent !== f) c.textContent = f; }
      if (openDetails) { var d = $('d5-det'), fr = fareRows(r); if (d && d.innerHTML !== fr) d.innerHTML = fr; }
    }
  }
  /* "Cash received": the driver finishes a CASH trip himself (api driver_cash_received; the rider can still confirm in the app, or the server closes it later). */
  function setMsg(s, bad) { var m = $('d5-msg'); if (!m) return; m.textContent = s || ''; m.className = 'd5-msg' + (bad ? ' bad' : ''); if (s && bad) { try { m.scrollIntoView({ block: 'center', behavior: 'smooth' }); } catch (e) { /* the driver can scroll */ } } }
  function cashErr(m) {
    m = String(m || '');
    if (/End trip/i.test(m)) return tx('cend');
    if (/paid in the app/i.test(m)) return tx('cinapp');
    if (/review limit|office/i.test(m)) return tx('creview');
    return tx('cfail');
  }
  /* the server has finished the trip: take the old card and the "Awaiting payment" bar down too. Nothing else does it once DRV.activeRide is empty. */
  function endTripOnScreen(id) {
    if (!window.DRV || (DRV.activeRide && DRV.activeRide.id !== id)) return;
    if (DRV.arrivedPoll) { clearInterval(DRV.arrivedPoll); DRV.arrivedPoll = null; }
    DRV.activeRide = null;
    if (typeof window.renderActiveRide === 'function') window.renderActiveRide(null);
    if (typeof window.checkActiveRide === 'function') window.checkActiveRide();   /* today's money */
  }
  function cashIn(b, r) {
    if (!r || b.disabled) return;
    b.disabled = true; setMsg(tx('csend'), false);
    fetch(apiUrl(), { method: 'POST', headers: { 'Content-Type': 'application/json', 'Authorization': 'Bearer ' + token() }, body: JSON.stringify({ action: 'driver_cash_received', ride_id: r.id }) })
      .then(function (x) { return x.json(); })
      .then(function (j) {
        if (j && j.success) {
          setMsg(tx('cdone'), false);
          try { if (typeof window.showDriverToast === 'function') window.showDriverToast(tx('cdone'), 'ok'); } catch (er) { /* the screen shows it */ }
          try { endTripOnScreen(r.id); } catch (er) { /* a refresh clears it */ }
          try { if (window.EtelPullRefresh) window.EtelPullRefresh(); } catch (er) { /* optional */ }
          paint();
        } else { b.disabled = false; setMsg(cashErr(j && j.message), true); }
      }, function () { b.disabled = false; setMsg(tx('cfail'), true); });
  }
  function onClick(e) {
    var b = e.target.closest && e.target.closest('[data-a]'); if (!b) return; var a = b.getAttribute('data-a'), r = ride(); if (!r) return;
    try {
      if (a === 'end' && typeof window.arrivedRide === 'function') window.arrivedRide(r.id);
      else if (a === 'wait' && typeof window.toggleWaitFee === 'function') window.toggleWaitFee();
      else if (a === 'maps' && typeof window.navigateTo === 'function') window.navigateTo(parseFloat(r.dropoff_lat || 0), parseFloat(r.dropoff_lng || 0));
      else if (a === 'path' && typeof window.showRoutePath === 'function') window.showRoutePath(r.id || 0);
      else if (a === 'det') { openDetails = !openDetails; sig = ''; paint(); }
      else if (a === 'cashin') cashIn(b, r);
      else if (a === 'chat' && typeof RideChat === 'object') RideChat.open(r.id || 0, 'driver');
      else if (a === 'cancel' && typeof window.cancelRide === 'function') window.cancelRide(r.id || 0);
    } catch (er) { /* a missing helper must not break the screen */ }
  }
  function startUp() { paint(); loadRate(); setInterval(paint, 1000); window.addEventListener('etel:lang', function () { sig = ''; paint(); }); }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', startUp); else startUp();
})();
