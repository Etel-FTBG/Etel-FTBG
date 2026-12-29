/* ETEL TRACK - Reports (TR5, mockup T3): the answer in words, the days, what needs attention, each vehicle. PDF and CSV. */
(function () {
  var TRK = window.TRK, $ = TRK.$, $$ = TRK.$$, esc = TRK.esc, t = TRK.t;
  var S = null;
  var DOC = { insurance: 'Insurance', registration: 'Registration', inspection: 'Inspection', road_tax: 'Road tax', permit: 'Permit', other: 'Paper' };
  var WEEK = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

  function mount(el) {
    S = { sort: 'distance_km', dir: -1, data: null, period: 7, from: 0, to: 0, all: false, tries: 0, asked: 0 };
    el.innerHTML = '<div class="page rep"><div class="page-h"><h1>' + esc(t('Reports')) + '</h1>' +
      '<div class="row gap no-print rep-tools"><div class="seg" id="rp-pre">' + [['0', 'Today'], ['1', 'Yesterday'], ['7', 'Last 7 days'], ['30', '30 days'], ['c', 'Choose dates']].map(function (x) {
        return '<button type="button" data-p="' + x[0] + '"' + (x[0] === '7' ? ' class="on"' : '') + '>' + esc(t(x[1])) + '</button>';
      }).join('') + '</div><button type="button" class="btn gold" id="rp-pdf">' + TRK.icon('download') + ' ' + esc(t('Download PDF')) + '</button>' +
      '<button type="button" class="btn soft" id="rp-csv">' + esc(t('Excel (CSV)')) + '</button><button type="button" class="btn ghost" id="rp-print">' + esc(t('Print')) + '</button></div></div>' +
      '<div class="rep-answer" id="rp-answer"></div><div class="rep-two"><div class="card pad hidden" id="rp-days"></div><div class="card pad" id="rp-attn"></div></div>' +
      '<div class="card tbl-wrap" id="rp-tbl"></div><p class="muted" id="rp-range"></p></div>';
    $$('#rp-pre button').forEach(function (b) {
      b.onclick = function () { var p = b.getAttribute('data-p'); if (p === 'c') { choose(); } else { pick(Number(p)); run(); } };
    });
    $('#rp-pdf').onclick = function () { if (S.data) { TRK.pdfDownload(S.data.from, S.data.to); } };
    $('#rp-csv').onclick = csv; $('#rp-print').onclick = function () { window.print(); };
    pick(7); run();
  }

  function mark(p) { $$('#rp-pre button').forEach(function (x) { x.classList.toggle('on', x.getAttribute('data-p') === String(p)); }); }
  function pick(p) {
    var now = Math.floor(Date.now() / 1000);
    S.period = p; S.to = now;
    if (p === 0) { S.from = TRK.dayStart(0); } else if (p === 1) { S.from = TRK.dayStart(-1); S.to = TRK.dayStart(0) - 1; } else { S.from = TRK.dayStart(-(p - 1)); }
    mark(p);
  }
  function iso(ts) { return TRK.localInput(ts).slice(0, 10); }
  function choose() {
    var m = TRK.modal(t('Choose dates'), '<label class="field"><span>' + esc(t('From')) + '</span><input type="date" id="rp-from" value="' + iso(S.from) + '"></label>' +
      '<label class="field"><span>' + esc(t('To')) + '</span><input type="date" id="rp-to" value="' + iso(S.to) + '"></label><p class="muted">' + esc(t('At most 31 days.')) + '</p>' +
      '<div class="err" id="rp-err"></div><div class="row end gap"><button type="button" class="btn gold" id="rp-go">' + esc(t('Show')) + '</button></div>', { noFocus: true });
    $('#rp-go', m).onclick = function () {
      var a = $('#rp-from').value, b = $('#rp-to').value;
      var from = TRK.fromInput(a + 'T00:00'), to = Math.min(Math.floor(Date.now() / 1000), TRK.fromInput(b + 'T23:59'));
      if (!a || !b || from >= to) { $('#rp-err').textContent = t('The first day must be before the last day.'); return; }
      if (to - from > 31 * 86400) { $('#rp-err').textContent = t('At most 31 days.'); return; }
      TRK.closeModal(); S.period = 'c'; S.from = from; S.to = to; mark('c'); run();
    };
  }

  function run(again) {
    if (!again) { S.tries = 0; S.all = false; $('#rp-answer').innerHTML = '<b>' + esc(t('Working...')) + '</b>'; $('#rp-days').classList.add('hidden'); $('#rp-attn').innerHTML = ''; $('#rp-tbl').innerHTML = ''; }
    var asked = ++S.asked;
    TRK.api('report', { from: S.from, to: S.to, compare: S.period === 7 ? 1 : 0 }).then(function (r) {
      if (!S || S.asked !== asked) { return; }
      if (!r.success) { $('#rp-answer').innerHTML = '<b>' + esc(r.message) + '</b>'; return; }
      S.data = r.data; render();
      // the first time, trips and scores of many days are worked out in pieces
      if (!r.data.complete && S.tries++ < 12) { run(true); }
    });
  }

  function words() {
    if (S.period === 0) { return t('today'); }
    if (S.period === 1) { return t('yesterday'); }
    if (S.period === 7) { return t('in the last 7 days'); }
    if (S.period === 30) { return t('in the last 30 days'); }
    return iso(S.from) + ' - ' + iso(S.to);
  }
  function answer() {
    var d = S.data, n = d.rows.length, sending = d.rows.filter(function (r) { return r.points > 0; }).length;
    var head, sub = [];
    if (!n) { head = esc(t('No vehicles yet.')); }
    else if (!sending) { head = esc(t('No GPS data') + ' ' + words() + '.'); }
    else {
      var km = '<em>' + TRK.num(d.totals.distance_km, d.totals.distance_km < 100 ? 1 : 0) + ' km</em>';
      head = TRK.lang() === 'am'
        ? esc(words()) + ' ' + n + ' ተሽከርካሪዎች ' + km + ' ተጉዘዋል።'
        : esc(n === 1 ? 'Your vehicle drove ' : 'Your ' + n + ' vehicles drove ') + km + ' ' + esc(words()) + '.';
    }
    if (n && sending && sending < n) { sub.push(sending + ' ' + t('of') + ' ' + n + ' ' + t('vehicles sent data.')); }
    if (d.compare) {
      var p = Math.round((d.totals.distance_km - d.compare.prev_km) / d.compare.prev_km * 100);
      sub.push(p === 0 ? t('About the same as the week before.') : (TRK.lang() === 'am' ? 'ከቀደመው ሳምንት ' + Math.abs(p) + '% ' + (p < 0 ? 'ያነሰ።' : 'የበለጠ።') : Math.abs(p) + '% ' + (p < 0 ? 'less' : 'more') + ' than the week before.'));
    }
    var seen = {}; d.attention.forEach(function (a) { seen[a.vehicle_id] = 1; });
    var need = Object.keys(seen).length;
    if (n) { sub.push(need ? need + ' ' + t(need === 1 ? 'vehicle needs attention.' : 'vehicles need attention.') : t('Nothing is marked for attention.')); }
    var fast = d.rows.reduce(function (s, r) { return s + r.speeding; }, 0);
    var num = function (v, label) { return '<div><b>' + v + '</b><span>' + esc(t(label)) + '</span></div>'; };
    $('#rp-answer').innerHTML = '<div class="f"><p class="rep-head">' + head + '</p><p>' + esc(sub.join(' ')) + '</p></div>' +
      '<div class="rep-nums">' + num(d.complete ? d.totals.trips : '…', 'trips') + num(Math.round(d.totals.moving_sec / 3600 * 10) / 10 + ' ' + t('h'), 'driving') + num(fast, 'too fast') + '</div>';
  }

  function chart() {
    var d = S.data, box = $('#rp-days');
    box.classList.toggle('hidden', d.days.length < 2);
    if (d.days.length < 2) { return; }
    var max = d.days.reduce(function (m, x) { return Math.max(m, x.km); }, 1), today = TRK.dayStart(0), many = d.days.length > 10;
    box.innerHTML = '<h3>' + esc(t('Kilometres each day')) + '</h3><div class="rep-bars ' + (many ? 'many' : '') + '">' + d.days.map(function (x) {
      var dt = new Date(x.ts * 1000), name = many ? String(dt.getDate()) : t(WEEK[dt.getDay()]);
      var val = x.points ? TRK.num(x.km, 0) : '–';
      var tip = TRK.pad(dt.getDate()) + '/' + TRK.pad(dt.getMonth() + 1) + ': ' + (x.points ? TRK.num(x.km, 1) + ' km' : t('no data'));
      return '<div class="rep-bar ' + (Math.abs(x.ts - today) < 3600 ? 'now' : '') + '" title="' + esc(tip) + '"><b>' + (many ? '' : val) + '</b><i style="height:' + (x.km ? Math.max(3, Math.round(x.km / max * 100)) : 0) + '%"></i><span>' + esc(name) + '</span><span class="sr">' + esc(tip) + '</span></div>';
    }).join('') + '</div>' + (d.days.some(function (x) { return !x.points; }) ? '<p class="muted">' + esc(t(many ? 'An empty place: no GPS data that day.' : '– means no GPS data that day.')) + '</p>' : '');
  }

  function reason(a) {
    var days = function (n) { return n < 0 ? t('ended') + ' ' + (-n) + ' ' + t('days ago') : t('ends in') + ' ' + n + ' ' + t('days'); };
    if (a.kind === 'paper') { return t(DOC[a.doc] || 'Paper') + ' ' + days(a.days); }
    if (a.kind === 'licence') { return t('Driver licence') + ' ' + days(a.days); }
    if (a.kind === 'speed') { return t('Too fast') + ': ' + a.n + ' ' + t(a.n === 1 ? 'time' : 'times'); }
    var left = a.left_km !== null && a.left_km !== undefined && (a.left_days === null || a.level === 'due' && a.left_km <= 0)
      ? (a.left_km <= 0 ? t('due') : t('in') + ' ' + a.left_km + ' km') : (a.left_days <= 0 ? t('due') : t('in') + ' ' + a.left_days + ' ' + t('days'));
    return a.title + ': ' + left;
  }
  function attention() {
    var d = S.data, list = S.all ? d.attention : d.attention.slice(0, 5);
    var icon = { paper: 'shield', licence: 'user', service: 'gear', speed: 'gauge' };
    $('#rp-attn').innerHTML = '<h3>' + esc(t('Needs attention')) + '</h3>' + (list.length ? list.map(function (a) {
      return '<a class="rep-item ' + a.level + '" href="#/' + (a.kind === 'licence' ? 'driver?id=' + a.driver_id : 'vehicle?id=' + a.vehicle_id) + '"><span class="rep-ic">' + TRK.icon(icon[a.kind]) + '</span>' +
        '<span class="f"><b>' + esc(a.plate) + '</b><small>' + esc(reason(a)) + '</small></span>' + TRK.icon('chev') + '</a>';
    }).join('') : '<p class="muted">' + esc(t('No ended papers, due service or speeding is recorded.')) + '</p>') +
      (d.attention.length > list.length ? '<button type="button" class="btn soft" id="rp-more">' + esc(t('Show all') + ' (' + d.attention.length + ')') + '</button>' : '');
    var more = $('#rp-more'); if (more) { more.onclick = function () { S.all = true; attention(); }; }
  }

  function driving(r) {
    if (r.score === null || r.score === undefined) { return '<span class="muted">' + esc(t(S.data.complete ? 'Not enough driving' : '…')) + '</span>'; }
    var w = r.score >= 90 ? ['Very good', 'green'] : (r.score >= 85 ? ['Good', 'green'] : (r.score >= 70 ? ['Fair', 'blue'] : ['Take care', 'amber']));
    return '<span class="hub-chip" style="--c:var(--' + w[1] + ')">' + r.score + ' ' + esc(t(w[0])) + '</span>';
  }
  function table() {
    var d = S.data, rows = d.rows.slice(), k = S.sort, dir = S.dir;
    var val = function (r) { return r[k] === null || r[k] === undefined ? -1 : r[k]; };
    rows.sort(function (a, b) { var x = val(a), y = val(b); return (typeof x === 'string' ? x.localeCompare(y) : x - y) * dir; });
    var max = rows.reduce(function (m, r) { return Math.max(m, r.distance_km); }, 1);
    var cols = [['plate', 'Vehicle'], ['distance_km', 'Distance'], ['max_speed', 'Fastest'], ['score', 'Driving'], ['speeding', 'Too fast']];
    var h = '<table class="tbl"><thead><tr>' + cols.map(function (c, i) { return '<th class="s ' + (i ? 'r' : '') + '" data-k="' + c[0] + '">' + esc(t(c[1])) + (k === c[0] ? (dir > 0 ? ' &#9650;' : ' &#9660;') : '') + '</th>'; }).join('') + '<th class="no-print"></th></tr></thead><tbody>';
    rows.forEach(function (r) {
      h += '<tr><td><div class="rep-veh"><span class="fleet-pic" style="--c:#1E4FA8">' + (window.TRK_VEH ? TRK_VEH.svg(r.vtype) : '') + '</span><div><b>' + esc(r.plate) + '</b><small class="muted">' + esc([r.label, r.agency === '-' ? '' : r.agency].filter(Boolean).join(', ')) + '</small></div></div></td>' +
        '<td class="r"><b>' + (r.points ? TRK.num(r.distance_km, 1) + ' km' : esc(t('no data'))) + '</b><div class="hbar"><i style="width:' + Math.round(r.distance_km / max * 100) + '%"></i></div></td>' +
        '<td class="r">' + (r.points ? Math.round(r.max_speed) + ' km/h' : '–') + '</td><td class="r">' + driving(r) + '</td>' +
        '<td class="r">' + r.speeding + '</td><td class="no-print"><a class="btn sm ghost" href="#/replay?id=' + r.id + '">' + esc(t('Replay')) + '</a></td></tr>';
    });
    $('#rp-tbl').innerHTML = rows.length ? h + '</tbody></table>' : '<div class="empty">' + esc(t('No vehicles yet.')) + '</div>';
    $$('#rp-tbl th.s').forEach(function (th) { th.onclick = function () { var kk = th.getAttribute('data-k'); S.dir = S.sort === kk ? -S.dir : (kk === 'plate' ? 1 : -1); S.sort = kk; table(); }; });
  }

  function render() {
    answer(); chart(); attention(); table();
    $('#rp-range').textContent = TRK.dt(S.data.from) + ' - ' + TRK.dt(S.data.to);
  }

  function csv() {
    if (!S.data) { return; }
    function q(v) { v = String(v === null || v === undefined ? '' : v); if (/^[=+\-@\t\r]/.test(v)) { v = "'" + v; } return '"' + v.replace(/"/g, '""') + '"'; }
    var lines = [['Plate', 'Label', 'Type', 'Agency', 'Distance km', 'Max speed km/h', 'Moving minutes', 'Trips', 'Stops', 'Driving score', 'Speeding alerts', 'Alerts', 'GPS points'].map(q).join(',')];
    S.data.rows.forEach(function (r) { lines.push([r.plate, r.label, r.vtype, r.agency, r.distance_km, r.max_speed, Math.round(r.moving_sec / 60), r.trips, r.stops, r.score === null ? '' : r.score, r.speeding, r.alerts, r.points].map(q).join(',')); });
    var blob = new Blob(['\uFEFF' + lines.join('\r\n')], { type: 'text/csv;charset=utf-8' });
    var a = document.createElement('a'); a.href = URL.createObjectURL(blob);
    a.download = 'etel-track-report-' + iso(S.data.from) + '.csv'; document.body.appendChild(a); a.click(); a.remove();
  }

  TRK.views.reports = { title: 'Reports', role: 'viewer', mount: mount, unmount: function () { S = null; } };
})();
