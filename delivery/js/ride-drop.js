/* ETEL Ride R11 (Phase 2, picture 7): "Change drop-off" with a price warning, and a saved Home place. Additive layer (after ride-lost.js). Opens a full screen (#r11,
   html[data-r11]) from window.etelChangeDrop() (the "Change drop-off" link of the trip card, js/ride-trip.js). The rider picks a place (Home, recent places, or a search
   when Google Places is loaded); ONE server call previews the new price (ride_change_dropoff, nothing saved); the rider sees old price, new price and the difference
   and must accept it; a second call (confirm + the price shown) saves it and tells the driver. Home = the rider's saved address labelled Home WITH a position
   (customer_get_addresses / customer_add_address / customer_update_address, already on the server). Amharic is a draft. */
(function () {
'use strict';
if (window.etelChangeDrop) return;
var T = {
  en: { title: 'Change drop-off', back: 'Back', now: 'Now going to', where: 'Where to instead?', search: 'Search a place', home: 'Home', recent: 'Recent places', none: 'Pick a place from the list above.',
        noSearch: 'Search is not ready. Pick Home or a recent place.', checking: 'Checking the new price', warn: 'This changes the price', was: 'Was', willBe: 'New price', more: '+ETB {n}', less: '-ETB {n}', same: 'The price stays the same.',
        estimate: 'The price is an estimate from the straight line. You still pay by the real distance, with the usual limit.', accept: 'Change drop-off, {p}', keep: 'Keep my drop-off', saveHome: 'Save this place as Home',
        done: 'Drop-off changed', doneSub: 'Your driver was told. The new price is {p}.', close: 'Done', retry: 'Try again', off: 'No connection. Connect to the internet and try again.', fail: 'Could not change the drop-off. Try again.',
        moved: 'The price changed while you were looking. Check the new price.', wrong_state: 'You can change the drop-off only while your driver is on the way or on the trip.',
        open_meter: 'An open meter trip is paid by the kilometres driven. Tell your driver where to go.', agreed_price: 'This trip has a price agreed with the driver. Talk to your driver to change the drop-off.',
        not_cash: 'You can change the drop-off only on a cash trip. Talk to your driver.', too_close: 'That place is too close to the pickup.', noTrip: 'No trip is under way.', homeSaved: 'Saved as Home', loadPlaces: 'Loading your places' },
  am: { title: 'መድረሻ ቀይር', back: 'ተመለስ', now: 'አሁን የሚሄዱት ወደ', where: 'በምትኩ ወዴት?', search: 'ቦታ ፈልግ', home: 'ቤት', recent: 'የቅርብ ጊዜ ቦታዎች', none: 'ከላይ ካለው ዝርዝር ቦታ ይምረጡ።',
        noSearch: 'ፍለጋ ገና አልተዘጋጀም። ቤት ወይም የቅርብ ጊዜ ቦታ ይምረጡ።', checking: 'አዲሱን ዋጋ በመፈተሽ ላይ', warn: 'ይህ ዋጋውን ይቀይራል', was: 'ነበር', willBe: 'አዲስ ዋጋ', more: '+ETB {n}', less: '-ETB {n}', same: 'ዋጋው አይቀየርም።',
        estimate: 'ዋጋው ከቀጥታ መስመር የተሰላ ግምት ነው። አሁንም በእውነተኛው ርቀት፣ በተለመደው ገደብ ይከፍላሉ።', accept: 'መድረሻ ቀይር፣ {p}', keep: 'መድረሻዬን አቆይ', saveHome: 'ይህን ቦታ እንደ ቤት አስቀምጥ',
        done: 'መድረሻ ተቀይሯል', doneSub: 'ሹፌርዎ ተነግሮታል። አዲሱ ዋጋ {p} ነው።', close: 'ጨርሷል', retry: 'እንደገና ሞክር', off: 'ግንኙነት የለም። ኢንተርኔት ያገናኙና እንደገና ይሞክሩ።', fail: 'መድረሻውን መቀየር አልተቻለም። እንደገና ይሞክሩ።',
        moved: 'ሲመለከቱ ዋጋው ተቀይሯል። አዲሱን ዋጋ ይመልከቱ።', wrong_state: 'መድረሻ መቀየር የሚቻለው ሹፌርዎ በመንገድ ላይ ወይም በጉዞ ላይ ሲሆን ብቻ ነው።',
        open_meter: 'ክፍት ሜትር ጉዞ በተነዳው ኪሎ ሜትር ይከፈላል። ሹፌርዎን ወዴት እንደሚሄድ ይንገሩት።', agreed_price: 'ይህ ጉዞ ከሹፌሩ ጋር የተስማሙበት ዋጋ አለው። መድረሻ ለመቀየር ሹፌርዎን ያነጋግሩ።',
        not_cash: 'መድረሻ መቀየር የሚቻለው በጥሬ ገንዘብ ጉዞ ላይ ብቻ ነው። ሹፌርዎን ያነጋግሩ።', too_close: 'ያ ቦታ ለመነሻው በጣም ቅርብ ነው።', noTrip: 'በሂደት ላይ ያለ ጉዞ የለም።', homeSaved: 'እንደ ቤት ተቀምጧል', loadPlaces: 'ቦታዎችዎን በመጫን ላይ' }
};
var S = { open: false, st: 'form', pick: null, prev: null, msg: '', busy: false, saveHome: false, home: null, results: [], q: '', srch: 0 };
var lastFocus = null, sess = null;
function lang() { try { return localStorage.getItem('etel_lang') === 'am' ? 'am' : 'en'; } catch (e) { return 'en'; } }
function tx(k, v) { var s = (T[lang()] || T.en)[k]; if (s == null) s = T.en[k]; if (v) for (var x in v) s = s.split('{' + x + '}').join(v[x]); return s; }
function esc(s) { return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'); }
function ic(n) { return '<svg viewBox="0 0 24 24" aria-hidden="true"><use href="../img/etel-icons.svg#i-' + n + '"/></svg>'; }
function $(id) { return document.getElementById(id); }
function apiUrl() {
  var path = location.pathname, mk = '/delivery/', i = path.indexOf(mk);
  var base = i >= 0 ? path.substring(0, i + mk.length) : path.substring(0, path.lastIndexOf('/') + 1).replace(/\/(driver|ride|courier)\/$/, '/');
  return location.protocol + '//' + location.host + base + 'api/boot.php';
}
function token() { try { return (window.Auth && Auth.getToken) ? Auth.getToken() : (localStorage.getItem('etel_token') || ''); } catch (e) { return ''; } }
function call(action, extra) {
  var p = { action: action }; for (var k in (extra || {})) p[k] = extra[k];
  return fetch(apiUrl(), { method: 'POST', headers: { 'Content-Type': 'application/json', 'Authorization': 'Bearer ' + token() }, body: JSON.stringify(p) })
    .then(function (r) { return r.text().then(function (t) { var j = null; try { j = JSON.parse(t); } catch (e) { j = null; } return { status: r.status, j: j }; }); });
}
function ride() { return (window.RIDE && window.RIDE.activeRideData) || null; }
function rideId() { var d = ride(); return (window.RIDE && (RIDE.currentRideId || RIDE.currentRequestId)) || (d && d.id) || 0; }
function recents() { try { var a = JSON.parse(localStorage.getItem('etel_ride_recent') || '[]'); return (Array.isArray(a) ? a : []).filter(function (p) { return p && typeof p.a === 'string' && isFinite(p.lat) && isFinite(p.lng); }).slice(0, 6); } catch (e) { return []; } }
function placesOk() { return !!(window.google && google.maps && google.maps.places && google.maps.places.AutocompleteService); }
function etb(n) { return 'ETB ' + Math.round(n); }
function host() {
  var h = $('r11'); if (h) return h;
  h = document.createElement('div'); h.id = 'r11'; h.className = 'r11'; h.setAttribute('data-no-i18n', ''); h.setAttribute('role', 'dialog'); h.setAttribute('aria-modal', 'true'); h.setAttribute('aria-label', tx('title'));
  h.addEventListener('click', onClick); h.addEventListener('input', onInput); h.addEventListener('change', onChange);
  document.body.appendChild(h); return h;
}
function placeBtn(k, icon, name, sub) { return '<button type="button" class="r11-pl" data-p="' + esc(k) + '"><span class="r11-pi">' + ic(icon) + '</span><span class="r11-pt"><span class="r11-p1">' + esc(name) + '</span>' + (sub ? '<span class="r11-p2">' + esc(sub) + '</span>' : '') + '</span></button>'; }
function render() {
  var h = host(), d = ride() || {}, b = '';
  var top = '<div class="r11-top"><button type="button" class="r11-back" data-a="back" aria-label="' + esc(tx('back')) + '">' + ic('left') + '</button><h2 class="r11-h">' + esc(tx('title')) + '</h2><span class="r11-sp"></span></div>';
  if (S.st === 'busy') b = '<p class="r11-note" role="status">' + esc(tx('checking')) + '</p>';
  else if (S.st === 'done') {
    b = '<div class="r11-ok" role="status"><span class="r11-oi">' + ic('check') + '</span><p class="r11-oh">' + esc(tx('done')) + '</p><p class="r11-os">' + esc(tx('doneSub', { p: etb(S.prev.new_fare) })) + '</p></div>' +
      (S.homeMsg ? '<p class="r11-note">' + esc(tx('homeSaved')) + '</p>' : '') + '<button type="button" class="r11-btn" data-a="back">' + esc(tx('close')) + '</button>';
  } else if (S.st === 'review' && S.prev) {
    var p = S.prev, diff = p.new_fare - p.old_fare;
    var chg = diff === 0 ? tx('same') : (diff > 0 ? tx('more', { n: diff }) : tx('less', { n: Math.abs(diff) }));
    b = '<div class="r11-card"><p class="r11-cn">' + esc(S.pick.a) + '</p></div><div class="r11-warn" role="status"><span class="r11-wi">' + ic('alert') + '</span><span class="r11-wt"><b>' + esc(diff === 0 ? tx('same') : tx('warn')) + '</b>' +
      '<span class="r11-wp">' + esc(tx('was')) + ' ' + esc(etb(p.old_fare)) + '</span><span class="r11-wn">' + esc(tx('willBe')) + ' ' + esc(etb(p.new_fare)) + (diff === 0 ? '' : ' (' + esc(chg) + ')') + '</span></span></div>' +
      '<p class="r11-est">' + esc(tx('estimate')) + '</p>' +
      '<label class="r11-chk"><input type="checkbox" id="r11-home"' + (S.saveHome ? ' checked' : '') + '><span>' + esc(tx('saveHome')) + '</span></label>' +
      (S.msg ? '<p class="r11-err" role="alert">' + esc(S.msg) + '</p>' : '') +
      '<button type="button" class="r11-btn" data-a="accept"' + (S.busy ? ' disabled' : '') + '>' + esc(tx('accept', { p: etb(p.new_fare) })) + '</button><button type="button" class="r11-btn2" data-a="keep">' + esc(tx('keep')) + '</button>';
  } else if (S.st === 'dead') {
    b = '<p class="r11-err" role="alert">' + esc(S.msg) + '</p><button type="button" class="r11-btn2" data-a="back">' + esc(tx('back')) + '</button>';
  } else {
    var recs = recents(), list = '';
    if (S.home) list += placeBtn('home', 'home', tx('home'), S.home.a);
    S.results.forEach(function (x, i) { list += placeBtn('s' + i, 'search', x.a, ''); });
    if (!S.results.length) recs.forEach(function (x, i) { list += placeBtn('r' + i, 'pin', x.a, tx('recent')); });
    b = '<div class="r11-card"><p class="r11-cl">' + esc(tx('now')) + '</p><p class="r11-cn">' + esc(d.dropoff_address || d.dropoff_addr || '') + '</p></div><p class="r11-q">' + esc(tx('where')) + '</p>' +
      (placesOk() ? '<label class="r11-field"><span class="r11-fl">' + esc(tx('search')) + '</span><input id="r11-q" class="r11-in" type="search" autocomplete="off" value="' + esc(S.q) + '"></label>' : '<p class="r11-est">' + esc(tx('noSearch')) + '</p>') +
      (S.msg ? '<p class="r11-err" role="alert">' + esc(S.msg) + '</p>' : '') + '<div class="r11-list">' + (list || '<p class="r11-est">' + esc(tx('none')) + '</p>') + '</div>';
  }
  var key = lang() + '|' + S.st + '|' + S.msg + '|' + S.busy + '|' + (S.pick ? S.pick.a : '') + '|' + (S.prev ? S.prev.new_fare : '') + '|' + S.saveHome + '|' + S.homeMsg + '|' + (S.home ? S.home.a : '') + '|' + S.results.length + '|' + (d.dropoff_address || '') + '|' + recents().length + '|' + placesOk();
  if (h.getAttribute('data-k') === key) return;
  var qv = $('r11-q'), had = qv && document.activeElement === qv; if (qv) S.q = qv.value;
  h.innerHTML = top + '<div class="r11-body">' + b + '</div>'; h.setAttribute('data-k', key);
  if (had) { var q2 = $('r11-q'); if (q2) { q2.focus(); try { q2.setSelectionRange(q2.value.length, q2.value.length); } catch (e) { /* not a text box */ } } }
}
function loadHome() {
  call('customer_get_addresses', {}).then(function (r) {
    var list = (r.j && r.j.success && r.j.data && r.j.data.addresses) || [], f = null;
    for (var i = 0; i < list.length; i++) { var a = list[i]; if (String(a.label || '').trim().toLowerCase() === 'home' && isFinite(parseFloat(a.lat)) && isFinite(parseFloat(a.lng)) && (parseFloat(a.lat) || parseFloat(a.lng))) { f = { id: a.id, a: String(a.address_line || tx('home')), lat: parseFloat(a.lat), lng: parseFloat(a.lng) }; break; } }
    var any = null; for (var j = 0; j < list.length; j++) { if (String(list[j].label || '').trim().toLowerCase() === 'home') any = list[j]; }
    S.home = f; S.homeRow = any; if (S.open) render();
  }, function () { /* no Home chip when offline */ });
}
function reasonText(j, status) {
  var r = j && j.reason;
  if (r && T.en[r] && r !== 'title') return tx(r);
  if (status === 429) return tx('fail');
  return (j && j.message && (status === 409 || status === 422)) ? String(j.message) : tx('fail');
}
function previewFor(p) {
  var id = rideId(); if (!id) { S.st = 'dead'; S.msg = tx('noTrip'); render(); return; }
  S.pick = p; S.st = 'busy'; S.msg = ''; render();
  var off = false; try { off = navigator.onLine === false; } catch (e) { /* online */ }
  if (off) { S.st = 'form'; S.msg = tx('off'); render(); return; }
  call('ride_change_dropoff', { ride_id: id, dropoff_lat: p.lat, dropoff_lng: p.lng, dropoff_addr: p.a }).then(function (r) {
    if (r.j && r.j.success && r.j.data) { S.prev = r.j.data; S.st = 'review'; S.saveHome = false; render(); focusBtn(); return; }
    var rs = r.j && r.j.reason; S.msg = reasonText(r.j, r.status);
    S.st = (rs === 'wrong_state' || rs === 'open_meter' || rs === 'agreed_price' || rs === 'not_cash') ? 'dead' : 'form'; render();
  }, function () { S.st = 'form'; S.msg = tx('off'); render(); });
}
function focusBtn() { var h = $('r11'), b = h && (h.querySelector('.r11-btn') || h.querySelector('.r11-back')); if (b) b.focus(); }
function saveHome(p) {
  var body = { label: 'Home', address_line: p.a, lat: p.lat, lng: p.lng };
  if (S.homeRow && S.homeRow.id) { body.id = S.homeRow.id; return call('customer_update_address', body); }
  return call('customer_add_address', body);
}
function accept() {
  if (S.busy || !S.prev || !S.pick) return;
  S.busy = true; S.msg = ''; render();
  call('ride_change_dropoff', { ride_id: rideId(), dropoff_lat: S.pick.lat, dropoff_lng: S.pick.lng, dropoff_addr: S.pick.a, confirm: 1, expect_fare: S.prev.new_fare }).then(function (r) {
    S.busy = false;
    if (r.j && r.j.success && r.j.data) {
      S.prev = r.j.data; S.st = 'done'; S.homeMsg = false;
      try { if (window.RIDE && RIDE.activeRideData) { RIDE.activeRideData.dropoff_lat = S.pick.lat; RIDE.activeRideData.dropoff_lng = S.pick.lng; RIDE.activeRideData.dropoff_address = S.pick.a; RIDE.activeRideData.fare_estimate = S.prev.new_fare; } } catch (e) { /* the next poll refreshes it */ }
      if (S.saveHome) { saveHome(S.pick).then(function (h) { if (h.j && h.j.success) { S.homeMsg = true; loadHome(); } render(); }, function () { /* the trip change is already saved */ }); }
      render(); focusBtn(); return;
    }
    if (r.j && r.j.reason === 'price_moved') { S.prev = { old_fare: r.j.old_fare, new_fare: r.j.new_fare }; S.msg = tx('moved'); render(); return; }
    var rs = r.j && r.j.reason; S.msg = reasonText(r.j, r.status);
    if (rs === 'wrong_state' || rs === 'open_meter' || rs === 'agreed_price' || rs === 'not_cash') S.st = 'dead';
    render();
  }, function () { S.busy = false; S.msg = tx('off'); render(); });
}
function search(q) {
  S.srch++; var my = S.srch;
  if (!placesOk() || q.trim().length < 3) { S.results = []; render(); return; }
  try {
    var svc = sess || (sess = new google.maps.places.AutocompleteService());
    var o = { input: q, componentRestrictions: { country: 'et' } };
    try { var c = window.__etelPlaceSearchBias && window.__etelPlaceSearchBias(); if (c) o.locationBias = { center: { lat: c.lat, lng: c.lng }, radius: 30000 }; } catch (e) { /* search all of Ethiopia */ }   /* near the rider first */
    svc.getPlacePredictions(o, function (preds) {
      if (my !== S.srch) return;
      S.results = (preds || []).slice(0, 5).map(function (p) { return { pid: p.place_id, a: p.description }; }); render();
    });
  } catch (e) { S.results = []; render(); }
}
function resolveSearch(x) {
  try {
    var ps = new google.maps.places.PlacesService(document.createElement('div'));
    ps.getDetails({ placeId: x.pid, fields: ['geometry', 'name', 'formatted_address'] }, function (res, st) {
      if (!res || !res.geometry || !res.geometry.location) { S.msg = tx('fail'); render(); return; }
      var l = res.geometry.location; previewFor({ a: x.a, lat: typeof l.lat === 'function' ? l.lat() : l.lat, lng: typeof l.lng === 'function' ? l.lng() : l.lng });
    });
  } catch (e) { S.msg = tx('fail'); render(); }
}
var qt = 0;
function onInput(e) { if (e.target && e.target.id === 'r11-q') { S.q = e.target.value; window.clearTimeout(qt); qt = window.setTimeout(function () { search(S.q); }, 300); } }
function onChange(e) { if (e.target && e.target.id === 'r11-home') S.saveHome = !!e.target.checked; }
function onClick(e) {
  var b = e.target.closest ? e.target.closest('button') : null; if (!b) return;
  var a = b.getAttribute('data-a'), p = b.getAttribute('data-p');
  if (p) {
    var x = null;
    if (p === 'home') x = S.home; else if (p.charAt(0) === 'r') x = recents()[parseInt(p.slice(1), 10)]; else if (p.charAt(0) === 's') { var sx = S.results[parseInt(p.slice(1), 10)]; if (sx) { resolveSearch(sx); return; } }
    if (x) previewFor({ a: x.a, lat: +x.lat, lng: +x.lng });
    return;
  }
  if (a === 'back') { close(); return; }
  if (a === 'keep') { S.st = 'form'; S.pick = null; S.prev = null; S.msg = ''; render(); return; }
  if (a === 'accept') accept();
}
function close() {
  S.open = false; document.documentElement.removeAttribute('data-r11');
  var h = $('r11'); if (h) { h.removeAttribute('data-k'); h.innerHTML = ''; }
  if (lastFocus && lastFocus.focus) { try { lastFocus.focus(); } catch (e) { /* gone */ } } lastFocus = null;
}
window.etelChangeDrop = function () {
  S.st = 'form'; S.pick = null; S.prev = null; S.msg = ''; S.busy = false; S.saveHome = false; S.results = []; S.q = ''; S.home = null; S.homeRow = null; S.homeMsg = false;
  lastFocus = document.activeElement; S.open = true;
  var tab = document.querySelector('.ride-tabs'); var th = tab ? Math.round(tab.getBoundingClientRect().height) : 64; document.documentElement.style.setProperty('--r11-tab', th + 'px');
  host().removeAttribute('data-k'); document.documentElement.setAttribute('data-r11', '1'); render(); focusBtn(); loadHome();
};
document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && S.open) close(); });
window.addEventListener('etel:lang', function () { if (S.open) window.setTimeout(function () { var h = $('r11'); if (h) h.removeAttribute('data-k'); render(); }, 80); });
window.setInterval(function () { if (S.open && (S.st === 'form')) render(); }, 1500);
})();
