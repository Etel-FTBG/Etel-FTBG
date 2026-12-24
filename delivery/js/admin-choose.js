/* ETEL "Which admin?": the list of admins, and where a signed-in admin goes next. Plain ASCII.
   On admin.etel.et (or any admin sign-in page opened with ?which=1) a FULL admin (no staff role) sees the "Which admin?" screen after signing in,
   with "Remember my choice". Staff with a role (dispatcher, finance, ...) go straight into Delivery Admin, as before.
   The other admins open through the EtelID hand-off: the address ends with ?sso=auto, which makes that admin's own sign-in page start
   "Continue with EtelID" by itself. If the person is signed in at EtelID it passes at once; if not, EtelID asks once and the next admins pass.
   The addresses below are FIXED in this file: nothing the server or the URL says can add or change one. */
(function () {
  'use strict';
  var LANDING = { dispatcher: 'rides', finance: 'pricing', 'traffic officer': 'rides', manager: 'dashboard' };
  var ADMINS = [
    { key: 'delivery', icon: 'grid', name: 'Delivery and Ride', sub: 'Orders, rides, drivers, money', url: null },
    { key: 'market', icon: 'store', name: 'Market', sub: 'Shops, products, orders', url: 'https://shop.etel.et/admin.html?sso=auto' },
    { key: 'gas', icon: 'flame', name: 'Gas', sub: 'Fuel queue and stations', url: 'https://gas.etel.et/admin/?sso=auto' },
    { key: 'pay', icon: 'wallet', name: 'Etel Pay', sub: 'Wallets and payments', url: 'https://pay.etel.et/wallet/login.html?sso=auto' }
  ];
  var KEY = 'etel_admin_choice';
  function on() { return location.hostname === 'admin.etel.et' || /[?&]which=1(&|$)/.test(location.search); }
  /* the owner account has the staff role "admin": that is a FULL admin, not a staff role (found on the live site, 24 Dec 2026) */
  function realRole(u) { var r = (u && u.staff_role) ? String(u.staff_role).trim().toLowerCase() : ''; return (r === 'admin' || r === 'owner') ? '' : r; }
  /* Delivery Admin: a staff role lands on its own panel; a full admin with no staff role keeps the old rides landing */
  function deliveryUrl(u) { var r = realRole(u); return 'admin.html?landing=' + encodeURIComponent(LANDING[r] || 'rides'); }
  function urlOf(key, u) { for (var i = 0; i < ADMINS.length; i++) if (ADMINS[i].key === key) return ADMINS[i].url || deliveryUrl(u); return ''; }
  function remembered(u) {
    try { var c = JSON.parse(localStorage.getItem(KEY) || 'null'); return (c && u && String(c.uid) === String(u.id) && urlOf(c.key, u)) ? c.key : ''; } catch (e) { return ''; }
  }
  function remember(u, key) { try { if (key) localStorage.setItem(KEY, JSON.stringify({ uid: u.id, key: key })); else localStorage.removeItem(KEY); } catch (e) { /* private window */ } }
  /* where to go after a good sign-in */
  function next(u) {
    if (!on() || realRole(u)) return deliveryUrl(u);
    var r = remembered(u);
    if (r && !/[?&]choose=1(&|$)/.test(location.search)) return urlOf(r, u);
    return 'admin-choose.html';
  }
  window.EtelAdminChoose = { ADMINS: ADMINS, on: on, next: next, deliveryUrl: deliveryUrl, urlOf: urlOf, remembered: remembered, remember: remember, realRole: realRole };
})();
