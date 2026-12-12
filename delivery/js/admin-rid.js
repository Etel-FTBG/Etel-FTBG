/* ============================================================
   ETEL Admin - Rides (Phase 2, picture 3).
   Draws #ridp at the top of #panel-rides (same look as Orders: css/admin-ord.css + css/admin-rid.css) from admin_rides_page.
   The side drawer (admin_ride_extra) is in js/admin-rid-dr.js. The old parts (live desk, trip board, stats, phone dispatch
   booking form) are folded, not deleted, under "More details". Every server value goes through esc() before it is put into HTML.
   ============================================================ */
(function () {
'use strict';
var O = window.AdminOrdP; if (!O) return;
var esc = O.esc, ic = O.ic, fmt = O.fmt, K = O.K, mask = O.mask, hhmm = O.hhmm, pill = O.pill, api = O.api, trSel = O.trSel;
var DEF = { tab: 'all', q: '', days: 7, vehicle: 'any', pay: 'any', driver: 'any', sort: 'new', page: 1 };
var S = { f: null, data: null, busy: false, err: '', at: 0, cols: { driver: true, quote: true, final: true }, more: false, colsOpen: false, openId: null, detail: null, menu: false, derr: '' };
S.f = JSON.parse(JSON.stringify(DEF));
try { var sc = JSON.parse(localStorage.getItem('ridp-cols')); if (sc) S.cols = { driver: sc.driver !== false, quote: sc.quote !== false, final: sc.final !== false }; } catch (e) { /* private window */ }
var timer = null, seq = 0;
function panel() { return document.getElementById('panel-rides'); }
function visible() { var p = panel(); return !!p && p.style.display !== 'none' && getComputedStyle(p).display !== 'none' && !document.hidden; }
var MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
function when(s) {
  if (!s) return '';
  var today = S.data && S.data.generated_at ? S.data.generated_at.slice(0, 10) : '', t = hhmm(s);
  return String(s).slice(0, 10) === today ? t : parseInt(String(s).slice(8, 10), 10) + ' ' + MON[parseInt(String(s).slice(5, 7), 10) - 1] + (t ? ' ' + t : '');
}
var VEH = { car: 'Car', bajaj: 'Bajaj', moto: 'Motorcycle', motorcycle: 'Motorcycle', bike: 'Bicycle', van: 'Van', minibus: 'Minibus', sedan: 'Car' };
function vname(v) { return VEH[v] || (v ? String(v).charAt(0).toUpperCase() + String(v).slice(1) : '-'); }
var PAYM = { cash: 'Cash', telebirr: 'Telebirr', abysinia: 'Abyssinia', cbe: 'CBE', wallet: 'EtelPay' };
function statusOf(r) {
  if (r.over) return ['Over quote', 'bad'];
  return ({ searching: ['Searching', 'warn'], accepted: ['Arriving', 'info'], arrived: ['Arrived', 'info'], in_progress: ['On trip', 'info'], completed: ['Completed', 'ok'], cancelled: ['Cancelled', 'muted'] })[r.status] || [String(r.status || '-').replace(/_/g, ' '), 'muted'];
}
function pct(p) { return p == null ? '' : (p > 0 ? '+' : '') + p + '%'; }
function tone(r) { return r.over ? 'bad' : (r.diff_pct != null && r.diff_pct < 0 ? 'ok' : 'muted'); }
var R = window.AdminRidP = { S: S, statusOf: statusOf, vname: vname, PAYM: PAYM, pct: pct, tone: tone };
function go() { /* keep for parity */ }

function build() {
  var p = panel(); if (!p) return null;
  var root = document.getElementById('ridp');
  if (root) return root;
  root = document.createElement('section');
  p.classList.add('ordp-on');
  root.id = 'ridp'; root.className = 'ordp ridp'; root.setAttribute('aria-label', 'Rides');
  var more = document.createElement('details');
  more.className = 'ordp-more'; more.id = 'ridp-more';
  more.innerHTML = '<summary>' + ic('down') + 'More details <span>Live desk, trip board, ride tips and phone booking</span></summary><div class="ordp-more-body"></div>';
  var body = more.querySelector('.ordp-more-body');
  while (p.firstChild) body.appendChild(p.firstChild);
  p.appendChild(root); p.appendChild(more);
  // later script (Ride tips) adds its card at the top of the panel: keep it, but fold it under "More details" too
  if (window.MutationObserver) new MutationObserver(function () {
    Array.prototype.slice.call(p.children).forEach(function (c) { if (c !== root && c !== more) body.appendChild(c); });
  }).observe(p, { childList: true });
  // a tip waiting for approval must not hide: say it on the folded bar
  if (window.MutationObserver) new MutationObserver(function () {
    var m = /\((\d+) waiting\)/.exec((body.querySelector('#rtip-card') || {}).textContent || ''), sp = more.querySelector('summary span');
    if (sp) sp.textContent = m ? m[1] + ' ride tip' + (m[1] === '1' ? '' : 's') + ' waiting for approval' : 'Live desk, trip board, ride tips and phone booking';
  }).observe(body, { childList: true, subtree: true, characterData: true });
  var dr = document.createElement('aside');
  dr.id = 'ridp-dr'; dr.className = 'ordp-dr ridp-dr'; dr.setAttribute('role', 'dialog'); dr.setAttribute('aria-labelledby', 'ridp-dr-title'); dr.hidden = true;
  document.body.appendChild(dr);
  root.addEventListener('click', onClick); root.addEventListener('change', onChange); root.addEventListener('input', onInput);
  root.addEventListener('keydown', function (e) { if (e.key === 'Escape' && (S.more || S.colsOpen)) { S.more = false; S.colsOpen = false; paint(true); } });
  dr.addEventListener('click', function (e) { if (R.dr) R.dr.click(e); });
  return root;
}
var debounced = null;
function onInput(e) {
  if (!e.target || e.target.id !== 'ridp-q') return;
  var v = e.target.value; clearTimeout(debounced);
  debounced = setTimeout(function () { S.f.q = v.trim(); S.f.page = 1; load(true, true); }, 300);
}
function onChange(e) {
  var t = e.target, f = S.f; if (!t) return;
  if (t.getAttribute && t.getAttribute('data-col')) { S.cols[t.getAttribute('data-col')] = t.checked; try { localStorage.setItem('ridp-cols', JSON.stringify(S.cols)); } catch (x) { /* ignore */ } paint(true); return; }
  if (t.id === 'ridp-days') f.days = parseInt(t.value, 10);
  else if (t.id === 'ridp-veh') f.vehicle = t.value;
  else if (t.id === 'ridp-pay') f.pay = t.value;
  else if (t.id === 'ridp-drv') f.driver = t.value;
  else return;
  f.page = 1; load(true, true);
}
function bookRide() {
  var m = document.getElementById('ridp-more'); if (m) m.open = true;
  var f = document.getElementById('pd-phone');
  if (f) { if (f.scrollIntoView) f.scrollIntoView({ block: 'center' }); setTimeout(function () { try { f.focus(); } catch (e) { /* ignore */ } }, 50); }
}
function onClick(e) {
  var t = e.target.closest ? e.target : null; if (!t) return;
  var b;
  if ((b = t.closest('[data-tab]'))) { S.f.tab = b.getAttribute('data-tab'); S.f.page = 1; load(true, true); return; }
  if ((b = t.closest('[data-page]'))) { S.f.page = parseInt(b.getAttribute('data-page'), 10) || 1; load(true, true); return; }
  if (t.closest('[data-sort]')) { S.f.sort = S.f.sort === 'final_desc' ? 'final_asc' : (S.f.sort === 'final_asc' ? 'new' : 'final_desc'); S.f.page = 1; load(true, true); return; }
  if (t.closest('[data-more]')) { S.more = !S.more; S.colsOpen = false; paint(true); return; }
  if (t.closest('[data-cols]')) { S.colsOpen = !S.colsOpen; S.more = false; paint(true); return; }
  if (t.closest('[data-export]')) { exportCsv(t.closest('[data-export]')); return; }
  if (t.closest('[data-book]')) { bookRide(); return; }
  if (t.closest('[data-retry]')) { load(true); return; }
  if (t.closest('[data-clear]')) { S.f = JSON.parse(JSON.stringify(DEF)); load(true, true); return; }
  if ((b = t.closest('[data-open]'))) { if (R.dr) R.dr.open(parseInt(b.getAttribute('data-open'), 10), b); return; }
}

function tabs(c) {
  var list = [['all', 'All'], ['searching', 'Searching'], ['on_trip', 'On trip'], ['completed', 'Completed'], ['cancelled', 'Cancelled'], ['over_quote', 'Over quote']];
  return '<div class="ordp-tabs" role="tablist" aria-label="Ride status">' + list.map(function (o) {
    var on = S.f.tab === o[0];
    return '<button type="button" role="tab" class="ordp-tab' + (o[0] === 'over_quote' && c[o[0]] ? ' hot' : '') + '" data-tab="' + o[0] + '" aria-selected="' + on + '"><span>' + o[1] + '</span> <span class="num">' + fmt(c[o[0]]) + '</span></button>';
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
  var h = '<div class="ordp-tools"><label class="ordp-search">' + ic('search') + '<input id="ridp-q" type="search" value="' + esc(f.q) + '" placeholder="Search ride, name, phone or plate" aria-label="Search ride, name, phone or plate" autocomplete="off"></label>' +
    sel('ridp-days', 'Period', [[1, 'Today'], [7, 'Last 7 days'], [30, 'Last 30 days'], [0, 'All time']], f.days, 'calendar') + sel('ridp-veh', 'Vehicle', vs, f.vehicle) + '</div>';
  var nf = (f.pay !== 'any' ? 1 : 0) + (f.driver !== 'any' ? 1 : 0);
  h += '<div class="ordp-tools2"><button type="button" class="ordp-btn quiet" data-more aria-expanded="' + S.more + '">' + ic('filter') + 'More filters' + (nf ? ' <span class="ordp-badge num">' + nf + '</span>' : '') + '</button>' +
    '<span class="ordp-grow"></span><button type="button" class="ordp-btn main" data-book>' + ic('car') + 'Book a ride</button>' +
    '<span class="ordp-pop"><button type="button" class="ordp-btn" data-cols aria-expanded="' + !!S.colsOpen + '" aria-haspopup="true">' + ic('columns') + 'Columns</button>' +
    (S.colsOpen ? '<div class="ordp-popbox" role="group" aria-label="Columns">' + [['driver', 'Driver'], ['quote', 'Quote'], ['final', 'Final']].map(function (c) {
      return '<label class="ordp-chk"><input type="checkbox" data-col="' + c[0] + '"' + (S.cols[c[0]] ? ' checked' : '') + '><span>' + c[1] + '</span></label>';
    }).join('') + '</div>' : '') + '</span><button type="button" class="ordp-btn" data-export>' + ic('download') + 'Export CSV</button></div>';
  if (S.more) {
    h += '<div class="ordp-morebox">' + sel('ridp-pay', 'Payment', [['any', 'Payment: any'], ['cash', 'Payment: cash'], ['online', 'Payment: online']], f.pay) +
      sel('ridp-drv', 'Driver', [['any', 'Any driver'], ['none', 'No driver yet']], f.driver) + '<button type="button" class="ordp-link" data-clear>Clear all filters</button></div>';
  }
  return h;
}
function row(r) {
  var st = statusOf(r), on = S.openId === r.id, c = S.cols;
  return '<tr class="' + (on ? 'on' : '') + '" data-open="' + r.id + '"><td><button type="button" class="ordp-code" data-open="' + r.id + '" aria-label="Open ride ' + esc(r.code) + '"' + (on ? ' aria-current="true"' : '') + '>' + esc(r.code) + '</button>' +
    '<small>' + esc(vname(r.vehicle)) + ' · <span class="num">' + esc(when(r.created_at)) + '</span></small></td>' +
    '<td><b>' + esc(r.rider_name || '-') + '</b><small class="num">' + esc(mask(r.rider_phone)) + '</small></td>' +
    (c.driver ? '<td class="c-cour">' + (r.driver_name ? '<b>' + esc(r.driver_name) + '</b>' + (r.plate ? '<small>' + esc(r.plate) + '</small>' : '') : '<span class="ordp-dim">None yet</span>') + '</td>' : '') +
    '<td class="ridp-route"><b>' + esc(r.from || '-') + '</b><small>→ ' + esc(r.to || (r.open_trip ? 'Open trip' : '-')) + '</small></td>' +
    (c.quote ? '<td class="r num c-drx">' + fmt(r.quote, 2) + '</td>' : '') +
    (c.final ? '<td class="r num">' + (r.final == null ? '<span class="ordp-dim">-</span>' : '<b>' + fmt(r.final, 2) + '</b>' + (r.diff_pct != null ? '<small class="' + tone(r) + '">' + esc(pct(r.diff_pct)) + '</small>' : '')) + '</td>' : '') +
    '<td>' + pill(st[0], st[1]) + '</td></tr>';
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
  var c = S.cols, srt = S.f.sort;
  var h = '<div class="ordp-card"><div class="ordp-tw"><table class="ordp-t"><thead><tr><th scope="col">Ride</th><th scope="col">Rider</th>' + (c.driver ? '<th scope="col" class="c-cour">Driver</th>' : '') + '<th scope="col">Route</th>' +
    (c.quote ? '<th scope="col" class="r c-drx">Quote</th>' : '') +
    (c.final ? '<th scope="col" class="r" aria-sort="' + (srt === 'final_desc' ? 'descending' : srt === 'final_asc' ? 'ascending' : 'none') + '"><button type="button" class="ordp-sort" data-sort>Final ' + ic(srt === 'final_asc' ? 'up' : 'down') + '</button></th>' : '') +
    '<th scope="col">Status</th></tr></thead><tbody>';
  if (!d.rows.length) {
    var any = S.f.q || S.f.tab !== 'all' || S.f.vehicle !== 'any' || S.f.pay !== 'any' || S.f.driver !== 'any' || S.f.days !== 0;
    h += '<tr><td colspan="7" class="ordp-empty">' + ic('car') + '<b>No rides here</b><span>' + (any ? 'Nothing matches these filters.' : 'Rides will appear as riders book them.') + '</span>' +
      (any ? '<button type="button" class="ordp-btn" data-clear>Clear all filters</button>' : '') + '</td></tr>';
  } else h += d.rows.map(row).join('');
  return h + '</tbody></table></div>' + pager(d) + '</div>';
}
function paint(keep) {
  var root = build(); if (!root) return;
  var focusQ = document.activeElement && document.activeElement.id === 'ridp-q', pos = focusQ ? document.activeElement.selectionStart : 0;
  var d = S.data, h = tabs(d ? d.counts : { all: 0, searching: 0, on_trip: 0, completed: 0, cancelled: 0, over_quote: 0 }) + tools();
  if (!navigator.onLine) h += '<div class="ordp-msg" role="status">' + ic('signal') + '<span>You are offline. These are the last rides we had.</span></div>';
  if (S.err && !d) h += '<div class="ordp-msg bad" role="alert">' + ic('alert') + '<span>' + esc(S.err) + '</span><button type="button" class="ordp-btn" data-retry>Try again</button></div>';
  else if (!d) { var sk = ''; for (var i = 0; i < 8; i++) sk += '<div class="ordp-skel"></div>'; h += '<div class="ordp-card" aria-busy="true"><div class="ordp-skels">' + sk + '</div></div>'; }
  else {
    if (S.err) h += '<div class="ordp-msg" role="status">' + ic('alert') + '<span>' + esc(S.err) + ' Showing the last rides.</span><button type="button" class="ordp-btn" data-retry>Try again</button></div>';
    h += table(d);
  }
  root.innerHTML = h;
  trSel(root, 'ridp-probe');
  if (focusQ) { var q = document.getElementById('ridp-q'); if (q) { q.focus(); try { q.setSelectionRange(pos, pos); } catch (e) { /* ignore */ } } }
}
function params() { var f = S.f; return { tab: f.tab, q: f.q, days: f.days, vehicle: f.vehicle, pay: f.pay, driver: f.driver, sort: f.sort }; }
function load(now, resetView) {
  if (!panel()) return;
  if (S.busy && !now) return;
  S.busy = true; var my = ++seq, p = params(); p.page = S.f.page; p.per = 10;
  api('admin_rides_page', p).then(function (r) {
    if (my !== seq) return;
    S.busy = false;
    if (r.ok && r.data) { S.data = r.data; S.f.page = r.data.page; S.err = ''; S.at = Date.now(); } else S.err = r.msg || 'Could not load the rides.';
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
  api('admin_rides_page', p).then(function (r) {
    btn.disabled = false;
    if (!r.ok || !r.data) { if (K()) K().toast(r.msg || 'Could not export.', true); return; }
    var lines = [['Ride', 'Booked', 'Vehicle', 'Rider', 'Rider phone', 'Driver', 'From', 'To', 'Quote ETB', 'Final ETB', 'Difference %', 'Status'].join(',')];
    r.data.rows.forEach(function (o) {
      lines.push([o.code, o.created_at, vname(o.vehicle), o.rider_name, o.rider_phone, o.driver_name, o.from, o.to, o.quote.toFixed(2), o.final == null ? '' : o.final.toFixed(2), o.diff_pct == null ? '' : o.diff_pct, statusOf(o)[0]].map(csvCell).join(','));
    });
    var a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob(['﻿' + lines.join('\r\n')], { type: 'text/csv;charset=utf-8' })); a.download = 'rides-' + (r.data.generated_at || '').slice(0, 10) + '.csv';
    document.body.appendChild(a); a.click();
    setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 500);
    if (K()) K().toast('Exported ' + r.data.rows.length + ' rides');
  }, function () { btn.disabled = false; });
}
document.addEventListener('admin:filter', function (e) {
  var d = e.detail || {}; if (d.page !== 'rides') return;
  S.f = JSON.parse(JSON.stringify(DEF));
  var fl = d.filter || '';
  if (['searching', 'on_trip', 'completed', 'cancelled', 'over_quote'].indexOf(fl) >= 0) S.f.tab = fl;
  var per = { today: 1, '7d': 7, '30d': 30, all: 0 }[d.period || '']; if (per !== undefined) S.f.days = per;
  if (S.openId && R.dr) R.dr.close();
  S.data = null;
});
R.go = go; R.load = load; R.paint = paint; R.build = build; R.api = api;
function tick() { if (visible() && !S.openId && Date.now() - S.at > 30000) load(); }
function install() {
  if (!panel()) return;
  build();
  var orig = window.switchPage;
  if (typeof orig === 'function' && !orig._ridp) {
    var wrapped = function (page) { var r = orig.apply(this, arguments); if (page === 'rides') load(true); else if (S.openId && R.dr) R.dr.close(); return r; };
    wrapped._ridp = true; window.switchPage = wrapped;
  }
  var lo = window.ridesLoad;
  window.ridesLoad = function () { var r = typeof lo === 'function' ? lo.apply(this, arguments) : undefined; if (visible()) load(true); return r; };
  window.addEventListener('online', function () { if (visible()) load(true); });
  window.addEventListener('offline', function () { if (S.data) paint(true); });
  document.addEventListener('visibilitychange', function () { if (visible()) tick(); });
  if (!timer) timer = setInterval(tick, 15000);
  if (visible()) load(true); else paint();
}
window.AdminRides = { reload: function () { load(true); }, open: function (id) { if (R.dr) R.dr.open(id); } };
if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', install); else install();
})();
