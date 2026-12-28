/* ETEL Driver D8: the Profile tab (Phase 2, picture 11). Additive script; the frozen bundle is not touched.
   A clear top: avatar, name, phone and "Verified"; Rating / Trips / Priority; the vehicle card; Documents with an end date and a status (OK, Soon = 30 days or less, Expired,
   In review, Missing) from driver_get_compliance_status; the Extra job card; Invite. Everything else on the old Profile page (service classes, payment, support, language,
   two-step, privacy, printer, display size, fix app, exit) stays below, unchanged. A document row opens the OLD submit form (same upload, same admin review).
   The name, rating, trips, priority, plate and avatar are read from the old Profile elements that driver.js already fills. No fee percent. No server change. */
(function () {
  'use strict';
  if (window.__etelDriverProfile) return; window.__etelDriverProfile = true;
  var T = {
    en: { docs: 'Documents', insurance: 'Insurance', tech: 'Technical inspection', road: 'Road fund', licence: 'Driving licence', ok: 'OK', soon: 'Soon', missing: 'Missing', expired: 'Expired', review: 'In review',
      ends: 'Ends', ended: 'Ended', renew: 'renew now', none: 'Not added', waiting: 'Waiting for review', rating: 'Rating', trips: 'Trips', priority: 'Priority', verified: 'Verified',
      finish: 'Finish registration', finishSub: 'Add your vehicle details to start driving', invite: 'Invite', inviteSub: 'Invite a friend to drive with Etel', editVeh: 'Update vehicle info',
      err: 'Could not load your documents.', retry: 'Try again', load: 'Loading...' },
    am: { docs: '\u1230\u1290\u12f6\u127d', insurance: '\u12a2\u1295\u1239\u122b\u1295\u1235', tech: '\u12e8\u1274\u12ad\u1292\u12ad \u121d\u122d\u1218\u122b', road: '\u12e8\u1218\u1295\u1308\u12f5 \u1348\u1295\u12f5', licence: '\u1218\u1295\u1303 \u1348\u1243\u12f5', ok: '\u12f0\u1205\u1293', soon: '\u1260\u1245\u122d\u1261', missing: '\u12ed\u130e\u12f5\u120b\u120d', expired: '\u12a0\u120d\u124b\u120d', review: '\u1260\u130d\u121d\u1308\u121b \u120b\u12ed',
      ends: '\u12eb\u1260\u1243\u120d', ended: '\u12a0\u1265\u1245\u1277\u120d', renew: '\u12a0\u1201\u1295 \u12eb\u12f5\u1231', none: '\u12a0\u120d\u1270\u1328\u1218\u1228\u121d', waiting: '\u130d\u121d\u1308\u121b \u1260\u1218\u1320\u1260\u1245 \u120b\u12ed', rating: '\u12f0\u1228\u1303', trips: '\u1309\u12de\u12ce\u127d', priority: '\u1245\u12f5\u121a\u12eb', verified: '\u12e8\u1270\u1228\u130b\u1308\u1320',
      finish: '\u121d\u12dd\u1308\u1263\u12ce\u1295 \u12eb\u1320\u1293\u1245\u1241', finishSub: '\u121b\u123d\u12a8\u122d\u12a8\u122d \u1208\u1218\u1300\u1218\u122d \u12e8\u1270\u123d\u12a8\u122d\u12ab\u122a\u12ce\u1295 \u12dd\u122d\u12dd\u122d \u12eb\u12ad\u1209', invite: '\u130b\u1265\u12dd', inviteSub: '\u1313\u12f0\u129b\u12ce\u1295 \u12a8\u12a2\u1275\u12a4\u120d \u130b\u122d \u12a5\u1295\u12f2\u12eb\u123d\u12a8\u1228\u12ad\u122d \u12ed\u130b\u1265\u12d9', editVeh: '\u12e8\u1270\u123d\u12a8\u122d\u12ab\u122a \u1218\u1228\u1303 \u12eb\u12d8\u121d\u1291',
      err: '\u1230\u1290\u12f6\u127d\u12ce\u1295 \u1218\u132b\u1295 \u12a0\u120d\u1270\u127b\u1208\u121d\u1362', retry: '\u12a5\u1295\u12f0\u1308\u1293 \u121e\u12ad\u122d', load: '\u1260\u1218\u132b\u1295 \u120b\u12ed...' }
  };
  var MON = { en: ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'], am: ['\u1303\u1295\u12e9', '\u134c\u1265\u1229', '\u121b\u122d\u127d', '\u12a4\u1355\u122a', '\u121c\u12ed', '\u1301\u1295', '\u1301\u120b\u12ed', '\u12a6\u1308\u1235', '\u1234\u1355\u1274', '\u12a6\u12ad\u1276', '\u1296\u126c\u121d', '\u12f2\u1234\u121d'] };
  var DOCS = [['insurance', 'insurance', 'shield'], ['technical_inspection', 'tech', 'check'], ['road_fund', 'road', 'receipt'], ['driving_licence', 'licence', 'idcard']];
  var VEH = { bajaj: 'bajaj', car: 'car', 'ev car': 'ev_car', ev: 'ev_car', 'ev_car': 'ev_car', minibus: 'minibus', moto: 'moto', motorcycle: 'moto', bike: 'moto', truck: 'truck' };
  var DOCDATA = null, FAILED = false, LOADING = false, LAST = 0, LASTSIG = '', WASCD = false;
  function lang() { try { return localStorage.getItem('etel_lang') === 'am' ? 'am' : 'en'; } catch (e) { return 'en'; } }
  function tx(k) { var l = T[lang()] || T.en; return l[k] == null ? T.en[k] : l[k]; }
  function $(i) { return document.getElementById(i); }
  function esc(s) { return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'); }
  function ic(n) { return '<svg class="d8-ic" aria-hidden="true" width="22" height="22"><use href="../img/etel-icons.svg#i-' + n + '"/></svg>'; }
  function nd(s) { return '<span data-no-i18n>' + esc(s) + '</span>'; }
  function txt(id) { var e = $(id); return e ? String(e.textContent || '').trim() : ''; }
  function token() { try { return (window.Auth && Auth.getToken) ? Auth.getToken() : (localStorage.getItem('etel_token') || ''); } catch (e) { return ''; } }
  function apiUrl() { return (window.ETEL && window.ETEL.api) ? window.ETEL.api : '/delivery/api/boot.php'; }
  function isOpen() { return document.body && document.body.getAttribute('data-page') === 'profile'; }
  function nice(iso) { var m = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(iso || '')); if (!m) return String(iso || ''); return parseInt(m[3], 10) + ' ' + MON[lang()][parseInt(m[2], 10) - 1] + ' ' + m[1]; }
  function daysLeft(iso) { var m = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(iso || '')); if (!m) return null; var end = new Date(parseInt(m[1], 10), parseInt(m[2], 10) - 1, parseInt(m[3], 10)), n = new Date(), t0 = new Date(n.getFullYear(), n.getMonth(), n.getDate()); return Math.round((end.getTime() - t0.getTime()) / 86400000); }
  function vehSlug(type) { var k = String(type || '').toLowerCase().trim(); return VEH[k] || (VEH[k.split(' ')[0]] || 'bajaj'); }
  function cap(s) { s = String(s || ''); return s ? s.charAt(0).toUpperCase() + s.slice(1).toLowerCase() : ''; }

  function build() {
    var pg = document.querySelector('#page-profile .profile-page'); if (!pg || $('d8-profile')) return;
    var root = document.createElement('section'); root.id = 'd8-profile'; root.setAttribute('aria-label', 'Profile');
    root.innerHTML = '<div class="d8-head"><div class="d8-av" id="d8-av" aria-hidden="true"></div><div class="d8-who"><h2 class="d8-name" id="d8-name" data-no-i18n></h2><span class="d8-phone" id="d8-phone" data-no-i18n></span>' +
      '<span class="d8-ver" id="d8-ver" hidden>' + ic('check') + '<span data-k="verified"></span></span></div></div>' +
      '<button type="button" class="d8-row d8-fin" id="d8-fin" data-act="reg" hidden><span class="d8-ico">' + ic('file') + '</span><span class="d8-main"><b data-k="finish"></b><span class="d8-sub" data-k="finishSub"></span></span><span class="d8-go">' + ic('right') + '</span></button>' +
      '<div class="d8-stats"><div class="d8-cell"><span class="d8-lbl" data-k="rating"></span><b id="d8-rating" data-no-i18n>-</b></div><div class="d8-cell"><span class="d8-lbl" data-k="trips"></span><b id="d8-rides" data-no-i18n>-</b></div><div class="d8-cell"><span class="d8-lbl" data-k="priority"></span><b id="d8-prio" data-no-i18n>-</b></div></div>' +
      '<button type="button" class="d8-veh" id="d8-veh" data-act="veh" aria-label=""><img class="d8-vimg" id="d8-vimg" alt="" width="72" height="54"><span class="d8-main"><b id="d8-vname" data-no-i18n></b><span class="d8-plate" id="d8-plate" data-no-i18n></span></span><span class="d8-go">' + ic('right') + '</span></button>' +
      '<h3 class="d8-h3" data-k="docs"></h3><div class="d8-list" id="d8-docs"></div>' +
      '<div class="d8-slot-xj" id="d8-slot-xj"></div>' +
      '<button type="button" class="d8-row" data-act="invite"><span class="d8-ico">' + ic('users') + '</span><span class="d8-main"><b data-k="invite"></b><span class="d8-sub" data-k="inviteSub"></span></span><span class="d8-go">' + ic('right') + '</span></button>';
    pg.insertBefore(root, pg.firstChild);
    root.addEventListener('click', onClick);
  }
  function onClick(e) {
    var rt = e.target.closest && e.target.closest('[data-retry]'); if (rt) { loadDocs(true); return; }
    var d = e.target.closest && e.target.closest('[data-doc]'); if (d) { openDoc(d.getAttribute('data-doc')); return; }
    var a = e.target.closest && e.target.closest('[data-act]'); if (!a) return; var k = a.getAttribute('data-act');
    if (k === 'reg' && typeof window.openReg === 'function') window.openReg();
    else if (k === 'veh' && typeof window.openVehicleInfoEdit === 'function') window.openVehicleInfoEdit();
    else if (k === 'invite' && typeof window.openReferral === 'function') window.openReferral();
  }
  function openDoc(key) {
    if (window.EtelDocs && typeof window.EtelDocs.open === 'function') { window.EtelDocs.open({ doc: key }); return; }   /* the new Documents pop-up (driver-docs.js) */
    if (typeof window.openComplianceDocuments !== 'function') return;
    try { window.openComplianceDocuments(); } catch (er) { return; }
    var tries = 0, tm = setInterval(function () {   /* the old list loads itself; press the Submit button of this document, once it is drawn */
      tries++; var b = document.querySelector('#cd-body button[onclick*="\'' + key + '\'"]');
      if (b) { clearInterval(tm); b.click(); } else if (tries > 24) clearInterval(tm);
    }, 250);
  }
  function docRow(k, label, icon) {
    var d = (DOCDATA && DOCDATA[k]) || {}, st = 'bad', badge = tx('missing'), sub = '<span>' + esc(tx('none')) + '</span>', n;
    if (d.pending) { st = 'info'; badge = tx('review'); sub = '<span>' + esc(tx('waiting')) + '</span> ' + (d.pending.requested_expiry_date ? '\u00b7 <span>' + esc(tx('ends')) + '</span> ' + nd(nice(d.pending.requested_expiry_date)) : ''); }
    else if (d.status === 'valid' && d.expiry_date) {
      n = daysLeft(d.expiry_date);
      if (n !== null && n <= 30) { st = 'warn'; badge = tx('soon'); sub = '<span>' + esc(tx('ends')) + '</span> ' + nd(nice(d.expiry_date)) + ' \u00b7 <span>' + esc(tx('renew')) + '</span>'; }
      else { st = 'ok'; badge = tx('ok'); sub = '<span>' + esc(tx('ends')) + '</span> ' + nd(nice(d.expiry_date)); }
    } else if (d.status === 'expired' && d.expiry_date) { st = 'bad'; badge = tx('expired'); sub = '<span>' + esc(tx('ended')) + '</span> ' + nd(nice(d.expiry_date)) + ' \u00b7 <span>' + esc(tx('renew')) + '</span>'; }
    return '<button type="button" class="d8-row" data-doc="' + k + '"><span class="d8-ico">' + ic(icon) + '</span><span class="d8-main"><b>' + esc(tx(label)) + '</b><span class="d8-sub">' + sub + '</span></span><span class="d8-st ' + st + '">' + esc(badge) + '</span></button>';
  }
  function docsHtml() {
    if (FAILED && !DOCDATA) return '<div class="d8-msg" role="status"><span>' + esc(tx('err')) + '</span> <button type="button" class="d8-link" data-retry="1">' + esc(tx('retry')) + '</button></div>';
    if (!DOCDATA) return '<div class="d8-msg" role="status">' + esc(tx('load')) + '</div>';
    return DOCS.map(function (x) { return docRow(x[0], x[1], x[2]); }).join('');
  }
  function paint() {
    var root = $('d8-profile'); if (!root) return;
    root.querySelectorAll('[data-k]').forEach(function (e) { var v = tx(e.getAttribute('data-k')); if (e.textContent !== v) e.textContent = v; });
    var set = function (id, v) { var e = $(id); if (e && e.textContent !== v) e.textContent = v; };
    var name = txt('prof-name'); set('d8-name', /^Loading/.test(name) ? '' : name); set('d8-phone', txt('prof-phone'));
    set('d8-rating', txt('prof-rating') || '-'); set('d8-rides', txt('prof-rides') || '-'); set('d8-prio', txt('prof-priority') || '-');
    var av = $('d8-av'), src = $('prof-avatar'), img = src && src.querySelector('img'), avh = img ? '<img alt="" src="' + esc(img.getAttribute('src')) + '">' : esc(src ? src.textContent.trim() : '');
    if (av && av.getAttribute('data-sig') !== avh) { av.setAttribute('data-sig', avh); av.innerHTML = avh; }
    var reg = $('prof-reg-row'), onb = !!reg && reg.style.display === 'none', known = !!txt('d8-name');   /* driver.js sets the inline display of the old row: none = registered */
    var ver = $('d8-ver'), fin = $('d8-fin'); if (ver) ver.hidden = !(known && onb); if (fin) fin.hidden = !(known && !onb);
    var vt = txt('prof-service').split('\u00b7')[0].trim() || txt('prof-vehicle-name').split('\u00b7')[0].trim() || 'Bajaj', pl = txt('prof-plate'), img2 = $('d8-vimg'), slug = vehSlug(vt);
    if (img2 && img2.getAttribute('data-s') !== slug) { img2.setAttribute('data-s', slug); img2.src = '../img/vehicles/' + slug + '.png'; }
    set('d8-vname', cap(vt)); set('d8-plate', /^[\u2014\-\s]*$/.test(pl) ? '' : pl);
    var vb = $('d8-veh'); if (vb) vb.setAttribute('aria-label', tx('editVeh') + ': ' + cap(vt) + ' ' + pl); var pe = $('d8-plate'); if (pe) pe.hidden = !pe.textContent;
    var dh = docsHtml(), sig = lang() + '|' + dh, box = $('d8-docs'); if (box && sig !== LASTSIG) { LASTSIG = sig; box.innerHTML = dh; }
    var xj = $('drv-xj'), slot = $('d8-slot-xj'); if (xj && slot && xj.parentNode !== slot) slot.appendChild(xj);
    var old = document.querySelector('#page-profile .profile-cover'); if (old) old.classList.add('d8-old');
    var st = document.querySelector('#page-profile .profile-stats'); if (st) st.classList.add('d8-old');
    var vc = $('prof-vehicle-card'); if (vc) { vc.classList.add('d8-old'); if (vc.previousElementSibling) vc.previousElementSibling.classList.add('d8-old'); }
    var cd = document.querySelector('#page-profile .profile-row[onclick*="openComplianceDocuments"]'); if (cd) cd.classList.add('d8-old');
    if (reg) reg.classList.add('d8-old');
    var uv = document.querySelector('#page-profile .profile-row[onclick*="openVehicleInfoEdit"]'); if (uv) uv.classList.add('d8-old');
  }
  function loadDocs(force) {
    if (LOADING || !token()) return; if (!force && Date.now() - LAST < 20000) return; LOADING = true; LAST = Date.now();
    fetch(apiUrl(), { method: 'POST', headers: { 'Content-Type': 'application/json', 'Authorization': 'Bearer ' + token() }, body: JSON.stringify({ action: 'driver_get_compliance_status' }) })
      .then(function (r) { return r.json(); })
      .then(function (r) { LOADING = false; if (r && r.success) { DOCDATA = (r.data && r.data.documents) || {}; FAILED = false; } else FAILED = true; paint(); })
      .catch(function () { LOADING = false; FAILED = true; paint(); });
  }
  function tick() {
    build(); paint();
    var cd = !!$('cd-body'); if (WASCD && !cd) loadDocs(true); WASCD = cd;   /* the old document box closed: a submit may have changed a status */
    if ($('d8-profile') && isOpen()) loadDocs(false);
  }
  function start() { tick(); setInterval(tick, 1000); window.addEventListener('etel:lang', function () { LASTSIG = ''; paint(); }); }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else start();
})();
