/* ETEL Pay Home: balance card, recent payments, ETEL services. It only reads; no money is moved here.
   Every word from the server is written with textContent, never as HTML. */
(function () {
  'use strict';
  var HIDE = 'etelpay_hidebal';
  var WORDS = {
    en: { wallet: '· Wallet', yours: 'Your balance', send: 'Send', receive: 'Receive', topup: 'Top up', pay: 'Pay', services: 'Pay ETEL services', recent: 'Recent', all: 'See all', help: 'Help',
          home: 'Home', history: 'History', scan: 'Scan', me: 'Me', hello: 'Hello', off: 'No internet. Check your connection.', balErr: 'Could not load your balance.', txErr: 'Could not load your payments.', retry: 'Try again',
          empty: 'No payments yet. Your sends and receipts will show here.', pinOn: 'PIN on', pinOff: 'Set your PIN', verified: 'Verified', level: 'Level', checking: 'Check pending', notVer: 'Not verified',
          received: 'Received', sent: 'Sent', added: 'Money added', debit: 'Taken by admin', refund: 'Refund', payment: 'Payment', pending: 'Pending', reversed: 'Reversed', failed: 'Failed',
          today: 'Today', yesterday: 'Yesterday', hide: 'Hide balance', show: 'Show balance' },
    am: { wallet: '· ዋሌት', yours: 'ቀሪ ሂሳብ', send: 'ላክ', receive: 'ተቀበል', topup: 'ሙላ', pay: 'ክፈል', services: 'የETEL አገልግሎቶችን ይክፈሉ', recent: 'የቅርብ ጊዜ', all: 'ሁሉንም', help: 'እገዛ',
          home: 'መነሻ', history: 'ታሪክ', scan: 'ስካን', me: 'እኔ', hello: 'ሰላም', off: 'ኢንተርኔት የለም። ግንኙነትዎን ያረጋግጡ።', balErr: 'ቀሪ ሂሳብዎ አልተጫነም።', txErr: 'ክፍያዎችዎ አልተጫኑም።', retry: 'እንደገና ይሞክሩ',
          empty: 'እስካሁን ክፍያ የለም። የላኩትና የተቀበሉት እዚህ ይታያል።', pinOn: 'ፒን በርቷል', pinOff: 'ፒንዎን ያዘጋጁ', verified: 'የተረጋገጠ', level: 'ደረጃ', checking: 'በማረጋገጥ ላይ', notVer: 'አልተረጋገጠም',
          received: 'የተቀበሉት', sent: 'የላኩት', added: 'ገንዘብ ተጨምሯል', debit: 'በአስተዳዳሪ የተወሰደ', refund: 'ተመላሽ', payment: 'ክፍያ', pending: 'በመጠባበቅ ላይ', reversed: 'ተመልሷል', failed: 'አልተሳካም',
          today: 'ዛሬ', yesterday: 'ትናንት', hide: 'ቀሪ ሂሳብ ደብቅ', show: 'ቀሪ ሂሳብ አሳይ' }
  };
  var lang = 'en', balance = null, usd = 0, hidden = false;
  function $(id) { return document.getElementById(id); }
  function w(k) { return WORDS[lang][k]; }
  function icon(n) {
    var s = document.createElementNS('http://www.w3.org/2000/svg', 'svg'), u = document.createElementNS('http://www.w3.org/2000/svg', 'use');
    s.setAttribute('class', 'ic'); s.setAttribute('aria-hidden', 'true'); u.setAttribute('href', 'img/etel-icons.svg#i-' + n); s.appendChild(u); return s;
  }
  function el(tag, cls, text) { var e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; }
  function money(n) { return Number(n || 0).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 }); }
  function maskPhone(p) {
    var m = String(p || '').replace(/\s+/g, '').match(/^(\+251)(\d{2})\d+(\d{4})$/);
    return m ? m[1] + ' ' + m[2] + ' *** ' + m[3] : String(p || '');
  }
  function when(s) {
    var d = new Date(String(s || '').replace(' ', 'T'));
    if (isNaN(d.getTime())) return '';
    var day = new Date(d.getFullYear(), d.getMonth(), d.getDate()), now = new Date();
    var diff = Math.round((new Date(now.getFullYear(), now.getMonth(), now.getDate()) - day) / 86400000);
    var time = ('0' + d.getHours()).slice(-2) + ':' + ('0' + d.getMinutes()).slice(-2);
    if (diff === 0) return w('today') + ' ' + time;
    if (diff === 1) return w('yesterday') + ' ' + time;
    return d.toLocaleDateString('en-GB', { day: 'numeric', month: 'short' }) + ' ' + time;
  }

  /* ---- balance ---- */
  function drawLines() {   // the fine wavy lines of the Etel-ID card
    var svg = $('bal-lines');
    for (var k = 0; k < 13; k++) {
      var d = 'M0 ' + (16 + k * 14);
      for (var x = 0; x <= 358; x += 6) d += ' L' + x + ' ' + (16 + k * 14 + Math.sin(x / 24 + k * 0.6) * 7 + Math.sin(x / 10 + k) * 2).toFixed(1);
      var p = document.createElementNS('http://www.w3.org/2000/svg', 'path'); p.setAttribute('d', d); svg.appendChild(p);
    }
  }
  function paintBalance() {
    var eye = $('bal-eye');
    eye.setAttribute('aria-pressed', hidden ? 'true' : 'false');
    eye.setAttribute('aria-label', hidden ? w('show') : w('hide'));
    if (balance === null) return;
    var amt = $('bal-amt'), t = hidden ? '••••••' : money(balance);
    amt.textContent = t;
    amt.className = t.length > 14 ? 'xl' : (t.length > 10 ? 'long' : '');
    $('bal-usd').hidden = !(usd > 0) || hidden;
    $('bal-usd').textContent = hidden ? '' : money(usd) + ' USD';
  }
  function chip(id, ok, text, iconName, href) {
    var c = $(id);
    c.textContent = ''; c.appendChild(icon(iconName)); c.appendChild(document.createTextNode(text));
    c.className = 'chip ' + (ok ? 'ok' : 'warn'); c.setAttribute('href', href); c.hidden = false;
  }
  var level = 0, kyc = '';
  function paintVerify() {
    if (!kyc) return;
    if (kyc === 'verified') chip('chip-ver', true, w('verified') + (level > 0 ? ' · ' + w('level') + ' ' + level : ''), 'check', 'kyc');
    else chip('chip-ver', false, kyc === 'pending' ? w('checking') : w('notVer'), 'alert', 'kyc');
  }
  async function loadBalance() {
    try {
      var j = await EP_API.getBalance();
      if (!j || !j.success || !j.data) throw new Error('no balance');
      balance = j.data.etb != null ? j.data.etb : j.data.balance_etb;
      usd = Number(j.data.usd || j.data.balance_usd || 0);
      kyc = j.data.kyc_status || '';
      $('bal-err').hidden = true;
      $('bal-phone').textContent = maskPhone(j.data.phone || EP_CORE.getPhone());
      paintBalance(); paintVerify();
    } catch (e) {
      $('bal-err').hidden = false;
      if (balance === null) $('bal-amt').textContent = '—';
    }
  }
  async function loadStatus() {   // PIN set? verify level. An older server does not know this: then no PIN chip.
    try {
      var j = await EP_API.call('ep_home_status');
      if (!j || !j.success || !j.data) return;
      level = j.data.level || 0;
      chip('chip-pin', !!j.data.has_pin, j.data.has_pin ? w('pinOn') : w('pinOff'), j.data.has_pin ? 'shield' : 'lock', 'safety.html');
      paintVerify();
    } catch (e) { /* no chip */ }
  }

  /* ---- recent payments ---- */
  function row(tx) {
    var inn = EP_CORE.txDirection(tx) === 'in', state = tx.status === 'pending' || tx.status === 'reversed' || tx.status === 'failed' ? tx.status : '';
    var who = inn ? tx.sender_name || tx.sender_phone : tx.receiver_name || tx.receiver_phone;
    var kind = tx.type === 'deposit' || (inn && !tx.sender_ep_id) ? w('added') : tx.type === 'withdraw' ? w('debit') : tx.type === 'refund' ? w('refund') : inn ? w('received') : tx.type === 'payment' ? w('payment') : w('sent');
    var a = el('a', 'tx'); a.href = 'history';
    var dot = el('span', 'ti ' + (state ? 'wait' : inn ? 'in' : 'out')); dot.appendChild(icon(state === 'pending' ? 'clock' : inn ? 'down-right' : 'up-right'));
    var mid = el('span', 'tm'); var name = el('b', '', who || kind); name.setAttribute('data-no-i18n', '1');
    mid.appendChild(name); mid.appendChild(el('span', '', (who ? kind + ' · ' : '') + when(tx.created_at)));
    var right = el('span', 'ta' + (inn && !state ? ' in' : '') + (state === 'reversed' || state === 'failed' ? ' off' : ''));
    var amount = el('b', '', (state ? '' : inn ? '+' : '−') + money(tx.amount)); amount.setAttribute('data-no-i18n', '1');
    right.appendChild(amount); right.appendChild(el('span', '', state ? w(state) : tx.currency || 'ETB'));
    a.appendChild(dot); a.appendChild(mid); a.appendChild(right);
    return a;
  }
  async function loadRecent() {
    var box = $('tx-list');
    try {
      var j = await EP_API.getHistory(5, 0);
      if (!j || !j.success) throw new Error('no history');
      var list = (j.data && (j.data.transactions || j.data)) || [];
      box.textContent = ''; box.hidden = false; $('tx-err').hidden = true;
      if (!list.length) { box.appendChild(el('p', 'empty', w('empty'))); return; }
      for (var i = 0; i < list.length && i < 5; i++) box.appendChild(row(list[i]));
    } catch (e) {
      box.hidden = true; $('tx-err').hidden = false;
    }
  }

  /* ---- the person ---- */
  async function loadProfile() {
    try {
      var j = await EP_API.getProfile();
      if (!j || !j.success || !j.data) return;
      var first = String(j.data.full_name || '').trim().split(/\s+/)[0];
      if (first) $('greet-name').textContent = w('hello') + (lang === 'am' ? '፣ ' : ', ') + first;
      var url = String(j.data.avatar_url || '');
      if (/^(https:\/\/|\/)/.test(url)) { var img = el('img'); img.alt = ''; img.src = url; var av = $('avatar-btn'); av.textContent = ''; av.appendChild(img); }
    } catch (e) { /* the plain greeting stays */ }
  }

  function words() {
    var els = document.querySelectorAll('[data-w]');
    for (var i = 0; i < els.length; i++) els[i].textContent = w(els[i].getAttribute('data-w'));
    $('greet-name').textContent = w('hello');
  }
  function signal() { $('off').hidden = navigator.onLine !== false; }
  function serviceLinks() {   // on the etel.et names the short addresses are used, like the ETEL apps button
    if (/(^|\.)etel\.et$/i.test(location.hostname)) {
      var map = { delivery: 'https://delivery.etel.et/delivery/customer.html', madeya: 'https://gas.etel.et/', gebeya: 'https://shop.etel.et/' };
      var links = document.querySelectorAll('#svc a');
      for (var i = 0; i < links.length; i++) { var u = map[links[i].getAttribute('data-app')]; if (u) links[i].href = u; }
    }
  }

  EP_CORE.onReady(function () {
    EP_CORE.registerSW();
    if (!EP_CORE.requireAuth()) return;
    try {   // a person who signed in to pay a link goes back to it, once
      var back = sessionStorage.getItem('ep_return');
      sessionStorage.removeItem('ep_return');
      if (back && /^pay\.html\?code=[a-z0-9]{6,32}$/i.test(back)) { location.replace(back); return; }
    } catch (e) { /* stay on Home */ }
    lang = EP_CORE.getLang() === 'am' ? 'am' : 'en';
    try { hidden = localStorage.getItem(HIDE) === '1'; } catch (e) { /* shown */ }
    words(); drawLines(); serviceLinks(); signal(); paintBalance();
    $('bal-phone').textContent = maskPhone(EP_CORE.getPhone());
    $('bal-eye').addEventListener('click', function () {
      hidden = !hidden;
      try { localStorage.setItem(HIDE, hidden ? '1' : '0'); } catch (e) { /* not remembered */ }
      paintBalance();
    });
    $('bal-retry').addEventListener('click', loadBalance);
    $('tx-retry').addEventListener('click', loadRecent);
    window.addEventListener('online', function () { signal(); loadBalance(); loadRecent(); });
    window.addEventListener('offline', signal);
    window.addEventListener('load', function () {
      var b = $('etel-apps-btn');   // the shared ETEL apps button sits in the header, never over the page
      if (b) $('hd-apps').appendChild(b);
      /* pay.etel.et front door: the wallet home shows the short address */
      try { if (location.hostname === 'pay.etel.et' && /^\/wallet\/?$/.test(location.pathname)) history.replaceState(null, '', '/' + location.search + location.hash); } catch (e) { /* keep */ }
    });
    loadBalance().then(loadStatus);
    loadRecent();
    loadProfile();
    setInterval(loadBalance, 30000);
  });
})();
