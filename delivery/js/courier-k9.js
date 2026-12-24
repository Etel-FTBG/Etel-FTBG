/* ETEL Courier K9 - Waiting for approval and documents (Phase 2, screen 12). No server change. Phones only.
   The waiting card (courier-approval.js) and the documents form and banner (courier-docs.js) stay the real ones, so nothing is lost: this file only re-dresses them.
   Waiting card: "Almost ready", the admin's fix request in a red box, vehicle line, one list of documents with OK / Fix / Needed (from the existing courier_docs_get),
   ONE gold button ("Fix my documents" / "Send my documents") that opens the real form. Check again and Sign out become quiet buttons.
   Amharic is a DRAFT until a native speaker checks it; texts that this file does not know stay in English. */
(function () {
  'use strict';
  var AM = { 'Almost ready': '\u120a\u1328\u122d\u1231 \u1290\u12cd', 'An ETEL admin checks new couriers, most within 1 day. You can go online once you are approved. We check again by ourselves.': '\u12e8\u12a2\u1274\u120d \u12a0\u1235\u1270\u12f3\u12f3\u122a \u12a0\u12f2\u1235 \u1270\u120b\u120b\u12aa\u12ce\u127d\u1295 \u12ed\u1348\u1275\u123b\u120d\u1364 \u12a0\u1265\u12db\u129b\u12cd \u12601 \u1240\u1295 \u12cd\u1235\u1325\u1362 \u12a8\u1338\u12f0\u1241 \u1260\u128b\u120b \u1218\u1235\u1218\u122d \u120b\u12ed \u1218\u130d\u1263\u1275 \u12ed\u127d\u120b\u1209\u1362 \u1260\u122b\u1233\u127d\u1295 \u12a5\u1295\u12f0\u1308\u1293 \u12a5\u1295\u1348\u1275\u123b\u1208\u1295\u1362', 'Application not approved': '\u121b\u1218\u120d\u12a8\u127b\u12ce \u12a0\u120d\u1338\u12f0\u1240\u121d', 'Check again': '\u12a5\u1295\u12f0\u1308\u1293 \u1348\u1275\u123d', 'Sign out': '\u12cd\u1323', 'Documents': '\u1230\u1290\u12f6\u127d', 'Your courier ID': '\u12e8\u1270\u120b\u120b\u12aa \u1218\u1273\u12c8\u1242\u12eb\u12ce', 'The admin asked for a fix': '\u12a0\u1235\u1270\u12f3\u12f3\u122a\u12cd \u121b\u1235\u1270\u12ab\u12a8\u12eb \u1320\u12ed\u124b\u120d', 'OK': '\u1270\u1320\u1293\u124b\u120d', 'Fix': '\u12a0\u1235\u1270\u12ab\u12ad\u120d', 'Needed': '\u12eb\u1235\u1348\u120d\u130b\u120d', 'ID card': '\u1218\u1273\u12c8\u1242\u12eb', 'Selfie': '\u12e8\u122b\u1235 \u134e\u1276', 'Driving licence': '\u1218\u1295\u1303 \u1348\u1243\u12f5', 'Plate number': '\u12e8\u1230\u120c\u12f3 \u1241\u1325\u122d', 'Vehicle photos': '\u12e8\u1270\u123d\u12a8\u122d\u12ab\u122a \u134e\u1276\u12ce\u127d', 'Emergency contact': '\u12e8\u12a0\u12f0\u130b \u130a\u12dc \u1270\u1320\u122a', 'Other': '\u120c\u120b', 'Send my documents': '\u1230\u1290\u12f6\u127c\u1295 \u120b\u12ad', 'Change my documents': '\u1230\u1290\u12f6\u127c\u1295 \u1240\u12ed\u122d', 'Fix my documents': '\u1230\u1290\u12f6\u127c\u1295 \u12a0\u1235\u1270\u12ab\u12ad\u120d', 'Please fix your documents': '\u12a5\u1263\u12ad\u12ce \u1230\u1290\u12f6\u127d\u12ce\u1295 \u12eb\u1235\u1270\u12ab\u12ad\u1209', 'Fix now': '\u12a0\u1201\u1295 \u12a0\u1235\u1270\u12ab\u12ad\u120d', 'Your documents': '\u1230\u1290\u12f6\u127d\u12ce', 'Identity': '\u121b\u1295\u1290\u1275', 'Kind of ID': '\u12e8\u1218\u1273\u12c8\u1242\u12eb \u12d3\u12ed\u1290\u1275', 'ID number': '\u12e8\u1218\u1273\u12c8\u1242\u12eb \u1241\u1325\u122d', 'ID photo': '\u12e8\u1218\u1273\u12c8\u1242\u12eb \u134e\u1276', 'Selfie (your face)': '\u12e8\u122b\u1235 \u134e\u1276 (\u134a\u1275\u12ce)', 'Vehicle': '\u1270\u123d\u12a8\u122d\u12ab\u122a', 'Send to ETEL': '\u12c8\u12f0 \u12a2\u1274\u120d \u120b\u12ad', 'Close': '\u12dd\u130b', 'Name': '\u1235\u121d', 'Phone': '\u1235\u120d\u12ad', 'Please fix': '\u12eb\u1235\u1270\u12ab\u12ad\u1209' };
  var ROWS = [['id', 'ID card'], ['selfie', 'Selfie'], ['licence', 'Driving licence'], ['plate', 'Plate number'], ['vehicle_photos', 'Vehicle photos'], ['emergency', 'Emergency contact']];
  var D = null, busy = false, lastAt = 0;
  function lang() { try { return (localStorage.getItem('etel_lang') || 'en').indexOf('am') === 0 ? 'am' : 'en'; } catch (e) { return 'en'; } }
  function T(s) { return lang() === 'am' && AM[s] ? AM[s] : s; }
  function esc(s) { return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'); }
  function setText(el, t) { if (el && el.textContent !== t) el.textContent = t; }
  function $(id) { return document.getElementById(id); }
  function fixItems() { return (D && D.fix && D.fix.status === 'open' && D.fix.items) ? D.fix.items : []; }
  function load(cb) {
    if (busy || typeof Auth === 'undefined' || !Auth.isLoggedIn || !Auth.isLoggedIn()) return;
    busy = true; lastAt = Date.now();
    fetch(ETEL.api + '?action=courier_docs_get', { method: 'POST', headers: { 'Content-Type': 'application/json', 'Authorization': 'Bearer ' + Auth.getToken() }, body: JSON.stringify({ action: 'courier_docs_get' }) })
      .then(function (r) { return r.json(); }).then(function (r) { if (r && r.success && r.data) D = r.data; })
      .catch(function () { /* the card still works without the list */ }).then(function () { busy = false; skin(); if (cb) cb(); });
  }
  function status(key) { return fixItems().indexOf(key) >= 0 ? 'fix' : ((D.missing || []).indexOf(key) >= 0 ? 'need' : 'ok'); }
  function rowsHtml() {
    var h = '', any = false;
    ROWS.forEach(function (r) {
      var k = r[0]; if (k === 'licence' && !D.needs_licence) return; if (k === 'plate' && !D.needs_plate) return; if (k === 'vehicle_photos' && !D.needs_vehicle_photos) return;
      var s = status(k), word = s === 'fix' ? 'Fix' : s === 'need' ? 'Needed' : 'OK';
      h += '<li class="k9-' + s + '"><span class="k9-t">' + esc(T(r[1])) + '</span><b class="k9-s">' + esc(T(word)) + '</b></li>'; any = true;
    });
    if (fixItems().indexOf('other') >= 0) h += '<li class="k9-fix"><span class="k9-t">' + esc(T('Other')) + '</span><b class="k9-s">' + esc(T('Fix')) + '</b></li>';
    return any || h ? '<h3 class="k9-h">' + esc(T('Documents')) + '</h3><ul class="k9-list">' + h + '</ul>' : '';
  }
  function words(root) {
    if (lang() !== 'am' || !root) return;
    var w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, null), n;
    while ((n = w.nextNode())) { var v = n.nodeValue.trim(); if (v && AM[v] && n.nodeValue.indexOf(AM[v]) < 0) n.nodeValue = n.nodeValue.replace(v, AM[v]); }
  }
  function skin() {
    var box = $('cap-box');
    if (box) {
      box.setAttribute('data-k9', '1');
      var title = $('cap-title'), rejected = title && /not approved/i.test(title.textContent);
      if (title && !rejected && D && D.approval_status !== 'rejected') {
        setText(title, T('Almost ready'));
        var p = title.nextElementSibling;
        if (p && p.tagName === 'P') setText(p, T('An ETEL admin checks new couriers, most within 1 day. You can go online once you are approved. We check again by ourselves.'));
      } else if (title && rejected) setText(title, T('Application not approved'));
      var again = $('cap-again'), old = $('k9-docs');
      if (D && again && again.parentNode) {
        var h = '';
        var it = fixItems();
        if (it.length) { var L = D.labels || {}, note = D.fix && D.fix.note ? ' "' + esc(D.fix.note) + '"' : ''; h += '<div class="k9-fixbox" role="alert"><b>' + esc(T('The admin asked for a fix')) + '</b><span>' + esc(it.map(function (k) { return L[k] || k; }).join(', ')) + '.' + note + '</span></div>'; }
        var veh = String(D.vehicle_type || '').replace(/_/g, ' '), plate = D.plate_number || '';
        if (veh || plate) h += '<div class="k9-veh"><b>' + esc(veh.charAt(0).toUpperCase() + veh.slice(1)) + (plate ? ' \u00b7 ' + esc(plate) : '') + '</b></div>';
        h += rowsHtml();
        var sig = h + (D.fix ? D.fix.status : '');
        if (!old) { old = document.createElement('div'); old.id = 'k9-docs'; again.parentNode.insertBefore(old, $('cdx-cap') || again); }
        if (old.getAttribute('data-sig') !== sig) { old.innerHTML = h; old.setAttribute('data-sig', sig); }
        var b = box.querySelector('#cdx-cap [data-cdx-open]');
        if (b) { var want = T(it.length ? 'Fix my documents' : ((D.missing || []).length ? 'Send my documents' : 'Change my documents')); if (b.textContent !== want) b.textContent = want; b.classList.add('k9-gold'); }
      }
      if (again) again.classList.toggle('k9-gold', !box.querySelector('[data-cdx-open]'));   // a page without the documents script: Check again is the main button
      words(box);
    }
    var fb = document.querySelector('#cdx button');
    if (fb) {   // an older script writes inline "important" colours here; the banner button gets its own, readable pair on both themes
      var light = document.body.classList.contains('etel-light'), fg = light ? '#ffffff' : '#061230', bg = light ? '#0B4CB3' : '#4D94FF';
      if (fb.style.getPropertyValue('color') !== fg) { fb.style.setProperty('color', fg, 'important'); fb.style.setProperty('-webkit-text-fill-color', fg, 'important'); fb.style.setProperty('background', bg, 'important'); }
    }
    words($('cdx')); words($('cdf'));
  }
  function init() {
    document.documentElement.setAttribute('data-k9', '1');
    var d = null;
    new MutationObserver(function () { clearTimeout(d); d = setTimeout(function () { skin(); if (($('cap-box') || $('cdf')) && Date.now() - lastAt > 20000) load(); }, 60); }).observe(document.body, { childList: true, subtree: true });
    setInterval(function () { if ($('cap-box') && Date.now() - lastAt > 20000) load(); skin(); }, 3000);
    setTimeout(function () { if ($('cap-box')) load(); }, 1500);
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
})();
