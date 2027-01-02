/* ETEL pin screen (Phase 2): a full-screen Google map to find a place and drop a pin. Shared by the Ride app and the Driver app.
   - A search box on top (Google Places, Ethiopia only), a pin fixed in the middle, the map moves under it, the address under the pin follows.
   - Round buttons: close (top left), my location, map / satellite. ONE gold button: the confirm text the caller gives.
   - EtelPinPick.open({ title, lat, lng, mark: 'A' | 'B' | '', confirm: 'Confirm pickup here', near: { lat, lng, km }, onPick: function (p) { p.lat, p.lng, p.address } })
     lat/lng = where the map starts (default: the optional near centre, then Hawassa). near = optional service circle: outside it the button stays off.
   - No server call. The page must have loaded Google Maps with the places library (both apps do). Escape and the close button leave the screen.
   Light: Google's own map. Dark: the carbon map (EtelUI.mapStyles) with place names kept. Amharic is a DRAFT; Oromo, Tigrinya, Somali come from the language walker. */
(function () {
  'use strict';
  if (window.EtelPinPick) return;
  var T = { en: { title: 'Choose on map', search: 'Search a place', hint: 'Move the map to place the pin', finding: 'Finding the address...', gps: 'Use my location', sat: 'Satellite view', road: 'Map view',
                  close: 'Close', clear: 'Clear', outside: 'This place is outside the area we serve.', nomap: 'The map is not ready. Check your connection.', locfail: 'Could not get your location. Allow location and try again.',
                  none: 'No place found', confirm: 'Confirm here', pinned: 'Pin here' },
            am: { title: '\u1260\u12ab\u122d\u1273 \u12ed\u121d\u1228\u1321', search: '\u1266\u1273 \u1348\u120d\u130d', hint: '\u1352\u1291\u1295 \u1208\u121b\u1235\u1240\u1218\u1325 \u12ab\u122d\u1273\u12cd\u1295 \u12eb\u1295\u1240\u1233\u1245\u1231', finding: '\u12a0\u12f5\u122b\u123b\u12cd \u1260\u1218\u1348\u1208\u130d \u120b\u12ed...', gps: '\u12eb\u1208\u1201\u1260\u1275\u1295 \u1270\u1320\u1240\u121d', sat: '\u12e8\u1233\u1270\u120b\u12ed\u1275 \u12a5\u12ed\u1273', road: '\u12e8\u12ab\u122d\u1273 \u12a5\u12ed\u1273',
                  close: '\u12dd\u130b', clear: '\u12a0\u1325\u134b', outside: '\u12ed\u1205 \u1266\u1273 \u12a8\u121d\u1293\u1308\u1208\u130d\u120d\u1260\u1275 \u12a0\u12ab\u1263\u1262 \u12cd\u132d \u1290\u12cd\u1362', nomap: '\u12ab\u122d\u1273\u12cd \u1308\u1293 \u12a0\u120d\u1270\u12d8\u130b\u1300\u121d\u1362 \u130d\u1295\u1299\u1290\u1275\u12ce\u1295 \u12eb\u1228\u130b\u130d\u1321\u1362', locfail: '\u12eb\u1209\u1260\u1275\u1295 \u1266\u1273 \u121b\u130d\u1298\u1275 \u12a0\u120d\u1270\u127b\u1208\u121d\u1362 \u12a0\u12ab\u1263\u1262\u1295 \u134d\u1240\u12f1\u1293 \u12a5\u1295\u12f0\u1308\u1293 \u121e\u12ad\u1229\u1362',
                  none: '\u121d\u1295\u121d \u1266\u1273 \u12a0\u120d\u1270\u1308\u1298\u121d', confirm: '\u12a5\u12da\u1205 \u12a0\u1228\u130b\u130d\u1325', pinned: '\u12a5\u12da\u1205 \u1352\u1295' } };
  var HAWASSA = { lat: 7.0504, lng: 38.4955 };
  var S = null;
  function lang() { try { return localStorage.getItem('etel_lang') === 'am' ? 'am' : 'en'; } catch (e) { return 'en'; } }
  function tx(k) { var l = T[lang()] || T.en; return l[k] == null ? T.en[k] : l[k]; }
  function esc(s) { return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'); }
  function $(i) { return document.getElementById(i); }
  function ic(n) { return '<svg class="epp-ic" viewBox="0 0 24 24" aria-hidden="true"><use href="' + (window.EtelPinPickIcons || '../img/') + 'etel-icons.svg#i-' + n + '"/></svg>'; }
  function gm() { return window.google && google.maps && google.maps.Map ? google.maps : null; }
  function km(a, b, c, d) {
    var r = 6371, dl = (c - a) * Math.PI / 180, dg = (d - b) * Math.PI / 180;
    var x = Math.sin(dl / 2) * Math.sin(dl / 2) + Math.cos(a * Math.PI / 180) * Math.cos(c * Math.PI / 180) * Math.sin(dg / 2) * Math.sin(dg / 2);
    return 2 * r * Math.asin(Math.sqrt(x));
  }
  function isDark() {
    var h = document.documentElement.getAttribute('data-etel-theme');
    if (h) return h === 'dark';
    return !!document.body && !document.body.classList.contains('light-mode') && !document.body.classList.contains('light');
  }
  function darkStyles() {
    var s = (window.EtelUI && EtelUI.mapStyles) ? EtelUI.mapStyles(false) : null; if (!s) return null;
    return s.concat([{ featureType: 'poi', elementType: 'labels.text', stylers: [{ visibility: 'on' }] }, { featureType: 'poi', elementType: 'labels.text.fill', stylers: [{ color: '#B4A98A' }] }]);
  }
  function setAddr(text, state) {
    var a = $('epp-addr'), ok = $('epp-ok'); if (!a) return;
    a.textContent = text; a.className = 'epp-addr' + (state === 'bad' ? ' bad' : '');
    if (ok) ok.disabled = state !== 'ok';
  }
  function build() {
    var o = S.o, mark = o.mark ? '<span class="epp-mark">' + esc(o.mark) + '</span>' : '<span class="epp-mark dot"></span>';
    var el = document.createElement('div'); el.id = 'epp'; el.className = 'epp'; el.setAttribute('role', 'dialog'); el.setAttribute('aria-modal', 'true'); el.setAttribute('aria-label', o.title || tx('title'));
    el.innerHTML =
      '<div class="epp-map" id="epp-map"></div>' +
      '<div class="epp-top"><button type="button" class="epp-round" data-epp="close" aria-label="' + esc(tx('close')) + '">' + ic('left') + '</button>' +
        '<div class="epp-search">' + ic('search') + '<input id="epp-q" type="search" enterkeyhint="search" autocomplete="off" placeholder="' + esc(tx('search')) + '" aria-label="' + esc(tx('search')) + '">' +
        '<button type="button" class="epp-x" data-epp="clear" aria-label="' + esc(tx('clear')) + '" hidden>' + ic('x') + '</button></div></div>' +
      '<ul class="epp-list" id="epp-list" role="listbox" hidden></ul>' +
      '<div class="epp-pin" id="epp-pin" aria-hidden="true">' + mark + '<span class="epp-stick"></span><span class="epp-shadow"></span></div>' +
      '<div class="epp-bottom"><div class="epp-side"><button type="button" class="epp-round" data-epp="layers" id="epp-layers" aria-label="' + esc(tx('sat')) + '" title="' + esc(tx('sat')) + '">' + ic('layers') + '</button>' +
        '<button type="button" class="epp-round" data-epp="gps" aria-label="' + esc(tx('gps')) + '" title="' + esc(tx('gps')) + '">' + ic('locate') + '</button></div>' +
      '<div class="epp-sheet"><div class="epp-title">' + esc(o.title || tx('title')) + '</div><div class="epp-addr" id="epp-addr" role="status" aria-live="polite">' + esc(tx('hint')) + '</div>' +
        '<button type="button" class="epp-ok" id="epp-ok" data-epp="ok" disabled>' + esc(o.confirm || tx('confirm')) + '</button></div></div>' +
      '<div class="epp-load" id="epp-load" role="status">' + esc(tx('finding')) + '</div>';
    return el;
  }
  function startMap(tries) {
    if (!S) return;
    var g = gm();
    if (!g) {
      if (tries > 60) { var l = $('epp-load'); if (l) { l.textContent = tx('nomap'); l.className = 'epp-load fail'; } return; }
      setTimeout(function () { startMap(tries + 1); }, 250); return;
    }
    var load = $('epp-load'); if (load) load.hidden = true;
    var dark = isDark(), opts = { center: { lat: S.lat, lng: S.lng }, zoom: 17, disableDefaultUI: true, zoomControl: true, zoomControlOptions: { position: g.ControlPosition.RIGHT_CENTER }, gestureHandling: 'greedy', clickableIcons: false, keyboardShortcuts: false };
    if (dark) { var st = darkStyles(); if (st) opts.styles = st; }
    var map = new g.Map($('epp-map'), opts); S.map = map;
    map.addListener('dragstart', function () { S.moved = true; var p = $('epp-pin'); if (p) p.classList.add('up'); setAddr(tx('finding'), 'wait'); });
    map.addListener('zoom_changed', function () { setAddr(tx('finding'), 'wait'); });
    map.addListener('idle', function () { var p = $('epp-pin'); if (p) p.classList.remove('up'); look(); });
    look();
  }
  function plain(results) {
    for (var i = 0; i < results.length; i++) { var t = results[i].types || []; if (t.indexOf('plus_code') < 0) return results[i].formatted_address; }
    return results[0].formatted_address;
  }
  function look() {
    if (!S || !S.map) return;
    var c = S.map.getCenter(); if (!c) return;
    S.lat = c.lat(); S.lng = c.lng();
    var n = S.o.near, token = S.seq = (S.seq || 0) + 1;
    if (n && n.km && km(S.lat, S.lng, n.lat, n.lng) > n.km) { S.address = ''; setAddr(tx('outside'), 'bad'); return; }
    var fallback = S.lat.toFixed(5) + ', ' + S.lng.toFixed(5);
    if (S.hint && km(S.lat, S.lng, S.hint.lat, S.hint.lng) < 0.05) { S.address = S.hint.addr; setAddr(S.address, 'ok'); return; }
    S.hint = null;
    setAddr(tx('finding'), 'wait');
    var g = gm(); if (!g || !g.Geocoder) { S.address = fallback; setAddr(S.address, 'ok'); return; }
    new g.Geocoder().geocode({ location: { lat: S.lat, lng: S.lng } }, function (res, st) {
      if (!S || S.seq !== token) return;
      S.address = (st === 'OK' && res && res[0]) ? plain(res) : fallback;
      setAddr(S.address, 'ok');
      /* the real name of the place first (Google Maps style), when the ride page's address script is there */
      if (st === 'OK' && res && res.length && window.__etelPlaceLabel) window.__etelPlaceLabel(S.lat, S.lng, res, function (label) { if (!S || S.seq !== token || !label) return; S.address = label; setAddr(label, 'ok'); });
    });
  }
  /* ---- search ---- */
  function bias() { var n = S.o.near, c = n || { lat: S.lat, lng: S.lng }; return { center: { lat: c.lat, lng: c.lng }, radius: 30000 }; }
  function list(items) {
    var ul = $('epp-list'); if (!ul) return;
    if (!items) { ul.hidden = true; ul.innerHTML = ''; return; }
    ul.hidden = false;
    ul.innerHTML = items.length ? items.map(function (p, i) {
      var f = p.structured_formatting || {};
      return '<li role="option"><button type="button" class="epp-opt" data-epp="opt" data-i="' + i + '">' + ic('pin') + '<span><b>' + esc(f.main_text || p.description) + '</b><small>' + esc(f.secondary_text || '') + '</small></span></button></li>';
    }).join('') : '<li class="epp-none">' + esc(tx('none')) + '</li>';
    S.items = items;
  }
  function ask(q) {
    var g = gm(); if (!g || !g.places || !g.places.AutocompleteService) return;
    if (!S.svc) { S.svc = new g.places.AutocompleteService(); S.tok = new g.places.AutocompleteSessionToken(); }
    var seq = S.qseq = (S.qseq || 0) + 1;
    S.svc.getPlacePredictions({ input: q, componentRestrictions: { country: 'et' }, sessionToken: S.tok, locationBias: bias() }, function (res, st) {
      if (!S || S.qseq !== seq) return;
      list(st === 'OK' && res ? res.slice(0, 6) : []);
    });
  }
  function choose(p) {
    var g = gm(); if (!g || !S.map) return;
    var done = function (lat, lng, addr) {
      S.hint = { addr: addr, lat: lat, lng: lng }; S.map.setZoom(17); S.map.panTo({ lat: lat, lng: lng }); list(null);
      var q = $('epp-q'); if (q) { q.blur(); }
    };
    new g.places.PlacesService(S.map).getDetails({ placeId: p.place_id, fields: ['geometry', 'formatted_address', 'name'], sessionToken: S.tok }, function (r, st) {
      if (!S) return;
      S.tok = new g.places.AutocompleteSessionToken();
      if (st === 'OK' && r && r.geometry) done(r.geometry.location.lat(), r.geometry.location.lng(), (r.name && r.formatted_address && r.formatted_address.indexOf(r.name) < 0 ? r.name + ', ' : '') + (r.formatted_address || r.name || p.description));
    });
  }
  /* ---- buttons ---- */
  function gps() {
    if (!navigator.geolocation) { setAddr(tx('locfail'), 'bad'); return; }
    navigator.geolocation.getCurrentPosition(function (pos) {
      if (!S || !S.map) return; S.hint = null; S.map.setZoom(17); S.map.panTo({ lat: pos.coords.latitude, lng: pos.coords.longitude });
    }, function () { if (S) setAddr(tx('locfail'), 'bad'); }, { enableHighAccuracy: true, timeout: 10000 });
  }
  function layers() {
    if (!S || !S.map) return;
    var sat = S.map.getMapTypeId() !== 'hybrid'; S.map.setMapTypeId(sat ? 'hybrid' : 'roadmap');
    var b = $('epp-layers'); if (b) { var t = tx(sat ? 'road' : 'sat'); b.setAttribute('aria-label', t); b.setAttribute('title', t); b.classList.toggle('on', sat); }
  }
  function close(picked) {
    var el = $('epp'); if (el && el.parentNode) el.parentNode.removeChild(el);
    document.documentElement.removeAttribute('data-epp'); document.removeEventListener('keydown', onKey, true);
    var back = S && S.back, cb = picked && S ? S.o.onPick : null, out = picked && S ? { lat: S.lat, lng: S.lng, address: S.address } : null, off = S && S.o.onClose;
    S = null;
    if (back && back.focus) { try { back.focus(); } catch (e) { /* gone */ } }
    if (cb && out) { try { cb(out); } catch (e) { /* the caller's problem */ } } else if (off) { try { off(); } catch (e2) { /* ignore */ } }
  }
  function onKey(e) { if (S && (e.key === 'Escape' || e.keyCode === 27)) { e.preventDefault(); e.stopPropagation(); close(false); } }
  function onClick(e) {
    var b = e.target.closest && e.target.closest('[data-epp]'); if (!b || !S) return;
    var a = b.getAttribute('data-epp');
    if (a === 'close') close(false);
    else if (a === 'clear') { var q = $('epp-q'); if (q) { q.value = ''; q.focus(); } b.hidden = true; list(null); }
    else if (a === 'gps') gps();
    else if (a === 'layers') layers();
    else if (a === 'ok') { if (S.address) close(true); }
    else if (a === 'opt') { var p = S.items && S.items[parseInt(b.getAttribute('data-i'), 10)]; if (p) choose(p); }
  }
  var timer = 0;
  function onInput(e) {
    if (!S || e.target.id !== 'epp-q') return;
    var v = e.target.value.trim(), x = document.querySelector('#epp [data-epp="clear"]'); if (x) x.hidden = !v;
    clearTimeout(timer);
    if (v.length < 2) { list(null); return; }
    timer = setTimeout(function () { ask(v); }, 250);
  }
  function onEnter(e) { if (S && e.target.id === 'epp-q' && e.key === 'Enter') { e.preventDefault(); if (S.items && S.items[0]) choose(S.items[0]); } }
  function open(o) {
    if (S) return;
    o = o || {};
    var n = o.near && isFinite(o.near.lat) && isFinite(o.near.lng) ? o.near : null;
    var lat = isFinite(o.lat) && o.lat ? +o.lat : (n ? n.lat : HAWASSA.lat), lng = isFinite(o.lng) && o.lng ? +o.lng : (n ? n.lng : HAWASSA.lng);
    S = { o: o, lat: lat, lng: lng, address: '', map: null, seq: 0, back: document.activeElement };
    var el = build(); document.body.appendChild(el); document.documentElement.setAttribute('data-epp', '1');
    el.addEventListener('click', onClick); el.addEventListener('input', onInput); el.addEventListener('keydown', onEnter);
    document.addEventListener('keydown', onKey, true);
    var cb = el.querySelector('[data-epp="close"]'); if (cb) cb.focus();
    startMap(0);
    if (!(isFinite(o.lat) && o.lat) && navigator.geolocation) {   /* no start place given: begin where the person is */
      navigator.geolocation.getCurrentPosition(function (pos) { if (S && S.map && !S.moved) { S.map.panTo({ lat: pos.coords.latitude, lng: pos.coords.longitude }); } }, function () { /* stays on the default place */ }, { timeout: 6000, maximumAge: 60000 });
    }
  }
  window.EtelPinPick = { open: open, close: function () { close(false); } };
})();
