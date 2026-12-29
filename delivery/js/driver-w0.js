/* ETEL Driver W0: trip reliability windows. Additive script, loaded last; works over the release bundle and never edits it.
   DW1 location check before Go online (only outside the ETEL app, once a day). DW2 "GPS stopped" on a running trip.
   DW3 "Is the trip finished?" (server field still_ask; "Yes" is the normal End trip). DW8 Help with the contacts saved in Admin > ETEL app.
   It never blocks a driver and never ends a trip by itself. Amharic is a draft until a native speaker checks it. */
(function () {
  'use strict';
  if (window.__etelDriverW0) return; window.__etelDriverW0 = true;
  var GPS_AFTER = 30000, PROBE_AFTER = 20000, POLL = 30000, APK = '../apk/\u12A2E_Etel.apk';
  var BASE = (document.currentScript && document.currentScript.src) || location.href;
  var T = { en: { close: 'Close', locT: 'Use the ETEL app for trips', locS: 'Chrome stops your location when the screen sleeps.', locW: 'You can lose money', locW2: 'When GPS stops, the app cannot count all your kilometres.',
      s1: 'Open the ETEL app', s2: 'Set location to "Allow all the time"', s3: 'Go online there', get: 'Get the ETEL app', stay: 'Stay in Chrome, keep screen on',
      gpsT: 'GPS stopped {n} ago', gpsOff: 'Location permission is off', gpsS: 'Your kilometres are not counted now. Turn location on.', gpsB: 'Turn location on', sec: '{n} seconds', min: '{n} min',
      gpsDeny: 'Open your phone settings, then allow Location for this app or for Chrome.', gpsWait: 'Looking for GPS. Turn on Location on your phone and stay outside.',
      stT: 'Is the trip finished?', stS: 'The car has not moved for {n} minutes.', rider: 'Rider', dist: 'Distance', price: 'Price now', km: 'km', yes: 'Yes, end the trip', no: 'No, I am waiting', sending: 'Sending...', fail: 'No signal. Try again.',
      hT: 'Help', hS: 'Choose how to reach us.', call: 'Call Etel', none: 'Etel has not added a phone number yet.', tg: 'Telegram', tg2: 'Write to the Etel team', mail: 'Email', prob: 'Problem on this trip', prob2: 'Send it with the trip number', guides: 'Driver guides', guides2: 'Help pages',
      danger: 'In danger?', danger2: 'Press SOS first.', load: 'Loading...', lerr: 'Could not load the contacts.', retry: 'Try again', pT: 'Problem on this trip', pS: 'Trip number {n}', pL: 'What happened?', send: 'Send', sent: 'Sent. The Etel team will look at it.', need: 'Write a few words first.' },
    am: { close: '\u12dd\u130b', locT: '\u1208\u1309\u12de\u12ce\u127d ETEL \u1218\u1270\u130d\u1260\u122a\u12eb\u1295 \u12ed\u1320\u1240\u1219', locS: '\u1235\u12ad\u122a\u1291 \u1232\u1320\u134b Chrome \u1266\u1273\u12ce\u1295 \u121b\u12e8\u1275 \u12eb\u1246\u121b\u120d\u1362', locW: '\u1308\u1295\u12d8\u1265 \u120a\u12eb\u1321 \u12ed\u127d\u120b\u1209', locW2: 'GPS \u1232\u1246\u121d \u1218\u1270\u130d\u1260\u122a\u12eb\u12cd \u1201\u1209\u1295\u121d \u12aa\u120e \u121c\u1275\u122e\u127d \u1218\u1241\u1320\u122d \u12a0\u12ed\u127d\u120d\u121d\u1362',
      s1: 'ETEL \u1218\u1270\u130d\u1260\u122a\u12eb\u1295 \u12ed\u12ad\u1348\u1271', s2: '\u1266\u1273\u1295 "\u1201\u120d\u130a\u12dc \u134d\u1240\u12f5" \u12eb\u12f5\u122d\u1309', s3: '\u12a5\u12da\u12eb \u1218\u1235\u1218\u122d \u120b\u12ed \u12ed\u130d\u1261', get: 'ETEL \u1218\u1270\u130d\u1260\u122a\u12eb\u1295 \u12eb\u130d\u1299', stay: '\u1260Chrome \u12ed\u1246\u12e9\u1363 \u1235\u12ad\u122a\u1291\u1295 \u12a0\u12eb\u1325\u1349',
      gpsT: 'GPS \u12a8{n} \u1260\u134a\u1275 \u1246\u121f\u120d', gpsOff: '\u12e8\u1266\u1273 \u1348\u1243\u12f5 \u1320\u134d\u1277\u120d', gpsS: '\u12a0\u1201\u1295 \u12aa\u120e \u121c\u1275\u122e\u127d \u12a0\u12ed\u1246\u1320\u1229\u121d\u1362 \u1266\u1273\u1295 \u12eb\u1265\u1229\u1362', gpsB: '\u1266\u1273\u1295 \u12a0\u1265\u122b', sec: '{n} \u1230\u12a8\u1295\u12f5', min: '{n} \u12f0\u1242\u1243',
      gpsDeny: '\u12e8\u1235\u120d\u12ae\u1295 \u1245\u1295\u1265\u122e\u127d \u12ed\u12ad\u1348\u1271\u1293 \u1208\u12da\u1205 \u1218\u1270\u130d\u1260\u122a\u12eb \u12c8\u12ed\u121d \u1208Chrome \u1266\u1273\u1295 \u12ed\u134d\u1240\u12f1\u1362', gpsWait: 'GPS \u12a5\u12e8\u1348\u1208\u130d\u1295 \u1290\u12cd\u1362 \u1266\u1273\u1295 \u12a0\u1265\u1228\u12cd \u12a8\u1264\u1275 \u12cd\u132a \u12ed\u1241\u1219\u1362',
      stT: '\u1309\u12de\u12cd \u12a0\u120d\u124b\u120d?', stS: '\u1218\u12aa\u1293\u12cd \u1208{n} \u12f0\u1242\u1243 \u12a0\u120d\u1270\u1295\u1240\u1233\u1240\u1230\u121d\u1362', rider: '\u1270\u1233\u134b\u122a', dist: '\u122d\u1240\u1275', price: '\u12a0\u1201\u1295 \u12cb\u130b', km: '\u12aa\u121c', yes: '\u12a0\u12ce\u1363 \u1309\u12de\u12cd\u1295 \u1328\u122d\u1235', no: '\u12a0\u12ed\u1363 \u12a5\u12e8\u1320\u1260\u1245\u12a9 \u1290\u12cd', sending: '\u1260\u1218\u120b\u12ad \u120b\u12ed...', fail: '\u1218\u1235\u1218\u122d \u12e8\u1208\u121d\u1362 \u12a5\u1295\u12f0\u1308\u1293 \u12ed\u121e\u12ad\u1229\u1362',
      hT: '\u12a5\u1308\u12db', hS: '\u12a5\u1295\u12f4\u1275 \u12a5\u1295\u12f0\u121a\u12eb\u1308\u1299\u1295 \u12ed\u121d\u1228\u1321\u1362', call: '\u1208\u12a2\u1274\u120d \u12ed\u12f0\u12cd\u1209', none: '\u12a2\u1274\u120d \u1308\u1293 \u1235\u120d\u12ad \u1241\u1325\u122d \u12a0\u120b\u1235\u1308\u1263\u121d\u1362', tg: '\u1274\u120c\u130d\u122b\u121d', tg2: '\u1208\u12a2\u1274\u120d \u1261\u12f5\u1295 \u12ed\u133b\u1349', mail: '\u12a2\u121c\u12ed\u120d', prob: '\u1260\u12da\u1205 \u1309\u12de \u120b\u12ed \u127d\u130d\u122d', prob2: '\u12a8\u1309\u12de \u1241\u1325\u1229 \u130b\u122d \u12ed\u120b\u12a9', guides: '\u12e8\u12a0\u123d\u12a8\u122d\u12ab\u122a \u1218\u1218\u122a\u12eb', guides2: '\u12e8\u12a5\u1308\u12db \u1308\u133e\u127d',
      danger: '\u12a0\u12f0\u130b \u120b\u12ed \u1290\u12ce\u1275?', danger2: '\u1218\u1300\u1218\u122a\u12eb SOS \u12ed\u132b\u1291\u1362', load: '\u1260\u1218\u132b\u1295 \u120b\u12ed...', lerr: '\u12a0\u12f5\u122b\u123b\u12ce\u1279 \u1208\u12ed\u132b\u1291 \u12a0\u120d\u127b\u1209\u121d\u1362', retry: '\u12a5\u1295\u12f0\u1308\u1293 \u121e\u12ad\u122d', pT: '\u1260\u12da\u1205 \u1309\u12de \u120b\u12ed \u127d\u130d\u122d', pS: '\u12e8\u1309\u12de \u1241\u1325\u122d {n}', pL: '\u121d\u1295 \u1270\u1348\u1320\u1228?', send: '\u120b\u12ad', sent: '\u1270\u120d\u12b3\u120d\u1362 \u12e8\u12a2\u1274\u120d \u1261\u12f5\u1295 \u12ed\u1218\u1208\u12a8\u1270\u12cb\u120d\u1362', need: '\u1218\u1300\u1218\u122a\u12eb \u1325\u1242\u1275 \u1243\u120b\u1275 \u12ed\u133b\u1349\u1362' } };
  function $(i) { return document.getElementById(i); }
  function lang() { try { return localStorage.getItem('etel_lang') === 'am' ? 'am' : 'en'; } catch (e) { return 'en'; } }
  function tx(k, n) { var v = (T[lang()] || T.en)[k]; if (v == null) v = T.en[k]; return n == null ? v : v.replace('{n}', n); }
  function esc(s) { return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'); }
  function ic(n) { return '<svg class="w0-ic" aria-hidden="true"><use href="../img/etel-icons.svg#i-' + n + '"/></svg>'; }
  function get(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }
  function set(k, v) { try { localStorage.setItem(k, v); } catch (e) { /* private window */ } }
  function api(action, data) {
    var tk = (window.Auth && Auth.getToken) ? Auth.getToken() : get('etel_token');
    var body = { action: action }; for (var k in (data || {})) body[k] = data[k];
    return fetch((window.ETEL && ETEL.api) || '/delivery/api/boot.php', { method: 'POST', headers: { 'Content-Type': 'application/json', 'Authorization': 'Bearer ' + tk }, body: JSON.stringify(body) })
      .then(function (r) { return r.json(); }).then(function (j) { if (!j || !j.success) throw new Error('failed'); return j.data || {}; });
  }
  function ride() { var r = window.DRV && DRV.activeRide; return r && r.id && r.status === 'in_progress' ? r : null; }

  /* ---- one window at a time: Escape, Back and X close it; focus stays in it (SOS can always be reached) ---- */
  var win = null, kind = '', lastFocus = null, onX = null;
  function sosOpen() { var o = $('sos-overlay'); return !!o && getComputedStyle(o).display !== 'none'; }
  function open(k, title, sub, html, closed) {
    if (!win) {
      lastFocus = document.activeElement;
      win = document.createElement('div'); win.className = 'w0'; win.innerHTML = '<div class="w0-shade"></div><section class="w0-win" role="dialog" aria-labelledby="w0-t" tabindex="-1"></section>';
      document.body.appendChild(win); win.addEventListener('click', onClick);
      try { history.pushState({ w0: 1 }, ''); } catch (e) { /* no history */ }
    }
    kind = k; onX = closed || null; win.setAttribute('data-kind', k);
    var box = win.querySelector('.w0-win');
    box.innerHTML = '<div class="w0-head"><div><h2 id="w0-t">' + esc(title) + '</h2>' + (sub ? '<p>' + esc(sub) + '</p>' : '') + '</div><button type="button" class="w0-x" data-w="x" aria-label="' + esc(tx('close')) + '">' + ic('x') + '</button></div>' + html;
    box.focus();
  }
  function close(fromBack) {
    if (!win) return;
    win.parentNode.removeChild(win); win = null; kind = '';
    if (!fromBack) { try { if (history.state && history.state.w0) history.back(); } catch (e) { /* no history */ } }
    try { if (lastFocus && lastFocus.focus) lastFocus.focus(); } catch (e) { /* gone */ }
  }
  function dismiss(fromBack) { var f = onX; close(fromBack); if (f) f(); }
  window.addEventListener('popstate', function () { if (win) dismiss(true); });
  document.addEventListener('keydown', function (e) {
    if (!win || sosOpen()) return;
    if (e.key === 'Escape') { e.preventDefault(); dismiss(); return; }
    if (e.key !== 'Tab') return;
    var list = [].slice.call(win.querySelectorAll('button,a[href],textarea')), sos = $('sos-fab');
    if (sos && sos.offsetWidth) list.push(sos);
    if (!list.length) return;
    var i = list.indexOf(document.activeElement); i = e.shiftKey ? (i <= 0 ? list.length - 1 : i - 1) : (i + 1) % list.length;
    e.preventDefault(); list[i].focus();
  });

  /* ---- DW1: location check, once a day, only outside the ETEL app ---- */
  function today() { var d = new Date(); return d.getFullYear() + '-' + (d.getMonth() + 1) + '-' + d.getDate(); }
  function needCheck() { return !window.__etelHubBridge && get('etel_w0_loc_day') !== today() && !(window.DRV && DRV.isOnline); }
  function locationCheck(goOn) {
    set('etel_w0_loc_day', today());
    var ios = /iPad|iPhone|iPod/.test(navigator.userAgent), url = '';
    try { url = new URL(APK, BASE).pathname; } catch (e) { url = '/delivery/apk/' + APK.slice(7); }
    var steps = [tx('s1'), tx('s2'), tx('s3')].map(function (s, i) { return '<li><i>' + (i + 1) + '</i><span>' + esc(s) + '</span></li>'; }).join('');
    open('loc', tx('locT'), tx('locS'), '<div class="w0-note warn">' + ic('alert') + '<div><b>' + esc(tx('locW')) + '</b>' + esc(tx('locW2')) + '</div></div><ol class="w0-steps">' + steps + '</ol>' +
      (ios ? '' : '<a class="w0-btn gold" data-w="get" href="' + esc(url) + '" download>' + esc(tx('get')) + '</a>') +
      '<button type="button" class="w0-btn' + (ios ? ' gold' : '') + '" data-w="stay">' + esc(tx('stay')) + '</button>');
    win.w0Go = goOn;
  }
  function wrapOnline() {
    var real = window.goOnline; if (typeof real !== 'function' || real.w0) return;
    var w = function () { var self = this, args = arguments; if (!needCheck()) return real.apply(self, args); locationCheck(function () { real.apply(self, args); }); };
    w.w0 = true; window.goOnline = w;
  }
  /* The Home button shows "Going online..." as soon as it is pressed: ask first, before it does. */
  document.addEventListener('click', function (e) {
    var b = e.target.closest && e.target.closest('#d2-home [data-a="go"]');
    if (!b || !needCheck() || typeof window.goOnline !== 'function') return;
    e.stopPropagation(); e.preventDefault(); window.goOnline();
  }, true);

  /* ---- DW2: GPS stopped on a running trip ---- */
  var seen = 0, probing = 0, denied = false, visibleAt = Date.now(), gpsOn = false, help = '';
  function probe() {
    if (!navigator.geolocation || Date.now() - probing < 6000) return; probing = Date.now();
    navigator.geolocation.getCurrentPosition(function (pos) {   /* a parked car can get no updates by itself: ask once before saying GPS stopped */
      DRV.currentLat = pos.coords.latitude; DRV.currentLng = pos.coords.longitude; DRV.currentAccuracy = pos.coords.accuracy; DRV._lastFixAt = Date.now(); DRV._geoError = null; denied = false;
    }, function (err) { if (err && err.code === 1) denied = true; }, { enableHighAccuracy: true, maximumAge: 10000, timeout: 8000 });
  }
  function gpsPaint() {
    var r = ride(), box = $('w0-gps'), age = 0, off = false;
    if (!r) seen = 0;
    else if (!document.hidden) {
      if (!seen) seen = Date.now();
      age = Date.now() - (DRV._lastFixAt || seen);
      off = denied || !!(DRV._geoError && DRV._geoError.code === 1);
      if (age > PROBE_AFTER || off) probe();
    }
    var show = !!r && !document.hidden && (off || (age > GPS_AFTER && Date.now() - visibleAt > 9000));
    if (!show) { if (box && !box.hidden) { box.hidden = true; box.innerHTML = ''; } if (gpsOn) { gpsOn = false; help = ''; document.documentElement.removeAttribute('data-w0-gps'); } return; }
    var sheet = $('req-sheet'); if (!sheet) return;
    if (!box) { box = document.createElement('div'); box.id = 'w0-gps'; box.hidden = true; box.setAttribute('role', 'alert'); box.addEventListener('click', gpsClick); }
    if (box.parentNode !== sheet || sheet.firstChild !== box) sheet.insertBefore(box, sheet.firstChild);
    var sec = Math.round(age / 1000), title = off ? tx('gpsOff') : tx('gpsT', sec < 120 ? tx('sec', sec) : tx('min', Math.floor(sec / 60)));
    if (box.hidden || box.getAttribute('data-l') !== lang()) {
      box.setAttribute('data-l', lang());
      box.innerHTML = '<div class="w0-note bad">' + ic('alert') + '<div><b></b>' + esc(tx('gpsS')) + '</div></div><p class="w0-help" aria-live="polite"></p><button type="button" class="w0-btn gold">' + esc(tx('gpsB')) + '</button>';
      box.hidden = false;
    }
    var b = box.querySelector('b'); if (b.textContent !== title) b.textContent = title;
    var h = box.querySelector('.w0-help'), words = help ? tx(off ? 'gpsDeny' : 'gpsWait') : ''; if (h.textContent !== words) h.textContent = words;
    if (!gpsOn) { gpsOn = true; document.documentElement.setAttribute('data-w0-gps', '1'); try { navigator.vibrate && navigator.vibrate([200, 100, 200]); sheet.scrollTop = 0; } catch (e) { /* optional */ } }
  }
  function gpsClick(e) { if (!(e.target.closest && e.target.closest('button'))) return; help = '1'; probing = 0; probe(); gpsPaint(); }

  /* ---- DW3: is the trip finished? ---- */
  var quietUntil = 0, polling = false, polledAt = 0;
  function beep() {
    try {
      var A = window.AudioContext || window.webkitAudioContext; if (A) { var a = new A(), o = a.createOscillator(), g = a.createGain(); o.frequency.value = 880; g.gain.value = 0.2; o.connect(g); g.connect(a.destination); o.start(); o.stop(a.currentTime + 0.35); o.onended = function () { a.close(); }; }
      if (navigator.vibrate) navigator.vibrate([300, 150, 300]);
    } catch (e) { /* silent phone */ }
  }
  function askFinished(r, mins) {
    var km = parseFloat(($('meter-km') || {}).textContent); if (!isFinite(km)) km = parseFloat(r.traveled_km || 0);
    var fare = parseFloat((($('meter-fare') || {}).textContent || '').replace(/[^0-9.]/g, '')); if (!isFinite(fare)) fare = parseFloat(r.meter_fare || r.fare_final || r.fare_estimate || 0);
    var first = String(r.passenger_name || '').trim().split(/\s+/)[0];
    var fresh = kind !== 'still';
    open('still', tx('stT'), tx('stS', mins), '<dl class="w0-facts">' + (first ? '<div><dt>' + esc(tx('rider')) + '</dt><dd>' + esc(first) + '</dd></div>' : '') +
      '<div><dt>' + esc(tx('dist')) + '</dt><dd>' + km.toFixed(1) + ' ' + esc(tx('km')) + '</dd></div><div><dt>' + esc(tx('price')) + '</dt><dd><span class="w0-money">ETB ' + Math.round(fare) + '</span></dd></div></dl>' +
      '<p class="w0-help" role="status"></p><button type="button" class="w0-btn gold" data-w="yes">' + esc(tx('yes')) + '</button><button type="button" class="w0-btn" data-w="wait">' + esc(tx('no')) + '</button>',
      function () { quietUntil = Date.now() + 5 * 60000; });   /* closed without an answer: not again for 5 minutes on this phone */
    if (fresh) beep();
  }
  function poll() {
    var r = ride(); if (!r) { if (kind === 'still') close(); return; }
    if (polling || document.hidden) return; polling = true; polledAt = Date.now();
    api('driver_get_profile').then(function (d) {
      polling = false; var a = d.active_ride, now = ride(); if (!now) return;
      if (!a || a.id != now.id || !a.still_ask) { if (kind === 'still') close(); return; }
      if (gpsOn || Date.now() < quietUntil || kind === 'still') return;   /* with no GPS the phone cannot know that the car is still */
      askFinished(now, parseInt(a.still_minutes, 10) || 10);
    }, function () { polling = false; });
  }
  function stillWaiting(btn) {
    var r = ride(); if (!r) { close(); return; }
    var msg = win.querySelector('[role="status"]'); btn.disabled = true; msg.textContent = tx('sending');
    api('driver_trip_still_waiting', { ride_id: r.id }).then(function () { quietUntil = Date.now() + 15 * 60000; close(); },
      function () { btn.disabled = false; msg.textContent = tx('fail'); });
  }

  /* ---- DW8: Help, with the contacts saved in Admin > ETEL app ---- */
  function row(tag, attrs, icon, a, b) { return '<' + tag + ' class="w0-row" ' + attrs + '>' + ic(icon) + '<span><b>' + esc(a) + '</b><small>' + esc(b) + '</small></span></' + tag + '>'; }
  function helpBody(s) {
    var phone = String(s.support_phone || '').replace(/[^0-9+]/g, ''), tg = String(s.support_telegram || ''), mail = String(s.support_email || ''), r = ride(), fab = $('etel-help-fab');
    var h = phone ? '<a class="w0-btn gold" href="tel:' + esc(phone) + '">' + ic('phone') + esc(tx('call')) + '</a>' : '<p class="w0-none" data-w="none">' + esc(tx('none')) + '</p>';
    if (/^https:\/\/t\.me\/[A-Za-z0-9_]+$/.test(tg)) h += row('a', 'href="' + esc(tg) + '" target="_blank" rel="noopener"', 'message', tx('tg'), tx('tg2'));
    if (/^[^\s<>"?&]+@[^\s<>"?&]+$/.test(mail)) h += row('a', 'href="mailto:' + esc(mail) + '"', 'share', tx('mail'), mail);
    if (r) h += row('button', 'type="button" data-w="problem"', 'alert', tx('prob'), tx('prob2'));
    if (fab && fab.getAttribute('href')) h += row('a', 'href="' + esc(fab.getAttribute('href')) + '"', 'file', tx('guides'), tx('guides2'));
    if (r) h += '<div class="w0-note bad">' + ic('shield') + '<div><b>' + esc(tx('danger')) + '</b>' + esc(tx('danger2')) + '</div></div>';
    return h;
  }
  function saved() { try { return JSON.parse(get('etel_w0_support') || 'null'); } catch (e) { return null; } }
  function showHelp() {
    var had = saved(), mine = {};
    open('help', tx('hT'), tx('hS'), had ? helpBody(had) : '<p class="w0-none" role="status">' + esc(tx('load')) + '</p>');
    win.w0Help = mine;
    api('get_hub_apps').then(function (d) {
      var s = d.texts || {}, keep = { support_phone: s.support_phone || '', support_telegram: s.support_telegram || '', support_email: s.support_email || '' };
      set('etel_w0_support', JSON.stringify(keep));
      if (win && win.w0Help === mine && kind === 'help') open('help', tx('hT'), tx('hS'), helpBody(keep));
    }, function () {
      if (!had && win && win.w0Help === mine && kind === 'help') open('help', tx('hT'), tx('hS'), '<p class="w0-none" role="status">' + esc(tx('lerr')) + '</p><button type="button" class="w0-btn gold" data-w="retry">' + esc(tx('retry')) + '</button>');
    });
  }
  function problem() {
    var r = ride(); if (!r) return;
    open('problem', tx('pT'), tx('pS', r.id), '<label class="w0-label" for="w0-words">' + esc(tx('pL')) + '</label><textarea id="w0-words" maxlength="500" rows="4"></textarea><p class="w0-help" role="status"></p><button type="button" class="w0-btn gold" data-w="send">' + esc(tx('send')) + '</button>');
    win.w0Ride = r.id;
  }
  function sendProblem(btn) {
    var words = win.querySelector('textarea').value.trim(), msg = win.querySelector('[role="status"]');
    if (!words) { msg.textContent = tx('need'); return; }
    btn.disabled = true; msg.textContent = tx('sending');
    api('submit_ride_issue', { category: 'other', ride_id: win.w0Ride, details: words }).then(function () { msg.textContent = tx('sent'); btn.parentNode.removeChild(btn); },
      function () { btn.disabled = false; msg.textContent = tx('fail'); });
  }

  function onClick(e) {
    var b = e.target.closest && e.target.closest('[data-w]'); if (!b) return; var a = b.getAttribute('data-w');
    if (a === 'x') dismiss();
    else if (a === 'stay') { var go = win.w0Go; close(); if (go) go(); }
    else if (a === 'get') setTimeout(close, 300);
    else if (a === 'yes') { var r = ride(); quietUntil = Date.now() + 60000; close(); if (r && typeof window.arrivedRide === 'function') window.arrivedRide(r.id); }
    else if (a === 'wait') stillWaiting(b);
    else if (a === 'retry') showHelp();
    else if (a === 'problem') problem();
    else if (a === 'send') sendProblem(b);
  }

  function tick() {
    wrapOnline(); gpsPaint();
    if (window.openSupportContact !== showHelp && typeof window.openSupportContact === 'function') window.openSupportContact = showHelp;
    if (ride()) { if (Date.now() - polledAt > POLL) poll(); } else if (kind === 'still') close();
  }
  document.addEventListener('visibilitychange', function () { if (!document.hidden) { visibleAt = Date.now(); polledAt = 0; setTimeout(poll, 300); } });
  if (navigator.permissions && navigator.permissions.query) navigator.permissions.query({ name: 'geolocation' }).then(function (p) { denied = p.state === 'denied'; p.onchange = function () { denied = p.state === 'denied'; }; }, function () {});
  window.EtelDriverW0 = { quietReset: function () { quietUntil = 0; }, open: open, close: close, kind: function () { return win ? kind : ''; }, box: function () { return win ? win.querySelector('.w0-win') : null; } };   /* the window is shared with driver-w1.js and driver-w2.js */
  window.addEventListener('etel:bundle-ready', function () { setTimeout(tick, 0); });
  setInterval(tick, 1000); tick();
})();
