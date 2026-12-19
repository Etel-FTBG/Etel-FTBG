/* ETEL TRACK - Reports: distance, speed, alerts per vehicle. CSV and print. */
(function () {
  var TRK = window.TRK, $ = TRK.$, esc = TRK.esc, t = TRK.t;
  var S = null;

  function mount(el) {
    S = { sort: 'distance_km', dir: -1, data: null };
    el.innerHTML = '<div class="page"><div class="page-h"><h1>' + t('Reports') + '</h1>' +
      '<div class="row gap no-print"><div class="seg" id="rp-pre"><button data-p="0" class="on">' + t('Today') + '</button><button data-p="1">' + t('Yesterday') + '</button><button data-p="7">' + t('Last 7 days') + '</button><button data-p="30">Last 30 days</button></div>' +
      '<button class="btn ghost" id="rp-csv">' + TRK.icon('download') + ' ' + t('Export CSV') + '</button><button class="btn ghost" id="rp-pdf">PDF</button><button class="btn ghost" id="rp-print">' + t('Print') + '</button></div></div>' +
      '<p class="muted" id="rp-range"></p><div class="cards3" id="rp-cards"></div><div class="card tbl-wrap" id="rp-tbl"></div></div>';
    TRK.$$('#rp-pre button').forEach(function (b) { b.onclick = function () { TRK.$$('#rp-pre button').forEach(function (x) { x.classList.toggle('on', x === b); }); run(parseInt(b.getAttribute('data-p'), 10)); }; });
    $('#rp-pdf').onclick = function () { if (S.data) { TRK.pdfDownload(S.data.from, S.data.to); } };
    $('#rp-csv').onclick = csv; $('#rp-print').onclick = function () { window.print(); };
    run(0);
  }

  function run(p) {
    var from, to = Math.floor(Date.now() / 1000);
    if (p === 0) { from = TRK.dayStart(0); } else if (p === 1) { from = TRK.dayStart(-1); to = TRK.dayStart(0); } else { from = TRK.dayStart(-(p - 1)); }
    $('#rp-tbl').innerHTML = '<div class="empty">Working...</div>';
    TRK.api('report', { from: from, to: to }).then(function (r) {
      if (!S) { return; }
      if (!r.success) { $('#rp-tbl').innerHTML = '<div class="empty">' + esc(r.message) + '</div>'; return; }
      S.data = r.data; render();
    });
  }

  function render() {
    var d = S.data, rows = d.rows.slice();
    $('#rp-range').textContent = TRK.dt(d.from) + '  to  ' + TRK.dt(d.to);
    var spd = rows.reduce(function (m, r) { return Math.max(m, r.max_speed); }, 0);
    $('#rp-cards').innerHTML =
      '<div class="card big-card"><small>Total distance</small><b>' + TRK.num(d.totals.distance_km, 1) + ' <i>km</i></b></div>' +
      '<div class="card big-card"><small>Vehicles reporting</small><b>' + rows.filter(function (r) { return r.points > 0; }).length + ' <i>of ' + rows.length + '</i></b></div>' +
      '<div class="card big-card"><small>Highest speed</small><b>' + Math.round(spd) + ' <i>km/h</i></b></div>' +
      '<div class="card big-card"><small>Alerts</small><b>' + d.totals.alerts + '</b></div>';
    var k = S.sort, dir = S.dir;
    rows.sort(function (a, b) { var x = a[k], y = b[k]; return (typeof x === 'string' ? x.localeCompare(y) : x - y) * dir; });
    var max = rows.reduce(function (m, r) { return Math.max(m, r.distance_km); }, 1);
    var cols = [['plate', t('Plate')], ['agency', t('Agency')], ['distance_km', t('Distance')], ['max_speed', t('Max speed')], ['moving_sec', t('Moving time')], ['stops', t('Stops')], ['speeding', 'Speeding'], ['alerts', t('Alerts')]];
    var h = '<table class="tbl"><thead><tr>' + cols.map(function (c) { return '<th class="s ' + (c[0] === 'plate' || c[0] === 'agency' ? '' : 'r') + '" data-k="' + c[0] + '">' + c[1] + (k === c[0] ? (dir > 0 ? ' &#9650;' : ' &#9660;') : '') + '</th>'; }).join('') + '<th class="no-print"></th></tr></thead><tbody>';
    rows.forEach(function (r) {
      h += '<tr><td><b>' + esc(r.plate) + '</b><br><small class="muted">' + esc(r.label) + '</small></td><td>' + esc(r.agency) + '</td>' +
        '<td class="r"><b>' + TRK.num(r.distance_km, 1) + ' km</b><div class="hbar"><i style="width:' + Math.round(r.distance_km / max * 100) + '%"></i></div></td>' +
        '<td class="r">' + Math.round(r.max_speed) + ' km/h</td><td class="r">' + TRK.dur(r.moving_sec) + '</td><td class="r">' + r.stops + '</td>' +
        '<td class="r" style="color:' + (r.speeding ? 'var(--red)' : 'inherit') + '">' + r.speeding + '</td><td class="r">' + r.alerts + '</td>' +
        '<td class="no-print"><a class="btn sm ghost" href="#/replay?id=' + r.id + '">' + t('Replay') + '</a></td></tr>';
    });
    $('#rp-tbl').innerHTML = rows.length ? h + '</tbody></table>' : '<div class="empty">No vehicles yet.</div>';
    TRK.$$('#rp-tbl th.s').forEach(function (th) { th.onclick = function () { var kk = th.getAttribute('data-k'); S.dir = S.sort === kk ? -S.dir : (kk === 'plate' || kk === 'agency' ? 1 : -1); S.sort = kk; render(); }; });
  }

  function csv() {
    if (!S.data) { return; }
    function q(v) { v = String(v === null || v === undefined ? '' : v); if (/^[=+\-@\t\r]/.test(v)) { v = "'" + v; } return '"' + v.replace(/"/g, '""') + '"'; }
    var lines = [['Plate', 'Label', 'Type', 'Agency', 'Distance km', 'Max speed km/h', 'Moving minutes', 'Stops', 'Speeding alerts', 'Alerts', 'GPS points'].map(q).join(',')];
    S.data.rows.forEach(function (r) { lines.push([r.plate, r.label, r.vtype, r.agency, r.distance_km, r.max_speed, Math.round(r.moving_sec / 60), r.stops, r.speeding, r.alerts, r.points].map(q).join(',')); });
    var blob = new Blob(['\uFEFF' + lines.join('\r\n')], { type: 'text/csv;charset=utf-8' });
    var a = document.createElement('a'); a.href = URL.createObjectURL(blob);
    a.download = 'etel-track-report-' + TRK.dt(S.data.from).slice(0, 10) + '.csv'; document.body.appendChild(a); a.click(); a.remove();
  }

  TRK.views.reports = { title: 'Reports', role: 'viewer', mount: mount, unmount: function () { S = null; } };
})();
