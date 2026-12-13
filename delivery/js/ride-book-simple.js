/* ETEL Ride: a simpler Book tab (additive; the app works without this file).
   The Book tab showed everything at once: package link, offer your own price, promo code, group trip, schedule. Now only the addresses, the vehicle button and
   the payment row show; one chip "More options" opens the rest. The choice is remembered on the phone (etel_book_more). Nothing is removed or changed:
   the extras are only hidden with a class, so other scripts that add or read them keep working. No inline handlers. */
(function () {
'use strict';
if (window.__etelBookSimple) return;
window.__etelBookSimple = true;

var KEY = 'etel_book_more';
var EXTRA = '#rop-box,#rp-box,#etel-group-btn,#view-book a.loc-card[href*="delivery.etel.et"]';   // the schedule (Now / later) button stays visible next to the payment row
function lang() { try { return localStorage.getItem('etel_lang') === 'am' ? 'am' : 'en'; } catch (e) { return 'en'; } }
var T = { en: { more: 'More options', less: 'Fewer options', hint: 'Group trip, offer your own price, promo code, send a package' } };
function tx(k) { return T.en[k]; }
function isOpen() { try { return localStorage.getItem(KEY) === '1'; } catch (e) { return false; } }
function setOpen(v) { try { localStorage.setItem(KEY, v ? '1' : '0'); } catch (e) { } }

function css() {
  if (document.getElementById('bks-css')) return;
  var s = document.createElement('style'); s.id = 'bks-css';
  s.textContent = '#view-book.bk-collapsed .bk-extra{display:none !important}' +
    '#bk-more{display:flex;align-items:center;justify-content:space-between;gap:8px;width:100%;margin:10px 0 0;padding:11px 14px;border-radius:12px;border:1px dashed rgba(212,175,55,.5);background:transparent;cursor:pointer;font-family:inherit}' +
    '#bk-more,#bk-more *{color:var(--brand-accent-text,#0B4FB3) !important;-webkit-text-fill-color:var(--brand-accent-text,#0B4FB3) !important}' +
    'html[data-etel-theme="dark"] #bk-more,html[data-etel-theme="dark"] #bk-more *{color:var(--brand-accent-text,#8DB8FF) !important;-webkit-text-fill-color:var(--brand-accent-text,#8DB8FF) !important}' +
    '#bk-more{border-color:rgba(31,123,255,.55) !important;min-height:44px}' +
    '#bk-more b{font-size:14px}#bk-more small{display:block;font-size:13px;font-weight:400}#bk-more .bk-ar{font-size:15px;transition:transform .15s}' +
    '#bk-more[aria-expanded="true"] .bk-ar{transform:rotate(180deg)}';
  document.head.appendChild(s);
}
function paint() {
  var view = document.getElementById('view-book'); if (!view) return;
  css();
  var open = isOpen();
  view.classList.toggle('bk-collapsed', !open);
  [].forEach.call(view.querySelectorAll(EXTRA), function (el) { if (!el.classList.contains('bk-extra')) el.classList.add('bk-extra'); });
  var b = document.getElementById('bk-more');
  if (!b) {
    var anchor = view.querySelector('.loc-card'); if (!anchor || !anchor.parentNode) return;
    b = document.createElement('button'); b.type = 'button'; b.id = 'bk-more';
    anchor.parentNode.insertBefore(b, anchor.nextSibling);
  }
  var html = '<span><b>' + (open ? tx('less') : tx('more')) + '</b><small>' + tx('hint') + '</small></span><span class="bk-ar">&#9662;</span>';
  if (b.getAttribute('data-s') !== (open ? '1' : '0')) { b.innerHTML = html; b.setAttribute('data-s', open ? '1' : '0'); }
  b.setAttribute('aria-expanded', open ? 'true' : 'false');
}
document.addEventListener('click', function (e) {
  var b = e.target && e.target.closest ? e.target.closest('#bk-more') : null; if (!b) return;
  setOpen(!isOpen()); paint();
});
var timer = 0;
function later() { clearTimeout(timer); timer = setTimeout(paint, 120); }
function start() {
  paint();
  var view = document.getElementById('view-book');
  if (view) new MutationObserver(later).observe(view, { childList: true, subtree: true });
}
function boot() {
  var n = 0, iv = setInterval(function () { if (document.getElementById('view-book') || ++n > 40) { clearInterval(iv); start(); } }, 250);
}
if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot); else boot();
})();
