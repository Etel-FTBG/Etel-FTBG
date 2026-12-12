/* ============================================================
   ETEL Service Giver app - Orders screen (Phase 2). Loaded after js/servicegiver.js and js/servicegiver-i18n.js.
   It only changes how orders are DRAWN: tabs New / Preparing / Ready / On the way / Done, one gold button for the next step, a quiet
   Decline, Details. It calls no server action itself: every button uses the old guarded functions of servicegiver.js through _ea()
   (sgUpdateStatus, openDecline, openSgOrder, sgReprintTicket). The same list is drawn on the Orders page and (short) on the dashboard.
   Every server value goes through escapeHtml() before it is put into HTML.
   ============================================================ */
(function () {
'use strict';
if (typeof window.renderAllOrders !== 'function' || typeof window.escapeHtml !== 'function') return;
var TABS = [['all', 'All'], ['new', 'New'], ['preparing', 'Preparing'], ['ready', 'Ready'], ['onway', 'On the way'], ['done', 'Done']];
var GROUP = { pending: 'new', preparing: 'preparing', accepted: 'ready', ready: 'ready', assigned: 'ready', picked_up: 'onway', in_transit: 'onway', delivered: 'done', cancelled: 'done', rejected: 'done' };
var PILL = { pending: 'warn', preparing: 'info', accepted: 'info', ready: 'info', assigned: 'info', picked_up: 'info', in_transit: 'info', delivered: 'ok', cancelled: 'bad', rejected: 'bad' };
var tab = null;   // null = not chosen yet: New when something waits, else All
function ic(n) { return '<svg class="e-ic" aria-hidden="true" width="18" height="18"><use href="img/etel-icons.svg#i-' + n + '"/></svg>'; }
/* the old texts start with an emoji or a symbol: show them without it */
function plain(k) { var t = ''; try { t = window.sgT(k) || ''; } catch (e) { /* none */ } return t.replace(/^[^A-Za-z\u1200-\u137F0-9]+/, '').replace(/\s+/g, ' ').trim(); }
function money(n) { return 'Br ' + Number(n || 0).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 }); }
function when(o) { return typeof window.sgPlacedAt === 'function' ? window.sgPlacedAt(o) : ''; }
function grp(o) { return GROUP[o.status || 'pending'] || 'ready'; }
function pill(status) {
  var key = 'sg_st_' + status, label = status;
  var t = plain(key); if (t && t !== key) label = t;
  return '<span class="sgo-pill ' + (PILL[status] || 'muted') + '">' + window.escapeHtml(String(label).replace(/_/g, ' ')) + '</span>';
}
function counts(list) {
  var c = { all: list.length, new: 0, preparing: 0, ready: 0, onway: 0, done: 0 };
  list.forEach(function (o) { c[grp(o)]++; });
  return c;
}
function card(o) {
  var st = o.status || 'pending', id = o.order_id || o.id, g = GROUP[st] || 'ready', b = '';
  if (st === 'pending') b += '<button type="button" class="sgo-main" ' + _ea('sgUpdateStatus', [id, 'preparing']) + '>' + ic('flame') + window.escapeHtml(plain('sg_start_prep')) + '</button>';
  if (st === 'preparing') b += '<button type="button" class="sgo-main" ' + _ea('sgUpdateStatus', [id, 'accepted']) + '>' + ic('check') + 'Mark ready' + '</button>';
  var sec = '';
  if (st === 'preparing') sec += '<button type="button" class="sgo-quiet owner-only-btn" ' + _ea('sgReprintTicket', [id]) + '>' + window.escapeHtml(plain('sg_reprint')) + '</button>';
  sec += '<button type="button" class="sgo-quiet" ' + _ea('openSgOrder', [id]) + '>' + window.escapeHtml(plain('sg_od_details')) + '</button>';
  if (st === 'pending' || st === 'preparing') sec += '<button type="button" class="sgo-danger" ' + _ea('openDecline', [id]) + '>' + window.escapeHtml(plain('sg_decline')) + '</button>';
  return '<article class="sgo-card ' + g + '"><header><div><b class="sgo-code">' + window.escapeHtml(o.order_code || ('#' + id)) + '</b><small>' + window.escapeHtml(when(o)) + '</small></div>' + pill(st) + '</header>' +
    '<div class="sgo-total"><span>Total</span><b>' + window.escapeHtml(money(o.fare_total)) + '</b></div>' +
    (o.notes ? '<p class="sgo-note">' + ic('message') + '<span>' + window.escapeHtml(o.notes) + '</span></p>' : '') +
    '<div class="sgo-acts">' + b + '<div class="sgo-sec">' + sec + '</div></div></article>';
}
function drawAll(orders) {
  var box = document.getElementById('orders-container'); if (!box) return;
  var list = orders || [], c = counts(list);
  if (tab === null) tab = c.new ? 'new' : 'all';
  var shown = list.filter(function (o) { return tab === 'all' || grp(o) === tab; });
  var h = '<div class="sgo"><div class="sgo-tabs" role="tablist" aria-label="Order status">' + TABS.map(function (t) {
    return '<button type="button" role="tab" class="sgo-tab' + (t[0] === 'new' && c.new ? ' hot' : '') + '" data-sgo-tab="' + t[0] + '" aria-selected="' + (tab === t[0]) + '"><span>' + t[1] + '</span> <b>' + c[t[0]] + '</b></button>';
  }).join('') + '</div>';
  if (!shown.length) h += '<div class="sgo-empty">' + ic('package') + '<b>' + (list.length ? 'Nothing here' : 'No orders yet') + '</b><span>' + (list.length ? 'No orders in this tab right now.' : 'New orders will appear here with a sound.') + '</span></div>';
  else h += '<div class="sgo-grid">' + shown.map(card).join('') + '</div>';
  box.innerHTML = h + '</div>';
}
function drawRecent(orders) {
  var box = document.getElementById('recent-orders-container'); if (!box) return;
  if (!orders || !orders.length) { box.innerHTML = '<div class="sgo-empty">' + ic('package') + '<b>No orders yet</b><span>New orders will appear here with a sound.</span></div>'; return; }
  box.innerHTML = '<ul class="sgo-recent">' + orders.map(function (o) {
    var code = o.order_code || ('#' + (o.order_id || o.id));
    return '<li><div><b class="sgo-code">' + window.escapeHtml(code) + '</b><small>' + window.escapeHtml(when(o)) + '</small></div><div class="sgo-r">' + pill(o.status || 'pending') + '<b>' + window.escapeHtml(money(o.fare_total)) + '</b></div></li>';
  }).join('') + '</ul>';
}
window.renderAllOrders = drawAll;
window.SgOrders = { showTab: function (t) { tab = t; drawAll(window._sgOrders || []); } };   // used by the dashboard button (js/servicegiver-screens.js)
window.renderRecentOrders = drawRecent;
document.addEventListener('click', function (e) {
  var t = e.target.closest ? e.target.closest('[data-sgo-tab]') : null; if (!t) return;
  tab = t.getAttribute('data-sgo-tab'); drawAll(window._sgOrders || []);
  var again = document.querySelector('#orders-container [data-sgo-tab="' + tab + '"]'); if (again) again.focus();
});
if (window._sgOrders) { drawRecent(window._sgOrders.slice(0, 5)); drawAll(window._sgOrders); }
})();
