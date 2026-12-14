/* ETEL Ride R6 (Phase 2, approved picture 8): "You arrived: pay and rate".
   Additive layer (after ride-trip.js). It reads what the app already drew in #arrived-ride-content (the Pay Cash button gives the ride id and the fare) and
   draws ONE card in #view-arrived: "Pay ETB N in cash", stars, a quick reason, an optional tip, one gold Done button. The old nodes stay in the page and are
   hidden by CSS (css/ride-pay.css) while html[data-r6] is set. Done calls the OLD confirmPayment(id,'cash'); the EtelPay wallet link calls the old
   openEtelPayWallet; "Route driven" calls showRoutePath. When the old code then shows the rating view, this script sends the stars and reasons with the old
   setStar / submitRating (or skipRating when the rider chose no stars) and opens the tip dialog (ride-tip.js) with the chosen amount. The tip is NOT added
   to the cash fare: it is a separate Chapa or bank payment that goes 100% to the driver. No server change. */
(function () {
'use strict';
if (window.__etelRidePay) return;
window.__etelRidePay = true;
var T = {
  en: { at: 'You arrived at {p}', here: 'You have arrived', pay: 'Pay', cash: 'in cash', same: 'Same as your quote.', byKm: 'The fare is based on the distance driven.', quote: 'Your quote was ETB {q}.',
        how: 'How was {n}?', yourDriver: 'your driver', star: 'Rate {n} of 5', r1: 'Safe driving', r2: 'Clean', r3: 'On time', r4: 'Friendly', tip: 'Add a tip (optional)', other: 'Other',
        tipNote: 'Your tip goes to your driver after you pay, by Chapa or bank transfer.', tipOther: 'You choose the amount after you pay.', done: 'Done', wallet: 'Pay with EtelPay wallet', route: 'Route driven',
        calc: 'Calculating your fare…', surge: 'Peak-hour pricing was applied', parts: 'Fare parts', paying: 'Processing…', retry: 'Try again', off: 'No connection. Your payment was not sent. Try again.' },
  am: { at: '{p} ደርሰዋል', here: 'ደርሰዋል', pay: 'ክፈሉ', cash: 'በጥሬ ገንዘብ', same: 'ከተጠቀሰው ዋጋ ጋር እኩል ነው።', byKm: 'ክፍያው በተጓዙት ርቀት ነው።', quote: 'የተጠቀሰው ዋጋ ETB {q} ነበር።',
        how: '{n} እንዴት ነበር?', yourDriver: 'ሾፌርዎ', star: '{n} ከ5 ይስጡ', r1: 'አስተማማኝ አነዳድ', r2: 'ንጹህ', r3: 'ሰዓት አክባሪ', r4: 'ተግባቢ', tip: 'ጉርሻ ይጨምሩ (አማራጭ)', other: 'ሌላ',
        tipNote: 'ጉርሻው ከከፈሉ በኋላ በቻፓ ወይም በባንክ ማስተላለፍ ለሾፌርዎ ይደርሳል።', tipOther: 'ከከፈሉ በኋላ መጠኑን ይመርጣሉ።', done: 'ጨርሰናል', wallet: 'በኢቴል ፔይ ዋሌት ይክፈሉ', route: 'የተነዳው መንገድ',
        calc: 'ክፍያዎን በማስላት ላይ…', surge: 'የፍጥነት ሰዓት ዋጋ ተተግብሯል', parts: 'የክፍያ ዝርዝር', paying: 'በማስኬድ ላይ…', retry: 'እንደገና ይሞክሩ', off: 'ግንኙነት የለም። ክፍያው አልተላከም። እንደገና ይሞክሩ።' }
};
var REASONS = ['r1', 'r2', 'r3', 'r4'], TIPS = [10, 20, 50];
function lang() { try { return localStorage.getItem('etel_lang') === 'am' ? 'am' : 'en'; } catch (e) { return 'en'; } }
function tx(k, o) { var v = (T[lang()] || T.en)[k]; if (v == null) v = T.en[k]; v = String(v == null ? '' : v); if (o) { for (var x in o) { v = v.split('{' + x + '}').join(o[x]); } } return v; }
function esc(s) { return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'); }
function ic(n) { return '<svg viewBox="0 0 24 24" aria-hidden="true"><use href="../img/etel-icons.svg#i-' + n + '"/></svg>'; }
function $(id) { return document.getElementById(id); }
function shown(el) { return !!el && getComputedStyle(el).display !== 'none'; }
function setH(el, key, html) { if (el && el.getAttribute('data-h') !== key) { el.innerHTML = html; el.setAttribute('data-h', key); } }
function first(n) { n = String(n || '').trim(); return n.replace(/\s.*$/, ''); }
function call(fn, a, b) { try { if (typeof window[fn] === 'function') return window[fn](a, b); } catch (e) { /* the old button would do the same */ } }

var st = { rid: 0, stars: 0, reasons: [], tip: null, pending: false, fin: false, busy: false };
function reset(rid) { st.rid = rid; st.stars = 0; st.reasons = []; st.tip = null; st.pending = false; st.fin = false; st.busy = false; }

/* read the old content */
function read() {
  var box = $('arrived-ride-content'); if (!box) return null;
  var cash = box.querySelector('button[onclick*="confirmPayment"]');
  if (!cash) return { loading: true };
  var m = (cash.getAttribute('onclick') || '').match(/confirmPayment\(\s*(\d+)/), f = (cash.textContent || '').match(/ETB\s*([\d,]+)/);
  if (!m || !f) return { loading: true };
  var kids = box.children, keep = null;
  for (var i = 2; i < kids.length; i++) { var k = kids[i]; if (k.tagName === 'DIV' && k.id !== 'confirm-status' && !k.querySelector('button') && /fare|ETB/i.test(k.textContent || '')) { keep = k; break; } }
  return { id: parseInt(m[1], 10), fare: parseInt(String(f[1]).replace(/,/g, ''), 10), wallet: !!box.querySelector('button[onclick*="openEtelPayWallet"]'), route: !!box.querySelector('button[onclick*="showRoutePath"]'),
           surge: /peak-hour pricing/i.test(box.textContent || ''), keep: keep };
}
var seen = { id: 0, drv: '', drop: '', quote: 0 };
function remember() {
  var d = (window.RIDE && RIDE.activeRideData) || null; if (!d) return;
  var id = d.ride_id || d.id || 0; if (id && seen.id !== id) seen = { id: id, drv: '', drop: '', quote: 0 };
  if (d.driver_name) seen.drv = first(d.driver_name);
  if (d.dropoff_address) seen.drop = String(d.dropoff_address).trim();
  var qd = parseFloat(d.fare_estimate || d.fare_quote || 0); if (qd > 0) seen.quote = Math.round(qd);
}
function names(id) { remember(); if (seen.id && id && seen.id !== id) return { drv: '', drop: '', quote: 0 }; return seen; }
function stars() {
  var s = '';
  for (var i = 1; i <= 5; i++) s += '<button type="button" class="r6-star' + (i <= st.stars ? ' on' : '') + '" data-s="' + i + '" role="radio" aria-checked="' + (i === st.stars) + '" aria-label="' + esc(tx('star', { n: i })) + '">' + ic('star') + '</button>';
  return s;
}
function chips() {
  var s = '';
  REASONS.forEach(function (k) { var on = st.reasons.indexOf(k) >= 0; s += '<button type="button" data-no-i18n class="r6-chip' + (on ? ' on' : '') + '" data-r="' + k + '" aria-pressed="' + on + '">' + esc(tx(k)) + '</button>'; });
  return s;
}
function tips() {
  var s = '';
  TIPS.forEach(function (a) { var on = st.tip === a; s += '<button type="button" data-no-i18n class="r6-chip' + (on ? ' on' : '') + '" data-t="' + a + '" aria-pressed="' + on + '">ETB ' + a + '</button>'; });
  s += '<button type="button" data-no-i18n class="r6-chip' + (st.tip === 'other' ? ' on' : '') + '" data-t="other" aria-pressed="' + (st.tip === 'other') + '">' + esc(tx('other')) + '</button>';
  return s;
}
function card(d, n) {
  var head = n.drop ? tx('at', { p: esc(n.drop) }) : tx('here');
  var same = n.quote && n.quote === d.fare ? tx('same') : (n.quote ? tx('quote', { q: n.quote }) + ' ' + tx('byKm') : tx('byKm'));
  return '<p class="r6-at" data-no-i18n>' + head + '</p>' +
    '<h2 class="r6-h" data-no-i18n>' + esc(tx('pay')) + ' <span class="r6-money">ETB ' + d.fare + '</span> ' + esc(tx('cash')) + '</h2>' +
    '<p class="r6-sub" data-no-i18n>' + same + '</p>' +
    (d.surge ? '<p class="r6-surge" data-no-i18n>' + ic('clock') + '<span>' + esc(tx('surge')) + '</span></p>' : '') +
    '<p class="r6-q" data-no-i18n>' + esc(tx('how', { n: n.drv || tx('yourDriver') })) + '</p>' +
    '<div class="r6-stars" role="radiogroup" aria-label="' + esc(tx('how', { n: n.drv || tx('yourDriver') })) + '">' + stars() + '</div>' +
    '<div class="r6-row" id="r6-why">' + chips() + '</div>' +
    '<p class="r6-q" data-no-i18n>' + esc(tx('tip')) + '</p><div class="r6-row" id="r6-tips">' + tips() + '</div>' +
    '<p class="r6-note" id="r6-tn" data-no-i18n></p>' +
    '<button type="button" class="r6-done" id="r6-done" data-no-i18n>' + esc(tx('done')) + ' · ETB ' + d.fare + '</button>' +
    '<div class="r6-st" id="r6-st" role="status" aria-live="polite"></div>' +
    '<div class="r6-links">' + (d.wallet ? '<button type="button" class="r6-link" id="r6-wallet">' + ic('wallet') + '<span>' + esc(tx('wallet')) + '</span></button>' : '') +
    (d.route ? '<button type="button" class="r6-link" id="r6-route">' + ic('route') + '<span>' + esc(tx('route')) + '</span></button>' : '') + '</div>';
}
function host() {
  var h = $('r6'); if (h) return h;
  var v = $('view-arrived'), box = $('arrived-ride-content'); if (!v || !box) return null;
  h = document.createElement('div'); h.id = 'r6'; h.className = 'r6'; v.insertBefore(h, box); return h;
}
function paint() {
  var v = $('view-arrived'), on = shown(v), h = $('r6');
  var cur = document.documentElement.getAttribute('data-r6');
  if (!on) { if (cur) document.documentElement.removeAttribute('data-r6'); return; }
  var d = read(); if (!d) return;
  h = host(); if (!h) return;
  if (d.loading) { setH(h, 'loading' + lang(), '<p class="r6-sub" role="status" data-no-i18n>' + esc(tx('calc')) + '</p>'); if (cur !== '1') document.documentElement.setAttribute('data-r6', '1'); return; }
  if (st.rid !== d.id) reset(d.id);
  var n = names(d.id);
  var key = [lang(), d.id, d.fare, d.wallet, d.route, d.surge, n.drv, n.drop, n.quote].join('|');
  if (h.getAttribute('data-k') !== key) { h.innerHTML = card(d, n); h.setAttribute('data-k', key); h.removeAttribute('data-h'); wire(h, d); }
  if (cur !== '1') document.documentElement.setAttribute('data-r6', '1');
  var kids = $('arrived-ride-content').children; for (var i = 0; i < kids.length; i++) { var on2 = kids[i] === d.keep; if (kids[i].classList.contains('r6-keep') !== on2) kids[i].classList.toggle('r6-keep', on2); }
  /* mirror the old status line (Processing..., errors) under the Done button */
  var os = $('confirm-status'), ns = $('r6-st'); if (os && ns) { var t = (os.textContent || '').trim(); if (ns.textContent !== t) ns.textContent = t; ns.classList.toggle('bad', /fail|error|try again|not/i.test(t)); }
  var dn = $('r6-done'); if (dn) { var dis = !!document.querySelector('#arrived-ride-content button[disabled]'); if (dn.disabled !== dis) dn.disabled = dis; }
}
function refresh() { var h = $('r6'); if (h) { h.removeAttribute('data-k'); } paint(); }
function wire(h, d) {
  var tn = $('r6-tn');
  function note() { var t = st.tip == null ? '' : (st.tip === 'other' ? tx('tipOther') : tx('tipNote')); if (tn && tn.textContent !== t) tn.textContent = t; if (tn) tn.style.display = t ? '' : 'none'; }
  note();
  h.onclick = function (e) {
    var b = e.target.closest ? e.target.closest('button') : null; if (!b || !h.contains(b) || b.disabled) return;
    if (b.hasAttribute('data-s')) { var s = parseInt(b.getAttribute('data-s'), 10); st.stars = st.stars === s ? 0 : s; var all = h.querySelectorAll('.r6-star'); for (var i = 0; i < all.length; i++) { var o = i < st.stars; all[i].classList.toggle('on', o); all[i].setAttribute('aria-checked', String(i + 1 === st.stars)); } return; }
    if (b.hasAttribute('data-r')) { var k = b.getAttribute('data-r'), ix = st.reasons.indexOf(k); if (ix >= 0) st.reasons.splice(ix, 1); else st.reasons.push(k); b.classList.toggle('on', ix < 0); b.setAttribute('aria-pressed', String(ix < 0)); return; }
    if (b.hasAttribute('data-t')) { var tv = b.getAttribute('data-t'); tv = tv === 'other' ? 'other' : parseInt(tv, 10); st.tip = st.tip === tv ? null : tv; var cs = $('r6-tips').querySelectorAll('.r6-chip'); for (var j = 0; j < cs.length; j++) { var on = String(st.tip) === cs[j].getAttribute('data-t'); cs[j].classList.toggle('on', on); cs[j].setAttribute('aria-pressed', String(on)); } note(); return; }
    if (b.id === 'r6-done') { st.pending = true; st.fin = false; call('confirmPayment', d.id, 'cash'); return; }
    if (b.id === 'r6-wallet') { st.pending = true; st.fin = false; call('openEtelPayWallet', d.id, d.fare); return; }
    if (b.id === 'r6-route') { call('showRoutePath', d.id); return; }
  };
}
/* the old code shows the rating view after a payment: send what the rider chose, then the tip */
function finish() {
  if (!st.pending || st.fin || !shown($('view-rating'))) return;
  st.fin = true; var rid = st.rid, stars = st.stars, tip = st.tip, why = st.reasons.map(function (k) { return T.en[k]; });
  try {
    if (stars > 0) { call('setStar', stars); var c = $('rating-comment'); if (c) c.value = why.join(', '); if (window.RIDE) RIDE.currentRideId = rid; call('submitRating'); }
    else call('skipRating');
  } catch (e) { /* fails quietly */ }
  st.pending = false; var after = tip;
  if (after != null && window.EtelRideTip && rid) window.setTimeout(function () { try { window.EtelRideTip.open(rid, after === 'other' ? 0 : after); } catch (e) { /* the Tip button in the profile still works */ } }, 350);
}
function tick() { remember(); paint(); finish(); }
function start() {
  tick();
  ['view-arrived', 'view-rating'].forEach(function (id) { var v = $(id); if (v) new MutationObserver(function () { window.setTimeout(tick, 0); }).observe(v, { attributes: true, attributeFilter: ['style', 'class'] }); });
  var box = $('arrived-ride-content'); if (box) new MutationObserver(function () { window.setTimeout(tick, 0); }).observe(box, { childList: true, subtree: true, characterData: true });
  window.setInterval(tick, 600);
  window.addEventListener('etel:lang', function () { window.setTimeout(refresh, 80); });
}
function boot() { var n = 0, iv = window.setInterval(function () { if (($('view-arrived') && $('view-rating')) || ++n > 60) { window.clearInterval(iv); start(); } }, 250); }
if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot); else boot();
})();
