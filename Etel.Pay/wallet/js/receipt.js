/* ETEL Pay receipt for one payment (opened from History): show, share, print, report a problem.
   Server words are written with textContent, never as HTML. It moves no money. */
window.EPReceipt = (function () {
  'use strict';
  var item = null, w = null;
  function $(id) { return document.getElementById(id); }
  function el(tag, cls, text) { var e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; }
  var ONES = ['', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine', 'Ten', 'Eleven', 'Twelve', 'Thirteen', 'Fourteen', 'Fifteen', 'Sixteen', 'Seventeen', 'Eighteen', 'Nineteen'];
  var TENS = ['', '', 'Twenty', 'Thirty', 'Forty', 'Fifty', 'Sixty', 'Seventy', 'Eighty', 'Ninety'];
  function three(n) {
    var s = '';
    if (n >= 100) { s = ONES[Math.floor(n / 100)] + ' Hundred'; n %= 100; if (n) s += ' '; }
    if (n >= 20) s += TENS[Math.floor(n / 10)] + (n % 10 ? '-' + ONES[n % 10] : ''); else s += ONES[n];
    return s;
  }
  function whole(n) {
    if (!n) return 'Zero';
    var parts = [], sizes = [[1e9, ' Billion'], [1e6, ' Million'], [1e3, ' Thousand'], [1, '']];
    for (var i = 0; i < sizes.length; i++) { var c = Math.floor(n / sizes[i][0]) % 1000; if (c) parts.push(three(c) + sizes[i][1]); }
    return parts.join(' ');
  }
  function words(amount, currency) {
    var cents = Math.round(Number(amount || 0) * 100), rest = cents % 100;
    return whole(Math.floor(cents / 100)) + ' ' + currency + (rest ? ' and ' + whole(rest) + ' Cents' : '');
  }
  function line(dl, label, value) {
    if (!value) return;
    var d = el('div'), v = el('dd', '', value); v.setAttribute('data-no-i18n', '1');
    d.appendChild(el('dt', '', label)); d.appendChild(v); dl.appendChild(d);
  }
  function person(name, phone) { return [name, phone].filter(Boolean).join(' · '); }
  function open(it, say) {
    item = it; w = say;
    var body = $('r-body'), top = el('div', 'r-top' + (it.inn && !it.state ? ' in' : '')), dl = el('dl', 'card sum');
    body.textContent = '';
    top.appendChild(el('span', 'r-state' + (it.state === 'pending' ? ' wait' : it.state ? ' off' : ''), w(it.state || 'done')));
    var amount = el('b', '', (it.state ? '' : it.inn ? '+' : '−') + it.money + ' ' + it.currency); amount.setAttribute('data-no-i18n', '1');
    top.appendChild(amount);
    var me = person(w('you'), EP_CORE.getPhone()), them = person(it.who, it.phone);
    line(dl, w('type'), it.kind);
    line(dl, w('from'), it.topup ? '' : it.inn ? them : me);
    line(dl, w('to'), it.topup ? me : it.inn ? me : them);
    line(dl, w('date'), it.fullDate);
    line(dl, w('ref'), it.ref);
    line(dl, w('noteL'), it.note);
    line(dl, w('service'), it.partner);
    body.appendChild(top); body.appendChild(dl);
    var inWords = el('p', 'r-words', words(it.amount, it.currency)); inWords.setAttribute('data-no-i18n', '1'); body.appendChild(inWords);
    $('r-report').hidden = !it.canReport; $('r-form').hidden = true; $('r-reason').value = ''; $('r-err').hidden = true;
    $('receipt').hidden = false; $('r-close').focus();
  }
  function close() { $('receipt').hidden = true; item = null; }
  async function share() {
    var text = ['ETEL Pay', item.kind, item.money + ' ' + item.currency, w(item.state || 'done'), item.fullDate, w('ref') + ': ' + item.ref].join(' · ');
    try {
      if (navigator.share) await navigator.share({ title: 'ETEL Pay', text: text });
      else { await navigator.clipboard.writeText(text); EP_CORE.toast(w('copied')); }
    } catch (e) { /* closed */ }
  }
  function fail(msg) { $('r-err').textContent = msg; $('r-err').hidden = false; }
  async function report(ev) {
    ev.preventDefault();
    var reason = $('r-reason').value.trim(), it = item;
    if (reason.length < 5) return fail(w('short'));
    $('r-send').disabled = true;
    try {
      var j = await EP_API.call('ep_dispute_open', { tx_ref: it.ref, reason: reason });
      if (j && j.success) { $('r-form').hidden = true; EP_CORE.toast(w('sentOk'), 'ok'); }
      else fail((j && j.data && j.data.message) || w('failedSend'));
    } catch (e) { fail(w('failedSend')); }
    $('r-send').disabled = false;
  }
  function init() {
    $('r-close').addEventListener('click', close);
    $('receipt').addEventListener('click', function (e) { if (e.target === $('receipt')) close(); });
    document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && !$('receipt').hidden) close(); });
    $('r-share').addEventListener('click', share);
    $('r-print').addEventListener('click', function () { window.print(); });
    $('r-report').addEventListener('click', function () { $('r-form').hidden = false; $('r-report').hidden = true; $('r-reason').focus(); });
    $('r-form').addEventListener('submit', report);
  }
  return { init: init, open: open };
})();
