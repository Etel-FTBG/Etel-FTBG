/* ETEL Ride R2: Book screen (Phase 2 look, approved pictures 1 and 5). Additive: the old controls stay in the page (hidden or restyled) and
   still do the work; the new chips only click them. Nothing is removed.
   - Pickup shows a PLACE NAME when the pickup is near a quick zone of the city (the list the app already loads: get_area_places; no new server part).
     The long address stays in the field below it. Typing in the pickup box hides the name.
   - One row of chips under the address card: Quick zones, Group, Package, Later, Promo code. Each chip clicks the control that already exists
     (#qz-toggle-btn, #etel-group-btn, the package link, #etel-schedule-btn, #rp-open); a chip whose control is missing is hidden.
   - Where to? gets a search icon. "More options" stays as a quiet link (offer your price is still reached there until R3 moves it).
   Amharic text is a DRAFT for a native speaker to check. ASCII only (escapes). No inline handlers. */
(function () {
'use strict';
if (window.__etelRideR2) return;
window.__etelRideR2 = true;
var T = {
  en: { zones: 'Quick zones', group: 'Group', pkg: 'Package', later: 'Later', promo: 'Promo code', near: 'Near ', nearAfter: '', more: 'More options', less: 'Fewer options', search: 'Search a place', locate: 'Use my current location' },
  am: { zones: '\u1348\u1323\u1295 \u12DE\u1296\u127D', group: '\u12E8\u1261\u12F5\u1295 \u1309\u12DE', pkg: '\u12A5\u1243', later: '\u1260\u128B\u120B', promo: '\u12E8\u1245\u1293\u123D \u12AE\u12F5', near: '', nearAfter: ' \u12A0\u1320\u1308\u1265', more: '\u1270\u1328\u121B\u122A \u12A0\u121B\u122B\u132E\u127D', less: '\u1325\u1242\u1275 \u12A0\u121B\u122B\u132E\u127D', search: 'Search a place', locate: 'Use my current location' }
};
function lang() { try { return localStorage.getItem('etel_lang') === 'am' ? 'am' : 'en'; } catch (e) { return 'en'; } }
function tx(k) { return (T[lang()] || T.en)[k] || T.en[k]; }
function esc(s) { return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'); }
function ic(n) { return '<svg viewBox="0 0 24 24" aria-hidden="true"><use href="../img/etel-icons.svg#i-' + n + '"/></svg>'; }
function $(s) { return document.querySelector(s); }
function apiUrl() { return (window.ETEL && window.ETEL.api) ? window.ETEL.api : '../api/boot.php'; }

/* ---------- the chips ---------- */
var CHIPS = [
  ['zones', 'pin', function () { return $('#qz-toggle-btn'); }],
  ['group', 'users', function () { return $('#etel-group-btn'); }],
  ['pkg', 'package', function () { return $('#view-book a.loc-card[href*="delivery.etel.et"]'); }],
  ['later', 'calendar', function () { return $('#etel-schedule-btn'); }],
  ['promo', 'tag', function () { return $('#rp-open'); }]
];
function chips() {
  var card = $('#view-book .loc-card'); if (!card || !card.parentNode) return;
  var row = document.getElementById('r2-chips');
  if (!row) {
    row = document.createElement('div'); row.id = 'r2-chips'; row.className = 'r2-chips'; row.setAttribute('role', 'group');
    card.parentNode.insertBefore(row, card.nextSibling);
    row.addEventListener('click', function (e) {
      var b = e.target.closest ? e.target.closest('[data-r2]') : null; if (!b) return;
      var def = CHIPS.filter(function (c) { return c[0] === b.getAttribute('data-r2'); })[0]; var el = def && def[2]();
      if (!el) return;
      if (def[0] === 'zones') { el.click(); window.setTimeout(syncZones, 60); return; }
      if (def[0] === 'promo') { var bx = $('#rp-box'); if (bx) bx.classList.remove('bk-extra'); }
      el.click();
    });
  }
  var key = lang();
  CHIPS.forEach(function (c) {
    var b = row.querySelector('[data-r2="' + c[0] + '"]');
    if (!b) { b = document.createElement('button'); b.type = 'button'; b.className = 'r2-chip'; b.setAttribute('data-r2', c[0]); row.appendChild(b); }
    var want = ic(c[1]) + '<span>' + esc(tx(c[0])) + '</span>';
    if (b.getAttribute('data-k') !== key) { b.innerHTML = want; b.setAttribute('data-k', key); }
    b.hidden = !c[2]();
  });
  syncZones();
}
function syncZones() {
  var b = $('#r2-chips [data-r2="zones"]'), z = $('#zone-pick'); if (!b) return;
  var open = !!z && !z.classList.contains('qz-hidden') && getComputedStyle(z).display !== 'none';
  b.setAttribute('aria-expanded', open ? 'true' : 'false'); b.classList.toggle('on', open);
}

/* ---------- search icon on Where to? and the 44px locate button ---------- */
function rows() {
  var d = $('#dropoff-input');
  if (d && d.parentNode && !d.parentNode.querySelector('.r2-search')) { var s = document.createElement('span'); s.className = 'r2-search'; s.setAttribute('aria-hidden', 'true'); s.innerHTML = ic('search'); d.parentNode.appendChild(s); }
  var lb = $('#view-book .loc-row button[title]'); if (lb) { lb.classList.add('r2-locate'); lb.setAttribute('aria-label', tx('locate')); if (!lb.querySelector('svg')) lb.innerHTML = ic('locate'); }
  var m = document.getElementById('bk-more');
  if (m) { var bb = m.querySelector('b'); if (bb) { var t = m.getAttribute('data-s') === '1' ? tx('less') : tx('more'); if (bb.textContent !== t) bb.textContent = t; } }
}

/* ---------- pickup as a place name ---------- */
var PLACES = {}, ASKED = {};
function area() { try { return window.EtelArea && window.EtelArea.get ? window.EtelArea.get() : null; } catch (e) { return null; } }
function loadPlaces(code) {
  if (!code || ASKED[code]) return;
  ASKED[code] = 1;
  fetch(apiUrl() + '?action=get_area_places&area=' + encodeURIComponent(code)).then(function (r) { return r.json(); }).then(function (j) {
    PLACES[code] = (j && j.success && j.data && j.data.places) || []; showName();
  }).catch(function () { ASKED[code] = 0; });
}
function km(a, b, c, d) {
  var R = 6371, dl = (c - a) * Math.PI / 180, dg = (d - b) * Math.PI / 180;
  var x = Math.sin(dl / 2) * Math.sin(dl / 2) + Math.cos(a * Math.PI / 180) * Math.cos(c * Math.PI / 180) * Math.sin(dg / 2) * Math.sin(dg / 2);
  return 2 * R * Math.asin(Math.sqrt(x));
}
function nearest(lat, lng) {
  var a = area(); if (!a || !a.code) return null;
  var list = PLACES[a.code]; if (!list) { loadPlaces(a.code); return null; }
  var best = null, bd = 0.4;
  list.forEach(function (p) { var d = km(lat, lng, +p.lat, +p.lng); if (d <= bd) { bd = d; best = p; } });
  return best;
}
function pickup() { try { var r = window.RIDE || (typeof RIDE !== 'undefined' ? RIDE : null); return r && r.pickupLatLng ? r.pickupLatLng : null; } catch (e) { return null; } }
var typed = false;
function showName() {
  var inp = $('#pickup-input'); if (!inp || !inp.parentNode) return;
  var row = inp.parentNode, lab = document.getElementById('r2-pick-name'), p = pickup(), pl = (p && !typed) ? nearest(p.lat, p.lng) : null;
  if (!pl) { if (lab) lab.hidden = true; row.classList.remove('r2-named'); return; }
  if (!lab) { lab = document.createElement('div'); lab.id = 'r2-pick-name'; lab.className = 'r2-pick-name'; row.insertBefore(lab, inp); lab.addEventListener('click', function () { inp.focus(); }); }
  var nm = (lang() === 'am' && pl.name_am) ? pl.name_am : pl.name;
  lab.textContent = tx('near') + nm + tx('nearAfter'); lab.hidden = false; row.classList.add('r2-named');
}
function hookPickup() {
  if (typeof window.setPickup !== 'function') return false;
  if (!window.setPickup.__r2) {
    var orig = window.setPickup;
    window.setPickup = function () { typed = false; var r = orig.apply(this, arguments); try { showName(); } catch (e) { /* label only */ } return r; };
    window.setPickup.__r2 = true;
  }
  return true;
}
document.addEventListener('input', function (e) { if (e.target && e.target.id === 'pickup-input') { typed = true; showName(); } });
window.addEventListener('etel-area-change', function () { showName(); });

function paint() { chips(); rows(); hookPickup(); showName(); }
var timer = 0;
function later() { clearTimeout(timer); timer = setTimeout(paint, 120); }
function start() {
  paint();
  var v = document.getElementById('view-book');
  if (v) new MutationObserver(later).observe(v, { childList: true, subtree: true, attributes: true, attributeFilter: ['class', 'hidden', 'data-s'] });
}
function boot() { var n = 0, iv = setInterval(function () { if (document.querySelector('#view-book .loc-card') || ++n > 60) { clearInterval(iv); start(); } }, 250); }
if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot); else boot();
})();
