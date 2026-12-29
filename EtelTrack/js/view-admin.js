/* ETEL TRACK - Manage: vehicles (with device keys), team, agencies, audit log */
(function () {
  var TRK = window.TRK, $ = TRK.$, esc = TRK.esc, t = TRK.t;
  var AG = [];   // agencies

  function agName(id) { for (var i = 0; i < AG.length; i++) { if (AG[i].id == id) { return AG[i].name; } } return id ? '#' + id : 'All agencies'; }
  function loadAgencies() { return TRK.api('agencies_list').then(function (r) { AG = r.success ? r.data.agencies : []; }); }
  function agOptions(sel, withAll) {
    var o = (withAll && TRK.user.agency_id === 0) ? '<option value="0">All agencies (national)</option>' : '';
    return o + AG.map(function (a) { return '<option value="' + a.id + '"' + (a.id == sel ? ' selected' : '') + '>' + esc(a.name) + '</option>'; }).join('');
  }
  function copyBtn(txt) { return '<button type="button" data-copy="' + esc(txt) + '" aria-label="Copy">' + TRK.icon('copy') + '</button>'; }
  function wireCopy(root) { TRK.$$('[data-copy]', root).forEach(function (b) { b.onclick = function () { if (navigator.clipboard) { navigator.clipboard.writeText(b.getAttribute('data-copy')); } TRK.toast('Copied', 'good'); }; }); }

  /* ================= VEHICLES ================= */
  var V = null;
  function mountVehicles(el) {
    V = { rows: [] };
    el.innerHTML = '<div class="page"><div class="page-h"><h1>' + t('Vehicles') + '</h1><div class="row gap">' + (TRK.can('admin') ? '<button class="btn ghost" id="vh-tc">' + TRK.icon('phone') + ' Other tracker brands</button>' : '') + '<button class="btn gold" id="vh-add">' + TRK.icon('plus') + ' ' + t('Add vehicle') + '</button></div></div>' +
      '<div id="vh-demo"></div><div class="card tbl-wrap" id="vh-tbl"></div></div>';
    $('#vh-add').onclick = function () { vehicleForm(null); };
    var tc = $('#vh-tc'); if (tc) { tc.onclick = function () { TRK.sens.connect(); }; }
    loadAgencies().then(refresh);
  }
  function refresh() {
    TRK.api('fleet_live').then(function (r) {
      if (!V || !r.success) { return; }
      V.rows = r.data.vehicles;
      var demo = r.data.demo;
      if (TRK.user.agency_id === 0) {
        $('#vh-demo').innerHTML = '<div class="card" style="padding:14px 18px;margin-bottom:16px" class="row">' + (demo
          ? '<div class="row between"><span><b>Demo fleet is running.</b> 12 simulated vehicles around Hawassa.</span><button class="btn danger sm" id="vh-dstop">Remove demo fleet</button></div>'
          : '<div class="row between"><span><b>Showing the system without real trackers?</b> Start a demo fleet of 12 simulated vehicles with history and alerts.</span><button class="btn sm" id="vh-dstart">Start demo fleet</button></div>') + '</div>';
        var a = $('#vh-dstart'), b = $('#vh-dstop');
        if (a) { a.onclick = function () { a.disabled = true; TRK.api('demo_start').then(function (r2) { TRK.toast(r2.success ? 'Demo fleet started' : r2.message, r2.success ? 'good' : 'bad'); TRK.refreshFleet(); refresh(); }); }; }
        if (b) { b.onclick = function () { TRK.confirm('Remove all demo vehicles, their history and their alerts?', 'Remove', function () { TRK.api('demo_stop').then(function () { TRK.toast('Demo fleet removed', 'good'); TRK.refreshFleet(); refresh(); }); }); }; }
      }
      var h = '<table class="tbl"><thead><tr><th>' + t('Plate') + '</th><th>Type</th><th>' + t('Agency') + '</th><th>' + t('Driver') + '</th><th>Tracker code</th><th>Status</th><th class="r">Limit</th><th></th></tr></thead><tbody>';
      V.rows.forEach(function (v) {
        h += '<tr><td><div class="rep-veh"><span class="fleet-pic">' + (window.TRK_VEH ? TRK_VEH.svg(v.vtype) : '') + '</span><div><b>' + esc(v.plate) + '</b><small class="muted">' + esc(v.label) + '</small></div></div></td><td>' + esc(v.vtype) + '</td><td>' + esc(agName(v.agency_id)) + '</td><td>' + esc(v.driver_name || '-') + '</td>' +
          '<td class="mono">' + esc(v.device_code) + (v.is_demo ? ' <span class="pill">demo</span>' : '') + '</td>' +
          '<td><span class="pill"><span class="dot" style="--c:' + TRK.STATUS[v.status].color + '"></span>' + t(TRK.STATUS[v.status].label) + '</span><br><small class="muted">' + (v.last_ts ? TRK.ago(v.last_ts) : '') + '</small></td>' +
          '<td class="r">' + (v.speed_limit || '-') + '</td><td class="row gap end">' +
          '<a class="icon-btn" href="#/vehicle?id=' + v.id + '" title="Profile" aria-label="Profile">' + TRK.icon('user') + '</a>' +
          (v.is_demo ? '' : '<button class="icon-btn" data-e="' + v.id + '" aria-label="Edit">' + TRK.icon('edit') + '</button><button class="icon-btn" data-k="' + v.id + '" title="New tracker key" aria-label="New key">' + TRK.icon('key') + '</button><button class="icon-btn" data-d="' + v.id + '" aria-label="Delete">' + TRK.icon('trash') + '</button>') + '</td></tr>';
      });
      $('#vh-tbl').innerHTML = V.rows.length ? h + '</tbody></table>' : '<div class="empty">' + TRK.icon('truck') + '<div>No vehicles yet. Add the first one, or start the demo fleet.</div></div>';
      TRK.$$('#vh-tbl [data-e]').forEach(function (b2) { b2.onclick = function () { vehicleForm(find(b2.getAttribute('data-e'))); }; });
      TRK.$$('#vh-tbl [data-k]').forEach(function (b2) { b2.onclick = function () { var v = find(b2.getAttribute('data-k')); TRK.confirm('Make a new key for ' + v.plate + '? The old key stops working at once. The tracker must be updated.', 'New key', function () { TRK.api('vehicle_rekey', { id: v.id }).then(function (r3) { if (r3.success) { showKey(v.plate, r3.data); } else { TRK.toast(r3.message, 'bad'); } }); }); }; });
      TRK.$$('#vh-tbl [data-d]').forEach(function (b2) { b2.onclick = function () { var v = find(b2.getAttribute('data-d')); TRK.confirm('Delete ' + v.plate + ' with all its history and alerts? This cannot be undone.', 'Delete', function () { TRK.api('vehicle_delete', { id: v.id }).then(function (r3) { TRK.toast(r3.success ? 'Vehicle deleted' : r3.message, r3.success ? 'good' : 'bad'); TRK.refreshFleet(); refresh(); }); }); }; });
    });
  }
  function find(id) { for (var i = 0; i < V.rows.length; i++) { if (V.rows[i].id == id) { return V.rows[i]; } } return null; }

  function vehicleForm(v) {
    var types = ['car', 'bus', 'truck', 'ambulance', 'motorbike', 'other'];
    var m = TRK.modal(v ? 'Edit vehicle' : 'Add vehicle',
      '<div class="grid2"><label class="field"><span>' + t('Plate') + '</span><input id="vf-plate" value="' + esc(v ? v.plate : '') + '" maxlength="30"></label>' +
      '<label class="field"><span>Name / label</span><input id="vf-label" value="' + esc(v ? v.label : '') + '" maxlength="80" placeholder="Patrol 04"></label>' +
      '<label class="field"><span>Type</span><select id="vf-type">' + types.map(function (x) { return '<option' + (v && v.vtype === x ? ' selected' : '') + '>' + x + '</option>'; }).join('') + '</select></label>' +
      '<label class="field"><span>Speed limit (km/h)</span><input id="vf-limit" type="number" min="0" max="250" value="' + (v ? v.speed_limit : 80) + '"></label>' +
      '<label class="field"><span>' + t('Agency') + '</span><select id="vf-ag">' + agOptions(v ? v.agency_id : 0, true) + '</select></label>' +
      '<label class="field"><span>' + t('Driver') + '</span><input id="vf-drv" value="' + esc(v ? v.driver_name : '') + '" maxlength="120"></label>' +
      '<label class="field"><span>Driver phone</span><input id="vf-phone" value="' + esc(v ? v.phone : '') + '" maxlength="30"></label></div>' +
      '<div class="err" id="vf-err"></div><div class="row end gap"><button class="btn ghost" data-close2>' + t('Cancel') + '</button><button class="btn" id="vf-save">' + t('Save') + '</button></div>');
    $('[data-close2]', m).onclick = TRK.closeModal;
    $('#vf-save', m).onclick = function () {
      TRK.api('vehicle_save', { id: v ? v.id : 0, plate: $('#vf-plate').value, label: $('#vf-label').value, vtype: $('#vf-type').value, speed_limit: $('#vf-limit').value,
        agency_id: $('#vf-ag').value, driver_name: $('#vf-drv').value, phone: $('#vf-phone').value, active: 1 }).then(function (r) {
        if (!r.success) { $('#vf-err').textContent = r.message; return; }
        TRK.closeModal(); TRK.refreshFleet();
        if (!v) { showKey('', r.data, true); } else { TRK.toast('Vehicle saved', 'good'); }
        refresh();
      });
    };
  }

  function showKey(plate, d, isNew) {
    var base = location.origin + location.pathname.replace(/[^\/]*$/, '') + 'api/device.php';
    var test = base + '?id=' + d.device_code + '&key=' + d.device_key + '&lat=7.0621&lng=38.4763&spd=0';
    var m = TRK.modal(isNew ? 'Vehicle added: tracker details' : 'New tracker key',
      '<div class="warnbox"><b>Copy the key now.</b> It is shown only once. Give it to the person who programs the tracker. If it is lost, make a new key.</div>' +
      '<small class="muted">Tracker code (id)</small><div class="keybox"><span>' + esc(d.device_code) + '</span>' + copyBtn(d.device_code) + '</div>' +
      '<small class="muted">Secret key</small><div class="keybox"><span>' + esc(d.device_key) + '</span>' + copyBtn(d.device_key) + '</div>' +
      '<small class="muted">Test address (open it in a browser: it should answer OK)</small><div class="keybox" style="font-size:13px"><span>' + esc(test) + '</span>' + copyBtn(test) + '</div>' +
      '<div class="row end"><button class="btn" data-close2>Done</button></div>', { cls: 'wide' });
    $('[data-close2]', m).onclick = TRK.closeModal; wireCopy(m);
  }

  /* ================= TEAM ================= */
  var U = null;
  function mountTeam(el) {
    U = { rows: [] };
    el.innerHTML = '<div class="page"><div class="page-h"><h1>' + t('Team') + '</h1><div class="row gap"><button class="btn ghost" id="tm-ag">' + TRK.icon('plus') + ' Agency</button><button class="btn gold" id="tm-add">' + TRK.icon('plus') + ' Add person</button></div></div>' +
      '<p class="muted pad-b"><b>Viewer</b> sees the map and reports. <b>Officer</b> also handles alerts and zones. <b>Admin</b> manages vehicles and people. A person tied to an agency sees only that agency\'s vehicles.</p>' +
      '<div class="card tbl-wrap" id="tm-tbl"></div></div>';
    $('#tm-add').onclick = function () { userForm(null); };
    var ab = $('#tm-ag'); if (TRK.user.agency_id !== 0) { ab.style.display = 'none'; } else { ab.onclick = agencyForm; }
    loadAgencies().then(loadUsers);
  }
  function loadUsers() {
    TRK.api('users_list').then(function (r) {
      if (!U || !r.success) { return; }
      U.rows = r.data.users;
      var h = '<table class="tbl"><thead><tr><th>' + t('Name') + '</th><th>' + t('Role') + '</th><th>' + t('Agency') + '</th><th>Two-step</th><th>Last sign-in</th><th></th></tr></thead><tbody>';
      U.rows.forEach(function (u) {
        h += '<tr><td><b>' + esc(u.name) + '</b><br><small class="muted">' + esc(u.email) + '</small></td><td><span class="pill">' + esc(u.role) + '</span>' + (u.active == 1 ? '' : ' <span class="pill" style="color:var(--red)">off</span>') + '</td>' +
          '<td>' + esc(agName(u.agency_id)) + '</td><td>' + (u.totp_on == 1 ? '<span class="st ok">On</span>' + (u.id === TRK.user.id ? '' : ' <button class="btn sm ghost" data-2r="' + u.id + '" title="For a person who lost the phone">Reset</button>') : '<span class="muted">Off</span>') + '</td><td>' + (u.last_login > 0 ? TRK.dt(u.last_login) : 'never') + '</td>' +
          '<td class="row gap end"><button class="icon-btn" data-e="' + u.id + '" aria-label="Edit">' + TRK.icon('edit') + '</button>' + (u.id === TRK.user.id ? '' : '<button class="icon-btn" data-d="' + u.id + '" aria-label="Delete">' + TRK.icon('trash') + '</button>') + '</td></tr>';
      });
      $('#tm-tbl').innerHTML = h + '</tbody></table>';
      TRK.$$('#tm-tbl [data-2r]').forEach(function (b) { b.onclick = function () {
        var u = U.rows.filter(function (x) { return x.id == b.getAttribute('data-2r'); })[0];
        TRK.confirm('Reset two-step login of ' + u.name + '? They are signed out everywhere and can set it up again. Use this when the phone is lost.', 'Reset', function () {
          TRK.api('user_totp_reset', { id: u.id }).then(function (r) { TRK.toast(r.success ? 'Two-step login reset' : r.message, r.success ? 'good' : 'bad'); loadUsers(); });
        });
      }; });
      TRK.$$('#tm-tbl [data-e]').forEach(function (b) { b.onclick = function () { userForm(U.rows.filter(function (x) { return x.id == b.getAttribute('data-e'); })[0]); }; });
      TRK.$$('#tm-tbl [data-d]').forEach(function (b) { b.onclick = function () { var u = U.rows.filter(function (x) { return x.id == b.getAttribute('data-d'); })[0]; TRK.confirm('Delete ' + u.name + '?', 'Delete', function () { TRK.api('user_delete', { id: u.id }).then(function (r2) { TRK.toast(r2.success ? 'Person deleted' : r2.message, r2.success ? 'good' : 'bad'); loadUsers(); }); }); }; });
    });
  }
  function userForm(u) {
    var m = TRK.modal(u ? 'Edit person' : 'Add person',
      '<div class="grid2"><label class="field"><span>' + t('Name') + '</span><input id="uf-name" value="' + esc(u ? u.name : '') + '"></label>' +
      '<label class="field"><span>' + t('Email') + (TRK.etelid ? ' (optional with EtelID)' : '') + '</span><input id="uf-email" type="email" value="' + esc(u && !/@etelid\.invalid$/.test(u.email) ? u.email : '') + '" autocomplete="off"></label>' +
      '<label class="field"><span>EtelID' + (TRK.etelid ? '' : ' (optional)') + '</span><div class="row gap"><input id="uf-etel" maxlength="40" value="' + esc(u ? u.etel_id : '') + '" placeholder="ET-..." style="flex:1">' +
      (TRK.etelid ? '<button type="button" class="btn ghost sm" id="uf-chk">Check</button>' : '') + '</div><small class="muted" id="uf-etel-res"></small></label>' +
      '<label class="field"><span>' + t('Role') + '</span><select id="uf-role">' + ['viewer', 'officer', 'admin'].map(function (x) { return '<option' + (u && u.role === x ? ' selected' : '') + '>' + x + '</option>'; }).join('') + '</select></label>' +
      '<label class="field"><span>' + t('Agency') + '</span><select id="uf-ag">' + agOptions(u ? u.agency_id : 0, true) + '</select></label></div>' +
      '<label class="field"><span>' + (u ? 'New password (leave empty to keep)' : 'Password (10+ characters)') + '</span><input id="uf-pass" type="password" autocomplete="new-password"></label>' +
      '<label class="row gap pad-b"><input type="checkbox" id="uf-on"' + (!u || u.active == 1 ? ' checked' : '') + '> Account is active</label>' +
      '<div class="err" id="uf-err"></div><div class="row end gap"><button class="btn ghost" data-close2>' + t('Cancel') + '</button><button class="btn" id="uf-save">' + t('Save') + '</button></div>');
    $('[data-close2]', m).onclick = TRK.closeModal;
    var chk = $('#uf-chk', m);
    if (chk) { chk.onclick = function () {
      var v = $('#uf-etel').value.trim(), out = $('#uf-etel-res');
      if (!v) { out.textContent = 'Type an EtelID first'; return; }
      out.textContent = 'Checking...';
      TRK.api('etelid_lookup', { identifier: v }).then(function (r) {
        if (!r.success) { out.textContent = r.message; return; }
        $('#uf-etel').value = r.data.etel_id;
        if (!$('#uf-name').value.trim()) { $('#uf-name').value = r.data.full_name; }
        out.textContent = 'Found: ' + r.data.full_name + ' (' + r.data.status + ')';
      });
    }; }
    $('#uf-save', m).onclick = function () {
      TRK.api('user_save', { id: u ? u.id : 0, name: $('#uf-name').value, email: $('#uf-email').value, etel_id: $('#uf-etel').value, role: $('#uf-role').value, agency_id: $('#uf-ag').value, password: $('#uf-pass').value, active: $('#uf-on').checked ? 1 : 0 }).then(function (r) {
        if (!r.success) { $('#uf-err').textContent = r.message; return; }
        TRK.closeModal(); TRK.toast('Saved', 'good'); loadUsers();
      });
    };
  }
  function agencyForm() {
    var m = TRK.modal('Add agency', '<label class="field"><span>Agency name</span><input id="ag-name" placeholder="e.g. Traffic Police"></label><div class="err" id="ag-err"></div><div class="row end gap"><button class="btn ghost" data-close2>' + t('Cancel') + '</button><button class="btn" id="ag-save">' + t('Save') + '</button></div>');
    $('[data-close2]', m).onclick = TRK.closeModal;
    $('#ag-save', m).onclick = function () { TRK.api('agency_save', { name: $('#ag-name').value }).then(function (r) { if (!r.success) { $('#ag-err').textContent = r.message; return; } TRK.closeModal(); TRK.toast('Agency added', 'good'); loadAgencies(); }); };
  }

  /* ================= AUDIT ================= */
  function mountAudit(el) {
    el.innerHTML = '<div class="page"><div class="page-h"><h1>' + t('Audit log') + '</h1></div><p class="muted pad-b">Who did what, and when. Nobody can edit this list.</p><div class="card tbl-wrap" id="au-tbl"><div class="empty">Loading...</div></div></div>';
    TRK.api('audit_list', { limit: 300 }).then(function (r) {
      var b = $('#au-tbl'); if (!b) { return; }
      if (!r.success) { b.innerHTML = '<div class="empty">' + esc(r.message) + '</div>'; return; }
      b.innerHTML = '<table class="tbl"><thead><tr><th>Time</th><th>Person</th><th>Action</th><th>Detail</th><th>Address</th></tr></thead><tbody>' +
        r.data.rows.map(function (x) { return '<tr><td class="mono">' + TRK.dt(x.ts) + '</td><td>' + esc(x.user_name) + '</td><td><span class="pill">' + esc(x.action) + '</span></td><td>' + esc(x.detail) + '</td><td class="mono muted">' + esc(x.ip) + '</td></tr>'; }).join('') + '</tbody></table>';
    });
  }

  TRK.views.vehicles = { title: 'Vehicles', role: 'admin', mount: mountVehicles, unmount: function () { V = null; } };
  TRK.views.team = { title: 'Team', role: 'admin', mount: mountTeam, unmount: function () { U = null; } };
  TRK.views.audit = { title: 'Audit log', role: 'admin', national: true, mount: mountAudit };
})();
