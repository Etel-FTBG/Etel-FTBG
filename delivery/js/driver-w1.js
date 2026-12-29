/* ETEL Driver W1: News, "How ETEL Money works" and Invite a driver (DW4, DW7, DW9). Additive; same server actions, the window of js/driver-w0.js.
   The limit shown is the server's; no fee percent anywhere. Amharic is a draft until a native speaker checks it. */
(function () {
  'use strict';
  if (window.__etelDriverW1) return; window.__etelDriverW1 = true;
  var T = { en: { back: 'Back', news: 'News', all: 'All', etel: 'Etel', partners: 'Partners', badge: 'New', today: 'Today', load: 'Loading...', empty: 'No news yet.', lerr: 'Could not load. Check your signal.', retry: 'Try again', months: 'Jan,Feb,Mar,Apr,May,Jun,Jul,Aug,Sep,Oct,Nov,Dec',
      mT: 'How ETEL Money works', m1: 'What it is', m1s: 'Money you keep with Etel for your trips', m2: 'Cash trips', m2s: 'You take the cash. What you owe Etel shows in Money.', lim: 'The limit is ETB {n}', lims: 'Over the limit, cash trips pause until you pay.', nolim: 'No limit is set now', nolims: 'Trips are not paused for what you owe.', unk: 'The limit', unks: 'Could not load it. Open this again with a better signal.',
      m4: 'Trips paid in the app', m4s: 'These still come, also over the limit.', m5: 'Top up', m5s: 'Etel checks each payment before it shows.', top: 'Top up now',
      iT: 'Invite a driver', iS: 'More drivers means more rides for Hawassa.', code: 'Your code', joined: 'Drivers who joined', share: 'Share my code', copy: 'Copy code', copied: 'Copied.', stext: 'Drive with ETEL Ride in Hawassa. Use my code {c} when you sign up:', nocode: 'No code yet. Try again later.' },
    am: { back: 'ተመለስ', news: 'ዜና', all: 'ሁሉም', etel: 'ኢቴል', partners: 'አጋሮች', badge: 'አዲስ', today: 'ዛሬ', load: 'በመጫን ላይ...', empty: 'ገና ዜና የለም።', lerr: 'መጫን አልተቻለም። መስመርዎን ይፈትሹ።', retry: 'እንደገና ሞክር', months: 'ጃንዩ,ፌብሩ,ማርች,ኤፕሪ,ሜይ,ጁን,ጁላይ,ኦገስ,ሴፕቴ,ኦክቶ,ኖቬም,ዲሴም',
      mT: 'ኢቴል ገንዘብ እንዴት ይሰራል', m1: 'ምንድን ነው', m1s: 'ለጉዞዎችዎ ኢቴል ዘንድ የሚያስቀምጡት ገንዘብ', m2: 'የጥሬ ገንዘብ ጉዞዎች', m2s: 'ገንዘቡን እርስዎ ይቀበላሉ። ለኢቴል ያለብዎት በገንዘብ ገጽ ይታያል።', lim: 'ገደቡ ETB {n} ነው', lims: 'ከገደቡ ካለፈ እስኪከፍሉ የጥሬ ገንዘብ ጉዞዎች ይቆማሉ።', nolim: 'አሁን ገደብ የለም', nolims: 'ባለብዎት ገንዘብ ምክንያት ጉዞ አይቆምም።', unk: 'ገደቡ', unks: 'መጫን አልተቻለም። በተሻለ መስመር እንደገና ይክፈቱ።',
      m4: 'በመተግበሪያው የሚከፈሉ ጉዞዎች', m4s: 'ከገደቡ ካለፈም እነዚህ ይመጣሉ።', m5: 'ገንዘብ ይሙሉ', m5s: 'ኢቴል እያንዳንዱን ክፍያ ካረጋገጠ በኋላ ይታያል።', top: 'አሁን ይሙሉ',
      iT: 'ሾፌር ይጋብዙ', iS: 'ብዙ ሾፌሮች ማለት ለሀዋሳ ብዙ ጉዞ ማለት ነው።', code: 'የእርስዎ ኮድ', joined: 'የተቀላቀሉ ሾፌሮች', share: 'ኮዴን አጋራ', copy: 'ኮዱን ቅዳ', copied: 'ተቀድቷል።', stext: 'በሀዋሳ ከETEL Ride ጋር ይንዱ። ሲመዘገቡ ኮዴን {c} ይጠቀሙ፦', nocode: 'ገና ኮድ የለም። በኋላ ይሞክሩ።' } };
  function W() { return window.EtelDriverW0; }
  function lang() { try { return localStorage.getItem('etel_lang') === 'am' ? 'am' : 'en'; } catch (e) { return 'en'; } }
  function tx(k, n) { var v = (T[lang()] || T.en)[k]; if (v == null) v = T.en[k]; return n == null ? v : v.split('{n}').join(n).split('{c}').join(n); }
  function esc(s) { return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'); }
  function ic(n) { return '<svg class="w0-ic" aria-hidden="true"><use href="../img/etel-icons.svg#i-' + n + '"/></svg>'; }
  function api(action, data) {
    var tk = '', body = { action: action }; for (var k in (data || {})) body[k] = data[k];
    try { tk = (window.Auth && Auth.getToken) ? Auth.getToken() : localStorage.getItem('etel_token'); } catch (e) { /* signed out */ }
    return fetch((window.ETEL && ETEL.api) || '/delivery/api/boot.php', { method: 'POST', headers: { 'Content-Type': 'application/json', 'Authorization': 'Bearer ' + tk }, body: JSON.stringify(body) })
      .then(function (r) { return r.json(); }).then(function (j) { if (!j || !j.success) throw new Error((j && j.message) || ''); return j.data || {}; });
  }
  function row(icon, a, b) { return '<div class="w1d-row"><span class="w1d-ico">' + ic(icon) + '</span><span><b>' + esc(a) + '</b><small>' + esc(b) + '</small></span></div>'; }

  /* ---------- News: one full page with three tabs ---------- */
  var list = [], tab = 'all';
  function when(s) {
    var m = String(s || '').match(/^(\d{4})-(\d\d)-(\d\d)/); if (!m) return '';
    var t = new Date(Date.now() + 3 * 3600000).toISOString().slice(0, 10);   /* today in Hawassa */
    return m[0] === t ? tx('today') : (+m[3]) + ' ' + tx('months').split(',')[+m[2] - 1];
  }
  function inTab(a) { return tab === 'all' || (tab === 'partners') === (a.category === 'partner'); }
  function drawList(box) {
    var el = box.querySelector('#w1d-list'), show = list.filter(inTab);
    el.innerHTML = show.length ? show.map(function (a) {
      return '<article class="w1d-news">' + (a.is_read ? '' : '<span class="w1d-badge">' + esc(tx('badge')) + '</span>') + '<b>' + esc(a.title) + '</b><p>' + esc(a.body) + '</p><time>' + esc(when(a.created_at)) + '</time></article>';
    }).join('') : '<p class="w0-none">' + esc(tx('empty')) + '</p>';
  }
  function news(category) {
    if (!W()) return;
    tab = category === 'partner' ? 'partners' : (category ? 'etel' : 'all');
    var chips = ['all', 'etel', 'partners'].map(function (k) { return '<button type="button" class="w1d-tab" aria-pressed="' + (k === tab) + '" data-tab="' + k + '">' + esc(tx(k)) + '</button>'; }).join('');
    W().open('news', tx('news'), '', '<div class="w1d-tabs">' + chips + '</div><div id="w1d-list"><p class="w0-none">' + esc(tx('load')) + '</p></div>');
    var box = W().box(), x = box.querySelector('.w0-x'); x.innerHTML = ic('left'); x.setAttribute('aria-label', tx('back'));
    var wrap = document.createElement('div'); while (box.children.length > 1) wrap.appendChild(box.children[1]); box.appendChild(wrap);
    function load() {
      api('driver_get_announcements').then(function (d) {
        if (!wrap.isConnected) return;
        list = d.announcements || []; drawList(box);
        list.forEach(function (a) { if (!a.is_read) api('driver_mark_announcement_read', { announcement_id: a.id }).catch(function () { /* shown as new next time */ }); });
      }, function () { if (wrap.isConnected) box.querySelector('#w1d-list').innerHTML = '<p class="w0-none">' + esc(tx('lerr')) + '</p><button type="button" class="w0-btn gold" data-retry="1">' + esc(tx('retry')) + '</button>'; });
    }
    wrap.addEventListener('click', function (e) {
      var b = e.target.closest('button'); if (!b) return;
      if (b.hasAttribute('data-tab')) { tab = b.getAttribute('data-tab'); [].forEach.call(wrap.querySelectorAll('[data-tab]'), function (c) { c.setAttribute('aria-pressed', String(c === b)); }); drawList(box); }
      else if (b.hasAttribute('data-retry')) { box.querySelector('#w1d-list').innerHTML = '<p class="w0-none">' + esc(tx('load')) + '</p>'; load(); }
    });
    load();
  }

  /* ---------- How ETEL Money works: the limit is read from the server ---------- */
  function money() {
    if (!W()) return;
    function draw(limitRow) {
      W().open('money', tx('mT'), '', '<div class="w1d-wrap">' + row('wallet', tx('m1'), tx('m1s')) + row('cash', tx('m2'), tx('m2s')) + limitRow + row('phone', tx('m4'), tx('m4s')) + row('clock', tx('m5'), tx('m5s')) + '<button type="button" class="w0-btn gold" data-top="1">' + esc(tx('top')) + '</button></div>');
      W().box().querySelector('.w1d-wrap').addEventListener('click', function (e) {
        if (!e.target.closest('[data-top]')) return;
        W().close(); setTimeout(function () { if (typeof window.openEtelMoneyTopup === 'function') window.openEtelMoneyTopup(); }, 80);
      });
    }
    draw(row('alert', tx('unk'), tx('load')));
    api('driver_get_debt').then(function (d) {
      if (!W() || W().kind() !== 'money') return;
      var n = Number(d.limit);
      draw(n > 0 ? row('alert', tx('lim', Math.round(n)), tx('lims')) : row('alert', tx('nolim'), tx('nolims')));
    }, function () { if (W().kind() === 'money') draw(row('alert', tx('unk'), tx('unks'))); });
  }

  /* ---------- Invite a driver ---------- */
  function copy(text, done) {
    function old() { try { var t = document.createElement('textarea'); t.value = text; document.body.appendChild(t); t.select(); document.execCommand('copy'); document.body.removeChild(t); } catch (e) { /* selectable on screen */ } done(); }
    try { if (navigator.clipboard && navigator.clipboard.writeText) { navigator.clipboard.writeText(text).then(done, old); return; } } catch (e) { /* older phone */ }
    old();
  }
  function invite() {
    if (!W()) return;
    W().open('invite', tx('iT'), tx('iS'), '<div class="w1d-wrap" id="w1d-inv"><p class="w0-none">' + esc(tx('load')) + '</p></div>');
    var el = W().box().querySelector('#w1d-inv'), code = '';
    function msg(s) { var m = el.querySelector('.w0-help'); if (m) m.textContent = s; }
    function full() { return tx('stext', code) + ' https://ethelmarket.com/delivery/login?role=driver&mode=register'; }
    el.addEventListener('click', function (e) {
      var b = e.target.closest('button'); if (!b) return;
      if (b.hasAttribute('data-retry')) invite();
      else if (b.hasAttribute('data-copy')) copy(code, function () { msg(tx('copied')); });
      else if (b.hasAttribute('data-share')) { if (navigator.share) navigator.share({ text: full() }).catch(function () { /* closed by the driver */ }); else copy(full(), function () { msg(tx('copied')); }); }
    });
    api('driver_get_referral_info').then(function (d) {
      if (!el.isConnected) return;
      code = String(d.referral_code || '');
      el.innerHTML = code ? '<div class="w1d-code"><span>' + esc(tx('code')) + '</span><b>' + esc(code) + '</b></div><div class="w1d-count"><span>' + esc(tx('joined')) + '</span><b>' + (Number(d.referred_count) || 0) + '</b></div><p class="w0-help" role="status"></p>' +
        '<button type="button" class="w0-btn gold" data-share="1">' + ic('share') + esc(tx('share')) + '</button><button type="button" class="w0-btn" data-copy="1">' + esc(tx('copy')) + '</button>' : '<p class="w0-none">' + esc(tx('nocode')) + '</p>';
    }, function () { if (el.isConnected) el.innerHTML = '<p class="w0-none">' + esc(tx('lerr')) + '</p><button type="button" class="w0-btn gold" data-retry="1">' + esc(tx('retry')) + '</button>'; });
  }

  /* The app's own screens come from the release bundle and its announcements add-on: take them over once, when both are there. */
  var took = false;
  function take() {
    if (took || !window.closeAnnouncements || typeof window.openReferral !== 'function' || typeof window.openEtelMoneyInfo !== 'function') return;
    took = true; clearInterval(iv);
    window.openAnnouncements = news; window.openEtelMoneyInfo = money; window.openReferral = invite;
  }
  var iv = setInterval(take, 300);
  window.addEventListener('etel:bundle-ready', function () { setTimeout(take, 0); });
  take();
})();
