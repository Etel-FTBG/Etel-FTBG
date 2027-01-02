/* ============================================================
   ETEL Admin - Payments (Phase 2, picture 5).
   Draws #payp at the top of #panel-telebirr (same look as Orders, Rides and Drivers: css/admin-ord.css + css/admin-pay.css) from admin_payments_page.
   Tab 1 "Payments to confirm": the Telebirr and bank payments that wait on a person, each with a check (amount, reference used before).
   Confirm uses the old guarded actions (admin_confirm_telebirr_payment / admin_confirm_bank_payment); Reject asks for a reason (admin_payment_reject).
   The other four tabs (Cash to collect, Refunds, Payouts, Reports) show the old Payments hub (js/admin-payments-hub.js) on the matching tab.
   The old hub keeps living in #pay-hub, folded under "More details" on tab 1. Every server value goes through esc() before it is put into HTML.
   ============================================================ */
(function () {
'use strict';
var O = window.AdminOrdP; if (!O) return;
var esc = O.esc, ic = O.ic, fmt = O.fmt, K = O.K, mask = O.mask, pill = O.pill, api = O.api, trSel = O.trSel;
var S = { tab: 'confirm', data: null, busy: false, err: '', at: 0, dlg: null, working: false, derr: '' };
var timer = null, seq = 0;
var HUB = { cash: 'cash', refunds: 'online', payouts: 'payout', reports: 'overview' };
function panel() { return document.getElementById('panel-telebirr'); }
function visible() { var p = panel(); return !!p && p.style.display !== 'none' && getComputedStyle(p).display !== 'none' && !document.hidden; }
function toast(m, bad) { var k = K(); if (k && k.toast) k.toast(m, bad); }
function etb(n) { return fmt(n, 2); }
function waitText(m) { m = parseInt(m, 10) || 0; return m < 60 ? m + ' min' : (m < 1440 ? Math.floor(m / 60) + ' h' : Math.floor(m / 1440) + ' d'); }
function whenText(s) {
  var M = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'], t = String(s || '');
  var m = parseInt(t.slice(5, 7), 10); return m ? parseInt(t.slice(8, 10), 10) + ' ' + M[m - 1] : '';
}
var P = window.AdminPayP = { S: S };

function build() {
  var p = panel(); if (!p) return null;
  var root = document.getElementById('payp');
  if (root) return root;
  root = document.createElement('section');
  p.classList.add('ordp-on');
  root.id = 'payp'; root.className = 'ordp payp'; root.setAttribute('aria-label', 'Payments');
  var more = document.createElement('details');
  more.className = 'ordp-more'; more.id = 'payp-more';
  more.innerHTML = '<summary>' + ic('down') + 'More details <span>Confirmations, online payments, cash, payout changes and logos</span></summary><div class="ordp-more-body" id="payp-old"></div>';
  var old = more.querySelector('#payp-old'), hub = document.getElementById('pay-hub');
  if (hub) old.appendChild(hub);
  p.appendChild(root); p.appendChild(more);
  var dl = document.createElement('div');
  dl.id = 'payp-dlg'; dl.className = 'ordp-po payp-dlg'; dl.hidden = true;
  document.body.appendChild(dl);
  root.addEventListener('click', onClick);
  dl.addEventListener('click', onDlg);
  dl.addEventListener('keydown', function (e) { if (e.key === 'Escape') closeDlg(); });
  return root;
}
function showHub(tab) {
  var more = document.getElementById('payp-more'); if (!more) return;
  var bare = tab !== 'confirm';
  more.classList.toggle('payp-bare', bare);
  more.open = bare;
  if (!bare) return;
  var key = HUB[tab], tries = 0;
  (function press() {
    var b = document.querySelector('#pay-hub [data-seg="tab"][data-val="' + key + '"]');
    if (b) { if (b.getAttribute('aria-pressed') !== 'true') b.click(); return; }
    if (++tries < 12) setTimeout(press, 300);
  })();
  if (typeof window.loadTelebirrPayments === 'function') window.loadTelebirrPayments();
}
function onClick(e) {
  var t = e.target.closest ? e.target : null; if (!t) return;
  var b;
  if ((b = t.closest('[data-ptab]'))) { S.tab = b.getAttribute('data-ptab'); showHub(S.tab); paint(); if (S.tab === 'confirm') load(true); return; }
  if (t.closest('[data-retry]')) { load(true); return; }
  if ((b = t.closest('[data-pay]'))) { openDlg(b.getAttribute('data-pay'), b); return; }
}

function tabs(c) {
  var list = [['confirm', 'Payments to confirm', fmt(c.confirm)], ['cash', 'Cash to collect', c.cash_total > 0 ? 'ETB ' + fmt(c.cash_total) : ''], ['refunds', 'Refunds', c.refunds ? fmt(c.refunds) : ''],
    ['payouts', 'Payouts', c.payouts ? fmt(c.payouts) : ''], ['reports', 'Reports', '']];
  return '<div class="ordp-tabs" role="tablist" aria-label="Payments">' + list.map(function (o) {
    var on = S.tab === o[0], hot = (o[0] === 'confirm' && c.confirm > 0) || (o[0] === 'refunds' && c.refunds > 0);
    return '<button type="button" role="tab" class="ordp-tab' + (hot ? ' hot' : '') + '" data-ptab="' + o[0] + '" aria-selected="' + on + '"><span>' + o[1] + '</span>' + (o[2] ? ' <span class="num">' + o[2] + '</span>' : '') + '</button>';
  }).join('') + '</div>';
}
function note() {
  return '<div class="payp-note" role="note">' + ic('shield') + '<div><b>Check your bank or Telebirr SMS before you confirm.</b><span>A payment can be confirmed only when the amount matches the order total and the reference was never used before.</span></div></div>';
}
function checkCell(r) {
  var h = window.AdminPayRc ? window.AdminPayRc.pill(r) : '';
  if (r.ok) return '<div class="payp-chk">' + pill('Matches', 'ok') + ' ' + h + '</div>';
  if (r.checks.indexOf('amount_low') >= 0) h += pill('Amount low', 'bad') + ' ';
  if (r.checks.indexOf('ref_used') >= 0) h += pill('Ref. used before', 'bad') + ' ';
  if (r.checks.indexOf('order_paid') >= 0) h += pill('Order already paid', 'bad');
  return '<div class="payp-chk">' + h + '</div>';
}
function row(r) {
  var on = S.dlg && S.dlg.key === r.key;
  return '<tr class="' + (on ? 'on' : '') + '" data-pay="' + esc(r.key) + '"><td><b>' + esc(r.method) + '</b></td>' +
    '<td><button type="button" class="ordp-code" data-pay="' + esc(r.key) + '" aria-label="Open payment for ' + esc(r.order_code) + '">' + esc(r.order_code) + '</button></td>' +
    '<td>' + esc(r.customer || '-') + '<small class="payp-sub">' + esc(mask(r.phone)) + '</small></td>' +
    '<td class="r num' + (r.checks.indexOf('amount_low') >= 0 ? ' payp-bad' : '') + '">' + etb(r.says) + '</td><td class="r num">' + etb(r.total) + (r.paid > 0 ? '<small class="payp-sub">Still due ' + etb(r.due) + '</small>' : '') + '</td>' +
    '<td>' + checkCell(r) + '</td><td class="payp-ref"><span class="payp-refv" title="' + esc(r.reference || '') + '">' + esc(r.reference || '-') + '</span></td><td class="num">' + waitText(r.waiting_min) + '</td>' +
    '<td class="r">' + (r.ok ? '<button type="button" class="ordp-btn" data-pay="' + esc(r.key) + '">Confirm</button>' : '<button type="button" class="ordp-btn" data-pay="' + esc(r.key) + '">Review</button>') + '</td></tr>';
}
function table(rows) {
  var h = '<div class="ordp-card"><div class="ordp-tw"><table class="ordp-t"><thead><tr><th scope="col">Method</th><th scope="col">Order</th><th scope="col">Customer</th><th scope="col" class="r">Customer says, ETB</th>' +
    '<th scope="col" class="r">Order total, ETB</th><th scope="col">Check</th><th scope="col">Reference</th><th scope="col">Waiting</th><th scope="col"><span class="payp-sr">Action</span></th></tr></thead><tbody>';
  if (!rows.length) h += '<tr><td colspan="9" class="ordp-empty">' + ic('check') + '<b>Nothing to confirm</b><span>New Telebirr and bank payments will show here.</span></td></tr>';
  else h += rows.map(row).join('');
  return h + '</tbody></table></div></div>';
}
function paint() {
  var root = build(); if (!root) return;
  var d = S.data, h = tabs(d ? d.counts : { confirm: 0, cash_total: 0, refunds: 0, payouts: 0 });
  if (S.tab !== 'confirm') { root.innerHTML = h; trSel(root, 'payp-probe'); return; }
  h += note();
  if (!navigator.onLine) h += '<div class="ordp-msg" role="status">' + ic('signal') + '<span>You are offline. These are the last payments we had.</span></div>';
  if (S.err && !d) h += '<div class="ordp-msg bad" role="alert">' + ic('alert') + '<span>' + esc(S.err) + '</span><button type="button" class="ordp-btn" data-retry>Try again</button></div>';
  else if (!d) { var sk = ''; for (var i = 0; i < 4; i++) sk += '<div class="ordp-skel"></div>'; h += '<div class="ordp-card" aria-busy="true"><div class="ordp-skels">' + sk + '</div></div>'; }
  else {
    if (S.err) h += '<div class="ordp-msg" role="status">' + ic('alert') + '<span>' + esc(S.err) + ' Showing the last payments.</span><button type="button" class="ordp-btn" data-retry>Try again</button></div>';
    h += table(d.rows);
  }
  root.innerHTML = h; trSel(root, 'payp-probe');
}
function load(now) {
  if (!panel()) return;
  if (S.busy && !now) return;
  S.busy = true; var my = ++seq;
  api('admin_payments_page', {}).then(function (r) {
    if (my !== seq) return;
    S.busy = false;
    if (r.ok && r.data) { S.data = r.data; S.err = ''; S.at = Date.now(); } else S.err = r.msg || 'Could not load the payments.';
    paint();
  }, function () { if (my !== seq) return; S.busy = false; S.err = 'Could not reach the server.'; paint(); });
  if (!S.data) paint();
}

/* ---------- the dialog: confirm, or review a payment that does not match ---------- */
function find(key) { var rows = (S.data && S.data.rows) || []; for (var i = 0; i < rows.length; i++) if (rows[i].key === key) return rows[i]; return null; }
function dlgRoot() { return document.getElementById('payp-dlg'); }
function openDlg(key, from) {
  var r = find(key); if (!r) return;
  S.dlg = { key: key, from: from || null }; S.derr = ''; S.working = false;
  paintDlg(r);
  var d = dlgRoot(); d.hidden = false; document.body.classList.add('ordp-po-open');
  var f = d.querySelector('#payp-why') || d.querySelector('[data-pay-go]'); if (f) f.focus();
  paint();
}
function closeDlg() {
  var d = dlgRoot(); if (!d || d.hidden) return;
  var from = S.dlg && S.dlg.from; S.dlg = null; d.hidden = true; d.innerHTML = ''; document.body.classList.remove('ordp-po-open');
  if (from && from.focus && document.contains(from)) from.focus();
  paint();
}
function paintDlg(r) {
  var bad = !r.ok, d = dlgRoot(), why = '';
  var kept = d.querySelector('#payp-why'); if (kept) why = kept.value;
  var h = '<div class="po-box payp-box" role="dialog" aria-modal="true" aria-labelledby="payp-title"><div class="po-h"><div><h2 id="payp-title">' + (bad ? 'This payment does not match' : 'Confirm this payment?') + '</h2>' +
    '<p class="payp-sub2">' + esc(r.method) + ' · ' + esc(r.order_code) + (r.customer ? ' · ' + esc(r.customer) : '') + '</p></div>' +
    '<button type="button" class="ordp-btn icon" data-pay-close aria-label="Close">' + ic('x') + '</button></div><div class="po-body"><div class="po-b">' +
    '<dl class="payp-sum"><div><dt>Order total</dt><dd class="num">' + etb(r.total) + '</dd></div>' + (r.paid > 0 ? '<div><dt>Already received (part paid)</dt><dd class="num">' + etb(r.paid) + '</dd></div><div><dt>Still due</dt><dd class="num">' + etb(r.due) + '</dd></div>' : '') + '<div><dt>Customer says sent</dt><dd class="num' + (r.checks.indexOf('amount_low') >= 0 ? ' payp-bad' : '') + '">' + etb(r.says) + '</dd></div>' +
    (r.missing > 0 ? '<div class="strong"><dt>Missing, ETB</dt><dd class="num payp-bad">' + etb(r.missing) + '</dd></div>' : '') +
    '<div><dt>Reference</dt><dd>' + esc(r.reference || '-') + '</dd></div></dl>';
  if (r.checks.indexOf('ref_used') >= 0 && r.ref_before) {
    var rb = r.ref_before;
    h += '<div class="payp-alert" role="alert">' + ic('alert') + '<div><b>Reference "' + esc(r.reference) + '" was already used</b><span>On order ' + esc(rb.order_code || '-') + (rb.at ? ', confirmed ' + esc(whenText(rb.at)) : '') + (rb.who ? ' by ' + esc(rb.who) : '') + '.</span></div></div>';
  }
  if (r.checks.indexOf('order_paid') >= 0) h += '<div class="payp-alert" role="alert">' + ic('alert') + '<div><b>This order is already paid</b><span>Another payment was already taken for it.</span></div></div>';
  if (r.checks.indexOf('amount_low') >= 0 && r.checks.length === 1) h += '<div class="payp-alert" role="alert">' + ic('alert') + '<div><b>The amount is below what is due</b><span>' + (r.can_part ? 'Mark it as part paid (the order stays unpaid and the customer pays the rest), or reject it.' : 'Reject it, or ask the customer to pay the rest.') + '</span></div></div>';
  if (window.AdminPayRc) h += window.AdminPayRc.html(r);   // js/admin-pay-receipt.js: ask the bank about the receipt
  if (bad) h += '<div class="po-f"><label for="payp-why">Why are you deciding this? (saved in the history)</label><textarea id="payp-why" class="po-in payp-why" rows="3" maxlength="200" placeholder="Called the customer: they sent only 10 ETB by mistake.">' + esc(why) + '</textarea></div>';
  else h += '<p class="po-note info">' + ic('shield') + '<span>Confirming marks the order as paid. Check the SMS first.</span></p>';
  h += '<p id="payp-err" class="po-note bad" role="alert"' + (S.derr ? '' : ' hidden') + '>' + (S.derr ? ic('alert') + '<span>' + esc(S.derr) + '</span>' : '') + '</p></div></div>' +
    '<div class="payp-foot"><button type="button" class="ordp-btn quiet" data-pay-close>Back</button>' +
    (bad ? (r.can_part ? '<button type="button" class="ordp-btn" data-pay-part' + (S.working ? ' disabled' : '') + '>Mark as part paid</button>' : '') + '<button type="button" class="ordp-btn danger" data-pay-reject' + (S.working ? ' disabled' : '') + '>Reject payment</button>' :
      '<button type="button" class="ordp-btn main" data-pay-go' + (S.working ? ' disabled' : '') + '>Confirm payment</button>') + '</div></div>';
  d.innerHTML = h; trSel(d, 'payp-dprobe');
}
function onDlg(e) {
  var t = e.target.closest ? e.target : null; if (!t || !S.dlg) return;
  if (t === dlgRoot() || t.closest('[data-pay-close]')) { closeDlg(); return; }
  var r = find(S.dlg.key); if (!r || S.working) return;
  if (window.AdminPayRc && window.AdminPayRc.click(t, r)) return;
  if (t.closest('[data-pay-go]')) { decide(r, 'confirm'); return; }
  if (t.closest('[data-pay-part]')) {
    var w2 = dlgRoot().querySelector('#payp-why'), why2 = w2 ? w2.value.trim() : '';
    if (why2.length < 3) { S.derr = 'Please write why you are marking this payment as part paid.'; paintDlg(r); var f2 = dlgRoot().querySelector('#payp-why'); if (f2) f2.focus(); return; }
    decide(r, 'part', why2); return;
  }
  if (t.closest('[data-pay-reject]')) {
    var w = dlgRoot().querySelector('#payp-why'), why = w ? w.value.trim() : '';
    if (why.length < 3) { S.derr = 'Please write why you are rejecting this payment.'; paintDlg(r); var f = dlgRoot().querySelector('#payp-why'); if (f) f.focus(); return; }
    decide(r, 'reject', why);
  }
}
function decide(r, how, why) {
  S.working = true; S.derr = ''; paintDlg(r);
  var call = how === 'part' ? api('admin_payment_part_paid', { type: r.type, id: r.id, reason: why }) : how === 'reject' ? api('admin_payment_reject', { type: r.type, id: r.id, reason: why })
    : api(r.type === 'bank' ? 'admin_confirm_bank_payment' : 'admin_confirm_telebirr_payment', { payment_id: r.id, decision: 'confirm' });
  call.then(function (a) {
    S.working = false;
    if (a.ok) {
      toast(how === 'part' ? (a.data && a.data.due != null ? 'Marked as part paid. Still due: ETB ' + etb(a.data.due) : 'Marked as part paid') : how === 'reject' ? 'Payment rejected' : 'Payment confirmed'); S.dlg.from = null; closeDlg(); load(true);
      if (typeof window.loadTelebirrPayments === 'function') window.loadTelebirrPayments();
      return;
    }
    S.derr = a.msg || 'Could not save the decision.'; if (S.dlg) paintDlg(r); load(true);
  }, function () { S.working = false; S.derr = 'Could not reach the server.'; if (S.dlg) paintDlg(r); });
}

function tick() { if (visible() && S.tab === 'confirm' && !S.dlg && Date.now() - S.at > 30000) load(); }
function install() {
  if (!panel()) return;
  build();
  var orig = window.switchPage;
  if (typeof orig === 'function' && !orig._payp) {
    var wrapped = function (page) { var r = orig.apply(this, arguments); if (page === 'telebirr') { S.tab = 'confirm'; showHub('confirm'); load(true); } else if (S.dlg) closeDlg(); return r; };
    wrapped._payp = true; window.switchPage = wrapped;
  }
  window.addEventListener('online', function () { if (visible()) load(true); });
  window.addEventListener('offline', function () { if (S.data) paint(); });
  document.addEventListener('visibilitychange', function () { if (visible()) tick(); });
  if (!timer) timer = setInterval(tick, 15000);
  if (visible()) load(true); else paint();
}
P.load = load; P.paint = paint;
P.repaint = function (key) { var r = S.dlg && S.dlg.key === key ? find(key) : null; if (r) paintDlg(r); };   // after a receipt check
if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', install); else install();
})();
