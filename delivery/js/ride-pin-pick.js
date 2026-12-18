/* ETEL Ride: "Choose on map" button next to the pickup and drop-off boxes. Opens the shared pin screen (etel-pin-pick.js).
   Uses the existing global setPickup / setDropoff, so fare, route and markers work as before. No server change. */
(function () {
  'use strict';
  if (window.__etelRidePinPick) return; window.__etelRidePinPick = true;
  var L = { en: 'Choose on map', am: '\u1260\u12a8\u122d\u1273 \u120b\u12ed \u12ed\u121d\u1228\u1321' };
  function lang() { try { return localStorage.getItem('etel_lang') === 'am' ? 'am' : 'en'; } catch (e) { return 'en'; } }
  function ic() { return '<svg class="rpp-ic" aria-hidden="true" width="20" height="20"><use href="../img/etel-icons.svg#i-pin"/></svg>'; }
  function near() {
    try { var a = window.EtelArea && window.EtelArea.get && window.EtelArea.get(); if (a && isFinite(a.lat) && isFinite(a.lng) && a.km > 0) return { lat: +a.lat, lng: +a.lng, km: +a.km }; } catch (e) { /* no area limit */ }
    return null;
  }
  function open(kind) {
    var R = window.RIDE || {}, cur = kind === 'pickup' ? R.pickupLatLng : R.dropoffLatLng, other = kind === 'pickup' ? R.dropoffLatLng : R.pickupLatLng;
    var o = { title: L[lang()], mark: kind === 'pickup' ? 'A' : 'B', confirm: kind === 'pickup' ? 'Confirm pickup here' : 'Confirm drop-off here', near: near(),
      onPick: function (p) {
        var fn = kind === 'pickup' ? window.setPickup : window.setDropoff;
        if (typeof fn === 'function') fn(p.lat, p.lng, p.address);
      } };
    var s = cur || other; if (s && isFinite(s.lat) && isFinite(s.lng)) { o.lat = +s.lat; o.lng = +s.lng; }
    if (window.EtelPinPick) window.EtelPinPick.open(o);
  }
  function add(inputId, kind) {
    var inp = document.getElementById(inputId); if (!inp || !inp.parentNode) return;
    var row = inp.parentNode; if (row.querySelector('[data-rpp="' + kind + '"]')) return;
    var b = document.createElement('button'); b.type = 'button'; b.className = 'rpp-btn'; b.setAttribute('data-rpp', kind);
    b.setAttribute('aria-label', L[lang()]); b.title = L[lang()]; b.innerHTML = ic();
    b.addEventListener('click', function () { open(kind); });
    /* put it AFTER the existing "use my location" button so the older script that styles the first button after the box keeps working */
    var after = inp.nextElementSibling; if (after && after.tagName === 'BUTTON' && !after.hasAttribute('data-rpp')) { if (after.nextSibling) row.insertBefore(b, after.nextSibling); else row.appendChild(b); }
    else if (inp.nextSibling) row.insertBefore(b, inp.nextSibling); else row.appendChild(b);
  }
  function tick() { add('pickup-input', 'pickup'); add('dropoff-input', 'dropoff'); document.querySelectorAll('.rpp-btn').forEach(function (b) { var v = L[lang()]; if (b.title !== v) { b.title = v; b.setAttribute('aria-label', v); } }); }
  function start() { tick(); setInterval(tick, 1500); window.addEventListener('etel:lang', tick); }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else start();
})();
