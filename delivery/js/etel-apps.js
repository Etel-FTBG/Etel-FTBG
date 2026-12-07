/* ETEL Apps button - ONE small script every Etel app loads so a person can jump to the group's other apps.
   Add to any page:  <script src="/delivery/js/etel-apps.js" data-app="pay" defer></script>
   data-app = the app this page belongs to (pay, gebeya, madeya, ride, driver, delivery). That app is left out of the list.
   It draws one round button (above the Help button) and a sheet of logos. It only opens links: it sends nothing, stores nothing and
   passes no password or token. The target app asks the person to sign in (EtelID) as usual.
   Opt out on a page with window.ETEL_NO_APPS = true. Change an address with window.ETEL_APPS_URLS = { pay: 'https://...' } (set BEFORE this script). */
(function () {
'use strict';
if (window.ETEL_NO_APPS || document.getElementById('etel-apps-btn')) return;
var path = (location.pathname || '/').toLowerCase();
if (/admin|updater|diag|offline/.test(path)) return;                       // staff and tool pages do not get it
var me = document.currentScript, app = (me && me.getAttribute('data-app')) || '';
var short = /(^|\.)etel\.et$/i.test(location.hostname);                    // on the etel.et names the short addresses are shown, like the EtelID portal
var IMG = '/delivery/img/apps/';
try { if (me && me.src) IMG = new URL('../img/apps/', me.src).pathname; } catch (e) { /* keep the default */ }
var LIST = [
  { id: 'pay',      name: 'EtelPay',        url: short ? 'https://pay.etel.et/'                        : '/Etel.Pay/wallet/login.html' },
  { id: 'gebeya',   name: 'EtelGebeya',     url: short ? 'https://shop.etel.et/'                       : '/EtelGebeya/' },
  { id: 'madeya',   name: 'EtelMadeya',     url: short ? 'https://gas.etel.et/'                        : '/EtelMadeya/' },
  { id: 'delivery', name: 'Etel Delivery',  url: short ? 'https://delivery.etel.et/delivery/customer.html' : '/delivery/customer.html' },
  { id: 'ride',     name: 'Etel Ride',      url: short ? 'https://ride.etel.et/'                       : '/delivery/ride/' },
  { id: 'driver',   name: 'Etel Driver',    url: short ? 'https://delivery.etel.et/delivery/driver/'   : '/delivery/driver/' }
];
var over = window.ETEL_APPS_URLS || {};
var items = [];
for (var i = 0; i < LIST.length; i++) {
  if (LIST[i].id === app) continue;
  var u = typeof over[LIST[i].id] === 'string' && /^(https:\/\/|\/)/.test(over[LIST[i].id]) ? over[LIST[i].id] : LIST[i].url;
  items.push({ id: LIST[i].id, name: LIST[i].name, url: u });
}
if (!items.length) return;

var st = document.createElement('style');
st.textContent = '#etel-apps-btn{position:fixed;left:14px;bottom:calc(74px + env(safe-area-inset-bottom,0px));z-index:900;width:48px;height:48px;border-radius:50%;border:0;cursor:pointer;display:flex;align-items:center;justify-content:center;' +
  'background:#14110a;color:#E6C85A;box-shadow:0 6px 18px rgba(0,0,0,.35),0 0 0 2px rgba(230,200,90,.7)}' +
  '#etel-apps-btn:active{transform:scale(.94)}#etel-apps-btn:focus-visible{outline:3px solid #E6C85A;outline-offset:3px}#etel-apps-btn svg{width:24px;height:24px}' +
  '#etel-apps-bg{position:fixed;inset:0;z-index:1000;background:rgba(0,0,0,.55);display:none;align-items:flex-end;justify-content:center}' +
  '#etel-apps-bg.on{display:flex}' +
  '#etel-apps-sheet{width:100%;max-width:460px;background:#14110a;color:#F5E6A3;border-radius:18px 18px 0 0;padding:16px 14px calc(18px + env(safe-area-inset-bottom,0px));box-shadow:0 -10px 30px rgba(0,0,0,.5);font-family:system-ui,-apple-system,Segoe UI,Roboto,sans-serif}' +
  '#etel-apps-sheet h2{margin:0 0 12px;font-size:15px;letter-spacing:.04em;text-transform:uppercase;color:#E6C85A!important;display:flex;justify-content:space-between;align-items:center}' +
  '#etel-apps-x{background:none!important;border:0;color:#F5E6A3!important;font-size:22px!important;line-height:1;cursor:pointer;padding:4px 8px}' +
  '#etel-apps-grid{display:grid;grid-template-columns:repeat(3,1fr);gap:10px}' +
  '#etel-apps-grid a{display:flex;flex-direction:column;align-items:center;gap:6px;padding:10px 4px;border-radius:12px;background:rgba(230,200,90,.08);border:1px solid rgba(230,200,90,.25);color:#F5E6A3!important;text-decoration:none;font-size:12px;font-weight:600;text-align:center}' +
  '#etel-apps-grid a span{color:#F5E6A3!important}' +
  '#etel-apps-grid a:active{transform:scale(.97)}#etel-apps-grid img{width:56px;height:56px;object-fit:contain}' +
  '@media print{#etel-apps-btn,#etel-apps-bg{display:none!important}}';
document.head.appendChild(st);

var b = document.createElement('button');
b.id = 'etel-apps-btn'; b.type = 'button'; b.setAttribute('aria-label', 'Etel apps'); b.title = 'Etel apps';
b.setAttribute('aria-haspopup', 'dialog');
b.innerHTML = '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><rect x="3" y="3" width="7" height="7" rx="1.6"/><rect x="14" y="3" width="7" height="7" rx="1.6"/><rect x="3" y="14" width="7" height="7" rx="1.6"/><rect x="14" y="14" width="7" height="7" rx="1.6"/></svg>';

var bg = document.createElement('div');
bg.id = 'etel-apps-bg'; bg.setAttribute('role', 'dialog'); bg.setAttribute('aria-modal', 'true'); bg.setAttribute('aria-label', 'Etel apps');
var sheet = document.createElement('div'); sheet.id = 'etel-apps-sheet';
var h = document.createElement('h2'); h.appendChild(document.createTextNode('Etel apps'));
var x = document.createElement('button'); x.id = 'etel-apps-x'; x.type = 'button'; x.setAttribute('aria-label', 'Close'); x.textContent = '\u00d7';
h.appendChild(x); sheet.appendChild(h);
var grid = document.createElement('div'); grid.id = 'etel-apps-grid';
items.forEach(function (it) {
  var a = document.createElement('a'); a.href = it.url; a.target = '_blank'; a.rel = 'noopener';
  var im = document.createElement('img'); im.src = IMG + it.id + '.webp'; im.alt = ''; im.width = 56; im.height = 56; im.loading = 'lazy';
  var sp = document.createElement('span'); sp.textContent = it.name;
  a.appendChild(im); a.appendChild(sp); grid.appendChild(a);
});
sheet.appendChild(grid); bg.appendChild(sheet);

function open() { bg.classList.add('on'); var f = grid.querySelector('a'); if (f) f.focus(); }
function close() { bg.classList.remove('on'); b.focus(); }
b.addEventListener('click', open);
x.addEventListener('click', close);
bg.addEventListener('click', function (e) { if (e.target === bg) close(); });
document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && bg.classList.contains('on')) close(); });

/* Rests above a fixed bottom menu instead of covering its first tab (same rule as the Help button). */
var NAVS = 'nav,[class*="bottom-nav"],[class*="bottomnav"],[class*="tabbar"],[class*="tab-bar"]';
function navHeight() {
  var hh = 0, list = document.querySelectorAll(NAVS);
  for (var i = 0; i < list.length; i++) {
    var cs = getComputedStyle(list[i]);
    if (cs.position !== 'fixed' || cs.display === 'none' || cs.visibility === 'hidden') continue;
    var r = list[i].getBoundingClientRect();
    if (r.height > 20 && r.height < 160 && r.bottom >= window.innerHeight - 6 && r.width > window.innerWidth * 0.5 && hh < r.height) hh = r.height;
  }
  return Math.round(hh);
}
function place() { var nh = navHeight(); b.style.bottom = 'calc(' + (nh ? nh + 70 : 74) + 'px + env(safe-area-inset-bottom,0px))'; }
(document.body || document.documentElement).appendChild(b);
(document.body || document.documentElement).appendChild(bg);
place(); window.addEventListener('resize', place);
setTimeout(place, 700); setTimeout(place, 2500); setTimeout(place, 6000);   // menus appear after sign-in
})();
