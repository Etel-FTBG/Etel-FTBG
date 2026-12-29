/* ETEL TRACK - Live map (TR2). The numbers are the filters. One vehicle opens in one card (computer) or sheet (phone).
   Vehicles close together become one group with a number. An emergency is never grouped, hidden or filtered out. */
(function () {
  var TRK = window.TRK, $ = TRK.$, $$ = TRK.$$, esc = TRK.esc, t = TRK.t;
  var S = null;   // page state
  var NEAR = 46;  // pixels: closer than this and two vehicles would cover each other
  var phone = function () { return window.matchMedia('(max-width: 900px)').matches; };

  function mount(el, q) {
    S = { markers: {}, groups: null, filter: 'all', search: '', sel: q.id ? parseInt(q.id, 10) : null, follow: false, fitted: false, data: null, detail: null, detailT: 0, extra: null, open: false };
    el.innerHTML = '<div class="live lv" id="lv">' +
      '<aside class="live-list" id="lv-sheet"><button type="button" class="lv-grip" id="lv-grip" aria-expanded="false" aria-label="' + esc(t('Show list')) + '"><i></i></button>' +
      '<div class="vlist" id="lv-list"></div></aside>' +
      '<div class="live-map" id="lv-area"><div class="map" id="lv-map"></div><div class="map-ctl" id="lv-ctl"></div></div>' +
      '<div class="lv-top" id="lv-top"><div class="searchbox">' + TRK.icon('search') + '<input class="inp" id="lv-q" type="search" placeholder="' + esc(t('Plate, name or driver')) + '" aria-label="' + esc(t('Plate, name or driver')) + '"></div>' +
      '<div class="lv-chips" id="lv-chips" role="group"></div></div>' +
      '<button type="button" class="icon-btn lv-back hidden" id="lv-back" aria-label="' + esc(t('Back')) + '">' + TRK.icon('back') + '</button>' +
      '<div class="lv-card card hidden" id="lv-drawer"></div></div>';
    document.body.classList.add('on-live');
    S.mp = TRK.map.create($('#lv-map'));
    S.zlayer = L.layerGroup().addTo(S.mp.map);
    S.tlayer = L.layerGroup().addTo(S.mp.map);
    S.layer = L.layerGroup().addTo(S.mp.map);
    S.groups = L.layerGroup().addTo(S.mp.map);
    TRK.map.controls($('#lv-ctl'), S.mp, fitAll);
    $('#lv-q').oninput = function () { S.search = this.value.trim().toLowerCase(); renderList(); };
    $('#lv-grip').onclick = function () { setOpen(!S.open); };
    $('#lv-back').onclick = function () { select(null); };
    S.mp.map.on('click', function () { select(null); });
    S.mp.map.on('zoomend', function () { if (S && S.data) { updateMarkers(); } });
    TRK.api('geo_list').then(function (r) {
      if (!r.success || !S) { return; }
      r.data.zones.filter(function (z) { return z.active; }).forEach(function (z) { TRK.map.drawZone(z, S.zlayer); });
    });
  }
  function unmount() { document.body.classList.remove('on-live'); if (S && S.mp) { S.mp.destroy(); } S = null; }

  function resized() { setTimeout(function () { if (S && S.mp) { S.mp.map.invalidateSize(); } }, 60); }
  function setOpen(open) {
    S.open = open; $('#lv').classList.toggle('open', open);
    var g = $('#lv-grip'); g.setAttribute('aria-expanded', open ? 'true' : 'false'); g.setAttribute('aria-label', t(open ? 'Hide list' : 'Show list'));
    resized();
  }
  function byId(id) { var a = S.data ? S.data.vehicles : []; for (var i = 0; i < a.length; i++) { if (a[i].id === id) { return a[i]; } } return null; }
  // Which filter a vehicle belongs to ("never reported" counts as offline)
  function group(v) { return v.status === 'never' ? 'offline' : v.status; }
  function found(v) { return !S.search || (v.plate + ' ' + v.label + ' ' + v.driver_name + ' ' + v.device_code + ' ' + v.agency).toLowerCase().indexOf(S.search) >= 0; }
  function inFilter(v) { return v.sos === 1 || S.filter === 'all' || group(v) === S.filter; }
  function fitAll() {
    var pts = (S.data ? S.data.vehicles : []).filter(function (v) { return v.lat !== null && inFilter(v); }).map(function (v) { return [v.lat, v.lng]; });
    if (pts.length) { S.mp.map.fitBounds(pts, { padding: [50, 50], maxZoom: 15 }); }
  }

  /* ---------- words ---------- */
  function span(sec) {
    if (sec < 3600) { return Math.max(1, Math.round(sec / 60)) + ' ' + t('min'); }
    if (sec < 86400) { return Math.floor(sec / 3600) + ' ' + t('h'); }
    return Math.floor(sec / 86400) + ' ' + t('d');
  }
  // "Parked, 40 min": the time only when the server knows it
  function stateText(v) {
    var word = t(TRK.STATUS[v.status].label), now = Math.floor(Date.now() / 1000);
    if (v.status === 'offline') { return word + ', ' + span(now - v.last_ts); }
    return v.since ? word + ', ' + span(now - v.since) : word;
  }
  function chip(v) {
    if (v.sos) { return '<span class="hub-chip lv-sos">' + TRK.icon('sos') + ' ' + esc(t('Emergency')) + '</span>'; }
    return '<span class="hub-chip" style="--c:' + TRK.STATUS[v.status].text + '">' + esc(stateText(v)) + '</span>';
  }
  function pic(v) { return '<span class="fleet-pic" style="--c:' + (v.sos ? 'var(--red-fill)' : TRK.STATUS[v.status].color) + '">' + (window.TRK_VEH ? TRK_VEH.svg(v.vtype) : '') + '</span>'; }
  function about(v) { return [v.label || v.vtype, v.agency].filter(Boolean).join(', '); }

  /* ---------- the numbers are the filters ---------- */
  function renderChips() {
    var all = S.data.vehicles, n = { all: all.length, moving: 0, idle: 0, parked: 0, offline: 0 };
    all.forEach(function (v) { n[group(v)]++; });
    var box = $('#lv-chips');
    var had = document.activeElement && box.contains(document.activeElement) ? document.activeElement.getAttribute('data-f') : null;
    box.innerHTML = ['all', 'moving', 'idle', 'parked', 'offline'].map(function (k) {
      var on = S.filter === k;
      return '<button type="button" class="chip ' + (on ? 'on' : '') + '" data-f="' + k + '" aria-pressed="' + on + '">' +
        (k === 'all' ? '' : '<span class="dot" style="--c:' + TRK.STATUS[k].color + '"></span>') + esc(t(k === 'all' ? 'All' : TRK.STATUS[k].label)) + ' <b>' + n[k] + '</b></button>';
    }).join('');
    $$('#lv-chips [data-f]').forEach(function (c) {
      c.onclick = function () { S.filter = c.getAttribute('data-f'); renderChips(); renderList(); updateMarkers(); fitAll(); };
      if (had === c.getAttribute('data-f')) { c.focus(); }
    });
  }

  function renderList() {
    if (!S.data) { return; }
    var rows = S.data.vehicles.filter(function (v) { return v.sos === 1 || (inFilter(v) && found(v)); });
    rows.sort(function (a, b) { return b.sos - a.sos; });   // an emergency stays on top
    var h = rows.map(function (v) {
      return '<button type="button" class="vrow ' + (S.sel === v.id ? 'on ' : '') + (v.sos ? 'sos' : '') + '" data-id="' + v.id + '">' + pic(v) +
        '<span class="f"><b>' + esc(v.plate) + '</b><small>' + esc(about(v)) + '</small></span>' +
        (v.status === 'moving' && !v.sos ? '<span class="spd"><b>' + Math.round(v.speed) + '</b> <small>km/h</small></span>' : chip(v)) + '</button>';
    }).join('');
    var list = $('#lv-list'), top = list.scrollTop;
    list.innerHTML = h || '<div class="empty">' + TRK.icon('car') + '<div>' + esc(t(S.data.vehicles.length ? 'Nothing found.' : 'No vehicles here yet.')) + '</div>' +
      (!S.data.vehicles.length && TRK.can('admin') ? '<p><a href="#/vehicles">' + esc(t('Add a vehicle')) + '</a></p>' : '') + '</div>';
    list.scrollTop = top;
    $$('#lv-list .vrow').forEach(function (r) { r.onclick = function () { select(parseInt(r.getAttribute('data-id'), 10), true); }; });
  }

  /* ---------- markers and groups ---------- */
  function marker(v) {
    var mk = S.markers[v.id], ic = TRK.map.icon(v, S.sel === v.id);
    if (!mk) {
      mk = S.markers[v.id] = L.marker([v.lat, v.lng], { icon: ic, keyboard: false, riseOnHover: true }).addTo(S.layer);
      mk.on('click', function (e) { L.DomEvent.stopPropagation(e); select(v.id, false); });
    } else { mk.setLatLng([v.lat, v.lng]); mk.setIcon(ic); }
    mk.setZIndexOffset(v.sos ? 3000 : (S.sel === v.id ? 1000 : (v.status === 'moving' ? 100 : 0)));
  }
  function updateMarkers() {
    var m = S.mp.map, z = m.getZoom(), alone = [], groups = [], seen = {};
    S.data.vehicles.forEach(function (v) {
      if (v.lat === null || !inFilter(v)) { return; }
      if (v.sos || v.id === S.sel) { alone.push(v); return; }
      var p = m.project([v.lat, v.lng], z);
      for (var i = 0; i < groups.length; i++) { if (groups[i].p.distanceTo(p) < NEAR) { groups[i].v.push(v); return; } }
      groups.push({ p: p, v: [v] });
    });
    S.groups.clearLayers();
    groups.forEach(function (g) {
      if (g.v.length === 1) { alone.push(g.v[0]); return; }
      var lat = 0, lng = 0;
      g.v.forEach(function (v) { lat += v.lat / g.v.length; lng += v.lng / g.v.length; });
      var label = g.v.length + ' ' + t('vehicles close together');
      var ic = L.divIcon({ className: '', iconSize: [48, 48], iconAnchor: [24, 24], html: '<div class="vgroup" data-n="' + g.v.length + '" title="' + esc(g.v.map(function (v) { return v.plate; }).join(', ')) + '"><b>' + g.v.length + '</b><span class="sr">' + esc(label) + '</span></div>' });
      L.marker([lat, lng], { icon: ic }).addTo(S.groups).on('click', function (e) { L.DomEvent.stopPropagation(e); openGroup(g.v); });
    });
    alone.forEach(function (v) { seen[v.id] = 1; marker(v); });
    Object.keys(S.markers).forEach(function (id) { if (!seen[id]) { S.layer.removeLayer(S.markers[id]); delete S.markers[id]; } });
  }
  // A group: zoom in until they separate; if they are at the same spot, show their names
  function openGroup(list) {
    var m = S.mp.map, b = L.latLngBounds(list.map(function (v) { return [v.lat, v.lng]; }));
    var target = Math.min(18, m.getBoundsZoom(b, false, L.point(80, 80)));
    if (target > m.getZoom()) { m.setView(b.getCenter(), target); return; }
    var box = TRK.modal(list.length + ' ' + t('vehicles close together'), '<div class="lv-pick">' + list.map(function (v) {
      return '<button type="button" class="vrow" data-id="' + v.id + '">' + pic(v) + '<span class="f"><b>' + esc(v.plate) + '</b><small>' + esc(about(v)) + '</small></span>' + chip(v) + '</button>';
    }).join('') + '</div>', { noFocus: true });
    $$('.lv-pick [data-id]', box).forEach(function (x) { x.onclick = function () { TRK.closeModal(); select(parseInt(x.getAttribute('data-id'), 10), true); }; });
  }

  function onFleet(d) {
    if (!S) { return; }
    S.data = d;
    renderChips(); renderList();
    if (!S.fitted && d.vehicles.length) {
      S.fitted = true;
      var v = S.sel && byId(S.sel);
      if (v) { showCard(); if (v.lat !== null) { S.mp.map.setView([v.lat, v.lng], 16); } } else { fitAll(); }
    }
    updateMarkers();
    if (S.sel) { if (!byId(S.sel)) { select(null); return; } renderCard(); }
    if (S.sel && S.follow) { var s = byId(S.sel); if (s && s.lat !== null) { S.mp.map.panTo([s.lat, s.lng], { animate: true, duration: .8 }); } }
  }

  /* ---------- one vehicle ---------- */
  function showCard() {
    $('#lv').classList.toggle('picked', !!S.sel);
    $('#lv-drawer').classList.toggle('hidden', !S.sel);
    $('#lv-back').classList.toggle('hidden', !S.sel);
    resized();
  }
  function select(id, fly) {
    S.sel = id; S.follow = false; S.tlayer.clearLayers(); S.detail = null; S.detailT = 0; S.extra = null; S.drawn = '';
    showCard(); renderList(); if (S.data) { updateMarkers(); }
    if (!id) { return; }
    var v = byId(id);
    if (v && v.lat !== null && fly) { S.mp.map.setView([v.lat, v.lng], Math.max(S.mp.map.getZoom(), 15)); }
    renderCard();
    // trips and driving score of the last 7 days (phone sheet)
    TRK.api('score_get', { vehicle_id: id, days: 7 }).then(function (r) { if (S && S.sel === id && r.success) { S.extra = r.data.score; renderCard(); } });
  }
  function load(v) {
    if ((S.detail && Date.now() - S.detailT < 20000) || S.loading) { return; }
    S.loading = true;
    TRK.api('vehicle_get', { id: v.id }).then(function (r) {
      if (!S) { return; }
      S.loading = false;
      if (S.sel !== v.id) { renderCard(); return; }
      if (r.success) { S.detail = r.data; S.detailT = Date.now(); drawTrail(r.data.trail, TRK.STATUS[v.status].color); renderCard(); }
    });
  }
  var LICENCE = { ok: 'Licence OK', soon: 'Licence ends soon', expired: 'Licence ended', none: 'No licence date' };
  var PAPERS = { soon: 'A paper ends soon', expired: 'A paper has ended', ok: 'Papers OK', none: '' };

  function renderCard() {
    var v = S.sel && byId(S.sel); if (!v) { return; }
    load(v);
    var d = S.detail && S.detail.vehicle.id === v.id ? S.detail : null, td = d ? d.today : null;
    var live = v.status !== 'offline' && v.status !== 'never';   // never show an old speed as if it were now
    var speed = live ? Math.round(v.status === 'moving' ? v.speed : 0) : null;
    var box = function (val, label, cls) { return '<div class="stat ' + (cls || '') + '"><b>' + val + '</b><small>' + esc(t(label)) + '</small></div>'; };
    var papers = d ? [v.driver_id && d.driver ? t(LICENCE[d.driver.license]) : '', PAPERS[d.papers] ? t(PAPERS[d.papers]) : ''].filter(Boolean) : [];
    var bad = d && ((d.driver && (d.driver.license === 'expired' || d.driver.license === 'soon')) || d.papers === 'expired' || d.papers === 'soon');
    var h = '<div class="lv-head">' + pic(v) + '<div class="f"><h3>' + esc(v.plate) + '</h3><div class="muted">' + esc(about(v)) + '</div></div>' +
      (TRK.can('officer') ? '<button type="button" class="icon-btn only-m lv-share" aria-label="' + esc(t('Share')) + '">' + TRK.icon('globe') + '</button>' : '') +
      '<button type="button" class="icon-btn lv-x" id="dr-x" aria-label="' + esc(t('Close')) + '">' + TRK.icon('x') + '</button></div>' +
      (v.sos ? '<a class="lv-alarm" href="#/alerts">' + TRK.icon('sos') + '<span><b>' + esc(t('Emergency button pressed')) + '</b>' + esc(t('Open alerts')) + '</span></a>' : '') +
      '<div class="lv-speed"><span class="big">' + (speed === null ? '&mdash;' : speed) + '</span><span class="muted f">km/h' + (v.speed_limit ? ', ' + esc(t('limit')) + ' ' + v.speed_limit : '') + '</span>' +
      '<span class="hub-chip" style="--c:' + TRK.STATUS[v.status].text + '">' + esc(stateText(v)) + '</span></div>' +
      '<div class="bar"><i style="width:' + (speed ? Math.min(100, speed / (v.speed_limit || 100) * 100) : 0) + '%;--c:' + TRK.map.speedColor(speed || 0, v.speed_limit) + '"></i></div>' +
      '<small class="muted lv-seen">' + esc(v.last_ts ? t('Last update') + ': ' + TRK.ago(v.last_ts) : t('No signal yet')) + (v.bat >= 0 && v.bat <= 20 ? ' · ' + esc(t('Battery')) + ' ' + v.bat + '%' : '') + '</small>' +
      '<div class="lv-stats">' + box(td ? TRK.num(td.distance_km, 0) + ' km' : '…', 'Today') + box(td ? td.trips : '…', 'trips', 'only-m') +
      box(S.extra && S.extra.score !== null ? S.extra.score : '&mdash;', 'score', 'only-m') + box(td ? Math.round(td.max_speed) + ' km/h' : '…', 'Fastest today', 'only-d') + '</div>' +
      '<div class="lv-driver"><span class="fleet-pic">' + TRK.icon('user') + '</span><div class="f"><b>' + esc(v.driver_name || t('No driver')) + '</b>' +
      (papers.length ? '<small class="' + (bad ? 'warn' : 'muted') + '">' + esc(papers.join(' · ')) + '</small>' : '') + '</div>' +
      (v.phone ? '<a class="icon-btn only-d" href="tel:' + esc(v.phone) + '" aria-label="' + esc(t('Call driver')) + '">' + TRK.icon('phone') + '</a>' : '') + '</div>' +
      '<div class="lv-acts"><button type="button" class="btn gold lv-follow" id="dr-follow" aria-pressed="' + S.follow + '">' + TRK.icon('target') + ' ' + esc(t(S.follow ? 'Following' : 'Follow')) + '</button>' +
      (v.phone ? '<a class="btn soft only-m" href="tel:' + esc(v.phone) + '">' + TRK.icon('phone') + ' ' + esc(t('Call driver')) + '</a>' : '') +
      '<a class="btn soft" href="#/replay?id=' + v.id + '">' + TRK.icon('replay') + ' ' + esc(t('Replay')) + '</a>' +
      (TRK.can('officer') ? '<button type="button" class="btn soft only-d lv-share" id="dr-share">' + TRK.icon('globe') + ' ' + esc(t('Share')) + '</button>' : '') +
      '<a class="btn soft" href="#/vehicle?id=' + v.id + '">' + TRK.icon('car') + ' ' + esc(t('Details')) + '</a></div>' +
      (d && d.alerts.length ? '<h4>' + esc(t('Recent alerts')) + '</h4>' + d.alerts.slice(0, 3).map(function (a) {
        return '<div class="mini-al"><span class="sev ' + a.severity + '">' + TRK.icon((TRK.ALERT[a.type] || {}).icon || 'bell') + '</span><div>' + esc(a.message) + '<small>' + TRK.dt(a.ts) + '</small></div></div>';
      }).join('') : '');
    if (h === S.drawn) { return; }   // nothing changed: keep the buttons (and the focus) as they are
    S.drawn = h;
    var card = $('#lv-drawer'), top = card.scrollTop;
    var had = document.activeElement && card.contains(document.activeElement) ? document.activeElement.id : '';
    card.innerHTML = h; card.scrollTop = top;
    if (had) { var f = $('#' + had); if (f) { f.focus(); } }
    $('#dr-x').onclick = function () { select(null); };
    $('#dr-follow').onclick = function () { S.follow = !S.follow; renderCard(); var x = byId(S.sel); if (S.follow && x && x.lat !== null) { S.mp.map.panTo([x.lat, x.lng]); } };
    $$('#lv-drawer .lv-share').forEach(function (b) { b.onclick = function () { TRK.connect.share(v); }; });
  }

  function drawTrail(pts, color) {
    S.tlayer.clearLayers();
    if (pts && pts.length > 1) { L.polyline(pts, { color: color, weight: 5, opacity: .75 }).addTo(S.tlayer); }
  }

  TRK.views.live = { title: 'Live map', role: 'viewer', mount: mount, unmount: unmount, onFleet: onFleet };
})();
