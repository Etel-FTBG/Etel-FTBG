/* ETEL Pay Sign in page: English / Amharic words, phone (or Etel Code) + password, no-signal note.
   "Continue with Etel-ID" (the gold button) is js/pay-sso.js. The server calls are the same as before. */
(function () {
  'use strict';
  var WORDS = {
    en: { tag: 'Your money for every ETEL service', sso: 'Continue with Etel-ID', or: 'or', phone: 'Phone number or Etel Code', pin: 'Etel-ID password',
          signin: 'Sign in', create: 'No account? Create your Etel-ID', pinNote: 'PIN for every payment', help: 'Help', off: 'No internet. Check your connection.',
          empty: 'Enter your phone number or Etel Code, and your password.', failed: 'Etel-ID could not check you. Try again.', broken: 'Something went wrong. Try again.',
          cancel: 'Sign-in cancelled.', again: 'Please sign in again.' },
    am: { tag: 'ለሁሉም ETEL አገልግሎት ገንዘብዎ', sso: 'በEtel-ID ይቀጥሉ', or: 'ወይም', phone: 'ስልክ ቁጥር ወይም Etel Code', pin: 'የEtel-ID የይለፍ ቃል',
          signin: 'ግባ', create: 'መለያ የለዎትም? Etel-ID ይፍጠሩ', pinNote: 'ለእያንዳንዱ ክፍያ PIN', help: 'እገዛ', off: 'ኢንተርኔት የለም። ግንኙነትዎን ያረጋግጡ።',
          empty: 'ስልክ ቁጥር ወይም Etel Code እና የይለፍ ቃል ያስገቡ።', failed: 'Etel-ID ማረጋገጥ አልተሳካም። እንደገና ይሞክሩ።', broken: 'የሆነ ችግር ተፈጥሯል። እንደገና ይሞክሩ።',
          cancel: 'መግባቱ ተሰርዟል።', again: 'እባክዎ እንደገና ይግቡ።' }
  };
  var lang = 'en', busy = false;
  function $(id) { return document.getElementById(id); }
  function w() { return WORDS[lang]; }

  function applyLang(l) {
    lang = l === 'am' ? 'am' : 'en';
    var els = document.querySelectorAll('[data-w]');
    for (var i = 0; i < els.length; i++) els[i].textContent = w()[els[i].getAttribute('data-w')];
    $('ep-lang-btn').textContent = lang === 'am' ? 'EN' : 'አማ';
  }
  function clearErr() { $('l-err').hidden = true; $('l-err').textContent = ''; }
  window.showErr = function (msg) { $('l-err').textContent = msg; $('l-err').hidden = false; };   // js/pay-sso.js uses this too

  function normalizePhone(p) {
    p = p.replace(/\s+/g, '');
    if (/^09/.test(p)) return '+251' + p.slice(1);
    if (/^2519/.test(p)) return '+' + p;
    return p;
  }

  function setBusy(on) {
    busy = on;
    var b = $('etelid-btn-hero');
    b.disabled = on;
    $('si-spin').hidden = !on;
  }

  async function signIn() {
    if (busy) return;
    var phone = $('l-phone').value.trim(), pin = $('l-pin').value.trim();
    clearErr();
    if (!phone || !pin) { window.showErr(w().empty); return; }
    phone = normalizePhone(phone);
    setBusy(true);
    try {
      var body = { phone: phone, pin: pin };
      var j = await EP_API.call('ep_login_etelid', body);
      while (j && !j.success && j.data && j.data.requires_2fa && window.Etel2FA) {
        var code = await window.Etel2FA.ask(j.data.message);
        if (!code) { j = { success: false, data: { message: w().cancel } }; break; }
        body.totp_code = code;
        j = await EP_API.call('ep_login_etelid', body);
      }
      if (j && j.success && j.data && j.data.token) {
        EP_CORE.saveToken(j.data.token, phone);
        EP_CORE.nav('wallet');
        return;
      }
      window.showErr((j && j.data && j.data.message) || w().failed);
    } catch (e) {
      window.showErr(w().broken);
    }
    setBusy(false);
  }

  function signal() { $('si-off').hidden = navigator.onLine !== false; }
  function statusBar() {   // the phone's top bar matches the navy top of this page
    var m = document.querySelector('meta[name="theme-color"]');
    if (m) m.setAttribute('content', '#061230');
  }

  $('si-form').addEventListener('submit', function (e) { e.preventDefault(); signIn(); });
  $('l-eye').addEventListener('click', function () {
    var p = $('l-pin'), show = p.type === 'password';
    p.type = show ? 'text' : 'password';
    this.setAttribute('aria-pressed', show ? 'true' : 'false');
  });
  $('create-btn').addEventListener('click', function () { window.open('https://ethelmarket.com/EtelId/', '_blank'); });
  $('ep-lang-btn').addEventListener('click', function () {
    applyLang(lang === 'en' ? 'am' : 'en');
    try { EP_CORE.setLang(lang); } catch (e) { /* not remembered */ }
  });
  window.addEventListener('online', signal);
  window.addEventListener('offline', signal);
  window.addEventListener('etelpay:theme', statusBar);
  statusBar(); signal();
  window.addEventListener('load', function () {   // the shared ETEL apps button sits in the top bar, never over the page
    var b = $('etel-apps-btn');
    if (b) $('si-apps').appendChild(b);
  });

  EP_CORE.onReady(function () {
    EP_CORE.registerSW();
    if (EP_CORE.redirectIfLoggedIn('wallet')) return;
    var saved = 'en';
    try { saved = EP_CORE.getLang() || 'en'; } catch (e) { /* default */ }
    applyLang(saved);
    if (EP_API.wasEnded()) window.showErr(w().again);
  });
})();
