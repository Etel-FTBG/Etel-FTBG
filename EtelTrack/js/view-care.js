/* ETEL TRACK - fleet care: driving score, trips, service reminders (shown inside the vehicle and driver profiles) */
(function () {
  var TRK = window.TRK, $ = TRK.$, esc = TRK.esc, t = TRK.t;
  var C = TRK.care = {};
  var COL = { good: '#1E9E62', fair: '#E39B1B', poor: '#D6372E', none: '#8A94A6' };
  var GRADE = { good: 'Good driving', fair: 'Fair, can improve', poor: 'Needs attention', none: 'Not enough driving yet' };

  C.badge = function (s) {
    if (!s || s.score === null || s.score === undefined) { return '<span class="muted">-</span>'; }
    return '<span class="pill sc" style="--c:' + COL[s.grade] + '">' + s.score + '</span>';
  };

  function dayLabel(ts) {
    var d = new Date(ts * 1000), n = new Date(), y = new Date(Date.now() - 86400000);
    if (d.toDateString() === n.toDateString()) { return 'Today'; }
    if (d.toDateString() === y.toDateString()) { return 'Yesterday'; }
    return d.getFullYear() + '-' + TRK.pad(d.getMonth() + 1) + '-' + TRK.pad(d.getDate());
  }

  /* ---------------- driving score ---------------- */
  C.score = function (host, opt) {
    var days = 7;
    function load() {
      host.innerHTML = '<div class="card pad"><h3>Driving score</h3><div class="muted">Working...</div></div>';
      var q = { days: days }; if (opt.driver_id) { q.driver_id = opt.driver_id; } else { q.vehicle_id = opt.vehicle_id; }
      TRK.api('score_get', q).then(function (r) { if (!document.body.contains(host)) { return; } draw(r); });
    }
    function draw(r) {
      if (!r.success) { host.innerHTML = '<div class="card pad"><h3>Driving score</h3><div class="muted">' + esc(r.message) + '</div></div>'; return; }
      var s = r.data.score, col = COL[s.grade], has = s.score !== null;
      var bars = (r.data.daily || []).map(function (d) {
        var h = d.score === null ? 6 : Math.max(8, d.score);
        var c = d.score === null ? COL.none : (d.score >= 85 ? COL.good : (d.score >= 70 ? COL.fair : COL.poor));
        return '<div class="bar" title="' + String(d.day).replace(/^(\d{4})(\d\d)(\d\d)$/, '$1-$2-$3') + ': ' + (d.score === null ? 'not enough driving' : d.score) + ' (' + d.km + ' km)"><i style="height:' + h + '%;background:' + c + '"></i></div>';
      }).join('');
      host.innerHTML = '<div class="card pad"><h3>Driving score<span class="seg sm" id="sc-days"><button data-d="7"' + (days === 7 ? ' class="on"' : '') + '>7 days</button><button data-d="30"' + (days === 30 ? ' class="on"' : '') + '>30 days</button></span></h3>' +
        '<div class="score-row"><div class="score-ring" style="--p:' + (has ? s.score : 0) + ';--c:' + col + '"><b>' + (has ? s.score : '-') + '</b></div>' +
        '<div style="flex:1;min-width:0"><div class="grade" style="color:' + col + '">' + t(GRADE[s.grade]) + '</div>' +
        '<div class="stats4"><div class="stat"><small>' + t('Distance') + '</small><b>' + TRK.num(s.km, 1) + ' km</b></div>' +
        '<div class="stat"><small>Over the limit</small><b>' + s.over_pct + '%</b></div>' +
        '<div class="stat"><small>Harsh braking</small><b>' + s.brakes + '</b></div>' +
        '<div class="stat"><small>Harsh acceleration</small><b>' + s.accels + '</b></div></div></div></div>' +
        (bars ? '<div class="bars">' + bars + '</div>' : '') +
        '<p class="muted" style="font-size:12px;margin:8px 0 0">Worked out from GPS speed. Needs at least 5 km of driving. Harsh braking and acceleration are estimated from speed changes between GPS points (a tracker sending every few seconds gives the best result).</p></div>';
      TRK.$$('#sc-days button', host).forEach(function (b) { b.onclick = function () { days = parseInt(b.getAttribute('data-d'), 10); load(); }; });
    }
    load();
  };

  /* ---------------- trips ---------------- */
  C.trips = function (host, vid) {
    host.innerHTML = '<div class="card pad"><h3>Trips <small class="muted">last 7 days</small></h3><div class="muted">Working...</div></div>';
    TRK.api('trips_list', { vehicle_id: vid, days: 7 }).then(function (r) {
      if (!document.body.contains(host)) { return; }
      if (!r.success) { host.innerHTML = '<div class="card pad"><h3>Trips</h3><div class="muted">' + esc(r.message) + '</div></div>'; return; }
      var list = r.data.trips;
      var h = '<div class="card pad"><h3>Trips <small class="muted">last 7 days</small></h3>';
      if (!list.length) { host.innerHTML = h + '<div class="muted">No trips yet. A trip starts when the vehicle moves and ends after 5 minutes standing still.</div></div>'; return; }
      h += '<div class="trips">' + list.slice(0, 12).map(function (x) {
        var route = (x.start_zone || 'Start') + ' &rarr; ' + (x.ongoing ? 'on the road' : (x.end_zone || 'End'));
        return '<div class="trip"><div class="when"><b>' + dayLabel(x.start_ts) + '</b><small>' + TRK.hm(x.start_ts) + ' - ' + (x.ongoing ? 'now' : TRK.hm(x.end_ts)) + '</small></div>' +
          '<div class="rt">' + route + '<small>' + TRK.dur(x.dur) + ' &middot; top ' + Math.round(x.max_speed) + ' km/h &middot; avg ' + Math.round(x.avg_speed) + '</small></div>' +
          '<div class="km"><b>' + TRK.num(x.km, 1) + ' km</b></div>' +
          '<a class="btn sm ghost" href="#/replay?id=' + vid + '&from=' + (x.start_ts - 60) + '&to=' + (x.end_ts + 60) + '">' + t('Replay') + '</a></div>';
      }).join('') + '</div>' + (list.length > 12 ? '<div class="muted" style="padding-top:8px">and ' + (list.length - 12) + ' older trips</div>' : '') + '</div>';
      host.innerHTML = h;
    });
  };

  /* ---------------- service reminders ---------------- */
  var PILL = { ok: ['OK', 'ok'], soon: ['Coming up', 'soon'], due: ['Due', 'expired'], none: ['-', 'none'] };
  C.maint = function (host, vid, plate) {
    var can = TRK.can('officer');
    function load() {
      TRK.api('maint_list', { vehicle_id: vid }).then(function (r) {
        if (!document.body.contains(host)) { return; }
        if (!r.success) { host.innerHTML = '<div class="card pad"><h3>Service reminders</h3><div class="muted">' + esc(r.message) + '</div></div>'; return; }
        draw(r.data);
      });
    }
    function draw(d) {
      var h = '<div class="card pad"><h3>Service reminders' + (can ? '<button class="btn sm" id="mt-add">' + TRK.icon('plus') + ' Add</button>' : '') + '</h3>' +
        '<div class="odo">Odometer <b>' + TRK.num(d.odo_km) + ' km</b> <small class="muted">counted from GPS since tracking began</small>' + (can ? ' <button class="btn sm ghost" id="mt-odo">Set</button>' : '') + '</div>';
      if (!d.items.length) { h += '<div class="muted">No reminders yet. Add oil change, tyres, inspection (Bolo)...</div>'; }
      d.items.forEach(function (m) {
        var p = PILL[m.status] || PILL.none, every = [m.every_km ? 'every ' + TRK.num(m.every_km) + ' km' : '', m.every_days ? 'every ' + m.every_days + ' days' : ''].filter(function (x) { return x; }).join(' or ');
        var left = [m.left_km !== null ? (m.left_km <= 0 ? Math.abs(m.left_km) + ' km over' : TRK.num(m.left_km) + ' km left') : '', m.left_days !== null ? (m.left_days <= 0 ? Math.abs(m.left_days) + ' days over' : m.left_days + ' days left') : ''].filter(function (x) { return x; }).join(', ');
        h += '<div class="doc-row"><div class="nm"><b>' + esc(m.title) + '</b><small>' + every + (m.note ? ' &middot; ' + esc(m.note) : '') + '</small></div>' +
          '<div style="text-align:right"><span class="st ' + p[1] + '">' + p[0] + '</span><br><small class="muted">' + left + '</small></div>' +
          (can ? '<div class="row gap"><button class="btn sm ghost" data-md="' + m.id + '">Done</button><button class="icon-btn" data-me="' + m.id + '" aria-label="Edit">' + TRK.icon('edit') + '</button><button class="icon-btn" data-mx="' + m.id + '" aria-label="Delete">' + TRK.icon('trash') + '</button></div>' : '') + '</div>';
      });
      host.innerHTML = h + '</div>';
      var a = $('#mt-add', host); if (a) { a.onclick = function () { form(null, d); }; }
      var o = $('#mt-odo', host); if (o) { o.onclick = function () { odo(d); }; }
      TRK.$$('[data-md]', host).forEach(function (b) { b.onclick = function () { TRK.confirm('Mark this service as done today?', 'Done', function () { TRK.api('maint_done', { id: b.getAttribute('data-md') }).then(function (r) { TRK.toast(r.success ? 'Saved' : r.message, r.success ? 'good' : 'bad'); load(); }); }); }; });
      TRK.$$('[data-me]', host).forEach(function (b) { b.onclick = function () { form(d.items.filter(function (x) { return x.id == b.getAttribute('data-me'); })[0], d); }; });
      TRK.$$('[data-mx]', host).forEach(function (b) { b.onclick = function () { TRK.confirm('Delete this reminder?', 'Delete', function () { TRK.api('maint_delete', { id: b.getAttribute('data-mx') }).then(function (r) { TRK.toast(r.success ? 'Deleted' : r.message, r.success ? 'good' : 'bad'); load(); }); }); }; });
    }
    function form(m, d) {
      var names = ['Oil change', 'Full service', 'Tyres', 'Brake check', 'Battery', 'Annual inspection (Bolo)'];
      var mo = TRK.modal(m ? 'Edit reminder' : 'Add service reminder',
        '<label class="field"><span>What</span><input id="mf-t" list="mf-names" maxlength="80" value="' + esc(m ? m.title : '') + '" placeholder="Oil change"><datalist id="mf-names">' + names.map(function (n) { return '<option value="' + n + '">'; }).join('') + '</datalist></label>' +
        '<div class="grid2"><label class="field"><span>Every how many km (0 = not by km)</span><input id="mf-km" type="number" min="0" value="' + (m ? m.every_km : 5000) + '"></label>' +
        '<label class="field"><span>Every how many days (0 = not by days)</span><input id="mf-d" type="number" min="0" value="' + (m ? m.every_days : 180) + '"></label></div>' +
        (m ? '' : '<div class="grid2"><label class="field"><span>Last done on (optional)</span><input id="mf-last" type="date"></label>' +
          '<label class="field"><span>Odometer then (km, optional)</span><input id="mf-odo" type="number" min="0" placeholder="' + d.odo_km + '"></label></div>') +
        '<label class="field"><span>Note (optional)</span><input id="mf-n" maxlength="200" value="' + esc(m ? m.note : '') + '"></label>' +
        '<div class="err" id="mf-err"></div><div class="row end gap"><button class="btn ghost" data-c2>' + t('Cancel') + '</button><button class="btn" id="mf-save">' + t('Save') + '</button></div>');
      $('[data-c2]', mo).onclick = TRK.closeModal;
      $('#mf-save', mo).onclick = function () {
        var body = { vehicle_id: vid, id: m ? m.id : 0, title: $('#mf-t').value, every_km: $('#mf-km').value, every_days: $('#mf-d').value, note: $('#mf-n').value };
        if (!m) {
          var l = $('#mf-last').value; if (l) { body.last_ts = Math.floor(new Date(l + 'T12:00:00').getTime() / 1000); }
          var o = $('#mf-odo').value; if (o !== '') { body.last_odo = o; }
        }
        TRK.api('maint_save', body).then(function (r) { if (!r.success) { $('#mf-err').textContent = r.message; return; } TRK.closeModal(); TRK.toast('Saved', 'good'); load(); });
      };
    }
    function odo(d) {
      var mo = TRK.modal('Odometer of ' + plate, '<p class="muted">Type the reading on the dashboard. Service reminders keep their progress.</p>' +
        '<label class="field"><span>km</span><input id="od-km" type="number" min="0" value="' + d.odo_km + '"></label><div class="err" id="od-err"></div>' +
        '<div class="row end gap"><button class="btn ghost" data-c2>' + t('Cancel') + '</button><button class="btn" id="od-save">' + t('Save') + '</button></div>');
      $('[data-c2]', mo).onclick = TRK.closeModal;
      $('#od-save', mo).onclick = function () { TRK.api('odo_set', { vehicle_id: vid, km: $('#od-km').value }).then(function (r) { if (!r.success) { $('#od-err').textContent = r.message; return; } TRK.closeModal(); load(); }); };
    }
    load();
  };
})();
