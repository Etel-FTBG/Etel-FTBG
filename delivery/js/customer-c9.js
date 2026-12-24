/* Customer app C9 (Send a package). The booking page keeps all its own code (customer-package*.js: contacts, history, map, waybill, proof, PINs).
   This file only marks the page as open (body.c9-open) so the restyle can keep the cart bar and other floating bits out from under it, and lets the Escape key
   close it. Nothing is fetched or changed. A file, not inline script (CSP). */
(function () {
  'use strict';
  var open = window.pkgOpen, close = window.pkgClose;
  if (typeof open === 'function') window.pkgOpen = function () { var r = open.apply(this, arguments); document.body.classList.add('c9-open'); return r; };
  if (typeof close === 'function') window.pkgClose = function () { document.body.classList.remove('c9-open'); return close.apply(this, arguments); };
  document.addEventListener('keydown', function (e) {
    if (e.key !== 'Escape') return;
    var v = document.getElementById('view-package');
    if (v && v.style.display !== 'none' && document.body.classList.contains('c9-open') && !document.querySelector('.pkg-map.open, #pkg-map.open')) { try { window.pkgBack(); } catch (x) { } }
  });
})();
