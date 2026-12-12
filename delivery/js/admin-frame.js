/* ETEL Admin - the 2030 frame (Phase 2, step 2A).
   Works on top of the existing Admin. It does not rebuild the menu or the pages; it only:
   - swaps the emoji in front of every menu item for a line icon from img/etel-icons.svg;
   - puts the global search (Ctrl+K, js/admin-search-pro.js) and the notifications bell in the header;
   - moves the app links, Etel Shield, two-step sign-in and Sign out into one "Apps" menu in the header
     (the same links and buttons, moved, not copied, so they keep working);
   - shows a breadcrumb (workspace > menu group) above the page title;
   - keeps ONE gold main action per page: the first primary button; other buttons become quiet;
   - takes the emoji off the page buttons and puts a line icon in front of the common ones.
   Click handlers, the capability check (admin-roles.js), the workspaces (admin-workspaces.js) and the grouped menu
   (admin-nav.js) are untouched. If this file fails to load, the Admin still works; only the look is older.
   Styles: css/etel-tokens.css, css/etel-components.css, css/admin-frame.css. No inline handlers. */
(function () {
'use strict';

var SPRITE = 'img/etel-icons.svg#i-';
var PAGE_ICON = {
  dashboard: 'grid', notifications: 'bell',
  dispatch: 'route', orders: 'package', packages: 'truck', orderchats: 'message',
  liveops: 'signal', rides: 'car', ridedrivers: 'idcard', rideoffers: 'tag', ridegroups: 'users', trust: 'shield',
  money: 'wallet', telebirr: 'receipt', ridepay: 'cash', finance: 'chart', equb: 'calendar', reports: 'file', integrations: 'layers',
  users: 'users', customers: 'user', couriers: 'bike', ratings: 'star', supportdesk: 'help', support: 'message',
  servicegivers: 'store', items: 'cart', menucat: 'food', promos: 'gift',
  agents: 'user',
  settings: 'sliders', pricing: 'tag', dfees: 'route', serviceareas: 'pin', branding: 'eye', etelapp: 'phone', '#display': 'columns',
  roles: 'lock', staff: 'idcard', '#2fa': 'lock', '#shield': 'shield', releases: 'download', updater: 'refresh', documents: 'file',
  launch: 'check', danger: 'alert', wshome: 'home'
};
/* words on page buttons -> icon (the first match wins) */
var BTN_ICON = [[/export|csv|download/i, 'download'], [/purge|cache/i, 'bolt'], [/^\s*(new|add|create)\b/i, 'plus'], [/refresh|reload/i, 'refresh'],
  [/print/i, 'file'], [/filter/i, 'filter'], [/save/i, 'check'], [/delete|remove/i, 'x'], [/map/i, 'pin'], [/search|find/i, 'search']];
/* header links -> icon */
var LINK_ICON = { 'customer.html': 'cart', 'servicegiver.html': 'store', 'driver/': 'car', 'courier/': 'bike', 'ride/': 'pin',
  'admin-shield.html': 'shield', 'admin-security.html': 'lock' };
/* leading emoji, symbols and their joiners, written as escapes (no emoji in this file) */
var LEAD = /^[\s←-⯿⌀-⏿\uD800-􏰀-\uDFFF️‍⃣]+/;

function esc(s) { return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'); }
function svg(name, cls) { return '<svg class="e-ic' + (cls ? ' ' + cls : '') + '" aria-hidden="true"><use href="' + SPRITE + esc(name) + '"/></svg>'; }
function keyOf(el) {
  if (!el) return '';
  if (el.hasAttribute('data-etel-2fa-open')) return '#2fa';
  if (el.hasAttribute('data-etel-shield-open')) return '#shield';
  if (el.hasAttribute('data-etel-display-open')) return '#display';
  if (el.id === 'header-mobile-menu-btn') return '#apps';
  return el.getAttribute('data-page') || '';
}
function iconName(key) { return PAGE_ICON[key] || (key === '#apps' ? 'grid' : 'dot'); }
function q(s, r) { return (r || document).querySelector(s); }
function qa(s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); }

/* ---------- menu icons ---------- */
function menuIcons() {
  qa('.sidebar .nav-item').forEach(function (el) {
    var ic = el.querySelector('.nav-icon'), key = keyOf(el), name = iconName(key);
    if (!ic) return;
    if (ic.getAttribute('data-af') === name) return;
    ic.setAttribute('data-af', name); ic.setAttribute('aria-hidden', 'true');
    ic.innerHTML = svg(name);
  });
}

/* ---------- header ---------- */
function header() {
  var h = q('.header'); if (!h) return;
  var right = q('.header-right', h);
  if (!document.body.classList.contains('af-on')) document.body.classList.add('af-on');
  /* search in the middle of the header */
  var gs = document.getElementById('gsr-open');
  if (gs && !gs.getAttribute('data-af')) {
    gs.setAttribute('data-af', '1'); gs.setAttribute('aria-label', 'Search (Ctrl+K)');
    var lead = gs.querySelector('span[aria-hidden="true"]'); if (lead) lead.outerHTML = svg('search', 'e-sm');
    var lbl = gs.querySelector('.gsr-lbl'); if (lbl) lbl.textContent = 'Search phone, order, ride, person';
  }
  if (gs) {
    var box = document.getElementById('af-search');
    if (!box) { box = document.createElement('div'); box.id = 'af-search'; box.className = 'af-search'; h.insertBefore(box, right || null); }
    if (gs.parentNode !== box) box.appendChild(gs);
  }
  /* the bell: line icon, keep the red count */
  var bell = document.getElementById('nt-bell');
  if (bell && !bell.getAttribute('data-af')) {
    bell.setAttribute('data-af', '1');
    var bs = bell.querySelector('span[aria-hidden="true"]'); if (bs) bs.outerHTML = svg('bell');
  }
  if (right) appsMenu(right);
  /* status chips: clock icon instead of emoji */
  qa('.header-stat').forEach(function (st) {
    var first = st.querySelector('span'); if (!first || first.getAttribute('data-af')) return;
    if (first.classList.contains('header-stat-dot')) return;
    var href = st.getAttribute('href') || '', name = LINK_ICON[href] || (first.id ? '' : 'clock');
    if (name && LEAD.test(first.textContent) && first.textContent.replace(LEAD, '') === '') { first.setAttribute('data-af', '1'); first.setAttribute('aria-hidden', 'true'); first.innerHTML = svg(name, 'e-sm'); }
  });
}
function appsMenu(right) {
  var wrap = document.getElementById('af-apps');
  if (!wrap) {
    wrap = document.createElement('div'); wrap.id = 'af-apps'; wrap.className = 'af-apps';
    wrap.innerHTML = '<button type="button" class="af-apps-btn" aria-label="Apps, security and sign out" aria-haspopup="true" aria-expanded="false" aria-controls="af-apps-list">' +
      svg('grid') + '<span class="af-txt">Apps</span>' + svg('down', 'e-sm') + '</button><div class="af-apps-list" id="af-apps-list" role="menu" hidden></div>';
    right.appendChild(wrap);
  }
  var list = wrap.querySelector('.af-apps-list');
  /* move (not copy) the header links, Shield, two-step and Sign out into the menu */
  qa('.header-right > a.header-stat, .header-right > a.user-btn, .header-right > button.user-btn').forEach(function (a) {
    a.classList.add('af-apps-item'); a.setAttribute('role', 'menuitem');
    if (!a.getAttribute('data-af')) {
      a.setAttribute('data-af', '1');
      var href = a.getAttribute('href') || '', label = a.getAttribute('title') || a.textContent;
      var name = LINK_ICON[href] || (a.tagName === 'BUTTON' ? 'logout' : 'right');
      var text = String(a.textContent || '').replace(LEAD, '').trim();
      if (!text || a.classList.contains('user-btn')) text = a.tagName === 'BUTTON' ? 'Sign out' : href === 'admin-shield.html' ? 'Etel Shield' : href === 'admin-security.html' ? 'Two-step sign-in' : label;
      a.innerHTML = svg(name, 'e-sm') + '<span>' + esc(text) + '</span>';
      a.style.removeProperty('display');
    }
    if (a.tagName === 'BUTTON' && !list.querySelector('.af-sep')) { var sep = document.createElement('div'); sep.className = 'af-sep'; sep.setAttribute('role', 'separator'); list.appendChild(sep); }
    list.appendChild(a);
  });
  /* the phone Apps sheet (#header-mobile-menu) keeps its own copies: give them line icons too */
  qa('#header-mobile-menu .header-stat').forEach(function (st) {
    var first = st.querySelector('span'); if (!first || first.getAttribute('data-af') || first.classList.contains('header-stat-dot')) return;
    var name = LINK_ICON[st.getAttribute('href') || ''] || 'clock';
    if (first.textContent.replace(LEAD, '') === '') { first.setAttribute('data-af', '1'); first.setAttribute('aria-hidden', 'true'); first.innerHTML = svg(name, 'e-sm'); }
  });
}
function setApps(open) {
  var w = document.getElementById('af-apps'); if (!w) return;
  var b = w.querySelector('.af-apps-btn'), l = w.querySelector('.af-apps-list');
  b.setAttribute('aria-expanded', open ? 'true' : 'false'); l.hidden = !open;
  if (open) { var f = l.querySelector('a,button'); if (f) f.focus(); }
}

/* ---------- breadcrumb and the one main action ---------- */
function crumb() {
  var pt = document.getElementById('page-title'); if (!pt) return;
  var c = document.getElementById('af-crumb');
  if (!c) { c = document.createElement('div'); c.id = 'af-crumb'; c.className = 'af-crumb'; pt.parentNode.insertBefore(c, pt); }
  var page = typeof window.currentPage !== 'undefined' ? window.currentPage : '';
  try { if (!page && typeof currentPage !== 'undefined') page = currentPage; } catch (e) { /* not defined */ }
  var parts = [];
  var W = window.AdminWS, wsId = W && W.current ? W.current() : '';
  var wsName = { delivery: 'Delivery', ride: 'Ride', company: 'Company' }[wsId] || '';
  if (wsName) parts.push(wsName);
  var active = q('.sidebar .nav-item.active');
  var g = active && active.closest ? active.closest('.anav-group') : null, gl = g ? q('.anav-head span', g) : null;
  var gname = gl ? gl.textContent.trim() : '';
  if (page !== 'wshome' && gname && gname !== wsName) parts.push(gname);
  if (page === 'wshome') parts.push('Home');
  var h = parts.map(function (p, i) { return (i ? svg('right', 'e-sm') : '') + '<span>' + esc(p) + '</span>'; }).join('');
  if (c.getAttribute('data-h') !== h) { c.setAttribute('data-h', h); c.innerHTML = h; }
  c.setAttribute('aria-label', 'You are here: ' + parts.join(', '));
}
/* The ONE gold button of a page lives in the top bar. These pages draw their own gold button inside the page
   (js/admin-ord.js, admin-rid.js, admin-drv.js, admin-shp.js); the top bar gets a gold copy that presses it,
   and the page's own copy is hidden by css (body[data-af-main]). Everything else in the top bar is quiet. */
var MAIN = {
  orders: ['#ordp [data-phone-order]', 'New phone order', 'phone'],
  rides: ['#ridp [data-book]', 'Book a ride', 'car'],
  ridedrivers: ['#drvp [data-add]', 'Add driver', 'plus'],
  servicegivers: ['#shpp [data-add]', 'Register a business', 'plus']
};
var QUIET = { telebirr: 1 };   /* pages with no gold button at all (their action is in the rows and in the dialog) */
function curPage() {
  var page = '';
  try { if (typeof currentPage !== 'undefined') page = currentPage; } catch (e) { /* not defined */ }
  return page || window.currentPage || '';
}
function mainProxy(ab, m, pg) {
  var px = document.getElementById('af-page-main'), target = q(m[0]);
  if (!px) {
    px = document.createElement('button'); px.type = 'button'; px.id = 'af-page-main'; px.className = 'btn btn-primary af-main';
    px.setAttribute('data-af', '1'); px.setAttribute('aria-label', m[1]);
    px.innerHTML = svg(m[2], 'e-sm') + '<span>' + esc(m[1]) + '</span>';
    px.addEventListener('click', function () { var t2 = q(m[0]); if (t2) t2.click(); });
  }
  if (px.parentNode !== ab) ab.appendChild(px);
  px.style.display = target ? '' : 'none';
  if (target) document.body.setAttribute('data-af-main', pg); else document.body.removeAttribute('data-af-main');
}
function actions() {
  var ab = document.getElementById('action-buttons'); if (!ab) return;
  var pg = curPage(), m = MAIN[pg], old = document.getElementById('af-page-main');
  if (!m) { if (old) old.parentNode.removeChild(old); document.body.removeAttribute('data-af-main'); }
  var first = !m && !QUIET[pg];
  qa('button, a.btn', ab).forEach(function (b) {
    if (b.id === 'af-page-main') return;
    /* emoji off, line icon on */
    if (!b.getAttribute('data-af')) {
      b.setAttribute('data-af', '1');
      var t = b.firstChild;
      while (t && t.nodeType === 3 && !t.nodeValue.trim()) t = t.nextSibling;
      if (t && t.nodeType === 3 && LEAD.test(t.nodeValue)) t.nodeValue = t.nodeValue.replace(LEAD, '');
      if (!b.querySelector('svg')) {
        var label = (b.textContent || '').trim();
        for (var i = 0; i < BTN_ICON.length; i++) if (BTN_ICON[i][0].test(label)) { b.insertAdjacentHTML('afterbegin', svg(BTN_ICON[i][1], 'e-sm')); break; }
      }
    }
    /* a button with an icon can show only the icon in the computer top bar: keep its name for screen readers and as a tooltip */
    var name = (b.textContent || '').replace(/\s+/g, ' ').trim();
    if (b.querySelector('svg') && name) {
      if (!b.classList.contains('af-has-ic')) b.classList.add('af-has-ic');
      if (!b.getAttribute('aria-label')) b.setAttribute('aria-label', name);
      if (!b.getAttribute('title')) b.setAttribute('title', name);
    }
    var prim = b.classList.contains('btn-primary') && b.offsetParent !== null;
    b.classList.toggle('af-main', prim && first);
    b.classList.toggle('af-quiet', !(prim && first));
    if (prim && first) first = false;
  });
  if (m) mainProxy(ab, m, pg);
}

/* ---------- short page names (the old name stays in data-af-old, so the find box and Ctrl+K still find it) ---------- */
var SHORT = {
  liveops: 'Live now', money: 'Cash and refunds', ridepay: 'Ride payments', integrations: 'Payment companies',
  servicegivers: 'Shops', items: 'Products', agents: 'Field agents', '#display': 'Text size'
};
function shortNames() {
  qa('.sidebar .nav-item').forEach(function (el) {
    var key = keyOf(el), want = SHORT[key]; if (!want) return;
    var ic = el.querySelector('.nav-icon'), sp = ic ? ic.nextElementSibling : null;
    if (!sp || sp.tagName !== 'SPAN') return;
    if (!el.hasAttribute('data-af-old')) el.setAttribute('data-af-old', sp.textContent.trim());
    if (sp.getAttribute('data-af-name') !== want) { sp.setAttribute('data-af-name', want); sp.textContent = want; }
  });
}

/* ---------- counts in the menu ----------
   From data the Admin already loads: the notification centre (js/admin-notifications.js, only what this person may see)
   and admin_live_ops (orders waiting, ride requests searching, SOS open; only for staff who may view rides).
   The Payments count is the page's own red badge (#telebirr-badge). */
var LIVE = null, liveAt = 0, liveBusy = false;
var NOTIF_PAGE = { sos: 'liveops', couriers: 'couriers', servicegivers: 'servicegivers', ridedrivers: 'ridedrivers', supportdesk: 'supportdesk' };
function loadLive() {
  var K = window.AdminKit;
  if (!K || !K.api || liveBusy || document.hidden || Date.now() - liveAt < 60000) return;
  liveBusy = true; liveAt = Date.now();
  K.api('admin_live_ops', {}).then(function (r) { liveBusy = false; if (K.okRes(r)) { LIVE = K.data(r); counts(); } }, function () { liveBusy = false; });
}
function counts() {
  var c = {}, hot = {};
  var N = window.ETELNotif && window.ETELNotif.state ? window.ETELNotif.state.d : null;
  if (N && N.items && N.items.forEach) {
    N.items.forEach(function (it) { var pg = NOTIF_PAGE[it.page]; if (pg) { c[pg] = (c[pg] || 0) + 1; if (it.severity === 'critical') hot[pg] = 1; } });
    if (N.counts && N.counts.unread) { c.notifications = N.counts.unread; if (N.counts.unread_critical) hot.notifications = 1; }
  }
  var n = LIVE && LIVE.now ? LIVE.now : null, num = function (o, k) { return o && o[k] != null ? Number(o[k]) || 0 : 0; };
  if (n) {
    c.orders = num(n.orders, 'waiting');
    c.rides = num(n.rides, 'searching');
    c.liveops = num(n.sos, 'open'); if (c.liveops) hot.liveops = 1;
  }
  qa('.sidebar .nav-item').forEach(function (el) {
    var key = keyOf(el), v = c[key] || 0, b = el.querySelector('.af-count');
    /* the old badges inside menu items (Payments and others) get the same look; a 0 hides */
    qa('span', el).forEach(function (s) {
      if (s.classList.contains('af-count') || s.classList.contains('nav-icon') || s.closest('.nav-icon')) return;
      if (/^\s*\d+\s*$/.test(s.textContent) && s.previousElementSibling) { s.classList.add('af-count-old'); s.classList.toggle('af-zero', /^\s*0\s*$/.test(s.textContent)); }
    });
    if (!v) { if (b) b.parentNode.removeChild(b); return; }
    if (!b) { b = document.createElement('span'); b.className = 'af-count'; el.appendChild(b); }
    if (b.textContent !== String(v)) b.textContent = v > 99 ? '99+' : String(v);
    b.classList.toggle('af-hot', !!hot[key]);
    b.setAttribute('aria-label', v + ' waiting');
  });
}

/* ---------- one top bar on computers ----------
   Computer: logo and name at the top of the navy menu; the path, the title, the page buttons, the language, the bell,
   the dark/light button and Apps all in one bar over the page. Phone (768px and less): everything goes back where it was,
   because the phone header and the menu strip keep their old places. Each moved element is the same element, so every
   script that finds it by id keeps working. */
var WIDE = window.matchMedia ? window.matchMedia('(min-width: 769px)') : null;
var MARK = {};
function mark(el, name) { if (!el || MARK[name]) return; var c = document.createComment('af:' + name); el.parentNode.insertBefore(c, el); MARK[name] = c; }
function back(el, name) { var c = MARK[name]; if (el && c && c.parentNode && el.previousSibling !== c) c.parentNode.insertBefore(el, c.nextSibling); }
function themeBtn() {
  var b = document.getElementById('af-theme');
  if (!b) {
    b = document.createElement('button'); b.type = 'button'; b.id = 'af-theme'; b.className = 'af-theme'; b.setAttribute('aria-label', 'Dark mode');
    b.addEventListener('click', function () {
      var t = document.getElementById('dark-theme-toggle');
      if (t) t.click();
      else { var d = !document.body.classList.contains('dark-theme'); document.body.classList.toggle('dark-theme', d); try { localStorage.setItem('theme', d ? 'dark' : 'light'); } catch (e) { /* not remembered */ } }
      setTimeout(themeBtn, 30);
    });
  }
  var dark = document.body.classList.contains('dark-theme'), want = dark ? 'sun' : 'moon';
  if (b.getAttribute('data-ic') !== want) { b.setAttribute('data-ic', want); b.innerHTML = svg(want); }
  b.setAttribute('aria-label', dark ? 'Light mode' : 'Dark mode'); b.setAttribute('title', dark ? 'Light mode' : 'Dark mode');
  return b;
}
function brand() {
  var br = document.getElementById('af-brand');
  if (!br) {
    br = document.createElement('div'); br.id = 'af-brand'; br.className = 'af-brand';
    br.innerHTML = '<span class="af-logo"></span><span class="af-name"><b>ETEL Admin</b><small>Delivery and Ride</small></span>';
    document.body.appendChild(br);
  }
  return br;
}
function layout() {
  var h = q('.header'), left = q('.header-left'), right = q('.header-right'), ch = q('.content-header');
  var pt = document.getElementById('page-title'), cr = document.getElementById('af-crumb'), ab = document.getElementById('action-buttons');
  var logo = left ? left.querySelector('picture') || left.querySelector('img') : null, lang = q('[data-etel-lang-host]');
  if (!h || !left || !right || !ch || !pt) return;
  mark(logo, 'logo'); mark(lang, 'lang'); mark(pt, 'title'); mark(ab, 'actions');
  var head = document.getElementById('af-head');
  if (!head) { head = document.createElement('div'); head.id = 'af-head'; head.className = 'af-head'; left.insertBefore(head, left.firstChild); }
  var tb = themeBtn(), br = brand(), apps = document.getElementById('af-apps');
  if (!WIDE || WIDE.matches) {
    if (!document.body.classList.contains('af-wide')) document.body.classList.add('af-wide');
    if (logo && logo.parentNode !== br.firstChild) br.firstChild.appendChild(logo);
    if (cr && cr.parentNode !== head) head.appendChild(cr);
    if (pt.parentNode !== head) head.appendChild(pt);
    if (lang && lang.parentNode !== right) right.insertBefore(lang, right.querySelector('#nt-bell') || right.firstChild);
    if (tb.parentNode !== right || tb.nextSibling !== apps) right.insertBefore(tb, apps || null);
    if (ab && ab.parentNode !== right) right.appendChild(ab);
  } else {
    if (document.body.classList.contains('af-wide')) document.body.classList.remove('af-wide');
    back(logo, 'logo'); back(lang, 'lang'); back(ab, 'actions');
    if (pt.previousSibling !== MARK.title) back(pt, 'title');
    if (cr && cr.nextSibling !== pt) pt.parentNode.insertBefore(cr, pt);
    if (tb.parentNode) tb.parentNode.removeChild(tb);
  }
}

/* ---------- wiring ---------- */
var t = 0;
function soon() { if (t) return; t = setTimeout(function () { t = 0; run(); }, 60); }
function run() { menuIcons(); shortNames(); header(); layout(); crumb(); actions(); counts(); }
function wire() {
  document.addEventListener('click', function (e) {
    var tg = e.target; if (!tg.closest) return;
    var w = document.getElementById('af-apps'); if (!w) return;
    if (tg.closest('.af-apps-btn')) { setApps(w.querySelector('.af-apps-list').hidden); return; }
    if (!tg.closest('#af-apps')) setApps(false);
    else if (tg.closest('.af-apps-item')) setApps(false);
  });
  document.addEventListener('keydown', function (e) {
    var w = document.getElementById('af-apps'); if (!w || w.querySelector('.af-apps-list').hidden) return;
    if (e.key === 'Escape') { setApps(false); w.querySelector('.af-apps-btn').focus(); return; }
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      var items = qa('.af-apps-item', w), i = items.indexOf(document.activeElement); if (!items.length) return; e.preventDefault();
      i = e.key === 'ArrowDown' ? (i + 1) % items.length : (i <= 0 ? items.length - 1 : i - 1); items[i].focus();
    }
  });
  var orig = window.switchPage;
  if (typeof orig === 'function' && !orig._af) {
    window.switchPage = function () { var r = orig.apply(this, arguments); soon(); return r; };
    window.switchPage._af = true;
  }
  if (window.MutationObserver) {
    var mo = new MutationObserver(soon);
    var sb = q('.sidebar'), ab = document.getElementById('action-buttons'), hd = q('.header'), pt = document.getElementById('page-title');
    if (sb) mo.observe(sb, { childList: true, subtree: true });
    if (ab) mo.observe(ab, { childList: true, subtree: true });
    if (hd) mo.observe(hd, { childList: true });
    if (pt) mo.observe(pt, { childList: true, characterData: true, subtree: true });
    mo.observe(document.body, { attributes: true, attributeFilter: ['class'] });   /* dark/light changed elsewhere: update the theme button */
  }
}

window.AdminFrame = { iconName: iconName, icon: function (k) { return svg(iconName(k)); }, refresh: run };

function install() {
  run(); wire();
  setTimeout(run, 500); setTimeout(run, 1600); setTimeout(run, 4200);
  setTimeout(loadLive, 1200); setInterval(function () { loadLive(); counts(); }, 20000);
  if (WIDE && WIDE.addEventListener) WIDE.addEventListener('change', run);
  window.addEventListener('resize', soon);   /* after js/admin-notifications.js moves the bell on resize */
  document.addEventListener('visibilitychange', function () { if (!document.hidden) loadLive(); });
  if (window.ETEL_CAPS_PROMISE && window.ETEL_CAPS_PROMISE.then) window.ETEL_CAPS_PROMISE.then(function () { setTimeout(run, 120); }, function () { /* the menu stays as it is */ });
}
if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', install); else install();
})();
