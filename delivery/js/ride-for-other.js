/* ETEL Ride - book for someone else (additive script, no bundle release).
   Book tab: a small "Who rides?" row with two chips, "Myself" and "Someone else". With "Someone else" two boxes open: name and phone.
   They are sent with the booking (book_ride gets for_name and for_phone); the driver then sees that person on the offer and on the trip card.
   The account that books still pays and keeps the receipt. After a booking goes through, the row goes back to "Myself".
   Backend: api/lib/ride_for_other.php. Colours are forced because the app theme overrides them. Fails quietly. No inline handlers. */
(function () {
'use strict';
if (window.__etelRideForOther) return;
window.__etelRideForOther = true;
var other = false, nm = '', ph = '';

function css() {
  if (document.getElementById('rfo-css')) return;
  var s = document.createElement('style'); s.id = 'rfo-css';
  s.textContent = '#rfo-box{margin:10px 0;padding:10px 12px;border-radius:14px;background:#1c2233 !important;border:1px solid rgba(255,255,255,.12)}' +
    '#rfo-box,#rfo-box *{color:#EDEDF5 !important;-webkit-text-fill-color:#EDEDF5 !important}' +
    '#rfo-box .rfo-t{font-size:12px;font-weight:700;margin-bottom:8px;opacity:.85}' +
    '#rfo-box .rfo-row{display:flex;gap:8px}' +
    '#rfo-box .rfo-chip{flex:1;padding:9px 6px;border-radius:999px;border:1px solid rgba(255,255,255,.18);background:rgba(255,255,255,.05) !important;font-size:13px;font-weight:700;text-align:center;cursor:pointer}' +
    '#rfo-box .rfo-chip.on{background:#D4AF37 !important;border-color:#D4AF37}' +
    '#rfo-box .rfo-chip.on,#rfo-box .rfo-chip.on *{color:#14110a !important;-webkit-text-fill-color:#14110a !important}' +
    '#rfo-box input{width:100%;box-sizing:border-box;margin-top:8px;padding:10px 12px;border-radius:10px;border:1px solid rgba(255,255,255,.2);background:#0f1422 !important;font-size:14px}' +
    '#rfo-box .rfo-h{font-size:11px;margin-top:6px;opacity:.7}';
  document.head.appendChild(s);
}
function box() {
  var b = document.getElementById('rfo-box');
  if (b) return b;
  var anchor = document.getElementById('fare-card');
  if (!anchor || !anchor.parentNode) return null;
  css();
  b = document.createElement('div'); b.id = 'rfo-box';
  b.innerHTML = '<div class="rfo-t">Who rides?</div>' +
    '<div class="rfo-row"><button type="button" class="rfo-chip" data-w="me">Myself</button><button type="button" class="rfo-chip" data-w="other">Someone else</button></div>' +
    '<div id="rfo-form" style="display:none"><input id="rfo-name" type="text" maxlength="60" autocomplete="off" placeholder="Name of the person who rides">' +
    '<input id="rfo-phone" type="tel" maxlength="20" autocomplete="off" placeholder="Their phone (so the driver can call)">' +
    '<div class="rfo-h">You pay and keep the receipt. The driver sees this name and phone.</div></div>';
  anchor.parentNode.insertBefore(b, anchor.nextSibling);
  b.addEventListener('click', function (e) {
    var c = e.target.closest ? e.target.closest('.rfo-chip') : null;
    if (!c) return;
    other = c.getAttribute('data-w') === 'other'; paint();
  });
  b.addEventListener('input', function () { nm = (document.getElementById('rfo-name') || {}).value || ''; ph = (document.getElementById('rfo-phone') || {}).value || ''; });
  return b;
}
function paint() {
  var b = box(); if (!b) return;
  [].forEach.call(b.querySelectorAll('.rfo-chip'), function (c) { c.classList.toggle('on', (c.getAttribute('data-w') === 'other') === other); });
  var f = document.getElementById('rfo-form'); if (f) f.style.display = other ? 'block' : 'none';
}
function reset() {
  other = false; nm = ''; ph = '';
  var a = document.getElementById('rfo-name'), p = document.getElementById('rfo-phone'); if (a) a.value = ''; if (p) p.value = '';
  paint();
}
var realFetch = window.fetch ? window.fetch.bind(window) : null;
if (realFetch) {
  window.fetch = function (input, init) {
    try {
      if (other && init && typeof init.body === 'string' && init.body.indexOf('"book_ride"') !== -1) {
        var b = JSON.parse(init.body);
        if (b && b.action === 'book_ride') {
          var n = String(nm || '').replace(/\s+/g, ' ').trim();
          if (!n) {
            return Promise.resolve(new Response(JSON.stringify({ success: false, error: 'Type the name of the person who rides, or choose Myself.' }), { status: 400, headers: { 'Content-Type': 'application/json' } }));
          }
          b.for_name = n; b.for_phone = String(ph || '').trim();
          var p = realFetch(input, Object.assign({}, init, { body: JSON.stringify(b) }));
          p.then(function (r) { return r.clone().json(); }).then(function (j) { if (j && j.success) reset(); }).catch(function () {});
          return p;
        }
      }
    } catch (e) { /* send the booking untouched */ }
    return realFetch(input, init);
  };
}
function boot() { box(); paint(); }
if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot); else boot();
if (window.MutationObserver) {
  var busy = false;
  new MutationObserver(function () { if (busy || document.getElementById('rfo-box')) return; busy = true; setTimeout(function () { busy = false; boot(); }, 300); }).observe(document.body || document.documentElement, { childList: true, subtree: true });
}
})();
