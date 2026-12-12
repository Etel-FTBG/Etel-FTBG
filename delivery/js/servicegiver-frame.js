/* ============================================================
   ETEL Shop (Service Giver app) - the frame (Phase 2, step 2). Client only.
   - Phone: a bottom tab bar (Home, Orders, Menu, Money, More). Each tab presses the REAL menu item, so the permission
     checks and switchPage keep working. More opens the side menu (everything else + Help + Logout).
   - The floating round buttons (bell, refresh, chats, dark/light, help) are hidden by css/servicegiver-frame.css and their
     jobs move into the top bar as quiet buttons that press the original button. Help moves into the side menu.
   - Side menu: short group labels that hide when every item below them is hidden by a permission.
   No API calls here. Loaded after js/servicegiver.js.
   ============================================================ */
(function () {
'use strict';
if (!document.getElementById('sidebar')) return;
function q(s, r) { return (r || document).querySelector(s); }
function qa(s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); }
function ic(n, s) { return '<svg class="e-ic" aria-hidden="true" width="' + (s || 20) + '" height="' + (s || 20) + '"><use href="img/etel-icons.svg#i-' + n + '"/></svg>'; }
function press(sel) { var e = q(sel); if (e) e.click(); }

/* ---------- top bar tools (replace the floating buttons) ---------- */
var TOOLS = [
  ['sgf-bell', 'bell', 'Order sound', '#etel-sound-chip'],
  ['sgf-refresh', 'refresh', 'Refresh', '#sg-refresh-btn'],
  ['sgf-chats', 'message', 'Your chats', '#eoc-fab'],
  ['sgf-theme', 'moon', 'Dark mode', '#dark-theme-toggle']
];
function tools() {
  var hr = q('.header-right'); if (!hr) return;
  var box = document.getElementById('sgf-tools');
  if (!box) {
    box = document.createElement('div'); box.id = 'sgf-tools'; box.className = 'sgf-tools'; box.setAttribute('role', 'group'); box.setAttribute('aria-label', 'Tools');
    TOOLS.forEach(function (t) {
      var b = document.createElement('button'); b.type = 'button'; b.id = t[0]; b.className = 'sgf-tool'; b.setAttribute('aria-label', t[2]); b.setAttribute('title', t[2]);
      b.innerHTML = ic(t[1], 20) + (t[0] === 'sgf-chats' ? '<span class="sgf-dot" hidden></span>' : '');
      b.addEventListener('click', function () { press(t[3]); setTimeout(sync, 120); });
      box.appendChild(b);
    });
    var prof = q('.user-profile', hr);
    hr.insertBefore(box, prof || null);
  }
}
function sync() {
  /* sound: the original chip says on or off in its title */
  var chip = q('#etel-sound-chip'), bell = document.getElementById('sgf-bell');
  if (bell) {
    bell.hidden = !chip;
    if (chip) { var tt = (chip.getAttribute('title') || chip.getAttribute('aria-label') || '').trim(); if (tt) { if (bell.getAttribute('title') !== tt) { bell.setAttribute('aria-label', tt); bell.setAttribute('title', tt); } } bell.classList.toggle('off', /on\b/i.test(tt) && !/off\b/i.test(tt)); }
  }
  /* chats: the little dot shows when the original button has a number */
  var fab = q('#eoc-fab'), chats = document.getElementById('sgf-chats');
  if (chats) {
    chats.hidden = !fab;
    var bd = fab ? q('.eoc-badge', fab) : null, n = bd ? (bd.textContent || '').trim() : '', dot = q('.sgf-dot', chats);
    if (dot) dot.hidden = !(n && n !== '0' && bd && bd.offsetParent !== null);
  }
  var rf = document.getElementById('sgf-refresh'); if (rf) rf.hidden = !q('#sg-refresh-btn');
  /* dark / light */
  var th = document.getElementById('sgf-theme');
  if (th) {
    th.hidden = !q('#dark-theme-toggle');
    var light = document.body.classList.contains('etel-light'), name = light ? 'Dark mode' : 'Light mode';
    var mt = document.getElementById('sgf-m-theme');
    if (mt && mt.getAttribute('data-name') !== name) { mt.setAttribute('data-name', name); mt.innerHTML = '<div class="menu-icon">' + ic(light ? 'moon' : 'sun', 20) + '</div><div class="menu-label">' + name + '</div>'; }
    if (th.getAttribute('data-name') !== name) { th.setAttribute('data-name', name); th.setAttribute('aria-label', name); th.setAttribute('title', name); th.innerHTML = ic(light ? 'moon' : 'sun', 20); }
  }
}

/* ---------- extra side menu rows: Help (always), Refresh and Dark / Light mode (phone only: the top bar has no room) ---------- */
function extraItem(id, icon, label, cls, fn) {
  var d = document.createElement('div'); d.className = 'menu-item' + (cls ? ' ' + cls : ''); d.id = id; d.setAttribute('role', 'button'); d.tabIndex = 0;
  d.innerHTML = '<div class="menu-icon">' + ic(icon, 20) + '</div><div class="menu-label">' + label + '</div>';
  d.addEventListener('click', fn); d.addEventListener('keydown', function (e) { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); fn(); } });
  return d;
}
function helpItem() {
  var nav = q('.sidebar-menu'); if (!nav || document.getElementById('sgf-help')) return;
  if (!q('#etel-help-fab')) return;
  nav.appendChild(extraItem('sgf-help', 'help', 'Help and support', '', function () { var a = q('#etel-help-fab'); if (a) { if (a.href && a.target !== '_blank') { window.location.href = a.href; } else { a.click(); } } }));
  nav.appendChild(extraItem('sgf-m-refresh', 'refresh', 'Refresh', 'sgf-only-phone', function () { press('#sg-refresh-btn'); }));
  nav.appendChild(extraItem('sgf-m-theme', 'moon', 'Dark mode', 'sgf-only-phone', function () { press('#dark-theme-toggle'); setTimeout(sync, 120); }));
}

/* ---------- side menu groups ---------- */
function groups() {
  var nav = q('.sidebar-menu'); if (!nav) return;
  var cur = null, any = false;
  Array.prototype.slice.call(nav.children).concat([null]).forEach(function (el) {
    if (!el || el.classList.contains('menu-group')) { if (cur) cur.hidden = !any; cur = el; any = false; return; }
    if (el.style.display !== 'none' && !el.hidden) any = true;
  });
}

/* ---------- phone tab bar ---------- */
var TABS = [['dashboard', 'home', 'Home'], ['orders', 'package', 'Orders'], ['services', 'store', 'Menu'], ['payments', 'wallet', 'Money'], ['more', 'more', 'More']];
function tabs() {
  var bar = document.getElementById('sgf-tabs');
  if (!bar) {
    bar = document.createElement('nav'); bar.id = 'sgf-tabs'; bar.className = 'sgf-tabs'; bar.setAttribute('role', 'navigation'); bar.setAttribute('aria-label', 'Main');
    bar.innerHTML = TABS.map(function (t) {
      return '<button type="button" class="sgf-tab" data-sgf-tab="' + t[0] + '">' + ic(t[1], 22) + '<span class="sgf-tl">' + t[2] + '</span>' + (t[0] === 'orders' ? '<span class="sgf-badge" hidden></span>' : '') + '</button>';
    }).join('');
    bar.addEventListener('click', function (e) {
      var b = e.target.closest ? e.target.closest('[data-sgf-tab]') : null; if (!b) return;
      var k = b.getAttribute('data-sgf-tab');
      if (k === 'more') { var o = q('#sidebar').classList.contains('open'); if (o) { press('#sidebar-overlay'); } else { var h = q('.hamburger'); if (h) h.click(); } setTimeout(tabState, 60); return; }
      var m = q('.menu-item[data-page="' + k + '"]'); if (m) m.click(); setTimeout(tabState, 60);
    });
    document.body.appendChild(bar);
  }
  tabState();
}
function tabState() {
  var bar = document.getElementById('sgf-tabs'); if (!bar) return;
  var open = q('#sidebar').classList.contains('open'), activeKey = '';
  var act = q('.menu-item.active[data-page]'); if (act) activeKey = act.getAttribute('data-page');
  var direct = { dashboard: 1, orders: 1, services: 1, payments: 1 };
  qa('[data-sgf-tab]', bar).forEach(function (b) {
    var k = b.getAttribute('data-sgf-tab'), on, hide = false;
    if (k === 'more') on = open || (activeKey && !direct[activeKey]);
    else { var m = q('.menu-item[data-page="' + k + '"]'); hide = !m || m.style.display === 'none'; on = !open && activeKey === k; }
    b.hidden = hide; b.classList.toggle('on', !!on); b.classList.toggle('active', !!on); /* 'active' keeps etel-a11y from removing aria-current */
    if (on) b.setAttribute('aria-current', 'page'); else b.removeAttribute('aria-current');
  });
  var ob = q('#orders-badge'), tb = q('.sgf-badge', bar), n = ob ? (ob.textContent || '').trim() : '';
  if (tb) { var show = n && n !== '0' && ob.style.display !== 'none'; tb.hidden = !show; if (show) tb.textContent = n; }
}

/* ---------- wiring ---------- */
var t = 0;
function soon() { if (t) return; t = setTimeout(function () { t = 0; run(); }, 80); }
function run() { tools(); sync(); helpItem(); groups(); tabs(); }
run();
/* react to the page changing (a menu item shown by a permission, a badge number, the sound chip), but not to our own changes */
function ours(n) { return n && n.closest && n.closest('#sgf-tools, #sgf-tabs, #sgf-help, #sgf-m-refresh, #sgf-m-theme'); }
new MutationObserver(function (list) { for (var i = 0; i < list.length; i++) { if (!ours(list[i].target)) { soon(); return; } } })
  .observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ['class', 'style', 'hidden', 'title'] });
document.addEventListener('click', function () { setTimeout(tabState, 80); }, true);
window.addEventListener('resize', soon);
})();
