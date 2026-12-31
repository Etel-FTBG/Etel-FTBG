/* ETEL Driver D1 - the frame (Phase 2). Additive; the frozen release bundle is not touched. No inline handlers, no API calls.
   1 tabs: order Home / Offers / Money / Chats / Profile, new names, line icons from img/etel-icons.svg (the "Pull" tab is now "Offers")
   2 header: logo + status become one pill; a round menu button opens the menu panel
   3 menu: the buttons that used to float over the map are rows here (they press the real, now hidden, buttons): Refresh, ETEL apps,
     Dark or light screen, Full map, Battery tip, Help and support, Exit
   4 SOS shows only during a trip (html[data-d1-trip="1"] while DRV.activeRide exists)
   5 offline notice (role=status)
   Amharic is a DRAFT for a native speaker. ASCII only. */
(function () {
  'use strict';
  if (window.__etelDriverFrame) return;
  window.__etelDriverFrame = true;
  var ORDER = ['requests', 'pull', 'money', 'chats', 'profile'];
  var NAME = { requests: 'Home', pull: 'Offers', money: 'Money', chats: 'Chats', profile: 'Profile' };
  var ICON = { requests: 'home', pull: 'bolt', money: 'wallet', chats: 'message', profile: 'user' };
  var SPRITE = (function () {
    var s = document.currentScript || document.querySelector('script[src*="driver-frame.js"]');
    return ((s && s.getAttribute('src')) || '../js/driver-frame.js').replace(/js\/driver-frame\.js.*$/, 'img/etel-icons.svg');
  })();
  var TXT = {
    en: 'No internet. Requests will come when you are back online.',
    am: '\u12a2\u1295\u1270\u122d\u1294\u1275 \u12e8\u1208\u121d\u1362 \u1218\u1235\u1218\u122d \u120b\u12ed \u1232\u1308\u1261 \u1325\u12eb\u1244\u12ce\u127d \u12ed\u1218\u1323\u1209\u1362'
  };
  function lang() { try { return (localStorage.getItem('etel_lang') || 'en').indexOf('am') === 0 ? 'am' : 'en'; } catch (e) { return 'en'; } }
  function ic(n) { return '<svg viewBox="0 0 24 24" aria-hidden="true"><use href="' + SPRITE + '#i-' + n + '"/></svg>'; }
  function $(id) { return document.getElementById(id); }

  function tabs() {
    var bar = document.querySelector('.driver-bottom-nav'); if (!bar) return;
    var have = [].map.call(bar.querySelectorAll('.nav-tab'), function (e) { return e.getAttribute('data-page'); }).join(), want = ORDER.filter(function (p) { return bar.querySelector('.nav-tab[data-page="' + p + '"]'); }).join();
    if (have !== want) ORDER.forEach(function (p) { var e = bar.querySelector('.nav-tab[data-page="' + p + '"]'); if (e) bar.appendChild(e); });   /* only when the order is wrong (moving nodes fires the observer) */
    ORDER.forEach(function (p) {
      var b = bar.querySelector('.nav-tab[data-page="' + p + '"]'); if (!b) return;
      var nl = b.querySelector('.nl'); if (nl && nl.textContent !== NAME[p] && nl.getAttribute('data-d1') !== NAME[p]) { nl.textContent = NAME[p]; nl.setAttribute('data-d1', NAME[p]); }
      b.setAttribute('aria-label', NAME[p]);
      var ni = b.querySelector('.ni'); if (ni && ni.getAttribute('data-d1') !== ICON[p]) { ni.innerHTML = ic(ICON[p]); ni.setAttribute('data-d1', ICON[p]); }
    });
    var si = document.querySelectorAll('.sidebar-nav .sidebar-item[data-page]');
    for (var i = 0; i < si.length; i++) { var p2 = si[i].getAttribute('data-page'), l = si[i].querySelector('.si-label'); if (l && NAME[p2] && l.textContent !== NAME[p2]) l.textContent = NAME[p2]; }
  }

  function header() {
    var tb = document.querySelector('.drv-topbar'); if (!tb) return;
    if (!$('d1-status')) {
      var logo = tb.querySelector('.drv-logo-box'), tit = tb.querySelector('.drv-titleblock');
      if (logo && tit) { var w = document.createElement('div'); w.id = 'd1-status'; tb.insertBefore(w, logo); w.appendChild(logo); w.appendChild(tit); }
    }
    if (!$('d1-menu-btn')) {
      var b = document.createElement('button'); b.type = 'button'; b.id = 'd1-menu-btn'; b.setAttribute('aria-label', 'Menu'); b.setAttribute('aria-haspopup', 'dialog'); b.innerHTML = ic('menu');
      b.addEventListener('click', openMenu); tb.appendChild(b);
    }
  }

  var ROWS = [
    ['d1-refresh', 'refresh', 'Refresh the app', function () { location.reload(); }],
    ['d1-apps', 'grid', 'ETEL apps', function () { var b = $('etel-apps-btn'); if (b) b.click(); }],
    ['d1-theme', 'moon', 'Dark or light screen', function () { var b = $('theme-toggle-btn'); if (b) b.click(); }],
    ['d1-map', 'pin', 'Full map', function () { var b = $('drv-map-expand-btn'); if (b) b.click(); }],
    ['d1-battery', 'bolt', 'Battery tip', function () { var b = $('battery-tip-help-btn'); if (b) b.click(); }],
    ['d1-offline-go', 'x', 'Go offline', function () { if (typeof window.confirmGoOffline === 'function') window.confirmGoOffline(); }],
    ['d1-help', 'help', 'Help and support', function () { var a = $('etel-help-fab'); if (a && a.href) location.href = a.href; }],
    ['d1-exit', 'logout', 'Exit', function () { if (typeof window.doLogout === 'function') window.doLogout(); }]
  ];
  var lastFocus = null;
  function buildMenu() {
    if ($('d1-menu')) return;
    var sc = document.createElement('div'); sc.id = 'd1-scrim'; sc.addEventListener('click', closeMenu); document.body.appendChild(sc);
    var m = document.createElement('div'); m.id = 'd1-menu'; m.setAttribute('role', 'dialog'); m.setAttribute('aria-modal', 'true'); m.setAttribute('aria-labelledby', 'd1-menu-h');
    var h = '<div class="d1-grip"></div><h2 id="d1-menu-h">Menu</h2>';
    ROWS.forEach(function (r) { h += '<button type="button" class="d1-row' + (r[0] === 'd1-exit' ? ' d1-exit' : '') + '" id="' + r[0] + '">' + ic(r[1]) + '<span>' + r[2] + '</span></button>'; });
    m.innerHTML = h; document.body.appendChild(m);
    ROWS.forEach(function (r) { $(r[0]).addEventListener('click', function () { closeMenu(); r[3](); }); });
    m.addEventListener('keydown', function (e) {
      if (e.key === 'Escape') { e.preventDefault(); closeMenu(); return; }
      if (e.key !== 'Tab') return;
      var f = [].filter.call(m.querySelectorAll('button'), function (b) { return !b.hidden && b.offsetParent !== null; }); if (!f.length) return;
      var first = f[0], last = f[f.length - 1];
      if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); } else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
    });
  }
  function openMenu() {
    buildMenu(); lastFocus = document.activeElement;
    var bat = $('d1-battery'); if (bat) bat.hidden = !$('battery-tip-help-btn');
    var off = $('d1-offline-go'); if (off) off.hidden = !(window.DRV && DRV.isOnline) || !!DRV.activeRide;   /* the header has no room for this button on a phone */
    $('d1-scrim').classList.add('open'); $('d1-menu').classList.add('open');
    var b = $('d1-menu-btn'); if (b) b.setAttribute('aria-expanded', 'true');
    var f = $('d1-refresh'); if (f) f.focus();
  }
  function closeMenu() {
    var m = $('d1-menu'); if (!m) return;
    m.classList.remove('open'); $('d1-scrim').classList.remove('open');
    var b = $('d1-menu-btn'); if (b) { b.setAttribute('aria-expanded', 'false'); b.focus(); }
  }

  function trip() {
    var on = false;
    try { on = !!(window.DRV && DRV.activeRide && DRV.activeRide.id); } catch (e) {}
    var cur = document.documentElement.getAttribute('data-d1-trip') === '1';
    if (on !== cur) { if (on) document.documentElement.setAttribute('data-d1-trip', '1'); else document.documentElement.removeAttribute('data-d1-trip'); }
  }
  function offlineBar() {
    var e = $('d1-offline');
    if (!e) { e = document.createElement('div'); e.id = 'd1-offline'; e.setAttribute('role', 'status'); e.setAttribute('aria-live', 'polite'); document.body.appendChild(e); }
    function sync() { e.textContent = TXT[lang()]; e.className = navigator.onLine === false ? 'show' : ''; }
    window.addEventListener('offline', sync); window.addEventListener('online', sync); sync();
  }
  function all() { tabs(); header(); trip(); }
  function init() {
    all(); offlineBar();
    setTimeout(all, 600); setTimeout(all, 2500);
    setInterval(trip, 1000);
    var bar = document.querySelector('.driver-bottom-nav');
    if (bar && window.MutationObserver) new MutationObserver(function () { tabs(); }).observe(bar, { childList: true });
    document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && $('d1-menu') && $('d1-menu').classList.contains('open')) closeMenu(); });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
})();
