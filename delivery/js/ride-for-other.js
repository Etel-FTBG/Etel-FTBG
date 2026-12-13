/* ETEL Ride - book for someone else (additive script, no bundle release). v2 = Phase 2 R3 (approved pictures 2 and 11).
   Step 2 of the Book tab: a two-part switch "Myself | Someone else" above the vehicles. "Someone else" opens the sheet "Who is riding?" with
   two boxes, name and phone, and a Continue button. After Continue the switch reads "For <name>" (tap it to change the name).
   The name and phone are sent with the booking (book_ride gets for_name and for_phone); the driver then sees that person on the offer and
   on the trip card. The account that books still pays and keeps the receipt. After a booking goes through, the switch goes back to "Myself".
   Backend: api/lib/ride_for_other.php (a phone with fewer than 7 or more than 15 digits is dropped there, so the sheet checks it first).
   Needs js/ride-sheet.js. Amharic words are a DRAFT for a native speaker. ASCII only (escapes). No inline handlers. Fails quietly. */
(function () {
'use strict';
if (window.__etelRideForOther) return;
window.__etelRideForOther = true;
var other = false, nm = '', ph = '';
var T = {
  en: { me: 'Myself', other: 'Someone else', forx: 'For ', who: 'Who rides?', title: 'Who is riding?', name: 'Name', phone: 'Phone', go: 'Continue',
        note: 'You pay and keep the receipt. Add a phone and they get a text with the driver, the plate and their trip PIN.', needName: 'Type the name of the person who rides.',
        badPhone: 'Check the phone number, or leave it empty.' },
  am: { me: '\u1208\u122B\u1234', other: '\u1208\u120C\u120B \u1230\u12CD', forx: '\u1208 ', who: '\u121B\u1295 \u12ED\u1313\u12DB\u120D?', title: '\u121B\u1295 \u1290\u12CD \u12E8\u121A\u1313\u12D8\u12CD?', name: '\u1235\u121D', phone: '\u1235\u120D\u12AD', go: '\u1240\u1325\u120D',
        note: '\u12A5\u122D\u1235\u12CE \u12ED\u12A8\u134D\u120B\u1209\u1364 \u12F0\u1228\u1230\u1299\u121D \u1208\u12A5\u122D\u1235\u12CE \u1290\u12CD\u1362 \u1235\u120D\u12AD \u12AB\u1235\u1308\u1261\u1363 \u123E\u134C\u1229\u1295\u1363 \u1273\u122D\u130B\u12CD\u1295\u1293 \u12E8\u1309\u12DE \u1352\u1291\u1295 \u1260\u133D\u1211\u134D \u1218\u120D\u12A5\u12AD\u1275 \u12ED\u12F0\u122D\u1230\u12CB\u120D\u1362', needName: '\u12E8\u1270\u1233\u134B\u122A\u12CD\u1295 \u1235\u121D \u12ED\u133B\u1349\u1362', badPhone: '\u12E8\u1235\u120D\u12AD \u1241\u1325\u1229\u1295 \u12EB\u1228\u130B\u130D\u1321\u1364 \u12C8\u12ED\u121D \u1263\u12F6 \u12ED\u1270\u12C9\u1275\u1362' }
};
function lang() { try { return localStorage.getItem('etel_lang') === 'am' ? 'am' : 'en'; } catch (e) { return 'en'; } }
function tx(k) { return (T[lang()] || T.en)[k] || T.en[k]; }
function esc(s) { return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'); }
function ic(n) { return '<svg viewBox="0 0 24 24" aria-hidden="true"><use href="../img/etel-icons.svg#i-' + n + '"/></svg>'; }
var sheet = null;

function box() {
  var b = document.getElementById('rfo-box');
  if (b) return b;
  var anchor = document.getElementById('vtype-row') || document.getElementById('fare-card');
  if (!anchor || !anchor.parentNode) return null;
  b = document.createElement('div'); b.id = 'rfo-box'; b.className = 'rfo-seg'; b.setAttribute('role', 'radiogroup');
  anchor.parentNode.insertBefore(b, document.getElementById('vtype-row') ? anchor : anchor.nextSibling);
  b.addEventListener('click', function (e) {
    var c = e.target.closest ? e.target.closest('.rfo-chip') : null;
    if (!c) return;
    if (c.getAttribute('data-w') === 'other') { openSheet(); return; }
    other = false; paint();
  });
  return b;
}
function paint() {
  var b = box(); if (!b) return;
  b.setAttribute('aria-label', tx('who'));
  var label = (other && nm) ? tx('forx') + nm : tx('other');
  var html = '<button type="button" class="rfo-chip" role="radio" data-w="me">' + ic('user') + '<span>' + esc(tx('me')) + '</span></button>' +
    '<button type="button" class="rfo-chip" role="radio" data-w="other">' + ic('users') + '<span>' + esc(label) + '</span></button>';
  var key = lang() + '|' + label;
  if (b.getAttribute('data-k') !== key) { b.innerHTML = html; b.setAttribute('data-k', key); }
  [].forEach.call(b.querySelectorAll('.rfo-chip'), function (c) {
    var on = (c.getAttribute('data-w') === 'other') === other;
    c.classList.toggle('on', on); c.setAttribute('aria-checked', on ? 'true' : 'false');
  });
}
function openSheet() {
  if (!window.EtelSheet) { other = true; paint(); return; }   // no sheet file: keep the old rule (the name is still asked at booking)
  var html = '<label class="es-field" for="rfo-name"><span>' + esc(tx('name')) + '</span><input id="rfo-name" type="text" maxlength="60" autocomplete="off" data-es-focus value="' + esc(nm) + '"></label>' +
    '<label class="es-field" for="rfo-phone"><span>' + esc(tx('phone')) + '</span><input id="rfo-phone" type="tel" inputmode="tel" maxlength="20" autocomplete="off" value="' + esc(ph) + '"></label>' +
    '<div class="es-note">' + ic('message') + '<span>' + esc(tx('note')) + '</span></div>' +
    '<div class="es-err" id="rfo-err" role="alert" hidden></div>' +
    '<button type="button" class="es-main" id="rfo-ok">' + esc(tx('go')) + '</button>';
  var done = false;
  sheet = window.EtelSheet.open({ title: tx('title'), html: html, onClose: function () { sheet = null; if (!done) { if (!nm) other = false; paint(); } } });
  var el = sheet.el;
  function fail(msg, id) { var er = el.querySelector('#rfo-err'); er.textContent = msg; er.hidden = false; var f = el.querySelector(id); if (f) f.focus(); }
  el.querySelector('#rfo-ok').addEventListener('click', function () {
    var n = String(el.querySelector('#rfo-name').value || '').replace(/\s+/g, ' ').trim();
    var p = String(el.querySelector('#rfo-phone').value || '').trim();
    if (!n) { fail(tx('needName'), '#rfo-name'); return; }
    var digits = p.replace(/\D/g, '').length;
    if (p && (digits < 7 || digits > 15)) { fail(tx('badPhone'), '#rfo-phone'); return; }
    nm = n; ph = p; other = true; done = true; window.EtelSheet.close('ok'); paint();
  });
  el.addEventListener('keydown', function (e) { if (e.key === 'Enter' && e.target && e.target.tagName === 'INPUT') { e.preventDefault(); el.querySelector('#rfo-ok').click(); } });
}
function reset() { other = false; nm = ''; ph = ''; paint(); }

var realFetch = window.fetch ? window.fetch.bind(window) : null;
if (realFetch) {
  window.fetch = function (input, init) {
    try {
      if (other && init && typeof init.body === 'string' && init.body.indexOf('"book_ride"') !== -1) {
        var b = JSON.parse(init.body);
        if (b && b.action === 'book_ride') {
          var n = String(nm || '').replace(/\s+/g, ' ').trim();
          if (!n) {
            return Promise.resolve(new Response(JSON.stringify({ success: false, error: tx('needName') }), { status: 400, headers: { 'Content-Type': 'application/json' } }));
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
window.addEventListener('etel:lang', function () { paint(); });
if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot); else boot();
if (window.MutationObserver) {
  var busy = false;
  new MutationObserver(function () { if (busy || document.getElementById('rfo-box')) return; busy = true; setTimeout(function () { busy = false; boot(); }, 300); }).observe(document.body || document.documentElement, { childList: true, subtree: true });
}
})();
