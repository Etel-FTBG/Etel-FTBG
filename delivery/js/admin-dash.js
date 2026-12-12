/* ============================================================
   ETEL Admin - Dashboard (Phase 2, picture 1).
   Draws #dsh at the top of #panel-dashboard (css/admin-dash.css) from admin_dashboard (api/lib/admin_dashboard.php)
   and admin_system_health. The old dashboard parts (system tests, platform pulse, charts,
   "needs your attention") stay, folded under "More details", so no action is lost.
   Read only: this file only asks for numbers.
   ============================================================ */
(function () {
'use strict';

var SPRITE = 'img/etel-icons.svg#i-';
var S = { days: 1, scope: null, picked: false, data: null, health: null, busy: false, err: '', at: 0 };
var timer = null;

function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
function ic(n, cls) { return '<svg class="e-ic' + (cls ? ' ' + cls : '') + '" aria-hidden="true"><use href="' + SPRITE + esc(n) + '"/></svg>'; }
function fmt(n, dec) { return Number(n || 0).toLocaleString('en-US', { minimumFractionDigits: dec || 0, maximumFractionDigits: dec || 0 }); }
function panel() { return document.getElementById('panel-dashboard'); }
function visible() { var p = panel(); return !!p && p.style.display !== 'none' && getComputedStyle(p).display !== 'none' && !document.hidden; }

/* the workspace picks the first view: Delivery -> delivery numbers, Ride -> ride numbers, else all */
function defaultScope() {
  var ws = window.AdminWS && window.AdminWS.current ? window.AdminWS.current() : '';
  return ws === 'delivery' ? 'orders' : (ws === 'ride' ? 'rides' : 'all');
}

function go(page, filter) {
  if (filter && window.AdminNav && window.AdminNav.go) { window.AdminNav.go(page, filter, '7d'); return; }
  var el = document.querySelector('.sidebar .nav-item[data-page="' + page + '"]');
  if (typeof window.switchPage === 'function') window.switchPage(page, el);
}

/* ---------- building the page once ---------- */
function build() {
  var p = panel(); if (!p) return null;
  var root = document.getElementById('dsh');
  if (root) return root;
  root = document.createElement('section');
  p.classList.add('dsh-on');
  root.id = 'dsh'; root.className = 'dsh'; root.setAttribute('aria-label', 'Dashboard');
  // fold the old parts (everything already in the panel) under "More details"
  var more = document.createElement('details');
  more.className = 'dsh-more'; more.id = 'dsh-more';
  more.innerHTML = '<summary>' + ic('down') + 'More details <span>System tests, platform pulse and charts</span></summary><div class="dsh-more-body"></div>';
  var body = more.querySelector('.dsh-more-body');
  while (p.firstChild) body.appendChild(p.firstChild);
  // js/admin-home.js puts its "needs your attention" box at the top of the panel; give it a place down here instead
  if (!document.getElementById('home-attention')) { var ha = document.createElement('div'); ha.id = 'home-attention'; body.insertBefore(ha, body.firstChild); }
  p.appendChild(root);
  p.appendChild(more);
  // charts drawn while folded have no size; ask them to size again when opened
  more.addEventListener('toggle', function () { if (more.open) window.dispatchEvent(new Event('resize')); });
  root.addEventListener('click', onClick);
  root.addEventListener('change', function (e) {
    if (e.target && e.target.id === 'dsh-period') { S.days = parseInt(e.target.value, 10) || 1; load(true); }
  });
  return root;
}

function onClick(e) {
  var t = e.target.closest ? e.target : null; if (!t) return;
  var seg = t.closest('[data-scope]');
  if (seg) { S.scope = seg.getAttribute('data-scope'); S.picked = true; load(true); return; }
  var g = t.closest('[data-go]');
  if (g) { go(g.getAttribute('data-go'), g.getAttribute('data-filter') || ''); return; }
  if (t.closest('[data-retry]')) load(true);
}

/* ---------- pieces ---------- */
var PERIOD = { 1: 'yesterday', 7: 'the 7 days before', 30: 'the 30 days before' };

function delta(now, prev, lowerIsBetter, unit) {
  if (now == null || prev == null) return '<div class="dsh-kpi-d">&nbsp;</div>';
  var vs = ' <span>vs ' + PERIOD[S.days] + '</span>';
  if (unit === 'min') {
    var dm = Math.round((now - prev) * 10) / 10;
    if (!prev || dm === 0) return '<div class="dsh-kpi-d"><span>Same as ' + PERIOD[S.days] + '</span></div>';
    var goodM = lowerIsBetter ? dm < 0 : dm > 0;
    return '<div class="dsh-kpi-d"><span class="' + (dm > 0 ? 'up' : 'down') + ' ' + (goodM ? 'good' : 'bad') + '">' + ic(dm > 0 ? 'up-right' : 'down-right') + '<span class="num">' + fmt(Math.abs(dm), 1) + ' min</span></span>' + vs + '</div>';
  }
  if (!prev) return '<div class="dsh-kpi-d"><span>' + (now ? 'New' : 'Same as ' + PERIOD[S.days]) + '</span></div>';
  var pct = Math.round((now - prev) / prev * 100);
  if (pct === 0) return '<div class="dsh-kpi-d"><span>Same as ' + PERIOD[S.days] + '</span></div>';
  var good = lowerIsBetter ? pct < 0 : pct > 0;
  return '<div class="dsh-kpi-d"><span class="' + (pct > 0 ? 'up' : 'down') + ' ' + (good ? 'good' : 'bad') + '">' + ic(pct > 0 ? 'up-right' : 'down-right') + '<span class="num">' + Math.abs(pct) + '%</span></span>' + vs + '</div>';
}

function card(icon, label, value, extra, cls) {
  return '<div class="dsh-kpi' + (cls ? ' ' + cls : '') + '"><div class="dsh-kpi-h">' + ic(icon) + '<span>' + label + '</span></div>' +
    '<div class="dsh-kpi-v num">' + value + '</div>' + (extra || '') + '</div>';
}
function money(v) { return '<small>ETB</small><b>' + fmt(v) + '</b>'; }

function kpis(k) {
  var h = '';
  if (k.trips_completed) h += card('car', 'Trips completed', fmt(k.trips_completed.now), delta(k.trips_completed.now, k.trips_completed.prev));
  if (k.orders_delivered) h += card('package', 'Orders delivered', fmt(k.orders_delivered.now), delta(k.orders_delivered.now, k.orders_delivered.prev));
  if (k.bookings_value) h += card('chart', 'Bookings value', money(k.bookings_value.now), delta(k.bookings_value.now, k.bookings_value.prev), 'money');
  if (k.etel_earnings) h += card('wallet', 'Etel earnings', money(k.etel_earnings.now), delta(k.etel_earnings.now, k.etel_earnings.prev), 'money');
  if (k.cash_to_collect) h += card('cash', 'Cash to collect', money(k.cash_to_collect.now), '<div class="dsh-kpi-d"><span>Drivers owe Etel now</span></div>', 'money');
  if (k.drivers) h += card('idcard', 'Drivers online', fmt(k.drivers.online) + '<small>/ ' + fmt(k.drivers.total) + '</small>', '');
  if (k.couriers) h += card('bike', 'Couriers online', fmt(k.couriers.online) + '<small>/ ' + fmt(k.couriers.total) + '</small>', '');
  if (k.pickup_min) h += card('clock', 'Average pickup time', (k.pickup_min.now == null ? '-' : fmt(k.pickup_min.now, 1) + '<small>min</small>'), delta(k.pickup_min.now, k.pickup_min.prev, true, 'min'));
  return h;
}

var ACT_ICON = { sos: 'sos', payments: 'receipt', over_limit: 'cash', documents: 'file', late_orders: 'clock', shops: 'store' };
function actions(list) {
  var shown = list.filter(function (a) { return a.count !== null && a.count !== undefined; });
  var urgent = 0; shown.forEach(function (a) { if (a.tone === 'red') urgent += a.count; });
  var h = '<div class="dsh-card" id="dsh-action"><div class="dsh-card-h"><h3>Needs your action</h3>' +
    (urgent > 0 ? '<span class="dsh-pill bad"><span class="num">' + urgent + '</span> urgent</span>' : '<span class="dsh-pill ok">All calm</span>') + '</div>';
  if (!shown.length) return h + '<div class="dsh-empty">Nothing here for your role.</div></div>';
  h += '<ul class="dsh-rows">' + shown.map(function (a) {
    return '<li class="dsh-row' + (a.count ? '' : ' zero') + '"><span class="dsh-ico ' + (a.count ? esc(a.tone) : '') + '">' + ic(ACT_ICON[a.key] || 'alert') + '</span>' +
      '<span class="dsh-tx"><b>' + esc(a.label) + '</b><span>' + esc(a.detail) + '</span></span>' +
      '<span class="dsh-count num">' + fmt(a.count) + '</span>' +
      '<button type="button" class="dsh-open" data-go="' + esc(a.page) + '" data-filter="' + esc(a.filter || '') + '" aria-label="Open: ' + esc(a.label) + '">Open</button></li>';
  }).join('') + '</ul></div>';
  return h;
}

var LIVE = {
  ride: { searching: ['Searching', 'warn'], accepted: ['Driver coming', 'info'], arrived: ['Arrived', 'info'], in_progress: ['On trip', 'info'] },
  order: { pending: ['Waiting', 'warn'], assigned: ['Courier going', 'info'], picked_up: ['Picked up', 'info'], in_transit: ['On the way', 'info'] }
};
function live(lv) {
  var h = '<div class="dsh-card" id="dsh-live"><div class="dsh-card-h"><h3>Live now</h3><span class="dsh-pill ' + (lv.active ? 'ok' : 'muted') + '"><span class="num">' + fmt(lv.active) + '</span> active</span>' +
    '<button type="button" class="dsh-link" data-go="liveops">Live map</button></div>';
  if (!lv.items || !lv.items.length) return h + '<div class="dsh-empty">Nothing is moving right now.</div></div>';
  return h + '<ul class="dsh-rows">' + lv.items.map(function (i) {
    var st = (LIVE[i.kind] || {})[i.status] || [i.status, 'muted'];
    var veh = i.vehicle ? i.vehicle.charAt(0).toUpperCase() + i.vehicle.slice(1) + ' - ' : '';
    return '<li class="dsh-row"><span class="dsh-ico">' + ic(i.kind === 'ride' ? 'car' : 'package') + '</span>' +
      '<span class="dsh-tx"><b>' + esc(veh + i.title).replace(/ -&gt; /g, ' \u2192 ') + '</b><span>' + esc(i.sub || (i.kind === 'ride' ? 'No driver yet' : 'No courier yet')) + '</span></span>' +
      '<span class="dsh-pill ' + st[1] + '">' + esc(st[0]) + '</span></li>';
  }).join('') + '</ul></div>';
}

var H_PILL = { ok: ['OK', 'ok'], info: ['Info', 'info'], warn: ['Check', 'warn'], bad: ['Problem', 'bad'] };
function health(hl) {
  var h = '<div class="dsh-card dsh-health" id="dsh-health"><div class="dsh-card-h"><h3>System health</h3>';
  if (!hl) return h + '</div><div class="dsh-empty">Loading...</div></div>';
  if (hl.error) return h + '</div><div class="dsh-empty">' + esc(hl.error) + '</div></div>';
  var o = hl.overall === 'bad' ? ['Needs you', 'bad'] : (hl.overall === 'warn' ? ['Check', 'warn'] : ['All good', 'ok']);
  h += '<span class="dsh-pill ' + o[1] + '">' + o[0] + '</span></div>';
  var rank = { bad: 0, warn: 1, ok: 2, info: 3 };
  var list = (hl.checks || []).slice().sort(function (a, b) { return (rank[a.status] || 3) - (rank[b.status] || 3); }).slice(0, 5);
  return h + '<ul class="dsh-rows">' + list.map(function (c) {
    var p = H_PILL[c.status] || H_PILL.info;
    return '<li class="dsh-row" title="' + esc(c.detail) + '"><span class="dsh-tx"><b>' + esc(c.name) + '</b></span><span class="dsh-pill ' + p[1] + '">' + p[0] + '</span></li>';
  }).join('') + '</ul></div>';
}

function chart(rows, scope) {
  var showT = scope.rides, showO = scope.orders;
  var max = 0; rows.forEach(function (r) { max = Math.max(max, showT ? r.trips : 0, showO ? r.orders : 0); });
  var step = max <= 4 ? 1 : Math.ceil(max / 4 / 5) * 5, top = Math.max(4, step * 4);
  var W = 640, H = 240, L = 32, B = 24, T = 8, ih = H - B - T, iw = W - L, slot = iw / rows.length;
  var n = (showT ? 1 : 0) + (showO ? 1 : 0) || 1, bw = Math.min(16, slot * 0.7 / n);
  var s = '<svg viewBox="0 0 ' + W + ' ' + H + '" preserveAspectRatio="none" role="img" aria-label="Trips and orders per day, last 14 days">';
  for (var g = 0; g <= 4; g++) {
    var y = T + ih - ih * g / 4;
    s += '<line class="gl" x1="' + L + '" x2="' + W + '" y1="' + y + '" y2="' + y + '"/><text class="ax" x="' + (L - 8) + '" y="' + (y + 4) + '" text-anchor="end">' + (top * g / 4) + '</text>';
  }
  rows.forEach(function (r, i) {
    var x0 = L + slot * i + (slot - bw * n - 2 * (n - 1)) / 2, j = 0;
    var bar = function (v, cls, name) {
      var bh = ih * v / top, x = x0 + j * (bw + 2); j++;
      return '<rect class="' + cls + '" x="' + x.toFixed(1) + '" y="' + (T + ih - bh).toFixed(1) + '" width="' + bw.toFixed(1) + '" height="' + Math.max(bh, 0).toFixed(1) + '" rx="3"><title>' + r.day + ': ' + v + ' ' + name + '</title></rect>';
    };
    if (showT) s += bar(r.trips, 'c-trips', 'trips');
    if (showO) s += bar(r.orders, 'c-orders', 'orders');
    if (i % 2 === 0) {
      var d = new Date(r.day + 'T12:00:00');
      s += '<text class="ax" x="' + (L + slot * i + slot / 2).toFixed(1) + '" y="' + (H - 4) + '" text-anchor="middle">' + d.getDate() + ' ' + d.toLocaleString('en-US', { month: 'short' }) + '</text>';
    }
  });
  s += '</svg>';
  var lg = (showT ? '<span><i class="c-trips"></i>Trips</span>' : '') + (showO ? '<span><i class="c-orders"></i>Orders</span>' : '');
  var title = showT && showO ? 'Trips and orders, last 14 days' : (showT ? 'Trips, last 14 days' : 'Orders, last 14 days');
  return '<div class="dsh-card" id="dsh-chart"><div class="dsh-card-h"><h3>' + title + '</h3><button type="button" class="dsh-link" data-go="reports">Open reports</button></div>' +
    '<div class="dsh-chart"><div class="dsh-legend">' + lg + '</div>' + s + '</div></div>';
}

function top() {
  var d = new Date();
  var date = d.toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long' });
  var mins = S.at ? Math.floor((Date.now() - S.at) / 60000) : -1;
  var upd = S.err && !S.at ? 'Not updated.' : mins < 0 ? 'Loading...' : (mins === 0 ? 'Updated just now.' : 'Updated ' + mins + ' min ago.');
  var seg = [['all', 'All'], ['orders', 'Delivery'], ['rides', 'Ride']].map(function (o) {
    return '<button type="button" data-scope="' + o[0] + '" aria-pressed="' + (S.scope === o[0]) + '">' + o[1] + '</button>';
  }).join('');
  var per = [[1, 'Today'], [7, 'Last 7 days'], [30, 'Last 30 days']].map(function (o) {
    return '<option value="' + o[0] + '"' + (S.days === o[0] ? ' selected' : '') + '>' + o[1] + '</option>';
  }).join('');
  return '<div class="dsh-top"><div><p class="dsh-date">' + esc(date) + '</p><p class="dsh-sub">Live numbers for Hawassa. <span id="dsh-upd">' + upd + '</span></p></div>' +
    '<div class="dsh-tools"><div class="dsh-seg" role="group" aria-label="Show">' + seg + '</div>' +
    '<select class="dsh-period" id="dsh-period" aria-label="Period">' + per + '</select></div></div>';
}

function paint() {
  var root = build(); if (!root) return;
  var h = top();
  if (!navigator.onLine) h += '<div class="dsh-msg" role="status">' + ic('signal') + '<span>You are offline. These are the last numbers we had.</span></div>';
  if (S.err && !S.data) {
    h += '<div class="dsh-msg bad" role="alert">' + ic('alert') + '<span>' + esc(S.err) + '</span><button type="button" class="dsh-open" data-retry="1">Try again</button></div>';
    root.innerHTML = h; return;
  }
  if (!S.data) {
    var sk = ''; for (var i = 0; i < 8; i++) sk += '<div class="dsh-kpi skel"><div class="dsh-kpi-h">&nbsp;</div><div class="dsh-kpi-v">...</div></div>';
    root.innerHTML = h + '<div class="dsh-kpis" aria-busy="true">' + sk + '</div>'; return;
  }
  if (S.err) h += '<div class="dsh-msg" role="status">' + ic('alert') + '<span>' + esc(S.err) + ' Showing the last numbers.</span><button type="button" class="dsh-open" data-retry="1">Try again</button></div>';
  var d = S.data;
  h += '<div class="dsh-kpis">' + kpis(d.kpi || {}) + '</div>' +
    '<div class="dsh-cols"><div class="dsh-col">' + actions(d.action || []) + chart(d.chart || [], d.scope || { rides: true, orders: true }) + '</div>' +
    '<div class="dsh-col">' + live(d.live || { active: 0, items: [] }) + health(S.health) + '</div></div>';
  root.innerHTML = h;
}

/* ---------- loading ---------- */
function api(action, params) {
  var K = window.AdminKit;
  if (K && K.api) return K.api(action, params).then(function (r) { return { ok: K.okRes(r), data: K.data(r), msg: r && r.message }; });
  return Promise.resolve({ ok: false, msg: 'The admin tools did not load. Reload the page.' });
}

function load(now) {
  if (!panel()) return;
  if (!S.picked) S.scope = defaultScope();
  if (S.busy && !now) return;
  S.busy = true;
  if (now) { S.data = S.data && S.data._key === S.days + S.scope ? S.data : null; paint(); }
  var key = S.days + S.scope;
  api('admin_dashboard', { days: S.days, scope: S.scope }).then(function (r) {
    S.busy = false;
    if (key !== S.days + S.scope) return;
    if (r.ok && r.data) { S.data = r.data; S.data._key = key; S.err = ''; S.at = Date.now(); }
    else S.err = r.msg || 'Could not load the dashboard numbers.';
    paint();
  }, function () { S.busy = false; S.err = 'Could not reach the server.'; paint(); });
  api('admin_system_health', {}).then(function (r) {
    S.health = r.ok && r.data ? r.data : { error: r.msg || 'You cannot see system health.' };
    if (S.data) paint();
  }, function () {});
}

function tick() {
  var u = document.getElementById('dsh-upd');
  if (u && S.at) { var m = Math.floor((Date.now() - S.at) / 60000); u.textContent = m === 0 ? 'Updated just now.' : 'Updated ' + m + ' min ago.'; }
  if (visible() && Date.now() - S.at > 60000) load();
}

function install() {
  if (!panel()) return;
  build();
  var orig = window.switchPage;
  if (typeof orig === 'function' && !orig._dsh) {
    window.switchPage = function (page) { var r = orig.apply(this, arguments); if (page === 'dashboard') load(); return r; };
    window.switchPage._dsh = true;
  }
  window.addEventListener('online', function () { if (visible()) load(true); });
  window.addEventListener('offline', function () { if (S.data) paint(); });
  document.addEventListener('visibilitychange', function () { if (visible()) tick(); });
  if (!timer) timer = setInterval(tick, 20000);
  load();
}

window.AdminDashboard = { reload: function () { load(true); } };
if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', install); else install();
})();
