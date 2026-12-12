/* ============================================================
   ETEL Admin - Drivers (Phase 2, picture 4).
   Draws #drvp at the top of #panel-ridedrivers (same look as Orders and Rides: css/admin-ord.css + css/admin-drv.css) from admin_drivers_page.
   The side drawer (admin_driver_extra, pay reminder, suspend) is in js/admin-drv-dr.js. The old Drivers page (live map, approval and
   ID review, Add driver) keeps working, folded under "More details" inside #rdv-old (js/admin-ride-drivers.js draws into it).
   Every server value goes through esc() before it is put into HTML.
   ============================================================ */
(function () {
'use strict';
var O = window.AdminOrdP; if (!O) return;
var esc = O.esc, ic = O.ic, fmt = O.fmt, K = O.K, mask = O.mask, pill = O.pill, api = O.api, trSel = O.trSel;
var DEF = { tab: 'all', q: '', days: 7, vehicle: 'any', sort: 'new', page: 1 };
var S = { f: null, data: null, busy: false, err: '', at: 0, cols: { trips: true, owed: true, docs: true }, more: false, colsOpen: false, openId: null, detail: null, menu: false, derr: '' };
S.f = JSON.parse(JSON.stringify(DEF));
try { var sc = JSON.parse(localStorage.getItem('drvp-cols')); if (sc) S.cols = { trips: sc.trips !== false, owed: sc.owed !== false, docs: sc.docs !== false }; } catch (e) { /* private window */ }
var timer = null, seq = 0;
function panel() { return document.getElementById('panel-ridedrivers'); }
function visible() { var p = panel(); return !!p && p.style.display !== 'none' && getComputedStyle(p).display !== 'none' && !document.hidden; }
var VEH = { car: 'Car', bajaj: 'Bajaj', qute: 'Qute', moto: 'Motorcycle', motorcycle: 'Motorcycle', bike: 'Bicycle', van: 'Van', minibus: 'Minibus', sedan: 'Car' };
function vname(v) { return VEH[v] || (v ? String(v).charAt(0).toUpperCase() + String(v).slice(1) : '-'); }
function initials(n) { var w = String(n || '?').trim().split(/\s+/); return ((w[0] || '?').charAt(0) + (w.length > 1 ? w[w.length - 1].charAt(0) : '')).toUpperCase(); }
function stateOf(r) {
  if (r.state === 'pending') return [r.id_mismatch ? 'ID does not match' : 'Waiting approval', r.id_mismatch ? 'bad' : 'warn'];
  return ({ online: ['Online', 'ok'], on_trip: ['On trip', 'info'], offline: ['Offline', 'muted'], suspended: ['Suspended', 'bad'] })[r.state] || ['-', 'muted'];
}
var D = window.AdminDrvP = { S: S, stateOf: stateOf, vname: vname, initials: initials };

function build() {
  var p = panel(); if (!p) return null;
  var root = document.getElementById('drvp');
  if (root) return root;
  root = document.createElement('section');
  p.classList.add('ordp-on');
  root.id = 'drvp'; root.className = 'ordp drvp'; root.setAttribute('aria-label', 'Drivers');
  var more = document.createElement('details');
  more.className = 'ordp-more'; more.id = 'drvp-more';
  more.innerHTML = '<summary>' + ic('down') + 'More details <span>Live map, approvals, ID review and Add driver</span></summary><div class="ordp-more-body"><div id="rdv-old"></div></div>';
  var old = more.querySelector('#rdv-old');
  while (p.firstChild) old.appendChild(p.firstChild);
  p.appendChild(root); p.appendChild(more);
  var dr = document.createElement('aside');
  dr.id = 'drvp-dr'; dr.className = 'ordp-dr drvp-dr'; dr.setAttribute('role', 'dialog'); dr.setAttribute('aria-labelledby', 'drvp-dr-title'); dr.hidden = true;
  document.body.appendChild(dr);
  root.addEventListener('click', onClick); root.addEventListener('change', onChange); root.addEventListener('input', onInput);
  root.addEventListener('keydown', function (e) { if (e.key === 'Escape' && (S.more || S.colsOpen)) { S.more = false; S.colsOpen = false; paint(true); } });
  dr.addEventListener('click', function (e) { if (D.dr) D.dr.click(e); });
  return root;
}
/* press a button of the OLD page (it keeps the approval, ID review and Add driver forms) */
function oldClick(attr, val) {
  var host = document.getElementById('rdv-old'); if (!host) return false;
  var b = document.createElement('button'); b.type = 'button'; b.hidden = true; b.setAttribute(attr, val == null ? '' : val);
  host.appendChild(b); b.click(); b.remove(); return true;
}
D.oldClick = oldClick;
var debounced = null;
function onInput(e) {
  if (!e.target || e.target.id !== 'drvp-q') return;
  var v = e.target.value; clearTimeout(debounced);
  debounced = setTimeout(function () { S.f.q = v.trim(); S.f.page = 1; load(true, true); }, 300);
}
function onChange(e) {
  var t = e.target, f = S.f; if (!t) return;
  if (t.getAttribute && t.getAttribute('data-col')) { S.cols[t.getAttribute('data-col')] = t.checked; try { localStorage.setItem('drvp-cols', JSON.stringify(S.cols)); } catch (x) { /* ignore */ } paint(true); return; }
  if (t.id === 'drvp-days') f.days = parseInt(t.value, 10);
  else if (t.id === 'drvp-veh') f.vehicle = t.value;
  else if (t.id === 'drvp-sort') f.sort = t.value;
  else return;
  f.page = 1; load(true, true);
}
function onClick(e) {
  var t = e.target.closest ? e.target : null; if (!t) return;
  var b;
  if ((b = t.closest('[data-tab]'))) { S.f.tab = b.getAttribute('data-tab'); S.f.page = 1; load(true, true); return; }
  if ((b = t.closest('[data-page]'))) { S.f.page = parseInt(b.getAttribute('data-page'), 10) || 1; load(true, true); return; }
  if (t.closest('[data-more]')) { S.more = !S.more; S.colsOpen = false; paint(true); return; }
  if (t.closest('[data-cols]')) { S.colsOpen = !S.colsOpen; S.more = false; paint(true); return; }
  if (t.closest('[data-export]')) { exportCsv(t.closest('[data-export]')); return; }
  if (t.closest('[data-add]')) { var m = document.getElementById('drvp-more'); if (m) m.open = true; oldClick('data-add'); return; }
  if (t.closest('[data-retry]')) { load(true); return; }
  if (t.closest('[data-clear]')) { S.f = JSON.parse(JSON.stringify(DEF)); load(true, true); return; }
  if ((b = t.closest('[data-open]'))) { if (D.dr) D.dr.open(parseInt(b.getAttribute('data-open'), 10), b); return; }
}

function tabs(c) {
  var list = [['all', 'All'], ['online', 'Online'], ['pending', 'Waiting approval'], ['documents', 'Documents'], ['over_limit', 'Over cash limit'], ['suspended', 'Suspended']];
  return '<div class="ordp-tabs" role="tablist" aria-label="Driver status">' + list.map(function (o) {
    var on = S.f.tab === o[0];
    return '<button type="button" role="tab" class="ordp-tab' + (o[0] === 'over_limit' && c[o[0]] ? ' hot' : '') + '" data-tab="' + o[0] + '" aria-selected="' + on + '"><span>' + o[1] + '</span> <span class="num">' + fmt(c[o[0]]) + '</span></button>';
  }).join('') + '</div>';
}
function sel(id, label, opts, cur, icon) {
  return '<label class="ordp-sel">' + (icon ? ic(icon) : '') + '<select id="' + id + '" aria-label="' + esc(label) + '">' + opts.map(function (o) {
    return '<option value="' + esc(o[0]) + '"' + (String(cur) === String(o[0]) ? ' selected' : '') + '>' + esc(o[1]) + '</option>';
  }).join('') + '</select>' + ic('down', 'ordp-caret') + '</label>';
}
function tools() {
  var f = S.f, vs = [['any', 'Vehicle: any']];
  ((S.data && S.data.vehicles) || []).forEach(function (v) { vs.push([v, 'Vehicle: ' + vname(v)]); });
  var h = '<div class="ordp-tools"><label class="ordp-search">' + ic('search') + '<input id="drvp-q" type="search" value="' + esc(f.q) + '" placeholder="Search name, phone or plate" aria-label="Search name, phone or plate" autocomplete="off"></label>' +
    sel('drvp-days', 'Trips period', [[1, 'Today'], [7, 'Last 7 days'], [30, 'Last 30 days'], [0, 'All time']], f.days, 'calendar') + sel('drvp-veh', 'Vehicle', vs, f.vehicle) + '</div>';
  var nf = f.sort !== 'new' ? 1 : 0;
  h += '<div class="ordp-tools2"><button type="button" class="ordp-btn quiet" data-more aria-expanded="' + S.more + '">' + ic('filter') + 'More filters' + (nf ? ' <span class="ordp-badge num">' + nf + '</span>' : '') + '</button>' +
    '<span class="ordp-grow"></span><button type="button" class="ordp-btn main" data-add>' + ic('plus') + 'Add driver</button>' +
    '<span class="ordp-pop"><button type="button" class="ordp-btn" data-cols aria-expanded="' + !!S.colsOpen + '" aria-haspopup="true">' + ic('columns') + 'Columns</button>' +
    (S.colsOpen ? '<div class="ordp-popbox" role="group" aria-label="Columns">' + [['trips', 'Trips'], ['owed', 'Owed to Etel'], ['docs', 'Documents']].map(function (c) {
      return '<label class="ordp-chk"><input type="checkbox" data-col="' + c[0] + '"' + (S.cols[c[0]] ? ' checked' : '') + '><span>' + c[1] + '</span></label>';
    }).join('') + '</div>' : '') + '</span><button type="button" class="ordp-btn" data-export>' + ic('download') + 'Export CSV</button></div>';
  if (S.more) {
    h += '<div class="ordp-morebox">' + sel('drvp-sort', 'Sort', [['new', 'Sort: latest seen'], ['owed_desc', 'Sort: owes most'], ['trips_desc', 'Sort: most trips']], f.sort) +
      '<button type="button" class="ordp-link" data-clear>Clear all filters</button></div>';
  }
  return h;
}
function owedCell(r) {
  var lim = r.limit || 0, w = lim > 0 ? Math.min(100, Math.round(r.owed / lim * 100)) : (r.owed > 0 ? 100 : 0);
  var tone = r.over ? 'bad' : (lim > 0 && r.owed / lim >= 0.7 ? 'warn' : 'ok');
  return '<div class="drvp-owed"><span class="drvp-bar" aria-hidden="true"><i class="' + tone + '" style="width:' + (r.owed > 0 ? Math.max(4, w) : 0) + '%"></i></span><b class="num">' + fmt(r.owed, 2) + '</b>' +
    (r.over ? pill('Cash paused', 'bad') : '') + '</div>';
}
function row(r) {
  var st = stateOf(r), on = S.openId === r.id, c = S.cols;
  return '<tr class="' + (on ? 'on' : '') + '" data-open="' + r.id + '"><td><div class="drvp-who"><span class="drvp-av" aria-hidden="true">' + esc(initials(r.name)) + '</span><div><button type="button" class="ordp-code" data-open="' + r.id + '" aria-label="Open driver ' + esc(r.name) + '"' + (on ? ' aria-current="true"' : '') + '>' + esc(r.name || '-') + '</button>' +
    '<small>' + esc(vname(r.vehicle)) + (r.plate ? ' · ' + esc(r.plate) : '') + '</small></div></div></td>' +
    '<td>' + pill(st[0], st[1]) + '</td>' +
    (c.trips ? '<td class="r num"><b>' + fmt(r.trips) + '</b></td>' : '') +
    (c.owed ? '<td>' + owedCell(r) + '</td>' : '') +
    (c.docs ? '<td>' + (r.docs_due ? pill('Check papers', 'warn') : '<span class="ordp-dim">OK</span>') + '</td>' : '') + '</tr>';
}
function pager(d) {
  var n = d.pages, p = d.page, list = [];
  for (var i = 1; i <= n; i++) if (i === 1 || i === n || Math.abs(i - p) <= 1) list.push(i);
  var out = [], prev = 0;
  list.forEach(function (i) { if (prev && i - prev > 1) out.push('<span class="ordp-gap">...</span>'); out.push('<button type="button" class="ordp-pg" data-page="' + i + '"' + (i === p ? ' aria-current="page"' : '') + ' aria-label="Page ' + i + '">' + i + '</button>'); prev = i; });
  var from = d.total ? (p - 1) * d.per + 1 : 0, to = Math.min(d.total, p * d.per);
  return '<div class="ordp-foot"><span>Showing <span class="num">' + from + '-' + to + '</span> of <span class="num">' + fmt(d.total) + '</span></span>' +
    '<nav class="ordp-pager" aria-label="Pages"><button type="button" class="ordp-pg" data-page="' + Math.max(1, p - 1) + '" aria-label="Previous page"' + (p <= 1 ? ' disabled' : '') + '>' + ic('left') + '</button>' + out.join('') +
    '<button type="button" class="ordp-pg" data-page="' + Math.min(n, p + 1) + '" aria-label="Next page"' + (p >= n ? ' disabled' : '') + '>' + ic('right') + '</button></nav></div>';
}
function table(d) {
  var c = S.cols;
  var h = '<div class="ordp-card"><div class="ordp-tw"><table class="ordp-t"><thead><tr><th scope="col">Driver</th><th scope="col">Status</th>' + (c.trips ? '<th scope="col" class="r">Trips</th>' : '') +
    (c.owed ? '<th scope="col">Owed to Etel' + (d.limit ? ' (limit ' + fmt(d.limit) + ')' : '') + '</th>' : '') + (c.docs ? '<th scope="col">Documents</th>' : '') + '</tr></thead><tbody>';
  if (!d.rows.length) {
    var any = S.f.q || S.f.tab !== 'all' || S.f.vehicle !== 'any' || S.f.sort !== 'new';
    h += '<tr><td colspan="5" class="ordp-empty">' + ic('idcard') + '<b>No drivers here</b><span>' + (any ? 'Nothing matches these filters.' : 'Drivers will appear when they register.') + '</span>' +
      (any ? '<button type="button" class="ordp-btn" data-clear>Clear all filters</button>' : '') + '</td></tr>';
  } else h += d.rows.map(row).join('');
  return h + '</tbody></table></div>' + pager(d) + '</div>';
}
function paint() {
  var root = build(); if (!root) return;
  var focusQ = document.activeElement && document.activeElement.id === 'drvp-q', pos = focusQ ? document.activeElement.selectionStart : 0;
  var d = S.data, h = tabs(d ? d.counts : { all: 0, online: 0, pending: 0, documents: 0, over_limit: 0, suspended: 0 }) + tools();
  if (!navigator.onLine) h += '<div class="ordp-msg" role="status">' + ic('signal') + '<span>You are offline. These are the last drivers we had.</span></div>';
  if (S.err && !d) h += '<div class="ordp-msg bad" role="alert">' + ic('alert') + '<span>' + esc(S.err) + '</span><button type="button" class="ordp-btn" data-retry>Try again</button></div>';
  else if (!d) { var sk = ''; for (var i = 0; i < 8; i++) sk += '<div class="ordp-skel"></div>'; h += '<div class="ordp-card" aria-busy="true"><div class="ordp-skels">' + sk + '</div></div>'; }
  else {
    if (S.err) h += '<div class="ordp-msg" role="status">' + ic('alert') + '<span>' + esc(S.err) + ' Showing the last drivers.</span><button type="button" class="ordp-btn" data-retry>Try again</button></div>';
    h += table(d);
  }
  root.innerHTML = h;
  trSel(root, 'drvp-probe');
  if (focusQ) { var q = document.getElementById('drvp-q'); if (q) { q.focus(); try { q.setSelectionRange(pos, pos); } catch (e) { /* ignore */ } } }
}
function params() { var f = S.f; return { tab: f.tab, q: f.q, days: f.days, vehicle: f.vehicle, sort: f.sort }; }
function load(now, resetView) {
  if (!panel()) return;
  if (S.busy && !now) return;
  S.busy = true; var my = ++seq, p = params(); p.page = S.f.page; p.per = 10;
  api('admin_drivers_page', p).then(function (r) {
    if (my !== seq) return;
    S.busy = false;
    if (r.ok && r.data) { S.data = r.data; S.f.page = r.data.page; S.err = ''; S.at = Date.now(); } else S.err = r.msg || 'Could not load the drivers.';
    paint();
  }, function () { if (my !== seq) return; S.busy = false; S.err = 'Could not reach the server.'; paint(); });
  if (resetView || !S.data) paint();
}
function csvCell(v) {
  v = String(v == null ? '' : v);
  if (/^[=@\t\r]/.test(v) || (/^[+\-]/.test(v) && !/^[+\-]?\d[\d .]*$/.test(v))) v = "'" + v;
  return /[",\n\r]/.test(v) ? '"' + v.replace(/"/g, '""') + '"' : v;
}
function exportCsv(btn) {
  btn.disabled = true;
  var p = params(); p.export = 1;
  api('admin_drivers_page', p).then(function (r) {
    btn.disabled = false;
    if (!r.ok || !r.data) { if (K()) K().toast(r.msg || 'Could not export.', true); return; }
    var lines = [['Driver', 'Phone', 'Vehicle', 'Plate', 'Status', 'Trips', 'Owed ETB', 'Papers to check', 'Rating', 'Since'].join(',')];
    r.data.rows.forEach(function (o) {
      lines.push([o.name, o.phone, vname(o.vehicle), o.plate, stateOf(o)[0], o.trips, o.owed.toFixed(2), o.docs_due ? 'yes' : 'no', o.rating || '', String(o.since || '').slice(0, 10)].map(csvCell).join(','));
    });
    var a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob(['﻿' + lines.join('\r\n')], { type: 'text/csv;charset=utf-8' })); a.download = 'drivers-' + (r.data.generated_at || '').slice(0, 10) + '.csv';
    document.body.appendChild(a); a.click();
    setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 500);
    if (K()) K().toast('Exported ' + r.data.rows.length + ' drivers');
  }, function () { btn.disabled = false; });
}
document.addEventListener('admin:filter', function (e) {
  var d = e.detail || {}; if (d.page !== 'ridedrivers') return;
  S.f = JSON.parse(JSON.stringify(DEF));
  var fl = d.filter === 'over_limit' || d.filter === 'documents' || d.filter === 'pending' || d.filter === 'online' || d.filter === 'suspended' ? d.filter : '';
  if (fl) S.f.tab = fl;
  if (S.openId && D.dr) D.dr.close();
  S.data = null;
});
D.load = load; D.paint = paint; D.build = build; D.api = api;
function tick() { if (visible() && !S.openId && Date.now() - S.at > 30000) load(); }
function install() {
  if (!panel()) return;
  build();
  var orig = window.switchPage;
  if (typeof orig === 'function' && !orig._drvp) {
    var wrapped = function (page) { var r = orig.apply(this, arguments); if (page === 'ridedrivers') load(true); else if (S.openId && D.dr) D.dr.close(); return r; };
    wrapped._drvp = true; window.switchPage = wrapped;
  }
  window.addEventListener('online', function () { if (visible()) load(true); });
  window.addEventListener('offline', function () { if (S.data) paint(); });
  document.addEventListener('visibilitychange', function () { if (visible()) tick(); });
  if (!timer) timer = setInterval(tick, 15000);
  if (visible()) load(true); else paint();
}
window.AdminDrivers = { reload: function () { load(true); }, open: function (id) { if (D.dr) D.dr.open(id); } };
if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', install); else install();
})();
