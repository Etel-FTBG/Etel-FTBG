/* ETEL TRACK - Replay: draw a trip on the map and play it back */
(function () {
  var TRK = window.TRK, $ = TRK.$, esc = TRK.esc, t = TRK.t;
  var S = null;

  function mount(el, q) {
    S = { id: q.id ? parseInt(q.id, 10) : 0, pts: [], i: 0, playing: false, speed: 8, timer: null, at: q.at ? parseInt(q.at, 10) : 0 };
    var now = Math.floor(Date.now() / 1000);
    var from = S.at ? S.at - 1800 : now - 3600, to = S.at ? S.at + 1800 : now;
    if (q.from && q.to) { from = parseInt(q.from, 10) || from; to = parseInt(q.to, 10) || to; }   // opened from a trip
    el.innerHTML = '<div class="split"><aside class="panel" id="rp-panel">' +
      '<h3>' + t('Replay') + '</h3>' +
      '<label class="field"><span>Vehicle</span><select id="rp-v"><option value="">Choose...</option></select></label>' +
      '<div class="chips pad-b" id="rp-presets"><button class="chip" data-p="1h">Last hour</button><button class="chip" data-p="today">' + t('Today') + '</button><button class="chip" data-p="yest">' + t('Yesterday') + '</button><button class="chip" data-p="24h">Last 24 h</button></div>' +
      '<label class="field"><span>From</span><input type="datetime-local" id="rp-from" value="' + TRK.localInput(from) + '"></label>' +
      '<label class="field"><span>To</span><input type="datetime-local" id="rp-to" value="' + TRK.localInput(to) + '"></label>' +
      '<button class="btn gold" id="rp-load" style="width:100%;justify-content:center">' + t('Load') + '</button><div class="err" id="rp-err"></div>' +
      '<div id="rp-stats"></div></aside>' +
      '<div class="live-map"><div class="map" id="rp-map"></div><div class="map-ctl" id="rp-ctl"></div>' +
      '<div class="playbar card hidden" id="rp-bar"><button class="icon-btn" id="rp-play" aria-label="Play">' + TRK.icon('play') + '</button>' +
      '<input type="range" id="rp-seek" min="0" max="0" value="0" aria-label="Position"><div class="now"><b id="rp-t">-</b><span class="muted" id="rp-s">-</span></div>' +
      '<div class="seg" id="rp-spd"><button data-x="2">2x</button><button data-x="8" class="on">8x</button><button data-x="32">32x</button><button data-x="120">120x</button></div>' +
      '<div class="legend"><span>slow</span><i></i><span>fast</span></div></div></div></div>';
    S.mp = TRK.map.create($('#rp-map'));
    S.route = L.layerGroup().addTo(S.mp.map);
    TRK.map.controls($('#rp-ctl'), S.mp, null);
    fillVehicles();
    TRK.$$('#rp-presets [data-p]').forEach(function (b) { b.onclick = function () { preset(b.getAttribute('data-p')); }; });
    $('#rp-load').onclick = load;
    $('#rp-play').onclick = toggle;
    $('#rp-seek').oninput = function () { S.i = parseInt(this.value, 10); showAt(S.i); };
    TRK.$$('#rp-spd button').forEach(function (b) { b.onclick = function () { S.speed = parseInt(b.getAttribute('data-x'), 10); TRK.$$('#rp-spd button').forEach(function (x) { x.classList.toggle('on', x === b); }); }; });
  }
  function unmount() { if (S) { clearInterval(S.timer); if (S.mp) { S.mp.destroy(); } } S = null; }

  function fillVehicles() {
    var d = TRK.fleet;
    function fill(list) {
      var sel = $('#rp-v'); if (!sel) { return; }
      sel.innerHTML = '<option value="">Choose...</option>' + list.map(function (v) { return '<option value="' + v.id + '"' + (v.id === S.id ? ' selected' : '') + '>' + esc(v.plate) + ' - ' + esc(v.label || v.vtype) + '</option>'; }).join('');
      if (S.id) { load(); }
    }
    if (d) { fill(d.vehicles); } else { TRK.api('fleet_live').then(function (r) { if (r.success && S) { fill(r.data.vehicles); } }); }
  }

  function preset(p) {
    var now = Math.floor(Date.now() / 1000), f, e = now;
    if (p === '1h') { f = now - 3600; } else if (p === '24h') { f = now - 86400; } else if (p === 'today') { f = TRK.dayStart(0); } else { f = TRK.dayStart(-1); e = TRK.dayStart(0); }
    $('#rp-from').value = TRK.localInput(f); $('#rp-to').value = TRK.localInput(e);
    if ($('#rp-v').value) { load(); }
  }

  function load() {
    var id = parseInt($('#rp-v').value, 10);
    if (!id) { $('#rp-err').textContent = 'Choose a vehicle first.'; return; }
    $('#rp-err').textContent = ''; S.id = id; stop();
    var btn = $('#rp-load'); btn.disabled = true;
    TRK.api('history', { id: id, from: TRK.fromInput($('#rp-from').value), to: TRK.fromInput($('#rp-to').value) }).then(function (r) {
      btn.disabled = false; if (!S) { return; }
      if (!r.success) { $('#rp-err').textContent = r.message; return; }
      S.data = r.data; S.pts = r.data.points; S.i = 0;
      draw(); stats();
    });
  }

  function draw() {
    S.route.clearLayers();
    var pts = S.pts, lim = S.data.vehicle.speed_limit || 80;
    if (!pts.length) { $('#rp-bar').classList.add('hidden'); $('#rp-err').textContent = 'No GPS points in this time range.'; return; }
    var cv = L.canvas({ padding: .3 });
    for (var i = 1; i < pts.length; i++) {
      if (pts[i][0] - pts[i - 1][0] > 900) { continue; }   // gap of 15+ min: do not draw a straight line
      L.polyline([[pts[i - 1][1], pts[i - 1][2]], [pts[i][1], pts[i][2]]], { color: TRK.map.speedColor(pts[i][3], lim), weight: 5, opacity: .9, renderer: cv, lineCap: 'round' }).addTo(S.route);
    }
    var a = pts[0], b = pts[pts.length - 1];
    L.circleMarker([a[1], a[2]], { radius: 8, color: '#fff', weight: 3, fillColor: '#1E9E62', fillOpacity: 1 }).bindTooltip('Start ' + TRK.hm(a[0])).addTo(S.route);
    L.circleMarker([b[1], b[2]], { radius: 8, color: '#fff', weight: 3, fillColor: '#D6372E', fillOpacity: 1 }).bindTooltip('End ' + TRK.hm(b[0])).addTo(S.route);
    (S.data.stats.stops || []).forEach(function (s) {
      L.marker([s.lat, s.lng], { icon: L.divIcon({ className: '', html: '<div style="background:#0B1F3A;color:#F5E6A3;border-radius:7px;font:700 12px sans-serif;padding:2px 7px;border:2px solid #fff;box-shadow:0 1px 4px rgba(0,0,0,.4)">P</div>', iconSize: [24, 22], iconAnchor: [12, 11] }) })
        .bindTooltip('Stop ' + TRK.hm(s.from) + ' - ' + TRK.hm(s.to) + ' (' + TRK.dur(s.to - s.from) + ')').addTo(S.route);
    });
    (S.data.alerts || []).forEach(function (al) {
      if (!al.lat) { return; }
      L.circleMarker([al.lat, al.lng], { radius: 7, color: '#fff', weight: 2, fillColor: al.severity === 'critical' ? '#D6372E' : '#E39B1B', fillOpacity: 1 }).bindTooltip(esc(al.message) + ' (' + TRK.hm(al.ts) + ')').addTo(S.route);
    });
    S.mp.map.fitBounds(pts.map(function (p) { return [p[1], p[2]]; }), { padding: [60, 60] });
    S.cursor = L.marker([a[1], a[2]], { icon: TRK.map.icon({ status: 'moving', heading: a[4], plate: S.data.vehicle.plate, vtype: S.data.vehicle.vtype }, true), zIndexOffset: 2000 }).addTo(S.route);
    var seek = $('#rp-seek'); seek.max = pts.length - 1; seek.value = 0;
    $('#rp-bar').classList.remove('hidden');
    if (S.at) { var k = 0; while (k < pts.length - 1 && pts[k][0] < S.at) { k++; } S.i = k; S.at = 0; seek.value = k; }
    showAt(S.i);
  }

  function showAt(i) {
    var p = S.pts[i]; if (!p || !S.cursor) { return; }
    S.cursor.setLatLng([p[1], p[2]]);
    S.cursor.setIcon(TRK.map.icon({ status: p[3] >= 3 ? 'moving' : 'idle', heading: p[4], plate: S.data.vehicle.plate, vtype: S.data.vehicle.vtype }, true));
    $('#rp-t').textContent = TRK.dt(p[0]).slice(5) + ':' + TRK.pad(new Date(p[0] * 1000).getSeconds());
    $('#rp-s').textContent = Math.round(p[3]) + ' km/h';
    $('#rp-seek').value = i;
    if (!S.mp.map.getBounds().pad(-0.1).contains([p[1], p[2]])) { S.mp.map.panTo([p[1], p[2]], { animate: true }); }
  }

  function toggle() { if (S.playing) { stop(); } else { play(); } }
  function play() {
    if (!S.pts.length) { return; }
    if (S.i >= S.pts.length - 1) { S.i = 0; }
    S.playing = true; $('#rp-play').innerHTML = TRK.icon('pause');
    var last = performance.now();
    S.timer = setInterval(function () {
      var now = performance.now(), dt = (now - last) / 1000; last = now;
      var target = S.pts[S.i][0] + dt * S.speed;     // advance in real trip seconds
      var j = S.i; while (j < S.pts.length - 1 && S.pts[j][0] < target) { j++; }
      S.i = j; showAt(S.i);
      if (S.i >= S.pts.length - 1) { stop(); }
    }, 100);
  }
  function stop() { if (!S) { return; } clearInterval(S.timer); S.playing = false; var b = $('#rp-play'); if (b) { b.innerHTML = TRK.icon('play'); } }

  function stats() {
    var s = S.data.stats, el = $('#rp-stats');
    var h = '<div class="stats4" style="margin-top:18px">' +
      '<div class="stat"><small>' + t('Distance') + '</small><b>' + TRK.num(s.distance_km, 1) + ' km</b></div>' +
      '<div class="stat"><small>' + t('Max speed') + '</small><b>' + Math.round(s.max_speed) + ' km/h</b></div>' +
      '<div class="stat"><small>' + t('Moving time') + '</small><b>' + TRK.dur(s.moving_sec) + '</b></div>' +
      '<div class="stat"><small>' + t('Stops') + '</small><b>' + s.stops.length + '</b></div></div>';
    if (s.stops.length) {
      h += '<h4 style="margin:6px 0">Stops (5+ min)</h4>' + s.stops.slice(0, 12).map(function (x) {
        return '<div class="mini-al" data-ll="' + x.lat + ',' + x.lng + '" style="cursor:pointer"><span class="sev info" style="width:26px;height:26px;font-weight:700;font-size:12px">P</span><div>' + TRK.hm(x.from) + ' - ' + TRK.hm(x.to) + '<small>' + TRK.dur(x.to - x.from) + '</small></div></div>';
      }).join('');
    }
    if (S.data.alerts.length) { h += '<h4 style="margin:14px 0 4px">Alerts in this trip</h4>' + S.data.alerts.map(function (a) { return '<div class="mini-al"><div>' + esc(a.message) + '<small>' + TRK.hm(a.ts) + '</small></div></div>'; }).join(''); }
    el.innerHTML = h;
    TRK.$$('[data-ll]', el).forEach(function (n) { n.onclick = function () { var c = n.getAttribute('data-ll').split(','); S.mp.map.setView([+c[0], +c[1]], 17); }; });
  }

  TRK.views.replay = { title: 'Replay', role: 'viewer', mount: mount, unmount: unmount };
})();
