/* ETEL Admin - Top-up ways card (Ride Payments page).
   The admin chooses which ways a driver sees in the Driver app when topping up the Etel Money balance:
   Etel Pay, Chapa (card / mobile money), Bank transfer, Cash at an Etel office or agent. Each way has an on/off switch and a short text.
   Data: admin_topup_ways_get / admin_topup_ways_save (api/controllers/DriverTopupWaysController.php).
   The card sits above #ridepay-body, so the Ride Payments page code is not touched. Every server value goes through AdminKit.esc. */
(function () {
'use strict';
var K = window.AdminKit;
if (!K) return;
var esc = K.esc;
var NAMES = {
  etelpay: ['Etel Pay', 'The driver sends money from the Etel Pay wallet and types the reference. You approve it.'],
  chapa: ['Card or mobile money (Chapa)', 'The driver pays on the Chapa page. The balance is added at once, after Chapa confirms the amount.'],
  bank: ['Bank transfer', 'The driver sees your active bank accounts (Payments and banks) and sends a receipt photo. You approve it.'],
  cash: ['Cash at an Etel office or agent', 'The driver pays cash. Write where, and a phone number. You approve it when the money is in.']
};
var HINT = { etelpay: 'Optional note for drivers', chapa: 'Optional note for drivers', bank: 'Optional note for drivers', cash: 'Where to pay: office or agent, address, phone, hours' };
var S = { ways: null, busy: false };

function host() {
  var body = document.getElementById('ridepay-body');
  if (!body || !body.parentNode) return null;
  var el = document.getElementById('ridepay-ways');
  if (!el) { el = document.createElement('div'); el.id = 'ridepay-ways'; body.parentNode.insertBefore(el, body); el.addEventListener('click', onClick); }
  return el;
}

function css() {
  K.css();
  if (document.getElementById('tw-css')) return;
  var s = document.createElement('style'); s.id = 'tw-css';
  s.textContent = [
    '#ridepay-ways .tw{background:var(--card,#fff);border:1.5px solid var(--line,#ece5d2);border-radius:18px;padding:16px;margin:0 0 14px;color:var(--ink,#1A1A2E)}',
    '#ridepay-ways .tw h3{margin:0 0 2px;font-size:15px}',
    '#ridepay-ways .tw .sub{font-size:12.5px;color:var(--mute,#5f5f78);margin-bottom:12px}',
    '#ridepay-ways .tw-row{border-top:1px solid var(--line,#ece5d2);padding:12px 0}',
    '#ridepay-ways .tw-top{display:flex;gap:10px;align-items:flex-start;justify-content:space-between}',
    '#ridepay-ways .tw-top label{display:flex;gap:10px;align-items:flex-start;cursor:pointer;font-weight:700;font-size:13.5px}',
    '#ridepay-ways .tw-top input{width:20px;height:20px;margin-top:1px;flex:none}',
    '#ridepay-ways .tw-top small{display:block;font-weight:500;font-size:12px;color:var(--mute,#5f5f78);margin-top:2px}',
    '#ridepay-ways .tw-warn{font-size:12px;font-weight:600;color:var(--amber,#7a5300);margin:6px 0 0 30px}',
    '#ridepay-ways .tw textarea{width:100%;box-sizing:border-box;margin:8px 0 0;min-height:44px;resize:vertical;border:1.5px solid var(--line,#ece5d2);border-radius:12px;padding:9px 12px;font:inherit;font-size:13px;background:var(--card,#fff);color:var(--ink,#1A1A2E)}',
    '#ridepay-ways .tw-foot{display:flex;gap:10px;align-items:center;margin-top:12px}'
  ].join('');
  document.head.appendChild(s);
}

function paint() {
  var el = host(); if (!el || !S.ways) return;
  css();
  el.innerHTML = '<div class="ak"><div class="tw"><h3>Top-up ways for drivers</h3>' +
    '<div class="sub">Choose what drivers see when they top up their Etel Money. A way that is off is hidden in the Driver app.</div>' +
    S.ways.map(function (w) {
      var n = NAMES[w.key] || [w.key, ''];
      return '<div class="tw-row" data-key="' + esc(w.key) + '"><div class="tw-top"><label><input type="checkbox" data-en="' + esc(w.key) + '"' + (w.enabled ? ' checked' : '') + '>' +
        '<span>' + esc(n[0]) + '<small>' + esc(n[1]) + '</small></span></label></div>' +
        (w.blocked && w.enabled ? '<div class="tw-warn">Not shown to drivers yet: ' + esc(w.blocked) + '</div>' : '') +
        '<textarea data-tx="' + esc(w.key) + '" maxlength="500" aria-label="' + esc(n[0]) + ' text" placeholder="' + esc(HINT[w.key] || '') + '">' + esc(w.details || '') + '</textarea></div>';
    }).join('') +
    '<div class="tw-foot"><button type="button" class="ak-btn gold" data-save="1">Save top-up ways</button></div></div></div>';
}

function load() {
  var el = host(); if (!el) return;
  K.api('admin_topup_ways_get', {}).then(function (res) {
    if (!K.okRes(res)) { css(); el.innerHTML = '<div class="ak"><div class="tw"><h3>Top-up ways for drivers</h3><div class="sub">' + esc(K.failText(res, 'Could not load.')) + '</div></div></div>'; return; }
    S.ways = (K.data(res).ways || []);
    paint();
  });
}

function save() {
  var el = host(); if (!el || S.busy) return;
  var out = {};
  Array.prototype.forEach.call(el.querySelectorAll('.tw-row'), function (row) {
    var k = row.getAttribute('data-key');
    out[k] = { enabled: row.querySelector('[data-en]').checked ? 1 : 0, details: row.querySelector('[data-tx]').value };
  });
  S.busy = true;
  K.api('admin_topup_ways_save', { ways: out }).then(function (res) {
    S.busy = false;
    if (K.okRes(res)) { K.toast('Top-up ways saved'); load(); } else K.toast(K.failText(res, 'Could not save.'), true);
  });
}

function onClick(e) { if (e.target.closest && e.target.closest('[data-save]')) save(); }

function install() {
  var prev = window.ridePaymentsLoad;
  window.ridePaymentsLoad = function () { load(); return typeof prev === 'function' ? prev.apply(this, arguments) : undefined; };
}
if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', install); else install();
})();
