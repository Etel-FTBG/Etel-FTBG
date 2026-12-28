/* ETEL TRACK - Live map page */
(function () {
  var TRK = window.TRK, $ = TRK.$, esc = TRK.esc, t = TRK.t;
  var S = null;   // page state

  function mount(el, q) {
    S = { markers: {}, filter: 'all', search: '', sel: q.id ? parseInt(q.id, 10) : null, follow: false, fitted: false, zones: null, trail: null, data: null, detailT: 0 };
    el.innerHTML = '<div class="live">' +
      '<aside class="live-list"><div class="live-tools">' +
      '<div class="searchbox">' + TRK.icon('search') + '<input class="inp" id="lv-q" type="search" placeholder="' + esc(t('Search plate or name')) + '" aria-label="Search"></div>' +
      '<div class="chips" id="lv-chips"></div></div><div class="vlist" id="lv-list"></div></aside>' +
      '<div class="live-map"><div class="map" id="lv-map"></div><div class="kpis" id="lv-kpis"></div>' +
      '<div class="map-ctl" id="lv-ctl"></div><div class="drawer card hidden" id="lv-drawer"></div></div></div>';
    S.mp = TRK.map.create($('#lv-map'));
    S.layer = L.layerGroup().addTo(S.mp.map);
    S.zlayer = L.layerGroup().addTo(S.mp.map);
    S.tlayer = L.layerGroup().addTo(S.mp.map);
    TRK.map.controls($('#lv-ctl'), S.mp, fitAll);
    $('#lv-q').oninput = function () { S.search = this.value.trim().toLowerCase(); renderList(); };
    S.mp.map.on('click', function () { select(null); });
    TRK.api('geo_list').then(function (r) {
      if (!r.success || !S) { return; }
      r.data.zones.filter(function (z) { return z.active; }).forEach(function (z) { TRK.map.drawZone(z, S.zlayer); });
    });
  }
  function unmount() { if (S && S.mp) { S.mp.destroy(); } S = null; }

  function fitAll() {
    var pts = (S.data ? S.data.vehicles : []).filter(function (v) { return v.lat !== null; }).map(function (v) { return [v.lat, v.lng]; });
    if (pts.length) { S.mp.map.fitBounds(pts, { padding: [70, 70], maxZoom: 15 }); }
  }

  function matches(v) {
    if (S.filter !== 'all' && v.status !== S.filter) { return false; }
    if (!S.search) { return true; }
    return (v.plate + ' ' + v.label + ' ' + v.driver_name + ' ' + v.device_code).toLowerCase().indexOf(S.search) >= 0;
  }

  function onFleet(d) {
    if (!S) { return; }
    S.data = d;
    renderKpis(d); renderList(); updateMarkers(d);
    if (!S.fitted && d.vehicles.length) { S.fitted = true; if (S.sel) { var v = byId(S.sel); if (v && v.lat !== null) { S.mp.map.setView([v.lat, v.lng], 16); } } else { fitAll(); } }
    if (S.sel) { renderDrawer(); }
  }
  function byId(id) { var a = S.data ? S.data.vehicles : []; for (var i = 0; i < a.length; i++) { if (a[i].id === id) { return a[i]; } } return null; }

  function renderKpis(d) {
    var s = d.summary, h = '';
    [['all', 'Total', s.total, '#061230'], ['moving', 'Moving', s.moving, '#0F7552'], ['idle', 'Idle', s.idle, '#C98A00'],
      ['parked', 'Parked', s.parked, '#1E4FA8'], ['offline', 'Offline', s.offline, '#7A8296']].forEach(function (k) {
      h += '<div class="kpi" data-f="' + k[0] + '" role="button" tabindex="0"><b>' + k[2] + '</b><small><span class="dot" style="--c:' + k[3] + '"></span>' + t(k[1]) + '</small></div>';
    });
    h += '<a class="kpi" href="#/alerts" style="text-decoration:none;color:inherit"><b style="color:' + (d.open_alerts ? 'var(--red)' : 'inherit') + '">' + d.open_alerts + '</b><small>' + t('Open alerts') + '</small></a>';
    $('#lv-kpis').innerHTML = h;
    TRK.$$('#lv-kpis [data-f]').forEach(function (k) { k.onclick = function () { S.filter = k.getAttribute('data-f'); renderList(); renderChips(); }; });
    renderChips();
  }
  function renderChips() {
    var s = S.data ? S.data.summary : {};
    var h = '';
    ['all', 'moving', 'idle', 'parked', 'offline'].forEach(function (k) {
      var n = k === 'all' ? s.total : s[k];
      h += '<button class="chip ' + (S.filter === k ? 'on' : '') + '" data-f="' + k + '">' + t(k === 'all' ? 'Total' : TRK.STATUS[k].label) + ' <b>' + (n || 0) + '</b></button>';
    });
    $('#lv-chips').innerHTML = h;
    TRK.$$('#lv-chips [data-f]').forEach(function (c) { c.onclick = function () { S.filter = c.getAttribute('data-f'); renderChips(); renderList(); }; });
  }

  function renderList() {
    if (!S.data) { return; }
    var rows = S.data.vehicles.filter(matches), h = '';
    rows.forEach(function (v) {
      var st = TRK.STATUS[v.status];
      h += '<div class="vrow ' + (S.sel === v.id ? 'on' : '') + '" data-id="' + v.id + '" tabindex="0" role="button">' +
        '<span class="dot" style="--c:' + st.color + '"></span><div><b>' + esc(v.plate) + '</b><small>' + esc(v.label || v.vtype) + ' &middot; ' + (v.status === 'never' ? 'no signal yet' : TRK.ago(v.last_ts)) + '</small></div>' +
        '<div class="spd">' + (v.status === 'moving' ? Math.round(v.speed) + '<small>km/h</small>' : '<small>' + t(st.label) + '</small>') + '</div></div>';
    });
    $('#lv-list').innerHTML = h || '<div class="empty">' + TRK.icon('truck') + '<div>No vehicles here yet.</div>' + (TRK.can('admin') ? '<p><a href="#/vehicles">Add a vehicle or start the demo fleet</a></p>' : '') + '</div>';
    TRK.$$('#lv-list .vrow').forEach(function (r) {
      var go = function () { select(parseInt(r.getAttribute('data-id'), 10), true); };
      r.onclick = go; r.onkeydown = function (e) { if (e.key === 'Enter') { go(); } };
    });
  }

  function updateMarkers(d) {
    var seen = {};
    d.vehicles.forEach(function (v) {
      if (v.lat === null) { return; }
      seen[v.id] = 1;
      var mk = S.markers[v.id], ic = TRK.map.icon(v, S.sel === v.id);
      if (!mk) {
        mk = S.markers[v.id] = L.marker([v.lat, v.lng], { icon: ic, keyboard: false, riseOnHover: true }).addTo(S.layer);
        mk.on('click', function (e) { L.DomEvent.stopPropagation(e); select(v.id, false); });
      } else { mk.setLatLng([v.lat, v.lng]); mk.setIcon(ic); }
      mk.setZIndexOffset(S.sel === v.id ? 1000 : (v.status === 'moving' ? 100 : 0));
      mk.setOpacity(matches(v) ? 1 : 0.18);
    });
    Object.keys(S.markers).forEach(function (id) { if (!seen[id]) { S.layer.removeLayer(S.markers[id]); delete S.markers[id]; } });
    if (S.sel && S.follow) { var s = byId(S.sel); if (s && s.lat !== null) { S.mp.map.panTo([s.lat, s.lng], { animate: true, duration: .8 }); } }
  }

  function select(id, fly) {
    S.sel = id; S.follow = false; S.tlayer.clearLayers();
    renderList(); if (S.data) { updateMarkers(S.data); }
    var dr = $('#lv-drawer');
    if (!id) { dr.classList.add('hidden'); return; }
    var v = byId(id);
    if (v && v.lat !== null && fly) { S.mp.map.flyTo([v.lat, v.lng], Math.max(S.mp.map.getZoom(), 15), { duration: .8 }); }
    dr.classList.remove('hidden'); dr.innerHTML = '<p class="muted">Loading...</p>'; S.detail = null; S.detailT = 0;
    renderDrawer();
  }

  function renderDrawer() {
    var v = byId(S.sel); if (!v) { return; }
    var st = TRK.STATUS[v.status], d = S.detail, dr = $('#lv-drawer');
    var needLoad = !d || d.vehicle.id !== v.id || Date.now() - S.detailT > 20000;
    if (needLoad && !S.loading) {
      S.loading = true;
      TRK.api('vehicle_get', { id: v.id }).then(function (r) {
        S.loading = false; if (!S || S.sel !== v.id) { return; }
        if (r.success) { S.detail = r.data; S.detailT = Date.now(); drawTrail(r.data.trail, st.color); renderDrawer(); }
      });
    }
    var bat = v.bat >= 0 ? v.bat : null;
    var td = d && d.vehicle.id === v.id ? d.today : null;
    dr.innerHTML = '<div class="head"><div><h3>' + esc(v.plate) + '</h3><div class="muted">' + esc(v.label || v.vtype) + '</div></div>' +
      '<div class="row gap"><span class="pill"><span class="dot" style="--c:' + st.color + '"></span>' + t(st.label) + '</span><button class="icon-btn" id="dr-x" aria-label="Close">' + TRK.icon('x') + '</button></div></div>' +
      '<div class="speedo"><div><span class="big">' + Math.round(v.status === 'moving' ? v.speed : 0) + '</span> <small>km/h</small></div>' +
      '<div style="flex:1"><div class="bar"><i style="width:' + Math.min(100, v.speed / (v.speed_limit || 100) * 100) + '%;--c:' + TRK.map.speedColor(v.speed, v.speed_limit) + '"></i></div><small class="muted">Limit ' + (v.speed_limit || '-') + ' km/h</small></div></div>' +
      '<div class="stats4">' +
      '<div class="stat"><small>' + t('Driver') + '</small><b style="font-size:14px">' + esc(v.driver_name || '-') + '</b>' + (v.phone ? '<div><a href="tel:' + esc(v.phone) + '">' + esc(v.phone) + '</a></div>' : '') + '</div>' +
      '<div class="stat"><small>' + t('Last update') + '</small><b style="font-size:14px">' + TRK.ago(v.last_ts) + '</b></div>' +
      '<div class="stat"><small>' + t('Battery') + '</small><b>' + (bat === null ? '-' : bat + '%') + '</b></div>' +
      '<div class="stat"><small>Engine</small><b>' + (v.ign ? 'On' : 'Off') + '</b></div>' +
      '<div class="stat"><small>Today ' + t('Distance').toLowerCase() + '</small><b>' + (td ? TRK.num(td.distance_km, 1) + ' km' : '...') + '</b></div>' +
      '<div class="stat"><small>Today ' + t('Max speed').toLowerCase() + '</small><b>' + (td ? Math.round(td.max_speed) + ' km/h' : '...') + '</b></div></div>' +
      '<div class="row gap" style="flex-wrap:wrap"><a class="btn sm gold" href="#/vehicle?id=' + v.id + '">' + TRK.icon('user') + ' ' + t('Profile') + '</a><a class="btn sm" href="#/replay?id=' + v.id + '">' + TRK.icon('replay') + ' ' + t('Replay') + '</a>' +
      '<button class="btn sm ghost" id="dr-follow">' + TRK.icon('target') + ' ' + t('Follow') + (S.follow ? ': on' : '') + '</button></div>' +
      (d && d.alerts.length ? '<h4 style="margin:16px 0 4px">Recent alerts</h4>' + d.alerts.slice(0, 4).map(function (a) {
        return '<div class="mini-al"><span class="sev ' + a.severity + '" style="width:26px;height:26px">' + TRK.icon((TRK.ALERT[a.type] || {}).icon || 'bell', '') + '</span><div>' + esc(a.message) + '<small>' + TRK.dt(a.ts) + '</small></div></div>';
      }).join('') : '');
    $('#dr-x').onclick = function () { select(null); };
    $('#dr-follow').onclick = function () { S.follow = !S.follow; renderDrawer(); };
  }

  function drawTrail(pts, color) {
    S.tlayer.clearLayers();
    if (pts && pts.length > 1) { L.polyline(pts, { color: color, weight: 4, opacity: .7 }).addTo(S.tlayer); }
  }

  TRK.views.live = { title: 'Live map', role: 'viewer', mount: mount, unmount: unmount, onFleet: onFleet };
})();
