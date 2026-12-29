/* ETEL Pay Send: who, how much, confirm with PIN, receipt.
   The money call is the same as before (EP_API.send) and runs only when Pay is pressed with a PIN.
   Every word from the server is written with textContent, never as HTML. */
(function () {
  'use strict';
  var WORDS = {
    en: { title: 'Send money', off: 'No internet. Check your connection.', to: 'Phone number or Etel Code', check: 'Check', change: 'Change', amount: 'Amount', fee: 'Fee', note: 'Note (optional)',
          next: 'Continue', confirm: 'Confirm payment', toShort: 'To', noteShort: 'Note', total: 'Total', fromShort: 'From', enterPin: 'Enter your wallet PIN', pay: 'Pay',
          makePin: 'Create your wallet PIN first', idPass: 'Your Etel-ID password', newPin: 'New 4-digit PIN', repeat: 'Repeat the PIN', savePin: 'Save PIN', sent: 'Sent', time: 'Time', ref: 'Reference',
          share: 'Share receipt', ok: 'Done', history: 'See history', home: 'Home', histNav: 'History', scan: 'Scan', me: 'Me',
          fromId: 'Name from Etel-ID', fromWallet: 'Name from the wallet', code: 'Etel Code', noName: 'Name not checked', notFound: 'Not found.',
          notEnough: 'Not enough balance.', min: 'The smallest amount is 1 ETB.', unsure: 'We could not confirm this payment. Check History before you try again.',
          pinSaved: 'PIN saved. Now enter it to pay.', pinDiff: 'The two PINs are not the same.', fill: 'Fill all three boxes. The PIN is 4 digits.', failed: 'Payment failed.', copied: 'Copied', receipt: 'ETEL Pay receipt' },
    am: { title: 'ገንዘብ ላክ', off: 'ኢንተርኔት የለም። ግንኙነትዎን ያረጋግጡ።', to: 'ስልክ ቁጥር ወይም Etel Code', check: 'አረጋግጥ', change: 'ቀይር', amount: 'መጠን', fee: 'ክፍያ', note: 'ማስታወሻ (አማራጭ)',
          next: 'ቀጥል', confirm: 'ክፍያውን ያረጋግጡ', toShort: 'ለ', noteShort: 'ማስታወሻ', total: 'ጠቅላላ', fromShort: 'ከ', enterPin: 'የዋሌት ፒንዎን ያስገቡ', pay: 'ክፈል',
          makePin: 'መጀመሪያ የዋሌት ፒን ይፍጠሩ', idPass: 'የEtel-ID የይለፍ ቃል', newPin: 'አዲስ 4 አሃዝ ፒን', repeat: 'ፒኑን ይድገሙ', savePin: 'ፒን አስቀምጥ', sent: 'ተልኳል', time: 'ጊዜ', ref: 'ማጣቀሻ',
          share: 'ደረሰኝ አጋራ', ok: 'ጨርስ', history: 'ታሪክ ይመልከቱ', home: 'መነሻ', histNav: 'ታሪክ', scan: 'ስካን', me: 'እኔ',
          fromId: 'ስም ከEtel-ID', fromWallet: 'ስም ከዋሌቱ', code: 'Etel Code', noName: 'ስሙ አልተረጋገጠም', notFound: 'አልተገኘም።',
          notEnough: 'በቂ ቀሪ ሂሳብ የለም።', min: 'ዝቅተኛው መጠን 1 ብር ነው።', unsure: 'ክፍያውን ማረጋገጥ አልቻልንም። እንደገና ከመሞከርዎ በፊት ታሪክዎን ይመልከቱ።',
          pinSaved: 'ፒን ተቀምጧል። ለመክፈል ያስገቡት።', pinDiff: 'ሁለቱ ፒኖች አይመሳሰሉም።', fill: 'ሶስቱንም ሳጥኖች ይሙሉ። ፒኑ 4 አሃዝ ነው።', failed: 'ክፍያው አልተሳካም።', copied: 'ተቀድቷል', receipt: 'የETEL Pay ደረሰኝ' }
  };
  var lang = 'en', who = null, raw = '', pin = '', balance = null, hasPin = null, fee = null, sending = false, looking = 0, last = null;
  function $(id) { return document.getElementById(id); }
  function w(k) { return WORDS[lang][k]; }
  function money(n) { return Number(n || 0).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 }); }
  function amount() { return parseFloat(raw) || 0; }
  function say(id, msg) { $(id).textContent = msg || ''; $(id).hidden = !msg; }
  function hidden() { try { return localStorage.getItem('etelpay_hidebal') === '1'; } catch (e) { return false; } }
  function fromText() { return 'ETEL Pay' + (balance === null ? '' : ' · ETB ' + (hidden() ? '••••••' : money(balance))); }
  function isCode(v) { return /^[eE][A-Za-z0-9 _-]{3,14}$/.test(v); }

  /* ---- who ---- */
  function forget() { who = null; looking++; $('who').hidden = true; say('to-err', ''); refresh(); }
  async function lookup() {
    var v = $('to').value.trim();
    forget();
    if (!v) { $('to').focus(); return; }
    var turn = looking;
    $('to-check').disabled = true;
    try {
      var j = await EP_API.call('ep_resolve_recipient', { identifier: v });
      if (turn !== looking) return;                                   // the number was changed while we asked
      if (!j || !j.success || !j.data) { say('to-err', (j && j.data && j.data.message) || w('notFound')); return; }
      var d = j.data, code = d.kind === 'code';
      var name = d.name || v;
      // send exactly what the server checked (the normalised number), or the code
      who = { value: code ? v.toUpperCase() : d.phone || v.replace(/\s+/g, ''), name: name, code: code ? (d.code || v.toUpperCase()) : '' };
      $('who-name').textContent = name;
      $('who-sub').textContent = code ? w('code') + ' ' + who.code : !d.name ? w('noName') : (d.phone || v) + ' · ' + (d.source === 'etelid' ? w('fromId') : w('fromWallet'));
      $('who-av').textContent = d.name ? d.name.trim().split(/\s+/).map(function (p) { return p.charAt(0); }).slice(0, 2).join('').toUpperCase() : '?';
      $('who').hidden = false;
      $('recent').hidden = true;
    } catch (e) { if (turn === looking) say('to-err', w('off')); }
    finally { $('to-check').disabled = false; refresh(); }
  }
  async function recent() {
    try {
      var j = await EP_API.getHistory(20, 0), list = (j && j.success && j.data && j.data.transactions) || [], seen = {}, n = 0;
      list.forEach(function (t) {
        if (n >= 4 || t.type !== 'send' || !t.receiver_phone || seen[t.receiver_phone]) return;
        seen[t.receiver_phone] = 1; n++;
        var b = document.createElement('button');
        b.type = 'button'; b.textContent = t.receiver_name || t.receiver_phone;
        b.addEventListener('click', function () { $('to').value = t.receiver_phone; lookup(); });
        $('recent').appendChild(b);
      });
    } catch (e) { /* no quick names */ }
  }

  /* ---- how much ---- */
  function key(k) {
    if (k === 'del') raw = raw.slice(0, -1);
    else if (k === '.') { if (raw.indexOf('.') < 0) raw = raw ? raw + '.' : '0.'; }
    else if (/^\d$/.test(k) && !/\.\d\d$/.test(raw) && raw.replace('.', '').length < 9) raw = raw === '0' ? k : raw + k;
    refresh();
  }
  function refresh() {
    var a = amount(), over = balance !== null && a > Number(balance), small = raw !== '' && a > 0 && a < 1;
    $('amt').textContent = raw || '0';
    say('amt-err', over ? w('notEnough') : small ? w('min') : '');
    $('go').disabled = !(who && a >= 1 && !over);
    $('go-amt').textContent = a >= 1 ? ' · ETB ' + money(a) : '';
  }

  /* ---- confirm with PIN ---- */
  function dots() {
    var box = $('pin-dots');
    while (box.children.length < Math.max(4, pin.length)) box.appendChild(document.createElement('i'));
    while (box.children.length > Math.max(4, pin.length)) box.removeChild(box.lastChild);
    for (var i = 0; i < box.children.length; i++) box.children[i].className = i < pin.length ? 'f' : '';
    $('pay').disabled = sending || pin.length < 4;
  }
  function pinKey(k) {
    if (sending) return;
    if (k === 'del') pin = pin.slice(0, -1); else if (/^\d$/.test(k) && pin.length < 6) pin += k;
    say('pin-err', ''); dots();
  }
  function open() {
    if ($('go').disabled) return;
    var a = 'ETB ' + money(amount()), note = $('note').value.trim();
    $('c-to').textContent = who.name + (who.code ? ' (' + who.code + ')' : who.name === who.value ? '' : ' · ' + who.value);
    $('c-amt').textContent = a; $('c-total').textContent = a; $('pay-amt').textContent = ' ' + a;
    $('c-fee-row').hidden = fee !== 0;
    $('c-note').textContent = note; $('c-note-row').hidden = !note;
    $('c-from').textContent = fromText();
    $('pinpart').hidden = hasPin === false; $('newpin').hidden = hasPin !== false;
    pin = ''; say('pin-err', ''); dots();
    $('sheet').hidden = false;
    var box = $('sheet').firstElementChild; box.tabIndex = -1; box.focus();   // so a computer keyboard types the PIN
  }
  function close() { if (sending) return; pin = ''; $('sheet').hidden = true; }
  function busy(on) { sending = on; $('pay-spin').hidden = !on; $('sheet-x').disabled = on; dots(); }

  async function send() {
    if (sending || pin.length < 4 || !who) return;
    var entered = pin, note = $('note').value.trim(), a = amount();
    say('pin-err', ''); busy(true);
    try {
      var j = await EP_API.send(who.value, a, 'ETB', note, entered);
      if (j && j.success && j.data) { busy(false); receipt(j.data, a, note); return; }
      pin = ''; busy(false);
      if (j && j.data && j.data.code === 'pin_not_set') { hasPin = false; $('pinpart').hidden = true; $('newpin').hidden = false; return; }
      say('pin-err', (j && j.data && j.data.message) || w('failed'));
    } catch (e) {
      pin = ''; busy(false);
      say('pin-err', w('unsure'));                                     // the money may have moved: never retry by itself
    }
  }

  async function savePin(e) {
    e.preventDefault();
    var pass = $('np-pass').value, one = $('np-1').value, two = $('np-2').value;
    say('np-err', '');
    if (!pass || !/^\d{4}$/.test(one)) { say('np-err', w('fill')); return; }
    if (one !== two) { say('np-err', w('pinDiff')); return; }
    $('np-save').disabled = true;
    try {
      var r = await EP_API.setWalletPin(pass, one, two);
      while (r && !r.success && r.data && r.data.requires_2fa && window.Etel2FA) {
        var code = await window.Etel2FA.ask(r.data.message);
        if (!code) break;
        r = await EP_API.setWalletPin(pass, one, two, code);
      }
      if (r && r.success) {
        hasPin = true; $('np-pass').value = $('np-1').value = $('np-2').value = '';
        $('newpin').hidden = true; $('pinpart').hidden = false; say('pin-err', w('pinSaved'));
      } else say('np-err', (r && r.data && r.data.message) || w('failed'));
    } catch (x) { say('np-err', w('off')); }
    $('np-save').disabled = false;
  }

  /* ---- receipt ---- */
  function receipt(d, a, note) {
    var now = new Date(), z = function (n) { return ('0' + n).slice(-2); };
    var time = now.getDate() + ' ' + ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'][now.getMonth()] + ' ' + now.getFullYear() + ' ' + z(now.getHours()) + ':' + z(now.getMinutes());
    last = { amount: 'ETB ' + money(d.amount != null ? d.amount : a), to: d.receiver_name || who.name, ref: d.tx_ref || '', time: time, note: note };
    $('rc-amt').textContent = last.amount; $('rc-to').textContent = last.to; $('rc-ref').textContent = last.ref; $('rc-time').textContent = time;
    $('rc-note').textContent = note; $('rc-note-row').hidden = !note;
    pin = ''; $('sheet').hidden = true; $('receipt').hidden = false;
    who = null; raw = '';                                              // nothing left to send twice
    refresh();
  }
  async function share() {
    var text = [w('receipt'), last.amount, w('toShort') + ': ' + last.to, last.time, w('ref') + ': ' + last.ref].join('\n');
    try {
      if (navigator.share) { await navigator.share({ title: w('receipt'), text: text }); return; }
      await navigator.clipboard.writeText(text);
      $('rc-share-t').textContent = w('copied');
    } catch (e) { /* the person closed the share box */ }
  }

  function words() {
    var els = document.querySelectorAll('[data-w]');
    for (var i = 0; i < els.length; i++) els[i].textContent = w(els[i].getAttribute('data-w'));
  }
  async function load() {
    try {
      var j = await EP_API.getBalance();
      if (j && j.success && j.data) { balance = j.data.etb != null ? j.data.etb : j.data.balance_etb; $('from').textContent = fromText(); refresh(); }
    } catch (e) { /* the server still checks the balance */ }
    try {
      var s = await EP_API.call('ep_home_status');
      if (s && s.success && s.data) { hasPin = s.data.has_pin !== false; fee = s.data.fee != null ? Number(s.data.fee) : null; $('fee').hidden = fee !== 0; }
    } catch (e) { /* older server */ }
  }
  function signal() { $('off').hidden = navigator.onLine !== false; }

  EP_CORE.onReady(function () {
    EP_CORE.registerSW();
    if (!EP_CORE.requireAuth()) return;
    lang = EP_CORE.getLang() === 'am' ? 'am' : 'en';
    words(); signal(); refresh();
    $('to').addEventListener('input', function () { forget(); $('recent').hidden = false; });
    $('to').addEventListener('keydown', function (e) { if (e.key === 'Enter') { e.preventDefault(); lookup(); this.blur(); } });
    $('to-check').addEventListener('click', lookup);
    $('who-change').addEventListener('click', function () { $('to').value = ''; forget(); $('recent').hidden = false; $('to').focus(); });
    $('pad').addEventListener('click', function (e) { var b = e.target.closest('button'); if (b) key(b.getAttribute('data-k')); });
    document.querySelector('.quick').addEventListener('click', function (e) { var b = e.target.closest('button'); if (b) { raw = b.getAttribute('data-q'); refresh(); } });
    $('go').addEventListener('click', open);
    $('sheet-x').addEventListener('click', close);
    $('pinpad').addEventListener('click', function (e) { var b = e.target.closest('button'); if (b) pinKey(b.getAttribute('data-k')); });
    $('pay').addEventListener('click', send);
    $('newpin').addEventListener('submit', savePin);
    $('rc-share').addEventListener('click', share);
    document.addEventListener('keydown', function (e) {                // a computer keyboard works like the keypads
      if (e.target.closest && e.target.closest('input, button, a')) return;
      var k = e.key === 'Backspace' ? 'del' : e.key;
      if (!$('receipt').hidden) return;
      if (!$('sheet').hidden) { if (k === 'Escape') close(); else if (k === 'Enter') send(); else if (!$('pinpart').hidden) pinKey(k); }
      else if (k === 'Enter') open(); else if (/^(\d|\.|del)$/.test(k)) key(k);
    });
    window.addEventListener('online', signal);
    window.addEventListener('offline', signal);
    window.addEventListener('load', function () { var b = $('etel-apps-btn'); if (b) $('hd-apps').appendChild(b); });
    load(); recent();
    var to = new URLSearchParams(location.search).get('to');
    if (to) { $('to').value = to; lookup(); }
  });
})();
