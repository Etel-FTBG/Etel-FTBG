/* Service Giver app - Money (STEP 5). Loaded after servicegiver-home.js. Replaces the drawing of the Payments screen; the numbers still come from the
   same server call (sg_financial_report) through the app's own apiCall, so permissions (payments.view) and messages stay as they were.
   What is shown: money paid (confirmed) and money still waiting, split by how customers paid (cash, or through ETEL), and the payout accounts.
   No cut or percentage is ever drawn here. All text is plain text; numbers are formatted here; nothing from the server is used as HTML.
   States: loading, error with "Try again", offline, empty. */
(function () {
'use strict';
var body = document.getElementById('sg-financial-report-body');
if (!body || typeof window.loadSGFinancialReport !== 'function') return;
function q(s, r) { return (r || document).querySelector(s); }
function ic(n) { return '<svg class="e-ic" aria-hidden="true" width="20" height="20"><use href="img/etel-icons.svg#i-' + n + '"/></svg>'; }
function esc(v) { return String(v == null ? '' : v).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
function tr(k, fb) { try { var v = window.sgT && window.sgT(k); return v && v !== k ? v : fb; } catch (e) { return fb; } }
function plain(s) { return String(s || '').replace(/^[^A-Za-zሀ-፿0-9]+/, '').replace(/\s+/g, ' ').trim(); }
function etb(n) { n = Number(n || 0); var whole = Math.abs(n - Math.round(n)) < 0.005; return 'ETB ' + n.toLocaleString('en-US', { minimumFractionDigits: whole ? 0 : 2, maximumFractionDigits: 2 }); }
var LABEL = { cash: ['sg_m_cash', 'Cash'], telebirr: ['sg_m_telebirr', 'Telebirr'], abysinia: ['sg_m_abysinia', 'Abyssinia'], cbe: ['sg_m_cbe', 'CBE'], wallet: ['sg_m_wallet', 'Wallet'] };
function label(m) { var l = LABEL[m]; return plain(l ? tr(l[0], l[1]) : String(m || 'Other').charAt(0).toUpperCase() + String(m || 'Other').slice(1)); }
var T = { earn: 'Earnings', earnSub: 'Paid and confirmed', wait: 'Waiting for payment', waitSub: 'Counts as paid when ETEL receives the money after delivery', how: 'How customers paid', cash: 'Paid in cash', app: 'Paid through ETEL',
  paid: 'paid', waiting: 'waiting', none: 'No payments in this period yet.', noneSub: 'When customers pay, the money shows here.', fail: 'Could not load your money numbers.', off: 'You are offline. The numbers load when you are back online.', retry: 'Try again', load: 'Loading your numbers' };

function state(kind, text, retry) {
  body.innerHTML = '<div class="sgy-state sgy-' + kind + '" role="' + (kind === 'load' ? 'status' : 'alert') + '">' + (kind === 'load' ? '<span class="sgy-spin" aria-hidden="true"></span>' : ic(kind === 'off' ? 'signal' : 'alert')) +
    '<b>' + esc(text) + '</b>' + (retry ? '<button type="button" class="btn btn-secondary" data-act="loadSGFinancialReport">' + esc(tr('sg_retry', T.retry)) + '</button>' : '') + '</div>';
}
function row(m, s) {
  return '<li class="sgy-row"><span class="sgy-rn">' + esc(label(m)) + '</span><span class="sgy-rs"><span>' + Number(s.paid_count || 0) + '</span> <span>' + esc(T.paid) + '</span>' +
    (s.unpaid_count ? ' · <span>' + Number(s.unpaid_count) + '</span> <span>' + esc(T.waiting) + '</span> <span>(' + esc(etb(s.unpaid_total)) + ')</span>' : '') + '</span><b class="sgy-ra">' + esc(etb(s.paid_total)) + '</b></li>';
}
function group(title, keys, by) {
  if (!keys.length) return '';
  var sum = 0; keys.forEach(function (k) { sum += Number(by[k].paid_total || 0); });
  return '<section class="sgy-grp"><div class="sgy-gh"><b>' + esc(title) + '</b><span>' + esc(etb(sum)) + '</span></div><ul class="sgy-rows">' + keys.map(function (k) { return row(k, by[k]); }).join('') + '</ul></section>';
}
function draw(d) {
  var by = d.by_method || {}, keys = Object.keys(by);
  if (!keys.length && !Number(d.paid_total) && !Number(d.unpaid_total)) { state('empty', T.none, false); body.querySelector('.sgy-state').insertAdjacentHTML('beforeend', '<span>' + esc(T.noneSub) + '</span>'); return; }
  var cash = keys.filter(function (k) { return k === 'cash'; }), app = keys.filter(function (k) { return k !== 'cash'; });
  body.innerHTML = '<div class="sgy-cards"><div class="sgy-card sgy-earn"><span class="sgy-cl">' + ic('cash') + esc(T.earn) + '</span><b class="sgy-big" id="sgy-earn">' + esc(etb(d.paid_total)) + '</b><small>' + esc(T.earnSub) + '</small></div>' +
    '<div class="sgy-card"><span class="sgy-cl">' + ic('clock') + esc(T.wait) + '</span><b class="sgy-big" id="sgy-wait">' + esc(etb(d.unpaid_total)) + '</b><small>' + esc(T.waitSub) + '</small></div></div>' +
    '<h3 class="sgy-h">' + esc(T.how) + '</h3>' + group(T.cash, cash, by) + group(T.app, app, by);
}
var seq = 0;
/* a request that never answers must not leave "Loading" on the screen: after 15 seconds it counts as failed (Try again) */
function timed(pr) {
  return new Promise(function (res, rej) {
    var t = setTimeout(function () { res(null); }, window.SGY_TIMEOUT_MS || 15000);
    pr.then(function (v) { clearTimeout(t); res(v); }, function (e) { clearTimeout(t); rej(e); });
  });
}
window.loadSGFinancialReport = async function () {
  var n = ++seq;
  if (navigator.onLine === false) { state('off', T.off, true); payout(); return; }
  state('load', T.load, false);
  var sel = document.getElementById('sg-fr-range'), days = sel ? sel.value : '30', data = null;
  try { data = await timed(window.apiCall('sg_financial_report', { days: days })); } catch (e) { data = null; }
  if (n !== seq) return;
  if (!data) { state('fail', T.fail, true); payout(); return; }
  draw(data); payout();
};

window.addEventListener('online', function () { var st = body && body.querySelector('.sgy-off, .sgy-fail'); if (st) window.loadSGFinancialReport(); });

/* range buttons drive the (hidden) select the old code reads */
function range() {
  var sel = document.getElementById('sg-fr-range'); if (!sel || q('#sgy-range')) return;
  sel.hidden = true; sel.setAttribute('aria-hidden', 'true'); sel.style.display = 'none';
  var bar = document.createElement('div'); bar.id = 'sgy-range'; bar.className = 'sgy-range'; bar.setAttribute('role', 'group'); bar.setAttribute('aria-label', 'Period');
  var items = [['7', 'Last 7 days'], ['30', 'Last 30 days'], ['90', 'Last 90 days'], ['all', 'All time']];
  bar.innerHTML = items.map(function (it) { return '<button type="button" data-sgy-days="' + it[0] + '" aria-pressed="' + (sel.value === it[0]) + '">' + it[1] + '</button>'; }).join('');
  sel.parentNode.insertBefore(bar, sel);
  bar.addEventListener('click', function (e) {
    var b = e.target.closest && e.target.closest('[data-sgy-days]'); if (!b) return;
    sel.value = b.getAttribute('data-sgy-days');
    [].forEach.call(bar.querySelectorAll('button'), function (x) { x.setAttribute('aria-pressed', String(x === b)); });
    window.loadSGFinancialReport();
  });
}

/* payout accounts: the old line always said "Not configured". Show what is set (last 4 digits only). */
function last4(v) { v = String(v || '').replace(/\s+/g, ''); return v.length > 4 ? '•••• ' + v.slice(-4) : v; }
function payout() {
  var card = q('#sgy-payout'), host = q('#payment-bank-account'); if (!host) return;
  var s = null; try { s = typeof currentServiceGiver !== 'undefined' ? currentServiceGiver : null; } catch (e) { s = null; }
  if (!card) {
    card = document.createElement('div'); card.id = 'sgy-payout'; card.className = 'sgy-pay';
    var old = host.closest('.card'); if (old) { old.classList.add('sgy-oldpay'); old.parentNode.insertBefore(card, old); }
  }
  var list = [];
  if (s) {
    if (s.cbe_account) list.push(['CBE', last4(s.cbe_account), s.cbe_account_name]);
    if (s.abysinia_account) list.push(['Abyssinia', last4(s.abysinia_account), s.abysinia_account_name]);
    if (s.telebirr_number) list.push(['Telebirr', last4(s.telebirr_number), s.telebirr_account_name]);
  }
  var key = JSON.stringify(list);
  if (card.getAttribute('data-k') === key) return;
  card.setAttribute('data-k', key);
  card.innerHTML = '<h3 class="sgy-h">Your payout accounts</h3>' + (list.length ? '<ul class="sgy-rows">' + list.map(function (a) {
    return '<li class="sgy-row"><span class="sgy-rn">' + esc(a[0]) + '</span><span class="sgy-rs">' + esc(a[2] || '') + '</span><b class="sgy-ra">' + esc(a[1]) + '</b></li>'; }).join('') + '</ul>' :
    '<p class="sgy-p">No payout account yet.</p>') +
    '<button type="button" class="btn btn-secondary" data-sg-cap="settings.manage" style="display:none" data-act="switchPage" data-args=\'["settings"]\'>' + (list.length ? 'Change in Settings' : 'Add in Settings') + '</button>';
}

function start() { range(); payout(); }
start();
setTimeout(start, 1500); setTimeout(start, 3500);
document.addEventListener('click', function () { setTimeout(start, 150); }, true);
})();
