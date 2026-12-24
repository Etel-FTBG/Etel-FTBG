/* ETEL Driver - Top up (Phase 2, Money). One screen that lists ONLY the top-up ways the admin turned on, then one small form per way.
   Replaces what the two old Top Up buttons open (openEtelMoneyTopup and openManualTopupModal) with this chooser. Same server actions as before for
   Etel Pay (driver_topup_etel_money) and bank (driver_submit_manual_topup); new: Chapa (driver_topup_chapa_init, credited at once when Chapa confirms)
   and cash at an Etel office or agent (driver_topup_cash_request, pending until the office confirms). The list comes from driver_topup_ways.
   Light and dark: own classes (css/driver-topup.css), no inline colours. Amharic is a DRAFT. Old functions stay in the bundle (this only replaces the two names). */
(function () {
  'use strict';
  if (window.__etelDriverTopup) return; window.__etelDriverTopup = true;
  var T = { en: {
    title: 'Top up', choose: 'Choose how to pay', back: 'Back', none: 'No top-up ways are open now. Ask the Etel office.', loading: 'Loading...',
    etelpay: 'Etel Pay', etelpayHint: 'Send from your Etel Pay wallet', chapa: 'Card or mobile money', chapaHint: 'Pay now with Chapa',
    bank: 'Bank transfer', bankHint: 'Send to our account and add the receipt', cash: 'Cash at an Etel office or agent', cashHint: 'Pay cash and the office adds it',
    amount: 'Amount (ETB)', ref: 'Etel Pay reference', note: 'Note (optional)', photo: 'Receipt photo', photoReq: 'Receipt photo (needed)', add: 'Add photo', change: 'Photo added. Tap to change.',
    send: 'Send request', pay: 'Pay with Chapa', sendTo: 'Send the money to this Etel Pay number', copy: 'Copy', copied: 'Copied', where: 'Where to pay', accounts: 'Send to one of these accounts',
    needAmt: 'Type the amount first.', needRef: 'Type the Etel Pay reference.', needPhoto: 'Add the receipt photo.', wait: 'Please wait...',
    done: 'Your request is saved. The office checks it and adds it to your balance.', paid: 'Payment received. Your balance is updated.', notyet: 'We could not confirm the payment yet. Check again in a minute.', ok: 'Done'
  }, am: {
    title: '\u1202\u1233\u1265 \u1219\u120b', choose: '\u12a5\u1295\u12f4\u1275 \u1218\u12ad\u1348\u120d \u12a5\u1295\u12f0\u121a\u1348\u120d\u1309 \u12ed\u121d\u1228\u1321', back: '\u1270\u1218\u1208\u1235', none: '\u12a0\u1201\u1295 \u12e8\u1270\u12a8\u1348\u1270 \u12e8\u1218\u1219\u12eb \u1218\u1295\u1308\u12f5 \u12e8\u1208\u121d\u1362 \u12e8\u12a2\u1275\u12a4\u120d \u1262\u122e\u1295 \u12ed\u1320\u12ed\u1241\u1362', loading: '\u1260\u1218\u132b\u1295 \u120b\u12ed...',
    etelpay: '\u12a2\u1275\u12a4\u120d \u1354\u12ed', etelpayHint: '\u12a8\u12a2\u1275\u12a4\u120d \u1354\u12ed \u12cb\u120c\u1275\u12ce \u12ed\u120b\u12a9', chapa: '\u12ab\u122d\u12f5 \u12c8\u12ed\u121d \u121e\u1263\u12ed\u120d \u1308\u1295\u12d8\u1265', chapaHint: '\u12a0\u1201\u1295 \u1260\u127b\u1353 \u12ed\u12ad\u1348\u1209',
    bank: '\u12e8\u1263\u1295\u12ad \u12dd\u12cd\u12cd\u122d', bankHint: '\u12c8\u12f0 \u1202\u1233\u1263\u127d\u1295 \u12ed\u120b\u12a9\u1293 \u12f0\u1228\u1230\u1299\u1295 \u12eb\u12eb\u12ed\u12d9', cash: '\u1260\u12a2\u1275\u12a4\u120d \u1262\u122e \u12c8\u12ed\u121d \u12c8\u12aa\u120d \u1260\u1325\u122c \u1308\u1295\u12d8\u1265', cashHint: '\u1260\u1325\u122c \u12ed\u12ad\u1348\u1209\u1363 \u1262\u122e\u12cd \u12ed\u1328\u121d\u122b\u120d',
    amount: '\u1218\u1320\u1295 (\u1265\u122d)', ref: '\u12e8\u12a2\u1275\u12a4\u120d \u1354\u12ed \u121b\u1323\u1240\u123b \u1241\u1325\u122d', note: '\u121b\u1235\u1273\u12c8\u123b (\u12a0\u121b\u122b\u132d)', photo: '\u12e8\u12f0\u1228\u1230\u129d \u134e\u1276', photoReq: '\u12e8\u12f0\u1228\u1230\u129d \u134e\u1276 (\u12eb\u1235\u1348\u120d\u130b\u120d)', add: '\u134e\u1276 \u1328\u121d\u122d', change: '\u134e\u1276 \u1270\u1328\u121d\u122f\u120d\u1362 \u1208\u1218\u1240\u12e8\u122d \u12ed\u1295\u12a9\u1362',
    send: '\u1325\u12eb\u1244 \u120b\u12ad', pay: '\u1260\u127b\u1353 \u12ed\u12ad\u1348\u1209', sendTo: '\u1308\u1295\u12d8\u1261\u1295 \u12c8\u12f0\u12da\u1205 \u12e8\u12a2\u1275\u12a4\u120d \u1354\u12ed \u1241\u1325\u122d \u12ed\u120b\u12a9', copy: '\u1245\u12f3', copied: '\u1270\u1240\u12f5\u1277\u120d', accounts: '\u12a8\u12a5\u1290\u12da\u1205 \u12a0\u12ab\u12cd\u1295\u1276\u127d \u12c8\u12f0 \u12a0\u1295\u12f1 \u12ed\u120b\u12a9',
    needAmt: '\u1218\u1300\u1218\u122a\u12eb \u1218\u1320\u1291\u1295 \u12ed\u133b\u1349\u1362', needRef: '\u12e8\u12a2\u1275\u12a4\u120d \u1354\u12ed \u121b\u1323\u1240\u123b \u1241\u1325\u122d \u12ed\u133b\u1349\u1362', needPhoto: '\u12e8\u12f0\u1228\u1230\u129d \u134e\u1276 \u12ed\u1328\u121d\u1229\u1362', wait: '\u12a5\u1263\u12ad\u12ce \u12ed\u1320\u1265\u1241...',
    done: '\u1325\u12eb\u1244\u12ce \u1270\u1240\u121d\u1327\u120d\u1362 \u1262\u122e\u12cd \u12a0\u12ed\u1276 \u12c8\u12f0 \u1202\u1233\u1265\u12ce \u12ed\u1328\u121d\u122b\u120d\u1362', paid: '\u12ad\u134d\u12eb \u12f0\u122d\u1237\u120d\u1362 \u1202\u1233\u1265\u12ce \u1270\u121e\u120d\u1277\u120d\u1362', notyet: '\u12ad\u134d\u12eb\u12cd\u1295 \u1308\u1293 \u121b\u1228\u130b\u1308\u1325 \u12a0\u120d\u127b\u120d\u1295\u121d\u1362 \u12a8\u12a0\u1295\u12f5 \u12f0\u1242\u1243 \u1260\u128b\u120b \u12ed\u1218\u120d\u12a8\u1271\u1362', ok: '\u12a5\u123a'
  } };
  function lang() { try { return localStorage.getItem('etel_lang') === 'am' ? 'am' : 'en'; } catch (e) { return 'en'; } }
  function tx(k) { var l = T[lang()] || T.en; return l[k] == null ? T.en[k] : l[k]; }
  function esc(s) { return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'); }
  function $(i) { return document.getElementById(i); }
  function ic(n) { return '<svg class="tw-ic" aria-hidden="true" width="22" height="22"><use href="../img/etel-icons.svg#i-' + n + '"/></svg>'; }
  var ICON = { etelpay: 'wallet', chapa: 'phone', bank: 'receipt', cash: 'cash' };
  var S = { ways: null, photo: null, busy: false };

  function show(html) {
    if (typeof window.openDriverModal !== 'function') return;
    window.openDriverModal(tx('title'), html);
    var box = $('drv-modal-box'); if (box) box.classList.add('tw-on');
  }
  function list() {
    var w = S.ways || [];
    if (!w.length) return '<div class="tw-wrap"><p class="tw-note">' + esc(tx('none')) + '</p></div>';
    return '<div class="tw-wrap"><p class="tw-lead">' + esc(tx('choose')) + '</p>' + w.map(function (x) {
      return '<button type="button" class="tw-row" data-way="' + esc(x.key) + '">' + ic(ICON[x.key] || 'wallet') +
        '<span class="tw-rt"><b>' + esc(tx(x.key)) + '</b><small>' + esc(tx(x.key + 'Hint')) + '</small></span>' + ic('right') + '</button>';
    }).join('') + '</div>';
  }
  function field(id, label, type, extra) {
    return '<label class="tw-l" for="' + id + '">' + esc(label) + '</label><input class="tw-in" id="' + id + '" type="' + type + '" ' + (extra || '') + '>';
  }
  function photoBox(required) {
    return '<span class="tw-l">' + esc(tx(required ? 'photoReq' : 'photo')) + '</span><input type="file" id="tw-file" accept="image/*" capture="environment" hidden>' +
      '<button type="button" class="tw-photo" id="tw-photo" data-act="photo">' + ic('camera') + '<span>' + esc(tx('add')) + '</span></button>';
  }
  function copyRow(label, value) {
    return '<div class="tw-copy"><div><small>' + esc(label) + '</small><b dir="ltr" data-no-i18n>' + esc(value) + '</b></div><button type="button" class="tw-btn tw-ghost" data-copy="' + esc(value) + '">' + esc(tx('copy')) + '</button></div>';
  }
  function form(w) {
    var h = '<div class="tw-wrap"><button type="button" class="tw-back" data-act="back">' + ic('left') + '<span>' + esc(tx('back')) + '</span></button><h3 class="tw-h">' + esc(tx(w.key)) + '</h3>';
    if (w.details) h += '<p class="tw-note">' + esc(w.details) + '</p>';
    if (w.key === 'etelpay') {
      h += '<p class="tw-lead">' + esc(tx('sendTo')) + '</p>' + (w.phone ? copyRow('', w.phone) : '') +
        field('tw-amt', tx('amount'), 'number', 'min="1" step="0.01" inputmode="decimal"') + field('tw-ref', tx('ref'), 'text', 'autocomplete="off"') + photoBox(false);
    } else if (w.key === 'chapa') {
      h += field('tw-amt', tx('amount'), 'number', 'min="10" step="1" inputmode="numeric"');
    } else if (w.key === 'bank') {
      h += '<p class="tw-lead">' + esc(tx('accounts')) + '</p>' + (w.banks || []).map(function (b) {
        return copyRow((b.display_name || '') + (b.account_name ? ' - ' + b.account_name : ''), b.account_number || '');
      }).join('') + field('tw-amt', tx('amount'), 'number', 'min="1" step="0.01" inputmode="decimal"') + field('tw-note', tx('note'), 'text') + photoBox(true);
    } else if (w.key === 'cash') {
      h += field('tw-amt', tx('amount'), 'number', 'min="1" step="0.01" inputmode="decimal"') + field('tw-note', tx('note'), 'text');
    }
    h += '<div id="tw-msg" class="tw-msg" role="status" hidden></div><button type="button" class="tw-btn tw-gold" id="tw-go" data-act="go" data-key="' + esc(w.key) + '">' + esc(tx(w.key === 'chapa' ? 'pay' : 'send')) + '</button></div>';
    return h;
  }
  function msg(t, bad) { var m = $('tw-msg'); if (!m) return; m.hidden = !t; m.textContent = t || ''; m.className = 'tw-msg' + (bad ? ' bad' : ''); }
  function findWay(k) { var w = S.ways || []; for (var i = 0; i < w.length; i++) if (w[i].key === k) return w[i]; return null; }
  function done(t) { show('<div class="tw-wrap"><p class="tw-lead">' + esc(t) + '</p><button type="button" class="tw-btn tw-gold" data-act="close">' + esc(tx('ok')) + '</button></div>'); }

  function openTopUp(pre) {   /* pre = { way, amount }: the Over-the-limit card opens the form of the chosen way with the amount filled in */
    S.photo = null;
    show('<div class="tw-wrap"><p class="tw-note">' + esc(tx('loading')) + '</p></div>');
    if (typeof window.drvApi !== 'function') return;
    window.drvApi('driver_topup_ways', {}, function (d) { S.ways = (d && d.ways) || []; var w = pre && pre.way ? findWay(pre.way) : null; if (w) { show(form(w)); var a = $('tw-amt'); if (a && pre.amount > 0) a.value = String(pre.amount); } else show(list()); }, function (m) { show('<div class="tw-wrap"><p class="tw-msg bad">' + esc(m || '') + '</p></div>'); });
  }
  function amount() { var e = $('tw-amt'), v = e ? parseFloat(e.value) : NaN; return isFinite(v) && v > 0 ? v : 0; }
  function busy(on) { S.busy = on; var b = $('tw-go'); if (b) b.disabled = on; }
  function go(key) {
    if (S.busy) return;
    var amt = amount(); if (!amt) { msg(tx('needAmt'), true); return; }
    var noteEl = $('tw-note'), note = noteEl ? noteEl.value : '';
    function fail(m) { busy(false); msg(m || '', true); }
    if (key === 'chapa') {
      busy(true); msg(tx('wait'));
      window.drvApi('driver_topup_chapa_init', { amount: amt }, function (d) { if (d && d.checkout_url) { window.location.href = d.checkout_url; } else fail(''); }, fail);
      return;
    }
    if (key === 'cash') {
      busy(true); msg(tx('wait'));
      window.drvApi('driver_topup_cash_request', { amount: amt, note: note }, function (d) { busy(false); done((d && d.message) || tx('done')); }, fail);
      return;
    }
    var needPhoto = key === 'bank';
    if (needPhoto && !S.photo) { msg(tx('needPhoto'), true); return; }
    var refEl = $('tw-ref'), ref = refEl ? refEl.value.trim() : '';
    if (key === 'etelpay' && !ref) { msg(tx('needRef'), true); return; }
    busy(true); msg(tx('wait'));
    var up = S.photo && typeof window.driverUploadReceiptPhoto === 'function' ? window.driverUploadReceiptPhoto(S.photo, 'topup_receipt') : Promise.resolve('');
    up.then(function (url) {
      if (key === 'etelpay') window.drvApi('driver_topup_etel_money', { amount: amt, tx_ref: ref, receipt_image_url: url || '' }, function (d) { busy(false); done((d && d.message) || tx('done')); }, fail);
      else window.drvApi('driver_submit_manual_topup', { amount: amt, note: note, receipt_image_url: url }, function (d) { busy(false); done((d && d.message) || tx('done')); }, fail);
    }, function (e) { fail(e && e.message); });
  }
  function onClick(e) {
    var t = e.target, b;
    if ((b = t.closest('[data-way]'))) { var w = findWay(b.getAttribute('data-way')); if (w) { S.photo = null; show(form(w)); } return; }
    if ((b = t.closest('[data-copy]'))) {
      var v = b.getAttribute('data-copy');
      try { navigator.clipboard.writeText(v); b.textContent = tx('copied'); setTimeout(function () { b.textContent = tx('copy'); }, 1500); } catch (x) { /* the number stays visible to copy by hand */ }
      return;
    }
    if (!(b = t.closest('[data-act]'))) return;
    var a = b.getAttribute('data-act');
    if (a === 'back') show(list());
    else if (a === 'close') { if (typeof window.closeDriverModal === 'function') window.closeDriverModal(); }
    else if (a === 'photo') { var f = $('tw-file'); if (f) f.click(); }
    else if (a === 'go') go(b.getAttribute('data-key'));
  }
  function onChange(e) {
    if (e.target && e.target.id === 'tw-file' && e.target.files && e.target.files[0]) {
      S.photo = e.target.files[0]; var p = $('tw-photo'); if (p) { var s = p.querySelector('span'); if (s) s.textContent = tx('change'); p.classList.add('has'); }
    }
  }
  function apply() {
    if (apply.done) return; apply.done = true;
    window.openEtelMoneyTopup = openTopUp; window.openManualTopupModal = openTopUp;
    /* any other modal clears the top-up look */
    var od = window.openDriverModal;
    if (typeof od === 'function' && !od.__tw) {
      window.openDriverModal = function () { var b = $('drv-modal-box'); if (b) b.classList.remove('tw-on'); return od.apply(this, arguments); };
      window.openDriverModal.__tw = true;
    }
    /* back from the Chapa page: say what happened, then remove the marks from the address */
    try {
      var q = new URLSearchParams(window.location.search), c = q.get('chapa');
      if (c && q.get('tx_ref') && String(q.get('tx_ref')).indexOf('EDU-') === 0) {
        setTimeout(function () { show('<div class="tw-wrap"><p class="tw-lead">' + esc(tx(c === 'completed' || c === 'already' ? 'paid' : 'notyet')) + '</p><button type="button" class="tw-btn tw-gold" data-act="close">' + esc(tx('ok')) + '</button></div>'); }, 800);
        if (window.history && history.replaceState) history.replaceState(null, '', window.location.pathname);
      }
    } catch (e) { /* no marks */ }
  }
  function install() {
    document.addEventListener('click', function (e) { if (e.target.closest && e.target.closest('#drv-modal-box .tw-wrap')) onClick(e); });
    document.addEventListener('change', onChange);
    /* the release bundle loads later (release-loader.js) and declares the two old functions itself: take them over only AFTER it is ready */
    if (typeof window.openDriverModal === 'function' && typeof window.drvApi === 'function') apply();
    else window.addEventListener('etel:bundle-ready', apply, { once: true });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', install); else install();
})();
