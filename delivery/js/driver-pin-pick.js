/* ETEL Driver: "Find a place" link on the Home sheet. Opens the shared pin screen; "Navigate here" hands the spot to the
   existing navigateTo(lat, lng) (the driver's own maps choice). No server change, no floating button. */
(function () {
  'use strict';
  if (window.__etelDriverPinPick) return; window.__etelDriverPinPick = true;
  var T = { en: { find: 'Find a place', nav: 'Navigate here' }, am: { find: '\u1241\u12d8\u1275 \u1348\u1275\u122d', nav: '\u12c8\u12f0 \u12a5\u12da\u1205 \u12ed\u121d\u1228\u1321' } };
  function lang() { try { return localStorage.getItem('etel_lang') === 'am' ? 'am' : 'en'; } catch (e) { return 'en'; } }
  function tx(k) { return (T[lang()] || T.en)[k]; }
  function open() {
    if (!window.EtelPinPick) return;
    window.EtelPinPick.open({ mark: '', confirm: 'Navigate here',
      onPick: function (p) { if (typeof window.navigateTo === 'function') window.navigateTo(p.lat, p.lng); } });
  }
  function tick() {
    var row = document.querySelector('#d2-home .d2-chips'); if (!row) return;
    var b = row.querySelector('[data-dpp]');
    if (!b) {
      b = document.createElement('button'); b.type = 'button'; b.className = 'd2-chip dpp-chip'; b.setAttribute('data-dpp', '1');
      b.innerHTML = '<svg class="d2-ic" aria-hidden="true" width="20" height="20"><use href="../img/etel-icons.svg#i-search"/></svg><span></span>';
      b.addEventListener('click', open); row.appendChild(b);
    }
    var s = b.querySelector('span'), v = tx('find'); if (s && s.textContent !== v) s.textContent = v;
  }
  function start() { tick(); setInterval(tick, 1500); window.addEventListener('etel:lang', tick); }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else start();
})();
