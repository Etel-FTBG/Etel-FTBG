/* ETEL Pay Analytics: money in and out for a period and the busiest days. Admins see all wallets.
   It only reads. Server words are written with textContent, never as HTML. */
(function () {
  'use strict';
  var WORDS = {
    en: { title: 'Analytics', off: 'No internet. Check your connection.', d7: '7 days', d30: '30 days', d90: '90 days', all: 'All', mine: 'My activity', admin: 'All wallets (admin)', loadErr: 'Could not load the numbers.', retry: 'Try again',
          out: 'Money out, ETB', in: 'Money in, ETB', payments: 'payments', days: 'Moved per day, ETB', none: 'No finished payments in this time.', users: 'Users', fresh: 'new', verified: 'Verified users', volume: 'Volume, ETB', balance: 'All balances, ETB', types: 'By type',
          home: 'Home', histNav: 'History', scan: 'Scan', me: 'Me' },
    am: { title: 'ትንታኔ', off: 'ኢንተርኔት የለም። ግንኙነትዎን ያረጋግጡ።', d7: '7 ቀን', d30: '30 ቀን', d90: '90 ቀን', all: 'ሁሉም', mine: 'የእኔ እንቅስቃሴ', admin: 'ሁሉም ዋሌቶች (አስተዳዳሪ)', loadErr: 'ቁጥሮቹ አልተጫኑም።', retry: 'እንደገና ይሞክሩ',
          out: 'የወጣ፣ ብር', in: 'የገባ፣ ብር', payments: 'ክፍያዎች', days: 'በቀን የተንቀሳቀሰ፣ ብር', none: 'በዚህ ጊዜ የተጠናቀቀ ክፍያ የለም።', users: 'ተጠቃሚዎች', fresh: 'አዲስ', verified: 'የተረጋገጡ ተጠቃሚዎች', volume: 'መጠን፣ ብር', balance: 'ጠቅላላ ቀሪ፣ ብር', types: 'በዓይነት',
          home: 'መነሻ', histNav: 'ታሪክ', scan: 'ስካን', me: 'እኔ' }
  };
  var DAYS = 14, lang = 'en', period = '30d', admin = false, turn = 0;
  function $(id) { return document.getElementById(id); }
  function w(k) { return WORDS[lang][k]; }
  function money(n) { return Number(n || 0).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 }); }
  function el(tag, cls, text) { var e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; }

  function total(box, label, value, sub, cls) {
    var c = el('div', 'card' + (cls ? ' ' + cls : '')), v = el('b', '', value); v.setAttribute('data-no-i18n', '1');
    c.appendChild(el('span', '', label)); c.appendChild(v); if (sub) c.appendChild(el('span', '', sub)); box.appendChild(c);
  }
  function days(rows) {
    var by = {};
    (rows || []).forEach(function (r) { by[r.d] = (by[r.d] || 0) + (Number(r.vol) || 0); });
    var keys = Object.keys(by).sort().reverse().slice(0, DAYS), box = $('an-days');
    box.textContent = ''; box.appendChild(el('h2', 'head', w('days')));
    if (!keys.length) { box.appendChild(el('p', 'empty', w('none'))); return; }
    var top = Math.max.apply(null, keys.map(function (k) { return by[k]; })) || 1, card = el('div', 'card list');
    keys.forEach(function (k) {
      var row = el('div', 'day-row'), line = el('div'), d = new Date(k + 'T12:00:00'), bar = el('i');
      line.appendChild(el('span', '', isNaN(d.getTime()) ? k : d.toLocaleDateString(lang === 'am' ? 'am-ET' : 'en-GB', { day: 'numeric', month: 'short' })));
      var v = el('b', '', money(by[k])); v.setAttribute('data-no-i18n', '1'); line.appendChild(v);
      bar.style.width = Math.round(by[k] / top * 100) + '%'; bar.setAttribute('aria-hidden', 'true');
      row.appendChild(line); row.appendChild(bar); card.appendChild(row);
    });
    box.appendChild(card);
  }
  function paint(d) {
    var box = $('an-totals'); box.textContent = ''; $('an-types').textContent = '';
    if (admin && d.users) {
      total(box, w('users'), String(d.users.total), '+' + d.users.new_in_period + ' ' + w('fresh'));
      total(box, w('verified'), String(d.users.kyc_verified));
      total(box, w('volume'), money(d.transactions.volume_etb), d.transactions.count + ' ' + w('payments'));
      total(box, w('balance'), money(d.total_wallet_balance_etb));
      var list = d.transactions.by_type || [];
      if (list.length) {
        var card = el('div', 'card list');
        list.forEach(function (t) {
          var row = el('div', 'day-row'), line = el('div'); line.appendChild(el('span', '', t.type + ' · ' + t.cnt)); line.appendChild(el('b', '', money(t.vol)));
          line.setAttribute('data-no-i18n', '1'); row.appendChild(line); card.appendChild(row);
        });
        $('an-types').appendChild(el('h2', 'head', w('types'))); $('an-types').appendChild(card);
      }
    } else {
      total(box, w('out'), money(d.sent.amount), d.sent.count + ' ' + w('payments'));
      total(box, w('in'), money(d.received.amount), d.received.count + ' ' + w('payments'), 'in');
    }
    days(d.daily);
  }
  async function load() {
    var mine = ++turn; $('load-err').hidden = true;
    try {
      var j = await EP_API.call(admin ? 'ep_analytics' : 'ep_my_analytics', { period: period });
      if (mine !== turn) return;   // a newer period was chosen meanwhile
      if (!j || !j.success || !j.data) throw new Error('no numbers');
      paint(j.data);
    } catch (e) {
      if (mine !== turn) return;
      $('an-totals').textContent = ''; $('an-types').textContent = ''; $('an-days').textContent = ''; $('load-err').hidden = false;
    }
  }
  function choose(p) {
    period = p;
    ['7d', '30d', '90d', 'all'].forEach(function (k) { var b = $('p-' + k); b.className = k === p ? 'on' : ''; b.setAttribute('aria-pressed', k === p ? 'true' : 'false'); });
    load();
  }
  function words() {
    var els = document.querySelectorAll('[data-w]');
    for (var i = 0; i < els.length; i++) els[i].textContent = w(els[i].getAttribute('data-w'));
  }
  function signal() { $('off').hidden = navigator.onLine !== false; }

  EP_CORE.onReady(async function () {
    EP_CORE.registerSW();
    if (!EP_CORE.requireAuth()) return;
    lang = EP_CORE.getLang() === 'am' ? 'am' : 'en';
    words(); signal();
    ['7d', '30d', '90d', 'all'].forEach(function (k) { $('p-' + k).addEventListener('click', function () { choose(k); }); });
    $('retry').addEventListener('click', load);
    window.addEventListener('online', function () { signal(); load(); });
    window.addEventListener('offline', signal);
    window.addEventListener('load', function () { var b = $('etel-apps-btn'); if (b) $('hd-apps').appendChild(b); });
    try { var b = await EP_API.getBalance(); admin = !!(b && b.success && b.data.is_admin); } catch (e) { /* own numbers */ }
    $('who').textContent = admin ? w('admin') : w('mine');
    load();
  });
})();
