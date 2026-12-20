/* Sign-in pages: the Help link in the footer (replaces the round Help button that floated over the page).
   Same rule as js/etel-help-fab.js: the app comes from ?role= or ?redirect=; it only sets the link, nothing is sent or stored. Plain ASCII. */
(function () {
  'use strict';
  var a = document.getElementById('del-help-link');
  if (!a) return;
  var qs, role = '', back = '';
  try { qs = new URLSearchParams(location.search); role = (qs.get('role') || '').toLowerCase(); back = (qs.get('redirect') || '').toLowerCase(); } catch (e) { /* default app */ }
  var app = { driver: 'driver', ride: 'ride', courier: 'courier', service_giver: 'service', customer: 'delivery' }[role];
  if (!app) app = /^\/?ride/.test(back) ? 'ride' : (/^\/?driver/.test(back) ? 'driver' : (/^\/?courier/.test(back) ? 'courier' : (/^\/?servicegiver/.test(back) ? 'service' : 'delivery')));
  var base = '/delivery/help/';
  try { var me = document.currentScript; if (me && me.src) base = new URL('../help/', me.src).pathname; } catch (e) { /* keep the default */ }
  a.setAttribute('href', base + '?app=' + encodeURIComponent(app));
})();
