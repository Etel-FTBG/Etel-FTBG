/* ETEL TRACK - Alerts page (TR3): emergencies on top, the same small alert of one vehicle on one day is one line. */
(function () {
  var TRK = window.TRK, $ = TRK.$, $$ = TRK.$$, esc = TRK.esc, t = TRK.t;
  var S = null;

  function mount(el) {
    S = { status: 'open', type: '', key: '', mp: null, mapId: null };
    el.innerHTML = '<div class="page al-page"><div class="page-h"><h1>' + esc(t('Alerts')) + '</h1>' +
      '<div class="row gap al-tools"><div class="seg" id="al-status"><button data-s="open" class="on">' + esc(t('Open')) + ' <b id="al-n"></b></button><button data-s="all">' + esc(t('All')) + '</button></div>' +
      '<select class="inp" id="al-type" style="width:auto" aria-label="' + esc(t('Kind')) + '"><option value="">' + esc(t('All kinds')) + '</option>' +
      Object.keys(TRK.ALERT).map(function (k) { return '<option value="' + k + '">' + esc(t(TRK.ALERT[k].label)) + '</option>'; }).join('') + '</select>' +
      (TRK.can('officer') ? '<button class="btn soft" id="al-all">' + TRK.icon('check') + ' ' + esc(t('Mark all as seen')) + '</button>' : '') + '</div></div>' +
      '<div class="al-cols"><div class="al-main"><div id="al-em"></div><div class="card" id="al-list"></div><p class="muted" id="al-more"></p></div>' +
      '<aside class="al-side card hidden" id="al-side"><div class="al-sidemap" id="al-sidemap"></div><div class="al-nearbox"><h4>' + esc(t('Near it now')) + '</h4><div id="al-sidenear"></div></div></aside></div></div>';
    $$('#al-status button').forEach(function (b) {
      b.onclick = function () { S.status = b.getAttribute('data-s'); $$('#al-status button').forEach(function (x) { x.classList.toggle('on', x === b); }); load(); };
    });
    $('#al-type').onchange = function () { S.type = this.value; load(); };
    var all = $('#al-all');
    if (all) {
      all.onclick = function () {
        TRK.confirm(t('Mark every open alert as seen? Emergencies stay open.'), t('Mark all as seen'), function () {
          TRK.api('alert_ack', {}).then(function (r) { TRK.toast(r.success ? r.data.count + ' ' + t('alerts marked as seen') : r.message, r.success ? 'good' : 'bad'); load(); TRK.refreshFleet(); });
        });
      };
    }
    load(); emergencies();
  }
  function unmount() { if (S && S.mp) { S.mp.destroy(); } S = null; }

  /* ---------- emergencies, on top until somebody takes them ---------- */
  function emergencies() {
    var box = $('#al-em'); if (!box) { return; }
    var list = (TRK.fleet && TRK.fleet.emergencies) || [];
    var show = S.type === '' || S.type === 'sos' || S.type === 'breach';
    if (S.type) { list = list.filter(function (e) { return e.type === S.type; }); }
    var h = !show ? '' : list.map(function (e) {
      return '<div class="card al-card"><div class="al-cardh"><span class="al-mark">' + TRK.icon(e.type === 'breach' ? 'zone' : 'sos') + '</span><div class="f"><h3>' + esc(t(e.type === 'breach' ? 'Out of its area' : 'Emergency button pressed')) + '</h3><div><b>' + esc(e.plate) + '</b> ' + esc([e.label, e.driver_name].filter(Boolean).join(', ')) + '</div>' +
        '<small class="muted">' + esc(e.message) + '</small></div><div class="al-wait"><b data-since="' + e.ts + '">' + TRK.alarmWaited(e.ts) + '</b><small>' + esc(t('waiting for an answer')) + '</small></div></div>' +
        '<div class="al-acts">' + (TRK.can('officer') ? '<button type="button" class="btn al-take" data-take="' + e.id + '">' + TRK.icon('check') + ' ' + esc(t('I am handling it')) + '</button>' : '') +
        (e.phone ? '<a class="btn soft" href="tel:' + esc(e.phone) + '">' + TRK.icon('phone') + ' ' + esc(t('Call driver')) + '</a>' : '') +
        '<a class="btn soft" href="#/live?id=' + e.vehicle_id + '">' + TRK.icon('live') + ' ' + esc(t('Open on map')) + '</a></div></div>';
    }).join('');
    if (box.getAttribute('data-h') !== String(list.map(function (e) { return e.id; })) + show) {
      box.setAttribute('data-h', String(list.map(function (e) { return e.id; })) + show);
      box.innerHTML = h;
      $$('[data-take]', box).forEach(function (b) { b.onclick = function () { TRK.takeEmergency(Number(b.getAttribute('data-take'))); }; });
    }
    side(show ? list[0] : null);
  }
  // Computer: a small map and who is near the oldest emergency
  function side(e) {
    var box = $('#al-side'); if (!box) { return; }
    var want = !!e && window.matchMedia('(min-width: 1100px)').matches && (Math.abs(e.lat) > 0.0001 || Math.abs(e.lng) > 0.0001);
    box.classList.toggle('hidden', !want);
    if (!want) { if (S.mp) { S.mp.destroy(); S.mp = null; S.mapId = null; $('#al-sidemap').innerHTML = ''; } return; }
    if (S.mapId !== e.id) {
      if (S.mp) { S.mp.destroy(); }
      $('#al-sidemap').innerHTML = '<div class="al-map"></div>';
      S.mp = TRK.map.create($('#al-sidemap .al-map')); S.mapId = e.id;
      S.mp.map.setView([e.lat, e.lng], 15);
      L.marker([e.lat, e.lng], { icon: TRK.map.icon({ status: 'parked', heading: 0, plate: e.plate, vtype: e.vtype, sos: 1 }, false), keyboard: false }).addTo(S.mp.map);
      var mp = S.mp; setTimeout(function () { if (S && S.mp === mp) { mp.map.invalidateSize(); } }, 80);
    }
    var h = TRK.alarmNear(e), n = $('#al-sidenear');
    if (n.getAttribute('data-h') !== h) { n.setAttribute('data-h', h); n.innerHTML = h; }
  }

  /* ---------- the list ---------- */
  function time(ts) {
    var day = TRK.dayStart(0);
    return ts >= day ? TRK.hm(ts) : (ts >= day - 86400 ? t('Yesterday') + ' ' + TRK.hm(ts) : TRK.dt(ts));
  }
  function load() {
    var asked = S.status + '|' + S.type;
    TRK.api('alerts_list', { grouped: 1, status: S.status, type: S.type }).then(function (r) {
      if (!S || asked !== S.status + '|' + S.type) { return; }
      var box = $('#al-list');
      if (!r.success) { box.innerHTML = '<div class="empty">' + esc(r.message) + '</div>'; return; }
      // open emergencies and loud alarms are the cards above the list
      var rows = r.data.groups.filter(function (g) { return !((g.type === 'sos' || (g.type === 'breach' && g.severity === 'critical')) && !g.ack_ts); });
      $('#al-more').textContent = r.data.more ? t('Older alerts are not shown here.') : '';
      if (!rows.length) { box.innerHTML = '<div class="empty">' + TRK.icon('shield') + '<div>' + esc(t(S.status === 'open' ? 'No other open alerts.' : 'No alerts.')) + '</div></div>'; return; }
      box.innerHTML = rows.map(function (a, i) {
        var ty = TRK.ALERT[a.type] || { label: a.type, icon: 'bell' };
        return '<div class="al-row ' + (a.ack_ts ? 'done' : '') + '"><span class="sev ' + a.severity + '">' + TRK.icon(ty.icon) + '</span>' +
          '<div><b><a href="#/live?id=' + a.vehicle_id + '">' + esc(a.plate) + '</a> · ' + esc(t(ty.label)) + (a.n > 1 ? ' <span class="al-times">' + a.n + ' ' + esc(t('times')) + '</span>' : '') + '</b><br><span>' + esc(a.message) + '</span><br>' +
          '<small>' + esc((a.label ? a.label + ' · ' : '') + time(a.ts)) + (a.ack_ts ? ' · ' + esc(a.ack_by === 'System: back in area' ? t('Back in its area') + ', ' + time(a.ack_ts) : t(a.type === 'sos' ? 'handled by' : 'seen by') + ' ' + a.ack_by + ', ' + time(a.ack_ts)) : '') + '</small></div>' +
          '<div class="row gap">' + (a.lat ? '<a class="btn sm ghost" href="#/replay?id=' + a.vehicle_id + '&at=' + a.ts + '">' + esc(t('Replay')) + '</a>' : '') +
          (!a.ack_ts && TRK.can('officer') ? '<button class="btn sm soft" data-ack="' + i + '">' + esc(t('Mark as seen')) + '</button>' : '') + '</div></div>';
      }).join('');
      $$('[data-ack]', box).forEach(function (b) {
        b.onclick = function () {
          var g = rows[Number(b.getAttribute('data-ack'))];
          b.disabled = true;
          TRK.api('alert_ack', g.n > 1 ? { ids: g.ids } : { id: g.ids[0] }).then(function (x) { if (!x.success) { TRK.toast(x.message, 'bad'); } load(); TRK.refreshFleet(); });
        };
      });
    });
  }
  function onFleet(d) {
    if (!S) { return; }
    $('#al-n').textContent = d.open_alerts || '';
    emergencies();
    // load the list again only when something changed
    var key = d.latest_alert_id + '|' + d.open_alerts;
    if (S.key && S.key !== key) { load(); }
    S.key = key;
  }

  TRK.views.alerts = { title: 'Alerts', role: 'viewer', mount: mount, unmount: unmount, onFleet: onFleet };
})();
