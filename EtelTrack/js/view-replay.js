/* ETEL TRACK - Replay (TR4, mockup T8): a day as trips. A trip ends after 5 minutes of standing still.
   Place names come only from our own zones; no zone = only the times. */
(function () {
  var TRK = window.TRK, $ = TRK.$, $$ = TRK.$$, esc = TRK.esc, t = TRK.t;
  var SPEEDS = [8, 32, 120, 2];
  var S = null;

  function mount(el, q) {
    S = { id: q.id ? parseInt(q.id, 10) : 0, all: [], pts: [], trip: -1, i: 0, playing: false, speed: 8, timer: null, data: null, at: q.at ? parseInt(q.at, 10) : 0 };
    var now = Math.floor(Date.now() / 1000);
    S.from = TRK.dayStart(0); S.to = now;
    if (S.at) { S.from = day(S.at); S.to = Math.min(now, S.from + 86399); }   // opened from an alert: that whole day
    if (q.from && q.to) { S.from = parseInt(q.from, 10) || S.from; S.to = parseInt(q.to, 10) || S.to; }   // opened from a trip
    el.innerHTML = '<div class="rp"><aside class="rp-panel" id="rp-panel">' +
      '<div class="rp-head"><label class="rp-veh"><span class="sr">' + esc(t('Vehicle')) + '</span><select class="inp" id="rp-v"><option value="">' + esc(t('Choose a vehicle')) + '</option></select></label>' +
      '<button type="button" class="btn soft" id="rp-day"></button></div>' +
      '<p class="rp-sum muted" id="rp-sum"></p><div class="err" id="rp-err" role="alert"></div>' +
      '<div class="rp-player hidden" id="rp-bar"><button type="button" class="rp-play" id="rp-play" aria-label="' + esc(t('Play')) + '">' + TRK.icon('play') + '</button>' +
      '<div class="rp-now"><div class="rp-line"><b id="rp-t">-</b><span class="muted" id="rp-s">-</span></div><input type="range" id="rp-seek" min="0" max="0" value="0" aria-label="' + esc(t('Position')) + '"></div>' +
      '<button type="button" class="btn soft rp-x" id="rp-spd" aria-label="' + esc(t('Playing speed')) + '">8x</button></div>' +
      '<div id="rp-trips"></div><div id="rp-stats"></div></aside>' +
      '<div class="live-map rp-mapbox"><div class="map" id="rp-map"></div><div class="map-ctl" id="rp-ctl"></div></div>' +
      '<button type="button" class="icon-btn rp-back" id="rp-back" aria-label="' + esc(t('Back')) + '">' + TRK.icon('back') + '</button></div>';
    document.body.classList.add('on-replay');
    S.mp = TRK.map.create($('#rp-map'));
    S.route = L.layerGroup().addTo(S.mp.map);
    TRK.map.controls($('#rp-ctl'), S.mp, null);
    $('#rp-day').onclick = chooseDay;
    $('#rp-play').onclick = toggle;
    $('#rp-spd').onclick = function () { S.speed = SPEEDS[(SPEEDS.indexOf(S.speed) + 1) % SPEEDS.length]; this.textContent = S.speed + 'x'; };
    $('#rp-seek').oninput = function () { S.i = parseInt(this.value, 10); showAt(S.i); };
    $('#rp-v').onchange = function () { S.id = parseInt(this.value, 10) || 0; load(); };
    $('#rp-back').onclick = function () { if (history.length > 1) { history.back(); } else { location.hash = '#/fleet'; } };
    dayLabel(); fillVehicles();
  }
  function unmount() { document.body.classList.remove('on-replay'); if (S) { clearInterval(S.timer); if (S.mp) { S.mp.destroy(); } } S = null; }

  function day(ts) { var d = new Date(ts * 1000); d.setHours(0, 0, 0, 0); return Math.floor(d.getTime() / 1000); }
  var WEEK = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
  function dayName(start) {
    if (start === TRK.dayStart(0)) { return t('Today'); }
    if (start === TRK.dayStart(-1)) { return t('Yesterday'); }
    var d = new Date(start * 1000);
    return t(WEEK[d.getDay()]) + ' ' + TRK.pad(d.getDate()) + '/' + TRK.pad(d.getMonth() + 1);
  }
  // one calendar day, or a free period
  function oneDay() { return S.from === day(S.from) && S.to <= S.from + 86399 && (S.to >= S.from + 86340 || S.to >= Math.floor(Date.now() / 1000) - 3600 || S.from === TRK.dayStart(0)); }
  function periodName() { return oneDay() ? dayName(S.from) : TRK.dt(S.from).slice(5) + ' - ' + TRK.dt(S.to).slice(5); }
  function dayLabel() { $('#rp-day').innerHTML = esc(periodName()) + ' ' + TRK.icon('chev'); }

  function chooseDay() {
    var days = [];
    for (var i = 0; i < 7; i++) { days.push(TRK.dayStart(-i)); }
    var m = TRK.modal(t('Which day'), '<div class="rp-days">' + days.map(function (d) { return '<button type="button" class="btn soft" data-day="' + d + '">' + esc(dayName(d)) + '</button>'; }).join('') + '</div>' +
      '<h4>' + esc(t('Older, or a time of day')) + '</h4><label class="field"><span>' + esc(t('From')) + '</span><input type="datetime-local" id="rp-from" value="' + TRK.localInput(S.from) + '"></label>' +
      '<label class="field"><span>' + esc(t('To')) + '</span><input type="datetime-local" id="rp-to" value="' + TRK.localInput(S.to) + '"></label>' +
      '<div class="row end gap"><button type="button" class="btn gold" id="rp-load">' + esc(t('Show')) + '</button></div>', { noFocus: true });
    var pick = function (f, e) { TRK.closeModal(); S.from = f; S.to = e; S.at = 0; dayLabel(); load(); };
    $$('[data-day]', m).forEach(function (b) { b.onclick = function () { var d = Number(b.getAttribute('data-day')); pick(d, Math.min(Math.floor(Date.now() / 1000), d + 86399)); }; });
    $('#rp-load', m).onclick = function () { pick(TRK.fromInput($('#rp-from').value), TRK.fromInput($('#rp-to').value)); };
  }

  function fillVehicles() {
    function fill(list) {
      var sel = $('#rp-v'); if (!sel) { return; }
      sel.innerHTML = '<option value="">' + esc(t('Choose a vehicle')) + '</option>' + list.map(function (v) { return '<option value="' + v.id + '"' + (v.id === S.id ? ' selected' : '') + '>' + esc(v.plate) + ' - ' + esc(v.label || v.vtype) + '</option>'; }).join('');
      if (S.id) { load(); } else { $('#rp-sum').textContent = t('Choose a vehicle to see its trips.'); }
    }
    if (TRK.fleet) { fill(TRK.fleet.vehicles); } else { TRK.api('fleet_live').then(function (r) { if (r.success && S) { fill(r.data.vehicles); } }); }
  }

  function clear() {
    stop(); S.data = null; S.all = []; S.pts = []; S.trip = -1; S.route.clearLayers();
    $('#rp-bar').classList.add('hidden'); $('#rp-trips').innerHTML = ''; $('#rp-stats').innerHTML = ''; $('#rp-err').textContent = ''; $('#rp-sum').textContent = '';
  }
  function load() {
    if (!S.id) { clear(); $('#rp-sum').textContent = t('Choose a vehicle to see its trips.'); return; }
    clear();
    $('#rp-sum').textContent = t('Loading...');
    var asked = S.id + '|' + S.from + '|' + S.to; S.asked = asked;
    TRK.api('history', { id: S.id, from: S.from, to: S.to }).then(function (r) {
      if (!S || S.asked !== asked) { return; }
      if (!r.success) { $('#rp-sum').textContent = ''; $('#rp-err').textContent = r.message; return; }
      S.data = r.data; S.all = r.data.points;
      var trips = r.data.trips, n = trips.length;
      $('#rp-sum').textContent = periodName() + ', ' + (n ? n + ' ' + t(n === 1 ? 'trip' : 'trips') : t('no trips')) + ', ' + TRK.num(r.data.stats.distance_km, 1) + ' km';
      var k = -1;
      if (S.at) { trips.forEach(function (x, i) { if (S.at >= x.start_ts && S.at <= x.end_ts) { k = i; } }); }
      tripList(); stats(); show(k);
      if (S.at && S.pts.length) { var j = 0; while (j < S.pts.length - 1 && S.pts[j][0] < S.at) { j++; } S.i = j; showAt(j); S.at = 0; }
    });
  }

  function placeText(x) {
    if (x.start_zone && x.end_zone) { return x.start_zone + ' ' + t('to') + ' ' + x.end_zone; }
    if (x.start_zone) { return t('From') + ' ' + x.start_zone; }
    if (x.end_zone) { return t('To') + ' ' + x.end_zone; }
    return '';
  }
  function tripList() {
    var trips = S.data.trips, many = !oneDay(), box = $('#rp-trips');
    box.innerHTML = (S.data.more_trips ? '<p class="muted">' + esc(t('Only the newest 200 trips are listed.')) + '</p>' : '') + trips.map(function (x, i) {
      var when = (many ? TRK.dt(x.start_ts).slice(5, 10) + ' · ' : '') + TRK.hm(x.start_ts) + ' ' + t('to') + ' ' + (x.ongoing ? t('now') : TRK.hm(x.end_ts));
      var place = [placeText(x), x.ongoing ? t('still driving') : ''].filter(Boolean).join(' · ');
      return '<button type="button" class="rp-trip" data-trip="' + i + '" aria-pressed="false"><span class="f"><b>' + esc(when) + '</b>' + (place ? '<small>' + esc(place) + '</small>' : '') + '</span><b>' + TRK.num(x.km, 1) + ' km</b></button>';
    }).join('');
    $$('[data-trip]', box).forEach(function (b) { b.onclick = function () { var i = Number(b.getAttribute('data-trip')); show(S.trip === i ? -1 : i); }; });
  }

  // The whole period (k = -1) or one trip
  function show(k) {
    stop(); S.trip = k;
    var x = k >= 0 ? S.data.trips[k] : null;
    S.pts = x ? S.all.filter(function (p) { return p[0] >= x.start_ts && p[0] <= x.end_ts; }) : S.all;
    $$('#rp-trips [data-trip]').forEach(function (b) { var on = Number(b.getAttribute('data-trip')) === k; b.classList.toggle('on', on); b.setAttribute('aria-pressed', on ? 'true' : 'false'); });
    S.i = 0; draw();
  }

  function draw() {
    S.route.clearLayers();
    var pts = S.pts, lim = S.data.vehicle.speed_limit || 80;
    if (!pts.length) { $('#rp-bar').classList.add('hidden'); $('#rp-err').textContent = t('No GPS points in this time.'); return; }
    $('#rp-err').textContent = '';
    $('#rp-bar').classList.remove('hidden');
    S.mp.map.invalidateSize();
    var cv = L.canvas({ padding: .3 });
    for (var i = 1; i < pts.length; i++) {
      if (pts[i][0] - pts[i - 1][0] > 900) { continue; }   // gap of 15+ min: do not draw a straight line
      L.polyline([[pts[i - 1][1], pts[i - 1][2]], [pts[i][1], pts[i][2]]], { color: TRK.map.speedColor(pts[i][3], lim), weight: 6, opacity: .9, renderer: cv, lineCap: 'round' }).addTo(S.route);
    }
    var a = pts[0], b = pts[pts.length - 1], from = a[0], to = b[0];
    L.circleMarker([a[1], a[2]], { radius: 8, color: '#fff', weight: 3, fillColor: '#0F7552', fillOpacity: 1 }).bindTooltip(t('Start') + ' ' + TRK.hm(a[0])).addTo(S.route);
    L.circleMarker([b[1], b[2]], { radius: 8, color: '#fff', weight: 3, fillColor: '#061230', fillOpacity: 1 }).bindTooltip(t('End') + ' ' + TRK.hm(b[0])).addTo(S.route);
    if (S.trip < 0) {
      (S.data.stats.stops || []).forEach(function (s) {
        L.marker([s.lat, s.lng], { icon: L.divIcon({ className: '', html: '<div class="rp-p">P</div>', iconSize: [26, 24], iconAnchor: [13, 12] }) })
          .bindTooltip(t('Stop') + ' ' + TRK.hm(s.from) + ' - ' + TRK.hm(s.to) + ' (' + TRK.dur(s.to - s.from) + ')').addTo(S.route);
      });
    }
    (S.data.alerts || []).forEach(function (al) {
      if (!al.lat || al.ts < from || al.ts > to) { return; }
      L.circleMarker([al.lat, al.lng], { radius: 7, color: '#fff', weight: 2, fillColor: al.severity === 'critical' ? '#B3261E' : '#C98A00', fillOpacity: 1 }).bindTooltip(esc(al.message) + ' (' + TRK.hm(al.ts) + ')').addTo(S.route);
    });
    S.mp.map.fitBounds(pts.map(function (p) { return [p[1], p[2]]; }), { padding: [40, 40], maxZoom: 16 });
    S.cursor = L.marker([a[1], a[2]], { icon: TRK.map.icon({ status: 'moving', heading: a[4], plate: S.data.vehicle.plate, vtype: S.data.vehicle.vtype }, true), zIndexOffset: 2000, keyboard: false }).addTo(S.route);
    var seek = $('#rp-seek'); seek.max = pts.length - 1; seek.value = 0;
    showAt(0);
  }

  // Point $i; with $time between it and the next one, the vehicle and the clock are shown in between
  function showAt(i, time) {
    var p = S.pts[i]; if (!p || !S.cursor) { return; }
    S.i = i;
    var q = S.pts[i + 1], at = p[0], lat = p[1], lng = p[2];
    if (time && q && time > p[0]) { var f = Math.min(1, (time - p[0]) / (q[0] - p[0])); at = Math.round(p[0] + (q[0] - p[0]) * f); lat += (q[1] - lat) * f; lng += (q[2] - lng) * f; }
    S.cursor.setLatLng([lat, lng]);
    S.cursor.setIcon(TRK.map.icon({ status: p[3] >= 3 ? 'moving' : 'idle', heading: p[4], plate: S.data.vehicle.plate, vtype: S.data.vehicle.vtype }, true));
    $('#rp-t').textContent = (oneDay() ? '' : TRK.dt(at).slice(5, 10) + ' ') + TRK.hms(at);
    $('#rp-s').textContent = Math.round(p[3]) + ' km/h';
    $('#rp-seek').value = i;
    if (!S.mp.map.getBounds().pad(-0.1).contains([lat, lng])) { S.mp.map.panTo([lat, lng], { animate: true }); }
  }

  function toggle() { if (S.playing) { stop(); } else { play(); } }
  function play() {
    if (!S.pts.length) { return; }
    if (S.i >= S.pts.length - 1) { S.i = 0; }
    S.playing = true; var b = $('#rp-play'); b.innerHTML = TRK.icon('pause'); b.setAttribute('aria-label', t('Pause'));
    var last = performance.now(), at = S.pts[S.i][0], shown = S.i;
    S.timer = setInterval(function () {
      var now = performance.now(), dt = (now - last) / 1000; last = now;
      if (S.i !== shown) { at = S.pts[S.i][0]; }   // the person moved the slider
      at += dt * S.speed;   // real trip seconds
      var j = S.i; while (j < S.pts.length - 1 && S.pts[j + 1][0] <= at) { j++; }
      if (j < S.pts.length - 1 && S.pts[j + 1][0] - S.pts[j][0] > 900) { j++; at = S.pts[j][0]; }   // no points for 15 minutes: jump
      shown = j; showAt(j, at);
      if (j >= S.pts.length - 1) { stop(); }
    }, 100);
  }
  function stop() { if (!S) { return; } clearInterval(S.timer); S.playing = false; var b = $('#rp-play'); if (b) { b.innerHTML = TRK.icon('play'); b.setAttribute('aria-label', t('Play')); } }

  function stats() {
    var s = S.data.stats, el = $('#rp-stats');
    if (!S.all.length) { el.innerHTML = ''; return; }
    var box = function (label, val) { return '<div class="stat"><small>' + esc(t(label)) + '</small><b>' + val + '</b></div>'; };
    var h = '<div class="stats4">' + box('Distance', TRK.num(s.distance_km, 1) + ' km') + box('Max speed', Math.round(s.max_speed) + ' km/h') +
      box('Moving time', TRK.dur(s.moving_sec)) + box('Stops', s.stops.length) + '</div>';
    if (S.data.alerts.length) {
      h += '<h4>' + esc(t('Alerts in this time')) + '</h4>' + S.data.alerts.slice(0, 30).map(function (a) {
        return '<div class="mini-al"><div>' + esc(a.message) + '<small>' + TRK.hm(a.ts) + '</small></div></div>';
      }).join('');
    }
    el.innerHTML = h;
  }

  TRK.views.replay = { title: 'Replay', role: 'viewer', mount: mount, unmount: unmount };
})();
