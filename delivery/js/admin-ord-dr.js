/* ============================================================
   ETEL Admin - Orders side drawer (Phase 2, picture 2). Loaded after js/admin-ord.js, which owns the list.
   Reads admin_order_detail + admin_order_extra and keeps EVERY old order action, with the SAME server actions as the old board:
   admin_assign_courier, admin_take_back_order, admin_update_order, admin_force_confirm, admin_cancel_order, printOrderReceiptUI.
   Every server value goes through esc() before it is put into HTML.
   ============================================================ */
(function () {
'use strict';
var P = window.AdminOrdP; if (!P) return;
var S = P.S, esc = P.esc, ic = P.ic, fmt = P.fmt, K = P.K, mask = P.mask, hhmm = P.hhmm, statusOf = P.statusOf, pill = P.pill, NEXT = P.NEXT, VEH = P.VEH, api = P.api, go = P.go;
var lastId = null;

/* ---------- the side drawer ---------- */
function drEl() { return document.getElementById('ordp-dr'); }
function openOrder(id, from) {
  if (!id) return;
  P.build();
  if (from) lastId = id;
  S.openId = id; S.detail = null; S.extra = null; S.derr = ''; S.assigning = false; S.menu = false;
  document.body.classList.add('ordp-dr-open');
  var dr = drEl(); dr.hidden = false;
  drawer();
  P.paint(true);
  var my = id;
  Promise.all([api('admin_order_detail', { id: id }), api('admin_order_extra', { id: id })]).then(function (a) {
    if (S.openId !== my) return;
    if (a[0].ok && a[0].data && a[0].data.order) { S.detail = a[0].data; S.extra = a[1].ok ? a[1].data : {}; }
    else S.derr = a[0].msg || 'Could not load this order.';
    drawer();
  }, function () { if (S.openId === my) { S.derr = 'Could not reach the server.'; drawer(); } });
}
function closeDrawer() {
  S.openId = null; S.detail = null; S.menu = false;
  var dr = drEl(); if (dr) dr.hidden = true;
  document.body.classList.remove('ordp-dr-open');
  P.paint(true);
  var back = lastId ? document.querySelector('#ordp .ordp-code[data-open="' + lastId + '"]') : null;
  if (back) back.focus();
}
function steps(o, shop, x) {
  var cancelled = o.status === 'cancelled', hasC = !!(o.courier_accepted_at || (S.detail && S.detail.courier));
  var list = [['Placed by customer', true, hhmm(o.placed_at)]];
  if (shop) list.push(['Accepted by ' + (shop.business_name || 'the shop'), !!shop.accepted_at || ['accepted', 'ready', 'picked_up', 'completed'].indexOf(String(shop.assign_status)) >= 0, hhmm(shop.accepted_at)]);
  list.push([hasC ? 'Courier assigned' : 'Waiting for a courier', hasC, hhmm(o.courier_accepted_at)]);
  list.push(['Picked up', ['picked_up', 'in_transit', 'delivered'].indexOf(o.status) >= 0, hhmm(shop && shop.pickup_scanned_at)]);
  list.push(['Delivered', o.status === 'delivered', hhmm(o.delivered_at)]);
  var cur = -1; if (!cancelled) for (var i = 0; i < list.length; i++) if (!list[i][1]) { cur = i; break; }
  var h = list.map(function (s, i) {
    var cls = s[1] ? 'done' : (i === cur ? 'now' : '');
    return '<li class="' + cls + (cancelled && !s[1] ? ' off' : '') + '"><span class="ordp-dot">' + (s[1] ? ic('check') : '') + '</span><span class="ordp-st">' + esc(s[0]) + '</span><span class="ordp-tm num">' + (s[1] ? esc(s[2]) : (i === cur ? 'now' : '')) + '</span></li>';
  }).join('');
  if (cancelled) h += '<li class="bad"><span class="ordp-dot">' + ic('x') + '</span><span class="ordp-st">Cancelled</span><span class="ordp-tm num">' + esc(hhmm(o.cancelled_at)) + '</span></li>';
  return h;
}
function kv(rows) { return '<dl class="ordp-kv">' + rows.filter(function (r) { return r[1]; }).map(function (r) { return '<dt>' + r[0] + '</dt><dd>' + r[1] + '</dd>'; }).join('') + '</dl>'; }
function payNote(d, x) {
  var o = d.order, p = (x.payments || [])[0], st = x.pay_state, tot = fmt(o.money && o.money.fare_total != null ? o.money.fare_total : x.total, 2);
  if (!p) return st === 'to_confirm' ? '<div class="ordp-note info">' + ic('wallet') + '<div><b>Payment to confirm</b><span>We are waiting for the payment proof.</span></div></div>' : '';
  var name = p.source === 'telebirr' ? 'Telebirr' : String(p.bank || 'Bank').toUpperCase();
  var line = p.status === 'pending' ? 'customer says ETB ' + fmt(p.amount, 2) + ' sent' : (p.status === 'verified' ? 'payment confirmed, ETB ' + fmt(p.amount, 2) : 'payment was rejected');
  var sub = (p.amount_match ? 'Amount matches the order total.' : 'Amount does not match the order total (ETB ' + tot + ').') + (p.ref_used_elsewhere ? ' This reference is on another payment.' : (p.reference ? ' Reference used once.' : ''));
  var bad = !p.amount_match || p.ref_used_elsewhere || p.status === 'rejected';
  return '<div class="ordp-note ' + (bad ? 'warn' : 'info') + '">' + ic('wallet') + '<div><b>' + esc(name) + ': ' + esc(line) + '</b><span>' + esc(sub) + '</span>' +
    (p.status === 'pending' ? '<button type="button" class="ordp-link" data-go="payments">Open Payments</button>' : '') + '</div></div>';
}
function drawer() {
  var dr = drEl(); if (!dr || !S.openId) return;
  var d = S.detail, row0 = null;
  if (S.data) S.data.rows.forEach(function (r) { if (r.id === S.openId) row0 = r; });
  var code = d ? d.order.order_code : (row0 ? row0.code : '');
  var head = '<div class="ordp-dr-h"><div><span class="ordp-eyebrow">' + (d && /^\[Phone order\]/.test(d.order.notes || '') ? 'Phone order' : (d && d.order.kind === 'package' ? 'Package' : 'Order')) + '</span><h2 id="ordp-dr-title">' + esc(code || '...') + '</h2></div>' +
    '<button type="button" class="ordp-x" data-close aria-label="Close">' + ic('x') + '</button></div>';
  if (S.derr) { dr.innerHTML = head + '<div class="ordp-dr-b"><div class="ordp-msg bad" role="alert">' + ic('alert') + '<span>' + esc(S.derr) + '</span><button type="button" class="ordp-btn" data-dretry>Try again</button></div></div>'; focusHead(dr); return; }
  if (!d) { dr.innerHTML = head + '<div class="ordp-dr-b" aria-busy="true"><div class="ordp-skel"></div><div class="ordp-skel"></div><div class="ordp-skel"></div></div>'; focusHead(dr); return; }
  var o = d.order, x = S.extra || {}, c = d.controls || {}, mo = o.money || {};
  var late = !!x.late && o.status !== 'delivered' && o.status !== 'cancelled';
  var st = statusOf({ status: o.status, late: late });
  var chips = pill(st[0], st[1]) + (x.pay_state === 'to_confirm' ? '<span class="ordp-pill info">Payment to confirm</span>' : '');
  var b = '<div class="ordp-chips">' + chips + '</div>';
  var hasC = !!d.courier;
  if (late) {
    var online = x.couriers_online;
    b += '<div class="ordp-note warn">' + ic('clock') + '<div><b>' + (x.age_min != null ? x.age_min + ' min since placed, ' : '') + (hasC ? 'not delivered yet' : 'no courier yet') + '</b>' +
      (!hasC && online != null ? '<span>' + (online === 0 ? 'No courier is online now.' : online + (online === 1 ? ' courier is' : ' couriers are') + ' online now.') + '</span>' : '') + '</div></div>';
  }
  b += '<section><h3>Progress</h3><ul class="ordp-steps">' + steps(o, d.shop, x) + '</ul></section>';
  var veh = x.vehicle_class ? (VEH[x.vehicle_class] || x.vehicle_class) : (d.courier && d.courier.vehicle_type ? (VEH[d.courier.vehicle_type] || d.courier.vehicle_type) : '');
  var ppl = [['Customer', d.customer ? esc(d.customer.name) + ' \u00b7 <span class="num">' + esc(mask(d.customer.phone)) + '</span>' : ''],
    ['Shop', d.shop ? esc(d.shop.business_name) + (o.from_zone ? ' \u00b7 ' + esc(o.from_zone) : '') : (o.from_zone ? esc(o.from_zone) : '')],
    ['Recipient', o.kind === 'package' && (o.recipient_name || o.recipient_phone) ? esc(o.recipient_name) + (o.recipient_phone ? ' \u00b7 <span class="num">' + esc(mask(o.recipient_phone)) + '</span>' : '') : ''],
    ['Deliver to', esc(o.recipient_address || o.to_zone || '')],
    ['Notes', esc(String(o.notes || '').replace(/^\[Phone order\]\s*/, ''))],
    ['Courier', hasC ? esc(d.courier.name || 'Courier') + ' \u00b7 ' + esc(d.courier.courier_code) : '<span class="ordp-dim">Not assigned</span>'],
    ['Vehicle', esc(veh)]];
  b += '<section><h3>People</h3>' + kv(ppl) + '</section>';
  var m = '';
  if (d.items && d.items.length) m += '<tr><td>' + d.items.reduce(function (a, i) { return a + (parseInt(i.quantity, 10) || 0); }, 0) + ' items</td><td class="num">' + fmt(mo.subtotal, 2) + '</td></tr>';
  if (mo.delivery_fee) m += '<tr><td>Delivery fee</td><td class="num">' + fmt(mo.delivery_fee, 2) + '</td></tr>';
  if (mo.service_charge) m += '<tr><td>Service fee</td><td class="num">' + fmt(mo.service_charge, 2) + '</td></tr>';
  if (mo.cancel_fee) m += '<tr><td>Cancel fee</td><td class="num">' + fmt(mo.cancel_fee, 2) + '</td></tr>';
  m += '<tr class="tot"><td>Total, ETB</td><td class="num">' + fmt(mo.fare_total, 2) + '</td></tr>';
  b += '<section><h3>Money</h3><table class="ordp-money">' + m + '</table>' + payNote(d, x) + '</section>';
  if (d.items && d.items.length) b += '<section><h3>Items</h3><ul class="ordp-items">' + d.items.map(function (i) { return '<li><span>' + esc(i.quantity) + ' \u00d7 ' + esc(i.item_name) + '</span><span class="num">' + fmt(i.subtotal, 2) + '</span></li>'; }).join('') + '</ul></section>';
  if (o.status === 'cancelled') b += '<section><h3>Cancellation</h3>' + kv([['Reason', esc(String(o.cancel_reason || '').replace(/_/g, ' '))], ['By', esc(o.cancelled_by || '')], ['Note', esc(o.cancel_note || '')]]) + '</section>';
  if (S.assigning) {
    b += '<section class="ordp-assign" id="ordp-assign"><h3>' + (hasC ? 'Reassign courier' : 'Assign a courier') + '</h3>' + (d.couriers && d.couriers.length ?
      '<select data-courier aria-label="Courier to assign">' + d.couriers.map(function (cr) {
        return '<option value="' + esc(cr.id) + '"' + (d.courier && String(d.courier.id) === String(cr.id) ? ' selected' : '') + '>' + esc((cr.name || 'Courier') + ' \u00b7 ' + cr.courier_code + ' \u00b7 ' + cr.status + (cr.zone ? ' \u00b7 ' + cr.zone : '')) + '</option>';
      }).join('') + '</select><div class="ordp-row2"><button type="button" class="ordp-btn main" data-assign-go>Assign</button><button type="button" class="ordp-btn" data-assign-no>Cancel</button></div>'
      : '<p class="ordp-dim">No approved courier is available to assign.</p><button type="button" class="ordp-btn" data-assign-no>Close</button>') + '</section>';
  }
  if (d.log && d.log.length) b += '<section><h3>History</h3><ul class="ordp-log">' + d.log.map(function (l) {
    return '<li><b>' + esc(String(l.action || '').replace(/_/g, ' ')) + '</b>' + (l.detail ? ' \u2014 ' + esc(l.detail) : '') + '<small>' + esc(l.admin_name || 'Staff') + ' \u00b7 ' + esc(String(l.created_at || '').slice(0, 16)) + '</small></li>';
  }).join('') + '</ul></section>';
  // footer: one main action, Call, and the rest in the menu
  var nx = NEXT[o.status], main;
  if (c.can_assign) main = '<button type="button" class="ordp-main" data-assign>' + ic('bike') + (hasC ? 'Reassign courier' : 'Assign a courier') + '</button>';
  else if (nx) main = '<button type="button" class="ordp-main" data-next="' + nx[0] + '">' + ic('check') + nx[1] + '</button>';
  else main = '<button type="button" class="ordp-main" data-print>' + ic('receipt') + 'Print receipt</button>';
  var ph = d.customer && d.customer.phone ? '<a class="ordp-btn" href="tel:' + esc(d.customer.phone) + '">' + ic('phone') + 'Call</a>' : '';
  var items = [];
  if (c.can_take_back) items.push('<button type="button" role="menuitem" data-takeback>Take back from courier</button>');
  if (nx && c.can_assign) items.push('<button type="button" role="menuitem" data-next="' + nx[0] + '">' + esc(nx[1]) + '</button>');
  (d.confirmations || []).forEach(function (cf) { if (cf.status === 'pending') items.push('<button type="button" role="menuitem" data-force="' + esc(cf.id) + '">Force confirm: ' + esc(cf.type) + '</button>'); });
  if (c.can_assign || nx) items.push('<button type="button" role="menuitem" data-print>Print receipt</button>');
  if (c.can_cancel) items.push('<button type="button" role="menuitem" class="danger" data-cancel>Cancel order...</button>');
  var foot = '<div class="ordp-dr-f">' + main + ph + (items.length ? '<span class="ordp-pop"><button type="button" class="ordp-btn icon" data-menu aria-label="More actions" aria-haspopup="menu" aria-expanded="' + S.menu + '">' + ic('more') + '</button>' +
    (S.menu ? '<div class="ordp-menu" role="menu">' + items.join('') + '</div>' : '') + '</span>' : '') + '</div>';
  var keep = dr.querySelector('.ordp-dr-b'), sc = keep ? keep.scrollTop : 0;
  dr.innerHTML = head + '<div class="ordp-dr-b">' + b + '</div>' + foot;
  var nb = dr.querySelector('.ordp-dr-b'); if (nb && keep && !keep.getAttribute('aria-busy')) nb.scrollTop = sc;
  if (S.assigning) { var as = document.getElementById('ordp-assign'); if (as && as.scrollIntoView) as.scrollIntoView({ block: 'nearest' }); }
  focusHead(dr);
}
function focusHead(dr) { if (!dr.contains(document.activeElement)) { var x = dr.querySelector('[data-close]'); if (x) x.focus(); } }

function refreshAfter() {
  var id = S.openId;
  P.load(true);
  if (id) { S.assigning = false; S.menu = false; S.detail = null; openOrder(id); }
}
function act(action, body, okMsg) {
  var k = K();
  return api(action, body).then(function (r) {
    if (r.ok) { if (k) k.toast(okMsg); refreshAfter(); return true; }
    if (k) k.toast(r.msg || 'Something went wrong.', true);
    return false;
  });
}
function onDrawerClick(e) {
  var t = e.target.closest ? e.target : null; if (!t) return;
  var d = S.detail, k = K(), b;
  if (t.closest('[data-close]')) { closeDrawer(); return; }
  if (t.closest('[data-dretry]')) { openOrder(S.openId); return; }
  if ((b = t.closest('[data-go]'))) { go(b.getAttribute('data-go')); return; }
  if (S.menu && !t.closest('.ordp-menu') && !t.closest('[data-menu]')) { S.menu = false; drawer(); }
  if (t.closest('[data-menu]')) { S.menu = !S.menu; drawer(); var f = drEl().querySelector(S.menu ? '.ordp-menu button' : '[data-menu]'); if (f) f.focus(); return; }
  if (!d || !d.order) return;
  var oid = d.order.id;
  if (t.closest('[data-assign]')) { S.assigning = true; S.menu = false; drawer(); return; }
  if (t.closest('[data-assign-no]')) { S.assigning = false; drawer(); return; }
  if (t.closest('[data-assign-go]')) {
    var sl = drEl().querySelector('[data-courier]'); if (!sl) return;
    b = t.closest('[data-assign-go]'); b.disabled = true;
    act('admin_assign_courier', { order_id: oid, courier_id: parseInt(sl.value, 10) }, 'Courier assigned').then(function (ok) { if (!ok) b.disabled = false; });
    return;
  }
  S.menu = false;
  if (t.closest('[data-takeback]')) {
    k.confirm({ title: 'Take this order back?', text: 'The courier is released and the order goes back to the waiting list.', label: 'Take back' }).then(function (r) { if (r) act('admin_take_back_order', { order_id: oid }, 'Order taken back'); else drawer(); });
  } else if ((b = t.closest('[data-next]'))) {
    var nx = b.getAttribute('data-next'), lab = NEXT[d.order.status] ? NEXT[d.order.status][1] : 'Update the order';
    k.confirm({ title: lab + '?', text: 'This changes the order for the customer and the courier too.', label: 'Yes, update' }).then(function (r) { if (r) act('admin_update_order', { order_id: oid, status: nx }, 'Order updated'); else drawer(); });
  } else if ((b = t.closest('[data-force]'))) {
    var cid = parseInt(b.getAttribute('data-force'), 10);
    k.confirm({ title: 'Force this confirmation?', text: 'Use this only when the shop or customer cannot confirm. It is written to the staff log.', label: 'Force confirm', danger: true }).then(function (r) { if (r) act('admin_force_confirm', { conf_id: cid }, 'Confirmation forced'); else drawer(); });
  } else if (t.closest('[data-print]')) {
    drawer();
    if (typeof printOrderReceiptUI === 'function') printOrderReceiptUI(oid); else k.toast('Printing is not available here.', true);
  } else if (t.closest('[data-cancel]')) {
    var reasons = d.cancel_reasons || {}, ch = Object.keys(reasons).map(function (x) { return [x, reasons[x]]; });
    k.confirm({ title: 'Cancel ' + d.order.order_code + '?', text: 'The courier is released and a refund is flagged if the customer paid online.', label: 'Cancel order', danger: true, choices: ch, reason: 'Note for the record (optional)' }).then(function (r) {
      if (r) act('admin_cancel_order', { order_id: oid, reason: r.choice || 'other', note: r.reason }, 'Order cancelled'); else drawer();
    });
  } else drawer();
}

document.addEventListener('keydown', function (e) {
  if (e.key === 'Escape' && S.openId && !document.querySelector('.ak-modal')) { if (S.menu) { S.menu = false; drawer(); } else closeDrawer(); }
});
P.dr = { open: openOrder, close: closeDrawer, click: onDrawerClick };
})();
