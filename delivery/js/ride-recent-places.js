/* ETEL Ride: "Recently visited" places under the Where to? box (additive; the app works without this file).
   Places the rider picked as a drop-off (a search suggestion, a map tap, or a place from this list) are kept on the phone only (localStorage
   etel_ride_recent, newest first, 6 at most). Tap the empty Where to? box to see them; tap one to set the drop-off. A place that is only a plus code
   (like "2RC2+5W7, Addis Ababa") is not kept, because nobody can read it. No inline handlers; text goes through esc. */
(function () {
'use strict';
if (window.__etelRecentPlaces) return;
window.__etelRecentPlaces = true;

var KEY = 'etel_ride_recent', MAX = 6;
var T = { en: { title: "Recently visited", clear: "Clear" } };
T.am = { title: 'በቅርብ ግዜ የመጡት', clear: 'አጫዝ' };
function lang() { try { return localStorage.getItem('etel_lang') === 'am' ? 'am' : 'en'; } catch (e) { return 'en'; } }
function tx(k) { return (T[lang()] || T.en)[k] || T.en[k]; }
function esc(s) { return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'); }
function load() { try { var a = JSON.parse(localStorage.getItem(KEY) || '[]'); return Array.isArray(a) ? a.filter(function (p) { return p && typeof p.a === 'string' && isFinite(p.lat) && isFinite(p.lng); }) : []; } catch (e) { return []; } }
function save(list) { try { localStorage.setItem(KEY, JSON.stringify(list.slice(0, MAX))); } catch (e) { } }
var PLUS_ONLY = /^[2-9CFGHJMPQRVWX]{4,8}\+[2-9CFGHJMPQRVWX]{2,3}(\b|$)/i;
function worth(a) { a = String(a || '').trim(); return a.length >= 3 && a.length <= 160 && !PLUS_ONLY.test(a) && !/^-?\d+\.\d+\s*,\s*-?\d+\.\d+$/.test(a); }
function remember(lat, lng, addr) {
  if (!worth(addr)) return;
  var list = load().filter(function (p) { return p.a !== addr && !(Math.abs(p.lat - lat) < 0.0002 && Math.abs(p.lng - lng) < 0.0002); });
  list.unshift({ a: String(addr).trim(), lat: +lat, lng: +lng });
  save(list);
}

/* ---------- save what the rider picks ---------- */
function hook() {
  if (typeof window.setDropoff !== 'function' || window.setDropoff.__rrp) return false;
  var orig = window.setDropoff;
  var w = function (lat, lng, addr) {
    var r = orig.apply(this, arguments);
    // the address box may be tidied a moment later (a readable name replaces a code): read it after that
    setTimeout(function () {
      var inp = document.getElementById('dropoff-input'), cur = window.RIDE && RIDE.dropoffLatLng;
      if (!inp || !cur || Math.abs(cur.lat - lat) > 1e-7 || Math.abs(cur.lng - lng) > 1e-7) return;
      remember(lat, lng, inp.value || addr);
    }, 2500);
    return r;
  };
  w.__rrp = true; window.setDropoff = w; return true;
}

/* ---------- the list ---------- */
function css() {
  if (document.getElementById('rrp-css')) return;
  var s = document.createElement('style'); s.id = 'rrp-css';
  s.textContent = '#rrp{position:fixed;z-index:9200;max-height:46vh;overflow:auto;border-radius:14px;background:#16141f;border:1px solid rgba(212,175,55,.45);box-shadow:0 12px 30px rgba(0,0,0,.5);font-family:system-ui,sans-serif}' +
    '#rrp,#rrp *{color:#F4EBD0 !important;-webkit-text-fill-color:#F4EBD0 !important}' +
    '#rrp .rrp-h{display:flex;justify-content:space-between;align-items:center;padding:9px 14px 4px;font-size:11.5px;letter-spacing:.04em;text-transform:uppercase;opacity:.75}' +
    '#rrp .rrp-h button{background:none;border:0;font-size:12px;cursor:pointer;text-decoration:underline;padding:2px 4px}' +
    '#rrp .rrp-i{display:flex;align-items:center;gap:10px;width:100%;text-align:left;background:none;border:0;border-top:1px solid rgba(255,255,255,.07);padding:11px 14px;font-size:14.5px;cursor:pointer}' +
    '#rrp .rrp-i small{display:block;font-size:11.5px;opacity:.6;margin-top:1px}#rrp .rrp-p{font-size:18px;opacity:.85}';
  document.head.appendChild(s);
}
function hide() { var p = document.getElementById('rrp'); if (p) p.remove(); }
function show() {
  var inp = document.getElementById('dropoff-input'); if (!inp || inp.value.trim() !== '') { hide(); return; }
  var list = load(); if (!list.length) { hide(); return; }
  css(); hide();
  var r = inp.getBoundingClientRect(), p = document.createElement('div'); p.id = 'rrp';
  p.style.left = Math.max(8, r.left - 40) + 'px'; p.style.width = Math.min(window.innerWidth - 16, r.width + 80) + 'px'; p.style.top = Math.round(r.bottom + 8) + 'px';
  p.innerHTML = '<div class="rrp-h"><span>' + esc(tx('title')) + '</span><button type="button" data-rrp="clear">' + esc(tx('clear')) + '</button></div>' +
    list.map(function (x, i) { return '<button type="button" class="rrp-i" data-rrp="pick" data-i="' + i + '"><span class="rrp-p">&#128205;</span><span>' + esc(x.a) + '<small>' + esc(tx('title')) + '</small></span></button>'; }).join('');
  document.body.appendChild(p);
}
document.addEventListener('focusin', function (e) { if (e.target && e.target.id === 'dropoff-input') show(); });
document.addEventListener('click', function (e) {
  var t = e.target;
  if (t && t.id === 'dropoff-input') { show(); return; }
  var b = t && t.closest ? t.closest('[data-rrp]') : null;
  if (!b) { if (!(t && t.closest && t.closest('#rrp'))) hide(); return; }
  if (b.getAttribute('data-rrp') === 'clear') { save([]); hide(); return; }
  var x = load()[parseInt(b.getAttribute('data-i'), 10)]; if (!x) return;
  hide();
  if (typeof window.setDropoff === 'function') window.setDropoff(x.lat, x.lng, x.a);
  var inp = document.getElementById('dropoff-input'); if (inp) { inp.value = x.a; try { inp.blur(); } catch (er) { } }
});
document.addEventListener('input', function (e) { if (e.target && e.target.id === 'dropoff-input') { if (e.target.value.trim() === '') show(); else hide(); } });
window.addEventListener('scroll', hide, true);

/* ---------- keep the round buttons off the bottom menu ---------- */
(function () {
  var s = document.createElement('style'); s.id = 'rrp-fab';
  s.textContent = '#etel-help-fab{bottom:calc(70px + env(safe-area-inset-bottom,0px)) !important}#etel-apps-btn{bottom:calc(126px + env(safe-area-inset-bottom,0px)) !important}';
  document.head.appendChild(s);
})();

var n = 0, iv = setInterval(function () { if (hook() || ++n > 60) clearInterval(iv); }, 500);
})();
