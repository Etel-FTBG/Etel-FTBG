/* ETEL Ride R7 (Phase 2, approved picture 10): History.
   Additive layer (after ride-pay.js). It reads what the app already loaded (window._rideHistoryCache, written by the old history code) and draws ONE
   flat list in #view-history: "Pickup -> Drop", date and time, a price chip, Done / Cancelled, a filter chip (All / Done / Cancelled) and, when the
   drop-off of the latest trip is known, a one-tap "Book <drop-off> again". The old list stays in the page and is hidden by CSS (css/ride-history.css) while
   html[data-r7] is set. A tap on a done trip opens the Receipt (EtelReceipt.open); a tap on a cancelled trip opens the old detail window (showRideDetail).
   Rebook needs the drop-off coordinates: they come from the row (dropoff_lat / dropoff_lng, when the server sends them) or from the places this phone
   remembers (ride-recent-places.js, localStorage etel_ride_recent). No server change. Times are shown in Addis Ababa time (+03:00). */
(function () {
'use strict';
if (window.__etelRideHistory) return;
window.__etelRideHistory = true;
var T = {
  en: { title: 'History', all: 'All', done: 'Done', cancelled: 'Cancelled', today: 'Today', yest: 'Yesterday', notCharged: 'Not charged', load: 'Loading your trips…', empty: 'No trips yet', emptySub: 'Your trips will show here.', book: 'Book a ride',
        err: 'Could not load your trips.', retry: 'Try again', again: 'Book {d} again', filter: 'Show trips', hint: 'Tap a trip for the receipt.', off: 'No connection. Showing the trips already loaded.' },
  am: { title: 'ታሪክ', all: 'ሁሉም', done: 'ተጠናቋል', cancelled: 'ተሰርዟል', today: 'ዛሬ', yest: 'ትናንት', notCharged: 'አልተከፈለም', load: 'ጉዞዎችዎን በመጫን ላይ…', empty: 'እስካሁን ጉዞ የለም', emptySub: 'ጉዞዎችዎ እዚህ ይታያሉ።', book: 'ጉዞ ይዘዙ',
        err: 'ጉዞዎችዎን መጫን አልተቻለም።', retry: 'እንደገና ይሞክሩ', again: '{d} እንደገና ይዘዙ', filter: 'ጉዞዎችን አሳይ', hint: 'ደረሰኝ ለማየት ጉዞውን ይንኩ።', off: 'ግንኙነት የለም። ቀደም ብለው የተጫኑ ጉዞዎች ይታያሉ።' }
};
var FILTER = 'all', menuOpen = false;
function lang() { try { return localStorage.getItem('etel_lang') === 'am' ? 'am' : 'en'; } catch (e) { return 'en'; } }
function tx(k, o) { var v = (T[lang()] || T.en)[k]; if (v == null) v = T.en[k]; v = String(v == null ? '' : v); if (o) { for (var x in o) { v = v.split('{' + x + '}').join(o[x]); } } return v; }
function esc(s) { return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'); }
function ic(n) { return '<svg viewBox="0 0 24 24" aria-hidden="true"><use href="../img/etel-icons.svg#i-' + n + '"/></svg>'; }
function $(id) { return document.getElementById(id); }
function shown(el) { return !!el && getComputedStyle(el).display !== 'none'; }
function setH(el, key, html) { if (el && el.getAttribute('data-h') !== key) { el.innerHTML = html; el.setAttribute('data-h', key); } }
function call(fn, a) { try { if (typeof window[fn] === 'function') return window[fn](a); } catch (e) { /* the old button would do the same */ } }

/* times: the server sends UTC "YYYY-MM-DD HH:MM:SS"; show Addis Ababa time */
function parse(s) { if (!s) return null; var d = new Date(String(s).replace(' ', 'T') + (/[zZ]|[+-]\d\d:?\d\d$/.test(String(s)) ? '' : 'Z')); return isNaN(d) ? null : d; }
function fmt(d, opt) { try { return new Intl.DateTimeFormat(lang() === 'am' ? 'am-ET' : 'en-GB', Object.assign({ timeZone: 'Africa/Addis_Ababa' }, opt)).format(d); } catch (e) { return ''; } }
function dayKey(d) { return fmt(d, { year: 'numeric', month: '2-digit', day: '2-digit' }); }
function hm(d) { return new Intl.DateTimeFormat('en-GB', { timeZone: 'Africa/Addis_Ababa', hour: '2-digit', minute: '2-digit', hour12: false }).format(d); }
function when(s) {
  var d = parse(s); if (!d) return '';
  var now = new Date(), k = dayKey(d);
  if (k === dayKey(now)) return tx('today') + ' ' + hm(d);
  if (k === dayKey(new Date(now.getTime() - 864e5))) return tx('yest') + ' ' + hm(d);
  return fmt(d, { day: 'numeric', month: 'short' }) + ' ' + hm(d);
}
function short(a) { a = String(a || '').trim(); var i = a.indexOf(','); if (i > 2) a = a.slice(0, i); return a || '—'; }
function price(r) { var v = parseFloat(r.fare_paid) > 0 ? parseFloat(r.fare_paid) : parseFloat(r.fare_final); return isFinite(v) && v > 0 ? 'ETB ' + Math.round(v) : ''; }

/* the places this phone remembers (ride-recent-places.js) give coordinates for a known drop-off */
function recent(addr) {
  try { var a = JSON.parse(localStorage.getItem('etel_ride_recent') || '[]'); for (var i = 0; i < a.length; i++) { if (a[i] && a[i].a === addr && isFinite(a[i].lat) && isFinite(a[i].lng)) return a[i]; } } catch (e) { /* none */ }
  return null;
}
function rebookTarget(rows) {
  for (var i = 0; i < rows.length; i++) {
    var r = rows[i]; if (r.status !== 'completed') continue;
    var addr = String(r.dropoff_address || '').trim(); if (!addr) return null;
    var lat = parseFloat(r.dropoff_lat), lng = parseFloat(r.dropoff_lng);
    if (!(isFinite(lat) && isFinite(lng) && (lat || lng))) { var m = recent(addr); if (!m) return null; lat = m.lat; lng = m.lng; }
    return { addr: addr, lat: lat, lng: lng };
  }
  return null;
}

/* what the old history request is doing (the old messages are translated by ride-i18n.js, so they are not read as text) */
var hs = { state: '' };
(function () {
  var f = window.fetch; if (typeof f !== 'function' || f.__r7) return;
  var w = function (u) {
    var isH = false; try { isH = String(u && u.url ? u.url : u).indexOf('action=ride_history') >= 0; } catch (e) { /* not ours */ }
    var pr = f.apply(this, arguments); if (!isH) return pr;
    hs.state = 'pending';
    pr.then(function () { window.setTimeout(function () { if (hs.state === 'pending') hs.state = 'done'; }, 500); }, function () { hs.state = 'fail'; });
    return pr;
  };
  w.__r7 = true; window.fetch = w;
})();
function read() {
  var hl = $('history-list'); if (!hl) return null;
  if (hl.querySelector('[onclick^="showRideDetail"]')) return { st: 'ready', rows: Array.isArray(window._rideHistoryCache) ? window._rideHistoryCache : [] };
  if (hs.state === 'fail') return { st: 'error' };
  if (hs.state === 'done') return { st: 'empty' };
  return { st: 'loading' };
}
function rowsHtml(rows) {
  var s = '';
  rows.forEach(function (r, i) {
    var done = r.status === 'completed', can = r.status === 'cancelled', p = price(r);
    if (FILTER === 'done' && !done) return; if (FILTER === 'cancelled' && !can) return;
    var st = done ? tx('done') : (can ? tx('cancelled') : esc(r.status || ''));
    var side = can ? '<span class="r7-nc">' + esc(tx('notCharged')) + '</span>' : (p ? '<span class="r7-amt">' + esc(p) + '</span>' : '');
    s += '<button type="button" class="r7-row" data-i="' + i + '" data-id="' + esc(r.id) + '" data-s="' + esc(r.status) + '"><span class="r7-main"><span class="r7-route"><span class="r7-pt">' + esc(short(r.pickup_address)) + '</span>' + ic('right') + '<span class="r7-pt">' + esc(short(r.dropoff_address)) + '</span></span>' +
      '<span class="r7-when">' + esc(when(r.completed_at || r.created_at)) + '</span></span><span class="r7-side">' + side + '<span class="r7-st ' + (done ? 'ok' : (can ? 'bad' : '')) + '">' + st + '</span></span></button>';
  });
  return s;
}
function card(d) {
  if (d.st === 'loading') return '<p class="r7-msg" role="status">' + esc(tx('load')) + '</p><div class="r7-skel" aria-hidden="true"><i></i><i></i><i></i></div>';
  if (d.st === 'empty') return '<div class="r7-empty"><p class="r7-eh">' + esc(tx('empty')) + '</p><p class="r7-msg">' + esc(tx('emptySub')) + '</p><button type="button" class="r7-btn" data-a="book">' + esc(tx('book')) + '</button></div>';
  if (d.st === 'error') return '<div class="r7-empty"><p class="r7-msg" role="status">' + esc(tx('err')) + '</p><button type="button" class="r7-btn" data-a="retry">' + ic('refresh') + '<span>' + esc(tx('retry')) + '</span></button></div>';
  var lab = FILTER === 'done' ? tx('done') : (FILTER === 'cancelled' ? tx('cancelled') : tx('all'));
  var opts = ['all', 'done', 'cancelled'].map(function (k) { var on = FILTER === k; return '<button type="button" class="r7-opt' + (on ? ' on' : '') + '" role="radio" aria-checked="' + on + '" data-f="' + k + '">' + esc(tx(k === 'all' ? 'all' : k)) + '</button>'; }).join('');
  var body = rowsHtml(d.rows); var tg = rebookTarget(d.rows);
  return '<div class="r7-top"><h2 class="r7-h">' + esc(tx('title')) + '</h2><div class="r7-fw"><button type="button" class="r7-filter" data-a="menu" aria-haspopup="true" aria-expanded="' + menuOpen + '" aria-label="' + esc(tx('filter')) + '">' + ic('filter') + '<span>' + esc(lab) + '</span></button>' +
    '<div class="r7-menu" role="radiogroup" aria-label="' + esc(tx('filter')) + '"' + (menuOpen ? '' : ' hidden') + '>' + opts + '</div></div></div>' +
    '<p class="r7-hint">' + esc(tx('hint')) + '</p>' +
    (body ? '<div class="r7-list">' + body + '</div>' : '<p class="r7-msg r7-none">' + esc(tx(FILTER === 'cancelled' ? 'cancelled' : 'done')) + ': 0</p>') +
    (tg ? '<button type="button" class="r7-again" data-a="again">' + ic('refresh') + '<span>' + esc(tx('again', { d: short(tg.addr) })) + '</span></button>' : '');
}
function host() {
  var h = $('r7'); if (h) return h;
  var v = $('view-history'), l = $('history-list'); if (!v || !l) return null;
  h = document.createElement('div'); h.id = 'r7'; h.className = 'r7'; h.setAttribute('data-no-i18n', ''); v.insertBefore(h, l);
  h.addEventListener('click', onClick); return h;
}
var lastRows = null;
function onClick(e) {
  var b = e.target.closest ? e.target.closest('button') : null; if (!b) return;
  var a = b.getAttribute('data-a');
  if (a === 'menu') { menuOpen = !menuOpen; repaint(); return; }
  if (b.hasAttribute('data-f')) { FILTER = b.getAttribute('data-f'); menuOpen = false; repaint(); return; }
  if (a === 'retry') { call('switchRideTab', 'history'); return; }
  if (a === 'book') { call('switchRideTab', 'book'); return; }
  if (a === 'again') {
    var tg = lastRows && rebookTarget(lastRows); if (!tg) return;
    call('switchRideTab', 'book');
    try { if (typeof window.setDropoff === 'function') window.setDropoff(tg.lat, tg.lng, tg.addr); } catch (err) { /* the rider can still type the place */ }
    return;
  }
  if (b.classList.contains('r7-row')) {
    var id = parseInt(b.getAttribute('data-id'), 10), i = parseInt(b.getAttribute('data-i'), 10);
    if (b.getAttribute('data-s') === 'completed' && window.EtelReceipt && id) { try { window.EtelReceipt.open(id); } catch (err) { call('showRideDetail', i); } }
    else call('showRideDetail', i);
  }
}
function repaint() { var h = $('r7'); if (h) { h.removeAttribute('data-k'); } paint(); }
function paint() {
  var v = $('view-history'), on = shown(v), cur = document.documentElement.getAttribute('data-r7');
  if (!on) { if (cur) document.documentElement.removeAttribute('data-r7'); menuOpen = false; return; }
  var d = read(); if (!d) return;
  var h = host(); if (!h) return;
  var off = false; try { off = navigator.onLine === false; } catch (e) { /* online */ }
  lastRows = d.rows || null;
  var key = [lang(), d.st, FILTER, menuOpen, off, d.rows ? d.rows.map(function (r) { return r.id + r.status + (r.fare_paid || '') + (r.fare_final || ''); }).join(',') : '', when(new Date().toISOString())].join('|');
  if (h.getAttribute('data-k') !== key) { h.innerHTML = (off && d.st === 'ready' ? '<p class="r7-off" role="status">' + esc(tx('off')) + '</p>' : '') + card(d); h.setAttribute('data-k', key); }
  if (cur !== '1') document.documentElement.setAttribute('data-r7', '1');
}
function start() {
  paint();
  var v = $('view-history'); if (v) new MutationObserver(function () { window.setTimeout(paint, 0); }).observe(v, { attributes: true, attributeFilter: ['style', 'class'] });
  var l = $('history-list'); if (l) new MutationObserver(function () { window.setTimeout(paint, 0); }).observe(l, { childList: true, subtree: true, characterData: true });
  window.setInterval(paint, 700);
  window.addEventListener('etel:lang', function () { window.setTimeout(repaint, 80); });
  window.addEventListener('online', paint); window.addEventListener('offline', paint);
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && menuOpen) { menuOpen = false; repaint(); } });
}
function boot() { var n = 0, iv = window.setInterval(function () { if (($('view-history') && $('history-list')) || ++n > 60) { window.clearInterval(iv); start(); } }, 250); }
if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot); else boot();
})();
