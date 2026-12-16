/* ETEL Driver D3 (Phase 2): the New ride request card (picture 3). Additive script, phones only.
   The release bundle draws each request as .req-card inside #requests-list and redraws the list on every update. This script reads the numbers off that card
   and adds a new face: a 15 second ring, the fare in gold ("You keep" below), To pickup / Trip / Time, the route, the rider, Decline and a gold Accept button.
   The old pieces stay in the page (hidden), so the counter-offer bar (driver-counter.js), the group tag (driver-group.js), the ringtone and the expiry timer keep working.
   Accept = the bundle's acceptRide(id); Decline = declineRequest(id). The slide-to-accept control is replaced by the Accept button. No server change. */
(function () {
  'use strict';
  if (window.__etelDriverRequest) return; window.__etelDriverRequest = true;
  var T = { en: { new: 'New ride', pick: 'To pickup', trip: 'Trip', time: 'Time', keep: 'You keep', dec: 'Decline', acc: 'Accept', accing: 'Accepting', exp: 'Expires in', sec: 'seconds', rider: 'Rider' }, am: { new: '\u12a0\u12f2\u1235 \u1309\u12de', pick: '\u12a5\u1235\u12a8 \u1270\u1233\u134b\u122a\u12cd', trip: '\u1309\u12de', time: '\u130a\u12dc', keep: '\u12e8\u121a\u1240\u122d\u120d\u12ce\u1275', dec: '\u12a0\u12ed\u1240\u1260\u1209', acc: '\u1270\u1240\u1260\u120d', accing: '\u1260\u1218\u1240\u1260\u120d \u120b\u12ed', exp: '\u12e8\u121a\u12eb\u120d\u1240\u12cd \u1260', sec: '\u1230\u12a8\u1295\u12f5', rider: '\u1218\u1295\u1308\u12f0\u129b' } }, rate = null, first = {}, RING = 15;
  function lang() { try { return localStorage.getItem('etel_lang') === 'am' ? 'am' : 'en'; } catch (e) { return 'en'; } }
  function tx(k) { var l = T[lang()] || T.en; return l[k] == null ? T.en[k] : l[k]; }
  function esc(s) { return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'); }
  function num(s) { var m = String(s || '').replace(/,/g, '').match(/\d+(\.\d+)?/); return m ? parseFloat(m[0]) : 0; }
  function ic(n) { return '<svg class="d3-ic" aria-hidden="true" width="18" height="18"><use href="../img/etel-icons.svg#i-' + n + '"/></svg>'; }
  function apiUrl() { var p = window.location.pathname, mk = '/delivery/', i = p.indexOf(mk); var b = i >= 0 ? p.substring(0, i + mk.length) : p.substring(0, p.lastIndexOf('/') + 1).replace(/\/(driver|ride|courier)\/$/, '/'); return window.location.protocol + '//' + window.location.host + b + 'api/boot.php'; }
  function token() { try { return (window.Auth && Auth.getToken) ? Auth.getToken() : (localStorage.getItem('etel_token') || ''); } catch (e) { return ''; } }
  function loadRate() {   /* what Etel keeps of a fare, only to show "You keep"; never shown as a percent */
    if (!token()) return;
    fetch(apiUrl(), { method: 'POST', headers: { 'Content-Type': 'application/json', 'Authorization': 'Bearer ' + token() }, body: JSON.stringify({ action: 'driver_get_commission' }) })
      .then(function (r) { return r.json(); }).then(function (j) { var r = j && j.success && j.data ? parseFloat(j.data.rate) : NaN; if (r >= 0 && r <= 0.5) { rate = r; paintAll(); } }).catch(function () {});
  }
  function initials(n) { var p = String(n || '').trim().split(/\s+/).filter(Boolean); return ((p[0] || '?').charAt(0) + (p.length > 1 ? p[p.length - 1].charAt(0) : '')).toUpperCase(); }
  function left(card) { var t = Date.parse(card.getAttribute('data-expires-at') || ''); return isNaN(t) ? null : Math.max(0, Math.round((t - Date.now()) / 1000)); }
  function read(card) {
    var d = {}; d.id = (card.id || '').replace('req-card-', '');
    d.fare = num((card.querySelector('.req-fare') || {}).textContent);
    d.pick = num((card.querySelector('.req-dist-badge') || {}).textContent);
    var top = card.querySelector('.req-top'), nm = top && top.nextElementSibling;
    d.name = nm ? nm.textContent.replace(/^[^A-Za-z\u1200-\u137f]+/, '').trim() : '';
    var stops = card.querySelectorAll('.req-stop .req-addr');
    d.from = stops[0] ? stops[0].textContent.trim() : ''; var to = stops[1];
    d.to = to ? to.textContent.replace(/\s*\u00b7?\s*[\d.]+\s*km\s*$/, '').trim() : ''; d.km = to ? num((to.querySelector('small') || {}).textContent) : 0;
    return d;
  }
  function build(card) {
    var d = read(card); if (!d.id) return;
    var veh = (document.getElementById('prof-vehicle-name') || {}).textContent; veh = veh && veh.trim() && veh.trim().length < 20 && !/^[-\u2014.]+$/.test(veh.trim()) ? veh.trim() : '';
    card.classList.add('d3-ok'); card.setAttribute('data-d3', d.id); card.setAttribute('role', 'group'); card.setAttribute('aria-label', tx('new'));
    var top0 = card.querySelector('.req-top'); [top0, top0 && top0.nextElementSibling, card.querySelector('.req-route'), card.querySelector('.req-expiry-text'), card.querySelector('.slide-accept-wrap')].forEach(function (e) { if (e && !e.classList.contains('dgp-tag') && !e.classList.contains('drc-bar')) e.classList.add('d3-old'); });   /* kept in the page (other scripts look for them), only hidden */
    var main = document.createElement('div'); main.className = 'd3-main';
    main.innerHTML =
      '<div class="d3-head"><div class="d3-ring" role="timer" aria-label=""><svg viewBox="0 0 44 44" width="56" height="56" aria-hidden="true"><circle class="d3-rt" cx="22" cy="22" r="19"/><circle class="d3-rp" cx="22" cy="22" r="19" stroke-dasharray="119.4" stroke-dashoffset="0"/></svg><b class="d3-sec">-</b></div>' +
      '<div class="d3-fare"><span class="d3-lbl">' + esc(tx('new')) + (veh ? ' &middot; ' + esc(veh) : '') + '</span><div class="d3-amt" data-no-i18n>ETB ' + Math.round(d.fare) + '</div><span class="d3-keep" hidden></span></div></div>' +
      '<div class="d3-tiles"><div class="d3-tile"><span class="d3-lbl">' + esc(tx('pick')) + '</span><b data-no-i18n>' + d.pick.toFixed(1) + ' km</b></div>' +
      '<div class="d3-tile"><span class="d3-lbl">' + esc(tx('trip')) + '</span><b data-no-i18n>' + d.km.toFixed(1) + ' km</b></div>' +
      '<div class="d3-tile"><span class="d3-lbl">' + esc(tx('time')) + '</span><b data-no-i18n>~' + Math.max(1, Math.round(d.km * 3)) + ' min</b></div></div>' +
      '<div class="d3-route"><div class="d3-stop"><i class="d3-dot a"></i><span>' + esc(d.from) + '</span></div><div class="d3-stop"><i class="d3-dot b"></i><span>' + esc(d.to) + '</span></div></div>' +
      '<div class="d3-rider"><span class="d3-av" aria-hidden="true">' + esc(initials(d.name)) + '</span><span class="d3-nm">' + esc(d.name || tx('rider')) + '</span></div>';
    var act = document.createElement('div'); act.className = 'd3-actions';
    act.innerHTML = '<button type="button" class="d3-dec" data-d3a="dec">' + esc(tx('dec')) + '</button><button type="button" class="d3-acc" data-d3a="acc">' + esc(tx('acc')) + '</button>';
    card.insertBefore(act, card.firstChild); card.insertBefore(main, card.firstChild);
    if (!first[d.id]) first[d.id] = Math.max(RING, left(card) || 0);
    paint(card);
  }
  function paint(card) {
    var id = card.getAttribute('data-d3'), s = left(card), tot = first[id] || RING;
    var sec = card.querySelector('.d3-sec'), rp = card.querySelector('.d3-rp'), rg = card.querySelector('.d3-ring');
    if (sec) { var v = s === null ? '-' : String(s > 99 ? Math.ceil(s / 60) + 'm' : s); if (sec.textContent !== v) sec.textContent = v; }
    if (rg && s !== null) { var a = tx('exp') + ' ' + s + ' ' + tx('sec'); if (rg.getAttribute('aria-label') !== a && s - 5 * Math.floor(s / 5) === 0) rg.setAttribute('aria-label', a); }
    if (rp && s !== null) rp.setAttribute('stroke-dashoffset', String((119.4 * (1 - Math.min(1, s / tot))).toFixed(1)));
    var k = card.querySelector('.d3-keep'), fare = num((card.querySelector('.d3-amt') || {}).textContent);
    if (k && rate !== null && fare > 0) { var t = tx('keep') + ' ETB ' + Math.round(fare * (1 - rate)); if (k.textContent !== t) k.textContent = t; k.hidden = false; }
  }
  function paintAll() { var c = document.querySelectorAll('#requests-list .req-card.d3-ok'); for (var i = 0; i < c.length; i++) paint(c[i]); }
  function scan() {
    var c = document.querySelectorAll('#requests-list .req-card');
    for (var i = 0; i < c.length; i++) if (!c[i].classList.contains('d3-ok')) { try { build(c[i]); } catch (e) {} }
  }
  function onClick(e) {
    var b = e.target.closest && e.target.closest('[data-d3a]'); if (!b) return; var card = b.closest('.req-card'); if (!card) return; var id = parseInt(card.getAttribute('data-d3'), 10);
    if (b.getAttribute('data-d3a') === 'dec') { if (typeof window.declineRequest === 'function') window.declineRequest(id); return; }
    if (b.disabled) return; b.disabled = true; b.textContent = tx('accing');
    try { if (typeof window.acceptRide === 'function') window.acceptRide(id); } catch (er) {}
    setTimeout(function () { if (document.body.contains(b)) { b.disabled = false; b.textContent = tx('acc'); } }, 7000);   /* if the server refused, the driver can try again */
  }
  function start() {
    var list = document.getElementById('requests-list'); if (!list) { setTimeout(start, 500); return; }
    document.addEventListener('click', onClick);
    new MutationObserver(function () { scan(); }).observe(list, { childList: true });
    scan(); setInterval(function () { scan(); paintAll(); }, 500); loadRate();
    window.addEventListener('etel:lang', function () { var c = document.querySelectorAll('#requests-list .req-card.d3-ok'); for (var i = 0; i < c.length; i++) { var m = c[i].querySelector('.d3-main'), a = c[i].querySelector('.d3-actions'); if (m) m.remove(); if (a) a.remove(); c[i].classList.remove('d3-ok'); } scan(); });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else start();
})();
