/* ETEL Driver: small screen fixes (31 Dec 2026). Additive; the frozen release bundle is not touched. ASCII only. See css/driver-app-fit.css.
   1 the status word is "Online" while waiting for rides, as in the approved picture (it was "Ready for rides", which left no room for the city)
   2 the driver's own vehicle on the map faces the side it drives to: the "_left" picture when it goes west. A car that stands still makes tiny
     GPS steps, so it turns only after 12 metres to one side
   3 Google's "Keyboard shortcuts" line was cut at the bottom of the map; a phone has no use for it */
(function () {
  'use strict';
  if (window.__etelDriverFit) return;
  window.__etelDriverFit = true;
  var TURN_M = 12, from = null, left = false, real = null, noLeft = {};

  function word() {
    var e = document.getElementById('status-text');
    if (e && e.textContent.trim() === 'Ready for rides') e.textContent = 'Online';
  }
  function watchWord() {
    var e = document.getElementById('status-text'); if (!e) return;
    word();
    if (window.MutationObserver) new MutationObserver(word).observe(e, { childList: true, characterData: true, subtree: true });
  }

  /* metres to the east (+) or west (-) since the last turn point */
  function side(lat, lng) {
    if (!from) { from = { lat: lat, lng: lng }; return; }
    var k = 111320, x = (lng - from.lng) * k * Math.cos(lat * Math.PI / 180), y = (lat - from.lat) * k;
    if (Math.abs(x) >= TURN_M) { left = x < 0; from = { lat: lat, lng: lng }; }
    else if (Math.abs(y) >= TURN_M * 4) from = { lat: lat, lng: lng };   /* straight north or south: keep the side, start again from here */
  }
  function leftOf(url) { return url.replace(/\.(png|webp)/, '_left.$1'); }
  function wrap() {
    if (real || typeof window._driverVtypeImage !== 'function') return;
    real = window._driverVtypeImage;
    window._driverVtypeImage = function () {
      var u = real();
      return left && u && !noLeft[u] ? leftOf(u) : u;
    };
  }
  var quiet = null;
  function noKeys() {
    var m = window.DRV && DRV.map;
    if (!m || m === quiet || !m.setOptions || innerWidth >= 900) return;
    quiet = m; try { m.setOptions({ keyboardShortcuts: false }); } catch (e) {}
  }
  function tick() {
    wrap(); noKeys();
    try {
      var p = window.DRV && DRV.selfMarker && DRV.selfMarker.getPosition && DRV.selfMarker.getPosition();
      if (p) side(p.lat(), p.lng());
    } catch (e) {}
    var h = document.documentElement;
    if (left) h.setAttribute('data-daf-left', '1'); else h.removeAttribute('data-daf-left');
    var img = document.querySelector('.m3d-car .car-img'); if (!img || !real) return;
    var u = real();
    img.classList.toggle('daf-mirror', !!noLeft[u]);
    if (!img._daf) {
      img._daf = true;
      img.addEventListener('error', function () { if (/_left\.(png|webp)/.test(img.src)) noLeft[real()] = 1; });   /* no left picture on the server: mirror the other one */
    }
  }
  function init() { watchWord(); tick(); setInterval(tick, 500); }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
})();
