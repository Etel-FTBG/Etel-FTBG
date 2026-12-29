/* ETEL TRACK - app shell: sign in, menu, pages (hash router), live refresh */
(function () {
  var TRK = window.TRK, $ = TRK.$, t = TRK.t;
  // Computer menu: Live map, Alerts, Fleet, Replay, Reports, Manage. Phone tabs: Map, Alerts, Fleet, Reports, More.
  var NAV = [
    { id: 'live', label: 'Live map', short: 'Map', icon: 'live' },
    { id: 'alerts', label: 'Alerts', icon: 'bell', badge: true },
    { id: 'fleet', label: 'Fleet', icon: 'car' },
    { id: 'replay', label: 'Replay', icon: 'replay', only: 'nav-d' },
    { id: 'reports', label: 'Reports', icon: 'chart' },
    { id: 'manage', label: 'Manage', icon: 'gear', only: 'nav-d' },
    { id: 'more', label: 'More', icon: 'menu', only: 'nav-m' }
  ];
  // Which menu entry a page belongs to
  var SECTION = { vehicle: 'fleet', vehicles: 'fleet', drivers: 'fleet', driver: 'fleet', zones: 'manage', team: 'manage', integrations: 'manage', audit: 'manage', notify: 'manage', security: 'manage' };
  var meBtn = $('#btn-me');
  // Phone / computer app: the browser offers to install, we show a button in the menu
  window.addEventListener('beforeinstallprompt', function (e) { e.preventDefault(); TRK.installEv = e; var b = TRK.$('#nav-install'); if (b) { b.classList.remove('hidden'); } });
  window.addEventListener('appinstalled', function () { TRK.installEv = null; var b = TRK.$('#nav-install'); if (b) { b.classList.add('hidden'); } });
  if ('serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === 'localhost' || location.hostname === '127.0.0.1')) {
    window.addEventListener('load', function () { navigator.serviceWorker.register('sw.js').catch(function () { }); });
  }
  var pollTimer = null, lastAlert = null, polling = false;
  TRK.fleet = null;

  function show(id) { ['login', 'app'].forEach(function (x) { $('#' + x).classList.toggle('hidden', x !== id); }); }

  /* ---------- where the sign-in is kept: on this device ("stay signed in") or only in this tab ---------- */
  function savedToken() { return sessionStorage.getItem('trk_token') || localStorage.getItem('trk_token'); }
  function remember(token, stay) {
    sessionStorage.removeItem('trk_token'); localStorage.removeItem('trk_token');
    (stay ? localStorage : sessionStorage).setItem('trk_token', token);
  }
  // only what this tab itself holds: another tab may have signed in again in the meantime
  function forget() {
    sessionStorage.removeItem('trk_token');
    if (TRK.token && localStorage.getItem('trk_token') === TRK.token) { localStorage.removeItem('trk_token'); }
  }
  function words() {
    TRK.$$('#login [data-i]').forEach(function (e) { e.textContent = t(e.getAttribute('data-i')); });
    $('#lg-or').textContent = t('or');
  }

  /* ---------- sign in ---------- */
  function showLogin(msg) {
    forget(); TRK.token = null; TRK.user = null;
    TRK.alarmStop();
    clearInterval(pollTimer); if (TRK.cur && TRK.cur.unmount) { TRK.cur.unmount(); } TRK.cur = null;
    show('login');
    $('#lg-err').textContent = msg || '';
    $('#lg-mark').innerHTML = TRK.icon('live'); $('#lg-mark2').innerHTML = TRK.icon('live');
    words(); setMode(mode);
    $('#lg-stay').checked = localStorage.getItem('trk_stay') !== '0';
    $('#lg-lang').textContent = TRK.lang() === 'am' ? 'English' : 'አማርኛ';
    TRK.api('setup_status').then(function (r) {
      var need = r.success && (!r.data.tables_ready || !r.data.has_users);
      $('#lg-setup').style.display = need ? '' : 'none';
      etelidOn = !!(r.success && r.data.etelid);
      $('#lg-stay-box').classList.toggle('hidden', !r.data || !r.data.remember);
      setMode(etelidOn && localStorage.getItem('trk_way') !== 'email' ? 'etelid' : 'email');   // EtelID first
    });
  }
  TRK.signedOut = showLogin;

  /* Two ways in: email + password, or EtelID (checked by EtelID itself; shown only when the server has it set up) */
  var mode = 'email', etelidOn = false, ticket = null;
  function setMode(m) {
    mode = m;
    var id = $('#lg-email');
    $('#lg-id-label').textContent = t(m === 'etelid' ? 'EtelID, phone or FIN' : 'Email');
    id.type = m === 'etelid' ? 'text' : 'email'; id.autocomplete = 'username';
    ticket = null; $('#lg-code-box').classList.add('hidden'); $('#lg-code').value = ''; $('#lg-err').textContent = '';
    $('#lg-btn').textContent = t(m === 'etelid' ? 'Continue with EtelID' : 'Sign in');
    $('#lg-mode').textContent = t(m === 'etelid' ? 'Sign in with email' : 'Sign in with EtelID');
    $('#lg-mode').classList.toggle('hidden', !etelidOn); $('#lg-or').classList.toggle('hidden', !etelidOn);
  }
  // the choice is kept only when the person makes it
  $('#lg-mode').onclick = function () { var m = mode === 'etelid' ? 'email' : 'etelid'; try { localStorage.setItem('trk_way', m); } catch (e) { } setMode(m); };

  $('#login-form').addEventListener('submit', function (e) {
    e.preventDefault();
    var b = $('#lg-btn'); b.disabled = true; $('#lg-err').textContent = '';
    var stay = !$('#lg-stay-box').classList.contains('hidden') && $('#lg-stay').checked ? 1 : 0;
    localStorage.setItem('trk_stay', $('#lg-stay').checked ? '1' : '0');
    var call = ticket
      ? TRK.api('login_totp', { ticket: ticket, code: $('#lg-code').value, stay: stay })
      : (mode === 'etelid'
        ? TRK.api('login_etelid', { identifier: $('#lg-email').value, password: $('#lg-pass').value, totp_code: $('#lg-code').value, stay: stay })
        : TRK.api('login', { email: $('#lg-email').value, password: $('#lg-pass').value, stay: stay }));
    call.then(function (r) {
      b.disabled = false;
      if (r.success && r.data.need_2fa) {      // the password was right: now the code from the authenticator app
        ticket = r.data.ticket; $('#lg-code-box').classList.remove('hidden'); $('#lg-code').value = ''; $('#lg-code').focus();
        $('#lg-code-box span').textContent = t('6-digit code from your authenticator app (or a recovery code)');
        $('#lg-err').textContent = ''; return;
      }
      if (!r.success) {
        if (r.restart) { ticket = null; $('#lg-code-box').classList.add('hidden'); $('#lg-code').value = ''; $('#lg-pass').value = ''; }
        if (r.requires_2fa) { $('#lg-code-box').classList.remove('hidden'); $('#lg-code').focus(); }
        $('#lg-err').textContent = t(r.message || 'Could not sign in'); return;
      }
      ticket = null; $('#lg-pass').value = ''; $('#lg-code').value = ''; $('#lg-code-box').classList.add('hidden');
      TRK.token = r.data.token; remember(TRK.token, stay);
      TRK.user = r.data.user; TRK.user.must_2fa = !!r.data.must_2fa;
      start();
    });
  });
  $('#lg-lang').onclick = function () { TRK.setLang(TRK.lang() === 'am' ? 'en' : 'am'); };
  $('#btn-lang').onclick = function () { TRK.setLang(TRK.lang() === 'am' ? 'en' : 'am'); };
  $('#btn-theme').onclick = TRK.toggleTheme;
  TRK.onTheme = themeIcon;
  $('#btn-lang').innerHTML = TRK.icon('globe');
  function themeIcon() { $('#btn-theme').innerHTML = TRK.icon(TRK.theme() === 'light' ? 'moon' : 'sun'); }

  /* ---------- shell ---------- */
  function buildNav() {
    var h = '<div class="brand"><span class="brand-mark">' + TRK.icon('live') + '</span> Etel Track</div>';
    NAV.forEach(function (n) {
      var label = '<span class="t">' + t(n.label) + '</span>';
      if (n.short) { label = '<span class="t nav-d">' + t(n.label) + '</span><span class="t nav-m">' + t(n.short) + '</span>'; }
      h += '<a class="nav-i ' + (n.only || '') + '" href="#/' + n.id + '" data-nav="' + n.id + '">' + TRK.icon(n.icon) + label +
        (n.badge ? '<span class="badge hidden" id="bd-' + n.id + '"></span>' : '') + '</a>';
    });
    h += '<span class="nav-sp"></span><a class="sys-box hidden" id="sys-box" href="#/security"></a><button class="nav-i hidden" id="nav-install">' + TRK.icon('download') + '<span class="t">' + t('Install app') + '</span></button><button class="nav-i" id="nav-out">' + TRK.icon('out') + '<span class="t">' + t('Sign out') + '</span></button>';
    if (meBtn.parentNode) { meBtn.parentNode.removeChild(meBtn); }
    $('#side').innerHTML = h;
    var ib = $('#nav-install');
    if (TRK.installEv) { ib.classList.remove('hidden'); }
    ib.onclick = function () { var ev = TRK.installEv; if (!ev) { return; } ev.prompt(); ev.userChoice.then(function () { TRK.installEv = null; ib.classList.add('hidden'); }); };
    $('#nav-out').onclick = TRK.signOut;
    $('#side').appendChild(meBtn);   // the person, at the foot of the menu
  }
  TRK.signOut = function () { TRK.api('logout').then(function () { showLogin(''); }); };

  function start() {
    show('app');
    var u = TRK.user;
    $('#me-av').textContent = (u.name || '?').charAt(0).toUpperCase();
    $('#me-name').textContent = u.name; $('#me-role').textContent = u.role;
    meBtn.onclick = accountDialog;
    themeIcon(); buildNav();
    lastAlert = null; TRK.fleet = null;
    TRK.etelid = false;
    if (TRK.can('admin')) { TRK.api('setup_status').then(function (r) { TRK.etelid = !!(r.success && r.data.etelid); }); }
    poll(true);
    // A tab in the background still asks (less often), so an emergency is heard there too
    var turn = 0;
    clearInterval(pollTimer); pollTimer = setInterval(function () { if (!document.hidden || ++turn % 3 === 0) { poll(false); } }, 5000);
    route();
  }

  function accountDialog() {
    var u = TRK.user;
    var m = TRK.modal('My account',
      '<p><b>' + TRK.esc(u.name) + '</b><br><span class="muted">' + TRK.esc(u.email) + ' &middot; ' + TRK.esc(u.role) + '</span></p>' +
      '<h3 style="margin:18px 0 10px;font-size:15px">Change password</h3>' +
      '<label class="field"><span>Old password</span><input type="password" id="pw-old" autocomplete="current-password"></label>' +
      '<label class="field"><span>New password (10+ characters)</span><input type="password" id="pw-new" autocomplete="new-password"></label>' +
      '<div class="err" id="pw-err"></div><div class="row end gap"><button class="btn ghost" data-close2>Close</button><button class="btn" id="pw-go">Change password</button></div>');
    $('[data-close2]', m).onclick = TRK.closeModal;
    $('#pw-go', m).onclick = function () {
      TRK.api('password_change', { old: $('#pw-old').value, 'new': $('#pw-new').value }).then(function (r) {
        if (!r.success) { $('#pw-err').textContent = r.message; return; }
        TRK.closeModal(); TRK.toast('Password changed. Other devices were signed out.', 'good');
      });
    };
  }

  /* ---------- live refresh (every 5 seconds) ---------- */
  function poll(first) {
    if (polling || !TRK.token) { return; }
    polling = true;
    TRK.api('fleet_live').then(function (r) {
      polling = false;
      if (!r.success) { return; }
      TRK.fleet = r.data;
      TRK.system(r.data.system);
      $('#demo-bar').textContent = t('DEMO: these vehicles are simulated.');
      $('#demo-bar').classList.toggle('hidden', !r.data.demo);
      $('#setup-bar').textContent = t('setup.html is still on the server. Delete it in cPanel File Manager.');
      $('#setup-bar').classList.toggle('hidden', !r.data.setup_file);
      var bd = $('#bd-alerts');
      if (bd) { bd.textContent = r.data.open_alerts > 99 ? '99+' : r.data.open_alerts; bd.classList.toggle('hidden', !r.data.open_alerts); }
      TRK.alarm(r.data);
      if (lastAlert !== null && r.data.latest_alert_id > lastAlert) { announceAlerts(lastAlert); }
      lastAlert = r.data.latest_alert_id;
      if (TRK.cur && TRK.cur.onFleet) { TRK.cur.onFleet(r.data); }
    });
  }
  TRK.refreshFleet = function () { polling = false; poll(false); };

  function announceAlerts(since) {
    TRK.api('alerts_list', { status: 'open', since_id: since, limit: 20 }).then(function (r) {
      if (!r.success) { return; }
      // emergencies come first in the answer: show all of them, and at most 5 alerts when they are others
      // the emergency button has its own screen
      r.data.alerts.filter(function (a, i) { return a.type !== 'sos' && !(a.type === 'breach' && a.severity === 'critical') && (a.severity === 'critical' || i < 5); }).reverse().forEach(function (a) {
        TRK.toast(a.message, a.severity === 'critical' ? 'crit' : '');
        if (a.severity === 'critical') { TRK.beep(); }
      });
    });
  }

  /* ---------- pages ---------- */
  function parse() {
    var h = location.hash.replace(/^#\/?/, '') || 'live', q = {};
    var i = h.indexOf('?');
    if (i >= 0) { h.slice(i + 1).split('&').forEach(function (p) { var kv = p.split('='); q[kv[0]] = decodeURIComponent(kv[1] || ''); }); h = h.slice(0, i); }
    return { id: h, q: q };
  }
  function route() {
    if (!TRK.user) { return; }
    var p = parse(), v = TRK.views[p.id];
    if (TRK.user.must_2fa && p.id !== 'security' && p.id !== 'more' && p.id !== 'manage') { location.hash = '#/security'; return; }   // two-step login is required: set it up first
    var allowed = v && TRK.can(v.role || 'viewer') && !(v.national && TRK.user.agency_id !== 0);
    if (!allowed) { location.hash = '#/live'; return; }
    if (TRK.cur && TRK.cur.unmount) { TRK.cur.unmount(); }
    TRK.cur = v; TRK.curId = p.id;
    // a form left open does not follow to the next page. A key that is shown only once stays until "Done".
    if ($('#modal') && !$('#modal .keybox')) { TRK.closeModal(); }
    $('#page-title').textContent = t(v.title);
    document.title = t(v.title) + ' - Etel Track';
    var sec = SECTION[p.id] || p.id;
    TRK.$$('[data-nav]').forEach(function (a) {
      var n = a.getAttribute('data-nav');
      a.classList.toggle('on', n === sec || (n === 'more' && (sec === 'manage' || sec === 'replay')));
    });
    var el = $('#view'); el.innerHTML = '';
    v.mount(el, p.q);
    if (TRK.fleet && v.onFleet) { v.onFleet(TRK.fleet); }
  }
  window.addEventListener('hashchange', route);

  /* ---------- boot: still signed in? ---------- */
  var saved = savedToken();
  if (saved) {
    TRK.token = saved;
    TRK.api('me').then(function (r) {
      if (r.success) { TRK.user = r.data; start(); } else {
        if (r._status !== 401) { TRK.token = null; }   // no connection: keep the sign-in for the next try
        showLogin(r._status === 0 ? t(r.message) : '');
      }
    });
  } else { showLogin(''); }
})();
