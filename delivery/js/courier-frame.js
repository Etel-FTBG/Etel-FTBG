/* ETEL Courier K1 - the frame (Phase 2). Additive; the frozen release bundle is not touched. No inline handlers, no API calls.
   1 header: logo + status (Offline / Online) become one pill; a round menu button opens the menu
   (etel-a11y.js drops aria-current from anything without the class 'active', so the current tab has both)
   2 bottom tabs: Jobs / Active / Money / History / Profile (they press the real old tab buttons and the profile button)
   3 the sheet: the old sidebar sits above the tabs; html[data-k1] = jobs | active | money | history says what it shows
   4 menu: Refresh jobs, Earnings, Job sound, Hide/Show map, Full map, Hide/Show earnings, Dark or light, Chats, Driver mode, Help, Refresh the app,
     Log out. Each row presses the REAL (now hidden) button, so nothing is lost
   5 offline notice (role=status). English / Amharic (etel_lang). Amharic is a DRAFT for a native speaker. ASCII only. */
(function () {
  'use strict';
  if (window.__etelCourierFrame) return;
  window.__etelCourierFrame = true;
  var SPRITE = (function () {
    var s = document.currentScript || document.querySelector('script[src*="courier-frame.js"]');
    return ((s && s.getAttribute('src')) || '../js/courier-frame.js').replace(/js\/courier-frame\.js.*$/, 'img/etel-icons.svg');
  })();
  var AM = {
    'Jobs': '\u1235\u122b\u12ce\u127d',
    'Active': '\u1260\u1202\u12f0\u1275',
    'Money': '\u1308\u1295\u12d8\u1265',
    'History': '\u1273\u122a\u12ad',
    'Profile': '\u1218\u1308\u1208\u132b',
    'Offline': '\u12a8\u1218\u1235\u1218\u122d \u12cd\u132d',
    'Online': '\u1260\u1218\u1235\u1218\u122d \u120b\u12ed',
    'Menu': '\u121d\u1293\u120c',
    'Main tabs': '\u12cb\u1293 \u1275\u122e\u127d',
    'Refresh jobs': '\u1235\u122b\u12ce\u127d\u1295 \u12a0\u12f5\u1235',
    'Earnings': '\u1308\u1262',
    'on': '\u1260\u122d\u1277\u120d', 'off': '\u1320\u134d\u1277\u120d', 'Job sound': '\u12e8\u1235\u122b \u12f5\u121d\u133d',
    'Hide map': '\u12ab\u122d\u1273\u12cd\u1295 \u12f0\u1265\u1245',
    'Show map': '\u12ab\u122d\u1273\u12cd\u1295 \u12a0\u1233\u12ed',
    'Full map': '\u1219\u1209 \u12ab\u122d\u1273',
    'Hide earnings': '\u1308\u1262 \u12f0\u1265\u1245',
    'Show earnings': '\u1308\u1262 \u12a0\u1233\u12ed',
    'Dark or light screen': '\u1328\u1208\u121b \u12c8\u12ed\u121d \u1265\u122d\u1203\u1295 \u1235\u12ad\u122a\u1295',
    'Chats': '\u12cd\u12ed\u12ed\u1276\u127d',
    'Driver mode': '\u12e8\u1239\u134c\u122d \u1201\u1290\u1273',
    'Help and support': '\u12a5\u122d\u12f3\u1273 \u12a5\u1293 \u12f5\u130b\u134d',
    'Refresh the app': '\u1218\u1270\u130d\u1260\u122a\u12eb\u12cd\u1295 \u12a0\u12f5\u1235',
    'Go offline': '\u12a8\u1218\u1235\u1218\u122d \u12ed\u12cd\u1321', 'Log out': '\u12cd\u1323',
    'No internet. New jobs will come when you are back online.': '\u12a2\u1295\u1270\u122d\u1294\u1275 \u12e8\u1208\u121d\u1362 \u1218\u1235\u1218\u122d \u120b\u12ed \u1232\u1308\u1261 \u12a0\u12f2\u1235 \u1235\u122b\u12ce\u127d \u12ed\u1218\u1323\u1209\u1362'
  };
  function lang() { try { return (localStorage.getItem('etel_lang') || 'en').indexOf('am') === 0 ? 'am' : 'en'; } catch (e) { return 'en'; } }
  function T(s) { return lang() === 'am' && AM[s] ? AM[s] : s; }
  function ic(n) { return '<svg viewBox="0 0 24 24" aria-hidden="true"><use href="' + SPRITE + '#i-' + n + '"/></svg>'; }
  function $(id) { return document.getElementById(id); }
  function q(s) { return document.querySelector(s); }
  function press(b) { if (b && typeof b.click === 'function') b.click(); }

  var TABS = [['jobs', 'Jobs', 'package'], ['active', 'Active', 'route'], ['money', 'Money', 'wallet'], ['history', 'History', 'history'], ['profile', 'Profile', 'user']];
  var cur = 'jobs', lastIdx = 0;
  function oldTabs() { return document.querySelectorAll('.tabs .tab-btn'); }
  function setCur(n) {
    cur = n; document.documentElement.setAttribute('data-k1', n);
    var bs = document.querySelectorAll('#k1-tabs button');
    for (var i = 0; i < bs.length; i++) { if (bs[i].getAttribute('data-k1t') === n) { bs[i].setAttribute('aria-current', 'page'); bs[i].classList.add('active'); } else { bs[i].removeAttribute('aria-current'); bs[i].classList.remove('active'); } }
  }
  function go(n) {
    if (n === 'profile') { press(q('.profile-btn')); return; }
    var map = { jobs: 0, active: 1, history: 2 }, tb = oldTabs();
    if (n in map && tb[map[n]]) { lastIdx = map[n]; press(tb[map[n]]); }
    setCur(n);
    if (n === 'history' || n === 'active' || n === 'jobs') document.documentElement.removeAttribute('data-k1-sheet');
    var sb = q('.sidebar'); if (sb) sb.scrollTop = 0;
  }
  function tabBar() {
    if ($('k1-tabs')) return;
    var nav = document.createElement('nav'); nav.id = 'k1-tabs'; nav.setAttribute('aria-label', T('Main tabs'));
    TABS.forEach(function (t) {
      var b = document.createElement('button'); b.type = 'button'; b.setAttribute('data-k1t', t[0]);
      b.innerHTML = ic(t[2]) + '<span data-k1-l="' + t[1] + '">' + T(t[1]) + '</span>';
      b.addEventListener('click', function () { go(t[0]); }); nav.appendChild(b);
    });
    document.body.appendChild(nav); setCur(cur);
  }
  function labels() {
    var l = document.querySelectorAll('[data-k1-l]');
    for (var i = 0; i < l.length; i++) { var k = l[i].getAttribute('data-k1-l'), v = T(k); if (l[i].textContent !== v) l[i].textContent = v; }
    var m = $('k1-menu-btn'); if (m) m.setAttribute('aria-label', T('Menu'));
    var n = $('k1-tabs'); if (n) n.setAttribute('aria-label', T('Main tabs'));
  }

  function online() {
    try { if (typeof COURIER_IS_ONLINE !== 'undefined') return !!COURIER_IS_ONLINE; } catch (e) { /* not there yet */ }
    var p = $('c-online-pill'); return !!(p && p.style.display !== 'none' && p.offsetParent !== null);
  }
  function header() {
    var h = q('.header'); if (!h) return;
    if (!$('k1-status')) {
      var w = document.createElement('div'); w.id = 'k1-status'; w.setAttribute('role', 'status');
      var img = h.querySelector('.header-left > img'); if (img) { var c = img.cloneNode(false); c.setAttribute('alt', ''); w.appendChild(c); }
      w.insertAdjacentHTML('beforeend', '<span class="k1-dot"></span><span class="k1-st" data-k1-l="Offline">Offline</span>');
      h.insertBefore(w, h.firstChild);
    }
    if (!$('k1-menu-btn')) {
      var b = document.createElement('button'); b.type = 'button'; b.id = 'k1-menu-btn'; b.setAttribute('aria-haspopup', 'dialog'); b.setAttribute('aria-expanded', 'false'); b.innerHTML = ic('menu');
      b.addEventListener('click', openMenu); document.body.appendChild(b);
    }
  }
  function status() {
    var on = online(), de = document.documentElement;
    if ((de.getAttribute('data-k1-online') === '1') !== on) { if (on) de.setAttribute('data-k1-online', '1'); else de.removeAttribute('data-k1-online'); }
    var t = q('#k1-status .k1-st'), k = on ? 'Online' : 'Offline';
    if (t && t.getAttribute('data-k1-l') !== k) t.setAttribute('data-k1-l', k);
    labels();
  }
  function sheet() {
    var sb = q('.sidebar'); if (!sb) return;
    if (!$('k1-grip')) {
      var g = document.createElement('button'); g.type = 'button'; g.id = 'k1-grip'; g.setAttribute('aria-label', 'Sheet');
      g.addEventListener('click', function () { var d = document.documentElement; if (d.getAttribute('data-k1-sheet') === 'min') d.removeAttribute('data-k1-sheet'); else d.setAttribute('data-k1-sheet', 'min'); });
      sb.insertBefore(g, sb.firstChild);
    }
    var phone = !window.matchMedia || window.matchMedia('(max-width: 899px)').matches;
    var sl = $('c-slide-online-wrap'); if (phone && sl && sl.parentNode !== sb) sb.insertBefore(sl, $('k1-grip').nextSibling);   /* moved, not copied */
  }
  function syncTab() {   /* the bundle switches tabs by itself (after Accept it opens Active) */
    var tb = oldTabs(), idx = -1, i;
    for (i = 0; i < tb.length; i++) if (tb[i].classList.contains('active')) idx = i;
    if (idx >= 0 && idx !== lastIdx) { lastIdx = idx; setCur(['jobs', 'active', 'history'][idx]); }
    var pd = $('profile-drop'), open = !!(pd && pd.offsetParent !== null && getComputedStyle(pd).display !== 'none'), b = q('#k1-tabs [data-k1t="profile"]');
    if (b) { if (open) { b.setAttribute('aria-current', 'page'); b.classList.add('active'); } else if (cur !== 'profile') { b.removeAttribute('aria-current'); b.classList.remove('active'); } }
  }

  var ROWS = [
    ['k1-r-jobs', 'refresh', 'Refresh jobs', function () { press(q('#cf-footer .action-bar .btn-primary')); }, '#cf-footer .action-bar .btn-primary'],
    ['k1-r-earn', 'wallet', 'Earnings', function () { go('money'); }, null],
    ['k1-r-off', 'x', 'Go offline', function () { if (typeof window.courierGoOffline === 'function') window.courierGoOffline(); }, null],
    ['k1-r-sound', 'bell', 'Job sound', function () { press($('cf-sound')); }, '#cf-sound'],
    ['k1-r-map', 'pin', 'Hide map', function () { press($('cmt-btn')); }, '#cmt-btn'],
    ['k1-r-full', 'locate', 'Full map', function () { press($('courier-map-expand-btn')); }, '#courier-map-expand-btn'],
    ['k1-r-hearn', 'eye', 'Hide earnings', function () { press($('ect-btn')); }, '#ect-btn'],
    ['k1-r-theme', 'moon', 'Dark or light screen', function () { press($('dark-theme-toggle') || $('cf-theme')); }, '#dark-theme-toggle,#cf-theme'],
    ['k1-r-chats', 'message', 'Chats', function () { if (window.EtelOrderChat && window.EtelOrderChat.openInbox) window.EtelOrderChat.openInbox(); }, null],
    ['k1-r-driver', 'car', 'Driver mode', function () { var a = q('a.driver-mode-btn'); if (a && a.href) location.href = a.href; }, 'a.driver-mode-btn'],
    ['k1-r-help', 'help', 'Help and support', function () { var a = $('cf-help') || $('etel-help-fab'); if (a && a.href) location.href = a.href; }, '#cf-help,#etel-help-fab'],
    ['k1-r-app', 'refresh', 'Refresh the app', function () { var b = $('etel-refresh-btn'); if (b) press(b); else location.reload(); }, null],
    ['k1-r-exit', 'logout', 'Log out', function () { if (typeof window.doLogout === 'function') window.doLogout(); }, null]
  ];
  var lastFocus = null;
  function buildMenu() {
    if ($('k1-menu')) return;
    var sc = document.createElement('div'); sc.id = 'k1-scrim'; sc.addEventListener('click', closeMenu); document.body.appendChild(sc);
    var m = document.createElement('div'); m.id = 'k1-menu'; m.setAttribute('role', 'dialog'); m.setAttribute('aria-modal', 'true'); m.setAttribute('aria-labelledby', 'k1-menu-h');
    var h = '<div class="k1-g"></div><h2 id="k1-menu-h" data-k1-l="Menu">Menu</h2>';
    ROWS.forEach(function (r) { h += '<button type="button" class="k1-row' + (r[0] === 'k1-r-exit' ? ' k1-exit' : '') + '" id="' + r[0] + '">' + ic(r[1]) + '<span data-k1-l="' + r[2] + '">' + T(r[2]) + '</span></button>'; });
    m.innerHTML = h; document.body.appendChild(m);
    ROWS.forEach(function (r) { $(r[0]).addEventListener('click', function () { closeMenu(true); r[3](); }); });
    m.addEventListener('keydown', function (e) {
      if (e.key === 'Escape') { e.preventDefault(); closeMenu(); return; }
      if (e.key !== 'Tab') return;
      var f = [].filter.call(m.querySelectorAll('button'), function (b) { return !b.hidden && b.offsetParent !== null; }); if (!f.length) return;
      var first = f[0], last = f[f.length - 1];
      if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); } else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
    });
  }
  function rowText(id, sel, fallback) {   /* "Hide map" / "Show map" follow the real button's words */
    var el = $(id), b = q(sel); if (!el || !b) return;
    var t = (b.textContent || '').replace(/\s+/g, ' ').trim().replace(/[^\x20-\x7e]/g, '').trim();
    var key = /show/i.test(t) ? 'Show ' + fallback : 'Hide ' + fallback;
    var s = el.querySelector('span'); s.setAttribute('data-k1-l', key); s.textContent = T(key);
  }
  function openMenu() {
    buildMenu(); lastFocus = document.activeElement;
    ROWS.forEach(function (r) { var el = $(r[0]); if (el && r[4]) el.hidden = !q(r[4]); });
    var ch = $('k1-r-chats'); if (ch) ch.hidden = !window.EtelOrderChat;
    var of = $('k1-r-off'); if (of) of.hidden = !online();   /* Go offline asks first (the old question) */
    var sc = $('etel-sound-chip'), ss = q('#k1-r-sound span');
    if (sc && ss) { ss.removeAttribute('data-k1-l'); var off = /off/i.test(sc.textContent || ''); ss.textContent = T('Job sound') + ' (' + T(off ? 'off' : 'on') + ')'; }
    rowText('k1-r-map', '#cmt-btn', 'map'); rowText('k1-r-hearn', '#ect-btn', 'earnings');
    $('k1-scrim').classList.add('open'); $('k1-menu').classList.add('open');
    var b = $('k1-menu-btn'); if (b) b.setAttribute('aria-expanded', 'true');
    var f = $('k1-r-jobs'); if (f && !f.hidden) f.focus(); else { var any = q('#k1-menu .k1-row:not([hidden])'); if (any) any.focus(); }
  }
  function closeMenu(keepFocus) {
    var m = $('k1-menu'); if (!m) return;
    m.classList.remove('open'); $('k1-scrim').classList.remove('open');
    var b = $('k1-menu-btn'); if (b) { b.setAttribute('aria-expanded', 'false'); if (keepFocus !== true) b.focus(); }
  }

  function offlineBar() {
    var e = $('k1-offline');
    if (!e) { e = document.createElement('div'); e.id = 'k1-offline'; e.setAttribute('role', 'status'); e.setAttribute('aria-live', 'polite'); document.body.appendChild(e); }
    function sync() { e.textContent = T('No internet. New jobs will come when you are back online.'); e.className = navigator.onLine === false ? 'show' : ''; }
    window.addEventListener('offline', sync); window.addEventListener('online', sync); sync();
  }
  function all() { header(); sheet(); tabBar(); status(); syncTab(); }
  function init() {
    all(); offlineBar();
    setTimeout(all, 600); setTimeout(all, 2500);
    setInterval(function () { status(); syncTab(); sheet(); }, 1000);
    var tabs = q('.tabs');
    if (tabs && window.MutationObserver) new MutationObserver(syncTab).observe(tabs, { attributes: true, subtree: true, attributeFilter: ['class'] });
    document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && $('k1-menu') && $('k1-menu').classList.contains('open')) closeMenu(); });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
})();
