/* ETEL TRACK - the emergency screen (TR3, mockups T2 and T7). On top of every page, with sound, until ONE person
   presses "I am handling it". It can be made small (a red bar stays on top), never closed. */
(function () {
  var TRK = window.TRK, $ = TRK.$, $$ = TRK.$$, esc = TRK.esc, t = TRK.t;
  var S = { open: [], small: {}, muted: {}, told: {}, shown: null, mp: null, ctx: null, loop: null, skew: 0, busy: false };

  function now() { return Math.floor(Date.now() / 1000) + S.skew; }
  function waited(ts) {
    var s = Math.max(0, now() - ts), m = Math.floor(s / 60);
    if (s < 60) { return s + ' ' + t('s'); }
    if (s < 3600) { return m + ' ' + t('min') + ' ' + (s % 60) + ' ' + t('s'); }
    if (s < 86400) { return Math.floor(s / 3600) + ' ' + t('h') + ' ' + (m % 60) + ' ' + t('min'); }
    return Math.floor(s / 86400) + ' ' + t('d');
  }
  function known(e) { return Math.abs(e.lat) > 0.0001 || Math.abs(e.lng) > 0.0001; }
  function km(a, b, c, d) {
    var r = Math.PI / 180, x = Math.sin((c - a) * r / 2), y = Math.sin((d - b) * r / 2);
    return 12742 * Math.asin(Math.min(1, Math.sqrt(x * x + Math.cos(a * r) * Math.cos(c * r) * y * y)));
  }
  // "Near it now": only vehicles I may see (the live list), with a fresh position
  function near(e) {
    if (!known(e) || !TRK.fleet) { return []; }
    return TRK.fleet.vehicles.filter(function (v) { return v.id !== e.vehicle_id && v.lat !== null && v.status !== 'offline' && v.status !== 'never'; })
      .map(function (v) { return { v: v, km: km(e.lat, e.lng, v.lat, v.lng) }; }).sort(function (a, b) { return a.km - b.km; }).slice(0, 3);
  }
  function away(k) { return k < 1 ? Math.max(10, Math.round(k * 100) * 10) + ' m' : k.toFixed(1) + ' km'; }
  function nearHtml(e) {
    if (!known(e)) { return '<p class="muted">' + esc(t('Place not known, so we cannot tell who is near.')) + '</p>'; }
    var list = near(e);
    if (!list.length) { return '<p class="muted">' + esc(t('No other vehicle is sending its place now.')) + '</p>'; }
    return list.map(function (x) {
      return '<div class="al-near"><span class="fleet-pic" style="--c:' + TRK.STATUS[x.v.status].color + '">' + (window.TRK_VEH ? TRK_VEH.svg(x.v.vtype) : '') + '</span>' +
        '<div class="f"><b>' + esc(x.v.plate) + '</b><small class="muted">' + esc((x.v.label || x.v.vtype) + ', ' + away(x.km)) + '</small></div>' +
        (x.v.phone ? '<a class="icon-btn" href="tel:' + esc(x.v.phone) + '" aria-label="' + esc(t('Call') + ' ' + x.v.plate) + '">' + TRK.icon('phone') + '</a>' : '') + '</div>';
    }).join('');
  }

  /* ---------- sound ---------- */
  function ctx() {
    if (!S.ctx) { var C = window.AudioContext || window.webkitAudioContext; if (!C) { return null; } try { S.ctx = new C(); } catch (e) { return null; } }
    return S.ctx;
  }
  function soundOn() { return !!(S.ctx && S.ctx.state === 'running'); }
  function beep() {
    try {
      var c = S.ctx;
      [0, 0.3].forEach(function (at) {
        var o = c.createOscillator(), g = c.createGain();
        o.type = 'square'; o.frequency.value = at ? 660 : 990; g.gain.value = 0.12;
        o.connect(g); g.connect(c.destination); o.start(c.currentTime + at); o.stop(c.currentTime + at + 0.25);
      });
    } catch (e) { }
  }
  function unlock() {
    var c = ctx(); if (!c) { return; }
    if (c.state !== 'running' && c.resume) { var p = c.resume(); if (p && p.then) { p.then(paintSound, function () { }); } }
  }
  // any touch or key on the page lets the browser play sound later
  document.addEventListener('pointerdown', unlock, true);
  document.addEventListener('keydown', unlock, true);
  function tick() {
    if (!S.open.length) { return; }
    $$('[data-since]').forEach(function (e) { e.textContent = waited(Number(e.getAttribute('data-since'))); });
    if (soundOn() && S.open.some(function (e) { return !S.muted[e.id]; })) { beep(); }
    paintSound();
  }
  function paintSound() {
    var b = $('#al-sound'); if (!b) { return; }
    var muted = !!S.muted[S.shown], on = soundOn();
    var text = !on ? t('Turn on sound') : (muted ? t('Sound again') : t('Stop the sound here'));
    if (b.textContent !== text) { b.textContent = text; }
    $('#al-nosound').classList.toggle('hidden', on);
  }

  // the emergency button, or a vehicle that stayed out of its area
  function isSos(e) { return e.type !== 'breach'; }
  function title(e) { return t(isSos(e) ? 'Emergency' : 'Out of its area'); }

  /* ---------- take it ---------- */
  TRK.takeEmergency = function (id) {
    if (S.busy) { return; }
    S.busy = true;
    var e = S.open.filter(function (x) { return x.id === id; })[0];
    TRK.api('alert_ack', { id: id }).then(function (r) {
      S.busy = false;
      if (!r.success) { TRK.toast(r.message, 'bad'); return; }
      S.told[id] = 1;
      TRK.toast((e ? e.plate + ': ' : '') + (r.data.mine ? t('You are handling it.') : r.data.ack_by + ' ' + t('is already handling it.')), r.data.mine ? 'good' : '');
      S.open = S.open.filter(function (x) { return x.id !== id; });
      draw(); TRK.refreshFleet();
    });
  };

  /* ---------- the screen ---------- */
  function close() {
    if (S.mp) { S.mp.destroy(); S.mp = null; }
    var o = $('#alarm'); if (o) { o.remove(); }
    S.shown = null;
  }
  function screen(e) {
    close();
    S.shown = e.id;
    var o = document.createElement('div');
    o.id = 'alarm';
    o.innerHTML = '<div class="al-box" role="alertdialog" aria-modal="true" aria-labelledby="al-title" tabindex="-1">' +
      '<div class="al-head"><span class="al-mark">' + TRK.icon(isSos(e) ? 'sos' : 'zone') + '</span><h2 id="al-title">' + esc(title(e)) + '</h2>' +
      '<p>' + esc(t(isSos(e) ? 'Button pressed' : 'Alarm')) + ' <b data-since="' + e.ts + '">' + waited(e.ts) + '</b> ' + esc(t('ago')) + '</p><p id="al-count"></p></div>' +
      '<div class="al-body"><div class="lv-head"><span class="fleet-pic" style="--c:var(--red-fill)">' + (window.TRK_VEH ? TRK_VEH.svg(e.vtype) : '') + '</span>' +
      '<div class="f"><h3>' + esc(e.plate) + '</h3><div class="muted">' + esc([e.label, e.driver_name].filter(Boolean).join(', ')) + '</div></div></div>' +
      (known(e) ? '<div class="al-map" id="al-map"></div>' : '') +
      '<p class="al-msg">' + TRK.icon('live') + ' <span>' + esc(e.message) + '</span></p>' +
      (TRK.can('officer') ? '<button type="button" class="btn al-take" id="al-take">' + TRK.icon('check') + ' ' + esc(t('I am handling it')) + '</button>'
        : '<p class="al-view">' + esc(t('An officer or administrator must take it.')) + '</p>') +
      '<div class="al-two">' + (e.phone ? '<a class="btn soft" href="tel:' + esc(e.phone) + '">' + TRK.icon('phone') + ' ' + esc(t('Call driver')) + '</a>' : '') +
      '<a class="btn soft" id="al-open" href="#/live?id=' + e.vehicle_id + '">' + TRK.icon('live') + ' ' + esc(t('Open on map')) + '</a></div>' +
      '<h4>' + esc(t('Near it now')) + '</h4><div id="al-nearby"></div>' +
      '<p class="al-nosound hidden" id="al-nosound">' + esc(t('Sound is off: the browser needs one touch first.')) + '</p>' +
      '<div class="al-two"><button type="button" class="btn soft" id="al-sound"></button><button type="button" class="btn soft" id="al-small">' + esc(t('Make small')) + '</button></div></div></div>';
    document.body.appendChild(o);
    var small = function () { S.small[e.id] = 1; draw(); };
    if ($('#al-take')) { $('#al-take').onclick = function () { TRK.takeEmergency(e.id); }; }
    $('#al-small').onclick = small;
    $('#al-open').onclick = small;
    $('#al-sound').onclick = function () {
      if (!soundOn()) { unlock(); } else { S.muted[e.id] = !S.muted[e.id]; }
      setTimeout(function () { if (soundOn() && !S.muted[e.id]) { beep(); } paintSound(); }, 50);
    };
    if (known(e) && window.L) {
      S.mp = TRK.map.create($('#al-map'));
      S.mp.map.setView([e.lat, e.lng], 15);
      L.marker([e.lat, e.lng], { icon: TRK.map.icon({ status: 'parked', heading: 0, plate: e.plate, vtype: e.vtype, sos: isSos(e) ? 1 : 0 }, !isSos(e)), keyboard: false }).addTo(S.mp.map);
      setTimeout(function () { if (S.mp) { S.mp.map.invalidateSize(); } }, 80);
    }
    $('.al-box', o).focus();
  }
  function bar() {
    var b = $('#alarm-bar'); if (!b) { return; }
    b.classList.toggle('hidden', !S.open.length);
    if (!S.open.length) { b.innerHTML = ''; return; }
    var e = S.open[0];
    var key = e.id + '|' + S.open.length;
    if (b.getAttribute('data-k') !== key || !b.firstChild) {
      b.setAttribute('data-k', key);
      b.innerHTML = '<button type="button">' + TRK.icon(isSos(e) ? 'sos' : 'zone') + '<span><b>' + esc(t(isSos(e) ? 'EMERGENCY' : 'OUT OF AREA')) + ' ' + esc(e.plate) + '</b> · <i data-since="' + e.ts + '">' + waited(e.ts) + '</i>' +
        (S.open.length > 1 ? ' · +' + (S.open.length - 1) : '') + '</span><u>' + esc(t('Open')) + '</u></button>';
      b.firstChild.onclick = function () { delete S.small[S.open[0].id]; draw(); };
    }
  }
  function draw() {
    bar();
    var e = S.open.filter(function (x) { return !S.small[x.id]; })[0];
    if (!e) { close(); return; }
    if (S.shown !== e.id || !$('#alarm')) { screen(e); }
    var nb = $('#al-nearby'), h = nearHtml(e);
    if (nb && nb.getAttribute('data-h') !== h) { nb.setAttribute('data-h', h); nb.innerHTML = h; }
    $('#al-count').textContent = S.open.length > 1 ? S.open.length + ' ' + t(S.open.every(isSos) ? 'emergencies are open' : 'alarms are open') : '';
    paintSound();
  }

  // Called with every live answer
  TRK.alarm = function (d) {
    S.skew = d.time - Math.floor(Date.now() / 1000);
    S.open = d.emergencies || [];
    // tell the others who took it
    (d.handled || []).forEach(function (h) {
      if (!S.told[h.id] && d.time - h.ack_ts < 120) {
        TRK.toast(h.plate + (h.ack_by === 'System: back in area' ? ' ' + t('is back in its area.') : ': ' + h.ack_by + ' ' + t(isSos(h) ? 'is handling the emergency.' : 'is handling it.')), h.ack_by === 'System: back in area' ? 'good' : '');
      }
      S.told[h.id] = 1;
    });
    if (!S.loop) { S.loop = setInterval(tick, 1600); }
    draw();
  };
  TRK.alarmStop = function () { S.open = []; S.small = {}; S.muted = {}; S.told = {}; clearInterval(S.loop); S.loop = null; draw(); };
  TRK.alarmNear = nearHtml;
  TRK.alarmWaited = waited;
})();
