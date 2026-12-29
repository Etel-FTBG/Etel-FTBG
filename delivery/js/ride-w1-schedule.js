/* ETEL Ride W1: "Schedule a ride" (replaces the look of openScheduleRideSheet in js/ride-extra-features.js; the same server calls and time format).
   Days and times are Hawassa time (Africa/Addis_Ababa, UTC+3 all year), whatever the phone's own time zone is. Amharic is a draft. */
(function () {
  'use strict';
  if (window.__etelRideW1S) return; window.__etelRideW1S = true;
  var ADDIS = 3 * 3600000;
  var T = { en: { t: 'Schedule a ride', s: 'We find your driver at that time.', to: '{a} to {b}', km: '{k} km', none: 'Choose pickup and drop-off first', none2: 'Then pick a day and time here.', go: 'Choose the places', day: 'Day', today: 'Today', other: 'Other day',
      time: 'Pickup time (Hawassa time)', hour: 'Time', am: 'AM', pm: 'PM', btn: 'Schedule for {d} {t}', sending: 'Scheduling...', done: 'Ride scheduled. We will find your driver at that time.', fail: 'No signal. Try again.', soon: 'Choose a time at least 15 minutes from now.',
      list: 'Your scheduled rides', load: 'Loading...', empty: 'No scheduled rides yet.', lerr: 'Could not load your rides.', retry: 'Try again', cancel: 'Cancel', cfail: 'Could not cancel. Try again.', days: 'Sun,Mon,Tue,Wed,Thu,Fri,Sat', months: 'Jan,Feb,Mar,Apr,May,Jun,Jul,Aug,Sep,Oct,Nov,Dec' },
    am: { t: 'ጉዞ ቀጠሮ ይያዙ', s: 'በዚያ ሰዓት ሾፌር እንፈልግልዎታለን።', to: 'ከ{a} ወደ {b}', km: '{k} ኪ.ሜ', none: 'መጀመሪያ መነሻና መድረሻ ይምረጡ', none2: 'ከዚያ እዚህ ቀንና ሰዓት ይምረጡ።', go: 'ቦታዎቹን ይምረጡ', day: 'ቀን', today: 'ዛሬ', other: 'ሌላ ቀን',
      time: 'የመነሻ ሰዓት (የሀዋሳ ሰዓት)', hour: 'ሰዓት', am: 'AM', pm: 'PM', btn: 'ለ{d} {t} ቀጠሮ ያዝ', sending: 'በመያዝ ላይ...', done: 'ቀጠሮው ተይዟል። በዚያ ሰዓት ሾፌር እንፈልግልዎታለን።', fail: 'መስመር የለም። እንደገና ይሞክሩ።', soon: 'ቢያንስ ከ15 ደቂቃ በኋላ ያለ ሰዓት ይምረጡ።',
      list: 'የያዟቸው ቀጠሮዎች', load: 'በመጫን ላይ...', empty: 'እስካሁን ቀጠሮ የለም።', lerr: 'ቀጠሮዎችዎን መጫን አልተቻለም።', retry: 'እንደገና ሞክር', cancel: 'ሰርዝ', cfail: 'መሰረዝ አልተቻለም። እንደገና ይሞክሩ።', days: 'እሑድ,ሰኞ,ማክሰ,ረቡዕ,ሐሙስ,ዓርብ,ቅዳሜ', months: 'ጃንዩ,ፌብሩ,ማርች,ኤፕሪ,ሜይ,ጁን,ጁላይ,ኦገስ,ሴፕቴ,ኦክቶ,ኖቬም,ዲሴም' } };
  var W, day = '', hm = '7:00', pm = false;
  function tx(k, o) { var v = (T[W.lang()] || T.en)[k]; if (v == null) v = T.en[k]; for (var x in (o || {})) v = v.split('{' + x + '}').join(o[x]); return v; }
  function two(n) { return (n < 10 ? '0' : '') + n; }
  function addis(ms) { var d = new Date((ms == null ? Date.now() : ms) + ADDIS); return { date: d.getUTCFullYear() + '-' + two(d.getUTCMonth() + 1) + '-' + two(d.getUTCDate()), h: d.getUTCHours(), m: d.getUTCMinutes() }; }
  function plus(n) { return addis(Date.now() + n * 86400000).date; }
  function utc(date, h, m) { var p = date.split('-'); return Date.UTC(+p[0], +p[1] - 1, +p[2], h, m) - ADDIS; }
  function label(date) { var p = date.split('-'), d = new Date(Date.UTC(+p[0], +p[1] - 1, +p[2])); return date === plus(0) ? tx('today') : tx('days').split(',')[d.getUTCDay()] + ' ' + (+p[2]); }
  function clock() { return hm + ' ' + tx(pm ? 'pm' : 'am'); }
  function h24() { var p = hm.split(':'); return { h: (+p[0]) % 12 + (pm ? 12 : 0), m: +p[1] }; }
  function when(s) {   /* the server's text is already Hawassa time: write it as it is, without the phone's clock */
    var m = String(s || '').match(/^(\d{4})-(\d\d)-(\d\d)[ T](\d\d):(\d\d)/); if (!m) return String(s || '');
    var d = new Date(Date.UTC(+m[1], +m[2] - 1, +m[3])), h = +m[4];
    return tx('days').split(',')[d.getUTCDay()] + ' ' + (+m[3]) + ' ' + tx('months').split(',')[+m[2] - 1] + ', ' + (h % 12 || 12) + ':' + m[5] + ' ' + tx(h < 12 ? 'am' : 'pm');
  }
  function val(id) { var e = document.getElementById(id); return e ? e.value.trim() : ''; }
  function ride() { return window.RIDE || {}; }
  function ready() { return !!(ride().pickupLatLng && ride().dropoffLatLng); }
  function short(s) { return String(s || '').split(',')[0]; }
  function defaults() {
    var t = addis(Math.ceil((Date.now() + 30 * 60000) / 300000) * 300000);
    day = t.date; pm = t.h >= 12; hm = (t.h % 12 || 12) + ':' + two(t.m);
  }
  function times() {
    var out = '';
    for (var i = 0; i < 144; i++) { var v = (Math.floor(i / 12) || 12) + ':' + two((i % 12) * 5); out += '<option' + (v === hm ? ' selected' : '') + '>' + v + '</option>'; }
    return out;
  }
  function trip() {
    if (!ready()) return '<div class="w1-note warn">' + W.ic('alert') + '<div><b>' + W.esc(tx('none')) + '</b>' + W.esc(tx('none2')) + '</div></div><button type="button" class="w1-btn" data-s="places">' + W.esc(tx('go')) + '</button>';
    var a = short(val('pickup-input')), b = short(val('dropoff-input')), km = parseFloat(ride().lastRouteKm), more = [];
    if (isFinite(km) && km > 0) more.push(tx('km', { k: km.toFixed(1) }));
    if (ride().lastRouteDurLabel) more.push(ride().lastRouteDurLabel);
    return '<div class="w1-note plain">' + W.ic('route') + '<div><b>' + W.esc(tx('to', { a: a, b: b })) + '</b>' + W.esc(more.join(', ')) + '</div></div>';
  }
  function draw() {
    var days = [plus(0), plus(1), plus(2)], custom = days.indexOf(day) < 0;
    var chips = days.map(function (d) { return '<button type="button" class="w1-chip" aria-pressed="' + (d === day) + '" data-d="' + d + '">' + W.esc(label(d)) + '</button>'; }).join('');
    chips += '<label class="w1-chip w1-date' + (custom ? ' on' : '') + '">' + (custom ? '<span>' + W.esc(label(day)) + '</span>' : W.ic('calendar')) + '<input type="date" id="w1-date" aria-label="' + W.esc(tx('other')) + '" min="' + plus(0) + '" max="' + plus(6) + '" value="' + day + '"></label>';
    var box = W.open('schedule', tx('t'), tx('s'), trip() +
      '<p class="w1-label">' + W.esc(tx('day')) + '</p><div class="w1-four">' + chips + '</div>' +
      '<p class="w1-label">' + W.esc(tx('time')) + '</p><div class="w1-time"><select id="w1-hm" aria-label="' + W.esc(tx('hour')) + '">' + times() + '</select>' +
      '<button type="button" class="w1-chip" aria-pressed="' + !pm + '" data-ap="am">' + tx('am') + '</button><button type="button" class="w1-chip" aria-pressed="' + pm + '" data-ap="pm">' + tx('pm') + '</button></div>' +
      '<p class="w1-msg" id="w1-msg" role="status"></p><button type="button" class="w1-btn gold" id="w1-go" data-s="send"' + (ready() ? '' : ' disabled') + '>' + W.esc(tx('btn', { d: label(day), t: clock() })) + '</button>' +
      '<p class="w1-label">' + W.esc(tx('list')) + '</p><div id="w1-list"></div>');
    var body = box.querySelector('.w1-body');
    body.addEventListener('click', click);
    body.addEventListener('change', function (e) {
      if (e.target.id === 'w1-date' && e.target.value >= plus(0) && e.target.value <= plus(6)) { day = e.target.value; keepScroll(draw); }
      else if (e.target.id === 'w1-hm') { hm = e.target.value; document.getElementById('w1-go').textContent = tx('btn', { d: label(day), t: clock() }); }
    });
    loadList();
  }
  function keepScroll(f) { var b = W.box(), y = b ? b.scrollTop : 0; f(); if (W.box()) W.box().scrollTop = y; }
  function msg(s, good) { var m = document.getElementById('w1-msg'); if (!m) return; m.textContent = s; m.className = 'w1-msg' + (good ? ' good' : ' bad'); if (s) m.scrollIntoView({ block: 'nearest' }); }
  function loadList() {
    var el = document.getElementById('w1-list'); if (!el) return;
    el.innerHTML = '<p class="w1-hint">' + W.esc(tx('load')) + '</p>';
    function bad() { el.innerHTML = '<p class="w1-hint">' + W.esc(tx('lerr')) + '</p><button type="button" class="w1-btn" data-s="reload">' + W.esc(tx('retry')) + '</button>'; }
    W.api('ride_get_scheduled').then(function (r) {
      if (!r || !r.success) return bad();
      var list = (r.data && r.data.scheduled) || [];
      el.innerHTML = list.length ? list.map(function (x) {
        return '<div class="w1-row">' + W.ic('clock') + '<span><b>' + W.esc(when(x.scheduled_at)) + '</b><small>' + W.esc(tx('to', { a: short(x.pickup_address), b: short(x.dropoff_address) })) + (x.fare_estimate ? ' · ETB ' + Math.round(x.fare_estimate) : '') + '</small></span><button type="button" class="w1-link" data-c="' + W.esc(x.id) + '">' + W.esc(tx('cancel')) + '</button></div>';
      }).join('') : '<p class="w1-hint">' + W.esc(tx('empty')) + '</p>';
    }, bad);
  }
  function send(btn) {
    var t = h24();
    if (utc(day, t.h, t.m) < Date.now() + 15 * 60000) { msg(tx('soon')); return; }
    if (!ready()) return;
    var r = ride();
    btn.disabled = true; btn.textContent = tx('sending');
    function back() { btn.disabled = false; btn.textContent = tx('btn', { d: label(day), t: clock() }); }
    W.api('ride_schedule', { pickup_lat: r.pickupLatLng.lat, pickup_lng: r.pickupLatLng.lng, dropoff_lat: r.dropoffLatLng.lat, dropoff_lng: r.dropoffLatLng.lng, route_km: r.lastRouteKm || '',
      pickup_addr: val('pickup-input'), dropoff_addr: val('dropoff-input'), vehicle_type: r.selectedVtype || 'bajaj', payment_method: r.selectedPayment || 'cash', scheduled_at: day + ' ' + two(t.h) + ':' + two(t.m) + ':00' })
      .then(function (res) { back(); if (res && res.success) { msg(tx('done'), true); loadList(); } else msg((res && res.message) || tx('fail')); }, function () { back(); msg(tx('fail')); });
  }
  function click(e) {
    var b = e.target.closest('button'); if (!b) return;
    if (b.hasAttribute('data-d')) { day = b.getAttribute('data-d'); keepScroll(draw); }
    else if (b.hasAttribute('data-ap')) { pm = b.getAttribute('data-ap') === 'pm'; keepScroll(draw); }
    else if (b.getAttribute('data-s') === 'send') send(b);
    else if (b.getAttribute('data-s') === 'reload') loadList();
    else if (b.getAttribute('data-s') === 'places') {
      var id = ride().pickupLatLng ? 'dropoff-input' : 'pickup-input';
      W.close();
      if (typeof window.switchRideTab === 'function') window.switchRideTab('book');
      setTimeout(function () { var i = document.getElementById(id); if (i) { i.scrollIntoView({ block: 'center' }); i.focus(); } }, 350);
    } else if (b.hasAttribute('data-c')) {
      b.disabled = true;
      W.api('ride_cancel_scheduled', { id: b.getAttribute('data-c') }).then(function (r) { if (r && r.success) loadList(); else { b.disabled = false; msg(tx('cfail')); } }, function () { b.disabled = false; msg(tx('cfail')); });
    }
  }
  function openSchedule() { W = window.EtelRideWin; if (!W) return; defaults(); draw(); }
  /* The old button keeps a direct link to the old sheet: point it, and the name other screens call, at this one. */
  function hook() {
    window.openScheduleRideSheet = openSchedule;
    var b = document.getElementById('etel-schedule-btn'); if (b && b.onclick !== openSchedule) b.onclick = openSchedule;
  }
  setInterval(hook, 1000); hook();
})();
