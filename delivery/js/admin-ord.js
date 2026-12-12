/* ============================================================
   ETEL Admin - Orders (Phase 2, picture 2).
   Draws #ordp at the top of #panel-orders (css/admin-ord.css) from admin_orders_page and, for the side drawer,
   admin_order_detail + admin_order_extra (api/lib/admin_orders_page.php). The old board, confirmations and issue
   reports stay, folded under "More details". Every old order action works from the drawer with the SAME server
   actions as the old board: admin_assign_courier, admin_take_back_order, admin_update_order, admin_force_confirm,
   admin_cancel_order, and printOrderReceiptUI (they live in js/admin-ord-dr.js, the side drawer, loaded after this file).
   Every server value goes through esc() before it is put into HTML.
   ============================================================ */
(function () {
'use strict';

var SPRITE = 'img/etel-icons.svg#i-';
var DEF = { tab: 'all', q: '', days: 7, pay: 'any', kind: 'any', courier: 'any', sort: 'new', page: 1 };
var S = { f: null, data: null, busy: false, err: '', at: 0, cols: { courier: true, pay: true, total: true }, more: false, openId: null, detail: null, extra: null, derr: '', assigning: false, menu: false };
S.f = JSON.parse(JSON.stringify(DEF));
try { var sc = JSON.parse(localStorage.getItem('ordp-cols')); if (sc) S.cols = { courier: sc.courier !== false, pay: sc.pay !== false, total: sc.total !== false }; } catch (e) { /* private window */ }
var timer = null, seq = 0;

function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
function ic(n, cls) { return '<svg class="e-ic' + (cls ? ' ' + cls : '') + '" aria-hidden="true"><use href="' + SPRITE + esc(n) + '"/></svg>'; }
function fmt(n, dec) { return Number(n || 0).toLocaleString('en-US', { minimumFractionDigits: dec == null ? 0 : dec, maximumFractionDigits: dec == null ? 0 : dec }); }
function panel() { return document.getElementById('panel-orders'); }
function visible() { var p = panel(); return !!p && p.style.display !== 'none' && getComputedStyle(p).display !== 'none' && !document.hidden; }
function K() { return window.AdminKit || null; }

/* ---------- small helpers ---------- */
function mask(ph) {
  var d = String(ph || '').replace(/[^\d]/g, '');
  if (d.indexOf('251') === 0 && d.length > 9) d = '0' + d.slice(3);
  if (d.length < 9) return String(ph || '');
  return d.slice(0, 4) + ' \u2022\u2022\u2022 ' + d.slice(-3);
}
var MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
function hhmm(s) { return /^\d{4}-\d\d-\d\d[ T]\d\d:\d\d/.test(s || '') ? String(s).slice(11, 16) : ''; }
function when(s) {
  if (!s) return '';
  var today = S.data && S.data.generated_at ? S.data.generated_at.slice(0, 10) : '';
  var t = hhmm(s);
  return String(s).slice(0, 10) === today ? t : parseInt(String(s).slice(8, 10), 10) + ' ' + MON[parseInt(String(s).slice(5, 7), 10) - 1] + (t ? ' ' + t : '');
}
function nice(s) { s = String(s || '').replace(/ - /g, ' \u00b7 '); return s; }
var PAYM = { cash: 'Cash', telebirr: 'Telebirr', abysinia: 'Abyssinia', cbe: 'CBE', wallet: 'EtelPay' };
var PAYS = { paid: ['Paid', 'ok'], unpaid: ['Not paid', 'warn'], to_confirm: ['To confirm', 'info'], refunded: ['Refunded', 'muted'], none: ['-', 'muted'] };
var VEH = { bike: 'Bicycle', moto: 'Motorcycle', car: 'Car', van: 'Van', motorcycle: 'Motorcycle', bajaj: 'Bajaj' };
function statusOf(r) {
  if (r.late && r.status !== 'delivered' && r.status !== 'cancelled') return ['Late', 'bad'];
  return ({ pending: ['Waiting', 'warn'], assigned: ['Assigned', 'info'], picked_up: ['Picked up', 'info'], in_transit: ['On the way', 'info'], delivered: ['Delivered', 'ok'], cancelled: ['Cancelled', 'muted'] })[r.status] || [String(r.status || '-').replace(/_/g, ' '), 'muted'];
}
function pill(t, tone) { return '<span class="ordp-pill ' + tone + '">' + esc(t) + '</span>'; }
var NEXT = { assigned: ['picked_up', 'Mark picked up'], picked_up: ['in_transit', 'Mark on the way'], in_transit: ['delivered', 'Mark delivered'] };

var P = window.AdminOrdP = { S: S, esc: esc, ic: ic, fmt: fmt, K: K, mask: mask, hhmm: hhmm, statusOf: statusOf, pill: pill, NEXT: NEXT, VEH: VEH };
function api(action, params) {
  var k = K();
  if (k && k.api) return k.api(action, params).then(function (r) { return { ok: k.okRes(r), data: k.data(r), msg: r && r.message, code: r && r.code }; });
  return Promise.resolve({ ok: false, msg: 'The admin tools did not load. Reload the page.' });
}
P.api = api;
function go(page) { if (window.AdminNav && window.AdminNav.go) { window.AdminNav.go(page, '', ''); return; } var el = document.querySelector('.sidebar .nav-item[data-page="' + page + '"]'); if (typeof window.switchPage === 'function') window.switchPage(page, el); }

/* ---------- building the page once ---------- */
function build() {
  var p = panel(); if (!p) return null;
  var root = document.getElementById('ordp');
  if (root) return root;
  root = document.createElement('section');
  p.classList.add('ordp-on');
  root.id = 'ordp'; root.className = 'ordp'; root.setAttribute('aria-label', 'Orders');
  // fold the old parts (the old board, confirmations, issue reports) under "More details"
  var more = document.createElement('details');
  more.className = 'ordp-more'; more.id = 'ordp-more';
  more.innerHTML = '<summary>' + ic('down') + 'More details <span>Old board, confirmations and issue reports</span></summary><div class="ordp-more-body"></div>';
  var body = more.querySelector('.ordp-more-body');
  while (p.firstChild) body.appendChild(p.firstChild);
  p.appendChild(root);
  p.appendChild(more);
  var dr = document.createElement('aside');
  dr.id = 'ordp-dr'; dr.className = 'ordp-dr'; dr.setAttribute('role', 'dialog'); dr.setAttribute('aria-labelledby', 'ordp-dr-title'); dr.hidden = true;
  document.body.appendChild(dr);
  root.addEventListener('click', onClick);
  root.addEventListener('change', onChange);
  root.addEventListener('input', onInput);
  root.addEventListener('keydown', function (e) { if (e.key === 'Escape' && (S.more || S.colsOpen)) { S.more = false; S.colsOpen = false; paint(); } });
  dr.addEventListener('click', function (e) { if (P.dr) P.dr.click(e); });
  return root;
}

var debounced = null;
function onInput(e) {
  if (!e.target || e.target.id !== 'ordp-q') return;
  var v = e.target.value;
  clearTimeout(debounced);
  debounced = setTimeout(function () { S.f.q = v.trim(); S.f.page = 1; load(true, true); }, 300);
}
function onChange(e) {
  var t = e.target, f = S.f; if (!t) return;
  if (t.getAttribute && t.getAttribute('data-col')) { S.cols[t.getAttribute('data-col')] = t.checked; try { localStorage.setItem('ordp-cols', JSON.stringify(S.cols)); } catch (x) { /* ignore */ } paint(true); return; }
  if (!t.id) return;
  if (t.id === 'ordp-days') f.days = parseInt(t.value, 10);
  else if (t.id === 'ordp-pay') f.pay = t.value;
  else if (t.id === 'ordp-kind') f.kind = t.value;
  else if (t.id === 'ordp-cour') f.courier = t.value;
  else return;
  f.page = 1; load(true, true);
}
function onClick(e) {
  var t = e.target.closest ? e.target : null; if (!t) return;
  var b;
  if ((b = t.closest('[data-tab]'))) { S.f.tab = b.getAttribute('data-tab'); S.f.page = 1; load(true, true); return; }
  if ((b = t.closest('[data-page]'))) { S.f.page = parseInt(b.getAttribute('data-page'), 10) || 1; load(true, true); return; }
  if (t.closest('[data-sort]')) { S.f.sort = S.f.sort === 'total_desc' ? 'total_asc' : (S.f.sort === 'total_asc' ? 'new' : 'total_desc'); S.f.page = 1; load(true, true); return; }
  if (t.closest('[data-more]')) { S.more = !S.more; S.colsOpen = false; paint(true); return; }
  if (t.closest('[data-cols]')) { S.colsOpen = !S.colsOpen; S.more = false; paint(true); return; }
  if (t.closest('[data-export]')) { exportCsv(t.closest('[data-export]')); return; }
  if (t.closest('[data-retry]')) { load(true); return; }
  if (t.closest('[data-clear]')) { S.f = JSON.parse(JSON.stringify(DEF)); load(true, true); return; }
  if ((b = t.closest('[data-open]'))) { if (P.dr) P.dr.open(parseInt(b.getAttribute('data-open'), 10), b); return; }
}

/* ---------- the list ---------- */
function tabs(c) {
  var list = [['all', 'All'], ['pending', 'Waiting'], ['assigned', 'Assigned'], ['on_way', 'On the way'], ['late', 'Late'], ['delivered', 'Delivered'], ['cancelled', 'Cancelled']];
  return '<div class="ordp-tabs" role="tablist" aria-label="Order status">' + list.map(function (o) {
    var on = S.f.tab === o[0];
    return '<button type="button" role="tab" class="ordp-tab' + (o[0] === 'late' && c[o[0]] ? ' hot' : '') + '" data-tab="' + o[0] + '" aria-selected="' + on + '"><span>' + o[1] + '</span> <span class="num">' + fmt(c[o[0]]) + '</span></button>';
  }).join('') + '</div>';
}
function sel(id, label, opts, cur, icon) {
  return '<label class="ordp-sel">' + (icon ? ic(icon) : '') + '<select id="' + id + '" aria-label="' + esc(label) + '">' + opts.map(function (o) {
    return '<option value="' + esc(o[0]) + '"' + (String(cur) === String(o[0]) ? ' selected' : '') + '>' + esc(o[1]) + '</option>';
  }).join('') + '</select>' + ic('down', 'ordp-caret') + '</label>';
}
function tools() {
  var f = S.f;
  var h = '<div class="ordp-tools"><label class="ordp-search">' + ic('search') + '<input id="ordp-q" type="search" value="' + esc(f.q) + '" placeholder="Search code, name or phone" aria-label="Search code, name or phone" autocomplete="off"></label>' +
    sel('ordp-days', 'Period', [[1, 'Today'], [7, 'Last 7 days'], [30, 'Last 30 days'], [0, 'All time']], f.days, 'calendar') +
    sel('ordp-pay', 'Payment', [['any', 'Payment: any'], ['cash', 'Payment: cash'], ['online', 'Payment: online'], ['paid', 'Payment: paid'], ['unpaid', 'Payment: not paid'], ['to_confirm', 'Payment: to confirm']], f.pay) + '</div>';
  var nf = (f.kind !== 'any' ? 1 : 0) + (f.courier !== 'any' ? 1 : 0);
  h += '<div class="ordp-tools2"><button type="button" class="ordp-btn quiet" data-more aria-expanded="' + S.more + '">' + ic('filter') + 'More filters' + (nf ? ' <span class="ordp-badge num">' + nf + '</span>' : '') + '</button>' +
    '<span class="ordp-grow"></span>' +
    '<button type="button" class="ordp-btn main" data-phone-order>' + ic('phone') + 'New phone order</button>' +
    '<span class="ordp-pop"><button type="button" class="ordp-btn" data-cols aria-expanded="' + !!S.colsOpen + '" aria-haspopup="true">' + ic('columns') + 'Columns</button>' +
    (S.colsOpen ? '<div class="ordp-popbox" role="group" aria-label="Columns">' + [['courier', 'Courier'], ['pay', 'Payment'], ['total', 'Total']].map(function (c) {
      return '<label class="ordp-chk"><input type="checkbox" data-col="' + c[0] + '"' + (S.cols[c[0]] ? ' checked' : '') + '><span>' + c[1] + '</span></label>';
    }).join('') + '</div>' : '') + '</span>' +
    '<button type="button" class="ordp-btn" data-export>' + ic('download') + 'Export CSV</button></div>';
  if (S.more) {
    h += '<div class="ordp-morebox">' + sel('ordp-kind', 'Type', [['any', 'All types'], ['order', 'Shop orders'], ['package', 'Packages']], f.kind) +
      sel('ordp-cour', 'Courier', [['any', 'Any courier'], ['none', 'No courier yet']], f.courier) +
      '<button type="button" class="ordp-link" data-clear>Clear all filters</button></div>';
  }
  return h;
}
function row(r) {
  var st = statusOf(r), pm = PAYS[r.pay_state] || PAYS.none, on = S.openId === r.id, c = S.cols;
  return '<tr class="' + (on ? 'on' : '') + '" data-open="' + r.id + '"><td><button type="button" class="ordp-code" data-open="' + r.id + '" aria-label="Open order ' + esc(r.code) + '"' + (on ? ' aria-current="true"' : '') + '>' + esc(r.code) + '</button>' +
    '<small>' + esc(nice(r.sub)) + (r.sub ? ' \u00b7 ' : '') + '<span class="num">' + esc(when(r.placed_at)) + '</span></small></td>' +
    '<td><b>' + esc(r.customer_name || '-') + '</b><small class="num">' + esc(mask(r.customer_phone)) + '</small></td>' +
    (c.courier ? '<td class="c-cour">' + (r.courier_name ? '<b>' + esc(r.courier_name) + '</b>' : '<span class="ordp-dim">Not assigned</span>') + '</td>' : '') +
    '<td>' + pill(st[0], st[1]) + '</td>' +
    (c.pay ? '<td><b>' + esc(PAYM[r.pay_method] || r.pay_method || '-') + '</b><small class="' + pm[1] + '">' + esc(pm[0]) + '</small></td>' : '') +
    (c.total ? '<td class="r num"><b>' + fmt(r.total, 2) + '</b></td>' : '') + '</tr>';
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
  var h = '<div class="ordp-card"><div class="ordp-tw"><table class="ordp-t"><thead><tr><th scope="col">Order</th><th scope="col">Customer</th>' + (c.courier ? '<th scope="col" class="c-cour">Courier</th>' : '') + '<th scope="col">Status</th>' + (c.pay ? '<th scope="col">Payment</th>' : '') +
    (c.total ? '<th scope="col" class="r" aria-sort="' + (srt === 'total_desc' ? 'descending' : srt === 'total_asc' ? 'ascending' : 'none') + '"><button type="button" class="ordp-sort" data-sort>Total, ETB ' + ic(srt === 'total_asc' ? 'up' : 'down') + '</button></th>' : '') + '</tr></thead><tbody>';
  if (!d.rows.length) {
    var any = S.f.q || S.f.tab !== 'all' || S.f.pay !== 'any' || S.f.kind !== 'any' || S.f.courier !== 'any' || S.f.days !== 0;
    h += '<tr><td colspan="6" class="ordp-empty">' + ic('package') + '<b>No orders here</b><span>' + (any ? 'Nothing matches these filters.' : 'Orders will appear as customers place them.') + '</span>' +
      (any ? '<button type="button" class="ordp-btn" data-clear>Clear all filters</button>' : '') + '</td></tr>';
  } else h += d.rows.map(row).join('');
  return h + '</tbody></table></div>' + pager(d) + '</div>';
}
/* The language walker skips <select>, so the option words stay English. Fix: put the same words in a hidden probe the walker does
   translate, then copy the result into each option. English needs nothing. */
var probeObs = {};
function trSel(root, pid) {
  var L = window.EtelLangs; pid = pid || 'ordp-probe';
  if (probeObs[pid]) { probeObs[pid].disconnect(); probeObs[pid] = null; }
  if (!L || !L.get || L.get() === 'en' || !window.MutationObserver) return;
  var probe = document.getElementById(pid);
  if (!probe) { probe = document.createElement('div'); probe.id = pid; probe.hidden = true; probe.setAttribute('aria-hidden', 'true'); document.body.appendChild(probe); }
  probe.textContent = '';
  var pairs = [];
  Array.prototype.forEach.call(root.querySelectorAll('.ordp-sel select option'), function (o) {
    var sp = document.createElement('span'); sp.textContent = o.textContent; probe.appendChild(sp); pairs.push([o, sp, o.textContent]);
  });
  function apply() { pairs.forEach(function (x) { var t = x[1].textContent; if (t && t !== x[2] && x[0].textContent !== t) x[0].textContent = t; }); }
  probeObs[pid] = new MutationObserver(apply);
  probeObs[pid].observe(probe, { childList: true, subtree: true, characterData: true });
  apply();
}
P.trSel = trSel;
function paint(keep) {
  var root = build(); if (!root) return;
  var focusQ = document.activeElement && document.activeElement.id === 'ordp-q', pos = focusQ ? document.activeElement.selectionStart : 0;
  var d = S.data, h = '';
  h += tabs(d ? d.counts : { all: 0, pending: 0, assigned: 0, on_way: 0, late: 0, delivered: 0, cancelled: 0 });
  h += tools();
  if (!navigator.onLine) h += '<div class="ordp-msg" role="status">' + ic('signal') + '<span>You are offline. These are the last orders we had.</span></div>';
  if (S.err && !d) h += '<div class="ordp-msg bad" role="alert">' + ic('alert') + '<span>' + esc(S.err) + '</span><button type="button" class="ordp-btn" data-retry>Try again</button></div>';
  else if (!d) { var sk = ''; for (var i = 0; i < 8; i++) sk += '<div class="ordp-skel"></div>'; h += '<div class="ordp-card" aria-busy="true"><div class="ordp-skels">' + sk + '</div></div>'; }
  else {
    if (S.err) h += '<div class="ordp-msg" role="status">' + ic('alert') + '<span>' + esc(S.err) + ' Showing the last orders.</span><button type="button" class="ordp-btn" data-retry>Try again</button></div>';
    h += table(d);
  }
  root.innerHTML = h;
  trSel(root);
  if (focusQ) { var q = document.getElementById('ordp-q'); if (q) { q.focus(); try { q.setSelectionRange(pos, pos); } catch (e) { /* ignore */ } } }
}
function load(now, resetView) {
  if (!panel()) return;
  if (S.busy && !now) return;
  S.busy = true; var my = ++seq;
  api('admin_orders_page', { tab: S.f.tab, q: S.f.q, days: S.f.days, pay: S.f.pay, kind: S.f.kind, courier: S.f.courier, sort: S.f.sort, page: S.f.page, per: 10 }).then(function (r) {
    if (my !== seq) return;
    S.busy = false;
    if (r.ok && r.data) { S.data = r.data; S.f.page = r.data.page; S.err = ''; S.at = Date.now(); }
    else S.err = r.msg || 'Could not load the orders.';
    paint();
  }, function () { if (my !== seq) return; S.busy = false; S.err = 'Could not reach the server.'; paint(); });
  if (resetView || !S.data) paint();
}

/* ---------- Export CSV (everything that matches the filters, not only the page) ---------- */
function csvCell(v) {
  v = String(v == null ? '' : v);
  if (/^[=@\t\r]/.test(v) || (/^[+\-]/.test(v) && !/^[+\-]?\d[\d .]*$/.test(v))) v = "'" + v;
  return /[",\n\r]/.test(v) ? '"' + v.replace(/"/g, '""') + '"' : v;
}
function exportCsv(btn) {
  btn.disabled = true;
  var f = S.f;
  api('admin_orders_page', { tab: f.tab, q: f.q, days: f.days, pay: f.pay, kind: f.kind, courier: f.courier, sort: f.sort, export: 1 }).then(function (r) {
    btn.disabled = false;
    if (!r.ok || !r.data) { if (K()) K().toast(r.msg || 'Could not export.', true); return; }
    var lines = [['Order', 'Type', 'Placed', 'Customer', 'Phone', 'Courier', 'Status', 'Payment method', 'Payment', 'Total ETB'].join(',')];
    r.data.rows.forEach(function (o) {
      lines.push([o.code, o.kind, o.placed_at, o.customer_name, o.customer_phone, o.courier_name, statusOf(o)[0], PAYM[o.pay_method] || o.pay_method, (PAYS[o.pay_state] || PAYS.none)[0], o.total.toFixed(2)].map(csvCell).join(','));
    });
    var blob = new Blob(['\ufeff' + lines.join('\r\n')], { type: 'text/csv;charset=utf-8' });
    var a = document.createElement('a');
    a.href = URL.createObjectURL(blob); a.download = 'orders-' + (r.data.generated_at || '').slice(0, 10) + '.csv';
    document.body.appendChild(a); a.click();
    setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 500);
    if (K()) K().toast('Exported ' + r.data.rows.length + ' orders');
  }, function () { btn.disabled = false; });
}

/* ---------- opened from the dashboard ("Late orders") or from the old filters ---------- */
document.addEventListener('admin:filter', function (e) {
  var d = e.detail || {}; if (d.page !== 'orders') return;
  S.f = JSON.parse(JSON.stringify(DEF));
  var fl = d.filter || '';
  if (['late', 'pending', 'assigned', 'on_way', 'delivered', 'cancelled'].indexOf(fl) >= 0) S.f.tab = fl;
  else if (fl === 'unassigned') S.f.courier = 'none';
  else if (fl === 'confirm') S.f.pay = 'to_confirm';
  var per = { today: 1, '7d': 7, '30d': 30, all: 0 }[d.period || ''];
  if (per !== undefined) S.f.days = per;
  if (S.openId && P.dr) P.dr.close();
  S.data = null;
});

P.go = go; P.load = load; P.paint = paint; P.build = build;
function tick() { if (visible() && !S.openId && Date.now() - S.at > 30000) load(); }
function install() {
  if (!panel()) return;
  build();
  var orig = window.switchPage;
  if (typeof orig === 'function' && !orig._ordp) {
    window.switchPage = function (page) { var r = orig.apply(this, arguments); if (page === 'orders') load(true); else if (S.openId && P.dr) P.dr.close(); return r; };
    window.switchPage._ordp = true;
  }
  var lo = window.loadOrders;
  window.loadOrders = function () { var r = typeof lo === 'function' ? lo.apply(this, arguments) : undefined; if (visible()) load(true); return r; };
  window.addEventListener('online', function () { if (visible()) load(true); });
  window.addEventListener('offline', function () { if (S.data) paint(true); });
  document.addEventListener('visibilitychange', function () { if (visible()) tick(); });
  if (!timer) timer = setInterval(tick, 15000);
  if (visible()) load(true); else paint();
}

window.AdminOrders = { reload: function () { load(true); }, open: function (id) { if (P.dr) P.dr.open(id); } };
if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', install); else install();
})();
