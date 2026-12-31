/* Registers the service worker of a small Etel app page (Equb, Investor): <script src="../js/pwa-sw-register.js" data-sw="sw.js" defer></script>.
   The worker file lives in the page's own folder, so its scope is that folder only. A failure never shows: the page works without it. */
(function () {
  'use strict';
  if (!('serviceWorker' in navigator)) return;
  var me = document.currentScript, file = (me && me.getAttribute('data-sw')) || 'sw.js';
  window.addEventListener('load', function () { navigator.serviceWorker.register(file).catch(function () { /* works without it */ }); });
})();
