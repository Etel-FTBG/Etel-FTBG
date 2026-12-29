/* ============================================================
   ETEL Admin - Rides side drawer (Phase 2, picture 3). Loaded after js/admin-rid.js, which owns the list.
   Reads admin_ride_extra and keeps the old ride actions with the SAME server actions: admin_cancel_ride and the manual
   completion form (window.ridesShowManualComplete). Nothing about money rules or fees is shown. Every server value goes through esc().
   ============================================================ */
(function () {
'use strict';
var R = window.AdminRidP, O = window.AdminOrdP; if (!R || !O) return;
var S = R.S, esc = O.esc, ic = O.ic, fmt = O.fmt, K = O.K, mask = O.mask, hhmm = O.hhmm, pill = O.pill, api = R.api, vname = R.vname, PAYM = R.PAYM, pct = R.pct;
var lastId = null;
function drEl() { return document.getElementById('ridp-dr'); }
function caps() { return window.ETEL_CAPS || []; }
function can(c) { var a = caps(); return a.indexOf('*') >= 0 || a.indexOf(c) >= 0; }
function openRide(id, from) {
  if (!id) return;
  R.build();
  if (from) lastId = id;
  S.openId = id; S.detail = null; S.derr = ''; S.menu = false;
  document.body.classList.add('ordp-dr-open');
  var dr = drEl(); dr.hidden = false;
  drawer(); R.paint(true);
  var my = id;
  api('admin_ride_extra', { id: id }).then(function (a) {
    if (S.openId !== my) return;
    if (a.ok && a.data && a.data.id) S.detail = a.data; else S.derr = a.msg || 'Could not load this ride.';
    drawer();
  }, function () { if (S.openId === my) { S.derr = 'Could not reach the server.'; drawer(); } });
}
function closeDrawer() {
  S.openId = null; S.detail = null; S.menu = false;
  var dr = drEl(); if (dr) dr.hidden = true;
  document.body.classList.remove('ordp-dr-open');
  R.paint(true);
  var back = lastId ? document.querySelector('#ridp .ordp-code[data-open="' + lastId + '"]') : null;
  if (back) back.focus();
}
function kv(rows) { return '<dl class="ordp-kv">' + rows.filter(function (r) { return r[1]; }).map(function (r) { return '<dt>' + r[0] + '</dt><dd>' + r[1] + '</dd>'; }).join('') + '</dl>'; }
function drawer() {
  var dr = drEl(); if (!dr || !S.openId) return;
  var d = S.detail, row0 = null;
  if (S.data) S.data.rows.forEach(function (r) { if (r.id === S.openId) row0 = r; });
  var code = d ? d.code : (row0 ? row0.code : '');
  var head = '<div class="ordp-dr-h"><div><span class="ordp-eyebrow">Ride</span><h2 id="ridp-dr-title">' + esc(code || '...') + '</h2></div><button type="button" class="ordp-x" data-close aria-label="Close">' + ic('x') + '</button></div>';
  if (S.derr) { dr.innerHTML = head + '<div class="ordp-dr-b"><div class="ordp-msg bad" role="alert">' + ic('alert') + '<span>' + esc(S.derr) + '</span><button type="button" class="ordp-btn" data-dretry>Try again</button></div></div>'; focusHead(dr); return; }
  if (!d) { dr.innerHTML = head + '<div class="ordp-dr-b" aria-busy="true"><div class="ordp-skel"></div><div class="ordp-skel"></div><div class="ordp-skel"></div></div>'; focusHead(dr); return; }
  var st = R.statusOf(d), b = '<div class="ordp-chips">' + pill(st[0], st[1]) + (d.over ? '<span class="ordp-pill bad">Final is ' + esc(d.diff_pct) + '% over quote</span>' : '') + (d.open_trip ? '<span class="ordp-pill info">Open trip</span>' : '') + (d.scheduled ? '<span class="ordp-pill muted">Scheduled</span>' : '') + '</div>';
  var drv = d.driver ? esc(d.driver.name || 'Driver') + (d.driver.plate ? ' · ' + esc(d.driver.plate) : '') : '';
  var veh = d.driver ? [d.driver.color, d.driver.make].filter(Boolean).map(esc).join(' ') : '';
  var dist = d.distance_km ? fmt(d.distance_km, 1) + ' km' + (d.driven_km && Math.abs(d.driven_km - d.distance_km) >= 0.05 ? ' (driven ' + fmt(d.driven_km, 1) + ' km)' : '') : '';
  b += '<section><h3>Trip</h3>' + kv([['Rider', esc(d.rider.name || '-') + (d.rider.phone ? ' <span class="num">' + esc(mask(d.rider.phone)) + '</span>' : '') + (d.for_other && d.for_other.name ? ' <span class="ordp-dim">for ' + esc(d.for_other.name) + '</span>' : '')],
    ['Driver', d.driver ? drv + (veh ? '<br><span class="ordp-dim">' + veh + '</span>' : '') : '<span class="ordp-dim">None yet</span>'],
    ['Route', esc(d.from || '-') + ' → ' + esc(d.to || (d.open_trip ? 'Open trip' : '-'))], ['Distance', dist ? esc(dist) : ''], ['Filled distance', d.gap_km > 0 ? esc(fmt(d.gap_km, 2) + ' km joined by a straight line (no GPS report for 1 minute or more)') : ''], ['Vehicle', esc(vname(d.vehicle))],
    ['Payment', esc(PAYM[d.pay_method] || d.pay_method || '')]]) + '</section>';
  if (d.over) b += '<div class="ordp-note bad">' + ic('alert') + '<div><b>The meter went far past the quote</b><span>Quote ETB ' + fmt(d.quote, 2) + ', charged ETB ' + fmt(d.final, 2) + '. Allowed up to ETB ' + fmt(d.limit, 2) + ' (quote + ' + esc(d.cap_pct) + '%).</span></div></div>';
  var L = d.lines || {}, m = '';
  if (L.base != null) m += '<tr><td>Base fare</td><td class="num">' + fmt(L.base, 2) + '</td></tr>';
  if (L.distance != null) m += '<tr><td>Distance</td><td class="num">' + fmt(L.distance, 2) + '</td></tr>';
  if (L.wait) m += '<tr><td>Waiting' + (L.wait_minutes ? ' (' + fmt(L.wait_minutes, 0) + ' min)' : '') + '</td><td class="num">' + fmt(L.wait, 2) + '</td></tr>';
  if (L.surge_etb) m += '<tr><td>Peak hours' + (L.surge_mult ? ' ×' + fmt(L.surge_mult, 2) : '') + '</td><td class="num">' + fmt(L.surge_etb, 2) + '</td></tr>';
  if (L.floor_topup) m += '<tr><td>Minimum fare top-up</td><td class="num">' + fmt(L.floor_topup, 2) + '</td></tr>';
  if (d.promo_discount) m += '<tr><td>Promo' + (d.promo_code ? ' ' + esc(d.promo_code) : '') + '</td><td class="num">-' + fmt(d.promo_discount, 2) + '</td></tr>';
  m += '<tr><td>Quote</td><td class="num">' + fmt(d.quote, 2) + '</td></tr>';
  if (d.agreed) m += '<tr><td>Agreed price</td><td class="num">' + fmt(d.agreed, 2) + '</td></tr>';
  if (d.final != null) m += '<tr class="tot"><td>Charged, ETB (' + esc(String(PAYM[d.pay_method] || d.pay_method || '').toLowerCase()) + ')' + (d.diff_pct != null ? ' <span class="ordp-pill ' + (d.over ? 'bad' : 'muted') + '">' + esc(pct(d.diff_pct)) + '</span>' : '') + '</td><td class="num">' + fmt(d.final, 2) + '</td></tr>';
  b += '<section><h3>Fare</h3><table class="ordp-money">' + m + '</table></section>';
  if (d.status === 'cancelled') b += '<section><h3>Cancellation</h3>' + kv([['Reason', esc(String(d.cancel_reason || '').replace(/_/g, ' '))]]) + '</section>';
  if (d.rating) b += '<section><h3>Rating</h3>' + kv([['Stars', esc(d.rating) + ' of 5'], ['Comment', esc(d.rating_comment)]]) + '</section>';
  if (d.timeline && d.timeline.length) b += '<section><h3>History</h3><ul class="ordp-log">' + d.timeline.map(function (l) { return '<li><b>' + esc(l.label) + '</b><small class="num">' + esc(String(l.at || '').slice(0, 16)) + '</small></li>'; }).join('') + '</ul></section>';
  var phone = d.rider.phone ? '<a class="ordp-main" href="tel:' + esc(d.rider.phone) + '">' + ic('phone') + 'Call rider</a>' : '<span></span>';
  var items = [];
  if (d.driver && d.driver.phone) items.push('<a role="menuitem" class="ridp-mi" href="tel:' + esc(d.driver.phone) + '">Call driver</a>');
  var openS = ['accepted', 'arrived', 'in_progress'].indexOf(d.status) >= 0;
  if (can('rides.manage') && openS && typeof window.ridesShowManualComplete === 'function') items.push('<button type="button" role="menuitem" data-manual>Complete by hand...</button>');
  if ((d.status === 'searching' && (can('rides.manage') || can('rides.book'))) || (d.status === 'accepted' && can('rides.manage'))) items.push('<button type="button" role="menuitem" class="danger" data-cancel>Cancel ride...</button>');
  var foot = '<div class="ordp-dr-f">' + phone + (items.length ? '<span class="ordp-pop"><button type="button" class="ordp-btn icon" data-menu aria-label="More actions" aria-haspopup="menu" aria-expanded="' + S.menu + '">' + ic('more') + '</button>' +
    (S.menu ? '<div class="ordp-menu" role="menu">' + items.join('') + '</div>' : '') + '</span>' : '') + '</div>';
  var keep = dr.querySelector('.ordp-dr-b'), sc = keep ? keep.scrollTop : 0;
  dr.innerHTML = head + '<div class="ordp-dr-b">' + b + '</div>' + foot;
  var nb = dr.querySelector('.ordp-dr-b'); if (nb && keep && !keep.getAttribute('aria-busy')) nb.scrollTop = sc;
  focusHead(dr);
}
function focusHead(dr) { if (!dr.contains(document.activeElement)) { var x = dr.querySelector('[data-close]'); if (x) x.focus(); } }
function onDrawerClick(e) {
  var t = e.target.closest ? e.target : null; if (!t) return;
  var d = S.detail, k = K();
  if (t.closest('[data-close]')) { closeDrawer(); return; }
  if (t.closest('[data-dretry]')) { openRide(S.openId); return; }
  if (S.menu && !t.closest('.ordp-menu') && !t.closest('[data-menu]')) { S.menu = false; drawer(); }
  if (t.closest('[data-menu]')) { S.menu = !S.menu; drawer(); var f = drEl().querySelector(S.menu ? '.ordp-menu a, .ordp-menu button' : '[data-menu]'); if (f) f.focus(); return; }
  if (!d) return;
  S.menu = false;
  if (t.closest('[data-manual]')) { drawer(); if (typeof window.ridesShowManualComplete === 'function') window.ridesShowManualComplete(d.id); return; }
  if (t.closest('[data-cancel]')) {
    k.confirm({ title: 'Cancel ' + d.code + '?', text: 'The rider and the driver are told the ride is cancelled.', label: 'Cancel ride', danger: true }).then(function (r) {
      if (!r) { drawer(); return; }
      api('admin_cancel_ride', { ride_id: d.id }).then(function (x) {
        if (x.ok) { if (k) k.toast('Ride cancelled'); var id = S.openId; R.load(true); S.detail = null; openRide(id); }
        else if (k) k.toast(x.msg || 'Something went wrong.', true);
      });
    });
    return;
  }
  drawer();
}
document.addEventListener('keydown', function (e) {
  if (e.key === 'Escape' && S.openId && !document.querySelector('.ak-modal')) { if (S.menu) { S.menu = false; drawer(); } else closeDrawer(); }
});
R.dr = { open: openRide, close: closeDrawer, click: onDrawerClick };
})();
