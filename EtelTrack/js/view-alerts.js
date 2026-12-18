/* ETEL TRACK - Alerts page */
(function () {
  var TRK = window.TRK, $ = TRK.$, esc = TRK.esc, t = TRK.t;
  var S = null;

  function mount(el) {
    S = { status: 'open', type: '' };
    el.innerHTML = '<div class="page"><div class="page-h"><h1>' + t('Alerts') + '</h1>' +
      '<div class="row gap"><div class="seg" id="al-status"><button data-s="open" class="on">Open</button><button data-s="all">All</button></div>' +
      '<select class="inp" id="al-type" style="width:auto" aria-label="Type"><option value="">All types</option>' +
      Object.keys(TRK.ALERT).map(function (k) { return '<option value="' + k + '">' + TRK.ALERT[k].label + '</option>'; }).join('') + '</select>' +
      (TRK.can('officer') ? '<button class="btn" id="al-all">' + TRK.icon('check') + ' ' + t('Acknowledge all') + '</button>' : '') + '</div></div>' +
      '<div class="card" id="al-list"></div></div>';
    TRK.$$('#al-status button').forEach(function (b) {
      b.onclick = function () { S.status = b.getAttribute('data-s'); TRK.$$('#al-status button').forEach(function (x) { x.classList.toggle('on', x === b); }); load(); };
    });
    $('#al-type').onchange = function () { S.type = this.value; load(); };
    var all = $('#al-all');
    if (all) { all.onclick = function () { TRK.confirm('Mark every open alert as handled?', 'Acknowledge all', function () { TRK.api('alert_ack', {}).then(function (r) { TRK.toast(r.success ? r.data.count + ' alerts acknowledged' : r.message, r.success ? 'good' : 'bad'); load(); TRK.refreshFleet(); }); }); }; }
    load();
  }

  function load() {
    TRK.api('alerts_list', { status: S.status, type: S.type, limit: 200 }).then(function (r) {
      if (!S) { return; }
      var box = $('#al-list');
      if (!r.success) { box.innerHTML = '<div class="empty">' + esc(r.message) + '</div>'; return; }
      var rows = r.data.alerts;
      if (!rows.length) { box.innerHTML = '<div class="empty">' + TRK.icon('shield') + '<div><b>All clear.</b><br>No ' + (S.status === 'open' ? 'open ' : '') + 'alerts.</div></div>'; return; }
      box.innerHTML = rows.map(function (a) {
        var ty = TRK.ALERT[a.type] || { label: a.type, icon: 'bell' };
        return '<div class="al-row ' + (a.ack_ts ? 'done' : '') + '"><span class="sev ' + a.severity + '">' + TRK.icon(ty.icon) + '</span>' +
          '<div><b>' + esc(ty.label) + '</b> &middot; <a href="#/live?id=' + a.vehicle_id + '">' + esc(a.plate) + '</a><br><span>' + esc(a.message) + '</span><br>' +
          '<small>' + TRK.dt(a.ts) + ' (' + TRK.ago(a.ts) + ')' + (a.ack_ts ? ' &middot; handled by ' + esc(a.ack_by) : '') + '</small></div>' +
          '<div class="row gap">' + (a.lat ? '<a class="btn sm ghost" href="#/replay?id=' + a.vehicle_id + '&at=' + a.ts + '">' + t('Replay') + '</a>' : '') +
          (!a.ack_ts && TRK.can('officer') ? '<button class="btn sm" data-ack="' + a.id + '">' + t('Acknowledge') + '</button>' : '') + '</div></div>';
      }).join('');
      TRK.$$('[data-ack]', box).forEach(function (b) {
        b.onclick = function () { TRK.api('alert_ack', { id: parseInt(b.getAttribute('data-ack'), 10) }).then(function (x) { if (!x.success) { TRK.toast(x.message, 'bad'); } load(); TRK.refreshFleet(); }); };
      });
    });
  }
  function onFleet() { /* refresh the list when the count changes */ if (S && TRK.fleet && TRK.fleet.latest_alert_id !== S.lastId) { S.lastId = TRK.fleet.latest_alert_id; if (S.seen) { load(); } S.seen = true; } }

  TRK.views.alerts = { title: 'Alerts', role: 'viewer', mount: mount, unmount: function () { S = null; }, onFleet: onFleet };
})();
