/* ETEL Admin - Ride: Group trips.
   Shows every group trip (riders going the same way share one car), who is in it, the driver, the fare and its state.
   An admin can cancel a group that has not started, and set two switches: Group trips on or paused, and how far from the start a rider can join.
   Data: admin_ride_groups, admin_ride_group_cancel, admin_ride_groups_save (api/controllers/RideGroupAdminController.php).
   Safety: seat and price limits, people blocked from group trips, open SOS alerts, driver position, auto refresh every 15 s while Live now is open
   (admin_ride_group_limits_save, admin_ride_group_blocks, admin_ride_group_block, admin_ride_group_unblock, admin_ride_group_sos_resolve: RideGroupSafetyController.php).
   Standalone: adds its own menu item and page. Look and pieces come from js/admin-kit.js. No inline handlers; server text goes through esc. */
(function () {
'use strict';
var K = window.AdminKit;
if (!K) return;
var esc = K.esc;
var S = { filter: 'live', q: '', d: null, loaded: false, safe: null, timer: null };
var STATE = { open: ['Waiting for riders', 'gold'], finding: ['Finding a driver', 'blue'], driver_coming: ['Driver coming', 'blue'], on_trip: ['On the trip', 'green'], done: ['Finished', 'green'], cancelled: ['Cancelled', 'grey'], expired: ['Expired', 'grey'] };
var FILTERS = [['live', 'Live now'], ['finished', 'Finished'], ['cancelled', 'Cancelled'], ['all', 'All']];

function panel() { return document.getElementById('panel-ridegroups'); }
function note(c, msg, bad) { var n = c.querySelector('[data-note]'); if (n) { n.textContent = msg; n.style.color = bad ? '#d6364a' : '#1fa463'; } }
function person(p) { return p ? esc(p.name || 'Unknown') + (p.phone ? ' <span style="opacity:.7">' + esc(p.phone) + '</span>' : '') : 'Not yet'; }

function settingsCard() {
  var s = (S.d && S.d.settings) || {}, on = Number(s.ride_group_on) === 1;
  return '<form data-settings class="ak-card" style="cursor:default;margin-bottom:14px"><div style="font-weight:800;font-size:16px;margin-bottom:2px">Group trip rules</div>' +
    '<div class="ak-fh" style="margin:0 0 12px">Turning it off stops new groups, joins and driver posts. Groups already running carry on.</div>' +
    '<label style="display:flex;gap:8px;align-items:center;font-weight:700;margin-bottom:12px"><input type="checkbox" name="ride_group_on"' + (on ? ' checked' : '') + ' style="width:auto"> Group trips are on</label>' +
    K.field('A rider can join from this far from the start (km)', '<input class="ak-in" name="ride_group_radius_km" type="number" inputmode="decimal" step="any" min="0.5" max="15" value="' + esc(s.ride_group_radius_km) + '">', 'From 0.5 to 15 km.') +
    '<div class="ak-acts" style="margin-top:14px"><button type="submit" class="ak-btn gold">Save</button></div><div data-note role="status" style="font-size:12.5px;min-height:18px;margin-top:6px"></div></form>';
}
function limitsCard() {
  var l = (S.safe && S.safe.limits) || (S.d && S.d.settings) || {}, sm = Number(l.seats_max || 0);
  var opts = [[0, 'Vehicle default (3 for Bajaj, 4 for cars)'], [2, '2 seats'], [3, '3 seats'], [4, '4 seats']].map(function (o) { return '<option value="' + o[0] + '"' + (sm === o[0] ? ' selected' : '') + '>' + esc(o[1]) + '</option>'; }).join('');
  return '<form data-limits class="ak-card" style="cursor:default;margin-bottom:14px"><div style="font-weight:800;font-size:16px;margin-bottom:2px">Limits</div>' +
    '<div class="ak-fh" style="margin:0 0 12px">These stop wrong or risky groups. They apply to new groups and driver posts at once. Running groups carry on.</div>' +
    K.field('Most seats a group may offer', '<select class="ak-in" name="seats_max">' + opts + '</select>', '') +
    K.field('Most the whole trip may cost (ETB)', '<input class="ak-in" name="max_total" type="number" inputmode="numeric" min="0" step="1" value="' + esc(l.max_total || 0) + '">', '0 means no limit. A group above this is refused with a clear message.') +
    '<div class="ak-acts" style="margin-top:14px"><button type="submit" class="ak-btn gold">Save limits</button></div><div data-note role="status" style="font-size:12.5px;min-height:18px;margin-top:6px"></div></form>';
}
function sosCard() {
  var list = ((S.safe && S.safe.sos) || []).filter(function (x) { return x.status === 'open'; });
  if (!list.length) return '';
  return '<div class="ak-card" style="cursor:default;margin-bottom:14px;border:2px solid #d6364a"><div style="font-weight:800;font-size:16px;color:#d6364a;margin-bottom:6px">SOS in a group trip (' + list.length + ')</div>' +
    list.map(function (x) {
      return '<div style="padding:8px 0;border-top:1px solid var(--line,#ddd)"><b>' + esc(x.name || 'Someone') + '</b> ' + (x.phone ? '<a href="tel:' + esc(x.phone) + '">' + esc(x.phone) + '</a>' : '') +
        ' - group #' + esc(x.group_id) + ' - ' + esc(x.created_at) + '<div class="ak-acts" style="margin-top:6px">' +
        (x.lat ? '<a class="ak-btn" target="_blank" rel="noopener" href="https://www.google.com/maps?q=' + esc(x.lat) + ',' + esc(x.lng) + '">Where they are</a>' : '') +
        '<button type="button" class="ak-btn good" data-sos-done="' + esc(x.sos_id) + '">Dealt with</button></div></div>'; }).join('') + '</div>';
}
function blocksCard() {
  var b = (S.safe && S.safe.blocks) || [];
  return '<div class="ak-card" style="cursor:default;margin-bottom:14px"><div style="font-weight:800;font-size:16px;margin-bottom:2px">Blocked from group trips (' + b.length + ')</div>' +
    '<div class="ak-fh" style="margin:0 0 8px">A blocked person can still book a normal ride. To block someone, open a group below and press Block next to their name.</div>' +
    (b.length ? b.map(function (x) { return '<div style="display:flex;gap:8px;align-items:center;justify-content:space-between;padding:6px 0;border-top:1px solid var(--line,#ddd);font-size:13px"><span>' + person(x) + (x.reason ? ' <span class="ak-fh">- ' + esc(x.reason) + '</span>' : '') + '</span><button type="button" class="ak-btn" data-unblock="' + esc(x.user_id) + '">Allow again</button></div>'; }).join('') : '<div class="ak-fh">Nobody is blocked.</div>') + '</div>';
}
function card(g) {
  var st = STATE[g.state] || [g.state, 'grey'];
  var people = (g.people || []).map(function (p) { return '<div style="font-size:13px;padding:2px 0">' + person(p) + ' - ' + K.money(p.share) + (p.user_id ? (p.blocked ? ' ' + K.pill('Blocked', 'red') : ' <button type="button" class="ak-btn" style="padding:2px 8px;font-size:11px" data-block="' + esc(p.user_id) + '" data-bname="' + esc(p.name || '') + '">Block</button>') : '') + '</div>'; }).join('');
  return '<div class="ak-card" style="cursor:default;margin-bottom:10px"><div class="ak-top"><div class="ak-nm"><b>Group #' + esc(g.id) + ' - ' + esc(g.pickup_address || 'Pick-up') + ' to ' + esc(g.dropoff_address || 'Drop-off') + '</b>' +
    '<small>' + (g.kind === 'driver' ? 'Posted by a driver' : 'Made by a rider') + ' - ' + esc(g.vehicle_type) + ' - ' + esc(g.riders) + ' of ' + esc(g.seats_total) + ' seats - ' + esc(g.distance_km) + ' km - ' + esc(g.created_at) + '</small></div>' +
    (g.sos_open ? K.pill('SOS open', 'red') + ' ' : '') + K.pill(st[0], st[1]) + '</div>' +
    (g.wallet_paid > 0 ? '<div style="margin-top:6px;font-size:13px"><b>Paid by wallet:</b> ' + K.money(g.wallet_paid) + (g.refund_due ? ' ' + K.pill('Refund due: the group was cancelled', 'red') : '') + '</div>' : '') +
    '<div style="margin-top:8px;font-size:13px"><b>Total fare:</b> ' + K.money(g.total_fare) + ' - <b>Driver:</b> ' + person(g.driver) + ' - <b>Organiser:</b> ' + person(g.organiser) + '</div>' +
    '<div style="margin-top:6px"><b style="font-size:13px">Riders and their share</b>' + (people || '<div class="ak-fh">No riders</div>') + '</div>' +
    '<div class="ak-acts" style="margin-top:10px"><a class="ak-btn" target="_blank" rel="noopener" href="https://www.google.com/maps?q=' + esc(g.pickup_lat) + ',' + esc(g.pickup_lng) + '">Map</a>' +
    (g.driver_pos ? '<a class="ak-btn" target="_blank" rel="noopener" href="https://www.google.com/maps?q=' + esc(g.driver_pos.lat) + ',' + esc(g.driver_pos.lng) + '">Driver now' + (g.driver_pos.seen ? ' (' + esc(K.ago(g.driver_pos.seen)) + ')' : '') + '</a>' : '') +
    (g.can_cancel ? '<button type="button" class="ak-btn danger" data-cancel-group="' + esc(g.id) + '">Cancel group</button>' : '') + '</div></div>';
}
function render() {
  var el = panel(); if (!el) return;
  K.css();
  var d = S.d || { counts: {}, groups: [] }, c = d.counts || {};
  var h = '<div class="ak">' + K.hero('Group trips', 'Riders going the same way share one car and split the fare equally. See every group here.',
    [['Live now', K.num(c.live || 0)], ['Finished (7 days)', K.num(c.done_7d || 0)], ['Cancelled (7 days)', K.num(c.cancelled_7d || 0)], ['Riders per finished group', String(c.avg_riders || 0)]]);
  h += sosCard() + settingsCard() + limitsCard() + blocksCard();
  h += '<div style="display:flex;gap:8px;flex-wrap:wrap;align-items:center;margin:6px 0 10px">' + FILTERS.map(function (f) {
    return '<button type="button" class="ak-btn' + (S.filter === f[0] ? ' gold' : '') + '" data-filter="' + f[0] + '">' + f[1] + '</button>'; }).join('') +
    '<input class="ak-in" data-q type="search" placeholder="Search name, phone, place" value="' + esc(S.q) + '" style="max-width:260px"></div>';
  h += (d.groups && d.groups.length) ? d.groups.map(card).join('') : K.empty('', 'No group trips here', 'When riders or drivers start group trips they show up in this list.');
  el.innerHTML = h + '</div>';
  var q = el.querySelector('[data-q]');
  if (q && S.focusQ) { q.focus(); q.setSelectionRange(q.value.length, q.value.length); }
}
function load(quiet) {
  var el = panel(); if (!el) return;
  K.css();
  if (!S.loaded && !quiet) el.innerHTML = '<div class="ak">' + K.skeleton(3) + '</div>';
  K.api('admin_ride_groups', { filter: S.filter, q: S.q }).then(function (res) {
    if (!K.okRes(res)) { el.innerHTML = '<div class="ak">' + K.empty('', 'Could not load', K.failText(res)) + '</div>'; return; }
    S.d = K.data(res); S.loaded = true; render();
  });
  K.api('admin_ride_group_blocks', {}).then(function (res) { if (K.okRes(res)) { S.safe = K.data(res); render(); } });
}
function onClick(e) {
  var t = e.target, b; if (!t.closest) return;
  if ((b = t.closest('[data-filter]'))) { S.filter = b.getAttribute('data-filter'); S.focusQ = false; load(true); return; }
  if ((b = t.closest('[data-block]'))) {
    var uid = Number(b.getAttribute('data-block')), nm = b.getAttribute('data-bname') || 'this person';
    K.confirm({ title: 'Block ' + nm + ' from group trips?', text: 'They cannot start, join or post group trips. They can still book a normal ride. They are told.', label: 'Block', danger: true, reason: 'Why? (kept in the list)' }).then(function (r) {
      if (r) K.api('admin_ride_group_block', { user_id: uid, reason: r.reason || '' }).then(function (res) { if (K.okRes(res)) { K.toast('Blocked from group trips'); load(true); } else K.toast(K.failText(res), true); });
    });
    return;
  }
  if ((b = t.closest('[data-unblock]'))) {
    K.api('admin_ride_group_unblock', { user_id: Number(b.getAttribute('data-unblock')) }).then(function (res) { if (K.okRes(res)) { K.toast('Allowed again'); load(true); } else K.toast(K.failText(res), true); });
    return;
  }
  if ((b = t.closest('[data-sos-done]'))) {
    K.api('admin_ride_group_sos_resolve', { sos_id: Number(b.getAttribute('data-sos-done')) }).then(function (res) { if (K.okRes(res)) { K.toast('Marked as dealt with'); load(true); } else K.toast(K.failText(res), true); });
    return;
  }
  if ((b = t.closest('[data-cancel-group]'))) {
    var id = Number(b.getAttribute('data-cancel-group'));
    K.confirm({ title: 'Cancel group #' + id + '?', text: 'Every rider and the driver are told. Use this only if the group is stuck or wrong.', label: 'Cancel group', danger: true }).then(function (r) {
      if (r) K.api('admin_ride_group_cancel', { group_id: id, reason: 'Cancelled by Etel support' }).then(function (res) { if (K.okRes(res)) { K.toast('Group cancelled'); load(true); } else K.toast(K.failText(res), true); });
    });
  }
}
function onInput(e) {
  if (!e.target.hasAttribute || !e.target.hasAttribute('data-q')) return;
  S.q = e.target.value; S.focusQ = true;
  clearTimeout(onInput.t); onInput.t = setTimeout(function () { load(true); }, 350);
}
function onSubmit(e) {
  var f = e.target;
  if (f.hasAttribute && f.hasAttribute('data-limits')) {
    e.preventDefault();
    var lb = f.querySelector('button[type=submit]'); lb.disabled = true; note(f, 'Saving...');
    K.api('admin_ride_group_limits_save', { seats_max: Number(f.elements.seats_max.value), max_total: Number(f.elements.max_total.value || 0) }).then(function (res) {
      lb.disabled = false;
      if (K.okRes(res)) { if (S.safe) S.safe.limits = K.data(res).limits; S.dirty = false; note(f, 'Saved. It applies at once.', false); K.toast('Saved'); } else note(f, K.failText(res, 'Could not save.'), true);
    });
    return;
  }
  if (!f.hasAttribute || !f.hasAttribute('data-settings')) return;
  e.preventDefault();
  var btn = f.querySelector('button[type=submit]'); btn.disabled = true; note(f, 'Saving...');
  K.api('admin_ride_groups_save', { ride_group_on: f.elements.ride_group_on.checked ? 1 : 0, ride_group_radius_km: f.elements.ride_group_radius_km.value }).then(function (res) {
    btn.disabled = false;
    if (K.okRes(res)) { if (S.d) S.d.settings = K.data(res).settings || S.d.settings; S.dirty = false; note(f, 'Saved. It applies at once.', false); K.toast('Saved'); } else note(f, K.failText(res, 'Could not save.'), true);
  });
}
/* Live view: refresh by itself, but never while the admin is typing or has an unsaved change in a form. */
function autoRefresh() {
  var p = panel(), a = document.activeElement;
  if (!p || !p.offsetParent || document.hidden || S.filter !== 'live' || S.dirty) return;
  if (a && p.contains(a) && /^(INPUT|SELECT|TEXTAREA)$/.test(a.tagName)) return;
  load(true);
}
function install() {
  K.ensurePanel('ridegroups', 'ridegroups', '👥', 'Group trips', 'liveops');
  var el = panel(); if (el && !el._rg) { el._rg = true; el.addEventListener('click', onClick); el.addEventListener('input', onInput); el.addEventListener('change', function (e) { if (e.target.closest && e.target.closest('form[data-limits],form[data-settings]')) S.dirty = true; }); el.addEventListener('submit', onSubmit); }
  var orig = window.switchPage;
  if (typeof orig === 'function' && !orig._rg) {
    window.switchPage = function (page) {
      var r = orig.apply(this, arguments);
      clearInterval(S.timer); S.timer = null; S.dirty = false;
      if (page === 'ridegroups') { S.timer = setInterval(autoRefresh, 15000); var t = document.getElementById('page-title'); if (t) t.textContent = 'Group trips'; var ab = document.getElementById('action-buttons'); if (ab) ab.innerHTML = ''; S.focusQ = false; load(S.loaded); }
      return r;
    };
    window.switchPage._rg = true;
  }
}
if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', install); else install();
})();
