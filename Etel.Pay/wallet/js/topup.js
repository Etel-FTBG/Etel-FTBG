/* ETEL Pay Top up. The account numbers come only from the server (Admin > Settings); a way without one cannot be chosen.
   This page only asks and tells: an admin checks and adds the money. Server words are written with textContent. */
(function () {
  'use strict';
  var WORDS = {
    en: { title: 'Top up', sub: 'Add money to ETEL Pay', off: 'No internet. Check your connection.', amount: 'Amount', with: 'Pay with', tbSub: 'Send to the ETEL number, with your code', cbeSub: 'Send to the ETEL number, with your code',
          bank: 'Bank transfer', bankSub: 'To the ETEL bank account', staff: 'Cash to ETEL staff', staffSub: 'In person', chapaSub: 'Cards and apps, online', soon: 'Coming soon', notReady: 'Not ready yet',
          checked: 'ETEL checks every top-up. You see the result on Home.', next: 'Continue', how: 'How to pay', yourRef: 'Your code', copy: 'Copy', copied: 'Copied', oneHour: 'Pay and tap the button within 1 hour. Keep your receipt.',
          sent: 'I have sent the money', over: 'Start over', waiting: 'Waiting for ETEL to check', waitingSub: 'The money is added after an admin checks your payment.', ok: 'Done', history: 'See history',
          home: 'Home', histNav: 'History', scan: 'Scan', me: 'Me', min: 'The smallest top-up is 10 ETB.', failed: 'It did not work. Try again.',
          s_open_tb: 'Open telebirr and choose Send money.', s_open_cbe: 'Open CBE Birr and choose Send money.', s_open_bank: 'Transfer from your bank app or at a branch.', s_to: 'Send {a} to:', s_bank: 'Send {a} to this account:',
          s_holder: 'Name', s_code: 'Write your code (below) as the reason.', s_cash: 'Give {a} in cash to a member of ETEL staff.', s_tell: 'Tell them your code (below).', s_after: 'Then tap "I have sent the money".',
          done: 'Top-up complete', doneSub: 'Chapa confirmed your payment. The money is in your wallet.', chapaWait: 'Still waiting for Chapa. The money is added when it confirms.', chapaFail: 'The Chapa payment was not completed.' },
    am: { title: 'ሙላ', sub: 'ወደ ETEL Pay ገንዘብ ይጨምሩ', off: 'ኢንተርኔት የለም። ግንኙነትዎን ያረጋግጡ።', amount: 'መጠን', with: 'የመክፈያ መንገድ', tbSub: 'ወደ ETEL ቁጥር ከኮድዎ ጋር ይላኩ', cbeSub: 'ወደ ETEL ቁጥር ከኮድዎ ጋር ይላኩ',
          bank: 'የባንክ ዝውውር', bankSub: 'ወደ ETEL የባንክ ሂሳብ', staff: 'ጥሬ ገንዘብ ለETEL ሠራተኛ', staffSub: 'በአካል', chapaSub: 'በካርድ እና መተግበሪያ፣ በኢንተርኔት', soon: 'በቅርቡ', notReady: 'ገና አልተዘጋጀም',
          checked: 'ETEL እያንዳንዱን ሙሌት ያረጋግጣል። ውጤቱን በመነሻ ገጽ ያያሉ።', next: 'ቀጥል', how: 'እንዴት እንደሚከፍሉ', yourRef: 'የእርስዎ ኮድ', copy: 'ቅዳ', copied: 'ተቀድቷል', oneHour: 'በ1 ሰዓት ውስጥ ከፍለው ቁልፉን ይንኩ። ደረሰኝዎን ያስቀምጡ።',
          sent: 'ገንዘቡን ልኬያለሁ', over: 'እንደገና ጀምር', waiting: 'የETELን ማረጋገጫ በመጠበቅ ላይ', waitingSub: 'አስተዳዳሪ ክፍያዎን ካረጋገጠ በኋላ ገንዘቡ ይጨመራል።', ok: 'ጨርስ', history: 'ታሪክ ይመልከቱ',
          home: 'መነሻ', histNav: 'ታሪክ', scan: 'ስካን', me: 'እኔ', min: 'ዝቅተኛው ሙሌት 10 ብር ነው።', failed: 'አልተሳካም። እንደገና ይሞክሩ።',
          s_open_tb: 'ቴሌብርን ከፍተው ገንዘብ ላክን ይምረጡ።', s_open_cbe: 'CBE Birrን ከፍተው ገንዘብ ላክን ይምረጡ።', s_open_bank: 'ከባንክ መተግበሪያዎ ወይም በቅርንጫፍ ያስተላልፉ።', s_to: '{a} ወደዚህ ይላኩ፦', s_bank: '{a} ወደዚህ ሂሳብ ይላኩ፦',
          s_holder: 'ስም', s_code: 'ከታች ያለውን ኮድ እንደ ምክንያት ይጻፉ።', s_cash: '{a} ጥሬ ገንዘብ ለETEL ሠራተኛ ይስጡ።', s_tell: 'ከታች ያለውን ኮድ ይንገሯቸው።', s_after: 'ከዚያ "ገንዘቡን ልኬያለሁ" ይንኩ።',
          done: 'ሙሌቱ ተጠናቋል', doneSub: 'Chapa ክፍያዎን አረጋግጧል። ገንዘቡ ዋሌትዎ ውስጥ ነው።', chapaWait: 'Chapaን በመጠበቅ ላይ። ሲያረጋግጥ ገንዘቡ ይጨመራል።', chapaFail: 'የChapa ክፍያው አልተጠናቀቀም።' }
  };
  var IDS = ['telebirr', 'cbe', 'bank', 'etelpay', 'chapa'];
  var lang = 'en', method = 'etelpay', picked = false, acc = null, ref = '', busy = false;
  function $(id) { return document.getElementById(id); }
  function w(k) { return WORDS[lang][k]; }
  function money(n) { return Number(n || 0).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 }); }
  function amount() { var v = $('tu-amount').value.replace(/,/g, '.'); return /^\d+(\.\d{0,2})?$/.test(v) ? parseFloat(v) : 0; }
  function say(id, msg) { $(id).textContent = msg || ''; $(id).hidden = !msg; }
  function el(tag, cls, text) { var e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; }

  function refresh() {
    var a = amount();
    $('tu-btn').disabled = busy || a < 10;
    $('tu-btn-amt').textContent = a >= 10 ? ' · ETB ' + money(a) : '';
    say('choose-err', $('tu-amount').value && a < 10 ? w('min') : '');
    var q = document.querySelectorAll('.quick button');
    for (var i = 0; i < q.length; i++) q[i].className = Number(q[i].getAttribute('data-q')) === a ? 'on' : '';
  }
  function open(id) { return $('m-' + id).getAttribute('aria-disabled') !== 'true'; }
  function select(id) {
    if (!open(id)) return;
    method = id;
    IDS.forEach(function (x) {
      $('m-' + x).classList.toggle('active', x === id);
      $('m-' + x).setAttribute('aria-checked', x === id ? 'true' : 'false');
    });
  }
  function setOpen(id, on) { var e = $('m-' + id); if (on) e.removeAttribute('aria-disabled'); else e.setAttribute('aria-disabled', 'true'); }
  async function options() {
    try {
      var j = await EP_API.call('ep_topup_options');
      if (!j || !j.success || !j.data) return;
      acc = j.data.accounts || null;                       // an older server sends none: then only cash
      setOpen('telebirr', !!(acc && (acc.telebirr || acc.telebirr_online)));
      setOpen('cbe', !!(acc && acc.cbe));
      setOpen('bank', !!(acc && acc.bank_account && acc.bank_name));
      setOpen('chapa', !!j.data.chapa);
      $('chapa-badge').hidden = !!j.data.chapa;
      if (!picked) { var first = IDS.filter(open)[0]; if (first) select(first); }
    } catch (e) { /* cash stays */ }
    finally {
      ['telebirr', 'cbe', 'bank'].forEach(function (x) { if (!open(x)) $('m-' + x).querySelector('.way-t span').textContent = w('notReady'); });
    }
  }

  function copy(text, button) {
    var done = function () { button.textContent = w('copied'); };
    if (navigator.clipboard) navigator.clipboard.writeText(text).then(done, function () { EP_CORE.toast(text); }); else EP_CORE.toast(text);
  }
  function step(text, value, extra) {
    var li = el('li'), box = el('div');
    box.appendChild(el('span', '', text));
    if (value) {
      var row = el('div', 'acct'), b = el('b', '', value), c = el('button', '', w('copy'));
      b.setAttribute('data-no-i18n', '1'); c.type = 'button'; c.addEventListener('click', function () { copy(value, c); });
      row.appendChild(b); row.appendChild(c); box.appendChild(row);
    }
    if (extra) { var x = el('div', '', extra); x.setAttribute('data-no-i18n', '1'); box.appendChild(x); }
    li.appendChild(box); return li;
  }
  function steps(a) {
    var list = $('tu-steps'), sum = 'ETB ' + money(a), rows = [];
    list.textContent = '';
    if (method === 'etelpay') rows = [step(w('s_cash').replace('{a}', sum)), step(w('s_tell')), step(w('s_after'))];
    else if (method === 'bank') rows = [step(w('s_open_bank')), step(w('s_bank').replace('{a}', sum), acc.bank_account, acc.bank_name + (acc.bank_holder ? ' · ' + w('s_holder') + ': ' + acc.bank_holder : '')), step(w('s_code')), step(w('s_after'))];
    else rows = [step(w(method === 'cbe' ? 's_open_cbe' : 's_open_tb')), step(w('s_to').replace('{a}', sum), method === 'cbe' ? acc.cbe : acc.telebirr), step(w('s_code')), step(w('s_after'))];
    rows.forEach(function (r) { list.appendChild(r); });
  }

  async function start() {
    var a = amount();
    if (busy || a < 10 || !open(method)) return;
    busy = true; $('tu-spin').hidden = false; refresh();
    try {
      var j = await EP_API.call('ep_topup_initiate', { amount: a, method: method });
      if (!j || !j.success || !j.data) say('choose-err', (j && j.data && j.data.message) || w('failed'));
      else if (j.data.redirect_url) { window.location.href = j.data.redirect_url; return; }
      else if (method === 'telebirr' && !(acc && acc.telebirr)) say('choose-err', w('failed'));
      else {
        ref = j.data.ref;
        $('ref-text').textContent = ref;
        steps(a);
        $('step-choose').hidden = true; $('tu-instructions').hidden = false; window.scrollTo(0, 0);
      }
    } catch (e) { say('choose-err', w('off')); }
    busy = false; $('tu-spin').hidden = true; $('tu-btn').disabled = amount() < 10;
  }
  async function confirm() {
    if (!ref || busy) return;
    busy = true; $('confirm-btn').disabled = true; $('confirm-spin').hidden = false; say('step-err', '');
    try {
      var j = await EP_API.call('ep_topup_confirm', { ref: ref });
      if (j && j.success) { ref = ''; $('tu-success').hidden = false; } else say('step-err', (j && j.data && j.data.message) || w('failed'));
    } catch (e) { say('step-err', w('off')); }
    busy = false; $('confirm-btn').disabled = false; $('confirm-spin').hidden = true;
  }
  function over() { ref = ''; say('step-err', ''); $('tu-instructions').hidden = true; $('step-choose').hidden = false; refresh(); }

  // Back from Chapa: the server asks Chapa and adds the money once.
  async function checkChapa(chapaRef, tries) {
    try {
      var j = await EP_API.call('ep_topup_chapa_status', { ref: chapaRef });
      var r = j && j.success && j.data && j.data.result;
      if (r === 'credited' || r === 'already') {
        $('done-h').textContent = w('done'); $('done-p').textContent = w('doneSub'); $('tu-success').hidden = false; return;
      }
      if (r === 'failed') { say('choose-err', w('chapaFail')); return; }
    } catch (e) { /* ask again */ }
    if (tries < 6) setTimeout(function () { checkChapa(chapaRef, tries + 1); }, 4000);
    else say('choose-err', w('chapaWait'));
  }

  function signal() { $('off').hidden = navigator.onLine !== false; }
  EP_CORE.onReady(function () {
    EP_CORE.registerSW();
    if (!EP_CORE.requireAuth()) return;
    lang = EP_CORE.getLang() === 'am' ? 'am' : 'en';
    var els = document.querySelectorAll('[data-w]');
    for (var i = 0; i < els.length; i++) els[i].textContent = w(els[i].getAttribute('data-w'));
    signal(); select('etelpay'); refresh();
    $('tu-amount').addEventListener('input', refresh);
    document.querySelector('.quick').addEventListener('click', function (e) { var b = e.target.closest('button'); if (b) { $('tu-amount').value = b.getAttribute('data-q'); refresh(); } });
    function choose(e) { var x = e.target.closest('.way'); if (x && open(x.id.slice(2))) { picked = true; select(x.id.slice(2)); } }
    $('ways').addEventListener('click', choose);
    $('ways').addEventListener('keydown', function (e) { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); choose(e); } });
    $('tu-btn').addEventListener('click', start);
    $('confirm-btn').addEventListener('click', confirm);
    $('start-over').addEventListener('click', over);
    $('tu-ref').addEventListener('click', function () { copy($('ref-text').textContent, $('tu-ref').querySelector('span')); });
    window.addEventListener('online', signal);
    window.addEventListener('offline', signal);
    window.addEventListener('load', function () { var b = $('etel-apps-btn'); if (b) $('hd-apps').appendChild(b); });
    options();
    var back = new URLSearchParams(window.location.search).get('chapa_ref');
    if (back) checkChapa(back, 0);
  });
})();
