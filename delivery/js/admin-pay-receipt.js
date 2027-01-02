/* ============================================================
   ETEL Admin - Payments: "Check the receipt at the bank" inside the payment dialog (js/admin-pay.js draws the dialog and calls this file).
   Staff paste the receipt link or number; admin_receipt_check asks the bank and compares the answer with our account, the amount due, the date and earlier payments.
   It only advises: Confirm and Reject stay with the person. Telebirr answers only inside Ethiopia, so for Telebirr staff open the official page.
   Every server value goes through esc() before it is put into HTML.
   ============================================================ */
(function () {
'use strict';
var O = window.AdminOrdP, P = window.AdminPayP; if (!O || !P) return;
var esc = O.esc, ic = O.ic, fmt = O.fmt, pill = O.pill, api = O.api;
var D = {};   // per payment key: { input, res, busy, err }
var WHY = {
  not_completed: 'The bank does not show this payment as completed.',
  other_account: 'The money did not go to our account.',
  account_unknown: 'The bank does not show enough of the account number. Open the receipt and check the account.',
  currency: 'The payment is not in birr.',
  amount_low: 'The amount on the receipt is below what is due.',
  amount_differs: 'The amount on the receipt is lower than the customer said.',
  old: 'The receipt is more than one day older than this payment. It may be for something else.',
  date_unknown: 'Check the date yourself: we could not read it.',
  ref_used: 'This receipt was already used for another order.'
};
function st(r) { return D[r.key] || (D[r.key] = { input: null, res: null, busy: false, err: '' }); }
function result(r) { return st(r).res || r.receipt || null; }
function safe(u) { return /^https:\/\/(mbreciept\.cbe\.com\.et|cs\.bankofabyssinia\.com|transactioninfo\.ethiotelecom\.et)\//.test(String(u || '')) ? String(u) : ''; }
function lineRow(a, b) { return b ? '<div><dt>' + esc(a) + '</dt><dd>' + esc(b) + '</dd></div>' : ''; }
function box(bad, title, text) {
  return bad ? '<div class="payp-alert" role="alert">' + ic('alert') + '<div><b>' + esc(title) + '</b><span>' + esc(text) + '</span></div></div>'
    : '<p class="po-note info" role="status">' + ic('check') + '<span><b>' + esc(title) + '</b> ' + esc(text) + '</span></p>';
}
function show(r) {
  var x = result(r), h = ''; if (!x) return '';
  var p = (x.problems || []).map(function (k) { return WHY[k] || k; }).join(' '), c = x.receipt;
  if (x.verdict === 'match') h += box(false, 'The bank confirms this receipt.', 'Our account, the amount and the date fit.');
  else if (x.verdict === 'problem') h += box(true, 'Be careful with this receipt', p);
  else if (x.verdict === 'not_confirmed') h += box(true, 'The bank did not confirm this receipt', 'It may still be real: CBE only answers for recent receipts. Check your bank statement.');
  else if (x.verdict === 'no_answer') h += box(true, 'The bank did not answer', 'Try again in a minute, or check your bank statement.');
  else if (x.verdict === 'open_page') h += (p ? box(true, 'Be careful with this receipt', p) : '') + box(false, 'Open the official Telebirr page.', 'Check that it shows our number, this amount and today. The page opens only inside Ethiopia.');
  if (c) h += '<dl class="payp-sum">' + lineRow('Receipt amount, ' + (c.currency || 'ETB'), fmt(c.amount, 2)) + lineRow('Paid to', [c.to, c.to_account].filter(Boolean).join(' · ')) + lineRow('Paid by', c.from) + lineRow('Date', c.date) + lineRow('Bank reference', c.ref) + '</dl>';
  var u = safe(x.open_url);
  if (u) h += '<p><a class="ordp-btn" href="' + esc(u) + '" target="_blank" rel="noopener noreferrer">Open the official receipt</a></p>';
  return h;
}
function html(r) {
  var s = st(r), tele = r.type === 'telebirr', v = s.input === null ? (tele ? '' : r.reference || '') : s.input;
  return '<div class="po-f"><label for="payp-rc">' + (tele ? 'Telebirr transaction number (from the customer SMS)' : 'Receipt link or number from the customer') + '</label>' +
    '<input id="payp-rc" class="po-in" type="text" maxlength="300" autocomplete="off" value="' + esc(v) + '">' +
    '<p><button type="button" class="ordp-btn" data-rc-go' + (s.busy ? ' disabled' : '') + '>' + (s.busy ? 'Asking the bank...' : 'Check the receipt') + '</button></p></div>' +
    (s.err ? '<p class="po-note bad" role="alert">' + ic('alert') + '<span>' + esc(s.err) + '</span></p>' : '') + (s.busy ? '' : show(r));
}
function click(t, r) {
  if (!t.closest('[data-rc-go]')) return false;
  var s = st(r), el = document.getElementById('payp-rc');
  if (s.busy) return true;
  s.input = el ? el.value.trim() : ''; s.err = '';
  if (!s.input) { s.err = 'Paste the receipt link or number first.'; P.repaint(r.key); return true; }
  s.busy = true; P.repaint(r.key);
  api('admin_receipt_check', { type: r.type, id: r.id, input: s.input }).then(function (a) {
    s.busy = false;
    if (a.ok && a.data && a.data.verdict) { if (a.data.message) { s.err = a.data.message; } else { s.res = a.data; } } else s.err = a.msg || 'Could not check the receipt.';
    P.repaint(r.key);
  }, function () { s.busy = false; s.err = 'Could not reach the server.'; P.repaint(r.key); });
  return true;
}
function listPill(r) {
  var x = result(r); if (!x) return '';
  return x.verdict === 'match' ? pill('Bank confirms', 'ok') : x.verdict === 'problem' ? pill('Receipt problem', 'bad') : x.verdict === 'not_confirmed' ? pill('Bank: not confirmed', 'bad') : '';
}
window.AdminPayRc = { html: html, click: click, pill: listPill };
})();
