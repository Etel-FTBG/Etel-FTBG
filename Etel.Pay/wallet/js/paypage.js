/* ETEL Pay: the page a payment link opens. Who and how much, then the PIN sheet.
   The payment is the same server call as before. Server words are written with textContent. */
(function () {
  'use strict';
  var WORDS = {
    en: { payT: 'Payment', paySub: 'Pay with ETEL Pay', off: 'No internet. Check your connection.', amountEtb: 'Amount (ETB)', payNow: 'Pay now', guest: 'Sign in to ETEL Pay to pay this.', signIn: 'Sign in to pay', deadT: 'This link does not work', dead: 'It is wrong, ended or already used.', home: 'Home',
          confirm: 'Confirm payment', enterPin: 'Enter your wallet PIN', pay: 'Pay', paid: 'Paid', ok: 'Done', history: 'See history', to: 'To', amount: 'Amount', forw: 'For', from: 'From', balance: 'Balance', notEnough: 'Not enough balance.', failed: 'Payment failed.', unsure: 'We could not confirm this payment. Check History before you try again.', ref: 'Reference' },
    am: { payT: 'ክፍያ', paySub: 'በETEL Pay ይክፈሉ', off: 'ኢንተርኔት የለም። ግንኙነትዎን ያረጋግጡ።', amountEtb: 'መጠን (ብር)', payNow: 'አሁን ክፈል', guest: 'ይህን ለመክፈል ወደ ETEL Pay ይግቡ።', signIn: 'ገብተው ይክፈሉ', deadT: 'ይህ ሊንክ አይሰራም', dead: 'ተሳስቷል፣ አብቅቷል ወይም ጥቅም ላይ ውሏል።', home: 'መነሻ',
          confirm: 'ክፍያውን ያረጋግጡ', enterPin: 'የዋሌት ፒንዎን ያስገቡ', pay: 'ክፈል', paid: 'ተከፍሏል', ok: 'ጨርስ', history: 'ታሪክ ይመልከቱ', to: 'ለ', amount: 'መጠን', forw: 'ምክንያት', from: 'ከ', balance: 'ቀሪ ሂሳብ', notEnough: 'በቂ ቀሪ ሂሳብ የለም።', failed: 'ክፍያው አልተሳካም።', unsure: 'ክፍያውን ማረጋገጥ አልቻልንም። እንደገና ከመሞከርዎ በፊት ታሪክዎን ይመልከቱ።', ref: 'ማጣቀሻ' }
  };
  var lang = 'en', link = null, code = '', balance = null;
  function $(id) { return document.getElementById(id); }
  function w(k) { return WORDS[lang][k]; }
  function money(n) { return Number(n || 0).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 }); }
  function mask(p) { var m = String(p || '').match(/^(\+251)(\d{2})\d+(\d{4})$/); return m ? m[1] + ' ' + m[2] + ' *** ' + m[3] : String(p || ''); }
  function amount() {
    if (link && link.amount) return Number(link.amount);
    var v = $('pay-input').value.replace(/,/g, '.').trim();
    return /^\d+(\.\d{0,2})?$/.test(v) ? parseFloat(v) : 0;
  }
  function show(which) { ['loading', 'body', 'error'].forEach(function (s) { $('pay-' + s).hidden = s !== which; }); }
  function refresh() {
    var a = amount(), over = balance !== null && a > Number(balance);
    $('pay-err').textContent = over ? w('notEnough') : ''; $('pay-err').hidden = !over;
    $('pay-go').disabled = !(a >= 1 && !over);
  }
  function render() {
    var r = link.recipient || {}, name = r.name || mask(r.phone);
    $('pay-name').textContent = name; $('pay-phone').textContent = mask(r.phone);
    $('pay-av').textContent = String(name).trim().charAt(0).toUpperCase() || 'E';
    $('pay-lbl').textContent = link.label || ''; $('pay-note').textContent = link.note || '';
    if (link.amount) { $('pay-amt').textContent = 'ETB ' + money(link.amount); $('pay-amt').hidden = false; } else $('pay-open').hidden = false;
    if (EP_CORE.loadSaved()) {
      $('signed').hidden = false;
      $('pay-from').textContent = w('from') + ': ' + mask(EP_CORE.getPhone());
      EP_API.getBalance().then(function (j) {
        if (j && j.success && j.data) { balance = j.data.etb != null ? j.data.etb : j.data.balance_etb; $('pay-from').textContent = w('from') + ': ' + mask(EP_CORE.getPhone()) + ' · ' + w('balance') + ' ETB ' + money(balance); refresh(); }
      }).catch(function () { /* the server checks the balance */ });
    } else $('guest').hidden = false;
    refresh(); show('body');
  }
  function pay() {
    var a = amount();
    if (a < 1) return;
    var to = $('pay-name').textContent;
    PinSheet.open({
      rows: [[w('to'), to], [w('forw'), link.label || ''], [w('amount'), 'ETB ' + money(a)]],
      sum: 'ETB ' + money(a),
      pay: function (pin) { return EP_API.call('ep_paylink_pay', { code: code, amount: a, pin: pin }); },
      done: function (d) { $('paid-amt').textContent = 'ETB ' + money(d.amount || a); $('paid-ref').textContent = w('ref') + ' ' + (d.ref || ''); $('paid').hidden = false; },
      failed: w('failed'), unsure: w('unsure')
    });
  }
  function signal() { $('off').hidden = navigator.onLine !== false; }
  EP_CORE.onReady(async function () {
    EP_CORE.loadSaved();
    lang = EP_CORE.getLang() === 'am' ? 'am' : 'en';
    var els = document.querySelectorAll('[data-w]');
    for (var i = 0; i < els.length; i++) els[i].textContent = w(els[i].getAttribute('data-w'));
    signal();
    var parts = window.location.pathname.split('/');
    code = new URLSearchParams(window.location.search).get('code') || parts[parts.length - 1];
    $('pay-input').addEventListener('input', refresh);
    $('pay-go').addEventListener('click', pay);
    $('guest-signin').addEventListener('click', function () {
      try { sessionStorage.setItem('ep_return', 'pay.html?code=' + code); } catch (e) { /* they can open the link again */ }
      EP_CORE.nav('login');
    });
    window.addEventListener('online', signal);
    window.addEventListener('offline', signal);
    window.addEventListener('load', function () { var b = $('etel-apps-btn'); if (b) $('hd-apps').appendChild(b); });
    if (!/^[a-z0-9]{6,32}$/i.test(code)) { show('error'); return; }
    try {
      var j = await EP_API.call('ep_paylink_info', { code: code });
      if (!j || !j.success || !j.data) { show('error'); return; }
      link = j.data; render();
    } catch (e) { show('error'); }
  });
})();
