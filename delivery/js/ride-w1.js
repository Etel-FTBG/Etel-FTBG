/* ETEL Ride W1: the rider's small windows. Additive; works over the release bundle and never edits it.
   - window.EtelRideWin: one window at a time (Back, Escape and X close it, focus stays inside, SOS stays above).
   - Cancel (no driver yet / driver coming): no reason is chosen for the rider and it can be skipped; the server gets the same words as before.
   - "Last seen N min ago" when the driver's position is 60 seconds old or more.
   Amharic is a draft until a native speaker checks it. */
(function () {
  'use strict';
  if (window.__etelRideW1) return; window.__etelRideW1 = true;
  var OLD = 60, POLL = 15000;
  var T = { en: { close: 'Close', cT: 'Cancel this request?', cS: 'No driver yet. You pay nothing.', dT: 'Cancel this ride?', dA: '{n} is about {m} min away.', dO: '{n} is on the way.', dI: 'You are on the trip with {n}.', drv: 'Your driver',
      keep: 'Keep looking', keepR: 'Keep my ride', cReq: 'Cancel request', cRide: 'Cancel ride', skip: 'You can skip the reason.', unsafe: 'Do you feel unsafe?', unsafe2: 'Press SOS or call Etel. Do not wait.',
      r1: 'I waited too long', r2: 'My plans changed', r3: 'Wrong pickup or drop-off', r4: 'The price is too high', r5: 'I found another ride',
      d1: 'Driver is not moving', d2: 'Driver does not answer', d3: 'Driver asked for more money', d4: 'Driver asked me to cancel',
      seen: 'Last seen {m} min ago', seen2: 'The driver phone lost its signal. The car can be further than the map shows.', off: 'Your phone has no signal. The car can be further than the map shows.' },
    am: { close: 'ዝጋ', cT: 'ጥያቄውን መሰረዝ ይፈልጋሉ?', cS: 'ገና ሾፌር የለም። ምንም አይከፍሉም።', dT: 'ጉዞውን መሰረዝ ይፈልጋሉ?', dA: '{n} ወደ {m} ደቂቃ ይቀረዋል።', dO: '{n} በመንገድ ላይ ነው።', dI: 'ከ{n} ጋር በጉዞ ላይ ነዎት።', drv: 'ሾፌርዎ',
      keep: 'መፈለግ ይቀጥል', keepR: 'ጉዞዬ ይቀጥል', cReq: 'ጥያቄውን ሰርዝ', cRide: 'ጉዞውን ሰርዝ', skip: 'ምክንያቱን መዝለል ይችላሉ።', unsafe: 'ደህንነት አይሰማዎትም?', unsafe2: 'SOS ይጫኑ ወይም ለኢቴል ይደውሉ። አይጠብቁ።',
      r1: 'ብዙ ጠበቅሁ', r2: 'እቅዴ ተቀየረ', r3: 'መነሻው ወይም መድረሻው ተሳስቷል', r4: 'ዋጋው ውድ ነው', r5: 'ሌላ ትራንስፖርት አገኘሁ',
      d1: 'ሾፌሩ እየተንቀሳቀሰ አይደለም', d2: 'ሾፌሩ አይመልስም', d3: 'ሾፌሩ ተጨማሪ ገንዘብ ጠየቀ', d4: 'ሾፌሩ እንድሰርዝ ጠየቀኝ',
      seen: 'ከ{m} ደቂቃ በፊት ታይቷል', seen2: 'የሾፌሩ ስልክ ምልክት አጥቷል። መኪናው ካርታው ከሚያሳየው ሩቅ ሊሆን ይችላል።', off: 'ስልክዎ ምልክት የለውም። መኪናው ካርታው ከሚያሳየው ሩቅ ሊሆን ይችላል።' } };
  function $(i) { return document.getElementById(i); }
  function lang() { try { return localStorage.getItem('etel_lang') === 'am' ? 'am' : 'en'; } catch (e) { return 'en'; } }
  function tx(k, o) { var v = (T[lang()] || T.en)[k]; if (v == null) v = T.en[k]; for (var x in (o || {})) v = v.split('{' + x + '}').join(o[x]); return v; }
  function esc(s) { return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'); }
  function ic(n) { return '<svg class="w1-ic" aria-hidden="true"><use href="../img/etel-icons.svg#i-' + n + '"/></svg>'; }
  function api(action, data) {
    var tk = '', body = { action: action }; for (var k in (data || {})) body[k] = data[k];
    try { tk = (window.Auth && Auth.getToken) ? Auth.getToken() : localStorage.getItem('etel_token'); } catch (e) { /* signed out */ }
    return fetch((window.ETEL && ETEL.api) || '/delivery/api/boot.php', { method: 'POST', headers: { 'Content-Type': 'application/json', 'Authorization': 'Bearer ' + tk }, body: JSON.stringify(body) }).then(function (r) { return r.json(); });
  }

  /* ---------- the window ---------- */
  var win = null, lastFocus = null, onClose = null;
  function sosOpen() { var o = $('sos-overlay'); return !!o && getComputedStyle(o).display !== 'none'; }
  function open(kind, title, sub, html, closed) {
    if (!win) {
      lastFocus = document.activeElement;
      win = document.createElement('div'); win.className = 'w1'; win.setAttribute('data-no-i18n', '1');
      win.innerHTML = '<div class="w1-shade" data-w1="x"></div><section class="w1-win" role="dialog" aria-labelledby="w1-t" tabindex="-1"></section>';
      document.body.appendChild(win);
      win.addEventListener('click', function (e) { var b = e.target.closest && e.target.closest('[data-w1="x"]'); if (b) close(); });
      try { history.pushState({ w1: 1 }, ''); } catch (e) { /* no history */ }
    }
    win.setAttribute('data-kind', kind); onClose = closed || null;
    var box = win.querySelector('.w1-win');
    box.innerHTML = '<div class="w1-head"><div><h2 id="w1-t">' + esc(title) + '</h2>' + (sub ? '<p>' + esc(sub) + '</p>' : '') + '</div><button type="button" class="w1-x" data-w1="x" aria-label="' + esc(tx('close')) + '">' + ic('x') + '</button></div><div class="w1-body">' + html + '</div>';
    box.focus({ preventScroll: true });
    return box;
  }
  function close(fromBack) {
    if (!win) return;
    var f = onClose; onClose = null;
    win.parentNode.removeChild(win); win = null;
    if (fromBack !== true) { try { if (history.state && history.state.w1) history.back(); } catch (e) { /* no history */ } }
    try { if (lastFocus && lastFocus.focus) lastFocus.focus({ preventScroll: true }); } catch (e) { /* gone */ }
    if (f) f();
  }
  window.addEventListener('popstate', function () { if (win) close(true); });
  document.addEventListener('keydown', function (e) {
    if (!win || sosOpen()) return;
    if (e.key === 'Escape') { e.preventDefault(); close(); return; }
    if (e.key !== 'Tab') return;
    var list = [].slice.call(win.querySelectorAll('button:not([disabled]),a[href],input,select,textarea')), sos = $('sos-fab');
    if (sos && sos.offsetWidth) list.push(sos);
    if (!list.length) return;
    var i = list.indexOf(document.activeElement); i = e.shiftKey ? (i <= 0 ? list.length - 1 : i - 1) : (i + 1) % list.length;
    e.preventDefault(); list[i].focus();
  });
  window.EtelRideWin = { open: open, close: close, ic: ic, esc: esc, api: api, lang: lang, kind: function () { return win ? win.getAttribute('data-kind') : ''; }, box: function () { return win ? win.querySelector('.w1-win') : null; } };

  /* ---------- cancel ---------- */
  var NODRIVER = [['r1', 'Pickup taking too long'], ['r2', 'Plans changed'], ['r3', 'Wrong address'], ['r4', 'Issue with ride price'], ['r5', 'Found another ride']];
  var DRIVER = [['d1', 'Driver not moving'], ['d2', 'Driver not responding'], ['d3', 'Driver asked for more money'], ['d4', 'Driver asked to cancel'], ['r2', 'Plans changed']];
  var chosen = '', stage = '';
  function data() { return (window.RIDE && RIDE.activeRideData) || null; }
  function rideId() { return window.RIDE && (RIDE.currentRideId || RIDE.currentRequestId); }
  function stageNow() {   /* driver reasons only when a driver is really assigned */
    var d = data(), s = String((d && d.status) || '');
    return s === 'in_progress' || s === 'arrived' ? 'trip' : (s === 'accepted' ? 'coming' : 'search');
  }
  function driverLine(st) {
    var d = data() || {}, n = String(d.driver_name || '').trim().split(/\s+/)[0] || tx('drv');
    if (st === 'trip') return tx('dI', { n: n });
    var a = parseFloat(d.driver_lat), b = parseFloat(d.driver_lng), c = parseFloat(d.pickup_lat), e = parseFloat(d.pickup_lng);
    if (isFinite(a + b + c + e) && !(seenAge() >= OLD)) {
      var r = Math.PI / 180, x = Math.sin((c - a) * r / 2), y = Math.sin((e - b) * r / 2), km = 12742 * Math.asin(Math.min(1, Math.sqrt(x * x + Math.cos(a * r) * Math.cos(c * r) * y * y)));
      return tx('dA', { n: n, m: Math.max(1, Math.round(km * 1.3 / 20 * 60)) });
    }
    return tx('dO', { n: n });
  }
  function drawCancel() {
    var st = stageNow(), drv = st !== 'search', list = drv ? DRIVER : NODRIVER;
    stage = st;
    if (!list.some(function (x) { return x[1] === chosen; })) chosen = '';
    var rows = list.map(function (x) { return '<button type="button" class="w1-pick" role="radio" aria-checked="' + (chosen === x[1]) + '" data-r="' + esc(x[1]) + '"><span>' + esc(tx(x[0])) + '</span><i></i></button>'; }).join('');
    var box = open('cancel', tx(drv ? 'dT' : 'cT'), drv ? driverLine(st) : tx('cS'),
      '<div role="radiogroup" aria-label="' + esc(tx('skip')) + '">' + rows + '</div><p class="w1-hint">' + esc(tx('skip')) + '</p>' +
      (drv ? '<div class="w1-note bad">' + ic('shield') + '<div><b>' + esc(tx('unsafe')) + '</b>' + esc(tx('unsafe2')) + '</div></div>' : '') +
      '<button type="button" class="w1-btn gold" data-w1="x">' + esc(tx(drv ? 'keepR' : 'keep')) + '</button><button type="button" class="w1-btn red" data-go="1">' + esc(tx(drv ? 'cRide' : 'cReq')) + '</button>');
    box.querySelector('.w1-body').addEventListener('click', function (e) {
      var p = e.target.closest('[data-r]');
      if (p) {
        chosen = chosen === p.getAttribute('data-r') ? '' : p.getAttribute('data-r');
        [].forEach.call(box.querySelectorAll('[data-r]'), function (b) { b.setAttribute('aria-checked', String(b.getAttribute('data-r') === chosen)); });
      } else if (e.target.closest('[data-go]')) {
        var note = $('cancel-comment'); if (note) note.value = '';
        var words = chosen || 'No reason given';
        close();
        if (typeof window.submitCancel === 'function') window.submitCancel(null, words);
      }
    });
  }
  var wrapped = false;
  function wrapCancel() {   /* once, as soon as the app's own function is there */
    if (wrapped || typeof window.showCancelReasons !== 'function' || typeof window.submitCancel !== 'function') return;
    wrapped = true;
    window.showCancelReasons = function () { chosen = ''; drawCancel(); };
  }

  /* ---------- "Last seen" ---------- */
  var age = null, got = 0, polled = 0, busy = false, lost = false, forRide = null;
  function seenAge() { return age == null ? null : age + (Date.now() - got) / 1000; }
  function withDriver() { var d = data(); return !!rideId() && !!d && /^(accepted|in_progress)$/.test(String(d.status || '')); }
  function poll() {
    var id = rideId(); if (busy || document.hidden || !id) return;
    busy = true; polled = Date.now();
    fetch(((window.ETEL && ETEL.api) || '/delivery/api/boot.php') + '?action=ride_status&id=' + encodeURIComponent(id), { headers: { 'Authorization': 'Bearer ' + (localStorage.getItem('etel_token') || '') } })
      .then(function (r) { return r.json(); }).then(function (j) {
        busy = false; lost = false; if (rideId() !== id || !j || !j.success) return;
        var a = j.data && j.data.driver_position_age; age = a == null ? null : Number(a); got = Date.now(); paintSeen();
      }, function () { busy = false; lost = true; paintSeen(); });
  }
  function paintSeen() {
    var box = $('w1-seen'), a = seenAge(), show = withDriver() && a != null && a >= OLD;
    if (!show) { if (box) box.parentNode.removeChild(box); return; }
    var after = $('r5-as'); if (!after) return;
    if (!box) { box = document.createElement('div'); box.id = 'w1-seen'; box.className = 'w1-note warn'; box.setAttribute('role', 'status'); box.setAttribute('data-no-i18n', '1'); }
    if (box.previousSibling !== after) after.parentNode.insertBefore(box, after.nextSibling);
    var why = lost || navigator.onLine === false ? 'off' : 'seen2', key = lang() + why + Math.floor(a / 60);
    if (box.getAttribute('data-k') !== key) {
      box.setAttribute('data-k', key);
      box.innerHTML = ic('clock') + '<div><b>' + esc(tx('seen', { m: Math.max(1, Math.floor(a / 60)) })) + '</b>' + esc(tx(why)) + '</div>';
    }
  }
  function tick() {
    wrapCancel();
    var id = rideId();
    if (id !== forRide) { forRide = id; age = null; lost = false; polled = 0; }
    if (withDriver() && Date.now() - polled > POLL) poll();
    paintSeen();
    if (win && win.getAttribute('data-kind') === 'cancel') {
      if (!id) close(); else if (stageNow() !== stage) drawCancel();
    }
  }
  document.addEventListener('visibilitychange', function () { if (!document.hidden) { polled = 0; setTimeout(tick, 200); } });
  window.addEventListener('etel:bundle-ready', function () { setTimeout(tick, 0); });
  setInterval(tick, 1000); tick();
})();
