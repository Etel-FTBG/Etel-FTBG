/* ETEL Courier K2 - Home and Jobs (Phase 2). Additive; the frozen release bundle is not touched. Phones only (CSS decides; under 900px).
   Offline, on the Jobs tab: HOME = Earned today (gold amount), Change goal, the daily goal bar, Deliveries / Online / Streak, ONE gold Go online.
     Numbers: api courier_earnings_summary (today, streak) and courier_get_kpi_summary (online hours); both exist today. The goal is the old one
     (localStorage etel_courier_daily_goal; Change goal presses the old button, so the old goal sheet opens).
   Online, on the Jobs tab: JOBS NEAR YOU = a title with the count, Refresh, chips All / Shop orders / Packages / Best pay, one row per job
     (what, from where to where, km, what you earn). A tap opens the old card under the row (Accept / Skip / Mute / Navigate stay exactly as they were).
     The rows are made from the list that renderJobs receives (it is wrapped, like courier-packages.js does). "You earn" is the delivery fee only,
     never the order total. States: loading numbers, error (Try again), empty list. English / Amharic (etel_lang). Amharic is a DRAFT. ASCII only. */
(function () {
  'use strict';
  if (window.__etelCourierK2) return;
  window.__etelCourierK2 = true;
  var SPRITE = (function () {
    var s = document.currentScript || document.querySelector('script[src*="courier-k2.js"]');
    return ((s && s.getAttribute('src')) || '../js/courier-k2.js').replace(/js\/courier-k2\.js.*$/, 'img/etel-icons.svg');
  })();
  var AM = {
    'Busy now': '\u1235\u122b \u12e8\u1260\u12db\u1260\u1275',
    'Earned today': '\u12db\u122c \u12eb\u1308\u1291\u1275', 'Change goal': '\u130d\u1265 \u12ed\u1240\u12ed\u1229', 'Deliveries': '\u121b\u12f5\u1228\u123b\u12ce\u127d',
    'Online': '\u1260\u1218\u1235\u1218\u122d', 'Streak': '\u1270\u12a8\u1273\u1273\u12ed \u1240\u1295', 'Go online': '\u1218\u1235\u1218\u122d \u120b\u12ed \u12ed\u1308\u1261',
    'Refresh': '\u12a0\u12f5\u1235', 'All': '\u1201\u1209\u121d', 'Shop orders': '\u12e8\u1231\u1260 \u1275\u12d5\u12db\u12dd\u127d', 'Packages': '\u12a5\u123d\u1303\u12ce\u127d', 'Best pay': '\u12a8\u134d\u12a8\u1348 \u12ad\u134d\u12eb',
    'Shop order': '\u12e8\u1231\u1260 \u1275\u12d5\u12db\u12dd', 'Package': '\u12a5\u123d\u130d', 'paid by app': '\u1260\u1218\u1270\u130d\u1260\u122a\u12eb \u12e8\u1270\u12a8\u134d\u1208',
    'cash': '\u1325\u122c \u1308\u1295\u12d8\u1265', 'collect cash': '\u1325\u122c \u1308\u1295\u12d8\u1265 \u12ed\u1230\u1265\u1235\u1261',
    'No jobs near you right now': '\u12a0\u1201\u1295 \u1260\u12a0\u1245\u122b\u1262\u12eb\u12ce \u1235\u122b \u12e8\u1208\u121d', 'No jobs in this group': '\u1260\u12da\u1205 \u1241\u12f5\u1295 \u1235\u122b \u12e8\u1208\u121d',
    'Could not load your numbers.': '\u1241\u1325\u122e\u127d\u1295 \u1218\u1320\u1295 \u12a0\u120d\u1270\u1240\u1260\u1208\u121d\u1362', 'Try again': '\u12a5\u1293\u12f0\u1308\u1293 \u12ed\u121e\u12ad\u1229',
    'Daily goal reached. Great work.': '\u12e8\u1240\u1291 \u130d\u1265\u12ce \u1270\u123b\u1275\u1275\u120d\u1362 \u12a5\u1295\u12f0 \u12ed\u120d\u12a0\u120d\u1362', 'Looking for jobs...': '\u1235\u122b \u12a5\u12e8\u1348\u1208\u1308\u1295 \u1290\u12cd...', 'Filter jobs': '\u1235\u122b\u12ce\u127d\u1295 \u12eb\u133d\u12f3'
  };
  function lang() { try { return (localStorage.getItem('etel_lang') || 'en').indexOf('am') === 0 ? 'am' : 'en'; } catch (e) { return 'en'; } }
  function T(s) { return lang() === 'am' && AM[s] ? AM[s] : s; }
  function esc(s) { return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'); }
  function ic(n) { return '<svg viewBox="0 0 24 24" aria-hidden="true"><use href="' + SPRITE + '#i-' + n + '"/></svg>'; }
  function $(id) { return document.getElementById(id); }
  function q(s) { return document.querySelector(s); }
  function money(n) { return Math.round(n || 0).toLocaleString('en-US'); }
  function goal() { try { var g = parseInt(localStorage.getItem('etel_courier_daily_goal'), 10); if (g >= 100 && g <= 100000) return g; } catch (e) { /* default */ } return 1000; }
  function online() { return document.documentElement.getAttribute('data-k1-online') === '1'; }
  function api(a, p) { return (typeof apiGet === 'function') ? apiGet(a, p || {}) : Promise.reject(new Error('no api')); }

  /* ---------------- HOME (offline) ---------------- */
  var D = null, state = 'loading', busy = false;   /* state: loading | ok | error */
  function hoursText(h) { if (!(h > 0)) return '-'; var m = Math.round(h * 60), hh = Math.floor(m / 60), mm = m % 60; return hh + ' h ' + (mm < 10 ? '0' : '') + mm; }
  function home() {
    var sb = q('.sidebar'), g = $('k1-grip'); if (!sb || !g) return null;
    var h = $('k2-home');
    if (!h) {
      h = document.createElement('section'); h.id = 'k2-home'; h.setAttribute('aria-busy', 'true');
      h.innerHTML = '<span class="k2-busy" id="k2-busy" hidden>' + ic('flame') + '<span id="k2-busyt"></span></span>' +
        '<div class="k2-earn"><div><span class="k2-sub" data-k2-l="Earned today">Earned today</span><b><span class="k2-money" id="k2-amt">ETB 0</span></b></div>' +
        '<button type="button" class="k2-link" id="k2-goal"><span data-k2-l="Change goal">Change goal</span>' + ic('right') + '</button></div>' +
        '<div class="k2-bar" id="k2-bar" role="progressbar" aria-valuemin="0" aria-valuemax="100" aria-valuenow="0"><i></i></div><div class="k2-sub" id="k2-pct"></div>' +
        '<div class="k2-kpis"><div><span class="k2-sub" data-k2-l="Deliveries">Deliveries</span><b id="k2-dl">-</b></div><div><span class="k2-sub" data-k2-l="Online">Online</span><b id="k2-hr">-</b></div>' +
        '<div><span class="k2-sub" data-k2-l="Streak">Streak</span><b id="k2-st">-</b></div></div>' +
        '<p class="k2-err" id="k2-err" role="alert" hidden><span data-k2-l="Could not load your numbers.">Could not load your numbers.</span> <button type="button" class="k2-link" id="k2-retry" data-k2-l="Try again">Try again</button></p>' +
        '<button type="button" class="k2-gold" id="k2-go">' + ic('bolt') + '<span data-k2-l="Go online">Go online</span></button>';
      g.parentNode.insertBefore(h, g.nextSibling);
      $('k2-goal').addEventListener('click', function () { var b = q('.earn-card .ch-edit'); if (b) b.click(); });
      $('k2-retry').addEventListener('click', loadHome);
      $('k2-go').addEventListener('click', function () {
        if (busy) return; busy = true; var b = $('k2-go'); b.disabled = true;
        try { if (typeof courierGoOnline === 'function') courierGoOnline(); } catch (e) { /* the bundle shows its own message */ }
        setTimeout(function () { busy = false; b.disabled = false; }, 8000);
      });
    }
    return h;
  }
  function paint() {
    var h = home(); if (!h) return;
    var g = goal(), t = D ? D.earned : 0, pct = Math.max(0, Math.min(100, Math.round(t / g * 100)));
    $('k2-amt').textContent = 'ETB ' + money(t);
    var bar = $('k2-bar'); bar.setAttribute('aria-valuenow', String(pct)); bar.firstChild.style.width = pct + '%';
    $('k2-pct').textContent = state === 'ok' && t >= g ? T('Daily goal reached. Great work.') : (lang() === 'am' ? '\u12a8\u12d5\u1208\u1271 \u130d\u1265 \u1265\u122d ' + money(g) + ' \u12cd\u1235\u1325 ' + pct + '%' : pct + '% of your ETB ' + money(g) + ' goal');
    $('k2-dl').textContent = D ? String(D.deliveries) : '-';
    $('k2-hr').textContent = D ? hoursText(D.hours) : '-';
    var n = D ? D.streak : 0; $('k2-st').textContent = D ? (lang() === 'am' ? n + ' \u1240\u1295' : n + (n === 1 ? ' day' : ' days')) : '-';
    $('k2-err').hidden = state !== 'error'; h.setAttribute('aria-busy', state === 'loading' ? 'true' : 'false'); h.setAttribute('data-state', state);
    labels();
  }
  /* "Busy now: <area>": the busiest area from the existing hot-areas data (courier_get_demand); nothing shown when it is quiet */
  function busyNow() {
    api('courier_get_demand').then(function (r) {
      var a = (r && r.success && r.data && r.data.areas && r.data.areas[0]) || null, el = $('k2-busy'), t = $('k2-busyt'); if (!el || !t) return;
      if (a && a.area && (a.level === 'high' || a.level === 'med') && (+a.requests || 0) > 0) { t.textContent = T('Busy now') + ': ' + a.area; el.hidden = false; } else { el.hidden = true; }
    }).catch(function () { var el = $('k2-busy'); if (el) el.hidden = true; });
  }
  var waitApi = 0;
  function loadHome() {
    if (typeof apiGet !== 'function' && waitApi++ < 80) { setTimeout(loadHome, 250); return; }   /* the app code loads a moment after the page */
    if (state !== 'ok') { state = 'loading'; paint(); }
    busyNow();
    Promise.all([api('courier_earnings_summary'), api('courier_get_kpi_summary', { period: 'today' }).catch(function () { return null; })]).then(function (r) {
      var e = r[0], k = r[1];
      if (!(e && e.success && e.data && e.data.today)) throw new Error('bad');
      D = { earned: +e.data.today.earned || 0, deliveries: +e.data.today.deliveries || 0, streak: +e.data.streak_days || 0, hours: (k && k.success && k.data) ? +k.data.online_hours || 0 : 0 };
      try { localStorage.setItem('etel_k2_home', JSON.stringify(D)); } catch (x) { /* not remembered */ }
      state = 'ok'; paint();
    }).catch(function () {
      if (!D) { try { D = JSON.parse(localStorage.getItem('etel_k2_home') || 'null'); } catch (x) { D = null; } }   /* last known numbers while there is no signal */
      state = 'error'; paint();
    });
  }

  /* ---------------- JOBS (online) ---------------- */
  var FILTERS = [['all', 'All'], ['shop', 'Shop orders'], ['pkg', 'Packages'], ['best', 'Best pay']], flt = 'all', LIST = [];
  function head() {
    var j = $('jobs'); if (!j) return null;
    var h = $('k2-head');
    if (!h) {
      h = document.createElement('div'); h.id = 'k2-head';
      h.innerHTML = '<div class="k2-row"><h2 id="k2-title" role="status">' + T('Looking for jobs...') + '</h2><span class="k2-sp"></span><button type="button" class="k2-link" id="k2-refresh">' + ic('refresh') + '<span data-k2-l="Refresh">Refresh</span></button></div>' +
        '<div class="k2-chips" role="group" aria-label="' + T('Filter jobs') + '" id="k2-chips">' + FILTERS.map(function (f) { return '<button type="button" class="k2-chip" data-f="' + f[0] + '" aria-pressed="' + (f[0] === flt) + '" data-k2-l="' + f[1] + '">' + f[1] + '</button>'; }).join('') + '</div>' +
        '<p class="k2-none" id="k2-none" hidden data-k2-l="No jobs in this group">No jobs in this group</p>';
      j.insertBefore(h, j.firstChild);
      $('k2-refresh').addEventListener('click', function () { var tt = $('k2-title'); if (tt) tt.textContent = T('Looking for jobs...'); if (typeof loadAvailableJobs === 'function') loadAvailableJobs(); });
      $('k2-chips').addEventListener('click', function (e) { var b = e.target.closest && e.target.closest('button[data-f]'); if (b) { flt = b.getAttribute('data-f'); apply(); } });
    }
    return h;
  }
  function kmOf(o) { var d = null; try { d = typeof jobDistanceKm === 'function' ? jobDistanceKm(o) : null; } catch (e) { d = null; } return d; }
  function cashy(o) { return String(o.payment_method || '').toLowerCase() === 'cash'; }
  function build(list) {
    LIST = list || []; head();
    var box = $('jobs-content'); if (!box) return;
    var by = {}; LIST.forEach(function (o) { by[o.order_code] = o; });
    var cards = box.querySelectorAll(':scope > .job-card');
    for (var i = 0; i < cards.length; i++) {
      var card = cards[i], c = card.querySelector('.job-id, .pk7-code'), o = c ? by[(c.textContent || '').trim()] : null; if (!o) continue;
      var pkg = o.order_kind === 'package', d = kmOf(o), fee = parseFloat(o.delivery_fee != null ? o.delivery_fee : 0) || 0;
      var from = (pkg ? o.pickup_address : '') || o.sg_business_name || o.from_zone || '-', to = o.to_zone || o.recipient_address || '-';
      var sub = pkg ? T('Package') + (o.pkg_size ? ' \u00b7 ' + esc(o.pkg_size) : '') + (cashy(o) ? ' \u00b7 ' + T('collect cash') : '') : T('Shop order') + ' \u00b7 ' + (cashy(o) ? T('cash') : T('paid by app'));
      var item = document.createElement('div'); item.className = 'k2-item'; item.setAttribute('data-kind', pkg ? 'pkg' : 'shop'); item.setAttribute('data-fee', String(fee));
      var row = document.createElement('button'); row.type = 'button'; row.className = 'k2-job'; row.setAttribute('aria-expanded', 'false');
      row.innerHTML = '<span class="k2-ico">' + ic(pkg ? 'package' : 'store') + '</span><span class="k2-vm"><b>' + esc(from) + ' &rarr; ' + esc(to) + '</b><span>' + sub + '</span></span>' +
        '<span class="k2-vp"><b class="k2-money">ETB ' + money(fee) + '</b><span>' + (d !== null && d !== undefined ? (Math.round(d * 10) / 10).toFixed(1) + ' km' : '') + '</span></span>';
      row.addEventListener('click', (function (it, r) { return function () { var on = !it.classList.contains('open'); it.classList.toggle('open', on); r.setAttribute('aria-expanded', on ? 'true' : 'false'); }; })(item, row));
      box.insertBefore(item, card); item.appendChild(row); item.appendChild(card);
    }
    apply();
  }
  function apply() {
    var items = document.querySelectorAll('#jobs-content .k2-item'), n = 0, i, it, show;
    for (i = 0; i < items.length; i++) {
      it = items[i]; show = flt === 'all' || flt === 'best' || it.getAttribute('data-kind') === flt;
      it.hidden = !show; if (show) n++;
      it.style.order = flt === 'best' ? String(-Math.round(parseFloat(it.getAttribute('data-fee')) * 100)) : '0';
    }
    var chips = document.querySelectorAll('#k2-chips button');
    for (i = 0; i < chips.length; i++) chips[i].setAttribute('aria-pressed', chips[i].getAttribute('data-f') === flt ? 'true' : 'false');
    var t = $('k2-title'), none = $('k2-none'), box = $('jobs-content');
    var empty = !!box && /No jobs available/i.test(box.textContent || '');
    if (t) t.textContent = !items.length ? T(empty ? 'No jobs near you right now' : 'Looking for jobs...') : (lang() === 'am' ? '\u1260\u12a0\u1245\u122b\u1262\u12eb\u12ce ' + n + ' \u1235\u122b\u12ce\u127d' : n + (n === 1 ? ' job near you' : ' jobs near you'));
    if (none) none.hidden = !(items.length && n === 0);
    if (box) box.setAttribute('data-k2-count', String(items.length));
  }
  function catchUp() {
    /* jobs drawn before this file wrapped renderJobs: build the rows from the bundle's own list */
    var box = $('jobs-content'), l = null;
    if (!box || !box.querySelector(':scope > .job-card')) return;
    try { l = (typeof availableJobs !== 'undefined') ? availableJobs : null; } catch (e) { l = null; }
    if (l && l.length) build(l);
  }
  function wrap() {
    var f = window.renderJobs;
    if (typeof f !== 'function' || f.__k2) return;
    var w = function (list) { var r = f.apply(this, arguments); try { build(list); } catch (e) { /* the old cards stay usable */ } return r; };
    w.__k2 = true; window.renderJobs = w;
  }

  function labels() {
    var l = document.querySelectorAll('[data-k2-l]');
    for (var i = 0; i < l.length; i++) { var k = l[i].getAttribute('data-k2-l'), v = T(k); if (l[i].textContent !== v) l[i].textContent = v; }
    var t = $('k2-chips'); if (t) t.setAttribute('aria-label', T('Filter jobs'));
  }
  function init() {
    document.documentElement.setAttribute('data-k2', '1');
    var tries = 0, wait = setInterval(function () {
      home(); head(); wrap();
      if (($('k2-home') && $('k2-head') && typeof window.renderJobs === 'function' && window.renderJobs.__k2) || ++tries > 80) { clearInterval(wait); loadHome(); paint(); apply(); }
    }, 250);
    setInterval(function () { wrap(); home(); head(); labels(); if (!online() && !document.hidden) loadHome(); }, 60000);
    setInterval(function () { wrap(); catchUp(); labels(); }, 1500);
    var was = online();
    setInterval(function () { var n = online(); if (n !== was) { was = n; if (!n) loadHome(); } }, 800);
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
})();
