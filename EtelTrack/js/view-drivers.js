/* ETEL TRACK - Drivers: list, papers that need attention, DRIVER profile, add/edit form */
(function () {
  var TRK = window.TRK, $ = TRK.$, esc = TRK.esc, t = TRK.t, P = TRK.prof;
  var L = null, S = null;   // list state, profile state

  /* ================= LIST ================= */
  function mountList(el) {
    L = { rows: [], q: '' };
    el.innerHTML = '<div class="page"><div class="page-h"><h1>' + t('Drivers') + '</h1><div class="row gap">' +
      '<input class="inp" id="dl-q" placeholder="Search name, phone, licence" style="width:230px" aria-label="Search">' +
      (TRK.can('admin') ? '<button class="btn gold" id="dl-add">' + TRK.icon('plus') + ' ' + t('Add driver') + '</button>' : '') + '</div></div>' +
      '<div id="dl-svc"></div><div id="dl-due"></div><div class="card tbl-wrap" id="dl-tbl"><div class="empty">Loading...</div></div></div>';
    $('#dl-q').oninput = function () { L.q = this.value.toLowerCase(); drawList(); };
    var a = $('#dl-add'); if (a) { a.onclick = function () { driverForm(null, loadList); }; }
    loadList();
  }
  function loadList() {
    TRK.api('drivers_list').then(function (r) {
      if (!L || !r.success) { return; }
      L.rows = r.data.drivers; drawList();
    });
    loadScores(0);
    TRK.api('maint_due').then(function (r) {
      if (!L || !r.success) { return; }
      var due = r.data.due;
      $('#dl-svc').innerHTML = due.length ? '<div class="card pad attn" style="margin-bottom:16px"><h3>Services that need attention <span class="pill">' + due.length + '</span></h3>' +
        due.slice(0, 6).map(function (x) {
          return '<div class="doc-row"><div class="nm"><a href="#/vehicle?id=' + x.vehicle_id + '">' + esc(x.plate) + '</a><small>' + esc(x.title) + '</small></div>' +
            '<div><span class="st ' + (x.status === 'due' ? 'expired' : 'soon') + '">' + (x.status === 'due' ? 'Due' : 'Coming up') + '</span> <small class="muted">' + esc(x.text) + '</small></div></div>';
        }).join('') + (due.length > 6 ? '<div class="muted" style="padding-top:8px">and ' + (due.length - 6) + ' more</div>' : '') + '</div>' : '';
    });
    TRK.api('docs_due').then(function (r) {
      if (!L || !r.success) { return; }
      var due = r.data.due;
      $('#dl-due').innerHTML = due.length ? '<div class="card pad attn" style="margin-bottom:16px"><h3>Papers that need attention <span class="pill">' + due.length + '</span></h3>' +
        due.slice(0, 6).map(function (x) {
          return '<div class="doc-row"><div class="nm"><a href="#/' + x.owner_type + '?id=' + x.owner_id + '">' + esc(x.owner) + '</a><small>' + esc(P.docName(x.doc_type)) + '</small></div>' +
            '<div>' + P.st(x.status) + ' <small class="muted">' + P.dateStr(x.expiry) + ' &middot; ' + P.left(x.expiry) + '</small></div></div>';
        }).join('') + (due.length > 6 ? '<div class="muted" style="padding-top:8px">and ' + (due.length - 6) + ' more</div>' : '') + '</div>' : '';
    });
  }
  // Scores are worked out a few at a time on the server; ask again until it says it is complete.
  function loadScores(n) {
    TRK.api('scores_list').then(function (r) {
      if (!L || !r.success) { return; }
      L.scores = r.data.scores; drawList();
      if (!r.data.complete && n < 8) { setTimeout(function () { if (L) { loadScores(n + 1); } }, 1200); }
    });
  }
  function drawList() {
    var rows = L.rows.filter(function (d) {
      return !L.q || (d.name + ' ' + d.phone + ' ' + d.license_no + ' ' + d.etel_id + ' ' + d.plate).toLowerCase().indexOf(L.q) >= 0;
    });
    if (!rows.length) { $('#dl-tbl').innerHTML = '<div class="empty">' + TRK.icon('user', 'ic') + '<div>' + (L.rows.length ? 'No driver matches.' : 'No drivers yet. Add the first one, or start the demo fleet under Vehicles.') + '</div></div>'; return; }
    var h = '<table class="tbl"><thead><tr><th>' + t('Name') + '</th><th>EtelID</th><th>Phone</th><th>' + t('Licence') + '</th><th>Vehicle</th><th>Score</th><th>Papers</th></tr></thead><tbody>';
    rows.forEach(function (d) {
      h += '<tr class="row-link" data-id="' + d.id + '"><td><div class="who">' + P.photo('', d.name, 'sm') + '<div><b>' + esc(d.name) + '</b>' + (d.is_demo ? ' <span class="pill">demo</span>' : '') + '</div></div></td>' +
        '<td class="mono">' + esc(d.etel_id || '-') + '</td><td>' + esc(d.phone || '-') + '</td>' +
        '<td>' + esc(d.license_no || '-') + '<br>' + (d.license_expiry ? P.st(d.license_status) + ' <small class="muted">' + P.dateStr(d.license_expiry) + '</small>' : '<small class="muted">no date</small>') + '</td>' +
        '<td>' + (d.plate ? '<b>' + esc(d.plate) + '</b><br><small class="muted">' + esc(d.vehicle_label) + '</small>' : '<span class="muted">none</span>') + '</td>' +
        '<td data-sc="' + d.id + '">' + (L.scores && L.scores[d.id] ? TRK.care.badge(L.scores[d.id]) : '<span class="muted">' + (d.vehicle_id ? '...' : '-') + '</span>') + '</td>' +
        '<td>' + P.st(d.docs_status) + '</td></tr>';
    });
    $('#dl-tbl').innerHTML = h + '</tbody></table>';
    TRK.$$('#dl-tbl .row-link').forEach(function (tr) { tr.onclick = function () { location.hash = '#/driver?id=' + tr.getAttribute('data-id'); }; });
  }

  /* ================= DRIVER PROFILE ================= */
  function mountProfile(el, q) {
    S = { id: parseInt(q.id, 10) || 0, el: el };
    el.innerHTML = '<div class="page"><div class="empty">Loading...</div></div>';
    loadProfile();
  }
  function loadProfile() {
    if (!S) { return; }
    TRK.api('driver_get', { id: S.id }).then(function (r) {
      if (!S) { return; }
      if (!r.success) { S.el.innerHTML = '<div class="page"><div class="empty">' + esc(r.message || 'Driver not found') + '<p><a href="#/drivers">Back to drivers</a></p></div></div>'; return; }
      S.d = r.data; drawProfile();
    });
  }
  function drawProfile() {
    var d = S.d, p = d.driver, v = d.vehicle;
    var paper = P.worst(d.docs.map(function (x) { return x.status; }).concat([p.license_status]));
    var h = '<div class="page"><div class="prof-head">' + P.photo(p.photo, p.name) +
      '<div class="info"><h1>' + esc(p.name) + '</h1><div class="sub">' + esc(p.phone || '') + (p.etel_id ? ' &middot; EtelID ' + esc(p.etel_id) : '') + '</div>' +
      '<div class="row gap" style="margin-top:10px;flex-wrap:wrap"><span class="pill">' + t('Licence') + ': ' + P.st(p.license_status) + '</span><span class="pill">Papers: ' + P.st(paper) + '</span>' +
      (v ? '<span class="pill">' + TRK.icon('truck') + ' ' + esc(v.plate) + '</span>' : '<span class="pill">No vehicle</span>') + (p.is_demo ? '<span class="pill">demo</span>' : '') + '</div></div>' +
      '<div class="acts">' + (v ? '<a class="btn gold" href="#/vehicle?id=' + v.id + '">' + TRK.icon('truck') + ' Vehicle</a>' : '') +
      (p.phone ? '<a class="btn ghost" href="tel:' + esc(p.phone) + '">' + TRK.icon('phone') + ' Call</a>' : '') +
      (TRK.can('admin') ? '<button class="btn ghost" id="dp-edit">' + TRK.icon('edit') + ' ' + t('Edit') + '</button><button class="btn ghost" id="dp-del">' + TRK.icon('trash') + '</button>' : '') + '</div></div>' +
      '<div class="prof-grid"><div class="col">' +
      '<div class="card pad"><h3>' + t('Licence') + '</h3><dl class="kv"><dt>Number</dt><dd class="mono">' + esc(p.license_no || '-') + '</dd><dt>Class</dt><dd>' + esc(p.license_class || '-') + '</dd>' +
      '<dt>Expires</dt><dd>' + (p.license_expiry ? P.dateStr(p.license_expiry) + ' &middot; ' + P.left(p.license_expiry) : '-') + ' ' + P.st(p.license_status) + '</dd></dl></div>' +
      '<div class="card pad"><h3>Personal details</h3><dl class="kv"><dt>EtelID</dt><dd class="mono">' + esc(p.etel_id || '-') + '</dd><dt>National ID (Fayda)</dt><dd class="mono">' + esc(p.national_id || '-') + '</dd>' +
      '<dt>Address</dt><dd>' + esc(p.address || '-') + '</dd><dt>Emergency contact</dt><dd>' + esc(p.emergency_name || '-') + (p.emergency_phone ? ' &middot; <a href="tel:' + esc(p.emergency_phone) + '">' + esc(p.emergency_phone) + '</a>' : '') + '</dd>' +
      '<dt>Notes</dt><dd>' + esc(p.notes || '-') + '</dd></dl></div>' + P.docsCard('driver', p.id, d.docs) + '</div><div class="col">' +
      (v ? '<div class="card pad"><h3>Vehicle</h3><div class="who"><div style="flex:1"><b style="font-size:16px">' + esc(v.plate) + '</b><div class="muted">' + esc(v.label || v.vtype) + '</div>' +
        '<div style="margin-top:6px"><span class="pill"><span class="dot" style="--c:' + TRK.STATUS[v.status].color + '"></span>' + t(TRK.STATUS[v.status].label) + '</span> ' +
        (v.last_ts ? '<small class="muted">' + TRK.ago(v.last_ts) + '</small>' : '') + '</div></div><a class="btn sm" href="#/vehicle?id=' + v.id + '">' + t('Profile') + '</a></div></div>' : '') +
      P.statsCard(d.stats, v ? 'of ' + v.plate : '') + '<div id="care-score"></div>' + P.alertsCard(d.alerts) + '</div></div></div>';
    S.el.innerHTML = h;
    P.wireDocs(S.el, 'driver', p.id, d.docs, loadProfile);
    if (TRK.care) { TRK.care.score($('#care-score'), { driver_id: p.id }); }
    var e = $('#dp-edit'); if (e) { e.onclick = function () { driverForm(p, loadProfile, v); }; }
    var x = $('#dp-del'); if (x) { x.onclick = function () { TRK.confirm('Delete ' + p.name + ' and all of this driver\'s papers? The vehicle stays.', 'Delete', function () { TRK.api('driver_delete', { id: p.id }).then(function (r) { if (r.success) { TRK.toast('Driver deleted', 'good'); TRK.refreshFleet(); location.hash = '#/drivers'; } else { TRK.toast(r.message, 'bad'); } }); }); }; }
  }

  /* ================= ADD / EDIT ================= */
  function driverForm(d, done, curVeh) {
    var pk = P.photoPicker(d ? d.photo : '', d ? d.name : '?');
    TRK.api('agencies_list').then(function (ar) {
      var ags = ar.success ? ar.data.agencies : [];
      var natl = TRK.user.agency_id === 0;
      var agOpt = (natl ? '<option value="0">All agencies (national)</option>' : '') + ags.map(function (a) { return '<option value="' + a.id + '"' + (d && d.agency_id === a.id ? ' selected' : '') + '>' + esc(a.name) + '</option>'; }).join('');
      var vs = (TRK.fleet ? TRK.fleet.vehicles : []).filter(function (x) { return !x.driver_id || (d && x.driver_id === d.id); });
      var vOpt = '<option value="0">No vehicle</option>' + vs.map(function (x) { return '<option value="' + x.id + '" data-ag="' + x.agency_id + '"' + (curVeh && curVeh.id === x.id ? ' selected' : '') + '>' + esc(x.plate) + ' - ' + esc(x.label || x.vtype) + '</option>'; }).join('');
      var m = TRK.modal(d ? 'Edit driver' : t('Add driver'), '<div id="df-ph"></div><div class="grid2">' +
        '<label class="field"><span>' + t('Name') + '</span><input id="dd-name" maxlength="120" value="' + esc(d ? d.name : '') + '"></label>' +
        '<label class="field"><span>Phone</span><input id="dd-phone" maxlength="30" value="' + esc(d ? d.phone : '') + '" placeholder="+2519..."></label>' +
        '<label class="field"><span>EtelID</span><div class="row gap"><input id="dd-etel" maxlength="40" value="' + esc(d ? d.etel_id : '') + '" placeholder="same ID as in Delivery and Ride" style="flex:1">' +
        (TRK.etelid ? '<button type="button" class="btn ghost sm" id="dd-chk">Check</button>' : '') + '</div><small class="muted" id="dd-etel-res"></small></label>' +
        '<label class="field"><span>National ID (Fayda)</span><input id="dd-nid" maxlength="40" value="' + esc(d ? d.national_id : '') + '"></label>' +
        '<label class="field"><span>Licence number</span><input id="dd-lno" maxlength="40" value="' + esc(d ? d.license_no : '') + '"></label>' +
        '<label class="field"><span>Licence class</span><input id="dd-lcl" maxlength="20" value="' + esc(d ? d.license_class : '') + '" placeholder="Class B"></label>' +
        '<label class="field"><span>Licence expires</span><input id="dd-lex" type="date" value="' + P.toInput(d ? d.license_expiry : 0) + '"></label>' +
        '<label class="field"><span>' + t('Agency') + '</span><select id="dd-ag">' + agOpt + '</select></label>' +
        '<label class="field"><span>Vehicle</span><select id="dd-veh">' + vOpt + '</select></label>' +
        '<label class="field"><span>Address</span><input id="dd-addr" maxlength="160" value="' + esc(d ? d.address : '') + '"></label>' +
        '<label class="field"><span>Emergency contact</span><input id="dd-en" maxlength="120" value="' + esc(d ? d.emergency_name : '') + '"></label>' +
        '<label class="field"><span>Emergency phone</span><input id="dd-ep" maxlength="30" value="' + esc(d ? d.emergency_phone : '') + '"></label></div>' +
        '<label class="field"><span>Notes</span><input id="dd-notes" maxlength="400" value="' + esc(d ? d.notes : '') + '"></label>' +
        '<div class="err" id="dd-err"></div><div class="row end gap"><button class="btn ghost" data-close2>' + t('Cancel') + '</button><button class="btn" id="dd-save">' + t('Save') + '</button></div>', { cls: 'wide' });
      var chk = $('#dd-chk', m);
      if (chk) { chk.onclick = function () {
        var v = $('#dd-etel').value.trim(), out = $('#dd-etel-res');
        if (!v) { out.textContent = 'Type an EtelID first'; return; }
        out.textContent = 'Checking...';
        TRK.api('etelid_lookup', { identifier: v }).then(function (r) {
          if (!r.success) { out.textContent = r.message; return; }
          $('#dd-etel').value = r.data.etel_id;
          if (!$('#dd-name').value.trim()) { $('#dd-name').value = r.data.full_name; }
          if (!$('#dd-phone').value.trim()) { $('#dd-phone').value = r.data.phone; }
          out.textContent = 'Found: ' + r.data.full_name + ' (' + r.data.status + ')';
        });
      }; }
      $('#df-ph', m).appendChild(pk.el);
      $('[data-close2]', m).onclick = TRK.closeModal;
      $('#dd-save', m).onclick = function () {
        var body = { id: d ? d.id : 0, name: $('#dd-name').value, phone: $('#dd-phone').value, etel_id: $('#dd-etel').value, national_id: $('#dd-nid').value,
          license_no: $('#dd-lno').value, license_class: $('#dd-lcl').value, license_expiry: P.fromInput($('#dd-lex').value), agency_id: $('#dd-ag').value,
          vehicle_id: $('#dd-veh').value, address: $('#dd-addr').value, emergency_name: $('#dd-en').value, emergency_phone: $('#dd-ep').value, notes: $('#dd-notes').value, active: 1 };
        if (pk.get() !== null) { body.photo = pk.get(); }
        TRK.api('driver_save', body).then(function (r) {
          if (!r.success) { $('#dd-err').textContent = r.message; return; }
          TRK.closeModal(); TRK.toast('Saved', 'good'); TRK.refreshFleet();
          if (!d) { location.hash = '#/driver?id=' + r.data.id; } else { done(); }
        });
      };
    });
  }

  TRK.views.drivers = { title: 'Drivers', role: 'viewer', mount: mountList, unmount: function () { L = null; } };
  TRK.views.driver = { title: 'Driver profile', role: 'viewer', nav: 'drivers', mount: mountProfile, unmount: function () { S = null; } };
})();
