/* ETEL Ride - Group trips (share a ride), rider side. Additive script, no bundle release.
   A "Group trip" button on the Book tab opens a sheet:
     - Join: groups near you (made by riders, or posted by drivers on their way) with the price you would pay and the seats left.
     - Start: use the pickup and drop-off you already set, choose how many seats (2, 3 or 4); everyone pays an equal share (1/2, 1/3, 1/4).
     - My group: who is in, your share, the driver once there is one; find a driver now / leave / cancel.
   Server: api/controllers/RideGroupController.php (ride_group_*). Cash only for now: you pay your share to the driver. */
(function () {
  'use strict';
  if (window.__etelRideGroup) return;
  window.__etelRideGroup = true;

  var T = {
    en: { btn: 'Group trip: share a ride and pay less', btnMine: 'My group trip', title: 'Group trip', join: 'Join a group', start: 'Start a group', mine: 'My group',
      close: 'Close', none: 'No group trips near you right now. Start one: other riders going the same way can join.', seatsLeft: 'seats left', seatLeft: 'seat left',
      youPay: 'You pay', each: 'each', ifJoin: 'if you join', whenFull: 'when full', joinBtn: 'Join this trip', total: 'Whole trip', away: 'km away',
      needPlaces: 'Set your pick-up and drop-off on the Book tab first, then open Group trip again.', seats: 'How many people in the car?', create: 'Start group trip',
      creating: 'Starting...', createNote: 'Others near your pick-up place can join. When the car is full, or when you tap "Find a driver", one driver is asked for the whole group.',
      book: 'Find a driver now', booking: 'Asking drivers...', leave: 'Leave group', cancel: 'Cancel group trip', pay: 'Pay your share in cash to the driver.',
      driverPost: 'Driver trip', riderPost: 'Rider group', state_open: 'Waiting for riders', state_finding: 'Looking for a driver', state_driver_coming: 'Driver is coming',
      state_on_trip: 'On the trip', state_done: 'Trip finished', state_cancelled: 'Cancelled', state_expired: 'Expired', driver: 'Driver', call: 'Call driver', you: 'you', lead: 'organiser',
      failed: 'Could not do that. Please try again.', net: 'Network error', locNeed: 'Allow your location, or set your pick-up on the Book tab.', oneMore: 'Waiting for at least one more rider.',
      joinPick: 'Your pick-up place will be the one set on the Book tab (or your location).',
      ownDrop: 'You get off at', ownTotal: 'Whole trip', ownPay: 'you pay', sameDrop: 'You will get off at the group drop-off.', getsOff: 'gets off at' },
    am: { btn: 'የቡድን ጉዞ: መኪና ተጋርተው ያነሰ ይክፈሉ', btnMine: 'የእኔ የቡድን ጉዞ', title: 'የቡድን ጉዞ', join: 'ቡድን ይቀላቀሉ', start: 'ቡድን ይጀምሩ', mine: 'የእኔ ቡድን',
      close: 'ዝጋ', none: 'አሁን በአቅራቢያዎ የቡድን ጉዞ የለም። አንዱን ይጀምሩ: ወደዚያው የሚሄዱ ሌሎች ተሳፋሪዎች ይቀላቀላሉ።', seatsLeft: 'ክፍት መቀመጫ', seatLeft: 'ክፍት መቀመጫ',
      youPay: 'የሚከፍሉት', each: 'እያንዳንዱ', ifJoin: 'ከተቀላቀሉ', whenFull: 'ሲሞላ', joinBtn: 'ይህን ጉዞ ይቀላቀሉ', total: 'ጠቅላላ ጉዞ', away: 'ኪ.ሜ ርቀት',
      needPlaces: 'መጀመሪያ በ"ቦታ ማስያዝ" ገጽ መነሻና መድረሻ ያስቀምጡ፣ ከዚያ የቡድን ጉዞን እንደገና ይክፈቱ።', seats: 'በመኪናው ውስጥ ስንት ሰው?', create: 'የቡድን ጉዞ ጀምር',
      creating: 'በመጀመር ላይ...', createNote: 'በመነሻዎ አቅራቢያ ያሉ ሌሎች ሊቀላቀሉ ይችላሉ። መኪናው ሲሞላ ወይም "ሹፌር ፈልግ" ሲነኩ ለመላው ቡድን አንድ ሹፌር ይጠየቃል።',
      book: 'አሁን ሹፌር ፈልግ', booking: 'ሹፌሮች እየተጠየቁ ነው...', leave: 'ከቡድን ውጣ', cancel: 'የቡድን ጉዞን ሰርዝ', pay: 'ድርሻዎን በጥሬ ገንዘብ ለሹፌሩ ይክፈሉ።',
      driverPost: 'የሹፌር ጉዞ', riderPost: 'የተሳፋሪ ቡድን', state_open: 'ተሳፋሪዎችን በመጠበቅ ላይ', state_finding: 'ሹፌር በመፈለግ ላይ', state_driver_coming: 'ሹፌሩ እየመጣ ነው',
      state_on_trip: 'በጉዞ ላይ', state_done: 'ጉዞ ተጠናቋል', state_cancelled: 'ተሰርዟል', state_expired: 'ጊዜው አልፏል', driver: 'ሹፌር', call: 'ሹፌሩን ደውል', you: 'እርስዎ', lead: 'አደራጅ',
      failed: 'አልተሳካም። እባክዎ እንደገና ይሞክሩ።', net: 'የኔትወርክ ችግር', locNeed: 'አካባቢዎን ይፍቀዱ፣ ወይም መነሻዎን በ"ቦታ ማስያዝ" ገጽ ያስቀምጡ።', oneMore: 'ቢያንስ አንድ ተጨማሪ ተሳፋሪ በመጠበቅ ላይ።',
      joinPick: 'መነሻዎ በ"ቦታ ማስያዝ" ገጽ ያስቀመጡት (ወይም አካባቢዎ) ይሆናል።',
      ownDrop: 'የሚወርዱት', ownTotal: 'ጠቅላላ ጉዞ', ownPay: 'የሚከፍሉት', sameDrop: 'በቡድኑ መድረሻ ይወርዳሉ።', getsOff: 'የሚወርደው' }
  };
  function lang() { try { return localStorage.getItem('etel_lang') === 'am' ? 'am' : 'en'; } catch (e) { return 'en'; } }
  function tx(k) { return (T[lang()] || T.en)[k] || T.en[k] || k; }
  function esc(s) { return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'); }
  function token() { try { return (window.Auth && Auth.getToken) ? Auth.getToken() : (localStorage.getItem('etel_token') || ''); } catch (e) { return ''; } }
  function apiUrl() { return (window.ETEL && window.ETEL.api) ? window.ETEL.api : '/delivery/api/boot.php'; }
  function api(action, body) {
    return fetch(apiUrl(), { method: 'POST', headers: { 'Content-Type': 'application/json', 'Authorization': 'Bearer ' + token() },
      body: JSON.stringify(Object.assign({ action: action }, body || {})) }).then(function (r) { return r.json(); });
  }
  function say(m, kind) { if (typeof window.toast === 'function') window.toast(m, kind === 'err' ? 'err' : 'ok'); }
  function msg(res) { return (res && (res.message || (res.data && res.data.message))) || tx('failed'); }
  function etb(n) { return 'ETB ' + Math.round(Number(n) || 0); }

  var mine = null, pollT = null, tab = 'join', seatsPick = 3, quote = null, here = null;

  function css() {
    if (document.getElementById('rgp-css')) return;
    var s = document.createElement('style'); s.id = 'rgp-css';
    s.textContent = '#rgp-sheet{position:fixed;inset:0;z-index:20000;background:rgba(5,5,10,.72);display:flex;align-items:flex-end;justify-content:center;font-family:Outfit,sans-serif}' +
      '#rgp-sheet .rgp-box{width:min(460px,100vw);max-height:86vh;overflow-y:auto;background:linear-gradient(180deg,#14141f,#0b0b13);border:1px solid rgba(212,175,55,.2);border-bottom:none;border-radius:22px 22px 0 0;padding:20px 18px 26px;color:#EDEDF5 !important}' +
      '#rgp-sheet .rgp-box *{color:inherit;-webkit-text-fill-color:currentColor}' +
      '#rgp-sheet h3{margin:0 0 12px;font-size:16px;font-weight:800;color:#F6E7B0 !important;-webkit-text-fill-color:#F6E7B0 !important}' +
      '#rgp-sheet .rgp-tabs{display:flex;gap:6px;margin-bottom:12px}' +
      '#rgp-sheet .rgp-tab{flex:1;padding:10px 6px;border-radius:12px;border:1px solid rgba(255,255,255,.14);background:transparent;font:inherit;font-weight:700;font-size:12.5px;cursor:pointer;color:#C9C9D8 !important}' +
      '#rgp-sheet .rgp-tab.on{background:rgba(212,175,55,.16);border-color:rgba(212,175,55,.6);color:#F6E7B0 !important}' +
      '#rgp-sheet .rgp-card{border:1px solid rgba(255,255,255,.12);background:rgba(255,255,255,.05);border-radius:14px;padding:12px;margin-bottom:10px}' +
      '#rgp-sheet .rgp-r{display:flex;justify-content:space-between;align-items:center;gap:8px}' +
      '#rgp-sheet .rgp-big{font-size:20px;font-weight:800;color:#F6E7B0 !important;-webkit-text-fill-color:#F6E7B0 !important}' +
      '#rgp-sheet .rgp-sm{font-size:12px;color:#B8B8CC !important;-webkit-text-fill-color:#B8B8CC !important;line-height:1.45}' +
      '#rgp-sheet .rgp-b{display:block;width:100%;border:0;border-radius:12px;padding:12px;font:inherit;font-weight:800;font-size:14px;cursor:pointer;background:linear-gradient(135deg,#FFE9A8,#D4AF37);color:#1a1a2e !important;-webkit-text-fill-color:#1a1a2e !important;margin-top:8px}' +
      '#rgp-sheet .rgp-b.alt{background:transparent;border:1px solid rgba(255,255,255,.2);color:#D8D8E6 !important;-webkit-text-fill-color:#D8D8E6 !important}' +
      '#rgp-sheet .rgp-b:disabled{opacity:.55;cursor:default}' +
      '#rgp-sheet .rgp-seat{flex:1;padding:12px 4px;border-radius:12px;border:1px solid rgba(255,255,255,.16);background:transparent;font:inherit;cursor:pointer;text-align:center}' +
      '#rgp-sheet .rgp-seat.on{background:rgba(212,175,55,.18);border-color:#D4AF37}' +
      '#rgp-sheet .rgp-dots{letter-spacing:3px;font-size:15px;color:#D4AF37 !important;-webkit-text-fill-color:#D4AF37 !important}' +
      '#rgp-sheet .rgp-err{color:#FF8A80 !important;-webkit-text-fill-color:#FF8A80 !important;font-size:12.5px;margin:6px 0;text-align:center;display:none}';
    document.head.appendChild(s);
  }

  function seatDots(g) {
    var o = '';
    for (var i = 0; i < g.seats_total; i++) o += i < g.riders ? '●' : '○';
    return o;
  }
  function getHere(cb) {
    if (window.RIDE && RIDE.pickupLatLng) { here = { lat: RIDE.pickupLatLng.lat, lng: RIDE.pickupLatLng.lng, addr: (document.getElementById('pickup-input') || {}).value || '' }; cb(here); return; }
    if (!navigator.geolocation) { cb(null); return; }
    navigator.geolocation.getCurrentPosition(function (p) { here = { lat: p.coords.latitude, lng: p.coords.longitude, addr: '' }; cb(here); }, function () { cb(null); }, { timeout: 8000, maximumAge: 60000 });
  }

  function groupCard(g, joinable) {
    var who = g.kind === 'driver' ? tx('driverPost') + (g.driver && g.driver.name ? ': ' + esc(g.driver.name) : '') : tx('riderPost');
    var left = g.seats_left === 1 ? tx('seatLeft') : tx('seatsLeft');
    return '<div class="rgp-card"><div class="rgp-r"><span class="rgp-sm">' + who + '</span><span class="rgp-sm">' + (g.km_from_you != null ? esc(g.km_from_you) + ' ' + esc(tx('away')) : '') + '</span></div>' +
      '<div style="margin:6px 0;font-weight:700;font-size:13.5px">' + esc(g.pickup_address || '...') + ' &rarr; ' + esc(g.dropoff_address || '...') + '</div>' +
      '<div class="rgp-r"><div><div class="rgp-big">' + etb(g.share_if_join) + '</div><div class="rgp-sm">' + esc(tx('ifJoin')) + ' (1/' + (g.riders + 1) + ')</div></div>' +
      '<div style="text-align:right"><div class="rgp-dots">' + seatDots(g) + '</div><div class="rgp-sm">' + g.seats_left + ' ' + esc(left) + '</div></div></div>' +
      '<div class="rgp-sm" style="margin-top:4px">' + esc(tx('whenFull')) + ': ' + etb(g.share_when_full) + ' ' + esc(tx('each')) + ' (' + esc(g.fraction_when_full) + ') &middot; ' + esc(tx('total')) + ' ' + etb(g.total_fare) + '</div>' +
      (joinable ? '<div class="rgp-sm" id="rgp-q-' + g.id + '" style="margin-top:6px"></div><button type="button" class="rgp-b" data-rgp-join="' + g.id + '">' + esc(tx('joinBtn')) + '</button>' : '') + '</div>';
  }

  function mineView(g) {
    var h = '<div class="rgp-card"><div class="rgp-r"><b>' + esc(tx('state_' + g.state)) + '</b><span class="rgp-dots">' + seatDots(g) + '</span></div>' +
      '<div style="margin:6px 0;font-weight:700;font-size:13.5px">' + esc(g.pickup_address || '...') + ' &rarr; ' + esc(g.dropoff_address || '...') + '</div>' +
      '<div class="rgp-r"><div><div class="rgp-big">' + etb(g.my_share) + '</div><div class="rgp-sm">' + esc(tx('youPay')) + ' (1/' + g.riders + ')</div></div>' +
      '<div style="text-align:right" class="rgp-sm">' + esc(tx('total')) + ' ' + etb(g.total_fare) + '<br>' + g.seats_left + ' ' + esc(g.seats_left === 1 ? tx('seatLeft') : tx('seatsLeft')) + '</div></div>' +
      '<div class="rgp-sm" style="margin-top:6px">' + esc(tx('pay')) + '</div></div>';
    if ((g.state === 'driver_coming' || g.state === 'on_trip') && window.google && google.maps) h += '<div id="rgp-map-slot" style="height:210px;border-radius:14px;overflow:hidden;margin-bottom:10px"></div>';
    h += '<div class="rgp-card">';
    (g.people || []).forEach(function (p) {
      h += '<div class="rgp-r" style="padding:4px 0"><span>' + esc(p.name) + (p.me ? ' (' + esc(tx('you')) + ')' : '') + (p.lead ? ' <span class="rgp-sm">' + esc(tx('lead')) + '</span>' : '') + '</span><b>' + etb(p.share) + '</b></div>' +
        (p.dropoff_address && p.dropoff_address !== g.dropoff_address ? '<div class="rgp-sm" style="padding:0 0 4px">' + esc(tx('getsOff')) + ' ' + esc(p.dropoff_address) + '</div>' : '');
    });
    h += '</div>';
    if (g.driver) {
      h += '<div class="rgp-card"><div class="rgp-r"><span>' + esc(tx('driver')) + ': <b>' + esc(g.driver.name) + '</b> ' + esc(g.driver.plate || '') + '</span>' +
        (g.driver.phone ? '<a href="tel:' + esc(g.driver.phone) + '" style="color:#F6E7B0 !important;-webkit-text-fill-color:#F6E7B0 !important;font-weight:800">' + esc(tx('call')) + '</a>' : '') + '</div>' +
        (g.driver.vehicle ? '<div class="rgp-sm">' + esc(g.driver.vehicle) + '</div>' : '') + '</div>';
    }
    if (g.can_book) h += '<button type="button" class="rgp-b" data-rgp="book">' + esc(tx('book')) + '</button>';
    else if (g.is_creator && g.state === 'open' && g.riders < 2) h += '<div class="rgp-sm" style="text-align:center">' + esc(tx('oneMore')) + '</div>';
    if (g.is_creator && (g.state === 'open' || g.state === 'finding')) h += '<button type="button" class="rgp-b alt" data-rgp="cancel">' + esc(tx('cancel')) + '</button>';
    else if (!g.is_creator && (g.state === 'open' || g.state === 'finding' || (g.kind === 'driver' && g.state === 'driver_coming'))) h += '<button type="button" class="rgp-b alt" data-rgp="leave">' + esc(tx('leave')) + '</button>';
    return h;
  }

  function startView() {
    if (!window.RIDE || !RIDE.pickupLatLng || !RIDE.dropoffLatLng) return '<div class="rgp-sm" style="text-align:center;padding:14px 4px">' + esc(tx('needPlaces')) + '</div>';
    var h = '<div class="rgp-sm" style="margin-bottom:8px">' + esc(tx('seats')) + '</div><div class="rgp-r" id="rgp-seats" style="gap:8px">';
    var opts = (quote && quote.options) || [{ seats: 2, fraction: '1/2' }, { seats: 3, fraction: '1/3' }, { seats: 4, fraction: '1/4' }];
    opts.forEach(function (o) {
      h += '<button type="button" class="rgp-seat' + (o.seats === seatsPick ? ' on' : '') + '" data-rgp-seat="' + o.seats + '"><b>' + o.seats + '</b><div class="rgp-sm">' + esc(o.fraction) + (o.share ? '<br>' + etb(o.share) : '') + '</div></button>';
    });
    h += '</div>' + (quote ? '<div class="rgp-sm" style="margin-top:8px">' + esc(tx('total')) + ': <b>' + etb(quote.total_fare) + '</b> &middot; ' + esc(String(quote.distance_km)) + ' km</div>' : '') +
      '<div class="rgp-sm" style="margin-top:8px">' + esc(tx('createNote')) + '</div><button type="button" class="rgp-b" data-rgp="create">' + esc(tx('create')) + '</button>';
    return h;
  }

  function tripBody() {
    var vt = (window.RIDE && RIDE.selectedVtype) || 'car';
    if (['car', 'minibus', 'bajaj', 'qute'].indexOf(String(vt).toLowerCase()) < 0) vt = 'car';
    return { pickup_lat: RIDE.pickupLatLng.lat, pickup_lng: RIDE.pickupLatLng.lng, dropoff_lat: RIDE.dropoffLatLng.lat, dropoff_lng: RIDE.dropoffLatLng.lng,
      route_km: RIDE.lastRouteKm || '', pickup_addr: (document.getElementById('pickup-input') || {}).value || '', dropoff_addr: (document.getElementById('dropoff-input') || {}).value || '', vehicle_type: vt };
  }

  function sheet() { return document.getElementById('rgp-sheet'); }
  function body() { return document.getElementById('rgp-body'); }
  function showErr(m) { var e = document.getElementById('rgp-err'); if (e) { e.textContent = m; e.style.display = 'block'; } say(m, 'err'); }

  function render() {
    var b = body(); if (!b) return;
    var h = '<h3>&#128101; ' + esc(tx('title')) + '</h3>';
    if (mine) h += '<div id="rgp-main">' + mineView(mine) + '</div>';
    else {
      h += '<div class="rgp-tabs"><button type="button" class="rgp-tab' + (tab === 'join' ? ' on' : '') + '" data-rgp-tab="join">' + esc(tx('join')) + '</button>' +
        '<button type="button" class="rgp-tab' + (tab === 'start' ? ' on' : '') + '" data-rgp-tab="start">' + esc(tx('start')) + '</button></div><div id="rgp-main">' +
        (tab === 'join' ? '<div class="rgp-sm" style="text-align:center;padding:14px">...</div>' : startView()) + '</div>';
    }
    h += '<div class="rgp-err" id="rgp-err"></div><button type="button" class="rgp-b alt" data-rgp="close">' + esc(tx('close')) + '</button>';
    b.innerHTML = h;
    if (mine) paintMap(mine); else { fitted = false; }
    if (!mine && tab === 'join') loadNearby();
    if (!mine && tab === 'start') loadQuote();
  }

  function loadNearby() {
    getHere(function (h) {
      var m = document.getElementById('rgp-main'); if (!m) return;
      if (!h) { m.innerHTML = '<div class="rgp-sm" style="text-align:center;padding:14px">' + esc(tx('locNeed')) + '</div>'; return; }
      api('ride_group_nearby', { lat: h.lat, lng: h.lng }).then(function (res) {
        var m2 = document.getElementById('rgp-main'); if (!m2 || mine || tab !== 'join') return;
        var list = (res && res.data && res.data.groups) || [];
        m2.innerHTML = list.length ? list.map(function (g) { return groupCard(g, true); }).join('') + '<div class="rgp-sm">' + esc(tx('joinPick')) + '</div>'
          : '<div class="rgp-sm" style="text-align:center;padding:14px">' + esc(tx('none')) + '</div>';
        list.slice(0, 12).forEach(quoteOwn);
      }).catch(function () { var m3 = document.getElementById('rgp-main'); if (m3) m3.innerHTML = '<div class="rgp-sm" style="text-align:center">' + esc(tx('net')) + '</div>'; });
    });
  }
  /* The rider's own drop-off (set on the Book tab): ask the server if it fits this group and what the trip and his share become. */
  var useOwn = {};
  function ownDrop() {
    if (!window.RIDE || !RIDE.dropoffLatLng) return null;
    return { dropoff_lat: RIDE.dropoffLatLng.lat, dropoff_lng: RIDE.dropoffLatLng.lng, dropoff_addr: (document.getElementById('dropoff-input') || {}).value || '' };
  }
  function quoteOwn(g) {
    var od = ownDrop(); useOwn[g.id] = null; if (!od) return;
    if (Math.abs(od.dropoff_lat - g.dropoff_lat) < 0.001 && Math.abs(od.dropoff_lng - g.dropoff_lng) < 0.001) return;
    api('ride_group_join_quote', { group_id: g.id, dropoff_lat: od.dropoff_lat, dropoff_lng: od.dropoff_lng }).then(function (res) {
      var el = document.getElementById('rgp-q-' + g.id), q = res && res.data; if (!el || !q) return;
      if (q.allowed) {
        useOwn[g.id] = od;
        el.textContent = tx('ownDrop') + ' ' + (od.dropoff_addr || '...') + ' - ' + tx('ownTotal') + ' ' + etb(q.total_fare) + ' - ' + tx('ownPay') + ' ' + etb(q.share);
      } else el.textContent = (q.message || '') + ' ' + tx('sameDrop');
    }).catch(function () { /* the card still works with the group's drop-off */ });
  }
  function loadQuote() {
    if (!window.RIDE || !RIDE.pickupLatLng || !RIDE.dropoffLatLng) return;
    api('ride_group_quote', tripBody()).then(function (res) {
      if (res && res.success) { quote = res.data; var m = document.getElementById('rgp-main'); if (m && !mine && tab === 'start') m.innerHTML = startView(); }
    }).catch(function () { /* the buttons still work without prices */ });
  }

  function refreshMine(done) {
    api('ride_group_mine', {}).then(function (res) {
      mine = (res && res.data && res.data.group) || null;
      paintButton();
      if (sheet()) render();
      if (done) done();
    }).catch(function () { if (done) done(); });
  }

  function open() {
    css();
    var old = sheet(); if (old) old.remove();
    var w = document.createElement('div'); w.id = 'rgp-sheet';
    w.setAttribute('role', 'dialog'); w.setAttribute('aria-modal', 'true'); w.setAttribute('aria-label', tx('title'));
    w.innerHTML = '<div class="rgp-box" id="rgp-body"></div>';
    w.addEventListener('click', function (e) {
      if (e.target === w) { closeSheet(); return; }
      var t = e.target.closest('[data-rgp],[data-rgp-tab],[data-rgp-seat],[data-rgp-join]'); if (!t) return;
      onTap(t);
    });
    document.body.appendChild(w);
    render();
    refreshMine();
    if (pollT) clearInterval(pollT);
    pollT = setInterval(function () { if (!sheet()) { clearInterval(pollT); pollT = null; return; } refreshMine(); }, 7000);
  }
  function closeSheet() { var s = sheet(); if (s) s.remove(); if (pollT) { clearInterval(pollT); pollT = null; } }

  function busy(btn, label) { if (btn) { btn.disabled = true; if (label) btn.textContent = label; } }

  function onTap(t) {
    var a = t.getAttribute('data-rgp');
    if (t.hasAttribute('data-rgp-tab')) { tab = t.getAttribute('data-rgp-tab'); render(); return; }
    if (t.hasAttribute('data-rgp-seat')) { seatsPick = parseInt(t.getAttribute('data-rgp-seat'), 10) || 3; var m = document.getElementById('rgp-main'); if (m) m.innerHTML = startView(); return; }
    if (t.hasAttribute('data-rgp-join')) {
      var gid = parseInt(t.getAttribute('data-rgp-join'), 10);
      getHere(function (h) {
        if (!h) { showErr(tx('locNeed')); return; }
        busy(t);
        api('ride_group_join', Object.assign({ group_id: gid, pickup_lat: h.lat, pickup_lng: h.lng, pickup_addr: h.addr }, useOwn[gid] || {})).then(function (res) {
          if (res && res.success) { mine = res.data.group; paintButton(); render(); } else { t.disabled = false; showErr(msg(res)); }
        }).catch(function () { t.disabled = false; showErr(tx('net')); });
      });
      return;
    }
    if (a === 'close') { closeSheet(); return; }
    if (a === 'create') {
      busy(t, tx('creating'));
      var bd = tripBody(); bd.seats = seatsPick;
      api('ride_group_create', bd).then(function (res) {
        if (res && res.success) { mine = res.data.group; paintButton(); render(); } else { t.disabled = false; t.textContent = tx('create'); showErr(msg(res)); }
      }).catch(function () { t.disabled = false; t.textContent = tx('create'); showErr(tx('net')); });
      return;
    }
    if (!mine) return;
    var call = a === 'book' ? 'ride_group_book' : a === 'cancel' ? 'ride_group_cancel' : a === 'leave' ? 'ride_group_leave' : '';
    if (!call) return;
    busy(t, a === 'book' ? tx('booking') : '');
    api(call, { group_id: mine.id }).then(function (res) {
      if (!res || !res.success) { t.disabled = false; showErr(msg(res)); return; }
      if (a === 'book') { mine = res.data.group; paintButton(); render(); } else { mine = null; paintButton(); render(); }
    }).catch(function () { t.disabled = false; showErr(tx('net')); });
  }

  /* Live map: the driver (moves), the pick-up stops in join order (mine highlighted) and the drop-off. The map node is kept between
     refreshes (the sheet is rebuilt every few seconds) and put back into the slot. */
  var mapEl = null, map = null, drvMarker = null, stopMarkers = [], dropMarker = null, dropMarkers = [], fitted = false;
  function pin(bg) {
    return { path: google.maps.SymbolPath ? google.maps.SymbolPath.CIRCLE : 0, scale: 11, fillColor: bg, fillOpacity: 1, strokeColor: '#ffffff', strokeWeight: 2 };
  }
  function paintMap(g) {
    var slot = document.getElementById('rgp-map-slot');
    if (!slot || !window.google || !google.maps) return;
    if (!mapEl) {
      mapEl = document.createElement('div'); mapEl.id = 'rgp-map'; mapEl.style.cssText = 'width:100%;height:100%';
      map = new google.maps.Map(mapEl, { center: { lat: g.pickup_lat, lng: g.pickup_lng }, zoom: 14, disableDefaultUI: true, zoomControl: true, gestureHandling: 'greedy' });
    }
    if (mapEl.parentNode !== slot) slot.appendChild(mapEl);
    stopMarkers.forEach(function (m) { m.setMap(null); }); stopMarkers = [];
    (g.stops || []).forEach(function (st) {
      stopMarkers.push(new google.maps.Marker({ map: map, position: { lat: st.lat, lng: st.lng }, label: { text: String(st.n), color: '#1a1a2e', fontWeight: '800' },
        icon: pin(st.me ? '#D4AF37' : '#B8B8CC'), title: st.me ? tx('you') : '' }));
    });
    var drop = { lat: g.dropoff_lat, lng: g.dropoff_lng };
    dropMarkers.forEach(function (m) { m.setMap(null); }); dropMarkers = [];
    var drops = g.drops || [], own = false;
    drops.forEach(function (dr) {   // one green marker per rider's own drop-off place (same number as his pick-up stop)
      if (Math.abs(dr.lat - drop.lat) > 0.0005 || Math.abs(dr.lng - drop.lng) > 0.0005) own = true;
    });
    if (own) {
      if (dropMarker) { dropMarker.setMap(null); dropMarker = null; }
      drops.forEach(function (dr) {
        dropMarkers.push(new google.maps.Marker({ map: map, position: { lat: dr.lat, lng: dr.lng }, label: { text: String(dr.n), color: '#ffffff', fontWeight: '800' }, icon: pin(dr.me ? '#B8860B' : '#1FA463') }));
      });
    } else if (!dropMarker) dropMarker = new google.maps.Marker({ map: map, position: drop, label: { text: 'B', color: '#ffffff', fontWeight: '800' }, icon: pin('#1FA463') });
    else dropMarker.setPosition(drop);
    var pts = (g.stops || []).map(function (st) { return { lat: st.lat, lng: st.lng }; }); pts.push(drop);
    if (own) drops.forEach(function (dr) { pts.push({ lat: dr.lat, lng: dr.lng }); });
    if (g.driver_pos) {
      var dp = { lat: g.driver_pos.lat, lng: g.driver_pos.lng };
      if (!drvMarker) drvMarker = new google.maps.Marker({ map: map, position: dp, label: { text: '\uD83D\uDE95' }, zIndex: 999, title: tx('driver') });
      else drvMarker.setPosition(dp);
      pts.push(dp);
    } else if (drvMarker) { drvMarker.setMap(null); drvMarker = null; }
    if (!fitted && pts.length > 1 && google.maps.LatLngBounds) {
      var bds = new google.maps.LatLngBounds(); pts.forEach(function (p) { bds.extend(p); }); map.fitBounds(bds, 30); fitted = true;
    }
    if (google.maps.event && google.maps.event.trigger) google.maps.event.trigger(map, 'resize');
  }

  function paintButton() {
    var b = document.getElementById('etel-group-btn'); if (!b) return;
    b.textContent = '👥 ' + (mine ? tx('btnMine') + ' (' + mine.riders + '/' + mine.seats_total + ')' : tx('btn'));
  }
  function injectButton() {
    var view = document.getElementById('view-book');
    if (!view || document.getElementById('etel-group-btn')) return;
    var b = document.createElement('button'); b.id = 'etel-group-btn'; b.type = 'button';
    b.style.cssText = 'width:100%;margin-top:10px;padding:12px;border-radius:12px;border:1px solid rgba(212,175,55,.45);background:rgba(212,175,55,.1);color:#E5C76B;font-weight:800;font-size:13px;cursor:pointer;font-family:Outfit,sans-serif';
    b.onclick = open;
    var after = document.getElementById('etel-schedule-btn') || view.querySelector('.pay-row');
    if (after && after.parentNode) after.parentNode.insertBefore(b, after.nextSibling); else view.appendChild(b);
    paintButton();
  }

  function init() {
    injectButton();
    var obs = new MutationObserver(injectButton);
    obs.observe(document.body, { childList: true, subtree: true });
    refreshMine();
  }
  if (document.readyState !== 'loading') init(); else document.addEventListener('DOMContentLoaded', init);
})();
