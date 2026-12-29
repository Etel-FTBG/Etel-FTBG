/* ETEL TRACK - Zones (geofences): draw a circle or polygon, choose the alert rule */
(function () {
  var TRK = window.TRK, $ = TRK.$, esc = TRK.esc, t = TRK.t;
  var S = null;
  var RULES = { both: 'Alert when a vehicle enters or leaves', enter: 'Alert when a vehicle enters (restricted area)', exit: 'Alert when a vehicle leaves (allowed area)' };

  var TYPES = { car: 'Car', bus: 'Bus', truck: 'Truck', ambulance: 'Ambulance', motorbike: 'Motorbike', other: 'Other' };
  function typeBoxes(chosen) {
    return '<fieldset class="zn-types"><legend>' + esc(t('Which vehicles')) + '</legend><p>' + esc(t('Nothing ticked means every vehicle.')) + '</p><div>' +
      Object.keys(TYPES).map(function (k) { return '<label><input type="checkbox" data-vt="' + k + '"' + (chosen.indexOf(k) >= 0 ? ' checked' : '') + '> <span>' + esc(t(TYPES[k])) + '</span></label>'; }).join('') + '</div></fieldset>';
  }
  function ticked(root) { return TRK.$$('[data-vt]', root).filter(function (x) { return x.checked; }).map(function (x) { return x.getAttribute('data-vt'); }); }
  function typeText(list) {
    return list && list.length ? t('Only') + ': ' + list.map(function (k) { return t(TYPES[k] || k); }).join(', ') : t('All vehicles');
  }

  // "If it does not come back": only for zones that alert on leaving
  function escSelect(id, val, rule) {
    return '<label class="field" id="' + id + '-box"' + (rule === 'enter' ? ' style="display:none"' : '') + '><span>' + esc(t('If it does not come back')) + '</span><select id="' + id + '">' +
      [0, 5, 10, 15, 30].map(function (m) { return '<option value="' + m + '"' + (m === val ? ' selected' : '') + '>' + esc(m ? t('Warn again after') + ' ' + m + ' ' + t('minutes') : t('No more warnings')) + '</option>'; }).join('') +
      '</select><small class="muted">' + esc(t('Then a loud alarm after the same time again.')) + '</small></label>';
  }

  function mount(el) {
    S = { zones: [], draw: null, layers: {} };
    el.innerHTML = '<div class="split"><aside class="panel" id="zn-panel"></aside><div class="live-map"><div class="map" id="zn-map"></div><div class="map-ctl" id="zn-ctl"></div></div></div>';
    S.mp = TRK.map.create($('#zn-map'));
    S.group = L.layerGroup().addTo(S.mp.map);
    S.dg = L.layerGroup().addTo(S.mp.map);
    TRK.map.controls($('#zn-ctl'), S.mp, null);
    S.mp.map.on('click', function (e) { if (S.draw) { onMapClick(e.latlng); } });
    load(true);
  }

  function load(fit) {
    TRK.api('geo_list').then(function (r) {
      if (!S) { return; }
      S.zones = r.success ? r.data.zones : [];
      S.group.clearLayers(); S.layers = {};
      var bounds = [];
      S.zones.forEach(function (z) {
        var l = TRK.map.drawZone(z, S.group);
        if (l) { S.layers[z.id] = l; l.on('click', function () { if (!S.draw) { S.mp.map.fitBounds(l.getBounds(), { padding: [60, 60] }); } }); bounds.push(l.getBounds()); }
      });
      if (fit && bounds.length) { var b = bounds[0]; bounds.forEach(function (x) { b.extend(x); }); S.mp.map.fitBounds(b, { padding: [60, 60], maxZoom: 15 }); }
      panel();
    });
  }

  function panel() {
    var p = $('#zn-panel'); if (!p) { return; }
    if (S.draw) { return drawPanel(p); }
    var h = '<h3>' + t('Zones') + '</h3><p class="muted pad-b">A zone is an area on the map. The system raises an alert when a vehicle crosses its border.</p>';
    if (TRK.can('officer')) {
      h += '<div class="row gap pad-b"><button class="btn gold" id="zn-c">' + TRK.icon('plus') + ' Circle</button><button class="btn" id="zn-p">' + TRK.icon('plus') + ' Polygon</button></div>';
    }
    if (!S.zones.length) { h += '<div class="empty">' + TRK.icon('zone') + '<div>No zones yet.</div></div>'; }
    S.zones.forEach(function (z) {
      var col = z.rule === 'enter' ? '#1E4FA8' : (z.rule === 'exit' ? '#0F7552' : '#C98A00');
      h += '<div class="card" style="padding:12px 14px;margin-bottom:10px"><div class="row between"><b><span class="dot" style="--c:' + col + ';margin-right:8px"></span>' + esc(z.name) + '</b>' +
        (TRK.can('officer') ? '<span class="row gap"><button class="icon-btn" data-e="' + z.id + '" aria-label="Edit">' + TRK.icon('edit') + '</button><button class="icon-btn" data-d="' + z.id + '" aria-label="Delete">' + TRK.icon('trash') + '</button></span>' : '') +
        '</div><small class="muted">' + z.shape + ' &middot; ' + esc(RULES[z.rule]) + (z.is_demo ? ' &middot; demo' : '') + (z.active ? '' : ' &middot; OFF') + '</small><div class="zn-for">' + esc(typeText(z.vtypes)) + (z.escalate_min ? ' · ' + esc(t('Warns again after') + ' ' + z.escalate_min + ' ' + t('minutes')) : '') + '</div></div>';
    });
    p.innerHTML = h;
    var c = $('#zn-c'), pg = $('#zn-p');
    if (c) { c.onclick = function () { startDraw('circle'); }; }
    if (pg) { pg.onclick = function () { startDraw('polygon'); }; }
    TRK.$$('[data-e]', p).forEach(function (b) { b.onclick = function () { editZone(parseInt(b.getAttribute('data-e'), 10)); }; });
    TRK.$$('[data-d]', p).forEach(function (b) { b.onclick = function () {
      var id = parseInt(b.getAttribute('data-d'), 10);
      TRK.confirm('Delete this zone? Alerts already raised stay in the list.', 'Delete', function () { TRK.api('geo_delete', { id: id }).then(function (r) { TRK.toast(r.success ? 'Zone deleted' : r.message, r.success ? 'good' : 'bad'); load(false); }); });
    }; });
  }

  function startDraw(shape) { S.draw = { shape: shape, center: null, r: 500, pts: [], name: '', rule: 'both', vtypes: [], esc: 0 }; S.mp.map.getContainer().style.cursor = 'crosshair'; panel(); }
  function stopDraw() { S.draw = null; S.dg.clearLayers(); S.mp.map.getContainer().style.cursor = ''; panel(); }

  function drawPanel(p) {
    var d = S.draw, circ = d.shape === 'circle';
    p.innerHTML = '<h3>New ' + d.shape + ' zone</h3><div class="warnbox">' + (circ ? 'Click the map to place the centre. Then set the radius.' : 'Click the map to add corners (at least 3).') + '</div>' +
      '<label class="field"><span>' + t('Name') + '</span><input id="zd-name" value="' + esc(d.name) + '" placeholder="e.g. Hospital area"></label>' +
      '<label class="field"><span>Alert rule</span><select id="zd-rule">' + Object.keys(RULES).map(function (k) { return '<option value="' + k + '"' + (d.rule === k ? ' selected' : '') + '>' + RULES[k] + '</option>'; }).join('') + '</select></label>' +
      escSelect('zd-esc', d.esc, d.rule) + typeBoxes(d.vtypes) +
      (circ ? '<label class="field"><span>Radius: <b id="zd-rv">' + d.r + '</b> m</span><input id="zd-r" type="range" min="50" max="5000" step="50" value="' + d.r + '"></label>' : '<div class="row gap pad-b"><span class="muted">' + d.pts.length + ' corners</span><button class="btn sm ghost" id="zd-undo">Undo last corner</button></div>') +
      '<div class="err" id="zd-err"></div><div class="row gap"><button class="btn" id="zd-save">' + t('Save') + '</button><button class="btn ghost" id="zd-cancel">' + t('Cancel') + '</button></div>';
    $('#zd-name').oninput = function () { d.name = this.value; };
    $('#zd-rule').onchange = function () { d.rule = this.value; $('#zd-esc-box').style.display = d.rule === 'enter' ? 'none' : ''; };
    $('#zd-esc').onchange = function () { d.esc = Number(this.value); };
    TRK.$$('[data-vt]', p).forEach(function (x) { x.onchange = function () { d.vtypes = ticked(p); }; });
    if (circ) { $('#zd-r').oninput = function () { d.r = parseInt(this.value, 10); $('#zd-rv').textContent = d.r; redraw(); }; }
    else { $('#zd-undo').onclick = function () { d.pts.pop(); redraw(); panel(); }; }
    $('#zd-cancel').onclick = stopDraw;
    $('#zd-save').onclick = save;
  }

  function onMapClick(ll) {
    var d = S.draw;
    if (d.shape === 'circle') { d.center = [ll.lat, ll.lng]; } else { d.pts.push([ll.lat, ll.lng]); panel(); }
    redraw();
  }
  function redraw() {
    var d = S.draw; S.dg.clearLayers();
    var st = { color: '#C98A00', weight: 3, fillColor: '#C98A00', fillOpacity: .18, dashArray: '6 6' };
    if (d.shape === 'circle' && d.center) { L.circle(d.center, Object.assign({ radius: d.r }, st)).addTo(S.dg); }
    if (d.shape === 'polygon') {
      d.pts.forEach(function (p) { L.circleMarker(p, { radius: 5, color: '#061230', fillColor: '#C98A00', fillOpacity: 1 }).addTo(S.dg); });
      if (d.pts.length >= 3) { L.polygon(d.pts, st).addTo(S.dg); } else if (d.pts.length === 2) { L.polyline(d.pts, st).addTo(S.dg); }
    }
  }

  function save() {
    var d = S.draw, body = { name: d.name, shape: d.shape, rule: d.rule, vtypes: d.vtypes, escalate_min: d.esc };
    if (d.shape === 'circle') { if (!d.center) { $('#zd-err').textContent = 'Click the map to place the centre.'; return; } body.data = { lat: d.center[0], lng: d.center[1], r: d.r }; }
    else { if (d.pts.length < 3) { $('#zd-err').textContent = 'Add at least 3 corners.'; return; } body.data = { points: d.pts }; }
    TRK.api('geo_save', body).then(function (r) {
      if (!r.success) { $('#zd-err').textContent = r.message; return; }
      TRK.toast('Zone saved', 'good'); stopDraw(); load(false);
    });
  }

  function editZone(id) {
    var z = S.zones.filter(function (x) { return x.id === id; })[0]; if (!z) { return; }
    var m = TRK.modal('Edit zone',
      '<label class="field"><span>' + t('Name') + '</span><input id="ze-name" value="' + esc(z.name) + '"></label>' +
      '<label class="field"><span>Alert rule</span><select id="ze-rule">' + Object.keys(RULES).map(function (k) { return '<option value="' + k + '"' + (z.rule === k ? ' selected' : '') + '>' + RULES[k] + '</option>'; }).join('') + '</select></label>' +
      escSelect('ze-esc', z.escalate_min || 0, z.rule) + typeBoxes(z.vtypes || []) +
      '<label class="row gap pad-b"><input type="checkbox" id="ze-on"' + (z.active ? ' checked' : '') + '> Zone is active</label><div class="err" id="ze-err"></div>' +
      '<div class="row end gap"><button class="btn ghost" data-close2>' + t('Cancel') + '</button><button class="btn" id="ze-save">' + t('Save') + '</button></div>');
    $('[data-close2]', m).onclick = TRK.closeModal;
    $('#ze-rule', m).onchange = function () { $('#ze-esc-box').style.display = this.value === 'enter' ? 'none' : ''; };
    $('#ze-save', m).onclick = function () {
      TRK.api('geo_save', { id: z.id, name: $('#ze-name').value, shape: z.shape, data: z.data, rule: $('#ze-rule').value, active: $('#ze-on').checked ? 1 : 0, agency_id: z.agency_id, vtypes: ticked(m), escalate_min: Number($('#ze-esc').value) }).then(function (r) {
        if (!r.success) { $('#ze-err').textContent = r.message; return; }
        TRK.closeModal(); TRK.toast('Zone updated', 'good'); load(false);
      });
    };
  }

  TRK.views.zones = { title: 'Zones', role: 'viewer', mount: mount, unmount: function () { if (S && S.mp) { S.mp.destroy(); } S = null; } };
})();
