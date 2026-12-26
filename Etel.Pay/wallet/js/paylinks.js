/* ETEL Pay payment links: list, make, share. Server words are written with textContent, never as HTML. */
(function () {
  'use strict';
  var WORDS = {
    en: { linksT: 'Payment links', linksSub: 'Anyone with a link can pay you', off: 'No internet. Check your connection.', newLink: 'New link', name: 'What is it for?', anyAmount: 'Amount (ETB). Empty = any amount', note: 'Note (optional)', expiresIn: 'Ends in',
          h24: '24 hours', d3: '3 days', w1: '1 week', d30: '30 days', never: 'Never', create: 'Create link', needName: 'Say what it is for.', badAmount: 'That amount is not right.', listErr: 'Could not load your links.', retry: 'Try again',
          none: 'No payment links yet.', any: 'Any amount', used: 'Paid', times: 'times', ends: 'Ends', noEnd: 'No end date', active: 'Active', expired: 'Ended', paused: 'Paused', copy: 'Copy', share: 'Share', copied: 'Link copied', pay: 'Pay', failed: 'It did not work. Try again.',
          home: 'Home', histNav: 'History', scan: 'Scan', me: 'Me' },
    am: { linksT: 'የክፍያ ሊንኮች', linksSub: 'ሊንኩ ያለው ማንኛውም ሰው ሊከፍልዎ ይችላል', off: 'ኢንተርኔት የለም። ግንኙነትዎን ያረጋግጡ።', newLink: 'አዲስ ሊንክ', name: 'ለምንድነው?', anyAmount: 'መጠን (ብር)። ባዶ = ማንኛውም መጠን', note: 'ማስታወሻ (አማራጭ)', expiresIn: 'የሚያበቃው',
          h24: '24 ሰዓት', d3: '3 ቀን', w1: '1 ሳምንት', d30: '30 ቀን', never: 'አያበቃም', create: 'ሊንክ ፍጠር', needName: 'ለምን እንደሆነ ይጻፉ።', badAmount: 'መጠኑ ትክክል አይደለም።', listErr: 'ሊንኮችዎ አልተጫኑም።', retry: 'እንደገና ይሞክሩ',
          none: 'እስካሁን የክፍያ ሊንክ የለም።', any: 'ማንኛውም መጠን', used: 'የተከፈለ', times: 'ጊዜ', ends: 'የሚያበቃው', noEnd: 'ማብቂያ የለውም', active: 'የሚሰራ', expired: 'ያበቃ', paused: 'የቆመ', copy: 'ቅዳ', share: 'አጋራ', copied: 'ሊንኩ ተቀድቷል', pay: 'ክፈል', failed: 'አልተሳካም። እንደገና ይሞክሩ።',
          home: 'መነሻ', histNav: 'ታሪክ', scan: 'ስካን', me: 'እኔ' }
  };
  var lang = 'en';
  function $(id) { return document.getElementById(id); }
  function w(k) { return WORDS[lang][k]; }
  function money(n) { return Number(n || 0).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 }); }
  function el(tag, cls, text) { var e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; }
  function say(msg) { $('pl-err').textContent = msg || ''; $('pl-err').hidden = !msg; }
  function link(code) { return EP_CONFIG.BASE + 'pay.html?code=' + encodeURIComponent(code); }   // the address the server really serves
  async function copy(url) { try { await navigator.clipboard.writeText(url); EP_CORE.toast(w('copied')); } catch (e) { EP_CORE.toast(url); } }
  async function share(url, label) {
    if (!navigator.share) return copy(url);
    try { await navigator.share({ title: 'ETEL Pay', text: w('pay') + ': ' + label, url: url }); } catch (e) { /* closed */ }
  }
  function card(l) {
    var c = el('div', 'card pl'), top = el('div', 'pl-top'), name = el('b', '', l.label), two = el('div', 'two');
    name.setAttribute('data-no-i18n', '1'); top.appendChild(name); top.appendChild(el('span', '', l.amount ? 'ETB ' + money(l.amount) : w('any')));
    var end = l.expires_at ? w('ends') + ' ' + String(l.expires_at).slice(0, 10) : w('noEnd');
    var state = l.expires_at && new Date(String(l.expires_at).replace(' ', 'T')) < new Date() ? 'expired' : l.status;
    c.appendChild(top); c.appendChild(el('div', 'pl-meta', (WORDS[lang][state] || state) + ' · ' + w('used') + ' ' + Number(l.times_used || 0) + ' ' + w('times') + ' · ' + end));
    var cp = el('button', 'btn btn-line pl-copy', w('copy')), sh = el('button', 'btn btn-line pl-share', w('share'));
    cp.type = sh.type = 'button';
    cp.addEventListener('click', function () { copy(link(l.code)); });
    sh.addEventListener('click', function () { share(link(l.code), l.label); });
    two.appendChild(cp); two.appendChild(sh); c.appendChild(two);
    return c;
  }
  async function load() {
    var box = $('links-list');
    $('list-err').hidden = true;
    try {
      var j = await EP_API.call('ep_paylink_list');
      if (!j || !j.success) throw new Error('no list');
      var list = (j.data && j.data.links) || [];
      box.textContent = '';
      if (!list.length) box.appendChild(el('p', 'empty', w('none')));
      list.forEach(function (l) { box.appendChild(card(l)); });
    } catch (e) { box.textContent = ''; $('list-err').hidden = false; }
  }
  async function create(e) {
    e.preventDefault();
    var label = $('pl-label').value.trim(), raw = $('pl-amount').value.replace(/,/g, '.').trim();
    say('');
    if (!label) { say(w('needName')); return; }
    if (raw && !(/^\d+(\.\d{0,2})?$/.test(raw) && parseFloat(raw) >= 1)) { say(w('badAmount')); return; }
    $('pl-go').disabled = true;
    try {
      var j = await EP_API.call('ep_paylink_create', { label: label, amount: raw ? parseFloat(raw) : null, note: $('pl-note').value.trim(), expires_hours: Number($('pl-expires').value) });
      if (j && j.success && j.data) {
        $('pl-form').hidden = true; $('pl-form').reset();
        share(link(j.data.code), label);
        await load();
      } else say((j && j.data && j.data.message) || w('failed'));
    } catch (x) { say(w('failed')); }
    $('pl-go').disabled = false;
  }
  function signal() { $('off').hidden = navigator.onLine !== false; }
  EP_CORE.onReady(function () {
    EP_CORE.registerSW();
    if (!EP_CORE.requireAuth()) return;
    lang = EP_CORE.getLang() === 'am' ? 'am' : 'en';
    var els = document.querySelectorAll('[data-w]');
    for (var i = 0; i < els.length; i++) els[i].textContent = w(els[i].getAttribute('data-w'));
    signal();
    $('new-btn').addEventListener('click', function () { $('pl-form').hidden = !$('pl-form').hidden; if (!$('pl-form').hidden) $('pl-label').focus(); });
    $('pl-form').addEventListener('submit', create);
    $('list-retry').addEventListener('click', load);
    window.addEventListener('online', signal);
    window.addEventListener('offline', signal);
    window.addEventListener('load', function () { var b = $('etel-apps-btn'); if (b) $('hd-apps').appendChild(b); });
    load();
  });
})();
