/* ETEL Driver D10: the Documents pop-up and the "Fix my documents" line on Home (Phase 2, screens not drawn yet). Additive script; the frozen bundle is not touched.
   Replaces the old dark and gold "Compliance Documents" box (openComplianceDocuments and openComplianceDocSubmitForm) with one clean list: Insurance, Technical inspection, Road fund,
   each with its end date and a status (OK, Soon = 30 days or less, Expired, In review, Missing). A row opens the form for that document: end date, photo, "Send for review".
   Same server actions as before: driver_get_compliance_status and driver_submit_compliance_document (photo uploaded with the old driverUploadReceiptPhoto, the admin reviews it).
   On Home a one-line "Fix my documents" row shows when a document is Expired, Soon or Missing (not while In review) and opens this pop-up. Server text goes through esc. No server change. */
(function () {
  'use strict';
  if (window.__etelDriverDocs) return; window.__etelDriverDocs = true;
  var T = {
    en: { docs: 'Documents', insurance: 'Insurance', tech: 'Technical inspection', road: 'Road fund', licence: 'Driving licence', ok: 'OK', soon: 'Soon', missing: 'Missing', expired: 'Expired', review: 'In review',
      ends: 'Ends', ended: 'Ended', renew: 'renew now', none: 'Not added', waiting: 'Waiting for review', back: 'Back', expiry: 'End date on the document', photo: 'Photo of the document',
      add: 'Add photo', change: 'Photo added. Tap to change.', send: 'Send for review', sending: 'Sending...', note: 'The admin checks each document before it counts on a traffic check.',
      needDate: 'Pick the end date printed on the document.', needFuture: 'The end date must be today or later.', needPhoto: 'Add a photo of the document.', fail: 'Could not send. Try again.', sent: 'Sent. The admin will check it.',
      err: 'Could not load your documents.', retry: 'Try again', load: 'Loading...', fix: 'Fix my documents' },
    am: { docs: '\u1230\u1290\u12f6\u127d', insurance: '\u12a2\u1295\u1239\u122b\u1295\u1235', tech: '\u12e8\u1274\u12ad\u1292\u12ad \u121d\u122d\u1218\u122b', road: '\u12e8\u1218\u1295\u1308\u12f5 \u1348\u1295\u12f5', licence: '\u1218\u1295\u1303 \u1348\u1243\u12f5', ok: '\u12f0\u1205\u1293', soon: '\u1260\u1245\u122d\u1261', missing: '\u12ed\u130e\u12f5\u120b\u120d', expired: '\u12a0\u120d\u124b\u120d', review: '\u1260\u130d\u121d\u1308\u121b \u120b\u12ed',
      ends: '\u12eb\u1260\u1243\u120d', ended: '\u12a0\u1265\u1245\u1277\u120d', renew: '\u12a0\u1201\u1295 \u12eb\u12f5\u1231', none: '\u12a0\u120d\u1270\u1328\u1218\u1228\u121d', waiting: '\u130d\u121d\u1308\u121b \u1260\u1218\u1320\u1260\u1245 \u120b\u12ed', back: '\u1270\u1218\u1208\u1235', expiry: '\u1260\u1230\u1290\u12f1 \u120b\u12ed \u12eb\u1208\u12cd \u12e8\u121b\u1265\u1242\u12eb \u1240\u1295', photo: '\u12e8\u1230\u1290\u12f1 \u134e\u1276',
      add: '\u134e\u1276 \u12eb\u12ad\u1209', change: '\u134e\u1276 \u1273\u12ad\u120f\u120d\u1362 \u1208\u1218\u1240\u12e8\u122d \u12ed\u1295\u12a9\u1362', send: '\u1208\u130d\u121d\u1308\u121b \u12ed\u120b\u12a9', sending: '\u1260\u1218\u120b\u12ad \u120b\u12ed...', note: '\u12a0\u1235\u1270\u12f3\u12f3\u122a\u12cd \u12a5\u12eb\u1295\u12f3\u1295\u12f1\u1295 \u1230\u1290\u12f5 \u12a8\u1218\u1246\u1320\u1229 \u1260\u134a\u1275 \u12ed\u1348\u1275\u123b\u120d\u1362',
      needDate: '\u1260\u1230\u1290\u12f1 \u120b\u12ed \u12e8\u1273\u1270\u1218\u12cd\u1295 \u12e8\u121b\u1265\u1242\u12eb \u1240\u1295 \u12ed\u121d\u1228\u1321\u1362', needFuture: '\u12e8\u121b\u1265\u1242\u12eb \u1240\u1291 \u12db\u122c \u12c8\u12ed\u121d \u12a8\u12da\u12eb \u1260\u128b\u120b \u1218\u1206\u1295 \u12a0\u1208\u1260\u1275\u1362', needPhoto: '\u12e8\u1230\u1290\u12f1\u1295 \u134e\u1276 \u12eb\u12ad\u1209\u1362', fail: '\u1218\u120b\u12ad \u12a0\u120d\u1270\u127b\u1208\u121d\u1362 \u12a5\u1295\u12f0\u1308\u1293 \u12ed\u121e\u12ad\u1229\u1362', sent: '\u1270\u120d\u12b3\u120d\u1362 \u12a0\u1235\u1270\u12f3\u12f3\u122a\u12cd \u12ed\u1348\u1275\u1238\u12cb\u120d\u1362',
      err: '\u1230\u1290\u12f6\u127d\u12ce\u1295 \u1218\u132b\u1295 \u12a0\u120d\u1270\u127b\u1208\u121d\u1362', retry: '\u12a5\u1295\u12f0\u1308\u1293 \u121e\u12ad\u122d', load: '\u1260\u1218\u132b\u1295 \u120b\u12ed...', fix: '\u1230\u1290\u12f6\u127c\u1295 \u12a0\u1235\u1270\u12ab\u12ad\u120d' }
  };
  var MON = { en: ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'], am: ['\u1303\u1295\u12e9', '\u134c\u1265\u1229', '\u121b\u122d\u127d', '\u12a4\u1355\u122a', '\u121c\u12ed', '\u1301\u1295', '\u1301\u120b\u12ed', '\u12a6\u1308\u1235', '\u1234\u1355\u1274', '\u12a6\u12ad\u1276', '\u1296\u126c\u121d', '\u12f2\u1234\u121d'] };
  var DOCS = [['insurance', 'insurance', 'shield'], ['technical_inspection', 'tech', 'check'], ['road_fund', 'road', 'receipt'], ['driving_licence', 'licence', 'idcard']];
  var S = { data: null, failed: false, loading: false, at: 0, file: null, busy: false, mine: false, key: '', timer: null };
  function lang() { try { return localStorage.getItem('etel_lang') === 'am' ? 'am' : 'en'; } catch (e) { return 'en'; } }
  function tx(k) { var l = T[lang()] || T.en; return l[k] == null ? T.en[k] : l[k]; }
  function $(i) { return document.getElementById(i); }
  function esc(s) { return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'); }
  function ic(n) { return '<svg class="d10-ic" aria-hidden="true" width="22" height="22"><use href="../img/etel-icons.svg#i-' + n + '"/></svg>'; }
  function nd(s) { return '<span data-no-i18n>' + esc(s) + '</span>'; }
  function today() { var n = new Date(); return n.getFullYear() + '-' + (n.getMonth() < 9 ? '0' : '') + (n.getMonth() + 1) + '-' + (n.getDate() < 10 ? '0' : '') + n.getDate(); }
  function nice(iso) { var m = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(iso || '')); if (!m) return String(iso || ''); return parseInt(m[3], 10) + ' ' + MON[lang()][parseInt(m[2], 10) - 1] + ' ' + m[1]; }
  function daysLeft(iso) { var m = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(iso || '')); if (!m) return null; var end = new Date(parseInt(m[1], 10), parseInt(m[2], 10) - 1, parseInt(m[3], 10)), n = new Date(), t0 = new Date(n.getFullYear(), n.getMonth(), n.getDate()); return Math.round((end.getTime() - t0.getTime()) / 86400000); }
  function token() { try { return (window.Auth && Auth.getToken) ? Auth.getToken() : (localStorage.getItem('etel_token') || ''); } catch (e) { return ''; } }
  function apiUrl() { return (window.ETEL && window.ETEL.api) ? window.ETEL.api : '/delivery/api/boot.php'; }
  /* state of one document: ok | soon | expired | review | missing */
  function stateOf(k) {
    var d = (S.data && S.data[k]) || {};
    if (d.pending) return { s: 'review', d: d };
    if (d.status === 'valid' && d.expiry_date) { var n = daysLeft(d.expiry_date); return { s: (n !== null && n <= 30) ? 'soon' : 'ok', d: d }; }
    if (d.status === 'expired' && d.expiry_date) return { s: 'expired', d: d };
    return { s: 'missing', d: d };
  }
  var CLS = { ok: 'ok', soon: 'warn', expired: 'bad', missing: 'bad', review: 'info' };
  function sub(st) {
    var d = st.d;
    if (st.s === 'review') return '<span>' + esc(tx('waiting')) + '</span>' + (d.pending && d.pending.requested_expiry_date ? ' \u00b7 <span>' + esc(tx('ends')) + '</span> ' + nd(nice(d.pending.requested_expiry_date)) : '');
    if (st.s === 'ok') return '<span>' + esc(tx('ends')) + '</span> ' + nd(nice(d.expiry_date));
    if (st.s === 'soon') return '<span>' + esc(tx('ends')) + '</span> ' + nd(nice(d.expiry_date)) + ' \u00b7 <span>' + esc(tx('renew')) + '</span>';
    if (st.s === 'expired') return '<span>' + esc(tx('ended')) + '</span> ' + nd(nice(d.expiry_date)) + ' \u00b7 <span>' + esc(tx('renew')) + '</span>';
    return '<span>' + esc(tx('none')) + '</span>';
  }
  function api(action, body, ok, bad) {
    fetch(apiUrl(), { method: 'POST', headers: { 'Content-Type': 'application/json', 'Authorization': 'Bearer ' + token() }, body: JSON.stringify(Object.assign({ action: action }, body || {})) })
      .then(function (r) { return r.json(); }).then(function (j) { if (j && j.success) ok(j.data || {}); else bad((j && j.message) || ''); }, function () { bad(''); });
  }
  function load(cb, force) {
    if (!token()) return; if (S.loading) return; if (!force && S.data && Date.now() - S.at < 60000) { if (cb) cb(); return; }
    S.loading = true;
    api('driver_get_compliance_status', {}, function (d) { S.loading = false; S.data = d.documents || {}; S.failed = false; S.at = Date.now(); if (cb) cb(); paintBanner(); },
      function () { S.loading = false; S.failed = true; if (cb) cb(); });
  }
  /* ---------- the pop-up ---------- */
  function put(html) { var b = $('drv-modal-body'); if (b) b.innerHTML = '<div class="d10-docs">' + html + '</div>'; }
  function listHtml() {
    if (S.failed && !S.data) return '<div class="d10-msg" role="status"><span>' + esc(tx('err')) + '</span> <button type="button" class="d10-link" data-retry="1">' + esc(tx('retry')) + '</button></div>';
    if (!S.data) return '<div class="d10-msg" role="status">' + esc(tx('load')) + '</div>';
    return '<div class="d10-list">' + DOCS.map(function (x) {
      var st = stateOf(x[0]);
      var inner = '<span class="d10-ico">' + ic(x[2]) + '</span><span class="d10-main"><b>' + esc(tx(x[1])) + '</b><span class="d10-sub">' + sub(st) + '</span></span><span class="d10-st ' + CLS[st.s] + '">' + esc(tx(st.s)) + '</span>';
      return st.s === 'review' ? '<div class="d10-row" role="group">' + inner + '</div>' : '<button type="button" class="d10-row" data-doc="' + x[0] + '">' + inner + '</button>';   /* a document in review cannot be sent again */
    }).join('') + '</div><p class="d10-note">' + esc(tx('note')) + '</p>';
  }
  function formHtml(k) {
    var x = DOCS.filter(function (d) { return d[0] === k; })[0]; if (!x) return listHtml();
    return '<button type="button" class="d10-back" data-act="back">' + ic('left') + '<span>' + esc(tx('back')) + '</span></button><h3 class="d10-h3">' + esc(tx(x[1])) + '</h3>' +
      '<label class="d10-l" for="d10-date">' + esc(tx('expiry')) + '</label><input class="d10-in" id="d10-date" type="date" min="' + today() + '">' +
      '<span class="d10-l">' + esc(tx('photo')) + '</span><button type="button" class="d10-photo" id="d10-photo" data-act="photo">' + ic('camera') + '<span>' + esc(tx('add')) + '</span></button><input type="file" id="d10-file" accept="image/*" hidden>' +
      '<div class="d10-msgline" id="d10-msg" role="status"></div><button type="button" class="d10-send" id="d10-go" data-act="send">' + esc(tx('send')) + '</button>';
  }
  function open(o) {
    S.file = null; S.busy = false; S.key = '';
    if (typeof window.openDriverModal !== 'function') return;
    window.openDriverModal(tx('docs'), '<div class="d10-docs"></div>'); var b = $('drv-modal-box'); if (b) b.classList.remove('tw-on'); S.mine = true;
    put(listHtml());
    load(function () { if (!S.mine) return; if (o && o.doc && S.data && stateOf(o.doc).s !== 'review') { S.key = o.doc; put(formHtml(o.doc)); } else put(listHtml()); }, true);
  }
  function msg(t, bad) { var m = $('d10-msg'); if (!m) return; m.textContent = t || ''; m.className = 'd10-msgline' + (bad ? ' bad' : ''); }
  function send() {
    if (S.busy) return; var k = S.key, date = ($('d10-date') || {}).value || '';
    if (!date) { msg(tx('needDate'), true); return; } if (date < today()) { msg(tx('needFuture'), true); return; } if (!S.file) { msg(tx('needPhoto'), true); return; }
    if (typeof window.driverUploadReceiptPhoto !== 'function' || typeof window.drvApi !== 'function') { msg(tx('fail'), true); return; }
    S.busy = true; var go = $('d10-go'); if (go) { go.disabled = true; go.textContent = tx('sending'); } msg('');
    function fail(m) { S.busy = false; var g = $('d10-go'); if (g) { g.disabled = false; g.textContent = tx('send'); } msg(m || tx('fail'), true); }
    window.driverUploadReceiptPhoto(S.file, 'driver_' + k + '_photo').then(function (url) {
      window.drvApi('driver_submit_compliance_document', { doc_type: k, expiry_date: date, receipt_url: url }, function () {
        S.busy = false; S.key = ''; if (typeof window.showDriverToast === 'function') window.showDriverToast(tx('sent'), 'ok');
        window.dispatchEvent(new CustomEvent('etel:docs-changed')); S.at = 0; load(function () { if (S.mine) put(listHtml()); }, true);
      }, fail);
    }, function (e) { fail(e && e.message); });
  }
  function onClick(e) {
    var t = e.target; if (!t.closest || !t.closest('#drv-modal-box .d10-docs')) return;
    var b;
    if ((b = t.closest('[data-retry]'))) { put(listHtml()); load(function () { put(listHtml()); }, true); return; }
    if ((b = t.closest('[data-doc]'))) { S.key = b.getAttribute('data-doc'); S.file = null; put(formHtml(S.key)); return; }
    if (!(b = t.closest('[data-act]'))) return; var a = b.getAttribute('data-act');
    if (a === 'back') { S.key = ''; put(listHtml()); } else if (a === 'photo') { var f = $('d10-file'); if (f) f.click(); } else if (a === 'send') send();
  }
  function onChange(e) {
    if (e.target && e.target.id === 'd10-file' && e.target.files && e.target.files[0]) { S.file = e.target.files[0]; var p = $('d10-photo'); if (p) { var s = p.querySelector('span'); if (s) s.textContent = tx('change'); p.classList.add('has'); } }
  }
  /* ---------- the Home line ---------- */
  function needs() { var r = []; if (!S.data) return r; DOCS.forEach(function (x) { var s = stateOf(x[0]).s; if (s === 'expired' || s === 'soon' || s === 'missing') r.push(x); }); return r; }
  function paintBanner() {
    var home = $('d2-home'); if (!home) return; var el = $('d10-fix');
    var n = needs();
    if (!el) { el = document.createElement('button'); el.type = 'button'; el.id = 'd10-fix'; el.className = 'd10-fix'; el.hidden = true; el.addEventListener('click', function () { open(null); });
      var slot = $('d2-slot-debt'); if (slot && slot.parentNode) slot.parentNode.insertBefore(el, slot.nextSibling); else home.appendChild(el); }
    var names = n.map(function (x) { return '<span>' + esc(tx(x[1])) + '</span>'; }).join(', ');
    var h = ic('alert') + '<span class="d10-fmain"><b>' + esc(tx('fix')) + '</b><span class="d10-sub">' + names + '</span></span>' + ic('right');
    var sig = lang() + '|' + h; el.hidden = !n.length; if (el.getAttribute('data-sig') !== sig) { el.setAttribute('data-sig', sig); el.innerHTML = h; }
  }
  function tick() { paintBanner(); if ($('d2-home') && token() && !S.loading && (S.data === null && !S.failed || Date.now() - S.at > 300000)) load(null, false); }
  function apply() {
    if (apply.done) return; apply.done = true;
    window.openComplianceDocuments = function (o) { open(o && o.doc ? o : null); };
    window.openComplianceDocSubmitForm = function (k) { open({ doc: k }); };
    window.EtelDocs = { open: open };
    var od = window.openDriverModal;   /* a pop-up that is not ours: stop treating the box as ours */
    if (typeof od === 'function' && !od.__d10) { window.openDriverModal = function () { S.mine = false; return od.apply(this, arguments); }; window.openDriverModal.__d10 = true; }
  }
  function install() {
    document.addEventListener('click', onClick); document.addEventListener('change', onChange);
    window.addEventListener('etel:lang', function () { var el = $('d10-fix'); if (el) el.removeAttribute('data-sig'); paintBanner(); });
    window.addEventListener('etel:docs-changed', function () { S.at = 0; });
    if (typeof window.openDriverModal === 'function' && typeof window.drvApi === 'function') apply(); else window.addEventListener('etel:bundle-ready', apply, { once: true });
    setInterval(tick, 1500);
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', install); else install();
})();
