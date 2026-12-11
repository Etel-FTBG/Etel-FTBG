/* ETEL Admin - person card at the bottom of the side menu.
   Shows avatar letters, the name, the role and a gold DEMO tag for demo accounts. Tap it for: My profile, Theme, Language, Sign out.
   Desktop: the card sits at the bottom of the side menu. Phones: the side menu is the "All pages" sheet, so the card sits at the bottom of that sheet.
   Data: window.ETEL_ME and ETEL_CAPS (set by admin-roles.js from admin_get_my_capabilities) and the signed-in user saved by the login page.
   It never shows or stores a password, a token or a hash. Every value goes through esc. English only (Amharic not translated yet). */
(function () {
'use strict';
if (window.ETELPersonCard) return;
function ic(n) { return '<svg class="e-ic e-sm" aria-hidden="true"><use href="img/etel-icons.svg#i-' + n + '"/></svg>'; }   /* line icons, never emoji */
function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
var P = { name: '', phone: '', role: '', demo: false };
var open = false;

function saved() { try { return JSON.parse(localStorage.getItem('etel_user') || '{}') || {}; } catch (e) { return {}; } }
function read() {
  var u = saved(), me = window.ETEL_ME || {}, caps = window.ETEL_CAPS || [];
  P.name = (me.name || u.name || 'Admin') + '';
  P.phone = (u.phone || '') + '';
  P.demo = !!(window.ETEL_DEMO || me.demo);
  P.role = me.staff_role ? me.staff_role : (caps.indexOf('*') >= 0 ? 'Super Admin' : 'Admin');
}
function initials(n) {
  var w = String(n).replace(/[^A-Za-zሀ-፿0-9 ]/g, ' ').trim().split(/\s+/).filter(Boolean);
  if (!w.length) return 'A';
  return (w.length === 1 ? w[0].slice(0, 2) : w[0].charAt(0) + w[w.length - 1].charAt(0)).toUpperCase();
}
function dark() { return document.body.classList.contains('dark-theme'); }

function css() {
  if (document.getElementById('pc-css')) return;
  var s = document.createElement('style'); s.id = 'pc-css';
  s.textContent = [
    '.pc-wrap{position:sticky;bottom:0;margin-top:auto;padding:10px 8px 8px;background:inherit;z-index:5}',
    '.pc-wrap.pc-sheet{position:relative;flex:none;padding:10px 12px 14px;border-top:1px solid rgba(128,128,128,.3)}',
    '.pc-card{display:flex;align-items:center;gap:10px;width:100%;text-align:left;padding:10px;border-radius:16px;border:1px solid rgba(212,175,55,.45);background:rgba(212,175,55,.1);color:inherit;font:inherit;cursor:pointer}',
    '.pc-card:hover,.pc-card:focus-visible{border-color:#D4AF37;outline:none;background:rgba(212,175,55,.18)}',
    '.pc-av{flex:none;width:40px;height:40px;border-radius:50%;display:flex;align-items:center;justify-content:center;font-weight:800;font-size:14px;letter-spacing:.02em;background:#1C2C55;color:#DCE5F7;border:0}',
    '.pc-tx{flex:1;min-width:0}.pc-name{display:flex;align-items:center;font-weight:800;font-size:14px;min-width:0}.pc-nm{white-space:nowrap;overflow:hidden;text-overflow:ellipsis;min-width:0}',
    '.pc-role{display:block;font-size:13px;opacity:.75;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}',
    '.pc-demo{display:inline-block;flex:none;font-size:13px;font-weight:800;letter-spacing:.07em;padding:1px 7px;border-radius:99px;background:#D4AF37;color:#0b1b4d;margin-left:6px;vertical-align:1px}',
    '.pc-chev{flex:none;font-size:13px;opacity:.7}',
    '.pc-menu{position:absolute;left:8px;right:8px;bottom:calc(100% - 4px);border-radius:14px;padding:6px;background:var(--surface,#fff);color:var(--text,#0E1524);border:1px solid var(--border,#E2E6EC);box-shadow:var(--sh-3,0 12px 36px rgba(0,0,0,.2))}',
    '.pc-menu[hidden]{display:none}',
    '.pc-wrap.pc-sheet .pc-menu{left:12px;right:12px}',
    '.pc-item{display:flex;align-items:center;gap:10px;width:100%;padding:11px 12px;border:0;border-radius:10px;background:transparent;color:inherit;font:inherit;font-size:14px;text-align:left;cursor:pointer}',
    '.pc-item:hover{background:var(--sunken,#EEF1F5)}.pc-item:focus-visible{background:var(--sunken,#EEF1F5);outline:2px solid var(--focus,#1368E8);outline-offset:-2px}',
    '.pc-item.out{color:var(--bad,#C0362C);font-weight:600}.pc-item small{margin-left:auto;opacity:.7;font-size:13px}',
    '.pc-ov{position:fixed;inset:0;z-index:100003;background:rgba(8,6,20,.6);display:flex;align-items:center;justify-content:center;padding:14px}',
    '.pc-dlg{width:min(420px,100%);border-radius:18px;padding:18px;background:var(--surface,#fff);color:var(--text,#0E1524);border:1px solid var(--border,#E2E6EC)}',
    '.pc-dlg h3{margin:0 0 12px;font-size:17px}.pc-big{display:flex;align-items:center;gap:12px;margin:0 0 12px}.pc-big .pc-av{width:54px;height:54px;font-size:18px}',
    '.pc-row{display:flex;justify-content:space-between;gap:10px;padding:9px 0;border-top:1px solid rgba(128,128,128,.3);font-size:13px}.pc-row span:first-child{opacity:.7}',
    '.pc-close{margin-top:14px;width:100%;padding:11px;border-radius:12px;border:1px solid rgba(212,175,55,.6);background:rgba(212,175,55,.15);color:inherit;font:inherit;font-weight:700;cursor:pointer}',
    '@media(max-width:768px){.sidebar>.pc-wrap{display:none!important}}',
    '@media(min-width:769px){.aws-sheet .pc-wrap{display:none}}'
  ].join('');
  document.head.appendChild(s);
}

function cardHtml(sheet) {
  return '<button type="button" class="pc-card" aria-haspopup="menu" aria-expanded="false" data-pc="card" aria-label="Account: ' + esc(P.name) + ', ' + esc(P.role) + (P.demo ? ', demo account' : '') + '">' +
    '<span class="pc-av" aria-hidden="true">' + esc(initials(P.name)) + '</span>' +
    '<span class="pc-tx"><span class="pc-name"><span class="pc-nm">' + esc(P.name) + '</span>' + (P.demo ? '<span class="pc-demo">DEMO</span>' : '') + '</span><span class="pc-role">' + esc(P.role) + '</span></span>' +
    '<span class="pc-chev" aria-hidden="true">' + ic('up') + '</span></button>' +
    '<div class="pc-menu" role="menu" hidden>' +
    '<button type="button" class="pc-item" role="menuitem" data-pc="profile">' + ic('user') + 'My profile</button>' +
    '<button type="button" class="pc-item" role="menuitem" data-pc="theme">' + ic(dark() ? 'sun' : 'moon') + 'Theme<small>' + (dark() ? 'Dark' : 'Light') + '</small></button>' +
    '<button type="button" class="pc-item" role="menuitem" data-pc="lang">' + ic('globe') + 'Language</button>' +
    '<button type="button" class="pc-item out" role="menuitem" data-pc="out">' + ic('logout') + 'Sign out</button></div>';
}
function mount(host, sheet) {
  if (!host || host.querySelector(':scope > .pc-wrap')) return;
  var w = document.createElement('div'); w.className = 'pc-wrap' + (sheet ? ' pc-sheet' : ''); w.setAttribute('data-pc-wrap', sheet ? 'sheet' : 'side');
  w.innerHTML = cardHtml(sheet);
  host.appendChild(w);
}
function repaint() {
  read();
  Array.prototype.forEach.call(document.querySelectorAll('.pc-wrap'), function (w) {
    var sheet = w.getAttribute('data-pc-wrap') === 'sheet';
    w.innerHTML = cardHtml(sheet);
  });
  open = false;
}
function closeMenus() {
  open = false;
  Array.prototype.forEach.call(document.querySelectorAll('.pc-menu'), function (m) { m.hidden = true; });
  Array.prototype.forEach.call(document.querySelectorAll('.pc-card'), function (c) { c.setAttribute('aria-expanded', 'false'); });
}
function toggleMenu(wrap) {
  var m = wrap.querySelector('.pc-menu'), c = wrap.querySelector('.pc-card'); if (!m) return;
  var show = m.hidden; closeMenus();
  if (show) { m.hidden = false; c.setAttribute('aria-expanded', 'true'); open = true; var f = m.querySelector('.pc-item'); if (f) f.focus(); }
}

function profile() {
  closeMenus();
  var ov = document.createElement('div'); ov.className = 'pc-ov'; ov.setAttribute('role', 'dialog'); ov.setAttribute('aria-modal', 'true'); ov.setAttribute('aria-label', 'My profile'); ov.setAttribute('data-pc-dialog', '1');
  var caps = window.ETEL_CAPS || [];
  ov.innerHTML = '<div class="pc-dlg"><h3>My profile</h3><div class="pc-big"><span class="pc-av" aria-hidden="true">' + esc(initials(P.name)) + '</span><div><b>' + esc(P.name) + '</b>' + (P.demo ? '<span class="pc-demo">DEMO</span>' : '') + '<div style="font-size:13px;opacity:.75">' + esc(P.role) + '</div></div></div>' +
    '<div class="pc-row"><span>Phone</span><span>' + esc(P.phone || '-') + '</span></div>' +
    '<div class="pc-row"><span>Role</span><span>' + esc(P.role) + '</span></div>' +
    '<div class="pc-row"><span>Access</span><span>' + (caps.indexOf('*') >= 0 ? 'Everything' : esc(caps.length) + ' permission' + (caps.length === 1 ? '' : 's')) + '</span></div>' +
    (P.demo ? '<div class="pc-row"><span>Account</span><span>Demo (test period)</span></div>' : '') +
    '<div class="pc-row"><span>Two-step sign-in</span><a href="admin-security.html" style="color:#D4AF37;font-weight:700">Open</a></div>' +
    '<button type="button" class="pc-close" data-pc="close">Close</button></div>';
  document.body.appendChild(ov);
  var b = ov.querySelector('.pc-close'); if (b) b.focus();
}
function closeProfile() { var d = document.querySelector('[data-pc-dialog]'); if (d && d.parentNode) d.parentNode.removeChild(d); }
function theme() {
  var t = document.getElementById('dark-theme-toggle');
  if (t) t.click();
  else { var d = !dark(); document.body.classList.toggle('dark-theme', d); try { localStorage.setItem('theme', d ? 'dark' : 'light'); } catch (e) { /* not remembered */ } }
  closeMenus(); repaint();
}
function lang() {
  closeMenus();
  if (window.EtelLangs && typeof window.EtelLangs.open === 'function') { window.EtelLangs.open(); return; }
  var b = document.querySelector('[data-etel-lang-host] button, .etel-lang-btn'); if (b) b.click();
}
function out() { closeMenus(); if (typeof window.doLogout === 'function') window.doLogout(); }

function onClick(e) {
  var t = e.target.closest ? e.target.closest('[data-pc]') : null;
  if (!t) { if (open && !(e.target.closest && e.target.closest('.pc-wrap'))) closeMenus(); return; }
  var k = t.getAttribute('data-pc');
  if (k === 'card') toggleMenu(t.closest('.pc-wrap'));
  else if (k === 'profile') profile();
  else if (k === 'theme') theme();
  else if (k === 'lang') lang();
  else if (k === 'out') out();
  else if (k === 'close') closeProfile();
}
function onKey(e) {
  if (e.key !== 'Escape') return;
  /* Escape closes only what the card opened (the profile or the menu), not the "All pages" sheet behind it */
  if (document.querySelector('[data-pc-dialog]')) { e.stopPropagation(); closeProfile(); return; }
  if (open) { e.stopPropagation(); var c = document.querySelector('.pc-card[aria-expanded="true"]'); closeMenus(); if (c) c.focus(); }
}

function place() {
  css(); read();
  var sb = document.querySelector('.sidebar'); if (sb) { mount(sb, false); }
  var sh = document.querySelector('.aws-sheet'); if (sh) mount(sh, true);
}
function install() {
  document.addEventListener('click', onClick);
  document.addEventListener('keydown', onKey, true);
  place();
  /* the "All pages" sheet is made when it is opened, so watch for it */
  if (window.MutationObserver) new MutationObserver(function () { if (document.querySelector('.aws-sheet') && !document.querySelector('.aws-sheet .pc-wrap')) place(); }).observe(document.body, { childList: true });
  var p = window.ETEL_CAPS_PROMISE; if (p && p.then) p.then(repaint, repaint);
  window.ETELPersonCard = { repaint: repaint, state: P };
}
if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', install); else install();
})();
