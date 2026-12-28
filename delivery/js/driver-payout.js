/* ETEL Driver: Cash out (28 Dec 2026). Additive script; the frozen bundle is not touched. ASCII only.
   The Money tab's "Cash out" row used a plain browser prompt() that could only pay the driver's Etel Pay wallet. This opens a proper sheet instead:
   - Etel Pay wallet: instant, the same server action as before (driver_cashout)
   - Telebirr, CBE, Abyssinia: the driver files a REQUEST (driver_payout_request). The amount is held at once; the office pays by hand and marks it paid with a
     reference (or rejects it with a reason and the amount comes back). The driver can cancel while it still waits (driver_payout_cancel).
   One gold main button, flat, Outfit, nothing under 13px, 44px targets, no red, no fee percent. Replaces window.openCashoutModal (the old box stays reachable as window.__etelOldCashout). */
(function () {
  'use strict';
  if (window.__etelDriverPayout) return; window.__etelDriverPayout = true;
  var T = { en: { title: 'Cash out', bal: 'You can cash out', way: 'Where should we send it?', w_etelpay: 'Etel Pay wallet', s_etelpay: 'Instant, to your wallet', w_telebirr: 'Telebirr', s_telebirr: 'Paid by the office', w_cbe: 'CBE', s_cbe: 'Commercial Bank of Ethiopia', w_abyssinia: 'Abyssinia', s_abyssinia: 'Bank of Abyssinia', amt: 'Amount (ETB)', min: 'Smallest: ETB {n}', a_telebirr: 'Telebirr phone number', a_bank: 'Bank account number', name: 'Name on the account', go: 'Request cash-out', gonow: 'Cash out now', note: 'The office pays by hand and you get a message when it is paid. The amount is held for you until then.', sending: 'Sending...', sent: 'Request sent. The amount is held for you.', wdone: 'Sent to your Etel Pay wallet', waiting: 'Waiting for the office', cancel: 'Cancel request', cdone: 'Cancelled. The money is back in your balance.', st_requested: 'Waiting', st_paid: 'Paid', st_rejected: 'Not paid', st_cancelled: 'Cancelled', ref: 'Reference', hist: 'Your cash-outs', none: 'No cash-outs yet', close: 'Close', fail: 'Could not load. Try again.', retry: 'Try again', nobal: 'Nothing to cash out yet', eAmt: 'Enter an amount.', eMin: 'The smallest cash-out is ETB {n}.', eMax: 'That is more than you can cash out.', eTb: 'Enter the Telebirr phone number, for example 0911223344.', eBank: 'Enter the bank account number (digits only).', eName: 'Enter the name on the account.', eOpen: 'You already have a cash-out waiting.', eGen: 'Could not send. Check the details and try again.' }, am: { title: '\u1308\u1295\u12d8\u1265 \u12a0\u12cd\u1323', bal: '\u121b\u12cd\u1323\u1275 \u12e8\u121a\u127d\u1209\u1275', way: '\u12c8\u12f4\u1275 \u12a5\u1295\u120b\u12ad\u120d\u12ce?', w_etelpay: '\u12e8\u12a2\u1275\u12a4\u120d \u1354\u12ed \u1266\u122d\u1233', s_etelpay: '\u12c8\u12f2\u12eb\u12cd\u1291 \u12c8\u12f0 \u1266\u122d\u1233\u12ce', w_telebirr: '\u1274\u120c\u1265\u122d', s_telebirr: '\u1260\u1262\u122e\u12cd \u12ed\u12a8\u1348\u120b\u120d', w_cbe: '\u1295\u130d\u12f5 \u1263\u1295\u12ad', s_cbe: '\u12e8\u12a2\u1275\u12ee\u1335\u12eb \u1295\u130d\u12f5 \u1263\u1295\u12ad', w_abyssinia: '\u12a0\u1262\u1232\u1292\u12eb', s_abyssinia: '\u1263\u1295\u12ad \u12a6\u134d \u12a0\u1262\u1232\u1292\u12eb', amt: '\u1218\u1320\u1295 (\u1265\u122d)', min: '\u12dd\u1245\u1270\u129b\u12cd\u1366 {n} \u1265\u122d', a_telebirr: '\u12e8\u1274\u120c\u1265\u122d \u1235\u120d\u12ad \u1241\u1325\u122d', a_bank: '\u12e8\u1263\u1295\u12ad \u1212\u1233\u1265 \u1241\u1325\u122d', name: '\u1260\u1212\u1233\u1261 \u120b\u12ed \u12eb\u1208\u12cd \u1235\u121d', go: '\u1308\u1295\u12d8\u1265 \u1208\u121b\u12cd\u1323\u1275 \u1320\u12ed\u1245', gonow: '\u12a0\u1201\u1295 \u12a0\u12cd\u1323', note: '\u1262\u122e\u12cd \u1260\u12a5\u1305 \u12ed\u12a8\u134d\u120b\u120d\u1364 \u1232\u12a8\u1348\u120d \u1218\u120d\u12d5\u12ad\u1275 \u12ed\u12f0\u122d\u1235\u12ce\u1273\u120d\u1362 \u12a5\u1235\u12a8\u12da\u12eb \u1218\u1320\u1291 \u1208\u12a5\u122d\u1235\u12ce \u1270\u12ed\u12de \u12ed\u1246\u12eb\u120d\u1362', sending: '\u1260\u1218\u120b\u12ad \u120b\u12ed...', sent: '\u1325\u12eb\u1244\u12cd \u1270\u120d\u12b3\u120d\u1362 \u1218\u1320\u1291 \u1208\u12a5\u122d\u1235\u12ce \u1270\u12ed\u12df\u120d\u1362', wdone: '\u12c8\u12f0 \u12a2\u1275\u12a4\u120d \u1354\u12ed \u1266\u122d\u1233\u12ce \u1270\u120d\u12b3\u120d', waiting: '\u1262\u122e\u12cd\u1295 \u1260\u1218\u1320\u1260\u1245 \u120b\u12ed', cancel: '\u1325\u12eb\u1244\u12cd\u1295 \u1230\u122d\u12dd', cdone: '\u1270\u1230\u122d\u12df\u120d\u1362 \u1308\u1295\u12d8\u1261 \u12c8\u12f0 \u1240\u122a \u1212\u1233\u1265\u12ce \u1270\u1218\u120d\u1237\u120d\u1362', st_requested: '\u1260\u1218\u1320\u1260\u1245 \u120b\u12ed', st_paid: '\u1270\u12a8\u134d\u120f\u120d', st_rejected: '\u12a0\u120d\u1270\u12a8\u1348\u1208\u121d', st_cancelled: '\u1270\u1230\u122d\u12df\u120d', ref: '\u121b\u1323\u1240\u123b', hist: '\u12e8\u12a5\u122d\u1235\u12ce \u1308\u1295\u12d8\u1265 \u121b\u12cd\u132b\u12ce\u127d', none: '\u1308\u1293 \u121d\u1295\u121d \u12e8\u1208\u121d', close: '\u12dd\u130b', fail: '\u1218\u132b\u1295 \u12a0\u120d\u1270\u127b\u1208\u121d\u1362 \u12a5\u1295\u12f0\u1308\u1293 \u12ed\u121e\u12ad\u1229\u1362', retry: '\u12a5\u1295\u12f0\u1308\u1293 \u121e\u12ad\u122d', nobal: '\u1208\u121b\u12cd\u1323\u1275 \u1308\u1293 \u1308\u1295\u12d8\u1265 \u12e8\u1208\u121d', eAmt: '\u1218\u1320\u1295 \u12eb\u1235\u1308\u1261\u1362', eMin: '\u12dd\u1245\u1270\u129b\u12cd \u121b\u12cd\u132b {n} \u1265\u122d \u1290\u12cd\u1362', eMax: '\u12a8\u121a\u12eb\u12c8\u1321\u1275 \u1218\u1320\u1295 \u1260\u120b\u12ed \u1290\u12cd\u1362', eTb: '\u12e8\u1274\u120c\u1265\u122d \u1235\u120d\u12ad \u1241\u1325\u122d \u12eb\u1235\u1308\u1261\u1363 \u1208\u121d\u1233\u120c 0911223344\u1362', eBank: '\u12e8\u1263\u1295\u12ad \u1212\u1233\u1265 \u1241\u1325\u122d \u12eb\u1235\u1308\u1261 (\u1241\u1325\u122e\u127d \u1265\u127b)\u1362', eName: '\u1260\u1212\u1233\u1261 \u120b\u12ed \u12eb\u1208\u12cd\u1295 \u1235\u121d \u12eb\u1235\u1308\u1261\u1362', eOpen: '\u1240\u12f5\u121e \u12e8\u121a\u1320\u1265\u1245 \u1325\u12eb\u1244 \u12a0\u1208\u12ce\u1275\u1362', eGen: '\u1218\u120b\u12ad \u12a0\u120d\u1270\u127b\u1208\u121d\u1362 \u1218\u1228\u1303\u12cd\u1295 \u12a0\u12ed\u1270\u12cd \u12a5\u1295\u12f0\u1308\u1293 \u12ed\u121e\u12ad\u1229\u1362' } };
  var WAYS = ['etelpay', 'telebirr', 'cbe', 'abyssinia'];
  var S = { data: null, way: 'etelpay', busy: false, failed: false, msg: '', bad: false, form: { amount: '', acct: '', name: '' } };
  function lang() { try { return localStorage.getItem('etel_lang') === 'am' ? 'am' : 'en'; } catch (e) { return 'en'; } }
  function tx(k, n) { var l = T[lang()] || T.en, v = l[k] == null ? T.en[k] : l[k]; return n == null ? v : String(v).replace('{n}', n); }
  function $(i) { return document.getElementById(i); }
  function esc(s) { return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'); }
  function ic(n) { return '<svg class="dpo-ic" aria-hidden="true" width="22" height="22"><use href="../img/etel-icons.svg#i-' + n + '"/></svg>'; }
  function birr(n) { return 'ETB ' + (Math.round((parseFloat(n) || 0) * 100) / 100).toLocaleString(undefined, { maximumFractionDigits: 2 }); }
  function token() { try { return (window.Auth && Auth.getToken) ? Auth.getToken() : (localStorage.getItem('etel_token') || ''); } catch (e) { return ''; } }
  function apiUrl() { return (window.ETEL && window.ETEL.api) ? window.ETEL.api : '/delivery/api/boot.php'; }
  function api(action, body) {
    return fetch(apiUrl(), { method: 'POST', headers: { 'Content-Type': 'application/json', 'Authorization': 'Bearer ' + token() }, body: JSON.stringify(Object.assign({ action: action }, body || {})) })
      .then(function (r) { return r.json().then(function (j) { j.__status = r.status; return j; }, function () { return { success: false, __status: r.status }; }); });
  }
  function dateOf(s) { return String(s || '').slice(0, 10); }
  function load(keep) {
    if (!keep) { S.data = null; S.failed = false; paint(); }
    return api('driver_payout_options', {}).then(function (j) {
      if (j && j.success) { S.data = j.data || {}; S.failed = false; if (!S.form.name && S.data.last) { S.form.name = S.data.last.account_name || ''; S.form.acct = S.data.last.account_number || ''; if (S.data.last.method) S.way = S.data.last.method; } }
      else if (!S.data) S.failed = true;
      paint();
    }, function () { if (!S.data) S.failed = true; paint(); });
  }
  function refreshApp() { try { if (typeof window.loadDriverProfile === 'function') window.loadDriverProfile(); } catch (e) { /* the next refresh shows it */ } try { if (window.EtelPullRefresh) window.EtelPullRefresh(); } catch (e2) { /* optional */ } }
  function open() {
    var el = $('dpo');
    if (!el) {
      el = document.createElement('div'); el.id = 'dpo'; el.setAttribute('role', 'dialog'); el.setAttribute('aria-modal', 'true'); el.setAttribute('aria-labelledby', 'dpo-h');
      el.addEventListener('click', onClick); el.addEventListener('input', onInput);
      document.addEventListener('keydown', function (e) { var d = $('dpo'); if (e.key === 'Escape' && d && !d.hidden) close(); });
      document.body.appendChild(el);
    }
    S.msg = ''; S.bad = false; S.busy = false; el.hidden = false; document.documentElement.setAttribute('data-dpo', '1');
    load(false);
    setTimeout(function () { var c = $('dpo-x'); if (c) c.focus(); }, 60);
  }
  function close() { var el = $('dpo'); if (el) el.hidden = true; document.documentElement.removeAttribute('data-dpo'); }
  function wayLabel(k) { return tx('w_' + k); }
  function histRow(h) {
    var cls = h.status === 'paid' ? ' ok' : h.status === 'requested' ? ' wait' : '', extra = h.status === 'paid' && h.reference ? tx('ref') + ' ' + h.reference : (h.status === 'rejected' && h.note ? h.note : '');
    return '<li class="dpo-h"><div class="dpo-hm"><b data-no-i18n>' + esc(birr(h.amount)) + '</b><span>' + esc(wayLabel(h.method)) + ' <span data-no-i18n>' + esc(h.account_number) + '</span></span>' + (extra ? '<span class="dpo-hx" data-no-i18n>' + esc(extra) + '</span>' : '') + '</div>' +
      '<div class="dpo-hs"><span class="dpo-chip' + cls + '">' + esc(tx('st_' + h.status)) + '</span><span class="dpo-d" data-no-i18n>' + esc(dateOf(h.created_at)) + '</span></div></li>';
  }
  function body() {
    var d = S.data;
    if (S.failed) return '<p class="dpo-p">' + esc(tx('fail')) + '</p><button type="button" class="dpo-link" data-a="retry">' + esc(tx('retry')) + '</button>';
    if (!d) return '<p class="dpo-p" role="status">' + esc(tx('sending')) + '</p>';
    var h = '<div class="dpo-bal"><span>' + esc(tx('bal')) + '</span><b data-no-i18n>' + esc(birr(d.available)) + '</b></div>', open = d.open;
    if (open) {
      h += '<div class="dpo-card"><b>' + esc(tx('waiting')) + '</b><div class="dpo-amt" data-no-i18n>' + esc(birr(open.amount)) + '</div><p class="dpo-p">' + esc(wayLabel(open.method)) + ' <span data-no-i18n>' + esc(open.account_number) + ' - ' + esc(open.account_name) + '</span></p>' +
        '<p class="dpo-p">' + esc(tx('note')) + '</p><button type="button" class="dpo-sec" data-a="cancel" data-id="' + esc(open.id) + '"' + (S.busy ? ' disabled' : '') + '>' + esc(tx('cancel')) + '</button></div>';
    } else if (!(d.available > 0)) {
      h += '<p class="dpo-p">' + esc(tx('nobal')) + '</p>';
    } else {
      var inst = S.way === 'etelpay';
      h += '<p class="dpo-q" id="dpo-q">' + esc(tx('way')) + '</p><div class="dpo-ways" role="radiogroup" aria-labelledby="dpo-q">' + WAYS.map(function (k) {
        return '<button type="button" role="radio" class="dpo-way' + (S.way === k ? ' on' : '') + '" aria-checked="' + (S.way === k) + '" data-way="' + k + '"><b>' + esc(wayLabel(k)) + '</b><span>' + esc(tx('s_' + k)) + '</span></button>';
      }).join('') + '</div>' +
        '<label class="dpo-l" for="dpo-amt">' + esc(tx('amt')) + '</label><input id="dpo-amt" class="dpo-in" type="text" inputmode="decimal" autocomplete="off" value="' + esc(S.form.amount) + '" data-f="amount"><span class="dpo-hint" data-no-i18n>' + (inst ? '' : esc(tx('min', Math.round(d.min || 100)))) + '</span>' +
        (inst ? '' : '<label class="dpo-l" for="dpo-acct">' + esc(tx(S.way === 'telebirr' ? 'a_telebirr' : 'a_bank')) + '</label><input id="dpo-acct" class="dpo-in" type="text" inputmode="numeric" autocomplete="off" value="' + esc(S.form.acct) + '" data-f="acct">' +
          '<label class="dpo-l" for="dpo-name">' + esc(tx('name')) + '</label><input id="dpo-name" class="dpo-in" type="text" autocomplete="name" value="' + esc(S.form.name) + '" data-f="name">' +
          '<p class="dpo-p">' + esc(tx('note')) + '</p>') +
        '<button type="button" class="dpo-main" data-a="go"' + (S.busy ? ' disabled' : '') + '>' + ic('check') + '<span>' + esc(tx(inst ? 'gonow' : 'go')) + '</span></button>';
    }
    h += '<p class="dpo-msg' + (S.bad ? ' bad' : '') + '" id="dpo-msg" role="status">' + esc(S.msg) + '</p>';
    var hist = d.history || [];
    h += '<h3 class="dpo-hh">' + esc(tx('hist')) + '</h3>' + (hist.length ? '<ul class="dpo-hl">' + hist.map(histRow).join('') + '</ul>' : '<p class="dpo-p">' + esc(tx('none')) + '</p>');
    return h;
  }
  function paint() {
    var el = $('dpo'); if (!el || el.hidden) return;
    var keep = document.activeElement && document.activeElement.getAttribute && document.activeElement.getAttribute('data-f'), pos = keep && document.activeElement.selectionStart;
    el.innerHTML = '<div class="dpo-bd" data-a="close"></div><div class="dpo-sheet"><div class="dpo-top"><h2 id="dpo-h">' + esc(tx('title')) + '</h2><button type="button" class="dpo-x" id="dpo-x" data-a="close" aria-label="' + esc(tx('close')) + '">' + ic('x') + '</button></div>' + body() + '</div>';
    if (keep) { var f = el.querySelector('[data-f="' + keep + '"]'); if (f) { f.focus(); try { f.setSelectionRange(pos, pos); } catch (e) { /* not all inputs */ } } }
  }
  function onInput(e) { var f = e.target.getAttribute && e.target.getAttribute('data-f'); if (f) S.form[f] = e.target.value; }
  function say(m, bad) { S.msg = m || ''; S.bad = !!bad; var e = $('dpo-msg'); if (e) { e.textContent = S.msg; e.className = 'dpo-msg' + (bad ? ' bad' : ''); try { e.scrollIntoView({ block: 'nearest' }); } catch (er) { /* ok */ } } }
  function check() {
    var d = S.data || {}, a = parseFloat(String(S.form.amount).replace(/,/g, '')), inst = S.way === 'etelpay', digits = String(S.form.acct).replace(/[^0-9]/g, '');
    if (!(a > 0)) return tx('eAmt');
    if (!inst && a < (d.min || 100)) return tx('eMin', Math.round(d.min || 100));
    if (a > (d.available || 0) + 0.0001) return tx('eMax');
    if (inst) return '';
    if (S.way === 'telebirr') { var t = digits; if (t.indexOf('251') === 0 && t.length === 12) t = '0' + t.slice(3); if (t.length === 9 && (t.charAt(0) === '9' || t.charAt(0) === '7')) t = '0' + t; if (!/^0[79][0-9]{8}$/.test(t)) return tx('eTb'); }
    else if (digits.length < 6 || digits.length > 20) return tx('eBank');
    if (String(S.form.name).trim().length < 2) return tx('eName');
    return '';
  }
  function go() {
    if (S.busy) return;
    var err = check(); if (err) { say(err, true); return; }
    var a = parseFloat(String(S.form.amount).replace(/,/g, '')), inst = S.way === 'etelpay';
    S.busy = true; say(tx('sending'), false); paint();
    var call = inst ? api('driver_cashout', { amount: a }) : api('driver_payout_request', { amount: a, method: S.way, account_number: S.form.acct, account_name: S.form.name });
    call.then(function (j) {
      S.busy = false;
      if (j && j.success) {
        S.form.amount = ''; S.msg = tx(inst ? 'wdone' : 'sent'); S.bad = false; refreshApp();
        try { if (typeof window.showDriverToast === 'function') window.showDriverToast(S.msg, 'ok'); } catch (e) { /* the sheet shows it */ }
        load(true);
      } else { var o = j && j.__status === 409; S.msg = o ? tx('eOpen') : tx('eGen'); S.bad = true; if (o) load(true); else paint(); }
    }, function () { S.busy = false; S.msg = tx('eGen'); S.bad = true; paint(); });
  }
  function cancel(id) {
    if (S.busy) return; S.busy = true; paint();
    api('driver_payout_cancel', { id: parseInt(id, 10) }).then(function (j) {
      S.busy = false;
      if (j && j.success) { S.msg = tx('cdone'); S.bad = false; refreshApp(); } else { S.msg = tx('eGen'); S.bad = true; }
      load(true);
    }, function () { S.busy = false; S.msg = tx('eGen'); S.bad = true; paint(); });
  }
  function onClick(e) {
    var w = e.target.closest && e.target.closest('[data-way]'); if (w) { S.way = w.getAttribute('data-way'); S.msg = ''; paint(); return; }
    var b = e.target.closest && e.target.closest('[data-a]'); if (!b) return; var a = b.getAttribute('data-a');
    if (a === 'close') close(); else if (a === 'go') go(); else if (a === 'retry') load(false); else if (a === 'cancel') cancel(b.getAttribute('data-id'));
  }
  /* The frozen bundle defines openCashoutModal (the old prompt() box) AFTER this script runs, so take the name over again until the page has settled. */
  function takeOver() { if (window.openCashoutModal !== open) { if (typeof window.openCashoutModal === 'function' && !window.__etelOldCashout) window.__etelOldCashout = window.openCashoutModal; window.openCashoutModal = open; } }
  window.etelOpenPayout = open;
  takeOver(); window.addEventListener('load', takeOver); var n = 0, iv = setInterval(function () { takeOver(); if (++n > 20) clearInterval(iv); }, 500);
})();
