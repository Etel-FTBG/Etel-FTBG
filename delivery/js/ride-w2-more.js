/* ETEL Ride W2: Report a problem, Contact support, Invite friends, the driver card. Additive: same server actions as before, the window of js/ride-w1.js.
   Support contacts are the ones saved in Admin > ETEL app; nothing saved = no button. Amharic is a draft until a native speaker checks it. */
(function () {
  'use strict';
  if (window.__etelRideW2M) return; window.__etelRideW2M = true;
  var T = { en: { rT: 'Report a problem', rS: 'Trip to {d}', p1: 'The price is wrong', p2: 'Wrong route', p3: 'Driver did not come', p4: 'Driver behaviour', p5: 'I did not feel safe', p6: 'Something else', more: 'Tell us more (you can skip this)', what: 'What happened?', send: 'Send to Etel', sending: 'Sending...', pick: 'Choose what happened first.', sent: 'Sent. Our team reads every report.', fail: 'Could not send. Check your signal and try again.', danger: 'In danger now?', danger2: 'Press SOS, or call Etel. Do not wait.', call: 'Call Etel',
      sT: 'Contact support', sS: 'Write to the Etel team.', none: 'Etel has not added a phone number yet.', tg: 'Telegram', tg2: 'Write to the Etel team', mail: 'Email', sub: 'Subject (you can skip this)', msg: 'Your message', need: 'Write a few words first.', ssent: 'Message sent. The team will answer.',
      iT: 'Invite friends', iS: 'Share your code with friends.', code: 'Your code', joined: 'Friends joined', earned: 'Earned', rule: 'You get ETB {n} in credit for every friend who signs up and completes a first ride or order.', share: 'Share my code', copy: 'Copy invite link', copied: 'Link copied.', stext: 'Join me on ETEL. My code: {c}', load: 'Loading...', lerr: 'Could not load. Check your signal.', retry: 'Try again',
      dT: 'Your driver', fresh: 'New driver', rating: 'Rating', veh: 'Vehicle', plate: 'Plate', phone: 'Phone', cp: 'Copy', cpd: 'Copied', dcall: 'Call', dmsg: 'Message' },
    am: { rT: 'ችግር ያሳውቁ', rS: 'ወደ {d} የተደረገ ጉዞ', p1: 'ዋጋው ተሳስቷል', p2: 'የተሳሳተ መንገድ', p3: 'ሾፌሩ አልመጣም', p4: 'የሾፌሩ ባህሪ', p5: 'ደህንነት አልተሰማኝም', p6: 'ሌላ ነገር', more: 'ተጨማሪ ይንገሩን (መዝለል ይችላሉ)', what: 'ምን ተፈጠረ?', send: 'ለኢቴል ላክ', sending: 'በመላክ ላይ...', pick: 'መጀመሪያ ምን እንደተፈጠረ ይምረጡ።', sent: 'ተልኳል። ቡድናችን እያንዳንዱን ሪፖርት ያነባል።', fail: 'መላክ አልተቻለም። መስመርዎን ፈትሸው እንደገና ይሞክሩ።', danger: 'አሁን አደጋ ላይ ነዎት?', danger2: 'SOS ይጫኑ ወይም ለኢቴል ይደውሉ። አይጠብቁ።', call: 'ለኢቴል ይደውሉ',
      sT: 'ድጋፍን ያነጋግሩ', sS: 'ለኢቴል ቡድን ይጻፉ።', none: 'ኢቴል ገና ስልክ ቁጥር አላስገባም።', tg: 'ቴሌግራም', tg2: 'ለኢቴል ቡድን ይጻፉ', mail: 'ኢሜይል', sub: 'ርዕስ (መዝለል ይችላሉ)', msg: 'መልዕክትዎ', need: 'መጀመሪያ ጥቂት ቃላት ይጻፉ።', ssent: 'መልዕክቱ ተልኳል። ቡድኑ ይመልሳል።',
      iT: 'ጓደኞችን ጋብዝ', iS: 'ኮድዎን ለጓደኞች ያጋሩ።', code: 'የእርስዎ ኮድ', joined: 'የተቀላቀሉ ጓደኞች', earned: 'ያገኙት', rule: 'ተመዝግቦ የመጀመሪያ ጉዞ ወይም ትዕዛዝ ለሚያጠናቅቅ እያንዳንዱ ጓደኛ ETB {n} ክሬዲት ያገኛሉ።', share: 'ኮዴን አጋራ', copy: 'የግብዣ ሊንክ ቅዳ', copied: 'ሊንኩ ተቀድቷል።', stext: 'በኢቴል ይቀላቀሉኝ። ኮዴ፦ {c}', load: 'በመጫን ላይ...', lerr: 'መጫን አልተቻለም። መስመርዎን ይፈትሹ።', retry: 'እንደገና ሞክር',
      dT: 'ሾፌርዎ', fresh: 'አዲስ ሾፌር', rating: 'ደረጃ', veh: 'ተሽከርካሪ', plate: 'ሰሌዳ', phone: 'ስልክ', cp: 'ቅዳ', cpd: 'ተቀድቷል', dcall: 'ደውል', dmsg: 'መልዕክት' } };
  function W() { return window.EtelRideWin; }
  function tx(k, o) { var v = (T[W().lang()] || T.en)[k]; if (v == null) v = T.en[k]; for (var x in (o || {})) v = v.split('{' + x + '}').join(o[x]); return v; }
  function esc(s) { return W().esc(s); }
  function ic(n) { return W().ic(n); }
  function $(i) { return document.getElementById(i); }
  function msg(s, bad) { var m = $('w2-msg'); if (!m) return; m.textContent = s || ''; m.className = 'w1-msg' + (s ? (bad ? ' bad' : ' good') : ''); if (s) m.scrollIntoView({ block: 'nearest' }); }
  function rideNow() { return (window.RIDE && (RIDE.currentRideId || RIDE.currentRequestId)) || null; }
  function data() { return (window.RIDE && RIDE.activeRideData) || {}; }
  function open(kind, title, sub, html, onClickFn) { var box = W().open(kind, title, sub, html); box.querySelector('.w1-body').addEventListener('click', onClickFn); return box; }
  function copy(text, done) {
    function old() { try { var t = document.createElement('textarea'); t.value = text; document.body.appendChild(t); t.select(); document.execCommand('copy'); document.body.removeChild(t); } catch (e) { /* the number stays selectable */ } done(); }
    try { if (navigator.clipboard && navigator.clipboard.writeText) { navigator.clipboard.writeText(text).then(done, old); return; } } catch (e) { /* older phone */ }
    old();
  }

  /* ---------- support contacts ---------- */
  function saved() { try { return JSON.parse(localStorage.getItem('etel_w2_support') || 'null'); } catch (e) { return null; } }
  function contacts(then) {
    W().api('get_hub_apps').then(function (r) {
      if (!r || !r.success) return then(saved());
      var s = (r.data && r.data.texts) || {}, keep = { support_phone: s.support_phone || '', support_telegram: s.support_telegram || '', support_email: s.support_email || '' };
      try { localStorage.setItem('etel_w2_support', JSON.stringify(keep)); } catch (e) { /* private window */ }
      then(keep);
    }, function () { then(saved()); });
  }
  function phoneOf(s) { return String((s && s.support_phone) || '').replace(/[^0-9+]/g, ''); }
  function callBtn(s) { var p = phoneOf(s); return p ? '<a class="w1-btn" href="tel:' + esc(p) + '">' + ic('phone') + esc(tx('call')) + '</a>' : ''; }
  function crow(href, icon, a, b) { return '<a class="w2-row" href="' + esc(href) + '" target="_blank" rel="noopener"><span class="w2-ico">' + ic(icon) + '</span><span class="w2-m"><b>' + esc(a) + '</b><small>' + esc(b) + '</small></span>' + ic('right') + '</a>'; }

  /* ---------- report a problem ---------- */
  var CATS = [['p1', 'fare_dispute'], ['p2', 'wrong_route'], ['p3', 'no_show'], ['p4', 'driver_behavior'], ['p5', 'safety'], ['p6', 'other']];
  var cat = '', help = null;
  function danger() {
    var d = $('w2-danger'); if (!d) return;
    d.innerHTML = cat === 'safety' ? '<div class="w1-note bad">' + ic('shield') + '<div><b>' + esc(tx('danger')) + '</b>' + esc(tx('danger2')) + '</div></div>' + callBtn(help || saved()) : '';
    if (cat === 'safety') d.scrollIntoView({ block: 'nearest' });
  }
  function report() {
    if (!W()) return;
    cat = ''; var d = data(), id = rideNow(), drop = String(d.dropoff_address || '').split(',')[0];
    var box = open('report', tx('rT'), id && drop ? tx('rS', { d: drop }) : '', '<div id="w2-danger" aria-live="polite"></div><div role="radiogroup">' + CATS.map(function (c) { return '<button type="button" class="w1-pick" role="radio" aria-checked="false" data-r="' + c[1] + '"><span>' + esc(tx(c[0])) + '</span><i></i></button>'; }).join('') + '</div>' +
      '<label class="w1-label" for="w2-what">' + esc(tx('more')) + '</label><textarea id="w2-what" class="w1-in w2-area" rows="3" maxlength="2000" placeholder="' + esc(tx('what')) + '"></textarea><p class="w1-msg" id="w2-msg" role="status"></p><button type="button" class="w1-btn gold" data-a="send">' + esc(tx('send')) + '</button>', function (e) {
      var b = e.target.closest('button'); if (!b) return;
      if (b.hasAttribute('data-r')) { cat = b.getAttribute('data-r'); [].forEach.call(box.querySelectorAll('[data-r]'), function (x) { x.setAttribute('aria-checked', String(x === b)); }); msg(''); danger(); }
      else if (b.getAttribute('data-a') === 'send') {
        if (!cat) { msg(tx('pick'), true); return; }
        b.disabled = true; msg(tx('sending'));
        W().api('submit_ride_issue', { ride_id: id, category: cat, details: $('w2-what').value.trim() }).then(function (r) {
          if (r && r.success) { b.parentNode.removeChild(b); msg(tx('sent')); } else { b.disabled = false; msg((r && r.message) || tx('fail'), true); }
        }, function () { b.disabled = false; msg(tx('fail'), true); });
      }
    });
    contacts(function (s) { help = s; if (box.isConnected) danger(); });
  }

  /* ---------- contact support ---------- */
  function paintContacts(s) {
    var el = $('w2-contacts'); if (!el) return;
    if (!s) { el.innerHTML = ''; return; }
    var tg = String(s.support_telegram || ''), mail = String(s.support_email || ''), p = phoneOf(s), h = p ? callBtn(s) : '<p class="w1-none" data-none="1">' + esc(tx('none')) + '</p>';
    if (/^https:\/\/t\.me\/[A-Za-z0-9_]+$/.test(tg)) h += crow(tg, 'message', tx('tg'), tx('tg2'));
    if (/^[^\s<>"?&]+@[^\s<>"?&]+$/.test(mail)) h += crow('mailto:' + mail, 'share', tx('mail'), mail);
    el.innerHTML = h;
  }
  function support() {
    if (!W()) return;
    try { if (typeof window.closeRideMessages === 'function') window.closeRideMessages(); } catch (e) { /* not open */ }
    open('support', tx('sT'), tx('sS'), '<div id="w2-contacts"></div><label class="w1-label" for="w2-sub">' + esc(tx('sub')) + '</label><input id="w2-sub" class="w1-in" maxlength="120"><label class="w1-label" for="w2-body">' + esc(tx('msg')) + '</label><textarea id="w2-body" class="w1-in w2-area" rows="4" maxlength="2000"></textarea>' +
      '<p class="w1-msg" id="w2-msg" role="status"></p><button type="button" class="w1-btn gold" data-a="send">' + esc(tx('send')) + '</button>', function (e) {
      var b = e.target.closest('button[data-a="send"]'); if (!b) return;
      var body = $('w2-body').value.trim(); if (!body) { msg(tx('need'), true); return; }
      b.disabled = true; msg(tx('sending'));
      W().api('customer_send_message', { subject: $('w2-sub').value.trim() || 'Support request', body: body }).then(function (r) {
        if (r && r.success) { b.parentNode.removeChild(b); msg(tx('ssent')); } else { b.disabled = false; msg((r && r.message) || tx('fail'), true); }
      }, function () { b.disabled = false; msg(tx('fail'), true); });
    });
    paintContacts(saved()); contacts(paintContacts);
  }

  /* ---------- invite friends ---------- */
  function invite() {
    if (!W()) return;
    var link = '', code = '';
    var box = open('invite', tx('iT'), tx('iS'), '<div id="w2-inv"><p class="w1-none">' + esc(tx('load')) + '</p></div>', function (e) {
      var b = e.target.closest('button'); if (!b) return; var a = b.getAttribute('data-a');
      if (a === 'retry') invite();
      else if (a === 'copy') copy(link, function () { msg(tx('copied')); });
      else if (a === 'share') {
        if (navigator.share) { navigator.share({ text: tx('stext', { c: code }), url: link }).catch(function () { /* the rider closed it */ }); }
        else copy(link, function () { msg(tx('copied')); });
      }
    });
    function bad() { var el = box.querySelector('#w2-inv'); if (el) el.innerHTML = '<p class="w1-none">' + esc(tx('lerr')) + '</p><button type="button" class="w1-btn gold" data-a="retry">' + esc(tx('retry')) + '</button>'; }
    W().api('customer_get_referral_info').then(function (r) {
      var el = box.querySelector('#w2-inv'); if (!el) return;
      if (!r || !r.success || !r.data) return bad();
      var d = r.data, base = (window.ETEL && ETEL.api) ? ETEL.api.replace('api/boot.php', '') : '../';
      code = String(d.referral_code || ''); link = new URL(base + 'login.html?ref=' + encodeURIComponent(code), location.href).href;
      el.innerHTML = '<div class="w2-code"><span>' + esc(tx('code')) + '</span><b>' + esc(code) + '</b></div>' +
        '<dl class="w2-facts"><div><dt>' + esc(tx('joined')) + '</dt><dd>' + esc(d.referred_count || 0) + '</dd></div><div><dt>' + esc(tx('earned')) + '</dt><dd>ETB ' + esc(d.total_reward_etb || 0) + '</dd></div></dl>' +
        '<p class="w1-hint">' + esc(tx('rule', { n: d.reward_per_referral_etb || 0 })) + '</p><p class="w1-msg" id="w2-msg" role="status"></p>' +
        '<button type="button" class="w1-btn gold" data-a="share">' + ic('share') + esc(tx('share')) + '</button><button type="button" class="w1-btn" data-a="copy">' + esc(tx('copy')) + '</button>';
    }, bad);
  }

  /* ---------- the driver card ---------- */
  function safePhoto(u) { u = String(u || ''); return /^(https:\/\/|\/|\.\.\/|uploads\/)[^\s"'<>]+$/i.test(u) ? u : ''; }
  function driver() {
    if (!W()) return;
    var d = data(), name = String(d.driver_name || '').trim(), phone = String(d.driver_phone || (window.RIDE && RIDE._driverPhone) || '').replace(/[^0-9+]/g, ''), plate = String(d.vehicle_plate || '');
    var rating = parseFloat(d.driver_rating || 0), veh = [d.vehicle_color, d.vehicle_make, d.vehicle_type].filter(Boolean).join(' ');
    var initials = name.split(/\s+/).filter(Boolean).slice(0, 2).map(function (x) { return x.charAt(0); }).join('').toUpperCase() || '?', photo = safePhoto(d.driver_photo);
    open('driver', name || tx('dT'), rating > 0 ? tx('rating') + ' ' + rating.toFixed(1) : tx('fresh'), '<div class="w2-av">' + (photo ? '<img src="' + esc(photo) + '" alt="">' : esc(initials)) + '</div>' +
      '<dl class="w2-facts">' + (veh ? '<div><dt>' + esc(tx('veh')) + '</dt><dd>' + esc(veh) + '</dd></div>' : '') + (plate ? '<div><dt>' + esc(tx('plate')) + '</dt><dd><span class="w2-plate">' + esc(plate) + '</span><button type="button" class="w1-copy" data-a="plate">' + esc(tx('cp')) + '</button></dd></div>' : '') +
      (phone ? '<div><dt>' + esc(tx('phone')) + '</dt><dd>' + esc(phone) + '</dd></div>' : '') + '</dl>' + (phone ? '<a class="w1-btn gold" href="tel:' + esc(phone) + '">' + ic('phone') + esc(tx('dcall')) + '</a>' : '') +
      (rideNow() ? '<button type="button" class="w1-btn" data-a="chat">' + ic('message') + esc(tx('dmsg')) + '</button>' : ''), function (e) {
      var b = e.target.closest('button'); if (!b) return; var a = b.getAttribute('data-a');
      if (a === 'plate') copy(plate, function () { b.textContent = tx('cpd'); });
      else if (a === 'chat') { var id = rideNow(); W().close(); if (typeof RideChat === 'object') RideChat.open(id, 'passenger'); }
    });
  }

  window.openRideContactSupportForm = support;
  window.openRideReferral = invite;
  /* These two come from the app's own bundle: take them over once, when they are there. */
  var took = {};
  function take(name, fn) { if (!took[name] && typeof window[name] === 'function') { took[name] = true; window[name] = fn; } }
  function hook() { take('showRideIssues', report); take('openDriverModal', driver); }
  window.addEventListener('etel:bundle-ready', function () { setTimeout(hook, 0); });
  var n = 0, iv = setInterval(function () { hook(); if ((took.showRideIssues && took.openDriverModal) || ++n > 120) clearInterval(iv); }, 500);
  hook();
})();
