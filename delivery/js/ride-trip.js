/* ETEL Ride R5 (Phase 2, approved pictures 6, 4, 7): Finding your driver, Driver on the way, On the trip.
   Additive layer (after ride-nodriver.js). It reads what the app already knows (RIDE.activeRideData, #searching-timer, #searching-fare, the PIN card of
   ride-pin.js) and draws ONE clean card in #view-searching and #view-active. The old nodes stay in the page (the bundle keeps writing to them) and are only
   hidden while html[data-r5] is set (css/ride-trip.css). Every button calls the same function the old button called: callDriver, RideChat, shareCurrentTrip,
   EtelSafety, showRideIssues, showRoutePath, showCancelReasons, openDriverModal. Times are estimates from the straight line (x1.3) at 20 km/h and are shown with "~".
   Not built (needs server work): "Change drop-off" and the price warning of picture 7. */
(function () {
'use strict';
if (window.__etelRideTrip) return;
window.__etelRideTrip = true;
var T = {
  en: { find: 'Finding your driver', findV: 'Finding your {v}', ask: 'Asking drivers near you', tipT: 'Safety tip', cancelNo: 'Cancel, no fee', cancel: 'Cancel ride', cash: 'Cash', wallet: 'EtelPay', quote: 'quote', drop: 'Change drop-off',
        away: '{n} is about {m} min away', here: '{n} is here', onway: '{n} is on the way', meet: 'Meet at {p}', pin: 'Trip PIN', pinSub: 'Tell the driver', call: 'Call', msg: 'Message', share: 'Share trip', safety: 'Safety',
        arriving: 'Arriving at {t}', ontrip: 'On the trip', left: '{d} \u00B7 ~{m} min \u00B7 ~{k} km left', open: 'Open trip \u00B7 {k} km so far', issue: 'Report a problem', route: 'Route so far', rate: 'New', peak: 'Peak price', driver: 'Your driver', timeE: 'elapsed' },
  am: { find: 'ሾፌር በመፈለግ ላይ', findV: '{v} በመፈለግ ላይ', ask: 'በአቅራቢያዎ ያሉ ሾፌሮችን በመጠየቅ ላይ', tipT: 'የደህንነት ምክር', cancelNo: 'ያለ ክፍያ ሰርዝ', cancel: 'ጉዞውን ሰርዝ', cash: 'ጥሬ ገንዘብ', wallet: 'ኢቴል ፔይ', drop: 'መድረሻ ቀይር', quote: 'ግምት',
        away: '{n} ወደ {m} ደቂቃ ይቀረዋል', here: '{n} እዚህ ደርሷል', onway: '{n} በመንገድ ላይ ነው', meet: 'የመገናኛ ቦታ፦ {p}', pin: 'የጉዞ ፒን', pinSub: 'ለሾፌሩ ይንገሩ', call: 'ደውል', msg: 'መልዕክት', share: 'ጉዞን አጋራ', safety: 'ደህንነት',
        arriving: 'የሚደርሱት በ{t}', ontrip: 'በጉዞ ላይ', left: '{d} \u00B7 ~{m} ደቂቃ \u00B7 ~{k} ኪ.ሜ ቀርቷል', open: 'ክፍት ጉዞ \u00B7 እስካሁን {k} ኪ.ሜ', issue: 'ችግር ሪፖርት አድርግ', route: 'እስካሁን የሄዱበት መንገድ', rate: 'አዲስ', peak: 'የፍላጎት ዋጋ', driver: 'ሾፌርዎ', timeE: '' }
};
var VN = { en: { bajaj: 'Bajaj', qute: 'Qute', moto: 'Moto', car: 'Car', ev_car: 'EV Car', minibus: 'Minibus' }, am: { bajaj: 'ባጃጅ', qute: 'ኩቴ', moto: 'ሞቶ', car: 'መኪና', ev_car: 'ኤሌክትሪክ መኪና', minibus: 'ሚኒባስ' } };
function lang() { try { return localStorage.getItem('etel_lang') === 'am' ? 'am' : 'en'; } catch (e) { return 'en'; } }
function tx(k, o) { var v = (T[lang()] || T.en)[k]; if (v == null) v = T.en[k]; v = String(v == null ? '' : v); if (o) { for (var x in o) { v = v.split('{' + x + '}').join(o[x]); } } return v; }
function esc(s) { return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'); }
function ic(n) { return '<svg viewBox="0 0 24 24" aria-hidden="true"><use href="../img/etel-icons.svg#i-' + n + '"/></svg>'; }
function $(id) { return document.getElementById(id); }
function shown(el) { return !!el && getComputedStyle(el).display !== 'none'; }
function setH(el, key, html) { if (el && el.getAttribute('data-h') !== key) { el.innerHTML = html; el.setAttribute('data-h', key); } }
function setT(el, v) { if (el && el.textContent !== v) el.textContent = v; }
function rd() { return (window.RIDE && window.RIDE.activeRideData) || null; }
function num(v) { v = parseFloat(v); return isFinite(v) ? v : null; }
function km(a, b, c, d) { var r = Math.PI / 180, x = Math.sin((c - a) * r / 2), y = Math.sin((d - b) * r / 2), h = x * x + Math.cos(a * r) * Math.cos(c * r) * y * y; return 6371 * 2 * Math.asin(Math.min(1, Math.sqrt(h))); }
function first(n) { n = String(n || '').trim(); return n.replace(/\s.*$/, ''); }
function initials(n) { var p = String(n || '').trim().split(/\s+/).filter(Boolean); return p.length ? (p[0].charAt(0) + (p[1] ? p[1].charAt(0) : '')).toUpperCase() : '?'; }
function payLabel(m) { m = String(m || (window.RIDE && RIDE.selectedPayment) || 'cash').toLowerCase(); return m === 'cash' ? tx('cash') : (m === 'wallet' ? tx('wallet') : m.charAt(0).toUpperCase() + m.slice(1)); }
function money(v) { v = num(v); return v == null ? '' : 'ETB ' + Math.round(v); }
function safeUrl(u) { u = String(u || ''); return /^(https?:\/\/|\/|\.\.\/|[A-Za-z0-9_\-\/.]+\.(jpg|jpeg|png|webp))/i.test(u) && !/^\s*javascript:/i.test(u) ? u : ''; }
function call(fn) { try { if (typeof window[fn] === 'function') window[fn](); } catch (e) { /* the old button would do the same */ } }

/* what is on screen: 'search', 'ride' (driver on the way), 'trip' or '' */
function mode() {
  if (shown($('view-searching'))) return 'search';
  if (shown($('view-active'))) {
    var d = rd(); if (!d || !(window.RIDE && (RIDE.currentRideId || RIDE.currentRequestId))) return '';
    var s = String(d.status || '');
    if (s === 'in_progress' || s === 'active') return 'trip';
    if (s === 'accepted') return 'ride';
  }
  return '';
}
function pinNow() { var c = $('etel-pin-card'); if (!c || c.style.display === 'none') return ''; var b = c.querySelector('b'); var v = b ? b.textContent.replace(/\D/g, '') : ''; return v.length === 4 ? v : ''; }
function estMin(d, lat, lng) {
  var a = num(d.driver_lat), b = num(d.driver_lng);
  if (a == null || b == null || lat == null || lng == null) return null;
  var k = km(a, b, lat, lng) * 1.3; return { k: k, m: Math.max(1, Math.round(k / 20 * 60)) };
}

/* ---------- searching ---------- */
function buildSearch() {
  var v = $('view-searching'); if (!v) return null;
  var c = $('r5-s');
  if (!c) {
    c = document.createElement('div'); c.id = 'r5-s'; c.className = 'r5'; c.setAttribute('data-no-i18n', '1');
    c.innerHTML = '<h2 class="r5-h" id="r5-sh"></h2><p class="r5-sub" id="r5-ss" role="status"></p><div class="r5-bar" id="r5-sbar" role="progressbar" aria-valuemin="0" aria-valuemax="100"><i id="r5-sfill"></i></div>' +
      '<div class="r5-tip"><span class="r5-ti" id="r5-sti"></span><div class="r5-tx"><b id="r5-stt"></b><span id="r5-stp"></span></div></div>' +
      '<div class="r5-route" id="r5-sroute"></div>' +
      '<div class="r5-foot"><span class="r5-pay" id="r5-spay"></span><button type="button" class="r5-cancel" id="r5-scancel"></button></div>';
    v.insertBefore(c, v.firstChild);
    $('r5-scancel').addEventListener('click', function () { call('showCancelReasons'); });
  }
  return c;
}
function paintSearch() {
  var c = buildSearch(); if (!c) return;
  var d = rd(), vt = (d && d.vehicle_type) || (window.RIDE && RIDE.selectedVtype) || '', name = (VN[lang()] || VN.en)[String(vt).toLowerCase()] || '';
  setT($('r5-sh'), name ? tx('findV', { v: name }) : tx('find'));
  var t = ($('searching-timer') || {}).textContent || '', m = t.match(/(\d+):(\d+)/), secs = m ? (+m[1]) * 60 + (+m[2]) : 0, mm = m ? (+m[1]) + ':' + m[2] : '0:00';
  setT($('r5-ss'), tx('ask') + ' \u00B7 ' + mm);
  var pct = Math.min(100, Math.round(secs / 90 * 100)), f = $('r5-sfill'); if (f && f.getAttribute('data-p') !== String(pct)) { f.style.width = pct + '%'; f.setAttribute('data-p', pct); $('r5-sbar').setAttribute('aria-valuenow', pct); }
  setH($('r5-sti'), 'i', ic('shield')); setT($('r5-stt'), tx('tipT'));
  setT($('r5-stp'), (($('searching-safety-tip') || {}).textContent || '').replace(/\s+/g, ' ').trim());
  var pk = (($('s-pickup-addr') || {}).textContent || '').trim(), dr = (($('s-drop-addr') || {}).textContent || '').trim();
  setH($('r5-sroute'), pk + '|' + dr, '<span class="r5-dot a"></span><span class="r5-rt">' + esc(pk) + '</span><span class="r5-dot b"></span><span class="r5-rt">' + esc(dr) + '</span>');
  var fare = (($('searching-fare') || {}).textContent || '').trim();
  setH($('r5-spay'), payLabel() + '|' + fare, ic('cash') + '<span>' + esc(payLabel()) + '</span>' + (/\d/.test(fare) ? '<em class="r5-chip">' + esc(fare.replace(/\.\d+/, '')) + '</em>' : ''));
  setT($('r5-scancel'), tx('cancelNo'));
}

/* ---------- active (driver on the way / on the trip) ---------- */
function buildActive() {
  var v = $('view-active'); if (!v) return null;
  var c = $('r5-a');
  if (!c) {
    c = document.createElement('div'); c.id = 'r5-a'; c.className = 'r5'; c.setAttribute('data-no-i18n', '1');
    c.innerHTML = '<h2 class="r5-h" id="r5-ah"></h2><p class="r5-sub" id="r5-as" role="status"></p>' +
      '<div class="r5-drv" id="r5-adrv"></div><div class="r5-pin" id="r5-apin"></div>' +
      '<div class="r5-btns" id="r5-abtns"></div>' +
      '<div class="r5-foot"><span class="r5-pay" id="r5-apay"></span><span id="r5-aside"></span></div><div class="r5-more" id="r5-amore"></div>';
    var after = $('ride-offline-badge'); v.insertBefore(c, after ? after.nextSibling : v.firstChild);
    c.addEventListener('click', function (e) {
      var b = e.target.closest && e.target.closest('[data-r5]'); if (!b) return; var a = b.getAttribute('data-r5');
      if (a === 'call') call('callDriver');
      else if (a === 'msg') { try { RideChat.open(RIDE.currentRideId || RIDE.currentRequestId, 'passenger'); } catch (x) { /* chat not ready */ } }
      else if (a === 'share') { var s = $('etel-share-trip-btn'); if (s) s.click(); else call('shareCurrentTrip'); }
      else if (a === 'safety') { try { if (window.EtelSafety) EtelSafety.open(); } catch (x) { /* none */ } }
      else if (a === 'issue') call('showRideIssues');
      else if (a === 'drop') { try { if (typeof window.etelChangeDrop === 'function') window.etelChangeDrop(); } catch (x) { /* screen missing */ } }
      else if (a === 'cancel') call('showCancelReasons');
      else if (a === 'route') { try { showRoutePath(RIDE.currentRideId); } catch (x) { /* none */ } }
      else if (a === 'driver') call('openDriverModal');
      else if (a === 'battery') { var bt = document.querySelector('#view-active button[onclick*="_showBatteryTipModal"]'); if (bt) bt.click(); }
    });
  }
  return c;
}
function btn(a, icon, label) { return '<button type="button" class="r5-b" data-r5="' + a + '">' + ic(icon) + '<span>' + esc(label) + '</span></button>'; }
function paintActive(md) {
  var c = buildActive(); if (!c) return; var d = rd(), trip = md === 'trip';
  var nm = first(d.driver_name) || tx('driver'), plat = num(d.pickup_lat), plng = num(d.pickup_lng), dlat = num(d.dropoff_lat), dlng = num(d.dropoff_lng);
  var open = !!d.open_trip || (!d.dropoff_address && !d.dropoff_addr && dlat == null);
  var dropName = d.dropoff_address || d.dropoff_addr || '';
  var title, sub;
  if (!trip) {
    var e = estMin(d, plat, plng);
    title = e == null ? tx('onway', { n: nm }) : (e.k < 0.15 ? tx('here', { n: nm }) : tx('away', { n: nm, m: e.m }));
    sub = tx('meet', { p: d.pickup_address || d.pickup_addr || '' });
  } else {
    var e2 = estMin(d, dlat, dlng);
    if (open) { title = tx('ontrip'); sub = tx('open', { k: (num(d.traveled_km != null ? d.traveled_km : d.distance_km) || 0).toFixed(1) }); }
    else if (e2 == null) { title = tx('ontrip'); sub = dropName; }
    else { var at = new Date(Date.now() + e2.m * 60000); title = tx('arriving', { t: at.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' }) }); sub = tx('left', { d: dropName, m: e2.m, k: e2.k.toFixed(1) }); }
  }
  setT($('r5-ah'), title); setT($('r5-as'), sub);
  // driver row (picture 4)
  var photo = safeUrl(d.driver_photo || (d.driver && d.driver.photo)), rating = num(d.driver_rating), car = [d.vehicle_color, d.vehicle_make].filter(Boolean).join(' ') || d.vehicle_type || '';
  var plate = d.vehicle_plate || (d.driver && d.driver.plate) || '';
  var av = photo ? '<img src="' + esc(photo) + '" alt="">' : '<span>' + esc(initials(d.driver_name)) + '</span>';
  setH($('r5-adrv'), [photo, d.driver_name, rating, car, plate].join('|'), '<button type="button" class="r5-av" data-r5="driver" aria-label="' + esc(d.driver_name || tx('driver')) + '">' + av + '</button><div class="r5-dn"><b>' + esc(d.driver_name || tx('driver')) + '</b><span>' + ic('star') + (rating ? rating.toFixed(1) : esc(tx('rate'))) + ' \u00B7 ' + esc(car) + '</span></div>' + (plate ? '<span class="r5-plate">' + esc(plate) + '</span>' : ''));
  // trip PIN (only while the driver is coming, and only when the server gave one)
  var pin = trip ? '' : pinNow();
  setH($('r5-apin'), 'p' + pin + lang(), pin ? '<div class="r5-pl"><b>' + esc(tx('pin')) + '</b><span>' + esc(tx('pinSub')) + '</span></div><div class="r5-pd" aria-label="' + esc(tx('pin')) + ' ' + pin.split('').join(' ') + '">' + pin.split('').map(function (x) { return '<i>' + x + '</i>'; }).join('') + '</div>' : '');
  c.querySelector('#r5-apin').hidden = !pin;
  // three buttons
  setH($('r5-abtns'), md + lang(), trip ? btn('share', 'share', tx('share')) + btn('safety', 'shield', tx('safety')) + btn('msg', 'message', tx('msg')) : btn('call', 'phone', tx('call')) + btn('msg', 'message', tx('msg')) + btn('share', 'share', tx('share')));
  var fare = money(d.fare_estimate != null ? d.fare_estimate : (d.fare != null ? d.fare : d.fare_final)), pm = payLabel(d.payment_method);
  setH($('r5-apay'), pm + fare + md + lang() + (d.surge_applied == 1 ? 'p' : ''), ic('cash') + '<span>' + esc(pm) + '</span>' + (fare ? '<em class="r5-chip">' + esc(fare) + '</em>' : '') + (trip && fare ? '<span class="r5-q">' + esc(tx('quote')) + '</span>' : '') + (d.surge_applied == 1 ? '<span class="r5-peak">' + esc(tx('peak')) + '</span>' : ''));
  var canDrop = !open && String(d.payment_method || 'cash').toLowerCase() === 'cash' && !(num(d.rider_offer) > 0) && typeof window.etelChangeDrop === 'function';
  var dropBtn = canDrop ? '<button type="button" class="r5-link r5-drop" data-r5="drop">' + esc(tx('drop')) + '</button>' : '';
  setH($('r5-aside'), md + lang() + canDrop, trip ? (dropBtn || '<button type="button" class="r5-link" data-r5="issue">' + esc(tx('issue')) + '</button>') : '<button type="button" class="r5-cancel" data-r5="cancel">' + esc(tx('cancel')) + '</button>');
  var bat = !!document.querySelector('#view-active button[onclick*="_showBatteryTipModal"]');
  setH($('r5-amore'), md + lang() + canDrop, (trip ? '<button type="button" class="r5-link" data-r5="cancel">' + esc(tx('cancel')) + '</button>' + (dropBtn ? '<button type="button" class="r5-link" data-r5="issue">' + esc(tx('issue')) + '</button>' : '') : '<button type="button" class="r5-link" data-r5="issue">' + esc(tx('issue')) + '</button>' + dropBtn) + '<button type="button" class="r5-link" data-r5="route">' + esc(tx('route')) + '</button>');
}

function paint() {
  var h = document.documentElement, md = mode(), want = md === 'search' ? 'search' : (md === 'ride' || md === 'trip' ? md : '');
  if (md === 'search') paintSearch(); else if (md) paintActive(md);
  if (want) { if (h.getAttribute('data-r5') !== want) h.setAttribute('data-r5', want); } else if (h.getAttribute('data-r5')) h.removeAttribute('data-r5');
}
var tick = 0;
function later() { window.clearTimeout(tick); tick = window.setTimeout(paint, 60); }
function start() {
  paint();
  ['view-searching', 'view-active'].forEach(function (id) { var v = $(id); if (v) new MutationObserver(later).observe(v, { attributes: true, attributeFilter: ['style', 'class'] }); });
  window.setInterval(paint, 700);
  window.addEventListener('etel:lang', function () { window.setTimeout(function () { var a = $('r5-s'), b = $('r5-a'); if (a) a.querySelectorAll('[data-h]').forEach(function (x) { x.removeAttribute('data-h'); }); if (b) b.querySelectorAll('[data-h]').forEach(function (x) { x.removeAttribute('data-h'); }); paint(); }, 150); });
}
function boot() { var n = 0, iv = window.setInterval(function () { if (($('view-searching') && $('view-active')) || ++n > 60) { window.clearInterval(iv); start(); } }, 250); }
if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot); else boot();
})();
