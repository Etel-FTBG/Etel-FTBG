/* ETEL Ride - Group trip: pay MY share from the Etel Pay wallet.
   While the group trip is on the road each rider may send his own share from his wallet (his PIN goes straight to Etel Pay, never to us).
   The server checks the transfer with Etel Pay before it counts. Riders who do not pay here pay their share in cash to the driver.
   Where it shows:
   - My group (the sheet from js/ride-group.js): a "Pay my share" button, or "You paid".
   - The "You have arrived" screen of the organiser: the full-fare wallet button is turned into the same share payment (the whole fare must
     never be paid from one wallet for a group), and the cash button says what it really is.
   Only appears where the wallet is switched on for the rider (the server says so: wallet_ok). No inline handlers; server text is escaped. */
(function () {
'use strict';
if (window.__etelRideGroupPay) return;
window.__etelRideGroupPay = true;

var PAY_API = '/Etel.Pay/wallet/api/v2_verify.php';
var T = {
  en: { pay: 'Pay my share with Etel Pay', paid: 'You paid your share with Etel Pay.', cashLeft: 'Cash to the driver (all riders)', wallet: 'paid by wallet', pin: 'Enter your Etel Pay PIN to pay ETB ',
    working: 'Paying...', done: 'Your share is paid. Thank you!', fail: 'Payment failed. If money left your wallet, tap Pay again: you will not be charged twice.', noPhone: 'Could not find your phone number.',
    finish: 'Finish trip', finishCash: 'Finish trip: I pay my share in cash', finishPaid: 'Finish trip: I paid by wallet', myShare: 'Your share' },
  am: { pay: 'ድርሻዬን በኢE Pay ልክፈል', paid: 'ድርሻዎን በኢE Pay ከፍለዋል።', cashLeft: 'ለሹፌሩ በጥሬ (ሁሉም ተሳፋሪዎች)', wallet: 'በዋሌት ተከፍሏል', pin: 'ለመክፈል የኢE Pay ፒንዎን ያስገቡ ETB ',
    working: 'በመክፈል ላይ...', done: 'ድርሻዎ ተከፍሏል። አመሰግናለሁ!', fail: 'ክፍያው አልተሳካም። ገንዘብ ከዋሌትዎ ወጥቶ ከሆነ እንደገና ይሞክሩ፣ ሁለት ጊዜ አይከፍሉም።', noPhone: 'ስልክ ቁጥርዎ አልተገኘም።',
    finish: 'ጉዞ ጨርስ', finishCash: 'ጉዞ ጨርስ: ድርሻዬን በጥሬ እከፍላለሁ', finishPaid: 'ጉዞ ጨርስ: በዋሌት ከፍያለሁ', myShare: 'ድርሻዎ' }
};
function lang() { try { return localStorage.getItem('etel_lang') === 'am' ? 'am' : 'en'; } catch (e) { return 'en'; } }
function tx(k) { return (T[lang()] || T.en)[k] || T.en[k] || k; }
function esc(s) { return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'); }
function etb(n) { return 'ETB ' + Math.round(Number(n) || 0); }
function token() { try { return (window.Auth && Auth.getToken) ? Auth.getToken() : (localStorage.getItem('etel_token') || ''); } catch (e) { return ''; } }
function apiUrl() { return (window.ETEL && window.ETEL.api) ? window.ETEL.api : '/delivery/api/boot.php'; }
function api(action, body) {
  return fetch(apiUrl(), { method: 'POST', headers: { 'Content-Type': 'application/json', 'Authorization': 'Bearer ' + token() },
    body: JSON.stringify(Object.assign({ action: action }, body || {})) }).then(function (r) { return r.json(); });
}
function say(m, kind) { if (typeof window.toast === 'function') window.toast(m, kind === 'err' ? 'err' : 'ok'); else if (typeof window.showToast === 'function') window.showToast(m, kind === 'err' ? 'err' : 'success'); }

var cache = { at: 0, g: null }, busy = false;
function mine(force) {
  if (!force && Date.now() - cache.at < 4000) return Promise.resolve(cache.g);
  return api('ride_group_mine', {}).then(function (res) { cache = { at: Date.now(), g: (res && res.success && res.data) ? res.data.group : null }; return cache.g; }).catch(function () { return cache.g; });
}

/* Send my share to the merchant account from my own phone, then tell the server the reference so it can verify it. */
function payShare(g) {
  if (busy) return;
  var user = {}; try { user = JSON.parse(localStorage.getItem('etel_user') || '{}'); } catch (e) { /* none */ }
  if (!user.phone) { say(tx('noPhone'), 'err'); return; }
  var pendingKey = 'etel_pending_group_tx_' + g.id, pending = '';
  try { pending = localStorage.getItem(pendingKey) || ''; } catch (e) { /* private window */ }
  function confirm(txRef) {
    return api('ride_group_pay_wallet', { group_id: g.id, wallet_tx_ref: txRef }).then(function (res) {
      if (res && res.success) { try { localStorage.removeItem(pendingKey); } catch (e) { /* ok */ } say(tx('done')); cache.at = 0; return true; }
      throw new Error((res && (res.message || (res.data && res.data.message))) || tx('fail'));
    });
  }
  busy = true; refreshButtons();
  var run;
  if (pending) run = confirm(pending);   // money already left: only confirm that transfer, never send a second one
  else {
    var pin = window.prompt(tx('pin') + Math.round(g.my_share));
    if (!pin) { busy = false; refreshButtons(); return; }
    var merchant = '', ep = '';
    run = fetch(apiUrl() + '?action=get_etelpay_merchant', { headers: { 'Authorization': 'Bearer ' + token() } }).then(function (r) { return r.json(); }).then(function (m) {
      if (!(m.success || m.ok) || !m.data || !m.data.phone) throw new Error(tx('fail'));
      merchant = m.data.phone;
      return fetch(PAY_API + '?action=ep_login_etelid', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ action: 'ep_login_etelid', phone: user.phone, pin: pin }) });
    }).then(function (r) { return r.json(); }).then(function (l) {
      if (!(l.success || l.ok) || !l.data || !l.data.token) throw new Error((l.data && l.data.message) || tx('fail'));
      ep = l.data.token;
      return fetch(PAY_API + '?action=ep_send', { method: 'POST', headers: { 'Content-Type': 'application/json', 'Authorization': 'Bearer ' + ep },
        body: JSON.stringify({ action: 'ep_send', receiver: merchant, amount: Math.round(g.my_share), currency: 'ETB', note: 'ETEL Ride #' + g.ride_id }) });
    }).then(function (r) { return r.json(); }).then(function (s) {
      if (!(s.success || s.ok) || !s.data || !s.data.tx_ref) throw new Error((s.data && s.data.message) || tx('fail'));
      try { localStorage.setItem(pendingKey, s.data.tx_ref); } catch (e) { /* ok */ }
      return confirm(s.data.tx_ref);
    });
  }
  run.then(function () { busy = false; refreshButtons(); decorateAll(); }).catch(function (err) { busy = false; say((err && err.message) || tx('fail'), 'err'); refreshButtons(); });
}

function refreshButtons() {
  Array.prototype.forEach.call(document.querySelectorAll('[data-rgpay]'), function (b) { b.disabled = busy; });
}

/* --- the My group sheet --- */
function decorateSheet() {
  var body = document.getElementById('rgp-body');
  if (!body) return;
  mine(false).then(function (g) {
    body = document.getElementById('rgp-body');
    if (!body || !g || g.state !== 'on_trip') return;
    var sig = [g.id, g.i_paid ? 1 : 0, g.wallet_ok ? 1 : 0, g.wallet_paid, g.cash_to_collect].join('|'), slot = body.querySelector('#rgp-pay');
    if (slot && slot.getAttribute('data-sig') === sig) return;
    if (slot) slot.remove();
    var h = '<div class="rgp-card" id="rgp-pay" data-sig="' + esc(sig) + '">';
    if (g.i_paid) h += '<div style="font-weight:800">&#9989; ' + esc(tx('paid')) + '</div>';
    else if (g.wallet_ok) h += '<button type="button" class="rgp-b" data-rgpay="1">' + esc(tx('pay')) + ' (' + etb(g.my_share) + ')</button>';
    if (g.wallet_paid > 0 || g.i_paid) h += '<div class="rgp-sm" style="margin-top:6px">' + esc(etb(g.wallet_paid)) + ' ' + esc(tx('wallet')) + ' &middot; ' + esc(tx('cashLeft')) + ': ' + etb(g.cash_to_collect) + '</div>';
    h += '</div>';
    if (h.indexOf('data-rgpay') < 0 && !g.i_paid && !(g.wallet_paid > 0)) return;   // nothing to show: wallet is off for this rider
    body.insertAdjacentHTML('beforeend', h);
    var btn = body.querySelector('[data-rgpay]'); if (btn) btn.addEventListener('click', function () { payShare(g); });
  });
}
var bodyObs = null;
function watchSheet() {
  var body = document.getElementById('rgp-body');
  if (!body || body.__rgpWatch) return;
  body.__rgpWatch = true;
  if (bodyObs) bodyObs.disconnect();
  bodyObs = new MutationObserver(function () { decorateSheet(); });
  bodyObs.observe(body, { childList: true });
  decorateSheet();
}

/* --- the organiser's "You have arrived" screen --- */
function decorateArrived() {
  var el = document.getElementById('arrived-ride-content');
  if (!el || !el.querySelector('button')) return;
  mine(true).then(function (g) {
    el = document.getElementById('arrived-ride-content');
    if (!el || !g || !g.ride_id || (g.state !== 'on_trip')) return;
    var walletBtn = el.querySelector('button[onclick*="openEtelPayWallet"]'), cashBtn = el.querySelector('button[onclick*="confirmPayment"]');
    if (cashBtn && !cashBtn.getAttribute('data-rgp-done')) {
      cashBtn.setAttribute('data-rgp-done', '1');
      cashBtn.innerHTML = '&#x2705; ' + esc(g.i_paid ? tx('finishPaid') : tx('finishCash') + ' - ' + etb(g.my_share));
    }
    if (walletBtn && !walletBtn.getAttribute('data-rgp-done')) {
      walletBtn.setAttribute('data-rgp-done', '1');
      if (g.i_paid || !g.wallet_ok) walletBtn.style.display = 'none';
      else { walletBtn.innerHTML = '&#x1F4B0; ' + esc(tx('pay')) + ' - ' + etb(g.my_share); walletBtn.setAttribute('data-rgpay', '1'); }
    }
  });
}
/* The ride screen's own wallet button sends the WHOLE fare. For a group trip it must send only my share, so it is taken over here. */
function guardWallet() {
  if (typeof window.openEtelPayWallet !== 'function' || window.openEtelPayWallet.__rgp) return;
  var orig = window.openEtelPayWallet;
  window.openEtelPayWallet = function (rideId, fare) {
    var self = this, args = arguments;
    // Never let the whole-fare payment through unless we KNOW this is not a group trip: if the answer cannot be had, nothing is sent.
    api('ride_group_mine', {}).then(function (res) {
      if (!res || !res.success) { say(tx('fail'), 'err'); return; }
      var g = res.data ? res.data.group : null;
      cache = { at: Date.now(), g: g };
      if (g && g.ride_id && String(g.ride_id) === String(rideId)) { if (g.wallet_ok) payShare(g); else say(tx('fail'), 'err'); return; }
      return orig.apply(self, args);
    }).catch(function () { say(tx('fail'), 'err'); });
  };
  window.openEtelPayWallet.__rgp = true;
}

function decorateAll() { watchSheet(); decorateSheet(); decorateArrived(); guardWallet(); }

function init() {
  new MutationObserver(function () { watchSheet(); }).observe(document.body, { childList: true });
  var arr = document.getElementById('arrived-ride-content');
  if (arr) new MutationObserver(function () { guardWallet(); decorateArrived(); }).observe(arr, { childList: true });
  setInterval(function () { guardWallet(); }, 3000);
  decorateAll();
}
if (document.readyState !== 'loading') init(); else document.addEventListener('DOMContentLoaded', init);
})();
