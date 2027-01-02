/* ETEL Ride - R0 (Phase 2). Wires the three menu rows that replace the buttons that used to float over the map:
   Refresh the app, ETEL apps, Help and support. They press the real (now hidden) buttons, so nothing else changes.
   No inline handlers. */
(function () {
  'use strict';
  function closeMenu() { try { if (typeof window.closeMyProfile === 'function') window.closeMyProfile(); } catch (e) {} }
  function act(id, fn) {
    var el = document.getElementById(id); if (!el || el.__r0) return; el.__r0 = 1;
    el.addEventListener('click', function () { closeMenu(); fn(); });
    el.addEventListener('keydown', function (e) { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); closeMenu(); fn(); } });
  }
  var MENU_LABEL = { en: 'Menu', am: '\u121d\u1295\u12cd' };   // am: DRAFT, needs a native reader
  function menuBtn() {
    var b = document.querySelector('.ride-header-user button[onclick*="openMyProfile"]'); if (!b || b.id === 'r0-menu-btn') return;
    b.id = 'r0-menu-btn';
    var l = 'en'; try { l = (localStorage.getItem('etel_lang') || 'en').indexOf('am') === 0 ? 'am' : 'en'; } catch (e) {}
    b.setAttribute('aria-label', MENU_LABEL[l]);
    b.insertAdjacentHTML('afterbegin', '<svg viewBox="0 0 24 24" aria-hidden="true"><use href="../img/etel-icons.svg#i-menu"/></svg>');
  }
  /* The ETEL AI row. The helper lives outside the Delivery folder; its row shows only once it has loaded. No floating button. */
  function etelAi() {
    var s = document.createElement('script');
    s.src = '/EtelAi/etel-ai-widget.js?v=3';
    s.setAttribute('data-project', 'ride');
    s.setAttribute('data-fab', 'off');
    document.body.appendChild(s);
  }
  function init() {
    menuBtn();
    etelAi();
    act('r0-refresh', function () { location.reload(); });
    act('r0-apps', function () { var b = document.getElementById('etel-apps-btn'); if (b) b.click(); });
    act('r0-theme', function () { var b = document.getElementById('ride-theme-btn'); if (b) b.click(); });
    act('r0-help', function () { var a = document.getElementById('etel-help-fab'); if (a && a.href) location.href = a.href; });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
})();
