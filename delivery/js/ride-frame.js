/* ETEL Ride - R1 frame (Phase 2). No inline handlers, no API calls.
   1 moves the tab bar out of the sheet to the page (a fixed bar inside a sheet that moves would move with it)
   2 puts line icons from the sprite on the four tabs (no emoji, no old icon set)
   3 shows an offline notice (role=status) when the phone has no network */
(function () {
  'use strict';
  var ICON = { book: 'car', hail: 'signal', active: 'pin', history: 'history' };
  var TXT = {
    en: 'No internet. Prices and drivers will load when you are back online.',
    am: '\u12a2\u1295\u1270\u122d\u1294\u1275 \u12e8\u1208\u121d\u1362 \u12a2\u1295\u1270\u122d\u1294\u1275 \u1232\u1218\u1208\u1235 \u12cb\u130b\u12ce\u127d\u1293 \u12a0\u123d\u12a8\u122d\u12ab\u122a\u12ce\u127d \u12ed\u132b\u1293\u1209\u1362'   // am: DRAFT, needs a native reader
  };
  function lang() { try { return (localStorage.getItem('etel_lang') || 'en').indexOf('am') === 0 ? 'am' : 'en'; } catch (e) { return 'en'; } }
  function tabs() {
    var bar = document.querySelector('.ride-tabs'); if (!bar) return;
    if (bar.parentNode !== document.body) document.body.appendChild(bar);
    bar.setAttribute('role', 'tablist');
    [].forEach.call(bar.querySelectorAll('.ride-tab'), function (b) {
      var n = b.getAttribute('data-tab'); b.setAttribute('role', 'tab');
      if (b.querySelector('svg use') || !ICON[n]) return;
      var ei = b.querySelector('.ei'); var svg = '<svg viewBox="0 0 24 24" aria-hidden="true"><use href="../img/etel-icons.svg#i-' + ICON[n] + '"/></svg>';
      if (ei) { var span = document.createElement('span'); span.className = 'r1-ic'; span.innerHTML = svg; ei.parentNode.replaceChild(span, ei); }
      else b.insertAdjacentHTML('afterbegin', svg);
    });
  }
  function offlineBar() {
    var e = document.getElementById('r1-offline');
    if (!e) { e = document.createElement('div'); e.id = 'r1-offline'; e.setAttribute('role', 'status'); e.setAttribute('aria-live', 'polite'); document.body.appendChild(e); }
    e.textContent = TXT[lang()];
    function sync() { e.className = navigator.onLine === false ? 'show' : ''; }
    window.addEventListener('offline', sync); window.addEventListener('online', sync); sync();
  }
  function init() { tabs(); offlineBar(); setTimeout(tabs, 600); setTimeout(tabs, 2500); }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
})();
