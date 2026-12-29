/* ETEL Pay History: this month's money in and out, filters, payments grouped by day, receipt on tap.
   It only reads. Server words are written with textContent, never as HTML. */
(function () {
  'use strict';
  var WORDS = {
    en: { title: 'History', off: 'No internet. Check your connection.', in: 'Money in', out: 'Money out', all: 'All', fin: 'In', fout: 'Out', pendingF: 'Pending', search: 'Search name, phone or note',
          listErr: 'Could not load your payments.', retry: 'Try again', more: 'Show more', none: 'No payments yet. Your sends and receipts will show here.', nothing: 'Nothing found.',
          home: 'Home', scan: 'Scan', me: 'Me', today: 'Today', yesterday: 'Yesterday',
          received: 'Received', sent: 'Sent', added: 'Money added', debit: 'Taken by admin', refund: 'Refund', payment: 'Payment', fee: 'Fee', topup: 'Top up', waiting: 'Waiting for check',
          pending: 'Pending', reversed: 'Reversed', failed: 'Failed', done: 'Done',
          receipt: 'Receipt', share: 'Share', print: 'Print / PDF', report: 'Report a problem', what: 'What happened?', send: 'Send report', short: 'Please write a few words about the problem.',
          sentOk: 'Report sent. We will review it within 48 hours.', failedSend: 'Could not send the report.', copied: 'Receipt copied',
          you: 'You', type: 'Type', from: 'From', to: 'To', date: 'Date', ref: 'Reference', noteL: 'Note', service: 'Service' },
    am: { title: 'ታሪክ', off: 'ኢንተርኔት የለም። ግንኙነትዎን ያረጋግጡ።', in: 'የገባ ገንዘብ', out: 'የወጣ ገንዘብ', all: 'ሁሉም', fin: 'ገቢ', fout: 'ወጪ', pendingF: 'በመጠባበቅ ላይ', search: 'ስም፣ ስልክ ወይም ማስታወሻ ይፈልጉ',
          listErr: 'ክፍያዎችዎ አልተጫኑም።', retry: 'እንደገና ይሞክሩ', more: 'ተጨማሪ አሳይ', none: 'እስካሁን ክፍያ የለም። የላኩትና የተቀበሉት እዚህ ይታያል።', nothing: 'ምንም አልተገኘም።',
          home: 'መነሻ', scan: 'ስካን', me: 'እኔ', today: 'ዛሬ', yesterday: 'ትናንት',
          received: 'የተቀበሉት', sent: 'የላኩት', added: 'ገንዘብ ተጨምሯል', debit: 'በአስተዳዳሪ የተወሰደ', refund: 'ተመላሽ', payment: 'ክፍያ', fee: 'የአገልግሎት ክፍያ', topup: 'ሒሳብ መሙላት', waiting: 'ማረጋገጫ በመጠበቅ ላይ',
          pending: 'በመጠባበቅ ላይ', reversed: 'ተመልሷል', failed: 'አልተሳካም', done: 'ተጠናቋል',
          receipt: 'ደረሰኝ', share: 'አጋራ', print: 'አትም / PDF', report: 'ችግር ያሳውቁ', what: 'ምን ተፈጠረ?', send: 'ሪፖርት ላክ', short: 'እባክዎ ስለ ችግሩ ጥቂት ቃላት ይጻፉ።',
          sentOk: 'ሪፖርቱ ተልኳል። በ48 ሰዓት ውስጥ እናየዋለን።', failedSend: 'ሪፖርቱ አልተላከም።', copied: 'ደረሰኙ ተቀድቷል',
          you: 'እርስዎ', type: 'ዓይነት', from: 'ከ', to: 'ወደ', date: 'ቀን', ref: 'ማጣቀሻ', noteL: 'ማስታወሻ', service: 'አገልግሎት' }
  };
  var PARTNERS = { gebeya: 'ETEL Gebeya', etelgebeya: 'ETEL Gebeya', delivery: 'ETEL Delivery & Ride' };
  var PAGE = 100, MAX_PAGES = 20, STEP = 30;
  var lang = 'en', txs = [], waiting = [], more = false, ready = false, filter = 'all', query = '', shown = STEP, busy = false;
  function $(id) { return document.getElementById(id); }
  function w(k) { return WORDS[lang][k]; }
  function el(tag, cls, text) { var e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; }
  function icon(n) {
    var s = document.createElementNS('http://www.w3.org/2000/svg', 'svg'), u = document.createElementNS('http://www.w3.org/2000/svg', 'use');
    s.setAttribute('class', 'ic'); s.setAttribute('aria-hidden', 'true'); u.setAttribute('href', 'img/etel-icons.svg#i-' + n); s.appendChild(u); return s;
  }
  function money(n) { return Number(n || 0).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 }); }
  function two(n) { return (n < 10 ? '0' : '') + n; }
  function dayKey(d) { return d.getFullYear() + '-' + two(d.getMonth() + 1) + '-' + two(d.getDate()); }
  function locale() { return lang === 'am' ? 'am-ET' : 'en-GB'; }
  function when(s) { var d = new Date(String(s || '').replace(' ', 'T')); return isNaN(d.getTime()) ? null : d; }

  /* one server row (a payment, or a top-up still being checked) in the shape the page draws */
  function item(tx) {
    var inn = tx.type === 'receive' || tx.type === 'deposit' || tx.type === 'refund';
    var state = tx.status === 'pending' || tx.status === 'reversed' || tx.status === 'failed' ? tx.status : '';
    var added = tx.type === 'deposit' || (inn && !tx.sender_ep_id);   // the server marks every row you received as "receive"
    var refund = tx.type === 'refund' || /^Refund: /.test(tx.note || '');
    var kind = added ? w('added') : refund ? w('refund') : tx.type === 'withdraw' ? w('debit') : tx.type === 'fee' ? w('fee') : inn ? w('received') : tx.type === 'payment' ? w('payment') : w('sent');
    var d = when(tx.created_at);
    return { inn: inn, state: state, kind: kind, d: d, at: tx.created_at || '',
      who: added ? '' : (inn ? tx.sender_name || tx.sender_phone : tx.receiver_name || tx.receiver_phone) || '',
      phone: added ? '' : (inn ? (tx.sender_name ? tx.sender_phone : '') : (tx.receiver_name ? tx.receiver_phone : '')) || '',
      amount: tx.amount, money: money(tx.amount), currency: tx.currency || 'ETB', ref: tx.tx_ref || '', note: tx.note || '',
      partner: PARTNERS[String(tx.partner || '').toLowerCase()] || '', topup: false, canReport: !!tx.tx_ref && !refund, sub: '' };
  }
  function topupItem(r) {
    return { inn: true, state: 'pending', kind: w('topup'), d: when(r.created_at), at: r.created_at || '', who: '', phone: '', amount: r.amount, money: money(r.amount), currency: 'ETB',
      ref: r.ref || '', note: '', partner: '', topup: true, canReport: false, sub: w('waiting') };
  }
  function everything() {
    return txs.map(item).concat(waiting.map(topupItem)).sort(function (a, b) { return a.at < b.at ? 1 : a.at > b.at ? -1 : 0; });
  }
  function matches(it) {
    if (filter === 'in' && !(it.inn && !it.state)) return false;
    if (filter === 'out' && !(!it.inn && !it.state)) return false;
    if (filter === 'pending' && it.state !== 'pending') return false;
    return !query || [it.who, it.phone, it.note, it.ref, it.kind].join(' ').toLowerCase().indexOf(query) >= 0;
  }

  function dayLabel(d) {
    if (!d) return '';
    var now = new Date(), y = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 1);
    if (dayKey(d) === dayKey(now)) return w('today');
    if (dayKey(d) === dayKey(y)) return w('yesterday');
    var o = { day: 'numeric', month: 'short' }; if (d.getFullYear() !== now.getFullYear()) o.year = 'numeric';
    return d.toLocaleDateString(locale(), o);
  }
  function row(it) {
    var b = el('button', 'tx'); b.type = 'button';
    var dot = el('span', 'ti ' + (it.state ? 'wait' : it.inn ? 'in' : 'out')); dot.appendChild(icon(it.state === 'pending' ? 'clock' : it.inn ? 'down-right' : 'up-right'));
    var time = it.d ? two(it.d.getHours()) + ':' + two(it.d.getMinutes()) : '';
    var mid = el('span', 'tm'), name = el('b', '', it.who || it.kind); name.setAttribute('data-no-i18n', '1');
    mid.appendChild(name); mid.appendChild(el('span', '', [it.sub || (it.who ? it.kind : ''), time].filter(Boolean).join(' · ')));
    var right = el('span', 'ta' + (it.state === 'pending' ? ' wait' : it.state ? ' off' : it.inn ? ' in' : ''));
    var amt = el('b', '', (it.state ? '' : it.inn ? '+' : '−') + it.money); amt.setAttribute('data-no-i18n', '1');
    right.appendChild(amt); right.appendChild(el('span', '', it.state ? w(it.state) : it.currency));
    b.appendChild(dot); b.appendChild(mid); b.appendChild(right);
    b.addEventListener('click', function () {
      it.fullDate = it.d ? it.d.toLocaleDateString(locale(), { day: 'numeric', month: 'short', year: 'numeric' }) + ' ' + time : '';
      EPReceipt.open(it, w);
    });
    return b;
  }
  function paintSums() {
    var month = dayKey(new Date()).slice(0, 7), oldest = txs.length ? String(txs[txs.length - 1].created_at || '').slice(0, 7) : '';
    var complete = ready && (!more || oldest < month);   // never show a total that leaves payments out
    var inn = 0, out = 0;
    txs.forEach(function (tx) {
      var it = item(tx);
      if (it.state || it.currency !== 'ETB' || String(it.at).slice(0, 7) !== month) return;
      if (it.inn) inn += Number(it.amount) || 0; else out += Number(it.amount) || 0;
    });
    $('sum-in').textContent = complete ? '+' + money(inn) : '—';
    $('sum-out').textContent = complete ? '−' + money(out) : '—';
  }
  function paint() {
    if (!ready) return;
    var all = everything(), list = all.filter(matches), box = $('list'), card = null, last = null;
    var n = all.filter(function (i) { return i.state === 'pending'; }).length;
    $('f-pending').textContent = w('pendingF') + (n ? ' (' + n + ')' : '');
    box.textContent = '';
    if (!list.length) box.appendChild(el('p', 'empty', all.length ? w('nothing') : w('none')));
    list.slice(0, shown).forEach(function (it) {
      var key = it.d ? dayKey(it.d) : '';
      if (key !== last) { last = key; box.appendChild(el('h2', 'day', dayLabel(it.d))); card = el('div', 'card'); box.appendChild(card); }
      card.appendChild(row(it));
    });
    $('more').hidden = !(list.length > shown || more);
    paintSums();
  }

  async function page() {
    var j = await EP_API.getHistory(PAGE, txs.length);
    if (!j || !j.success) throw new Error('no history');
    var got = (j.data && (j.data.transactions || j.data)) || [];
    txs = txs.concat(got); more = got.length === PAGE;
  }
  async function load() {
    if (busy) return; busy = true;
    $('list-err').hidden = true;
    try {
      txs = []; more = false;
      var month = dayKey(new Date()).slice(0, 7), pages = 0;
      do { await page(); pages++; } while (more && pages < MAX_PAGES && String(txs[txs.length - 1].created_at || '').slice(0, 7) >= month);
      try { var t = await EP_API.call('ep_my_topups'); waiting = ((t && t.data && t.data.requests) || []).filter(function (r) { return r.status === 'processing'; }); }
      catch (e) { waiting = []; }
      ready = true; paint();
    } catch (e) {
      ready = false; $('list').textContent = ''; $('list-err').hidden = false; $('more').hidden = true; paintSums();
    }
    busy = false;
  }
  async function showMore() {
    if (busy) return; busy = true; $('more').disabled = true;
    shown += STEP;
    try { if (more && everything().filter(matches).length < shown) await page(); paint(); }
    catch (e) { EP_CORE.toast(w('listErr'), 'err'); }
    $('more').disabled = false; busy = false;
  }

  function setFilter(f) {
    filter = f; shown = STEP;
    ['all', 'in', 'out', 'pending'].forEach(function (k) { var b = $('f-' + k); b.className = k === f ? 'on' : ''; b.setAttribute('aria-pressed', k === f ? 'true' : 'false'); });
    paint();
  }
  function words() {
    var els = document.querySelectorAll('[data-w]');
    for (var i = 0; i < els.length; i++) els[i].textContent = w(els[i].getAttribute('data-w'));
    $('month').textContent = new Date().toLocaleDateString(locale(), { month: 'long', year: 'numeric' });
    $('search').placeholder = w('search'); $('f-pending').textContent = w('pendingF');
  }
  function signal() { $('off').hidden = navigator.onLine !== false; }

  EP_CORE.onReady(function () {
    EP_CORE.registerSW();
    if (!EP_CORE.requireAuth()) return;
    lang = EP_CORE.getLang() === 'am' ? 'am' : 'en';
    words(); signal(); EPReceipt.init();
    ['all', 'in', 'out', 'pending'].forEach(function (k) { $('f-' + k).addEventListener('click', function () { setFilter(k); }); });
    $('search-btn').addEventListener('click', function () {
      var box = $('search-box'); box.hidden = !box.hidden; this.setAttribute('aria-expanded', box.hidden ? 'false' : 'true');
      if (box.hidden) { $('search').value = ''; query = ''; paint(); } else $('search').focus();
    });
    $('search').addEventListener('input', function () { query = this.value.trim().toLowerCase(); shown = STEP; paint(); });
    $('more').addEventListener('click', showMore);
    $('retry').addEventListener('click', load);
    window.addEventListener('online', function () { signal(); load(); });
    window.addEventListener('offline', signal);
    window.addEventListener('load', function () { var b = $('etel-apps-btn'); if (b) $('hd-apps').appendChild(b); });
    load();
  });
})();
