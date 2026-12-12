/* ============================================================
   ETEL Admin - Shops / service givers (Phase 2). Draws #shpp at the top of #panel-servicegivers (same look as Orders, Rides, Drivers and Payments:
   css/admin-ord.css + css/admin-shp.css). Client only: it reads admin_service_givers_board (the same list the old directory uses) and filters,
   sorts and pages it here. The side drawer is in js/admin-shp-dr.js. The old directory (js/admin-sg-pro.js: Register a business, full profile,
   hand-over, papers) keeps working, folded under "More details" inside #sg-old. Every server value goes through esc() before it is put into HTML.
   ============================================================ */
(function () {
'use strict';
var O = window.AdminOrdP; if (!O) return;
var esc = O.esc, ic = O.ic, fmt = O.fmt, K = O.K, mask = O.mask, pill = O.pill, api = O.api, trSel = O.trSel;
var PER = 10;
var DEF = { tab: 'all', q: '', type: 'any', sort: 'new', page: 1 };
var S = { f: null, rows: null, sum: null, busy: false, err: '', at: 0, openId: null, detail: null, derr: '' };
S.f = JSON.parse(JSON.stringify(DEF));
var timer = null, seq = 0;
function panel() { return document.getElementById('panel-servicegivers'); }
function visible() { var p = panel(); return !!p && p.style.display !== 'none' && getComputedStyle(p).display !== 'none' && !document.hidden; }
function tname(t) { t = String(t || '').replace(/_/g, ' '); return t ? t.charAt(0).toUpperCase() + t.slice(1) : '-'; }
function initials(n) { var w = String(n || '?').trim().split(/\s+/); return ((w[0] || '?').charAt(0) + (w.length > 1 ? w[w.length - 1].charAt(0) : '')).toUpperCase(); }
function stateOf(r) {
  if (r.status === 'pending') return ['Waiting approval', 'warn'];
  if (r.status === 'suspended') return ['Suspended', 'bad'];
  return r.open_now ? ['Open now', 'ok'] : ['Closed', 'muted'];
}
function tabOf(r, t) {
  if (t === 'all') return true;
  if (t === 'pending') return r.status === 'pending';
  if (t === 'suspended') return r.status === 'suspended';
  if (t === 'open') return r.status !== 'pending' && r.status !== 'suspended' && !!r.open_now;
  if (t === 'closed') return r.status !== 'pending' && r.status !== 'suspended' && !r.open_now;
  return true;
}
var H = window.AdminShpP = { S: S, stateOf: stateOf, tname: tname, initials: initials };

function build() {
  var p = panel(); if (!p) return null;
  var root = document.getElementById('shpp');
  if (root) return root;
  root = document.createElement('section');
  p.classList.add('ordp-on');
  root.id = 'shpp'; root.className = 'ordp shpp'; root.setAttribute('aria-label', 'Shops');
  var more = document.createElement('details');
  more.className = 'ordp-more'; more.id = 'shpp-more';
  more.innerHTML = '<summary>' + ic('down') + 'More details <span>Register a business, full profile, hand-over and papers</span></summary><div class="ordp-more-body"><div id="sg-old"></div></div>';
  var old = more.querySelector('#sg-old');
  while (p.firstChild) old.appendChild(p.firstChild);
  p.appendChild(root); p.appendChild(more);
  var dr = document.createElement('aside');
  dr.id = 'shpp-dr'; dr.className = 'ordp-dr shpp-dr'; dr.setAttribute('role', 'dialog'); dr.setAttribute('aria-labelledby', 'shpp-dr-title'); dr.hidden = true;
  document.body.appendChild(dr);
  root.addEventListener('click', onClick); root.addEventListener('change', onChange); root.addEventListener('input', onInput);
  dr.addEventListener('click', function (e) { if (H.dr) H.dr.click(e); });
  return root;
}
var debounced = null;
function onInput(e) {
  if (!e.target || e.target.id !== 'shpp-q') return;
  var v = e.target.value; clearTimeout(debounced);
  debounced = setTimeout(function () { S.f.q = v.trim(); S.f.page = 1; paint(); }, 250);
}
function onChange(e) {
  var t = e.target; if (!t) return;
  if (t.id === 'shpp-type') S.f.type = t.value; else if (t.id === 'shpp-sort') S.f.sort = t.value; else return;
  S.f.page = 1; paint();
}
function onClick(e) {
  var t = e.target.closest ? e.target : null; if (!t) return;
  var b;
  if ((b = t.closest('[data-tab]'))) { S.f.tab = b.getAttribute('data-tab'); S.f.page = 1; paint(); return; }
  if ((b = t.closest('[data-page]'))) { S.f.page = parseInt(b.getAttribute('data-page'), 10) || 1; paint(); return; }
  if (t.closest('[data-export]')) { exportCsv(); return; }
  if (t.closest('[data-add]')) { if (window.EtelSgRegister && window.EtelSgRegister.open) window.EtelSgRegister.open(); else { var m = document.getElementById('shpp-more'); if (m) m.open = true; } return; }
  if (t.closest('[data-retry]')) { load(true); return; }
  if (t.closest('[data-clear]')) { S.f = JSON.parse(JSON.stringify(DEF)); paint(); return; }
  if ((b = t.closest('[data-open]'))) { if (H.dr) H.dr.open(parseInt(b.getAttribute('data-open'), 10), b); return; }
}
function counts() {
  var c = { all: 0, pending: 0, open: 0, closed: 0, suspended: 0 };
  (S.rows || []).forEach(function (r) { c.all++; ['pending', 'open', 'closed', 'suspended'].forEach(function (k) { if (tabOf(r, k)) c[k]++; }); });
  return c;
}
function types() {
  var seen = {}, out = [];
  (S.rows || []).forEach(function (r) { if (r.service_type && !seen[r.service_type]) { seen[r.service_type] = 1; out.push(r.service_type); } });
  return out.sort();
}
function filtered() {
  var f = S.f, q = f.q.toLowerCase(), digits = q.replace(/\D/g, '');
  var list = (S.rows || []).filter(function (r) {
    if (!tabOf(r, f.tab)) return false;
    if (f.type !== 'any' && r.service_type !== f.type) return false;
    if (!q) return true;
    var hay = [r.business_name, r.name, r.service_giver_code, r.zone].join(' ').toLowerCase();
    return hay.indexOf(q) >= 0 || (digits.length >= 3 && /^[\d\s+\-]+$/.test(q) && String(r.phone || '').replace(/\D/g, '').indexOf(digits) >= 0);
  });
  var cmp = { new: function (a, b) { return b.id - a.id; }, orders: function (a, b) { return (b.orders_30d - a.orders_30d) || (b.id - a.id); },
    today: function (a, b) { return (b.orders_today - a.orders_today) || (b.id - a.id); }, rating: function (a, b) { return ((b.average_rating || 0) - (a.average_rating || 0)) || (b.id - a.id); },
    name: function (a, b) { return String(a.business_name || a.name || '').toLowerCase() < String(b.business_name || b.name || '').toLowerCase() ? -1 : 1; } }[f.sort] || null;
  if (cmp) list.sort(cmp);
  return list;
}
function tabs(c) {
  var list = [['all', 'All'], ['pending', 'Waiting approval'], ['open', 'Open now'], ['closed', 'Closed'], ['suspended', 'Suspended']];
  return '<div class="ordp-tabs" role="tablist" aria-label="Shop status">' + list.map(function (o) {
    var on = S.f.tab === o[0];
    return '<button type="button" role="tab" class="ordp-tab' + (o[0] === 'pending' && c.pending ? ' hot' : '') + '" data-tab="' + o[0] + '" aria-selected="' + on + '"><span>' + o[1] + '</span> <span class="num">' + fmt(c[o[0]]) + '</span></button>';
  }).join('') + '</div>';
}
function sel(id, label, opts, cur, icon) {
  return '<label class="ordp-sel">' + (icon ? ic(icon) : '') + '<select id="' + id + '" aria-label="' + esc(label) + '">' + opts.map(function (o) {
    return '<option value="' + esc(o[0]) + '"' + (String(cur) === String(o[0]) ? ' selected' : '') + '>' + esc(o[1]) + '</option>';
  }).join('') + '</select>' + ic('down', 'ordp-caret') + '</label>';
}
function tools() {
  var f = S.f, ts = [['any', 'Type: any']];
  types().forEach(function (v) { ts.push([v, 'Type: ' + tname(v)]); });
  return '<div class="ordp-tools"><label class="ordp-search">' + ic('search') + '<input id="shpp-q" type="search" value="' + esc(f.q) + '" placeholder="Search shop, owner, phone or code" aria-label="Search shop, owner, phone or code" autocomplete="off"></label>' +
    sel('shpp-type', 'Business type', ts, f.type, 'store') +
    sel('shpp-sort', 'Sort', [['new', 'Sort: newest'], ['orders', 'Sort: most orders (30 days)'], ['today', 'Sort: most orders today'], ['rating', 'Sort: best rating'], ['name', 'Sort: name A-Z']], f.sort) + '</div>' +
    '<div class="ordp-tools2"><span class="ordp-grow"></span><button type="button" class="ordp-btn main" data-add>' + ic('plus') + 'Register a business</button>' +
    '<button type="button" class="ordp-btn" data-export>' + ic('download') + 'Export CSV</button></div>';
}
function row(r) {
  var st = stateOf(r), on = S.openId === r.id, nm = r.business_name || r.name || '-';
  return '<tr class="' + (on ? 'on' : '') + '" data-open="' + r.id + '"><td><div class="shpp-who"><span class="shpp-av" aria-hidden="true">' + esc(initials(nm)) + '</span><div>' +
    '<button type="button" class="ordp-code" data-open="' + r.id + '" aria-label="Open shop ' + esc(nm) + '"' + (on ? ' aria-current="true"' : '') + '>' + esc(nm) + '</button>' +
    '<small>' + esc(tname(r.service_type)) + (r.zone ? ' · ' + esc(r.zone) : '') + '</small></div></div></td>' +
    '<td>' + pill(st[0], st[1]) + (r.open_orders ? ' <span class="ordp-pill info">' + fmt(r.open_orders) + ' open</span>' : '') + '</td>' +
    '<td class="r num"><b>' + fmt(r.orders_today) + '</b></td><td class="r num c-drx">' + fmt(r.orders_30d) + '</td>' +
    '<td class="num">' + (r.average_rating > 0 ? ic('star', 'shpp-star') + esc(String(r.average_rating)) : '<span class="ordp-dim">-</span>') + '</td>' +
    '<td class="c-drx"><span class="num">' + esc(r.name || '') + '</span><small class="num">' + esc(mask(r.phone)) + '</small></td></tr>';
}
function pager(total, page, pages) {
  var list = [];
  for (var i = 1; i <= pages; i++) if (i === 1 || i === pages || Math.abs(i - page) <= 1) list.push(i);
  var out = [], prev = 0;
  list.forEach(function (i) { if (prev && i - prev > 1) out.push('<span class="ordp-gap">...</span>'); out.push('<button type="button" class="ordp-pg" data-page="' + i + '"' + (i === page ? ' aria-current="page"' : '') + ' aria-label="Page ' + i + '">' + i + '</button>'); prev = i; });
  var from = total ? (page - 1) * PER + 1 : 0, to = Math.min(total, page * PER);
  return '<div class="ordp-foot"><span>Showing <span class="num">' + from + '-' + to + '</span> of <span class="num">' + fmt(total) + '</span></span>' +
    '<nav class="ordp-pager" aria-label="Pages"><button type="button" class="ordp-pg" data-page="' + Math.max(1, page - 1) + '" aria-label="Previous page"' + (page <= 1 ? ' disabled' : '') + '>' + ic('left') + '</button>' + out.join('') +
    '<button type="button" class="ordp-pg" data-page="' + Math.min(pages, page + 1) + '" aria-label="Next page"' + (page >= pages ? ' disabled' : '') + '>' + ic('right') + '</button></nav></div>';
}
function table() {
  var list = filtered(), total = list.length, pages = Math.max(1, Math.ceil(total / PER));
  if (S.f.page > pages) S.f.page = pages;
  var show = list.slice((S.f.page - 1) * PER, S.f.page * PER);
  var h = '<div class="ordp-card"><div class="ordp-tw"><table class="ordp-t"><thead><tr><th scope="col">Shop</th><th scope="col">Status</th><th scope="col" class="r">Orders today</th><th scope="col" class="r c-drx">Orders, 30 days</th><th scope="col">Rating</th><th scope="col" class="c-drx">Owner</th></tr></thead><tbody>';
  if (!show.length) {
    var any = S.f.q || S.f.tab !== 'all' || S.f.type !== 'any' || S.f.sort !== 'new';
    h += '<tr><td colspan="6" class="ordp-empty">' + ic('store') + '<b>No shops here</b><span>' + (any ? 'Nothing matches these filters.' : 'Shops will appear when a business is registered.') + '</span>' +
      (any ? '<button type="button" class="ordp-btn" data-clear>Clear all filters</button>' : '') + '</td></tr>';
  } else h += show.map(row).join('');
  return h + '</tbody></table></div>' + pager(total, S.f.page, pages) + '</div>';
}
function paint() {
  var root = build(); if (!root) return;
  var focusQ = document.activeElement && document.activeElement.id === 'shpp-q', pos = focusQ ? document.activeElement.selectionStart : 0;
  var h = tabs(counts()) + tools();
  if (!navigator.onLine) h += '<div class="ordp-msg" role="status">' + ic('signal') + '<span>You are offline. These are the last shops we had.</span></div>';
  if (S.err && !S.rows) h += '<div class="ordp-msg bad" role="alert">' + ic('alert') + '<span>' + esc(S.err) + '</span><button type="button" class="ordp-btn" data-retry>Try again</button></div>';
  else if (!S.rows) { var sk = ''; for (var i = 0; i < 8; i++) sk += '<div class="ordp-skel"></div>'; h += '<div class="ordp-card" aria-busy="true"><div class="ordp-skels">' + sk + '</div></div>'; }
  else {
    if (S.err) h += '<div class="ordp-msg" role="status">' + ic('alert') + '<span>' + esc(S.err) + ' Showing the last shops.</span><button type="button" class="ordp-btn" data-retry>Try again</button></div>';
    h += table();
  }
  root.innerHTML = h;
  trSel(root, 'shpp-probe');
  if (focusQ) { var q = document.getElementById('shpp-q'); if (q) { q.focus(); try { q.setSelectionRange(pos, pos); } catch (e) { /* ignore */ } } }
}
function load(now) {
  if (!panel()) return;
  if (S.busy && !now) return;
  S.busy = true; var my = ++seq;
  api('admin_service_givers_board', {}).then(function (r) {
    if (my !== seq) return;
    S.busy = false;
    if (r.ok && r.data && r.data.service_givers) { S.rows = r.data.service_givers; S.sum = r.data.summary || null; S.err = ''; S.at = Date.now(); } else S.err = r.msg || 'Could not load the shops.';
    paint();
  }, function () { if (my !== seq) return; S.busy = false; S.err = 'Could not reach the server.'; paint(); });
  if (!S.rows) paint();
}
function csvCell(v) {
  v = String(v == null ? '' : v);
  if (/^[=@\t\r]/.test(v) || (/^[+\-]/.test(v) && !/^[+\-]?\d[\d .]*$/.test(v))) v = "'" + v;
  return /[",\n\r]/.test(v) ? '"' + v.replace(/"/g, '""') + '"' : v;
}
function exportCsv() {
  var list = filtered();
  var lines = [['Shop', 'Code', 'Type', 'Zone', 'Status', 'Orders today', 'Orders 30 days', 'Rating', 'Owner', 'Phone'].join(',')];
  list.forEach(function (o) { lines.push([o.business_name || o.name, o.service_giver_code, tname(o.service_type), o.zone, stateOf(o)[0], o.orders_today, o.orders_30d, o.average_rating || '', o.name, o.phone].map(csvCell).join(',')); });
  var a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob(['﻿' + lines.join('\r\n')], { type: 'text/csv;charset=utf-8' })); a.download = 'shops-' + new Date().toISOString().slice(0, 10) + '.csv';
  document.body.appendChild(a); a.click();
  setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 500);
  if (K()) K().toast('Exported ' + list.length + ' shops');
}
document.addEventListener('admin:filter', function (e) {
  var d = e.detail || {}; if (d.page !== 'servicegivers') return;
  S.f = JSON.parse(JSON.stringify(DEF));
  var fl = d.filter === 'pending' || d.filter === 'suspended' || d.filter === 'open' || d.filter === 'closed' ? d.filter : '';
  if (fl) S.f.tab = fl;
  if (S.openId && H.dr) H.dr.close();
  paint();
});
H.load = load; H.paint = paint; H.build = build; H.api = api;
function tick() { if (visible() && !S.openId && Date.now() - S.at > 30000) load(); }
function install() {
  if (!panel()) return;
  build();
  var orig = window.switchPage;
  if (typeof orig === 'function' && !orig._shpp) {
    var wrapped = function (page) { var r = orig.apply(this, arguments); if (page === 'servicegivers') load(true); else if (S.openId && H.dr) H.dr.close(); return r; };
    wrapped._shpp = true; window.switchPage = wrapped;
  }
  window.addEventListener('online', function () { if (visible()) load(true); });
  window.addEventListener('offline', function () { if (S.rows) paint(); });
  document.addEventListener('visibilitychange', function () { if (visible()) tick(); });
  if (!timer) timer = setInterval(tick, 15000);
  if (visible()) load(true); else paint();
}
window.AdminShops = { reload: function () { load(true); }, open: function (id) { if (H.dr) H.dr.open(id); } };
if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', install); else install();
})();
