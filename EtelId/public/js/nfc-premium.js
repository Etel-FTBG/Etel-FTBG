/* NFC page daily-use helpers (front end only, no server calls).
   1. Remembers the service the person used last and puts it first, with a
      "Last used" tag: a driver who confirms a pickup every day gets it on top.
   2. A short vibration on tap (phones that allow it), so a tap feels real. */
(function () {
  'use strict';
  var KEY = 'etelid_nfc_last_stage';
  function get() { try { return window.localStorage.getItem(KEY) || ''; } catch (e) { return ''; } }
  function set(v) { try { window.localStorage.setItem(KEY, v); } catch (e) { /* private mode */ } }
  function buzz() { try { if (navigator.vibrate) navigator.vibrate(14); } catch (e) { /* ignore */ } }

  function init() {
    var menu = document.getElementById('nfc-step-menu');
    if (!menu) return;
    var rows = menu.querySelectorAll('.nfc-svc-row');
    var last = get();
    if (last) {
      for (var i = 0; i < rows.length; i++) {
        if (rows[i].getAttribute('data-stage') === last) {
          rows[i].classList.add('np-last');
          var first = menu.querySelector('.nfc-svc-row');
          if (first && first !== rows[i]) { menu.insertBefore(rows[i], first); }
          break;
        }
      }
    }
    menu.addEventListener('click', function (ev) {
      var t = ev.target;
      while (t && t !== menu && !(t.classList && t.classList.contains('nfc-svc-row'))) { t = t.parentNode; }
      if (t && t !== menu) { set(t.getAttribute('data-stage') || ''); buzz(); }
    }, true);
    var grid = document.getElementById('nfc-links-grid');
    if (grid) {
      grid.addEventListener('click', function (ev) {
        var t = ev.target;
        while (t && t !== grid && !(t.classList && t.classList.contains('nfc-link-item'))) { t = t.parentNode; }
        if (t && t !== grid) { buzz(); }
      }, true);
    }
  }
  if (document.readyState === 'loading') { document.addEventListener('DOMContentLoaded', init); } else { init(); }
})();
