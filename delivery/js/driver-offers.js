/* ETEL Driver D7: the Offers tab (Phase 2, picture 10). Additive script; the frozen bundle is not touched.
   One clear list: Special trips (VIP and special areas), Waiting far from you, and your Group trip. Data comes from driver-pull.js (driver_get_pull_requests,
   passed on with the etel:pull event) and from driver_group_mine. A row opens a sheet with every detail and ONE gold button, "Take this trip" (the normal acceptRide).
   The old Pull list is still drawn (hidden), so nothing is lost. No fee percent. No server change. Fails quietly with a Try again line. */
(function () {
  'use strict';
  if (window.__etelDriverOffers) return; window.__etelDriverOffers = true;
  var T = {
    en: { title: 'Offers', sub: 'Trips that pay more, near you now.', special: 'Special trips', far: 'Waiting far from you', groups: 'Group trips', take: 'Take this trip', close: 'Close', refresh: 'Refresh',
      pick: 'Pickup', drop: 'Drop-off', trip: 'Trip', from: 'From you', waited: 'Waited', pass: 'Passenger', fare: 'Fare', km: 'km', awayKm: 'km away', min: 'min', sec: 's',
      seats: 'seats taken', leaves: 'leaves', postG: 'Post a group trip', postGS: 'Riders near you can join and share the fare.', yourG: 'Your group trip',
      none: 'Nothing right now', noneS: 'This list fills when a special trip comes in or a trip waits for a driver.', err: 'Could not load offers.', retry: 'Try again',
      nopos: 'Turn on your location and go online to see trips near you.', load: 'Loading...', taken: 'That trip was already taken.', note: 'Offers come and go fast. Turn on notifications so you do not miss one.' },
    am: { title: '\u1245\u1293\u123e\u127d', sub: '\u1265\u12d9 \u12e8\u121a\u12a8\u134d\u1209 \u1309\u12de\u12ce\u127d\u1363 \u12a0\u1201\u1295 \u12a8\u12a5\u122d\u1235\u12ce \u12a0\u1320\u1308\u1265\u1362', special: '\u120d\u12e9 \u1309\u12de\u12ce\u127d', far: '\u12a8\u12a5\u122d\u1235\u12ce \u122d\u1240\u12cd \u12e8\u121a\u1320\u1265\u1241', groups: '\u12e8\u1261\u12f5\u1295 \u1309\u12de\u12ce\u127d', take: '\u12ed\u1205\u1295 \u1309\u12de \u12ed\u12cd\u1230\u12f1', close: '\u12dd\u130b', refresh: '\u12a0\u12f5\u1235',
      pick: '\u1218\u1290\u123b', drop: '\u1218\u12f5\u1228\u123b', trip: '\u1309\u12de', from: '\u12a8\u12a5\u122d\u1235\u12ce', waited: '\u12e8\u1320\u1260\u1240\u12cd', pass: '\u1270\u1233\u134b\u122a', fare: '\u12cb\u130b', km: '\u12aa\u121c', awayKm: '\u12aa\u121c \u12ed\u122d\u1243\u120d', min: '\u12f0\u1242\u1243', sec: '\u1230\u12a8\u1295\u12f5',
      seats: '\u1218\u1240\u1218\u132b\u12ce\u127d \u1270\u12ed\u12d8\u12cb\u120d', leaves: '\u12ed\u1290\u1233\u120d', postG: '\u12e8\u1261\u12f5\u1295 \u1309\u12de \u12eb\u12cd\u1321', postGS: '\u12a8\u12a5\u122d\u1235\u12ce \u12a0\u1320\u1308\u1265 \u12eb\u1209 \u12f0\u1295\u1260\u129e\u127d \u1270\u1240\u120b\u1245\u1208\u12cd \u12ad\u134d\u12eb\u12cd\u1295 \u120a\u12ab\u1348\u1209 \u12ed\u127d\u120b\u1209\u1362', yourG: '\u12e8\u12a5\u122d\u1235\u12ce \u12e8\u1261\u12f5\u1295 \u1309\u12de',
      none: '\u12a0\u1201\u1295 \u121d\u1295\u121d \u12e8\u1208\u121d', noneS: '\u120d\u12e9 \u1309\u12de \u1232\u1218\u1323 \u12c8\u12ed\u121d \u1309\u12de \u1239\u134c\u122d \u1232\u1320\u1265\u1245 \u12ed\u1205 \u12dd\u122d\u12dd\u122d \u12ed\u121e\u120b\u120d\u1362', err: '\u1245\u1293\u123e\u127d\u1295 \u1218\u132b\u1295 \u12a0\u120d\u1270\u127b\u1208\u121d\u1362', retry: '\u12a5\u1295\u12f0\u1308\u1293 \u121e\u12ad\u122d',
      nopos: '\u12a0\u12ab\u1263\u1262\u12ce\u1295 \u12a0\u1265\u122d\u1270\u12cd \u1218\u1235\u1218\u122d \u120b\u12ed \u12ed\u130d\u1261\u1362', load: '\u1260\u1218\u132b\u1295 \u120b\u12ed...', taken: '\u12ed\u1205 \u1309\u12de \u1270\u12c8\u1235\u12f7\u120d\u1362', note: '\u1245\u1293\u123e\u127d \u1260\u134d\u1325\u1290\u1275 \u12ed\u1218\u1323\u1209 \u12ed\u1204\u12f3\u1209\u121d\u1362 \u12a5\u1295\u12f3\u12eb\u1218\u120d\u1325\u12ce \u121b\u1233\u12c8\u1242\u12eb\u12ce\u127d\u1295 \u12eb\u1265\u1229\u1362' }
  };
  var PULL = null, PSET = false, GROUP = null, GSET = false, GFAIL = false, GLOADING = false, GLAST = 0, SEL = '', TAKEN = {}, LASTSIG = '', LASTFOCUS = null;
  function lang() { try { return localStorage.getItem('etel_lang') === 'am' ? 'am' : 'en'; } catch (e) { return 'en'; } }
  function tx(k) { var l = T[lang()] || T.en; return l[k] == null ? T.en[k] : l[k]; }
  function $(i) { return document.getElementById(i); }
  function esc(s) { return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'); }
  function ic(n) { return '<svg class="d7-ic" aria-hidden="true" width="22" height="22"><use href="../img/etel-icons.svg#i-' + n + '"/></svg>'; }
  function birr(n) { return 'ETB ' + (Math.round((parseFloat(n) || 0) * 100) / 100).toLocaleString(undefined, { maximumFractionDigits: 2 }); }
  function num(n) { var v = Math.round((parseFloat(n) || 0) * 10) / 10; return String(v); }
  function token() { try { return (window.Auth && Auth.getToken) ? Auth.getToken() : (localStorage.getItem('etel_token') || ''); } catch (e) { return ''; } }
  function apiUrl() { return (window.ETEL && window.ETEL.api) ? window.ETEL.api : '/delivery/api/boot.php'; }
  function isOpen() { return document.body && document.body.getAttribute('data-page') === 'pull'; }
  function nd(s) { return '<span data-no-i18n>' + esc(s) + '</span>'; }
  function waitTxt(s) { s = Number(s) || 0; return s < 90 ? Math.max(0, Math.round(s)) + ' ' + tx('sec') : Math.round(s / 60) + ' ' + tx('min'); }
  function tagOf(r) { var t = (r.tags || [])[0]; return t ? { kind: t.kind === 'vip' ? 'vip' : 'area', label: t.label || '', note: t.note || '' } : null; }
  function allItems() { var o = (PULL && PULL.offers) || [], p = (PULL && PULL.pull) || []; return o.map(function (r) { return { r: r, kind: 'offer' }; }).concat(p.map(function (r) { return { r: r, kind: 'pull' }; })); }
  function find(id) { var a = allItems(); for (var i = 0; i < a.length; i++) if (String(a[i].r.id) === String(id)) return a[i]; return null; }

  function build() {
    var pg = $('page-pull'); if (!pg || $('d7-offers')) return;
    var old = pg.querySelector('.pl'); if (old) old.classList.add('d7-old');
    var root = document.createElement('section'); root.id = 'd7-offers'; root.setAttribute('aria-label', 'Offers');
    pg.insertBefore(root, pg.firstChild);
    root.addEventListener('click', onClick);
  }
  function row(it) {
    var r = it.r, tg = tagOf(r), icon = it.kind === 'pull' ? 'clock' : (tg && tg.kind === 'vip' ? 'star' : 'pin');
    var sub = [tg ? tg.label : '', num(r.trip_km) + ' ' + tx('km')].filter(Boolean).join(' \u00b7 ');
    return '<button type="button" class="d7-row" data-id="' + esc(r.id) + '"><span class="d7-ico">' + ic(icon) + '</span>' +
      '<span class="d7-main"><b class="d7-t" data-no-i18n>' + esc((r.pickup_address || '-') + ' \u2192 ' + (r.dropoff_address || '-')) + '</b><span class="d7-sub" data-no-i18n>' + esc(sub) + '</span></span>' +
      '<span class="d7-end"><span class="d7-fare" data-no-i18n>' + esc(birr(r.fare)) + '</span><span class="d7-far">' + nd(num(r.from_driver_km)) + ' <span>' + esc(tx('awayKm')) + '</span></span></span></button>';
  }
  function groupRow() {
    var g = GROUP, live = g && g.state !== 'cancelled' && g.state !== 'expired' && g.state !== 'done';
    if (!live) return '<button type="button" class="d7-row" data-group="1"><span class="d7-ico">' + ic('users') + '</span><span class="d7-main"><b class="d7-t">' + esc(tx('postG')) + '</b><span class="d7-sub">' + esc(tx('postGS')) + '</span></span><span class="d7-go">' + ic('right') + '</span></button>';
    var when = ''; if (g.depart_at) { var d = new Date(String(g.depart_at).replace(' ', 'T')); if (!isNaN(d.getTime())) when = (d.getHours() < 10 ? '0' : '') + d.getHours() + ':' + (d.getMinutes() < 10 ? '0' : '') + d.getMinutes(); }
    return '<button type="button" class="d7-row" data-group="1"><span class="d7-ico">' + ic('users') + '</span><span class="d7-main"><b class="d7-t" data-no-i18n>' + esc(((g.pickup_address || '') && g.dropoff_address) ? g.pickup_address + ' \u2192 ' + g.dropoff_address : (g.dropoff_address || tx('yourG'))) + '</b>' +
      '<span class="d7-sub">' + nd(String(g.riders || 0) + ' / ' + String(g.seats_total || 0)) + ' <span>' + esc(tx('seats')) + '</span>' + (when ? ' \u00b7 <span>' + esc(tx('leaves')) + '</span> ' + nd(when) : '') + '</span></span>' +
      '<span class="d7-end"><span class="d7-fare" data-no-i18n>' + esc(birr(g.total_fare)) + '</span></span></button>';
  }
  function section(h, body) { return '<h3 class="d7-h3">' + esc(h) + '</h3><div class="d7-list">' + body + '</div>'; }
  function html() {
    var h = '<div class="d7-top"><h2 class="d7-h">' + esc(tx('title')) + '</h2><button type="button" class="d7-ref" data-refresh="1" aria-label="' + esc(tx('refresh')) + '">' + ic('refresh') + '</button></div><p class="d7-subt">' + esc(tx('sub')) + '</p>';
    if (!PSET) h += '<div class="d7-msg" role="status">' + esc(tx('load')) + '</div>';
    else if (PULL === null) h += '<div class="d7-msg" role="status"><span>' + esc(tx('err')) + '</span> <button type="button" class="d7-link" data-retry="1">' + esc(tx('retry')) + '</button></div>';
    else if (PULL.no_position) h += '<div class="d7-msg" role="status">' + ic('pin') + '<span>' + esc(tx('nopos')) + '</span></div>';
    else {
      var o = PULL.offers || [], p = PULL.pull || [];
      if (!o.length && !p.length) h += '<div class="d7-empty" role="status"><b>' + esc(tx('none')) + '</b><span>' + esc(tx('noneS')) + '</span></div>';
      if (o.length) h += section(tx('special'), o.map(function (r) { return row({ r: r, kind: 'offer' }); }).join(''));
      if (p.length) h += section(tx('far'), p.map(function (r) { return row({ r: r, kind: 'pull' }); }).join(''));
    }
    h += section(tx('groups'), GFAIL && !GSET ? '<div class="d7-msg">' + esc(tx('err')) + '</div>' : groupRow());
    h += '<div class="d7-info">' + ic('bolt') + '<span>' + esc(tx('note')) + '</span></div>';
    return h;
  }
  function paint() {
    var root = $('d7-offers'); if (!root) return;
    var h = html(), sig = lang() + '|' + h; if (sig !== LASTSIG) { LASTSIG = sig; var act = document.activeElement, keep = act && act.getAttribute && (act.getAttribute('data-id') || (act.getAttribute('data-group') ? 'g' : '')); root.innerHTML = h;
      if (keep) { var re = keep === 'g' ? root.querySelector('[data-group]') : root.querySelector('[data-id="' + keep + '"]'); if (re && re.focus) re.focus(); } }
    if (SEL) fillSheet();
  }
  function sheet() {
    var s = $('d7-sheet'); if (s) return s;
    var sc = document.createElement('div'); sc.id = 'd7-scrim'; sc.addEventListener('click', closeSheet); document.body.appendChild(sc);
    s = document.createElement('div'); s.id = 'd7-sheet'; s.setAttribute('role', 'dialog'); s.setAttribute('aria-modal', 'true'); s.setAttribute('aria-labelledby', 'd7-sh-t'); s.tabIndex = -1;
    s.addEventListener('click', onSheetClick); s.addEventListener('keydown', onSheetKey); document.body.appendChild(s); return s;
  }
  function fillSheet() {
    var s = $('d7-sheet'); if (!s || !SEL) return; var it = find(SEL), r = it && it.r, gone = !r || TAKEN[SEL];
    if (!r) { var keep = s.getAttribute('data-last'); if (!keep) return; }
    if (r) {
      var tg = tagOf(r), rows = [[tx('pick'), r.pickup_address || '-'], [tx('drop'), r.dropoff_address || '-'], [tx('trip'), num(r.trip_km) + ' ' + tx('km')], [tx('from'), num(r.from_driver_km) + ' ' + tx('km') + ' \u00b7 ~' + (parseInt(r.eta_min, 10) || 0) + ' ' + tx('min')], [tx('waited'), waitTxt(r.waiting_s)]];
      if (r.passenger_name) rows.push([tx('pass'), r.passenger_name]);
      var note = ''; (r.tags || []).forEach(function (g) { if (g.note && g.kind !== 'vip') note += (note ? ' \u00b7 ' : '') + g.note; });
      var hh = '<div class="d7-grip"></div><div class="d7-sh-top"><h2 id="d7-sh-t" class="d7-sh-h">' + esc(tx('trip')) + (tg ? ' \u00b7 ' + '<span data-no-i18n>' + esc(tg.label) + '</span>' : '') + '</h2><button type="button" class="d7-x" data-close="1" aria-label="' + esc(tx('close')) + '">' + ic('x') + '</button></div>' +
        '<div class="d7-sh-fare"><span class="d7-lbl">' + esc(tx('fare')) + '</span><span class="d7-fare big" data-no-i18n>' + esc(birr(r.fare)) + '</span></div>' + (note ? '<p class="d7-note" data-no-i18n>' + esc(note) + '</p>' : '') +
        '<dl class="d7-dl">' + rows.map(function (x) { return '<div><dt>' + esc(x[0]) + '</dt><dd data-no-i18n>' + esc(x[1]) + '</dd></div>'; }).join('') + '</dl>';
      var sig = hh + '|' + (gone ? 1 : 0) + lang(); if (s.getAttribute('data-sig') !== sig) { s.innerHTML = hh + '<div class="d7-msgline" id="d7-s-msg" role="status"></div><button type="button" class="d7-take" data-take="' + esc(r.id) + '">' + esc(tx('take')) + '</button>'; s.setAttribute('data-sig', sig); s.setAttribute('data-last', '1'); }
    }
    var b = s.querySelector('.d7-take'), m = $('d7-s-msg'); if (b) b.disabled = !!gone || !r; if (m) m.textContent = (!r || TAKEN[SEL]) ? tx('taken') : '';
  }
  function openSheet(id, from) {
    SEL = String(id); LASTFOCUS = from || null; var s = sheet(); s.removeAttribute('data-sig'); s.removeAttribute('data-last'); fillSheet();
    $('d7-scrim').classList.add('open'); s.classList.add('open'); var b = s.querySelector('.d7-take'); (b && !b.disabled ? b : s).focus();
  }
  function closeSheet() { SEL = ''; var s = $('d7-sheet'), c = $('d7-scrim'); if (s) s.classList.remove('open'); if (c) c.classList.remove('open'); var f = LASTFOCUS; LASTFOCUS = null; if (f && f.focus && document.body.contains(f)) f.focus(); }
  function onSheetKey(e) {
    if (e.key === 'Escape') { e.stopPropagation(); closeSheet(); return; }
    if (e.key !== 'Tab') return; var s = $('d7-sheet'), f = [].filter.call(s.querySelectorAll('button'), function (x) { return !x.disabled; }); if (!f.length) return;
    var a = document.activeElement, first = f[0], last = f[f.length - 1];
    if (e.shiftKey && (a === first || a === s)) { e.preventDefault(); last.focus(); } else if (!e.shiftKey && a === last) { e.preventDefault(); first.focus(); }
  }
  function onSheetClick(e) {
    var t = e.target.closest && e.target.closest('button'); if (!t) return;
    if (t.hasAttribute('data-close')) { closeSheet(); return; }
    var id = t.getAttribute('data-take'); if (!id) return; t.disabled = true;
    if (typeof window.acceptRide === 'function') { TAKEN[id] = true; try { window.acceptRide(Number(id)); } catch (er) { /* the app shows its own error */ }
      setTimeout(function () { closeSheet(); if (typeof window.switchPage === 'function') window.switchPage('requests'); if (window.EtelPullRefresh) window.EtelPullRefresh(); }, 600); }
  }
  function onClick(e) {
    var rt = e.target.closest && e.target.closest('[data-retry],[data-refresh]'); if (rt) { if (window.EtelPullRefresh) window.EtelPullRefresh(); loadGroup(true); return; }
    var g = e.target.closest && e.target.closest('[data-group]'); if (g) { goGroup(); return; }
    var b = e.target.closest && e.target.closest('[data-id]'); if (b) openSheet(b.getAttribute('data-id'), b);
  }
  function goGroup() {
    if (typeof window.switchPage === 'function') window.switchPage('requests');
    setTimeout(function () { var d = $('dgp'); if (d) { d.classList.add('d2-open'); if (d.scrollIntoView) { try { d.scrollIntoView({ block: 'nearest' }); } catch (er) { d.scrollIntoView(); } } } }, 350);
  }
  function loadGroup(force) {
    if (GLOADING || !token()) return; if (!force && Date.now() - GLAST < 15000) return; GLOADING = true; GLAST = Date.now();
    fetch(apiUrl(), { method: 'POST', headers: { 'Content-Type': 'application/json', 'Authorization': 'Bearer ' + token() }, body: JSON.stringify({ action: 'driver_group_mine' }) })
      .then(function (r) { return r.json(); })
      .then(function (r) { GLOADING = false; if (r && r.success) { GROUP = (r.data && r.data.group) || null; GSET = true; GFAIL = false; } else GFAIL = true; paint(); })
      .catch(function () { GLOADING = false; GFAIL = true; paint(); });
  }
  function tick() { build(); if ($('d7-offers') && isOpen()) { loadGroup(false); paint(); } }
  function start() {
    if (window.__etelPullSet) { PULL = window.__etelPull; PSET = true; }
    window.addEventListener('etel:pull', function (e) { PULL = e.detail === undefined ? null : e.detail; PSET = true; paint(); });
    tick(); setInterval(tick, 1000); window.addEventListener('etel:lang', function () { LASTSIG = ''; paint(); });
    document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && SEL) closeSheet(); });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else start();
})();
