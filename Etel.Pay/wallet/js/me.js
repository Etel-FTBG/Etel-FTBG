/* ETEL Pay Me: the person, photo, name, email, and the way to every setting. It moves no money.
   Server words are written with textContent, never as HTML. */
(function () {
  'use strict';
  var WORDS = {
    en: { title: 'Me', sub: 'Your ETEL Pay account', off: 'No internet. Check your connection.', photo: 'Change photo', balance: 'Balance ETB', sent30: 'Sent, 30 days', recv30: 'Received, 30 days', loadErr: 'Could not load your account.', retry: 'Try again',
          account: 'Account', fullName: 'Full name', email: 'Email address', phoneNo: 'Phone number', notSet: 'Not set', security: 'Security', safety: 'Limits and safety', safetyS: 'Daily limit, PIN, report a problem', verify: 'Verify identity', verifyS: 'With Etel-ID or a document',
          services: 'Services', topup: 'Top up', topupS: 'Add money to your wallet', links: 'Payment links', linksS: 'Make and share links', stats: 'Analytics', statsS: 'Your payment numbers', admin: 'Administration', adminP: 'Admin panel', adminS: 'Users, checks, reports', updater: 'Updater', updaterS: 'Upload new files',
          display: 'Display', displayS: 'Light or dark, text size', help: 'Help', helpS: 'Ask ETEL', signOut: 'Sign out', signAsk: 'Sign out of ETEL Pay?', verified: 'Verified', review: 'Under review', notVer: 'Not verified',
          save: 'Save', needName: 'Write your name.', badEmail: 'That email is not right.', failed: 'It did not work. Try again.', saved: 'Saved', photoBad: 'Choose a JPG or PNG picture.', photoOk: 'Photo updated', home: 'Home', histNav: 'History', scan: 'Scan', me: 'Me' },
    am: { title: 'እኔ', sub: 'የETEL Pay መለያዎ', off: 'ኢንተርኔት የለም። ግንኙነትዎን ያረጋግጡ።', photo: 'ፎቶ ቀይር', balance: 'ቀሪ ሂሳብ ብር', sent30: 'የላኩት፣ 30 ቀን', recv30: 'የተቀበሉት፣ 30 ቀን', loadErr: 'መለያዎ አልተጫነም።', retry: 'እንደገና ይሞክሩ',
          account: 'መለያ', fullName: 'ሙሉ ስም', email: 'የኢሜይል አድራሻ', phoneNo: 'ስልክ ቁጥር', notSet: 'አልተቀመጠም', security: 'ደህንነት', safety: 'ገደብና ደህንነት', safetyS: 'የቀን ገደብ፣ ፒን፣ ችግር ማሳወቅ', verify: 'ማንነት ያረጋግጡ', verifyS: 'በEtel-ID ወይም በሰነድ',
          services: 'አገልግሎቶች', topup: 'ሒሳብ ሙላ', topupS: 'ወደ ዋሌትዎ ገንዘብ ይጨምሩ', links: 'የክፍያ ሊንኮች', linksS: 'ሊንክ ይፍጠሩና ያጋሩ', stats: 'ትንታኔ', statsS: 'የክፍያ ቁጥሮችዎ', admin: 'አስተዳደር', adminP: 'የአስተዳዳሪ ገጽ', adminS: 'ተጠቃሚዎች፣ ማረጋገጫ፣ ሪፖርቶች', updater: 'ማዘመኛ', updaterS: 'አዲስ ፋይሎች ይጫኑ',
          display: 'ማሳያ', displayS: 'ብሩህ ወይም ጨለማ፣ የፊደል መጠን', help: 'እገዛ', helpS: 'ETELን ይጠይቁ', signOut: 'ውጣ', signAsk: 'ከETEL Pay ይውጣሉ?', verified: 'የተረጋገጠ', review: 'በማረጋገጥ ላይ', notVer: 'አልተረጋገጠም',
          save: 'አስቀምጥ', needName: 'ስምዎን ይጻፉ።', badEmail: 'ኢሜይሉ ትክክል አይደለም።', failed: 'አልተሳካም። እንደገና ይሞክሩ።', saved: 'ተቀምጧል', photoBad: 'JPG ወይም PNG ስዕል ይምረጡ።', photoOk: 'ፎቶው ተቀይሯል', home: 'መነሻ', histNav: 'ታሪክ', scan: 'ስካን', me: 'እኔ' }
  };
  var lang = 'en', editing = '', values = { full_name: '', email: '' }, busy = false;
  function $(id) { return document.getElementById(id); }
  function w(k) { return WORDS[lang][k]; }
  function money(n) { return Number(n || 0).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 }); }

  function picture(url) {
    if (!/^(https:\/\/|\/|data:image\/jpeg;)/.test(url)) return;
    var img = document.createElement('img'); img.alt = ''; img.src = url;
    $('av-btn').textContent = ''; $('av-btn').appendChild(img);
  }
  function paintPerson() {
    $('p-name').textContent = values.full_name || '—';
    $('row-name').textContent = values.full_name || w('notSet');
    $('row-email').textContent = values.email || w('notSet');
  }
  function paintKyc(s) {
    var c = $('p-kyc'); c.hidden = false;
    c.textContent = s === 'verified' ? w('verified') : s === 'pending' ? w('review') : w('notVer');
    c.className = 'st ' + (s === 'verified' ? 'on' : 'warn');
  }
  async function load() {
    $('load-err').hidden = true;
    try {
      var j = await EP_API.getProfile();
      if (!j || !j.success || !j.data) throw new Error('no profile');
      values = { full_name: j.data.full_name || '', email: j.data.email || '' };
      $('p-phone').textContent = j.data.phone || ''; $('row-phone').textContent = j.data.phone || '';
      paintPerson(); paintKyc(j.data.kyc_status); picture(String(j.data.avatar_url || ''));
      var b = await EP_API.getBalance();
      if (!b || !b.success) throw new Error('no balance');
      $('stat-bal').textContent = money(b.data.etb);
      $('admin-group').hidden = !b.data.is_admin;
    } catch (e) { $('load-err').hidden = false; }
    try {
      var an = await EP_API.call('ep_my_analytics', { period: '30d' });
      if (an && an.success) { $('stat-sent').textContent = money(an.data.sent.amount); $('stat-recv').textContent = money(an.data.received.amount); }
    } catch (e) { /* stays as a dash: no made-up zero */ }
  }

  /* a photo from a phone is large: make it a small square-friendly JPEG first (the server takes 500 KB) */
  function shrink(file, max, done) {
    var url = URL.createObjectURL(file), img = new Image();
    img.onload = function () {
      var k = Math.min(1, max / Math.max(img.width, img.height)), c = document.createElement('canvas');
      c.width = Math.max(1, Math.round(img.width * k)); c.height = Math.max(1, Math.round(img.height * k));
      var g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); g.drawImage(img, 0, 0, c.width, c.height);
      URL.revokeObjectURL(url); done(c.toDataURL('image/jpeg', 0.85));
    };
    img.onerror = function () { URL.revokeObjectURL(url); done(''); };
    img.src = url;
  }
  function photo() {
    var f = $('av-file').files[0]; if (!f) return;
    shrink(f, 640, async function (data) {
      if (!data) return EP_CORE.toast(w('photoBad'), 'err');
      try {
        var j = await EP_API.uploadAvatar(data.split(',')[1]);
        if (j && j.success) { picture(data); EP_CORE.toast(w('photoOk'), 'ok'); }
        else EP_CORE.toast((j && j.data && j.data.message) || w('failed'), 'err');
      } catch (e) { EP_CORE.toast(w('failed'), 'err'); }
      $('av-file').value = '';
    });
  }

  function say(msg) { $('edit-err').textContent = msg || ''; $('edit-err').hidden = !msg; }
  function edit(field) {
    editing = field; say('');
    $('edit-title').textContent = field === 'email' ? w('email') : w('fullName');
    $('edit-value').type = field === 'email' ? 'email' : 'text'; $('edit-value').value = values[field];
    $('edit').hidden = false; $('edit-value').focus();
  }
  function close() { $('edit').hidden = true; }
  async function save(ev) {
    ev.preventDefault();
    var v = $('edit-value').value.trim();
    if (editing === 'email' ? !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(v) : !v) return say(w(editing === 'email' ? 'badEmail' : 'needName'));
    if (busy) return; busy = true; $('edit-save').disabled = true; say('');
    try {
      var data = {}; data[editing] = v;
      var j = await EP_API.updateProfile(data);
      if (j && j.success) { values[editing] = v; paintPerson(); close(); EP_CORE.toast(w('saved'), 'ok'); }
      else say((j && j.data && j.data.message) || w('failed'));
    } catch (e) { say(w('failed')); }
    busy = false; $('edit-save').disabled = false;
  }
  async function signOut() {
    if (!window.confirm(w('signAsk'))) return;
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
    $('av-btn').addEventListener('click', function () { $('av-file').click(); });
    $('av-edit').addEventListener('click', function () { $('av-file').click(); });
    $('av-file').addEventListener('change', photo);
    $('edit-name-row').addEventListener('click', function () { edit('full_name'); });
    $('edit-email-row').addEventListener('click', function () { edit('email'); });
    $('edit-form').addEventListener('submit', save);
    $('edit-close').addEventListener('click', close);
    $('edit').addEventListener('click', function (e) { if (e.target === $('edit')) close(); });
    document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && !$('edit').hidden) close(); });
    $('signout').addEventListener('click', signOut);
    $('retry').addEventListener('click', load);
    window.addEventListener('online', function () { signal(); load(); });
    window.addEventListener('offline', signal);
    window.addEventListener('load', function () {
      var b = $('etel-apps-btn'); if (b) $('hd-apps').appendChild(b);
      if (/^(.*\.)?etel\.et$/i.test(location.hostname)) $('help').href = 'https://delivery.etel.et/delivery/help/?app=pay';
    });
    load();
  });
})();
