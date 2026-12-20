/* Customer app C12 (Messages, Payments, Addresses, Referrals, Settings, Notifications + their forms). Re-draws the lists and cards that customer.js builds,
   from the same data on the page: calm cards with picture icons, 44px+ controls, ONE gold button per screen, switches for the settings, bottom sheets for the forms,
   and loading / empty / error states. The buttons and fields are the same elements customer.js made (same data-act, same ids), so every action and every
   saved value works as before; nothing is fetched or changed here. A file, not inline script (CSP). */
(function () {
  'use strict';
  function $(id) { return document.getElementById(id); }
  function T(k, d) { try { var v = ETEL_I18N.t(k); return v && v !== k ? v : d; } catch (e) { return d; } }
  function am() { try { return ETEL_I18N.current() === 'am'; } catch (e) { return false; } }
  function E(s) { return escapeHtml(String(s == null ? '' : s)); }
  function icon(n) { return '<svg class="c12-i" viewBox="0 0 24 24" aria-hidden="true"><use href="img/etel-icons.svg#i-' + n + '"/></svg>'; }
  function plain(s) {
    var o = ''; s = String(s || '');
    for (var i = 0; i < s.length; i++) { var c = s.charCodeAt(i); if ((c >= 0xD800 && c <= 0xDFFF) || (c >= 0x2600 && c <= 0x27BF) || c === 0xFE0F || c === 0x2B50 || c === 0x200D) continue; o += s.charAt(i); }
    return o.replace(/^[\s\u2192\u2713+]+/, function (m) { return m.indexOf('+') !== -1 ? m : ''; }).replace(/\s{2,}/g, ' ').trim();
  }
  function birr(root) {
    if (!am() || !root) return;
    var w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, null), n;
    while ((n = w.nextNode())) if (/ETB/.test(n.nodeValue)) n.nodeValue = n.nodeValue.replace(/ETB/g, '\u1265\u122d');
  }
  var EM = { bell: '\uD83D\uDD14', help: '\uD83C\uDFA7', user: '\uD83E\uDDD1', box: '\uD83D\uDCE6', chef: '\uD83D\uDC68', bike: '\uD83D\uDEF5', ok: '\u2705', no: '\u274C', gift: '\uD83C\uDF81' };
  function skeleton(box, n) { var h = ''; for (var i = 0; i < n; i++) h += '<div class="c12-skel" aria-hidden="true"></div>'; box.innerHTML = h; }
  function stateBox(icn, title, sub, btn) { return '<div class="c12-empty">' + icon(icn) + '<div class="c12-empty-t">' + E(title) + '</div>' + (sub ? '<div class="c12-empty-s">' + E(sub) + '</div>' : '') + (btn || '') + '</div>'; }
  function retry(act) { return '<button type="button" class="c12-btn" data-act="' + act + '">' + E(T('c12_retry', 'Try again')) + '</button>'; }
  function head(view, key, def) { var t = document.querySelector('#' + view + ' .section-title'); if (t) t.textContent = T(key, def); }
  function link(view, act, key, def) { var b = document.querySelector('#' + view + ' [data-act="' + act + '"]'); if (b) { b.textContent = T(key, def); b.classList.add('c12-link'); } }
  // wrap an async loader: grey shapes while it runs, then re-draw
  function hook(name, boxId, count, redraw) {
    var f = window[name]; if (typeof f !== 'function') return;
    window[name] = async function () {
      var p = f.apply(this, arguments);
      try { var b = $(boxId); if (b) skeleton(b, count); } catch (e) { }
      var r = await p;
      try { redraw(); } catch (e) { if (window.console) console.warn('[c12]', name, e); }
      return r;
    };
  }

  /* ---- Messages ---- */
  function messages() {
    var l = $('messages-list'); if (!l) return;
    head('view-messages', 'c12_t_msg', 'Messages'); link('view-messages', 'openContactSupport', 'c12_contact', 'Contact Support');
    var t = l.textContent || '';
    if (t.indexOf('Could not load messages') !== -1) { l.innerHTML = stateBox('alert', T('c12_err_msg', 'Could not load your messages.'), '', retry('loadMessages')); return; }
    if (t.indexOf('No messages yet') !== -1) { l.innerHTML = stateBox('message', T('c12_none_msg', 'No messages yet'), T('c12_none_msg_s', 'Order updates and support replies show up here.')); return; }
    l.innerHTML = [].map.call(l.children, function (r) {
      var ic = (r.children[0] || {}).textContent || '', b = r.children[1] || { children: [] }, h = b.children[0] || { children: [] };
      var n = ic.indexOf(EM.bell) !== -1 ? 'bell' : ic.indexOf(EM.help) !== -1 ? 'help' : ic.indexOf(EM.user) !== -1 ? 'user' : 'message';
      return '<div class="c12-card c12-msg"><span class="c12-ic">' + icon(n) + '</span><div class="c12-tx"><div class="c12-mt">' + E((h.children[0] || {}).textContent) + '</div><div class="c12-mb">' + E((b.children[1] || {}).textContent) + '</div><div class="c12-md">' + E((h.children[1] || {}).textContent) + '</div></div></div>';
    }).join('');
  }
  hook('loadMessages', 'messages-list', 3, messages);

  /* ---- Notifications ---- */
  function notes() {
    var l = $('notifications-list'); if (!l) return;
    head('view-notifications', 'c12_t_notif', 'Notifications');
    var t = l.textContent || '';
    if (t.indexOf('Could not load notifications') !== -1) { l.innerHTML = stateBox('alert', T('c12_err_notif', 'Could not load your notifications.'), '', retry('loadNotifications')); return; }
    if (t.indexOf('No notifications yet') !== -1) { l.innerHTML = stateBox('bell', T('c12_none_notif', 'No notifications yet'), T('c12_none_notif_s', 'Order updates and offers will show up here.')); return; }
    l.innerHTML = [].map.call(l.children, function (r) {
      var ic = (r.children[0] || {}).textContent || '', b = r.children[1] || { children: [] };
      var n = ic.indexOf(EM.box) !== -1 ? 'receipt' : ic.indexOf(EM.chef) !== -1 ? 'food' : ic.indexOf(EM.bike) !== -1 ? 'bike' : ic.indexOf(EM.ok) !== -1 ? 'check' : ic.indexOf(EM.no) !== -1 ? 'x' : ic.indexOf(EM.gift) !== -1 ? 'gift' : 'bell';
      return '<div class="c12-card c12-note"><span class="c12-ic">' + icon(n) + '</span><div class="c12-tx"><div class="c12-mt">' + E((b.children[0] || {}).textContent) + '</div><div class="c12-mb">' + E((b.children[1] || {}).textContent) + '</div><div class="c12-md">' + E((b.children[2] || {}).textContent) + '</div></div></div>';
    }).join('');
  }
  hook('loadNotifications', 'notifications-list', 3, notes);

  /* ---- Addresses ---- */
  function addresses() {
    var l = $('addresses-list'), v = $('view-addresses'); if (!l || !v) return;
    head('view-addresses', 'c12_t_addr', 'Saved Addresses'); link('view-addresses', 'openAddAddressForm', 'c12_add', 'Add');
    if (!v.querySelector('.c12-addbtn')) { var a = document.createElement('button'); a.type = 'button'; a.className = 'c12-gold c12-addbtn'; a.setAttribute('data-act', 'openAddAddressForm'); l.parentNode.appendChild(a); }
    v.querySelector('.c12-addbtn').textContent = T('c12_add_addr', 'Add address');
    var t = l.textContent || '';
    if (t.indexOf('Could not load addresses') !== -1) { l.innerHTML = stateBox('alert', T('c12_err_addr', 'Could not load your addresses.'), '', retry('loadAddresses')); return; }
    if (t.indexOf('No saved addresses yet') !== -1) { l.innerHTML = stateBox('pin', T('c12_none_addr', 'No saved addresses yet'), T('c12_none_addr_s', 'Add one for faster checkout.')); return; }
    [].slice.call(l.children).forEach(function (r) {
      var tx = r.children[1] || { children: [] }, acts = r.children[2];
      var lab = (tx.children[0] || {}).textContent || '', def = /DEFAULT/i.test(lab);
      var edit = acts && acts.children[0], del = acts && acts.children[1];
      var card = document.createElement('div'); card.className = 'c12-card c12-addr';
      card.innerHTML = '<div class="c12-addr-h"><span class="c12-ic">' + icon(def ? 'home' : 'pin') + '</span><div class="c12-tx"><div class="c12-mt">' + E(lab.replace(/\s*\u00B7?\s*DEFAULT/i, '').trim()) + (def ? ' <span class="c12-chip">' + E(T('c12_default', 'Default')) + '</span>' : '') + '</div><div class="c12-mb">' + E((tx.children[1] || {}).textContent) + '</div>' + ((tx.children[2] || {}).textContent ? '<div class="c12-md">' + E(tx.children[2].textContent) + '</div>' : '') + '</div></div><div class="c12-acts"></div>';
      var box = card.querySelector('.c12-acts');
      if (edit) { edit.className = 'c12-out'; edit.removeAttribute('style'); edit.textContent = T('c12_edit', 'Edit'); box.appendChild(edit); }
      if (del) { del.className = 'c12-out'; del.removeAttribute('style'); del.textContent = T('c12_delete', 'Delete'); box.appendChild(del); }
      r.parentNode.replaceChild(card, r);
    });
  }
  hook('loadAddresses', 'addresses-list', 3, addresses);

  /* ---- Referral ---- */
  function referrals() {
    var l = $('referrals-content'); if (!l) return;
    head('view-referrals', 'c12_t_ref', 'Referral & Rewards');
    var t = l.textContent || '';
    if (t.indexOf('Could not load referral info') !== -1) { l.innerHTML = stateBox('alert', T('c12_err_ref', 'Could not load your referral info.'), '', retry('loadReferralInfo')); return; }
    var hero = l.children[0], grid = l.children[1], txt = l.children[2]; if (!hero || !grid) return;
    var code = (hero.children[1] || {}).textContent || '', btn = hero.querySelector('button');
    var friends = ((grid.children[0] || {}).children || [{}])[0].textContent, reward = ((grid.children[1] || {}).children || [{}])[0].textContent;
    var each = ((txt && txt.textContent || '').match(/ETB\s*([\d.,]+)/) || [0, ''])[1];
    l.innerHTML = '<div class="c12-card c12-ref"><div class="c12-lab">' + E(T('c12_ref_code', 'Your referral code')) + '</div><div class="c12-code">' + E(code) + '</div><div class="c12-copy"></div></div>' +
      '<div class="c12-tiles"><div class="c12-tile"><span class="c12-tv">' + E(friends) + '</span><span class="c12-tl">' + E(T('c12_ref_friends', 'Friends joined')) + '</span></div><div class="c12-tile"><span class="c12-tv">' + E(reward) + '</span><span class="c12-tl">' + E(T('c12_ref_earned', 'Credit earned')) + '</span></div></div>' +
      '<p class="c12-p">' + E(T('c12_ref_text', 'Share your code. You get ETB {n} in credit for every friend who signs up and completes their first order.').replace('{n}', each)) + '</p>';
    if (btn) { btn.className = 'c12-gold'; btn.removeAttribute('style'); btn.textContent = T('c12_copy', 'Copy invite link'); l.querySelector('.c12-copy').appendChild(btn); }
    birr(l);
  }
  hook('loadReferralInfo', 'referrals-content', 2, referrals);

  /* ---- Settings + privacy ---- */
  var SET = { 'Notifications': ['c12_s_notif', 'Notifications'], 'Order updates': ['c12_s_orders', 'Order updates'], 'Promotions & offers': ['c12_s_promos', 'Promotions & offers'], 'Change Password': ['c12_s_pw', 'Change password'], 'Update Password': ['c12_s_pwb', 'Update password'], 'Privacy': ['c12_s_priv', 'Privacy'], 'Request My Data': ['c12_s_data', 'Request my data'], 'Delete My Account': ['c12_s_del', 'Delete my account'],
    'Request a copy of your data or ask us to delete your account. We\'ll follow up by message within a few business days.': ['c12_s_privt', 'Request a copy of your data or ask us to delete your account. We will follow up by message within a few business days.'] };
  function words(root, map) {
    var w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, null), n, hits = [];
    while ((n = w.nextNode())) hits.push(n);
    hits.forEach(function (n) { var s = plain(n.nodeValue.replace(/&amp;/g, '&')), m = map[s]; if (m) n.nodeValue = n.nodeValue.replace(/\S[\s\S]*\S|\S/, T(m[0], m[1])); else if (/^[\s\S]*[\uD800-\uDFFF\u2600-\u27BF]/.test(n.nodeValue)) n.nodeValue = plain(n.nodeValue); });
  }
  function settings() {
    var l = $('settings-content'); if (!l) return;
    head('view-settings', 'c12_t_set', 'Settings & Privacy');
    [].forEach.call(l.children, function (c) { c.classList.add('c12-card'); if (c.children[0]) c.children[0].classList.add('c12-ct'); });
    words(l, SET);
    [].forEach.call(l.querySelectorAll('label'), function (x) { if (x.querySelector('input[type=checkbox]')) x.classList.add('c12-sw'); });
    var up = l.querySelector('[data-act="submitCustomerPasswordChange"]'); if (up) { up.className = 'c12-gold'; up.removeAttribute('style'); }
    [].forEach.call(l.querySelectorAll('[data-act="requestPrivacyAction"]'), function (b) { b.className = 'c12-out c12-wide'; b.removeAttribute('style'); });
    [].forEach.call(l.querySelectorAll('input[type=password]'), function (i) {
      i.classList.add('c12-in');
      if (am()) i.placeholder = i.id === 'set-cur-pw' ? T('c12_s_cur', 'Current password') : T('c12_s_new', 'New password (at least 8 characters)');
    });
    var pr = l.children[2]; if (pr && pr.children[1]) pr.children[1].classList.add('c12-p');
  }
  hook('loadSettingsView', 'settings-content', 3, settings);

  /* ---- Wallet & payments ---- */
  function payments() {
    var v = $('view-payments'); if (!v) return;
    head('view-payments', 'c12_t_pay', 'Wallet & Payments');
    var soon = v.querySelector('.c0-pay');
    if (soon) {
      soon.classList.add('c12-soon'); var t = soon.querySelector('.c0-pay-title'); if (t) t.classList.add('c12-st');
      if (!soon.querySelector('svg')) soon.insertAdjacentHTML('afterbegin', icon('wallet'));
      return;
    }
    var card = v.children[1] && v.children[1].querySelector('a') ? v.children[1] : null;
    [].forEach.call(v.children, function (c) { if (c.querySelector && c.querySelector('a[href*="wallet"]')) card = c; });
    if (!card) return;
    card.classList.add('c12-card', 'c12-wallet'); card.removeAttribute('style');
    var a = card.querySelector('a'); a.className = 'c12-gold c12-walletbtn'; a.removeAttribute('style'); a.textContent = T('c12_wallet_open', 'Open ETEL Pay Wallet');
    if (card.children[0]) { card.children[0].className = 'c12-st'; card.children[0].removeAttribute('style'); card.children[0].textContent = T('c12_wallet_t', 'ETEL Pay wallet'); }
    if (card.children[1]) { card.children[1].className = 'c12-p'; card.children[1].removeAttribute('style'); card.children[1].textContent = T('c12_wallet_s', 'Pay for orders instantly and cashlessly. Choose ETEL Pay at checkout, or when your order arrives at the door.'); }
    var list = [].filter.call(v.children, function (c) { return c !== card && c.children.length; })[0];
    if (list) {
      list.classList.add('c12-list');
      if (list.children[0]) { list.children[0].classList.add('c12-lh'); var h = list.children[0].querySelector('h3'); if (h) h.textContent = T('c12_paid_with', 'Paid with ETEL Pay'); }
      [].forEach.call(list.children, function (r, i) { if (i > 0 && r.children.length === 2 && /ETB/.test(r.textContent)) r.classList.add('c12-pay'); else if (i > 0) { r.className = 'c12-p c12-center'; if (/No ETEL Pay/.test(r.textContent)) r.textContent = T('c12_none_pay', 'No ETEL Pay payments yet. Choose ETEL Pay at checkout or when your order arrives.'); } });
    }
    birr(v);
  }
  var lp = window.loadPayments;
  if (typeof lp === 'function') window.loadPayments = async function () { var r = await lp.apply(this, arguments); try { payments(); } catch (e) { } return r; };

  /* ---- bottom sheets for the forms (Contact Support, Add / Edit address) ---- */
  var FORM = { 'Contact Support': ['c12_f_support', 'Contact support'], 'Subject': ['c12_f_subject', 'Subject'], 'Message': ['c12_f_message', 'Message'], 'Send to Support': ['c12_f_send', 'Send to support'],
    'Add Address': ['c12_f_addaddr', 'Add address'], 'Edit Address': ['c12_f_editaddr', 'Edit address'], 'Label': ['c12_f_label', 'Label'], 'Address': ['c12_f_address', 'Address'], 'Zone (optional)': ['c12_f_zone', 'Zone (optional)'],
    'Set as default address': ['c12_f_default', 'Set as default address'], 'Save Address': ['c12_f_save', 'Save address'] };
  function sheet() {
    var bg = $('cust-modal-bg'), box = bg && bg.firstElementChild; if (!box || !box.querySelector('input, textarea') || box.classList.contains('c12-done')) return;
    box.classList.add('c12-done'); bg.classList.add('c12-sheet');
    var content = box.firstElementChild; if (content && content.children[0]) content.children[0].classList.add('c12-fh');
    words(box, FORM);
    [].forEach.call(box.querySelectorAll('input:not([type=hidden]):not([type=checkbox]), textarea'), function (i) { i.classList.add('c12-in'); i.removeAttribute('style'); });
    [].forEach.call(box.querySelectorAll('label'), function (x) { if (x.querySelector('input[type=checkbox]')) x.classList.add('c12-chk'); else x.classList.add('c12-fl'); });
    if (am()) { var s = box.querySelector('#support-subject'), b = box.querySelector('#support-body'); if (s) s.placeholder = T('c12_f_ph1', 'What is this about?'); if (b) b.placeholder = T('c12_f_ph2', 'Tell us what is going on...'); var z = box.querySelector('#addr-zone'), ln = box.querySelector('#addr-line'), lb = box.querySelector('#addr-label'); if (z) z.placeholder = T('c12_f_ph3', 'e.g. Tabor'); if (ln) ln.placeholder = T('c12_f_ph4', 'Building, street, landmark...'); if (lb) lb.placeholder = T('c12_f_ph5', 'Home, Work, etc.'); }
    var x = box.querySelector('[data-act="custCloseModal"]'); if (x) { x.classList.add('c12-x'); x.innerHTML = icon('x'); x.setAttribute('aria-label', T('c12_close', 'Close')); }
    var go = box.querySelector('[data-act="submitSupportMessage"], [data-act="submitAddressForm"]');
    if (go) { go.className = 'c12-gold'; go.removeAttribute('style'); var f = document.createElement('div'); f.className = 'c12-foot'; f.appendChild(go); box.appendChild(f); }
  }
  var cs = window.custShowModal;
  if (typeof cs === 'function') window.custShowModal = function () { var r = cs.apply(this, arguments); try { sheet(); } catch (e) { if (window.console) console.warn('[c12]', e); } return r; };

  window.addEventListener('etel:lang', function () {
    try { var v = ['messages', 'addresses', 'referrals', 'settings', 'notifications', 'payments'], f = { messages: 'loadMessages', addresses: 'loadAddresses', referrals: 'loadReferralInfo', settings: 'loadSettingsView', notifications: 'loadNotifications', payments: 'loadPayments' };
      v.forEach(function (k) { var e = $('view-' + k); if (e && e.style.display !== 'none' && typeof window[f[k]] === 'function') window[f[k]](); }); } catch (e) { }
  });
})();
