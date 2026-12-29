/* ETEL Pay Limits and safety: verify level, today's total against the daily limit, wallet PIN, this phone,
   Report a problem. It moves no money. Server words are written with textContent, never as HTML. */
(function () {
  'use strict';
  var WORDS = {
    en: { title: 'Limits and safety', sub: 'Keep your money safe', off: 'No internet. Check your connection.', level: 'Verify level', notVer: 'Not verified', verify: 'Verify with Etel-ID',
          sent: 'Sent today: ETB', limit: 'Daily limit: ETB', left: 'Left today: ETB', noLimit: 'No daily limit is set.', loadErr: 'Could not load your limits.', retry: 'Try again',
          pinT: 'Wallet PIN', pinS: 'Asked for every payment', on: 'On', setPin: 'Set it now', twoT: 'Two-step sign-in', twoS: 'You turn it on in your Etel-ID', phoneT: 'This phone', phoneS: 'You are signed in here', signOut: 'Sign out',
          oldPin: 'Your PIN now', idPass: 'Your Etel-ID password', newPin: 'New 4-digit PIN', repPin: 'Repeat the new PIN', codeL: '6-digit code from your Etel-ID', savePin: 'Save PIN',
          changeHint: 'After you change it, every phone is signed out. Sign in again.', fill: 'Fill every box. The new PIN is 4 digits.', differ: 'The two new PINs are not the same.', failed: 'It did not work. Try again.',
          changed: 'PIN changed. Sign in again.', saved: 'PIN saved.',
          repT: 'Report a problem', repS: 'Wrong payment, lost phone, or fraud', wrongT: 'A payment is wrong', wrongS: 'Open it in History, then tap Report a problem', lostT: 'I lost my phone', lostS: 'Lock it out of your wallet',
          lostHow: 'Sign in on another phone and change your PIN. Every phone is signed out and the old PIN stops working. If you think your Etel-ID password is known, change it in Etel-ID too.', changePin: 'Change my PIN',
          otherT: 'Fraud or something else', otherS: 'Contact ETEL help', home: 'Home', histNav: 'History', scan: 'Scan', me: 'Me' },
    am: { title: 'ገደብና ደህንነት', sub: 'ገንዘብዎን በደህና ያስቀምጡ', off: 'ኢንተርኔት የለም። ግንኙነትዎን ያረጋግጡ።', level: 'የማረጋገጫ ደረጃ', notVer: 'አልተረጋገጠም', verify: 'በEtel-ID ያረጋግጡ',
          sent: 'ዛሬ የተላከ፦ ብር', limit: 'የቀን ገደብ፦ ብር', left: 'ዛሬ የቀረ፦ ብር', noLimit: 'የቀን ገደብ አልተቀመጠም።', loadErr: 'ገደብዎ አልተጫነም።', retry: 'እንደገና ይሞክሩ',
          pinT: 'የዋሌት ፒን', pinS: 'ለእያንዳንዱ ክፍያ ይጠየቃል', on: 'በርቷል', setPin: 'አሁን ያዘጋጁ', twoT: 'ባለ ሁለት ደረጃ መግቢያ', twoS: 'በEtel-ID ውስጥ ያበሩታል', phoneT: 'ይህ ስልክ', phoneS: 'እዚህ ገብተዋል', signOut: 'ውጣ',
          oldPin: 'አሁን ያለው ፒንዎ', idPass: 'የEtel-ID የይለፍ ቃልዎ', newPin: 'አዲስ ባለ 4 አሃዝ ፒን', repPin: 'አዲሱን ፒን ይድገሙ', codeL: 'ከEtel-ID የመጣ ባለ 6 አሃዝ ኮድ', savePin: 'ፒን አስቀምጥ',
          changeHint: 'ከቀየሩ በኋላ ሁሉም ስልኮች ይወጣሉ። እንደገና ይግቡ።', fill: 'ሁሉንም ሳጥኖች ይሙሉ። አዲሱ ፒን 4 አሃዝ ነው።', differ: 'ሁለቱ አዲስ ፒኖች አይመሳሰሉም።', failed: 'አልተሳካም። እንደገና ይሞክሩ።',
          changed: 'ፒን ተቀይሯል። እንደገና ይግቡ።', saved: 'ፒን ተቀምጧል።',
          repT: 'ችግር ያሳውቁ', repS: 'የተሳሳተ ክፍያ፣ የጠፋ ስልክ ወይም ማጭበርበር', wrongT: 'ክፍያ ተሳስቷል', wrongS: 'በታሪክ ውስጥ ይክፈቱት፣ ከዚያ ችግር ያሳውቁ የሚለውን ይንኩ', lostT: 'ስልኬ ጠፍቷል', lostS: 'ከዋሌትዎ ያስወጡት',
          lostHow: 'በሌላ ስልክ ገብተው ፒንዎን ይቀይሩ። ሁሉም ስልኮች ይወጣሉ፤ የድሮው ፒን አይሰራም። የEtel-ID የይለፍ ቃልዎ ታውቋል ብለው ካሰቡ በEtel-ID ውስጥም ይቀይሩት።', changePin: 'ፒኔን ቀይር',
          otherT: 'ማጭበርበር ወይም ሌላ', otherS: 'የETEL እገዛን ያግኙ', home: 'መነሻ', histNav: 'ታሪክ', scan: 'ስካን', me: 'እኔ' }
  };
  var lang = 'en', hasPin = null, sending = false;
  function $(id) { return document.getElementById(id); }
  function w(k) { return WORDS[lang][k]; }
  function money(n) { return Number(n || 0).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 }); }
  function say(msg) { $('pin-err').textContent = msg || ''; $('pin-err').hidden = !msg; }

  function paintLimit(d) {
    var level = Number(d.level || 0);
    $('level').textContent = level > 0 ? w('level') + ' ' + level : w('notVer');
    $('verify').hidden = level > 0; $('verify').textContent = w('verify');
    var limit = d.daily_limit, sent = d.sent_today;
    if (limit == null || sent == null) return;   // an older server: show no numbers
    $('sent').textContent = w('sent') + ' ' + money(sent);
    if (!(limit > 0)) { $('limit').textContent = w('noLimit'); $('bar').hidden = true; return; }
    var pct = Math.min(100, Math.round(sent / limit * 100));
    $('bar').hidden = false; $('bar').firstElementChild.style.width = pct + '%'; $('bar').setAttribute('aria-valuenow', String(pct));
    $('limit').textContent = w('limit') + ' ' + money(limit) + ' · ' + w('left') + ' ' + money(Math.max(0, limit - sent));
  }
  function paintPin() {
    var s = $('pin-state');
    s.hidden = false; s.textContent = hasPin ? w('on') : w('setPin'); s.className = 'st ' + (hasPin ? 'on' : 'warn');
    $('pin-row').disabled = false;
    var els = $('pin-form').querySelectorAll('[data-for]');
    for (var i = 0; i < els.length; i++) els[i].hidden = els[i].getAttribute('data-for') !== (hasPin ? 'change' : 'set');
  }
  async function load() {
    $('load-err').hidden = true;
    try {
      var j = await EP_API.call('ep_home_status');
      if (!j || !j.success || !j.data) throw new Error('no status');
      hasPin = !!j.data.has_pin; paintLimit(j.data); paintPin();
    } catch (e) { $('load-err').hidden = false; $('level').textContent = ''; }
  }

  function openPin(open) {
    $('pin-form').hidden = !open; $('pin-row').setAttribute('aria-expanded', open ? 'true' : 'false');
    ['old-pin', 'id-pass', 'new-pin', 'rep-pin', 'code'].forEach(function (id) { $(id).value = ''; });
    $('code-box').hidden = true; say('');
    if (open) { $(hasPin ? 'old-pin' : 'id-pass').focus(); $('pin-form').scrollIntoView({ block: 'nearest' }); }
  }
  async function savePin(ev) {
    ev.preventDefault();
    if (sending || hasPin === null) return;
    var first = hasPin ? $('old-pin').value : $('id-pass').value, nw = $('new-pin').value, again = $('rep-pin').value;
    if (!first || !/^\d{4}$/.test(nw)) return say(w('fill'));
    if (nw !== again) return say(w('differ'));
    sending = true; $('pin-go').disabled = true; say('');
    try {
      var j = hasPin ? await EP_API.call('ep_change_pin', { old_pin: first, new_pin: nw, confirm_pin: again })
        : await EP_API.setWalletPin(first, nw, again, $('code').value.trim());
      if (j && j.success) {
        if (hasPin) {   // the server signed every phone out, this one too
          EP_CORE.toast(w('changed'), 'ok'); EP_CORE.clearToken();
          setTimeout(function () { EP_CORE.nav('login'); }, 1200); return;
        }
        hasPin = true; openPin(false); paintPin(); EP_CORE.toast(w('saved'), 'ok');
      } else {
        if (j && j.data && j.data.requires_2fa) { $('code-box').hidden = false; $('code').focus(); }
        say((j && j.data && j.data.message) || w('failed'));
      }
    } catch (e) { say(w('failed')); }
    sending = false; $('pin-go').disabled = false;
  }

  function report(open) { $('report').hidden = !open; $('lost').hidden = true; $('lost-btn').setAttribute('aria-expanded', 'false'); if (open) $('rep-close').focus(); }
  async function signOut() {
    $('signout').disabled = true;
    try { await EP_API.logout(); } catch (e) { /* this phone forgets the sign-in anyway */ }
    EP_CORE.signOut();
  }
  function words() {
    var els = document.querySelectorAll('[data-w]');
    for (var i = 0; i < els.length; i++) els[i].textContent = w(els[i].getAttribute('data-w'));
  }
  function signal() { $('off').hidden = navigator.onLine !== false; }

  EP_CORE.onReady(function () {
    EP_CORE.registerSW();
    if (!EP_CORE.requireAuth()) return;
    lang = EP_CORE.getLang() === 'am' ? 'am' : 'en';
    words(); signal();
    $('pin-row').addEventListener('click', function () { openPin($('pin-form').hidden); });
    $('pin-form').addEventListener('submit', savePin);
    $('signout').addEventListener('click', signOut);
    $('report-row').addEventListener('click', function () { report(true); });
    $('rep-close').addEventListener('click', function () { report(false); });
    $('report').addEventListener('click', function (e) { if (e.target === $('report')) report(false); });
    document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && !$('report').hidden) report(false); });
    $('lost-btn').addEventListener('click', function () { var show = $('lost').hidden; $('lost').hidden = !show; this.setAttribute('aria-expanded', show ? 'true' : 'false'); });
    $('lost-pin').addEventListener('click', function () { report(false); if (hasPin !== null) openPin(true); });
    $('retry').addEventListener('click', load);
    window.addEventListener('online', function () { signal(); load(); });
    window.addEventListener('offline', signal);
    window.addEventListener('load', function () {
      var b = $('etel-apps-btn'); if (b) $('hd-apps').appendChild(b);
      if (/^(.*\.)?etel\.et$/i.test(location.hostname)) $('other').href = 'https://delivery.etel.et/delivery/help/?app=pay';
    });
    load();
  });
})();
