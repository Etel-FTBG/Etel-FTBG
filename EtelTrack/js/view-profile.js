/* ETEL TRACK - profile helpers (photo, papers with expiry) and the VEHICLE profile page */
(function () {
  var TRK = window.TRK, $ = TRK.$, esc = TRK.esc, t = TRK.t;
  var P = TRK.prof = {};
  var S = null;

  /* ---------- shared helpers (also used by view-drivers.js) ---------- */
  var ST = { ok: 'Valid', soon: 'Ends soon', expired: 'Expired', none: 'No date' };
  P.st = function (s) { return '<span class="st ' + s + '">' + t(ST[s] || s) + '</span>'; };
  P.dateStr = function (ts) { if (!ts) { return '-'; } var d = new Date(ts * 1000); return d.getFullYear() + '-' + TRK.pad(d.getMonth() + 1) + '-' + TRK.pad(d.getDate()); };
  P.toInput = function (ts) { return ts ? P.dateStr(ts) : ''; };
  P.fromInput = function (v) { return v ? Math.floor(new Date(v + 'T23:59:00').getTime() / 1000) : 0; };
  P.left = function (ts) {
    if (!ts) { return ''; }
    var d = Math.round((ts - Date.now() / 1000) / 86400);
    return d < 0 ? Math.abs(d) + ' days late' : (d === 0 ? 'ends today' : d + ' days left');
  };
  P.initials = function (n) { var w = String(n || '?').trim().split(/\s+/); return (w[0].charAt(0) + (w[1] ? w[1].charAt(0) : '')).toUpperCase(); };
  P.photo = function (src, name, cls) {
    return src ? '<img class="prof-ph ' + (cls || '') + '" alt="' + esc(name) + '" src="' + esc(src) + '">'
      : '<div class="prof-ph ' + (cls || '') + '" aria-hidden="true">' + esc(P.initials(name)) + '</div>';
  };
  var DOCN = { insurance: 'Insurance', registration: 'Registration (Libre)', inspection: 'Annual inspection', road_tax: 'Road tax', permit: 'Permit',
    medical: 'Medical certificate', training: 'Training', id_card: 'ID card', licence: 'Driving licence', other: 'Other' };
  P.docName = function (k) { return t(DOCN[k] || k); };
  P.worst = function (list) {
    var rank = { none: 0, ok: 1, soon: 2, expired: 3 }, w = 'none';
    list.forEach(function (s) { if (rank[s] > rank[w]) { w = s; } });
    return w;
  };

  // Picture picker: the browser shrinks the photo to 320 px, so only a small JPEG is sent.
  P.photoPicker = function (current, name) {
    var state = { value: null };   // null = keep, '' = remove, 'data:...' = new
    var box = document.createElement('div');
    box.className = 'ph-pick';
    function draw() {
      var src = state.value === null ? current : state.value;
      box.innerHTML = P.photo(src, name || '?', 'md') + '<div><label class="btn ghost sm" style="cursor:pointer">Choose photo<input type="file" accept="image/*" hidden></label> ' +
        (src ? '<button type="button" class="btn ghost sm" data-rm>Remove</button>' : '') + '<div class="muted" style="font-size:13px;margin-top:4px">A clear face or vehicle picture.</div></div>';
      var f = box.querySelector('input'), rm = box.querySelector('[data-rm]');
      f.onchange = function () {
        var file = f.files && f.files[0]; if (!file) { return; }
        var img = new Image(), url = URL.createObjectURL(file);
        img.onload = function () {
          var k = Math.min(1, 320 / Math.max(img.width, img.height)), c = document.createElement('canvas');
          c.width = Math.max(1, Math.round(img.width * k)); c.height = Math.max(1, Math.round(img.height * k));
          c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
          state.value = c.toDataURL('image/jpeg', 0.82); URL.revokeObjectURL(url); draw();
        };
        img.onerror = function () { TRK.toast('This file is not a picture', 'bad'); };
        img.src = url;
      };
      if (rm) { rm.onclick = function () { state.value = ''; draw(); }; }
    }
    draw();
    return { el: box, get: function () { return state.value; } };
  };

  P.alertsCard = function (alerts) {
    if (!alerts || !alerts.length) { return '<div class="card pad"><h3>Recent alerts</h3><div class="muted">No alerts.</div></div>'; }
    return '<div class="card pad"><h3>Recent alerts</h3>' + alerts.map(function (a) {
      return '<div class="mini-al"><span class="sev ' + a.severity + '" style="width:26px;height:26px">' + TRK.icon((TRK.ALERT[a.type] || {}).icon || 'bell', '') + '</span><div>' + esc(a.message) +
        '<small>' + TRK.dt(a.ts) + (a.ack_ts ? '' : ' &middot; open') + '</small></div></div>';
    }).join('') + '</div>';
  };

  P.statsCard = function (s, who) {
    if (!s) { return '<div class="card pad"><h3>Last 7 days</h3><div class="muted">No vehicle is assigned yet.</div></div>'; }
    return '<div class="card pad"><h3>Last 7 days' + (who ? '<small class="muted">' + esc(who) + '</small>' : '') + '</h3><div class="stats4">' +
      '<div class="stat"><small>' + t('Distance') + '</small><b>' + TRK.num(s.distance_km, 1) + ' km</b></div>' +
      '<div class="stat"><small>' + t('Max speed') + '</small><b>' + Math.round(s.max_speed) + ' km/h</b></div>' +
      '<div class="stat"><small>' + t('Moving time') + '</small><b>' + TRK.dur(s.moving_sec) + '</b></div>' +
      '<div class="stat"><small>Speeding alerts</small><b>' + s.speeding + '</b></div>' +
      '<div class="stat"><small>' + t('Stops') + '</small><b>' + s.stops + '</b></div>' +
      '<div class="stat"><small>Open alerts</small><b>' + s.open_alerts + '</b></div></div></div>';
  };

  /* ---------- papers (documents) ---------- */
  P.docsCard = function (type, id, docs) {
    var h = '<div class="card pad"><h3>' + t('Documents') + (TRK.can('admin') ? '<button class="btn sm" id="dc-add">' + TRK.icon('plus') + ' Add</button>' : '') + '</h3>';
    if (!docs.length) { h += '<div class="muted">No papers yet.</div>'; }
    docs.forEach(function (d) {
      h += '<div class="doc-row"><div class="nm"><b>' + esc(P.docName(d.doc_type)) + '</b><small>' + esc(d.number || '') + (d.number && d.note ? ' &middot; ' : '') + esc(d.note || '') + '</small></div>' +
        '<div style="text-align:right"><div>' + P.st(d.status) + '</div><small class="muted">' + (d.expiry ? P.dateStr(d.expiry) + ' &middot; ' + P.left(d.expiry) : '') + '</small></div>' +
        (TRK.can('admin') ? '<div class="row gap"><button class="icon-btn" data-de="' + d.id + '" aria-label="Edit">' + TRK.icon('edit') + '</button><button class="icon-btn" data-dd="' + d.id + '" aria-label="Delete">' + TRK.icon('trash') + '</button></div>' : '') + '</div>';
    });
    return h + '</div>';
  };
  P.wireDocs = function (root, type, id, docs, reload) {
    var add = $('#dc-add', root);
    if (add) { add.onclick = function () { P.docForm(type, id, null, reload); }; }
    TRK.$$('[data-de]', root).forEach(function (b) {
      b.onclick = function () { P.docForm(type, id, docs.filter(function (x) { return x.id == b.getAttribute('data-de'); })[0], reload); };
    });
    TRK.$$('[data-dd]', root).forEach(function (b) {
      b.onclick = function () { TRK.confirm('Delete this paper?', 'Delete', function () { TRK.api('doc_delete', { id: b.getAttribute('data-dd') }).then(function (r) { TRK.toast(r.success ? 'Deleted' : r.message, r.success ? 'good' : 'bad'); reload(); }); }); };
    });
  };
  P.docForm = function (type, id, d, reload) {
    var kinds = type === 'driver' ? ['medical', 'training', 'id_card', 'permit', 'other'] : ['insurance', 'registration', 'inspection', 'road_tax', 'permit', 'other'];
    var m = TRK.modal(d ? 'Edit paper' : 'Add paper',
      '<div class="grid2"><label class="field"><span>Type</span><select id="df-type">' + kinds.map(function (k) { return '<option value="' + k + '"' + (d && d.doc_type === k ? ' selected' : '') + '>' + esc(P.docName(k)) + '</option>'; }).join('') + '</select></label>' +
      '<label class="field"><span>Number</span><input id="df-no" maxlength="60" value="' + esc(d ? d.number : '') + '"></label>' +
      '<label class="field"><span>Issued</span><input id="df-is" type="date" value="' + P.toInput(d ? d.issued : 0) + '"></label>' +
      '<label class="field"><span>Expires</span><input id="df-ex" type="date" value="' + P.toInput(d ? d.expiry : 0) + '"></label></div>' +
      '<label class="field"><span>Note</span><input id="df-note" maxlength="200" value="' + esc(d ? d.note : '') + '"></label>' +
      '<div class="err" id="df-err"></div><div class="row end gap"><button class="btn ghost" data-close2>' + t('Cancel') + '</button><button class="btn" id="df-save">' + t('Save') + '</button></div>');
    $('[data-close2]', m).onclick = TRK.closeModal;
    $('#df-save', m).onclick = function () {
      TRK.api('doc_save', { id: d ? d.id : 0, owner_type: type, owner_id: id, doc_type: $('#df-type').value, number: $('#df-no').value,
        issued: P.fromInput($('#df-is').value), expiry: P.fromInput($('#df-ex').value), note: $('#df-note').value }).then(function (r) {
        if (!r.success) { $('#df-err').textContent = r.message; return; }
        TRK.closeModal(); TRK.toast('Saved', 'good'); reload();
      });
    };
  };

  /* ================= VEHICLE PROFILE ================= */
  function mount(el, q) {
    S = { id: parseInt(q.id, 10) || 0, el: el };
    el.innerHTML = '<div class="page"><div class="empty">Loading...</div></div>';
    load();
  }
  function load() {
    if (!S) { return; }
    TRK.api('vehicle_profile', { id: S.id }).then(function (r) {
      if (!S) { return; }
      if (!r.success) { S.el.innerHTML = '<div class="page"><div class="empty">' + esc(r.message || 'Vehicle not found') + '<p><a href="#/live">Back to the map</a></p></div></div>'; return; }
      S.d = r.data; draw();
    });
  }
  function draw() {
    var d = S.d, v = d.vehicle, st = TRK.STATUS[v.status], drv = d.driver;
    var paper = P.worst(d.docs.map(function (x) { return x.status; }));
    var title = [v.make, v.model, v.year || '', v.color].filter(function (x) { return x; }).join(' ');
    var pic = v.photo || !window.TRK_VEH ? P.photo(v.photo, v.plate) : '<div class="prof-ph veh" aria-hidden="true">' + TRK_VEH.svg(v.vtype) + '</div>';
    var h = '<div class="page"><div class="prof-head">' + pic +
      '<div class="info"><h1>' + esc(v.plate) + '</h1><div class="sub">' + esc(v.label || v.vtype) + (title ? ' &middot; ' + esc(title) : '') + '</div>' +
      '<div class="row gap" style="margin-top:10px;flex-wrap:wrap"><span class="pill"><span class="dot" style="--c:' + st.color + '"></span>' + t(st.label) + '</span>' +
      '<span class="pill">Papers: ' + P.st(paper) + '</span>' + (d.agency_name ? '<span class="pill">' + esc(d.agency_name) + '</span>' : '') +
      (v.is_demo ? '<span class="pill">demo</span>' : '') + '</div></div>' +
      '<div class="acts"><a class="btn gold" href="#/replay?id=' + v.id + '">' + TRK.icon('replay') + ' ' + t('Replay') + '</a><a class="btn ghost" href="#/live">' + TRK.icon('live') + ' ' + t('Live map') + '</a>' +
      (TRK.can('officer') ? '<button class="btn ghost" id="vp-share">' + TRK.icon('globe') + ' Share</button>' : '') + (TRK.can('admin') ? '<button class="btn ghost" id="vp-edit">' + TRK.icon('edit') + ' ' + t('Edit') + '</button>' : '') + '</div></div>' +
      '<div class="prof-grid"><div class="col">' +
      '<div class="card pad"><h3>Vehicle details</h3><dl class="kv">' +
      '<dt>Type</dt><dd>' + esc(v.vtype) + '</dd><dt>Make and model</dt><dd>' + esc([v.make, v.model].join(' ').trim() || '-') + '</dd>' +
      '<dt>Year, colour</dt><dd>' + esc((v.year || '-') + ' / ' + (v.color || '-')) + '</dd><dt>VIN (chassis)</dt><dd class="mono">' + esc(v.vin || '-') + '</dd>' +
      '<dt>Fuel, seats</dt><dd>' + esc((v.fuel || '-') + ' / ' + (v.seats || '-')) + '</dd><dt>Speed limit</dt><dd>' + (v.speed_limit || '-') + ' km/h</dd>' +
      '<dt>Tracker code</dt><dd class="mono">' + esc(v.device_code) + '</dd><dt>' + t('Last update') + '</dt><dd>' + (v.last_ts ? TRK.ago(v.last_ts) : 'never') + '</dd>' +
      '<dt>' + t('Battery') + '</dt><dd>' + (v.bat >= 0 ? v.bat + '%' : '-') + '</dd><dt>Engine</dt><dd>' + (v.last_ts ? (v.ign ? 'On' : 'Off') : '-') + '</dd></dl></div>' +
      (TRK.can('admin') ? alarmCard(v) : '') + P.docsCard('vehicle', v.id, d.docs) + '<div id="care-sens"></div><div id="care-maint"></div></div><div class="col">' +
      '<div class="card pad"><h3>' + t('Driver') + '</h3>' + (drv
        ? '<div class="who">' + P.photo(drv.photo, drv.name, 'md') + '<div style="flex:1"><b style="font-size:16px">' + esc(drv.name) + '</b><div class="muted">' + esc(drv.phone || '') + (drv.etel_id ? ' &middot; ' + esc(drv.etel_id) : '') + '</div>' +
          '<div style="margin-top:6px">Licence ' + P.st(drv.license_status) + (drv.license_expiry ? ' <small class="muted">' + P.dateStr(drv.license_expiry) + '</small>' : '') + '</div></div>' +
          '<a class="btn sm" href="#/driver?id=' + drv.id + '">' + t('Profile') + '</a></div>'
        : '<div class="muted">No driver is assigned.' + (TRK.can('admin') ? ' Use Edit to choose one.' : '') + '</div>') + '</div>' +
      P.statsCard(d.stats, '') + '<div id="care-score"></div><div id="care-trips"></div>' + P.alertsCard(d.alerts) + '</div></div></div>';
    S.el.innerHTML = h;
    P.wireDocs(S.el, 'vehicle', v.id, d.docs, load);
    if (TRK.sens) { TRK.sens.card($('#care-sens'), v.id); }
    if (TRK.care) { TRK.care.maint($('#care-maint'), v.id, v.plate); TRK.care.score($('#care-score'), { vehicle_id: v.id }); TRK.care.trips($('#care-trips'), v.id); }
    wireAlarm(v);
    var e = $('#vp-edit'); if (e) { e.onclick = editForm; }
    var sh = $('#vp-share'); if (sh) { sh.onclick = function () { TRK.connect.share(v); }; }
  }

  /* ---------- engine alarm ---------- */
  function alarmCard(v) {
    var hours = function (id, val) { var o = ''; for (var h = 0; h < 24; h++) { o += '<option value="' + h + '"' + (h === val ? ' selected' : '') + '>' + TRK.pad(h) + ':00</option>'; } return '<select id="' + id + '">' + o + '</select>'; };
    return '<div class="card pad" id="vp-alarm"><h3>' + esc(t('Engine alarm')) + '</h3>' +
      '<label class="field"><span>' + esc(t('Alarm when the engine starts or stops')) + '</span><select id="va-mode">' +
      ['Off', 'Always', 'Only between two hours'].map(function (x, i) { return '<option value="' + i + '"' + (v.engine_alarm === i ? ' selected' : '') + '>' + esc(t(x)) + '</option>'; }).join('') + '</select></label>' +
      '<div class="grid2" id="va-hours"' + (v.engine_alarm === 2 ? '' : ' style="display:none"') + '><label class="field"><span>' + esc(t('From hour')) + '</span>' + hours('va-from', v.engine_from) + '</label>' +
      '<label class="field"><span>' + esc(t('To hour')) + '</span>' + hours('va-to', v.engine_to) + '</label></div>' +
      '<p class="muted">' + esc(t('Only for a tracker connected to the ignition wire. Without the wire no engine alarm comes.')) + '</p>' +
      '<button type="button" class="btn" id="va-save">' + esc(t('Save')) + '</button></div>';
  }
  function wireAlarm(v) {
    var m = $('#va-mode'); if (!m) { return; }
    m.onchange = function () { $('#va-hours').style.display = this.value === '2' ? '' : 'none'; };
    $('#va-save').onclick = function () {
      TRK.api('vehicle_alarm_save', { id: v.id, engine_alarm: Number(m.value), engine_from: Number($('#va-from').value), engine_to: Number($('#va-to').value) }).then(function (r) {
        TRK.toast(r.success ? t('Saved') : r.message, r.success ? 'good' : 'bad'); if (r.success) { load(); }
      });
    };
  }

  function editForm() {
    var v = S.d.vehicle, pk = P.photoPicker(v.photo, v.plate);
    TRK.api('drivers_list').then(function (r) {
      var list = r.success ? r.data.drivers : [];
      var opts = '<option value="0">No driver</option>' + list.filter(function (x) {
        return (x.agency_id === 0 || x.agency_id === v.agency_id) && (!x.vehicle_id || x.vehicle_id === v.id);
      }).map(function (x) { return '<option value="' + x.id + '"' + (x.id === v.driver_id ? ' selected' : '') + '>' + esc(x.name) + '</option>'; }).join('');
      var m = TRK.modal('Edit vehicle profile', '<div id="ve-ph"></div><div class="grid2">' +
        '<label class="field"><span>Make</span><input id="ve-make" maxlength="40" value="' + esc(v.make) + '" placeholder="Toyota"></label>' +
        '<label class="field"><span>Model</span><input id="ve-model" maxlength="40" value="' + esc(v.model) + '" placeholder="Hilux"></label>' +
        '<label class="field"><span>Year</span><input id="ve-year" type="number" min="1950" max="2100" value="' + (v.year || '') + '"></label>' +
        '<label class="field"><span>Colour</span><input id="ve-color" maxlength="30" value="' + esc(v.color) + '"></label>' +
        '<label class="field"><span>VIN (chassis number)</span><input id="ve-vin" maxlength="30" value="' + esc(v.vin) + '"></label>' +
        '<label class="field"><span>Fuel</span><select id="ve-fuel">' + ['', 'petrol', 'diesel', 'electric', 'hybrid', 'other'].map(function (f) { return '<option value="' + f + '"' + (v.fuel === f ? ' selected' : '') + '>' + (f || '-') + '</option>'; }).join('') + '</select></label>' +
        '<label class="field"><span>Seats</span><input id="ve-seats" type="number" min="0" max="200" value="' + (v.seats || '') + '"></label>' +
        '<label class="field"><span>' + t('Driver') + '</span><select id="ve-drv">' + opts + '</select></label>' +
        '<label class="field"><span>Tracker ID (IMEI) - for other brands</span><input id="ve-imei" maxlength="40" value="' + esc(v.imei || '') + '" placeholder="only for Traccar trackers"></label>' +
        '<label class="field"><span>Temperature limit in &deg;C (0 = off)</span><input id="ve-tmax" type="number" min="0" max="150" value="' + (v.temp_max || 0) + '"></label></div>' +
        '<div class="err" id="ve-err"></div><div class="row end gap"><button class="btn ghost" data-close2>' + t('Cancel') + '</button><button class="btn" id="ve-save">' + t('Save') + '</button></div>', { cls: 'wide' });
      $('#ve-ph', m).appendChild(pk.el);
      $('[data-close2]', m).onclick = TRK.closeModal;
      $('#ve-save', m).onclick = function () {
        var body = { id: v.id, make: $('#ve-make').value, model: $('#ve-model').value, year: $('#ve-year').value, color: $('#ve-color').value, vin: $('#ve-vin').value,
          fuel: $('#ve-fuel').value, seats: $('#ve-seats').value, driver_id: $('#ve-drv').value, imei: $('#ve-imei').value, temp_max: $('#ve-tmax').value };
        if (pk.get() !== null) { body.photo = pk.get(); }
        TRK.api('vehicle_profile_save', body).then(function (r2) {
          if (!r2.success) { $('#ve-err').textContent = r2.message; return; }
          TRK.closeModal(); TRK.toast('Saved', 'good'); TRK.refreshFleet(); load();
        });
      };
    });
  }

  TRK.views.vehicle = { title: 'Vehicle profile', role: 'viewer', nav: 'live', mount: mount, unmount: function () { S = null; } };
})();
