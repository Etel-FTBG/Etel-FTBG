/* ETEL TRACK - the frame pages (TR1): Fleet, More (phone) and Manage (computer), the System check box. */
(function () {
  var TRK = window.TRK, $ = TRK.$, $$ = TRK.$$, esc = TRK.esc, t = TRK.t;
  var S = null;

  function national() { return TRK.user && TRK.user.role === 'admin' && TRK.user.agency_id === 0; }
  function when(ts) {
    if (!ts) { return t('never'); }
    var day = TRK.dayStart(0);
    return ts >= day ? t('Today') + ' ' + TRK.hm(ts) : (ts >= day - 86400 ? t('Yesterday') + ' ' + TRK.hm(ts) : TRK.dt(ts));
  }

  /* ---------- System check: only what the server really knows ---------- */
  function lines(s) {
    var msg = s.cron_late ? { bad: true, text: t('Messages: not being sent') } : (s.msg_failing ? { bad: true, text: t('Messages: some are failing') } : { bad: false, text: t('Messages: job running') });
    var bk = s.backup_late ? { bad: true, text: t('No backup for 36 hours') } : { bad: false, text: t('Backup') + ': ' + when(s.backup_last) };
    return [msg, bk];
  }
  TRK.system = function (s) {
    var box = $('#sys-box'); if (!box) { return; }
    box.classList.toggle('hidden', !s);
    if (!s) { return; }
    box.innerHTML = '<b>' + esc(t('System check')) + '</b>' + lines(s).map(function (l) { return '<span class="' + (l.bad ? 'bad' : '') + '">' + esc(l.text) + '</span>'; }).join('');
  };

  /* ---------- More / Manage ---------- */
  function row(icon, label, attr, value) {
    var tag = attr.charAt(0) === '#' ? 'a' : 'button';
    return '<' + tag + ' class="hub-row" ' + (tag === 'a' ? 'href="' + attr + '" data-go="' + attr.slice(2) + '"' : 'type="button" id="' + attr + '"') + '>' +
      TRK.icon(icon) + '<span class="f">' + esc(t(label)) + '</span><span class="v">' + esc(value || '') + '</span>' + TRK.icon('chev', 'chev') + '</' + tag + '>';
  }
  function group(rows) { var h = rows.join(''); return h ? '<div class="card">' + h + '</div>' : ''; }
  function setValue(go, text) { var e = $('[data-go="' + go + '"] .v'); if (e) { e.textContent = text; } }

  function mountHub(el, more) {
    S = { hub: true };
    var u = TRK.user, admin = TRK.can('admin');
    var h = '<div class="hub"><h1>' + esc(t(more ? 'More' : 'Manage')) + '</h1>' +
      '<div class="card"><button type="button" class="hub-row" id="hb-me">' + TRK.icon('user') + '<span class="f"><b>' + esc(u.name) + '</b><small class="muted">' + esc(u.role) + '</small></span>' + TRK.icon('chev', 'chev') + '</button></div>' +
      '<div id="hb-sys"></div>' +
      group([row('zone', 'Zones', '#/zones')].concat(more ? [row('replay', 'Replay', '#/replay'), row('user', 'Drivers', '#/drivers')] : [])) +
      group(admin ? [row('truck', 'Vehicles', '#/vehicles'), row('users', 'Team', '#/team'), row('globe', 'Integrations', '#/integrations')].concat(u.agency_id === 0 ? [row('list', 'Audit log', '#/audit')] : []) : []) +
      group([row('bell', 'My alerts', '#/notify'), row('shield', 'My security', '#/security'),
        row('globe', 'Language', 'hb-lang', TRK.lang() === 'am' ? 'አማርኛ' : 'English'), row(TRK.theme() === 'light' ? 'moon' : 'sun', 'Theme', 'hb-theme', t(TRK.theme() === 'light' ? 'Light' : 'Dark'))]) +
      group((TRK.installEv ? [row('download', 'Install app', 'hb-install')] : []).concat([row('out', 'Sign out', 'hb-out')])) + '</div>';
    el.innerHTML = h;
    $('#hb-me').onclick = function () { $('#btn-me').click(); };
    $('#hb-lang').onclick = function () { TRK.setLang(TRK.lang() === 'am' ? 'en' : 'am'); };
    $('#hb-theme').onclick = function () { TRK.toggleTheme(); mountHub(el, more); };
    $('#hb-out').onclick = function () { TRK.signOut(); };
    var ins = $('#hb-install'); if (ins) { ins.onclick = function () { var ev = TRK.installEv; if (ev) { ev.prompt(); TRK.installEv = null; } }; }
    hubSys();
    if (u.must_2fa) { return; }   // until two-step login is set up, only the menu itself
    TRK.api('geo_list').then(function (r) { if (r.success) { setValue('zones', r.data.zones.filter(function (z) { return z.active; }).length + ' ' + t('active')); } });
    TRK.api('notify_get').then(function (r) { if (r.success) { var d = r.data, on = []; if (d.tg_on) { on.push('Telegram'); } if (d.mail_on) { on.push(t('Email')); } setValue('notify', on.length ? on.join(', ') : t('Off')); } });
    TRK.api('sec_status').then(function (r) { if (r.success) { setValue('security', t('Two-step login') + ': ' + t(r.data.totp_on ? 'On' : 'Off')); } });
  }
  function hubSys() {
    var box = $('#hb-sys'); if (!box) { return; }
    var s = TRK.fleet && TRK.fleet.system;
    if (!national() || !s) { box.innerHTML = ''; return; }
    var l = lines(s), bad = l.filter(function (x) { return x.bad; });
    box.innerHTML = '<div class="card sys ' + (bad.length ? 'bad' : '') + '"><a class="hub-row" href="#/security"><span class="f"><b>' + esc(t('System check')) + '</b><small class="muted">' +
      esc((bad.length ? bad : l).map(function (x) { return x.text; }).join('. ')) + '</small></span><span class="hub-chip" style="--c:var(--' + (bad.length ? 'red' : 'green') + ')">' + esc(t(bad.length ? 'Problem' : 'OK')) + '</span></a></div>';
  }

  /* ---------- Fleet: every vehicle I may see ---------- */
  function mountFleet(el) {
    S = { q: '' };
    el.innerHTML = '<div class="hub"><h1>' + esc(t('Fleet')) + '</h1>' +
      '<div class="fleet-tabs"><a class="on" href="#/fleet">' + esc(t('Vehicles')) + '</a><a href="#/drivers" data-go="drivers">' + esc(t('Drivers')) + '</a>' +
      (TRK.can('admin') ? '<a href="#/vehicles" data-go="vehicles">' + esc(t('Manage vehicles')) + '</a>' : '') + '</div>' +
      '<p><input class="inp" id="fl-q" type="search" placeholder="' + esc(t('Search plate or name')) + '" aria-label="' + esc(t('Search plate or name')) + '"></p>' +
      '<div class="card" id="fl-list"><div class="empty">...</div></div></div>';
    $('#fl-q').oninput = function () { S.q = this.value.trim().toLowerCase(); fleetList(); };
    fleetList();
  }
  function fleetList() {
    var box = $('#fl-list'); if (!box || !TRK.fleet) { return; }
    var rows = TRK.fleet.vehicles.filter(function (v) { return !S.q || (v.plate + ' ' + v.label + ' ' + v.driver_name).toLowerCase().indexOf(S.q) >= 0; });
    box.innerHTML = rows.map(function (v) {
      var st = TRK.STATUS[v.status];
      return '<a class="hub-row" href="#/vehicle?id=' + v.id + '" data-veh="' + v.id + '"><span class="fleet-pic" style="--c:' + st.color + '">' + (window.TRK_VEH ? TRK_VEH.svg(v.vtype) : '') + '</span>' +
        '<span class="f"><b>' + esc(v.plate) + '</b><small class="muted">' + esc(v.label || v.vtype) + '</small></span><span class="hub-chip" style="--c:' + st.text + '">' + esc(t(st.label)) + '</span></a>';
    }).join('') || '<div class="empty">' + esc(t('No vehicles here yet.')) + '</div>';
  }

  /* ---------- tables: each cell learns its column name, so it can stack on a phone ---------- */
  function labelTables() {
    $$('#view table.tbl').forEach(function (tb) {
      var heads = $$('thead th', tb).map(function (th) { return th.textContent.replace(/[\u25B2\u25BC]/g, '').trim(); });
      $$('tbody tr', tb).forEach(function (tr) { $$('td', tr).forEach(function (td, i) { if (heads[i] && !td.hasAttribute('data-label')) { td.setAttribute('data-label', heads[i]); } }); });
    });
  }
  new MutationObserver(labelTables).observe($('#view'), { childList: true, subtree: true });

  /* ---------- no connection: a page that could not load says so, and can be tried again ---------- */
  var LOAD = { vehicles: 'agencies_list', vehicle: 'vehicle_profile', drivers: 'drivers_list', driver: 'driver_get', zones: 'geo_list',
    team: 'agencies_list', notify: 'notify_get', security: 'sec_status', integrations: 'apikey_list', audit: 'audit_list' };
  function noConnection(page) {
    if (TRK.curId !== page) { return; }
    var el = $('#view');
    el.innerHTML = '<div class="page"><div class="card state">' + TRK.icon('live') + '<h2>' + esc(t('No connection')) + '</h2><p class="muted">' +
      esc(t('This page could not be loaded. Check the internet and try again.')) + '</p><button type="button" class="btn gold" data-retry>' + esc(t('Try again')) + '</button></div></div>';
    $('[data-retry]', el).onclick = function () { window.dispatchEvent(new HashChangeEvent('hashchange')); };
  }
  var api = TRK.api;
  TRK.api = function (action, data) {
    var page = TRK.curId;
    return api(action, data).then(function (j) {
      // after the page has had its turn, so that its own message does not cover this one
      if (j._status === 0 && LOAD[page] === action) { setTimeout(function () { noConnection(page); }, 0); }
      return j;
    });
  };

  var off = function () { S = null; };
  TRK.views.fleet = { title: 'Fleet', role: 'viewer', mount: mountFleet, unmount: off, onFleet: fleetList };
  TRK.views.more = { title: 'More', role: 'viewer', mount: function (el) { mountHub(el, true); }, unmount: off, onFleet: hubSys };
  TRK.views.manage = { title: 'Manage', role: 'viewer', mount: function (el) { mountHub(el, false); }, unmount: off, onFleet: hubSys };
})();
