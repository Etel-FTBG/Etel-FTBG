/* ETEL Driver D4 (Phase 2): To pickup and the trip PIN (pictures 4 and 5). Additive script, phones only.
   While a trip is accepted (status accepted / driver_assigned) the sheet shows:
   - To pickup: "Pick up <name>", the pickup place with km and minutes, Open in Maps (blue), Call / Message / Cancel, ONE gold button "I have arrived".
   - After "I have arrived": "Ask <name> for the trip PIN", the waiting time, 4 boxes, a number pad, and a gold "Start trip" that works only with 4 digits.
   The old card (#active-ride-container) stays in the page, hidden (the release bundle redraws it and other scripts read it).
   Start trip = the server action driver_start_ride WITH the pin (same rule as before: api/lib/ride_pin.php). A street hail, a trip the rule exempts, or the rule switched off
   can be started with the link "Start without it": the server decides. No server change. "I have arrived" is only a screen on this phone (no server step). */
(function () {
  'use strict';
  if (window.__etelDriverTrip) return; window.__etelDriverTrip = true;
  var T = { en: { pick: 'Pick up {n}', call: 'Call', msg: 'Message', cancel: 'Cancel', arr: 'I have arrived', maps: 'Open in Maps', ask: 'Ask {n} for the trip PIN', wait: 'Waiting', start: 'Start trip', starting: 'Starting', wrong: 'Wrong PIN. Check it with the rider.', locked: 'Too many wrong PINs. Ask the rider to cancel and book again, or contact support.', nopin: 'No PIN for this trip? Start without it', back: 'Back', del: 'Delete digit', digits: 'digits entered', km: 'km', min: 'min', err: 'Could not start the trip. Try again.', rider: 'the rider', away: 'away' }, am: { pick: '\u12ed\u12cd\u1230\u12f1\u1366 {n}', call: '\u12f0\u12cd\u120d', msg: '\u1218\u120d\u12a5\u12ad\u1275', cancel: '\u1230\u122d\u12dd', arr: '\u12f0\u122d\u123b\u1208\u1201', maps: '\u1260\u12ab\u122d\u1273 \u12ad\u1348\u1275', ask: '\u12e8\u1309\u12de \u1352\u1295 \u12a8{n} \u12ed\u1320\u12ed\u1241', wait: '\u1218\u1320\u1260\u1245', start: '\u1309\u12de \u1300\u121d\u122d', starting: '\u1260\u1218\u1300\u1218\u122d \u120b\u12ed', wrong: '\u12e8\u1270\u1233\u1233\u1270 \u1352\u1295\u1362 \u12a8\u1270\u1233\u134b\u122a\u12cd \u130b\u122d \u12eb\u1228\u130b\u130d\u1321\u1362', locked: '\u1265\u12d9 \u12e8\u1270\u1233\u1233\u1271 \u1352\u1296\u127d\u1362 \u1270\u1233\u134b\u122a\u12cd \u1309\u12de\u12cd\u1295 \u1230\u122d\u12de \u12a5\u1295\u12f0\u1308\u1293 \u12ed\u12d8\u12dd \u12c8\u12ed\u121d \u12f5\u130b\u134d\u1295 \u12eb\u130d\u1299\u1362', nopin: '\u1208\u12da\u1205 \u1309\u12de \u1352\u1295 \u12e8\u1208\u121d? \u12eb\u1208 \u1352\u1295 \u1300\u121d\u122d', back: '\u1270\u1218\u1208\u1235', del: '\u12a0\u1203\u12dd \u12a0\u1325\u134b', digits: '\u12a0\u1203\u12de\u127d \u1308\u1265\u1270\u12cb\u120d', km: '\u12aa\u121c', min: '\u12f0\u1242\u1243', err: '\u1309\u12de\u12cd\u1295 \u1218\u1300\u1218\u122d \u12a0\u120d\u1270\u127b\u1208\u121d\u1362 \u12a5\u1295\u12f0\u1308\u1293 \u12ed\u121e\u12ad\u1229\u1362', rider: '\u1270\u1233\u134b\u122a\u12cd', away: '\u12ed\u122d\u1243\u120d' } };
  var root = null, sig = '', digits = '', busy = false, msg = '', msgKind = '';
  function lang() { try { return localStorage.getItem('etel_lang') === 'am' ? 'am' : 'en'; } catch (e) { return 'en'; } }
  function tx(k, n) { var l = T[lang()] || T.en; var v = l[k] == null ? T.en[k] : l[k]; return n == null ? v : v.replace('{n}', n); }
  function esc(s) { return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'); }
  function $(i) { return document.getElementById(i); }
  function ic(n) { return '<svg class="d4-ic" aria-hidden="true" width="20" height="20"><use href="../img/etel-icons.svg#i-' + n + '"/></svg>'; }
  function ride() { var r = window.DRV && DRV.activeRide; return r && r.id && (r.status === 'accepted' || r.status === 'driver_assigned') ? r : null; }
  function skey(id) { return 'etel_d4_arrived_' + id; }
  function arrivedAt(id) { try { return parseInt(localStorage.getItem(skey(id)), 10) || 0; } catch (e) { return 0; } }
  function setArrived(id, on) { try { if (on) localStorage.setItem(skey(id), String(Date.now())); else localStorage.removeItem(skey(id)); } catch (e) { /* not saved: the screen still works */ } }
  function first(n) { var p = String(n || '').trim().split(/\s+/)[0]; return p || tx('rider'); }
  function km(a, b, c, d) { var R = 6371, r = Math.PI / 180, x = (c - a) * r, y = (d - b) * r, h = Math.sin(x / 2) * Math.sin(x / 2) + Math.cos(a * r) * Math.cos(c * r) * Math.sin(y / 2) * Math.sin(y / 2); return 2 * R * Math.asin(Math.sqrt(h)); }
  function away(r) {   /* km and minutes to the pickup: the route badge of the bundle when it has them, else a straight line x1.3 at 20 km/h */
    var b = $('route-eta-badge'), t = b ? b.textContent : '', m = t.match(/(\d+)\s*min/i), k = t.match(/([\d.]+)\s*km/i);
    if (m && k) return { km: parseFloat(k[1]), min: parseInt(m[1], 10) };
    var D = window.DRV || {}, la = parseFloat(r.pickup_lat), ln = parseFloat(r.pickup_lng);
    if (D.currentLat && la && ln) { var d = km(D.currentLat, D.currentLng, la, ln) * 1.3; return { km: d, min: Math.max(1, Math.round(d * 3)) }; }
    return null;
  }
  function clock(ms) { var s = Math.max(0, Math.floor(ms / 1000)); return Math.floor(s / 60) + ':' + ('0' + (s - 60 * Math.floor(s / 60))).slice(-2); }
  function build() {
    var sheet = $('req-sheet'); if (!sheet || $('d4-trip')) return;
    root = document.createElement('section'); root.id = 'd4-trip'; root.setAttribute('data-no-i18n', ''); root.hidden = true;
    sheet.insertBefore(root, sheet.firstChild);
    root.addEventListener('click', onClick);
    document.addEventListener('keydown', onKey);
  }
  function render(r, arr) {
    var nm = first(r.passenger_name || (r.passenger && r.passenger.name)), ph = r.passenger_phone || (r.passenger && r.passenger.phone) || '', a = away(r), h;
    if (!arr) {
      h = '<h2 class="d4-h">' + esc(tx('pick', nm)) + '</h2>' +
        '<p class="d4-sub">' + esc(r.pickup_address || '') + (a ? ' <span class="d4-far" data-no-i18n>&middot; ' + a.km.toFixed(1) + ' ' + esc(tx('km')) + ' &middot; ' + a.min + ' ' + esc(tx('min')) + '</span>' : '') + '</p>' +
        '<button type="button" class="d4-link" data-a="maps">' + ic('route') + '<span>' + esc(tx('maps')) + '</span></button>' +
        '<div class="d4-trio">' + (ph ? '<a class="d4-sec" href="tel:' + esc(ph) + '">' + ic('phone') + '<span>' + esc(tx('call')) + '</span></a>' : '<span class="d4-sec" aria-disabled="true">' + ic('phone') + '<span>' + esc(tx('call')) + '</span></span>') +
        '<button type="button" class="d4-sec" data-a="chat">' + ic('message') + '<span>' + esc(tx('msg')) + '</span></button>' +
        '<button type="button" class="d4-sec" data-a="cancel">' + ic('x') + '<span>' + esc(tx('cancel')) + '</span></button></div>' +
        '<button type="button" class="d4-main" data-a="arrived">' + ic('check') + '<span>' + esc(tx('arr')) + '</span></button>';
    } else {
      var boxes = ''; for (var i = 0; i < 4; i++) boxes += '<span class="d4-box' + (i === digits.length ? ' on' : '') + '" data-no-i18n>' + (digits.charAt(i) ? esc(digits.charAt(i)) : '') + '</span>';
      var pad = ''; ['1', '2', '3', '4', '5', '6', '7', '8', '9'].forEach(function (d) { pad += '<button type="button" class="d4-key" data-k="' + d + '" data-no-i18n>' + d + '</button>'; });
      pad += '<span></span><button type="button" class="d4-key" data-k="0" data-no-i18n>0</button><button type="button" class="d4-key" data-k="del" aria-label="' + esc(tx('del')) + '">' + ic('x') + '</button>';
      h = '<div class="d4-top"><button type="button" class="d4-back" data-a="back" aria-label="' + esc(tx('back')) + '">' + ic('left') + '</button>' +
        '<h2 class="d4-h">' + esc(tx('ask', nm)) + '</h2></div>' +
        '<p class="d4-sub d4-wait">' + ic('clock') + '<span>' + esc(tx('wait')) + ' <b id="d4-clock" data-no-i18n>0:00</b></span></p>' +
        '<div class="d4-boxes" role="group" aria-label="PIN">' + boxes + '</div><p class="d4-msg" id="d4-msg" role="alert"></p><p class="d4-sr" id="d4-sr" aria-live="polite"></p>' +
        '<div class="d4-pad">' + pad + '</div>' +
        '<button type="button" class="d4-main" data-a="start"' + (digits.length < 4 || busy ? ' disabled' : '') + '>' + ic('right') + '<span>' + esc(busy ? tx('starting') : tx('start')) + '</span></button>' +
        '<button type="button" class="d4-link d4-nopin" data-a="nopin"><span>' + esc(tx('nopin')) + '</span></button>';
    }
    root.innerHTML = h; root.hidden = false;
    var m = $('d4-msg'); if (m) { m.textContent = msg; m.setAttribute('data-kind', msgKind); }
  }
  function paint() {
    build(); if (!root) return;
    var r = ride(), st = r ? (arrivedAt(r.id) ? 'pin' : 'pickup') : '';
    var cur = document.documentElement.getAttribute('data-d4') || '';
    if (cur !== st) { if (st) document.documentElement.setAttribute('data-d4', st); else document.documentElement.removeAttribute('data-d4'); }
    if (!r) { if (!root.hidden) { root.hidden = true; root.innerHTML = ''; } sig = ''; digits = ''; msg = ''; busy = false; return; }
    var s = r.id + '|' + st + '|' + digits + '|' + busy + '|' + lang() + '|' + (r.passenger_name || '') + '|' + (r.pickup_address || '') + '|' + Math.round((away(r) || { km: 0 }).km * 10) + '|' + msg;
    if (s !== sig) { sig = s; render(r, st === 'pin'); }
    var c = $('d4-clock'); if (c && arrivedAt(r.id)) { var v = clock(Date.now() - arrivedAt(r.id)); if (c.textContent !== v) c.textContent = v; }
  }
  function key(d) {
    if (busy) return;
    if (d === 'del') digits = digits.slice(0, -1); else if (digits.length < 4) digits += d;
    msg = ''; msgKind = ''; paint();
    var s = $('d4-sr'); if (s) s.textContent = digits.length + ' ' + tx('digits');
  }
  function onKey(e) {
    if (!root || root.hidden || document.documentElement.getAttribute('data-d4') !== 'pin') return;
    var t = e.target && e.target.tagName; if (t === 'INPUT' || t === 'TEXTAREA' || t === 'SELECT') return;
    if (/^[0-9]$/.test(e.key)) { key(e.key); } else if (e.key === 'Backspace') { key('del'); } else if (e.key === 'Enter' && digits.length === 4) { start(true); }
  }
  function opened(r) {   /* what the old startRide does when the trip starts */
    try { if (window.DRV && DRV.activeRide) { DRV.activeRide.status = 'in_progress'; if (typeof window.renderActiveRide === 'function') window.renderActiveRide(DRV.activeRide); } } catch (e) {}
    try { if (typeof window.showDriverToast === 'function') window.showDriverToast('Ride started! Drive safely', 'ok'); } catch (e) {}
    try { var D = window.DRV.activeRide; if (D && D.dropoff_lat && !isNaN(parseFloat(D.dropoff_lat)) && typeof window.drawRoute === 'function') window.drawRoute({ lat: parseFloat(D.dropoff_lat), lng: parseFloat(D.dropoff_lng) }); } catch (e) {}
    setArrived(r.id, false);
  }
  function apiUrl() { return (window.ETEL && window.ETEL.api) ? window.ETEL.api : '/delivery/api/boot.php'; }
  function start(withPin) {
    var r = ride(); if (!r || busy) return;
    if (withPin && digits.length < 4) return;
    if (!withPin) { if (typeof window.startRide === 'function') { setArrived(r.id, false); window.startRide(r.id); } return; }   /* the old path (ride-pin.js asks for the PIN if the server wants one) */
    busy = true; msg = ''; paint();
    var tok = ''; try { tok = localStorage.getItem('etel_token') || ''; } catch (e) {}
    fetch(apiUrl(), { method: 'POST', headers: { 'Content-Type': 'application/json', 'Authorization': 'Bearer ' + tok }, body: JSON.stringify({ action: 'driver_start_ride', ride_id: r.id, pin: digits }) })
      .then(function (res) { return res.text().then(function (t) { var j = null; try { j = JSON.parse(t); } catch (e) {} return { s: res.status, j: j }; }); })
      .then(function (o) {
        busy = false;
        if (o.j && o.j.success) { opened(r); digits = ''; paint(); return; }
        var code = o.j && o.j.code;
        if (code === 'pin_wrong') { msg = tx('wrong'); digits = ''; } else if (code === 'pin_locked') { msg = tx('locked'); digits = ''; } else { msg = (o.j && o.j.message) || tx('err'); }
        msgKind = 'err'; paint();
      }).catch(function () { busy = false; msg = tx('err'); msgKind = 'err'; paint(); });
  }
  function onClick(e) {
    var k = e.target.closest && e.target.closest('[data-k]'); if (k) { key(k.getAttribute('data-k')); return; }
    var b = e.target.closest && e.target.closest('[data-a]'); if (!b) return; var a = b.getAttribute('data-a'), r = ride(); if (!r) return;
    try {
      if (a === 'arrived') { setArrived(r.id, true); digits = ''; msg = ''; paint(); }
      else if (a === 'back') { setArrived(r.id, false); digits = ''; msg = ''; paint(); }
      else if (a === 'start') start(true);
      else if (a === 'nopin') start(false);
      else if (a === 'maps' && typeof window.navigateTo === 'function') window.navigateTo(parseFloat(r.pickup_lat || 0), parseFloat(r.pickup_lng || 0));
      else if (a === 'chat' && window.RideChat) window.RideChat.open(r.id || 0, 'driver');
      else if (a === 'cancel' && typeof window.cancelRide === 'function') window.cancelRide(r.id || 0);
    } catch (er) {}
  }
  function startUp() { paint(); setInterval(paint, 1000); window.addEventListener('etel:lang', function () { sig = ''; paint(); }); }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', startUp); else startUp();
})();
