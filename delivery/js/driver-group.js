/* ETEL Driver - Group trips: post a trip on your way and carry a group.
   A card at the top of the Requests tab:
     - no group: "Post a trip on my way". Pick where you are going, how many seats (2 to 4) and when you leave. Riders near you see the price
       per seat and the seats left, and join. The first rider to join makes your ride (already accepted); more riders can join until you start.
     - a group: the riders (name, phone, pick-up place with a navigate link, share to collect in cash), the seats left, and Cancel.
   A group a rider started shows here too once you accepted its ride (the normal request list shows it first, with the total fare).
   Server: api/controllers/RideGroupController.php (driver_group_post, driver_group_mine, driver_group_cancel). Server text goes through esc. */
(function () {
'use strict';
if (window.__etelDriverGroup) return;
window.__etelDriverGroup = true;
var T = {
  en: { lock: 'Close the seats', unlock: 'Open the seats', locked: 'Seats closed: no more riders can join', msg: 'Message the riders', msgAsk: 'Short message to all riders (max 140 letters):', msgSent: 'Message sent to the riders.', remove: 'Remove', removeAsk: 'Remove this rider from your trip? The fare is shared again among the others.', title: 'Group trip', post: 'Post a trip on my way', intro: 'Going somewhere? Post it. Riders near you can join and share the fare, so the car is full.', where: 'Where are you going?',
    seats: 'Seats for riders', leave: 'Leave in (minutes)', send: 'Post my trip', sending: 'Posting...', cancel: 'Cancel this trip', close: 'Close', total: 'Whole trip',
    each: 'each when full', riders: 'Riders', none: 'No riders yet. They will see your trip and join.', collect: 'Collect in cash', navigate: 'Navigate', call: 'Call',
    left: 'seats left', one: 'seat left', state_open: 'Waiting for riders', state_finding: 'Looking for a driver', state_driver_coming: 'Riders are waiting for you',
    state_on_trip: 'On the trip', pickNeeded: 'Pick a place from the list.', online: 'Go online first so riders near you can find your trip.', fail: 'Could not do that. Try again.',
    paidW: 'Paid with wallet', cashAll: 'Cash to collect', badge: 'Group trip', ridersW: 'riders share this fare', eachW: 'each', dropsW: 'drop-offs', from: 'Pick-up', drop: 'Drop-off', navDrop: 'Navigate to drop-off', fare: 'Total fare', note: 'You earn the whole fare. Each rider pays you an equal share in cash.' },
  am: { lock: 'መቀመጫዎችን ዝጋ', unlock: 'መቀመጫዎችን ክፈት', locked: 'መቀመጫዎች ተዘግተዋል: ተጨማሪ ተሳፋሪ መቀላቀል አይችልም', msg: 'ለተሳፋሪዎች መልእክት', msgAsk: 'ለሁሉም ተሳፋሪዎች አጭር መልእክት (ቢበዛ 140 ፊደል):', msgSent: 'መልእክቱ ለተሳፋሪዎች ተልኳል።', remove: 'አስወግድ', removeAsk: 'ይህን ተሳፋሪ ከጉዞዎ ያስወግዱ? ክፍያው በሌሎቹ መካከል እንደገና ይካፈላል።', title: 'የቡድን ጉዞ', post: 'በመንገዴ ላይ ጉዞ ልለጥፍ', intro: 'ወደ አንድ ቦታ እየሄዱ ነው? ይለጥፉ። በአጠገብዎ ያሉ ተሳፋሪዎች ተቀላቅለው ክፍያውን ይካፈላሉ፣ መኪናዎ ይሞላል።', where: 'ወዴት ይሄዳሉ?',
    seats: 'ለተሳፋሪዎች መቀመጫ', leave: 'የሚነሱበት (ደቂቃ)', send: 'ጉዞዬን ለጥፍ', sending: 'በመለጠፍ ላይ...', cancel: 'ይህን ጉዞ ሰርዝ', close: 'ዝጋ', total: 'ጠቅላላ ጉዞ',
    each: 'ሲሞላ እያንዳንዱ', riders: 'ተሳፋሪዎች', none: 'ገና ተሳፋሪ የለም። ጉዞዎን አይተው ይቀላቀላሉ።', collect: 'በጥሬ የሚሰበሰብ', navigate: 'ምራኝ', call: 'ደውል',
    left: 'ክፍት መቀመጫ', one: 'ክፍት መቀመጫ', state_open: 'ተሳፋሪዎችን በመጠበቅ ላይ', state_finding: 'ሹፌር በመፈለግ ላይ', state_driver_coming: 'ተሳፋሪዎች ይጠብቁዎታል',
    state_on_trip: 'በጉዞ ላይ', pickNeeded: 'ከዝርዝሩ ቦታ ይምረጡ።', online: 'በአጠገብዎ ያሉ ተሳፋሪዎች ጉዞዎን እንዲያገኙ መጀመሪያ መስመር ላይ ይግቡ።', fail: 'አልተሳካም። እንደገና ይሞክሩ።',
    paidW: 'በዋሌት ተከፍሏል', cashAll: 'በጥሬ የሚሰበሰብ', badge: 'የቡድን ጉዞ', ridersW: 'ተሳፋሪዎች ክፍያውን ይጋራሉ', eachW: 'እያንዳንዱ', dropsW: 'መድረሻዎች', from: 'መነሻ', drop: 'መድረሻ', navDrop: 'ወደ መድረሻው ምራኝ', fare: 'ጠቅላላ ክፍያ', note: 'ሙሉውን ክፍያ ያገኛሉ። እያንዳንዱ ተሳፋሪ እኩል ድርሻውን በጥሬ ይከፍልዎታል።' }
};
function lang() { try { return localStorage.getItem('etel_driver_lang') === 'am' ? 'am' : 'en'; } catch (e) { return 'en'; } }
function tx(k) { return (T[lang()] || T.en)[k] || T.en[k] || k; }
function esc(s) { return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'); }
function etb(n) { return 'ETB ' + Math.round(Number(n) || 0); }
function api(action, body, cb) {
  var tok = ''; try { tok = localStorage.getItem('etel_token') || ''; } catch (e) { /* private window */ }
  var url = (window.ETEL && ETEL.api) || '../api/boot.php';
  fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + tok }, body: JSON.stringify(Object.assign({ action: action }, body || {})) })
    .then(function (r) { return r.json(); }).then(function (j) { cb(j); }, function () { cb(null); });
}
function UI() { return window.EtelGroupUI || null; }
function css() {
  if (UI()) UI().css();
  if (document.getElementById('dgp-css')) return;
  var s = document.createElement('style'); s.id = 'dgp-css';
  s.textContent = '#dgp{margin:10px 12px;padding:16px;border-radius:20px;border:1px solid rgba(212,175,55,.45);background:radial-gradient(120% 80% at 0% 0%,rgba(212,175,55,.18),transparent 60%),linear-gradient(160deg,rgba(26,26,44,.92),rgba(14,14,24,.92));box-shadow:0 10px 30px rgba(0,0,0,.3)}body.light-mode #dgp{background:radial-gradient(120% 80% at 0% 0%,rgba(212,175,55,.2),transparent 60%),linear-gradient(160deg,#fffdf5,#f6efd8);box-shadow:0 6px 18px rgba(120,90,10,.12)}' +
    '#dgp h4,#dgp h4 *{margin:0 0 6px;font-size:14px;font-weight:800;color:#f6e7b0 !important;-webkit-text-fill-color:#f6e7b0 !important}' +
    'body.light-mode #dgp h4,body.light-mode #dgp h4 *{color:#6b4e00 !important;-webkit-text-fill-color:#6b4e00 !important}' +
    '#dgp,#dgp p,#dgp span,#dgp div,#dgp label{color:#eef2fb;-webkit-text-fill-color:currentColor}body.light-mode #dgp,body.light-mode #dgp p,body.light-mode #dgp span,body.light-mode #dgp div,body.light-mode #dgp label{color:#2a2110}' +
    '#dgp p{margin:0 0 10px;font-size:12.5px;line-height:1.5;opacity:.92}#dgp .g-r{display:flex;justify-content:space-between;align-items:center;gap:8px;padding:5px 0}' +
    '#dgp .g-b{display:inline-block;border:0;border-radius:14px;padding:11px 18px;font:inherit;font-weight:800;font-size:13px;cursor:pointer;text-decoration:none;color:#1a1a2e !important;-webkit-text-fill-color:#1a1a2e !important;background:linear-gradient(135deg,#FFE9A8,#D4AF37)}' +
    '#dgp .g-b.alt{background:transparent;border:1px solid rgba(212,175,55,.6);color:inherit !important;-webkit-text-fill-color:currentColor !important}' +
    '#dgp .g-b:disabled{opacity:.55}#dgp input,#dgp select{width:100%;box-sizing:border-box;padding:10px;border-radius:10px;border:1px solid rgba(255,255,255,.2);background:rgba(255,255,255,.08);color:inherit;font:inherit;margin:4px 0 10px}' +
    '#dgp .g-p{border-top:1px solid rgba(128,128,128,.22);padding:10px 0}#dgp .g-sm{font-size:12px;opacity:.85}#dgp .g-err{color:#ff8a80 !important;-webkit-text-fill-color:#ff8a80 !important;font-size:12.5px;margin:4px 0}';
  document.head.appendChild(s);
}
var cur = null, form = false, dest = null, routeKm = '', timer = null;

function seatsLine(g) { return g.seats_left + ' ' + (g.seats_left === 1 ? tx('one') : tx('left')); }
function dropLink(p) { return 'https://www.google.com/maps/dir/?api=1&destination=' + encodeURIComponent(p.dropoff_lat + ',' + p.dropoff_lng); }
function navLink(p) { return 'https://www.google.com/maps/dir/?api=1&destination=' + encodeURIComponent(p.pickup_lat + ',' + p.pickup_lng); }

function paint() {
  var host = document.getElementById('page-requests'); if (!host) return;
  var el = document.getElementById('dgp');
  if (!el) { css(); el = document.createElement('div'); el.id = 'dgp';
    /* inside the bottom sheet (under the online bar), NOT first in the page: the page starts with the map space, which would hide the box */
    var sheet = document.getElementById('req-sheet'), anchor = sheet && (document.getElementById('active-ride-container') || document.getElementById('requests-list'));
    if (sheet && anchor && anchor.parentNode === sheet) sheet.insertBefore(el, anchor); else host.insertBefore(el, host.firstChild);
    el.addEventListener('click', onTap); }
  var h = '<h4>&#128101; ' + esc(tx('title')) + '</h4>';
  if (cur) {
    var u = UI(), pk = (cur.state === 'cancelled' || cur.state === 'expired') ? 'bad' : (cur.state === 'done' ? 'ok' : '');
    h += (u ? u.steps(cur.state) : '') + '<div class="g-r">' + (u ? u.pill(tx('state_' + cur.state) || cur.state, pk).replace('<span', '<b').replace('</span>', '</b>') : '<b>' + esc(tx('state_' + cur.state) || cur.state) + '</b>') + '<span class="g-sm">' + esc(seatsLine(cur)) + '</span></div>' +
      (u ? u.route(cur.pickup_address || tx('from'), cur.dropoff_address || '') + '<div class="gx-tiles"><div class="gx-tile"><span class="gx-cap">' + esc(tx('fare')) + '</span><b>' + etb(cur.total_fare) + '</b></div><div class="gx-tile"><span class="gx-cap">' + esc(tx('each')) + ' (' + esc(cur.fraction_when_full) + ')</span><b>' + etb(cur.share_when_full) + '</b></div><div class="gx-tile"><span class="gx-cap">' + esc(tx('riders')) + '</span>' + u.seats(cur.seats_total, cur.riders || (cur.people ? cur.people.length : 0), false) + '</div></div>'
        : '<div class="g-sm">' + esc(cur.pickup_address || tx('from')) + ' &rarr; ' + esc(cur.dropoff_address || '') + '</div>' +
          '<div class="g-r"><span>' + esc(tx('fare')) + '</span><b>' + etb(cur.total_fare) + '</b></div>' +
          '<div class="g-sm">' + esc(tx('each')) + ': ' + etb(cur.share_when_full) + ' (' + esc(cur.fraction_when_full) + ')</div>') +
      (cur.wallet_paid > 0 ? '<div class="g-sm"><b>' + esc(tx('cashAll')) + ': ' + etb(cur.cash_to_collect) + '</b> &middot; ' + etb(cur.wallet_paid) + ' ' + esc(tx('paidW')) + '</div>' : '') +
      '<div style="margin-top:8px"><b>' + esc(tx('riders')) + '</b></div>';
    if (!cur.people || !cur.people.length) h += '<p class="g-sm">' + esc(tx('none')) + '</p>';
    (cur.people || []).forEach(function (p) {
      h += '<div class="g-p"><div class="g-r"><span class="gx-row" style="padding:0">' + (UI() ? UI().avatar(p.name, false) : '') + '<b>' + esc(p.name) + '</b></span><span>' + (p.paid ? '&#9989; <b>' + esc(tx('paidW')) + '</b>' : esc(tx('collect')) + ': <b>' + etb(p.share) + '</b>') + '</span></div>' +
        '<div class="g-sm">' + esc(p.pickup_address || '') + '</div>' +
        (p.dropoff_address ? '<div class="g-sm">' + esc(tx('drop')) + ': ' + esc(p.dropoff_address) + '</div>' : '') + '<div style="margin-top:6px">' +
        '<a class="g-b alt" target="_blank" rel="noopener" href="' + esc(navLink(p)) + '">' + esc(tx('navigate')) + '</a> ' +
        (p.dropoff_lat ? '<a class="g-b alt" target="_blank" rel="noopener" href="' + esc(dropLink(p)) + '">' + esc(tx('navDrop')) + '</a> ' : '') +
        (p.phone ? '<a class="g-b alt" href="tel:' + esc(p.phone) + '">' + esc(tx('call')) + '</a> ' : '') +
        (cur.kind === 'driver' && (cur.state === 'open' || cur.state === 'driver_coming') && p.user_id ? '<button type="button" class="g-b alt" data-g="remove" data-uid="' + esc(p.user_id) + '">' + esc(tx('remove')) + '</button>' : '') + '</div></div>';
    });
    if (cur.kind === 'driver' && (cur.state === 'open' || cur.state === 'driver_coming' || cur.state === 'on_trip')) {
      var canEdit = cur.state !== 'on_trip';
      h += '<div class="dgp-tools" style="margin-top:10px;display:flex;flex-wrap:wrap;gap:8px">' +
        (canEdit ? '<button type="button" class="g-b alt" data-g="lock" data-locked="' + (cur.locked ? 0 : 1) + '">' + esc(tx(cur.locked ? 'unlock' : 'lock')) + '</button>' : '') +
        (cur.people && cur.people.length ? '<button type="button" class="g-b alt" data-g="msg">' + esc(tx('msg')) + '</button>' : '') + '</div>' +
        (cur.locked && canEdit ? '<div class="g-sm" style="margin-top:6px"><b>' + esc(tx('locked')) + '</b></div>' : '');
    }
    if (cur.kind === 'driver' && (cur.state === 'open' || cur.state === 'driver_coming')) h += '<div style="margin-top:10px"><button type="button" class="g-b alt" data-g="cancel">' + esc(tx('cancel')) + '</button></div>';
    h += '<p class="g-sm" style="margin-top:8px">' + esc(tx('note')) + '</p>';
  } else if (form) {
    h += '<label class="g-sm">' + esc(tx('where')) + '</label><input type="text" id="dgp-dest" autocomplete="off">' +
      '<label class="g-sm">' + esc(tx('seats')) + '</label><select id="dgp-seats"><option value="2">2</option><option value="3" selected>3</option><option value="4">4</option></select>' +
      '<label class="g-sm">' + esc(tx('leave')) + '</label><select id="dgp-in"><option value="0">0</option><option value="5">5</option><option value="10" selected>10</option><option value="20">20</option><option value="30">30</option></select>' +
      '<div class="g-err" id="dgp-err" style="display:none"></div><button type="button" class="g-b" data-g="send">' + esc(tx('send')) + '</button> <button type="button" class="g-b alt" data-g="close">' + esc(tx('close')) + '</button>';
  } else {
    h += '<p>' + esc(tx('intro')) + '</p><button type="button" class="g-b" data-g="open">' + esc(tx('post')) + '</button>';
  }
  if (document.activeElement && document.activeElement.id === 'dgp-dest') return;   // do not rebuild the form while typing
  if (form && !cur && el.querySelector('#dgp-dest')) return;   // the form is open: the 15 second refresh must not rebuild it (that emptied the place he had picked)
  el.innerHTML = h;
  if (form && !cur) wirePlaces();
}

function wirePlaces() {
  var inp = document.getElementById('dgp-dest'); if (!inp) return;
  dest = null; routeKm = '';
  if (!(window.google && google.maps && google.maps.places)) return;
  var ac = new google.maps.places.Autocomplete(inp, { componentRestrictions: { country: 'et' }, fields: ['geometry', 'formatted_address', 'name'] });
  ac.addListener('place_changed', function () {
    var pl = ac.getPlace(); if (!pl || !pl.geometry) return;
    dest = { lat: pl.geometry.location.lat(), lng: pl.geometry.location.lng(), addr: pl.formatted_address || pl.name || inp.value };
    routeKm = '';
    if (navigator.geolocation && google.maps.DirectionsService) {
      navigator.geolocation.getCurrentPosition(function (pos) {
        new google.maps.DirectionsService().route({ origin: { lat: pos.coords.latitude, lng: pos.coords.longitude }, destination: { lat: dest.lat, lng: dest.lng }, travelMode: 'DRIVING' }, function (res, st) {
          if (st === 'OK' && res.routes[0] && res.routes[0].legs[0]) routeKm = (res.routes[0].legs[0].distance.value / 1000).toFixed(2);
        });
      }, function () { /* the server uses the straight distance */ }, { timeout: 6000, maximumAge: 60000 });
    }
  });
}

function onTap(e) {
  var t = e.target.closest('[data-g]'); if (!t) return;
  var a = t.getAttribute('data-g');
  if (a === 'open') { form = true; paint(); return; }
  if (a === 'close') { form = false; paint(); return; }
  if (a === 'lock' && cur) { t.disabled = true; api('driver_group_lock', { group_id: cur.id, locked: parseInt(t.getAttribute('data-locked'), 10) }, function (res) { if (res && res.success) cur = res.data.group; else if (res && res.message) window.alert(res.message); paint(); }); return; }
  if (a === 'msg' && cur) {
    var text = window.prompt(tx('msgAsk'), ''); if (!text || !text.trim()) return;
    t.disabled = true; api('driver_group_message', { group_id: cur.id, text: text.trim().slice(0, 140) }, function (res) { t.disabled = false; window.alert((res && res.success) ? tx('msgSent') : ((res && res.message) || tx('fail'))); }); return;
  }
  if (a === 'remove' && cur) {
    if (!window.confirm(tx('removeAsk'))) return;
    t.disabled = true; api('driver_group_remove_rider', { group_id: cur.id, user_id: parseInt(t.getAttribute('data-uid'), 10) }, function (res) { if (res && res.success) cur = res.data.group; else if (res && res.message) window.alert(res.message); paint(); }); return;
  }
  if (a === 'cancel' && cur) { t.disabled = true; api('driver_group_cancel', { group_id: cur.id }, function () { cur = null; load(); }); return; }
  if (a === 'send') {
    var err = document.getElementById('dgp-err');
    function bad(m) { if (err) { err.textContent = m; err.style.display = 'block'; } t.disabled = false; t.textContent = tx('send'); }
    if (!dest) { bad(tx('pickNeeded')); return; }
    t.disabled = true; t.textContent = tx('sending');
    api('driver_group_post', { dropoff_lat: dest.lat, dropoff_lng: dest.lng, dropoff_addr: dest.addr, route_km: routeKm,
      seats: parseInt(document.getElementById('dgp-seats').value, 10), depart_in: parseInt(document.getElementById('dgp-in').value, 10) }, function (res) {
      if (res && res.success) { cur = res.data.group; form = false; paint(); }
      else bad((res && res.message) || tx('fail'));
    });
  }
}

function load() {
  api('driver_group_mine', {}, function (res) {
    if (!res || !res.success) { if (!document.getElementById('dgp')) paint(); return; }   // still show the box, so the driver can always find it
    var g = res.data.group;
    if (!g && !cur && !form && document.getElementById('dgp')) { /* nothing changed */ }
    cur = g || null;
    paint();
  });
}
/* A "Group trip" label on the requests in the list that are group trips: how many riders share the fare and how many drop-offs.
   The list is drawn by the app itself, so this watches it, asks the server which of the shown rides are groups, and adds a small label. */
var tagCache = {}, tagT = null;
function tagHtml(t) {
  var line = '&#128101; ' + esc(tx('badge')) + ' &middot; ' + t.riders + ' ' + esc(tx('ridersW')) + ' (' + etb(t.share) + ' ' + esc(tx('eachW')) + ')' +
    (t.drops > 1 ? ' &middot; ' + t.drops + ' ' + esc(tx('dropsW')) : '');
  return '<div class="dgp-tag" style="margin:0 0 8px;padding:6px 10px;border-radius:10px;font-size:12px;font-weight:800;background:rgba(212,175,55,.18);border:1px solid rgba(212,175,55,.55);color:#f6e7b0;-webkit-text-fill-color:#f6e7b0">' + line + '</div>';
}
function decorate() {
  var cards = document.querySelectorAll('#requests-list .req-card[id^="req-card-"]');
  Array.prototype.forEach.call(cards, function (c) {
    var id = c.id.replace('req-card-', ''), t = tagCache[id] && tagCache[id].t;
    var old = c.querySelector('.dgp-tag');
    if (!t) { if (old) old.remove(); return; }
    if (old) { old.outerHTML = tagHtml(t); return; }
    var top = c.querySelector('.req-top');
    if (top) top.insertAdjacentHTML('afterend', tagHtml(t));
  });
}
function tagCards() {
  var cards = document.querySelectorAll('#requests-list .req-card[id^="req-card-"]'), need = [], now = Date.now();
  Array.prototype.forEach.call(cards, function (c) {
    var id = c.id.replace('req-card-', '');
    if (!tagCache[id] || now - tagCache[id].at > 20000) need.push(parseInt(id, 10));
  });
  decorate();
  if (!need.length) return;
  api('driver_group_tags', { ride_ids: need }, function (res) {
    if (!res || !res.success) return;
    var tags = (res.data && res.data.tags) || {}, at = Date.now();
    need.forEach(function (id) { tagCache[id] = { t: tags[id] || null, at: at }; });
    decorate();
  });
}
function watchList() {
  var list = document.getElementById('requests-list');
  if (!list || list.__dgpWatch || !window.MutationObserver) return;
  list.__dgpWatch = true;
  new MutationObserver(function () { clearTimeout(tagT); tagT = setTimeout(tagCards, 150); }).observe(list, { childList: true });
  tagCards();
}

function init() {
  if (!document.getElementById('page-requests')) return;
  watchList();
  load();
  if (!timer) timer = setInterval(function () { if (!document.hidden) load(); }, 15000);
}
if (document.readyState !== 'loading') init(); else document.addEventListener('DOMContentLoaded', init);
})();
