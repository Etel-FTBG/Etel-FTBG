/* ETEL Ride R3: "Choose vehicle" (Book tab, step 2; approved picture 2). Additive layer: every old control stays in the page and still does
   the work. This file only adds the new pieces and hides the old ones with css/ride-choose.css (never removes them).
   - While step 2 shows, <html data-r3="2">: the header pills go away, a round Back button and SOS sit at the top (like picture 2).
   - One route line "Pickup -> Drop-off   4.1 km . 14 min" (tap = back to step 1; the old "Change" button is clicked for it).
   - Only the three main vehicles show (Bajaj, Qute, Car); a link "+ Moto, Minibus, EV Bajaj" shows the rest. The selected one always shows.
   - A payment line "Cash . Offer your price   Change": Change opens the payment options that already exist (selectPayment()),
     "Offer your price" opens the sheet in ride-offer-price.js (window.EtelOffer). With an offer it reads "Your offer ETB 290".
   - One gold button "Request Bajaj . ETB 305" calls the same bookRide() the slide used (the slide stays in the page, hidden).
   Amharic words are a DRAFT for a native speaker. No inline handlers. Fails quietly. */
(function () {
'use strict';
if (window.__etelRideChoose) return;
window.__etelRideChoose = true;
var MAIN = ['bajaj', 'qute', 'car'];
var T = {
  en: { back: 'Back', route: 'Change the route', change: 'Change', offer: 'Offer your price', yours: 'Your offer', req: 'Request', busy: 'Requesting...',
        note: 'The price is an estimate. The final price follows the real distance.', fewer: 'Show fewer vehicles', paychange: 'Change the payment method',
        cash: 'Cash', chapa: 'Chapa', wallet: 'Wallet', later: 'Book for later' },
  am: { back: 'ተመለስ', route: 'መንገዱን ቀይር', change: 'ቀይር', offer: 'ዋጋዎን ያቅርቡ', yours: 'የእርስዎ ቅናሽ', req: 'ይዘዙ', busy: 'በመጠየቅ ላይ...',
        note: 'ዋጋው ግምት ነው። የመጨረሻው ዋጋ በተጓዘው እውነተኛ ርቀት ይወሰናል።', fewer: 'ጥቂት ተሽከርካሪዎችን አሳይ', paychange: 'የክፍያ መንገዱን ቀይር',
        cash: 'ጥሬ ገንዘብ', chapa: 'ቻፓ', wallet: 'ዋሌት', later: 'በኋላ ይዘዙ' }
};
function lang() { try { return localStorage.getItem('etel_lang') === 'am' ? 'am' : 'en'; } catch (e) { return 'en'; } }
function tx(k) { var v = (T[lang()] || T.en)[k]; return v ? v : T.en[k]; }
function esc(s) { return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'); }
function ic(n) { return '<svg viewBox="0 0 24 24" aria-hidden="true"><use href="../img/etel-icons.svg#i-' + n + '"/></svg>'; }
function $(s, r) { return (r || document).querySelector(s); }
function view() { return document.getElementById('view-book'); }
function RIDEo() { try { return window.RIDE || (typeof RIDE !== 'undefined' ? RIDE : null); } catch (e) { return null; } }
var expanded = false, payOpen = false, busy = false, busyTimer = 0;

function on2() { var v = view(); return !!v && v.getAttribute('data-step') === '2' && getComputedStyle(v).display !== 'none'; }   // the app shows a view with an inline display:block

/* ---------- top: Back button (the header and the SOS rule are in the css, keyed on html[data-r3]) ---------- */
function back() {
  var b = document.getElementById('r3-back');
  if (!b) {
    b = document.createElement('button'); b.type = 'button'; b.id = 'r3-back'; b.setAttribute('data-no-i18n', '1'); b.innerHTML = ic('left');
    b.addEventListener('click', function () { var c = $('#book-route-summary .brs-change'); if (c) c.click(); });
    document.body.appendChild(b);
  }
  if (b.getAttribute('aria-label') !== tx('back')) b.setAttribute('aria-label', tx('back'));
  return b;
}

/* ---------- route line ---------- */
function short(v) { return String(v || '').replace(/^\s*Near\s+/i, '').split(',')[0].trim(); }
function pickName() {
  var l = document.getElementById('r2-pick-name');
  if (l && !l.hidden && l.textContent) { return short(l.textContent.replace(/\s*አጠገብ\s*$/, '')); }
  return short(($('#pickup-input') || {}).value);
}
function meta() {
  var fd = ($('#fare-dist') || {}).textContent || '';
  if (/\d/.test(fd)) return fd.replace(/\s+/g, ' ').trim();
  var r = RIDEo(); return (r && r.lastRouteKm != null && !isNaN(r.lastRouteKm)) ? (Math.round(r.lastRouteKm * 10) / 10) + ' km' : '';
}
function route() {
  var v = view(), el = document.getElementById('r3-route'); if (!v) return;
  if (!el) {
    var sum = document.getElementById('book-route-summary'); if (!sum || !sum.parentNode) return;
    el = document.createElement('button'); el.type = 'button'; el.id = 'r3-route'; el.setAttribute('data-no-i18n', '1'); el.className = 'r3-route';
    sum.parentNode.insertBefore(el, sum.nextSibling);
    el.addEventListener('click', function () { var c = $('#book-route-summary .brs-change'); if (c) c.click(); });
  }
  var a = pickName(), d = short(($('#dropoff-input') || {}).value), m = meta();
  var key = [lang(), a, d, m].join('|');
  if (el.getAttribute('data-k') !== key) {
    el.innerHTML = '<span class="r3-ri">' + ic('route') + '</span><span class="r3-rt"><span>' + esc(a) + '</span>' + ic('right') + '<span>' + esc(d) + '</span></span><span class="r3-rm">' + esc(m) + '</span>';
    el.setAttribute('data-k', key);
  }
  var al = tx('route') + ': ' + a + ' - ' + d; if (el.getAttribute('aria-label') !== al) el.setAttribute('aria-label', al);
}

/* ---------- the three main vehicles + "+ Moto, Minibus, EV Bajaj" ---------- */
function chipType(c) { return c.getAttribute('data-vtype') || ''; }
function chipName(c) { var n = c.getAttribute('data-vt-name'); if (n) return n; var e = $('.vt-name', c); return e && e.firstChild ? String(e.firstChild.textContent || '').trim() : chipType(c); }
function vehicles() {
  var row = document.getElementById('vtype-row'); if (!row) return;
  var chips = [].slice.call(row.querySelectorAll('.vtype-chip')), hide = [];
  if (chips.length > 3) {
    var main = chips.filter(function (c) { return MAIN.indexOf(chipType(c)) !== -1; });
    if (!main.length) main = chips.slice(0, 3);
    hide = chips.filter(function (c) { return main.indexOf(c) === -1 && !c.classList.contains('active'); });
  }
  chips.forEach(function (c) {
    var want = !expanded && hide.indexOf(c) !== -1;
    if (c.classList.contains('r3-hide') !== want) c.classList.toggle('r3-hide', want);
  });
  var more = document.getElementById('r3-more');
  if (!hide.length && !expanded) { if (more) more.hidden = true; return; }
  if (!more) {
    more = document.createElement('button'); more.type = 'button'; more.id = 'r3-more'; more.setAttribute('data-no-i18n', '1'); more.className = 'r3-more';
    row.parentNode.insertBefore(more, row.nextSibling);
    more.addEventListener('click', function () { expanded = !expanded; vehicles(); });
  }
  more.hidden = false;
  var label = expanded ? tx('fewer') : '+ ' + hide.map(chipName).join(', ');
  if (more.textContent !== label) more.textContent = label;
  more.setAttribute('aria-expanded', expanded ? 'true' : 'false');
}

/* ---------- payment line ---------- */
function payKey() { var r = RIDEo(); var k = r && r.selectedPayment; return (k === 'chapa' || k === 'wallet') ? k : 'cash'; }
function offerNow() { try { return window.EtelOffer ? window.EtelOffer.get() : 0; } catch (e) { return 0; } }
function pay() {
  var v = view(), el = document.getElementById('r3-pay'); if (!v) return;
  if (!el) {
    var row = document.getElementById('vtype-row'); if (!row || !row.parentNode) return;
    var more = document.getElementById('r3-more');
    el = document.createElement('div'); el.id = 'r3-pay'; el.setAttribute('data-no-i18n', '1'); el.className = 'r3-pay';
    var after = more || row;
    after.parentNode.insertBefore(el, after.nextSibling);
    el.addEventListener('click', function (e) {
      var b = e.target.closest ? e.target.closest('button') : null; if (!b) return;
      if (b.id === 'r3-offer') { if (window.EtelOffer) window.EtelOffer.open(); }
      else if (b.id === 'r3-change') { payOpen = !payOpen; paintPay(); }
    });
  }
  paintPay();
}
function paintPay() {
  var el = document.getElementById('r3-pay'), v = view(); if (!el || !v) return;
  var k = payKey(), o = offerNow(), can = !!window.EtelOffer && (o > 0 || window.EtelOffer.available());
  var offerTxt = o > 0 ? tx('yours') + ' ETB ' + o : tx('offer');
  var key = [lang(), k, o, can ? 1 : 0, payOpen ? 1 : 0].join('|');
  if (el.getAttribute('data-k') !== key) {
    el.innerHTML = '<span class="r3-pi">' + ic(k === 'cash' ? 'cash' : 'wallet') + '</span><span class="r3-pm">' + esc(tx(k)) + '</span>' +
      (can ? '<span class="r3-dot" aria-hidden="true">&middot;</span><button type="button" id="r3-offer" class="r3-link' + (o > 0 ? ' on' : '') + '">' + esc(offerTxt) + '</button>' : '') +
      '<button type="button" id="r3-change" class="r3-link r3-chg" aria-expanded="' + (payOpen ? 'true' : 'false') + '" aria-label="' + esc(tx('paychange')) + '">' + esc(tx('change')) + '</button>';
    el.setAttribute('data-k', key);
  }
  if (v.classList.contains('r3-pay-open') !== payOpen) v.classList.toggle('r3-pay-open', payOpen);
}
document.addEventListener('click', function (e) {
  var o = e.target && e.target.closest ? e.target.closest('.pay-opt') : null;
  if (o && payOpen && !o.classList.contains('pay-soon')) { payOpen = false; window.setTimeout(paint, 60); }
}, true);

/* ---------- the one gold button ---------- */
function activeChip() { return $('#vtype-row .vtype-chip.active'); }
function reqLabel() {
  var c = activeChip(), name = c ? chipName(c) : '', o = offerNow(), price = '';
  if (o > 0) price = o; else if (c && c.getAttribute('data-fare') != null && !isNaN(parseFloat(c.getAttribute('data-fare')))) price = Math.round(parseFloat(c.getAttribute('data-fare')));
  var money = price !== '' ? ' · ETB ' + price : '';
  return lang() === 'am' ? (name ? name + ' ' : '') + tx('req') + money : tx('req') + (name ? ' ' + name : '') + money;
}
function bar() {
  var v = view(), wrap = document.getElementById('r3-bar'); if (!v) return;
  if (!wrap) {
    var slide = document.getElementById('slide-book-wrap'); if (!slide || !slide.parentNode) return;
    var note = document.createElement('div'); note.id = 'r3-note'; note.setAttribute('data-no-i18n', '1'); note.setAttribute('role', 'note');   // a div: the old css hides every direct <p> on step 2
    note.className = 'r3-note';
    wrap = document.createElement('div'); wrap.id = 'r3-bar'; wrap.setAttribute('data-no-i18n', '1'); wrap.className = 'r3-bar';
    wrap.innerHTML = '<button type="button" id="r3-request" class="r3-request"></button>';
    slide.parentNode.insertBefore(note, slide); slide.parentNode.insertBefore(wrap, slide);
    wrap.querySelector('#r3-request').addEventListener('click', function () {
      if (busy) return;
      if (typeof window.bookRide !== 'function') return;
      busy = true; paintBar();
      window.clearTimeout(busyTimer); busyTimer = window.setTimeout(function () { busy = false; paintBar(); }, 4000);   // a failed request leaves the page here: let the rider try again
      try { window.bookRide(); } catch (e) { busy = false; paintBar(); }
    });
  }
  paintBar();
}
function paintBar() {
  var b = document.getElementById('r3-request'), n = document.getElementById('r3-note'); if (!b) return;
  var t = busy ? tx('busy') : reqLabel();
  if (b.textContent !== t) b.textContent = t;
  var ab = busy ? 'true' : 'false'; if (b.getAttribute('aria-busy') !== ab) b.setAttribute('aria-busy', ab); if (b.disabled !== busy) b.disabled = busy;
  if (n && n.textContent !== tx('note')) n.textContent = tx('note');
}

/* ---------- the old "Schedule for later" button (no emoji, a line icon) and an applied promo ---------- */
function extras() {
  var b = document.getElementById('etel-schedule-btn');
  if (b && b.getAttribute('data-r3k') !== lang()) { b.innerHTML = ic('calendar') + '<span>' + esc(tx('later')) + '</span>'; b.setAttribute('data-r3k', lang()); }
  var p = document.getElementById('rp-box');
  if (p) { var has = !!p.querySelector('.rp-chip'); if (p.classList.contains('r3-has') !== has) p.classList.toggle('r3-has', has); }
}

/* ---------- paint everything ---------- */
function paint() {
  var v = view(), h = document.documentElement, now = on2();
  if (!v) return;
  if (now) { if (h.getAttribute('data-r3') !== '2') h.setAttribute('data-r3', '2'); }
  else if (h.getAttribute('data-r3')) { h.removeAttribute('data-r3'); busy = false; payOpen = false; expanded = false; }
  var b = back(); if (b.hidden === now) b.hidden = !now;
  route(); vehicles(); pay(); bar(); extras();
}
var timer = 0;
function later() { window.clearTimeout(timer); timer = window.setTimeout(paint, 80); }
function start() {
  paint();
  var v = view(); if (!v) return;
  new MutationObserver(later).observe(v, { childList: true, subtree: true, attributes: true, attributeFilter: ['data-step', 'class', 'style', 'data-fare'] });
  var fd = document.getElementById('fare-dist'); if (fd) new MutationObserver(later).observe(fd, { childList: true, characterData: true, subtree: true });
  window.setInterval(function () { if (on2()) paint(); }, 700);   // names and prices are typed or set elsewhere: look again while this screen is open
  window.addEventListener('etel:offer', later);
  window.addEventListener('etel:lang', function () { window.setTimeout(paint, 150); });
  document.addEventListener('click', function (e) { if (e.target && e.target.closest && e.target.closest('.pay-opt, .vtype-chip')) later(); }, true);
}
function boot() {
  var n = 0, iv = window.setInterval(function () {
    if ((document.getElementById('view-book') && document.getElementById('book-route-summary') && document.getElementById('slide-book-wrap')) || ++n > 60) { window.clearInterval(iv); start(); }
  }, 250);
}
if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot); else boot();
})();
