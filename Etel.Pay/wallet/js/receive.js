/* ETEL Pay Receive and Scan. The codes are made by the same server calls as before; paying a code too.
   Server words are written with textContent, never as HTML. */
(function () {
  'use strict';
  var WORDS = {
    en: { title: 'Receive money', sub: 'Show this QR or share your link', off: 'No internet. Check your connection.', receive: 'Receive', scanPay: 'Scan and pay', hint: 'Show this to the person paying you.', qrErr: 'Could not make your QR code.', retry: 'Try again',
          ask: 'Ask for an amount', askOff: 'Back to my QR', amountEtb: 'Amount (ETB)', forWhat: 'What is it for? (optional)', makeQr: 'Make the QR', askHint: 'This code works for 1 hour.', bad: 'Enter an amount.',
          shareLink: 'Share link', savePic: 'Save picture', links: 'Payment links', shareText: 'Send me money with ETEL Pay', copied: 'Link copied',
          scanHelp: 'Paste the payment code you received.', token: 'Payment code', scanAmount: 'Amount (ETB), if the code has none', next: 'Continue', needToken: 'Paste a payment code.',
          confirm: 'Confirm payment', enterPin: 'Enter your wallet PIN', pay: 'Pay', paid: 'Paid', ok: 'Done', history: 'See history', amount: 'Amount', code: 'Code', fromCode: 'Set by the code', failed: 'Payment failed.', unsure: 'We could not confirm this payment. Check History before you try again.',
          home: 'Home', histNav: 'History', scan: 'Scan', me: 'Me' },
    am: { title: 'ገንዘብ ተቀበል', sub: 'ይህን QR ያሳዩ ወይም ሊንክዎን ያጋሩ', off: 'ኢንተርኔት የለም። ግንኙነትዎን ያረጋግጡ።', receive: 'ተቀበል', scanPay: 'ስካን አድርገው ይክፈሉ', hint: 'ይህን ለሚከፍልዎ ሰው ያሳዩ።', qrErr: 'QR ኮድዎን ማዘጋጀት አልተቻለም።', retry: 'እንደገና ይሞክሩ',
          ask: 'መጠን ይጠይቁ', askOff: 'ወደ የኔ QR', amountEtb: 'መጠን (ብር)', forWhat: 'ለምንድነው? (አማራጭ)', makeQr: 'QR አዘጋጅ', askHint: 'ይህ ኮድ ለ1 ሰዓት ይሰራል።', bad: 'መጠን ያስገቡ።',
          shareLink: 'ሊንክ አጋራ', savePic: 'ምስል አስቀምጥ', links: 'የክፍያ ሊንኮች', shareText: 'በETEL Pay ገንዘብ ላኩልኝ', copied: 'ሊንኩ ተቀድቷል',
          scanHelp: 'የተቀበሉትን የክፍያ ኮድ ይለጥፉ።', token: 'የክፍያ ኮድ', scanAmount: 'መጠን (ብር)፣ ኮዱ ከሌለው', next: 'ቀጥል', needToken: 'የክፍያ ኮድ ይለጥፉ።',
          confirm: 'ክፍያውን ያረጋግጡ', enterPin: 'የዋሌት ፒንዎን ያስገቡ', pay: 'ክፈል', paid: 'ተከፍሏል', ok: 'ጨርስ', history: 'ታሪክ ይመልከቱ', amount: 'መጠን', code: 'ኮድ', fromCode: 'በኮዱ የተወሰነ', failed: 'ክፍያው አልተሳካም።', unsure: 'ክፍያውን ማረጋገጥ አልቻልንም። እንደገና ከመሞከርዎ በፊት ታሪክዎን ይመልከቱ።',
          home: 'መነሻ', histNav: 'ታሪክ', scan: 'ስካን', me: 'እኔ' }
  };
  var lang = 'en', mine = null, shown = null, name = '', asking = false;
  function $(id) { return document.getElementById(id); }
  function w(k) { return WORDS[lang][k]; }
  function money(n) { return Number(n || 0).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 }); }
  function num(v) { v = String(v).replace(/,/g, '.').trim(); return /^\d+(\.\d{0,2})?$/.test(v) ? parseFloat(v) : 0; }
  function say(id, msg) { var e = $(id); e.textContent = msg || ''; e.hidden = !msg; }
  function mask(p) { var m = String(p || '').match(/^(\+251)(\d{2})\d+(\d{4})$/); return m ? m[1] + ' ' + m[2] + ' *** ' + m[3] : String(p || ''); }
  function myLink() { return EP_CONFIG.BASE + 'send.html?to=' + encodeURIComponent(EP_CORE.getPhone()); }

  function draw(data, amount) {
    var box = $('qr-box'); box.textContent = '';
    new QRCode(box, { text: data, width: 440, height: 440, colorDark: '#061230', colorLight: '#ffffff', correctLevel: QRCode.CorrectLevel.H });
    $('qr-badge').hidden = false;
    shown = { data: data, amount: amount || 0 };
    $('qr-amount').textContent = amount ? 'ETB ' + money(amount) : ''; $('qr-amount').hidden = !amount;
    $('qr-hint').textContent = amount ? w('askHint') : w('hint');
  }
  async function myQr() {
    $('qr-err').hidden = true;
    try {
      if (!mine) {
        var j = await EP_API.qrGenerate('static');
        if (!j || !j.success) throw new Error('no code');
        mine = j.data.qr_data || 'etel-pay://pay?token=' + j.data.token;
      }
      draw(mine);
    } catch (e) { $('qr-box').textContent = ''; $('qr-badge').hidden = true; shown = null; $('qr-err').hidden = false; }
  }
  function ask(on) {
    asking = on;
    $('ask').hidden = !on; $('ask-t').textContent = on ? w('askOff') : w('ask');
    if (!on) myQr();
  }
  async function askQr(e) {
    e.preventDefault();
    var a = num($('ask-amount').value), label = $('ask-label').value.trim();
    say('ask-err', a >= 1 ? '' : w('bad'));
    if (a < 1) return;
    $('ask-go').disabled = true;
    try {
      var j = await EP_API.qrGenerate('dynamic', a, 'ETB', label);
      if (j && j.success) { draw(j.data.qr_data || 'etel-pay://pay?token=' + j.data.token, a); $('qr-box').scrollIntoView({ block: 'center' }); }
      else say('ask-err', (j && j.data && j.data.message) || w('qrErr'));
    } catch (x) { say('ask-err', w('qrErr')); }
    $('ask-go').disabled = false;
  }
  async function shareLink() {
    var url = myLink();
    try {
      if (navigator.share) await navigator.share({ title: 'ETEL Pay', text: w('shareText'), url: url });
      else { await navigator.clipboard.writeText(url); EP_CORE.toast(w('copied')); }
    } catch (e) { /* closed */ }
  }
  function savePicture() {
    var src = $('qr-box').querySelector('canvas');
    if (!src || !shown) return;
    var c = document.createElement('canvas'); c.width = 640; c.height = 860;
    var x = c.getContext('2d');
    x.fillStyle = '#ffffff'; x.fillRect(0, 0, 640, 860);
    x.fillStyle = '#061230'; x.textAlign = 'center';
    x.font = '700 40px Outfit, sans-serif'; x.fillText('ETEL Pay', 320, 70);
    x.drawImage(src, 100, 120, 440, 440);
    x.fillStyle = '#F6C22B'; x.fillRect(272, 292, 96, 96);
    x.fillStyle = '#061230'; x.font = '700 56px Outfit, sans-serif'; x.fillText('E', 320, 360);
    x.font = '700 34px Outfit, "Noto Sans Ethiopic", sans-serif'; x.fillText(name, 320, 640, 600);
    x.font = '400 28px Outfit, sans-serif'; x.fillText(mask(EP_CORE.getPhone()), 320, 690);
    if (shown.amount) { x.font = '700 52px Outfit, sans-serif'; x.fillText('ETB ' + money(shown.amount), 320, 780); }
    var a = document.createElement('a'); a.download = 'etel-pay-qr.png'; a.href = c.toDataURL('image/png'); document.body.appendChild(a); a.click(); a.remove();
  }

  function tab(scan) {
    $('tab-get').hidden = scan; $('tab-scan').hidden = !scan;
    $('tab-get-btn').className = scan ? '' : 'on'; $('tab-scan-btn').className = scan ? 'on' : '';
    if (!scan && !shown) myQr();
  }
  function next() {
    var v = $('scan-token').value.trim(), amt = num($('scan-amount').value), m = v.match(/token=([^&]+)/), preset = v.match(/amount=([\d.]+)/);
    var token = m ? decodeURIComponent(m[1]) : v;
    say('scan-err', token ? '' : w('needToken'));
    if (!token) return;
    var value = preset ? parseFloat(preset[1]) : amt;
    PinSheet.open({
      rows: [[w('code'), token.length > 14 ? token.slice(0, 6) + '…' + token.slice(-4) : token], [w('amount'), value ? 'ETB ' + money(value) : w('fromCode')]],
      sum: value ? 'ETB ' + money(value) : '',
      pay: function (pin) { return EP_API.qrProcess(token, amt || null, 'ETB', pin); },
      done: function (d) {
        $('paid-amt').textContent = 'ETB ' + money(d.amount || value); $('paid-ref').textContent = d.tx_ref || '';
        $('paid').hidden = false; $('scan-token').value = ''; $('scan-amount').value = '';
      },
      failed: w('failed'), unsure: w('unsure')
    });
  }
  async function me() {
    name = EP_CORE.getPhone();
    $('me-phone').textContent = mask(EP_CORE.getPhone());
    try {
      var j = await EP_API.getProfile();
      if (j && j.success && j.data) {
        if (j.data.full_name) name = j.data.full_name;
        var url = String(j.data.avatar_url || '');
        if (/^(https:\/\/|\/)/.test(url)) { var img = document.createElement('img'); img.alt = ''; img.src = url; $('me-av').textContent = ''; $('me-av').appendChild(img); }
      }
    } catch (e) { /* the number stands for the name */ }
    $('me-name').textContent = name;
    if (!$('me-av').firstChild) $('me-av').textContent = /^\+/.test(name) ? 'E' : name.trim().charAt(0).toUpperCase();
  }
  function signal() { $('off').hidden = navigator.onLine !== false; }

  EP_CORE.onReady(function () {
    EP_CORE.registerSW();
    if (!EP_CORE.requireAuth()) return;
    lang = EP_CORE.getLang() === 'am' ? 'am' : 'en';
    var els = document.querySelectorAll('[data-w]');
    for (var i = 0; i < els.length; i++) els[i].textContent = w(els[i].getAttribute('data-w'));
    signal(); me();
    $('tab-get-btn').addEventListener('click', function () { tab(false); });
    $('tab-scan-btn').addEventListener('click', function () { tab(true); });
    $('ask-btn').addEventListener('click', function () { ask(!asking); });
    $('ask').addEventListener('submit', askQr);
    $('qr-retry').addEventListener('click', myQr);
    $('share-link').addEventListener('click', shareLink);
    $('save-pic').addEventListener('click', savePicture);
    $('scan-go').addEventListener('click', next);
    window.addEventListener('online', signal);
    window.addEventListener('offline', signal);
    window.addEventListener('load', function () { var b = $('etel-apps-btn'); if (b) $('hd-apps').appendChild(b); });
    window.addEventListener('hashchange', function () { tab(location.hash === '#scan'); });
    tab(location.hash === '#scan');
  });
})();
