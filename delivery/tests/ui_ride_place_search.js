// Ride page: the address search looks NEAR the rider first and a place is written with its REAL NAME in front (js/ride-place-search.js + js/ride-address-fix.js, the real files).
// Needs Playwright (node). No server, no Google: the map objects are fakes.   node delivery/tests/ui_ride_place_search.js    ETEL_ROOT=/older/checkout ... (fails on the old code)
const { chromium } = require('playwright'); const fs = require('fs'); const path = require('path');
const ROOT = process.env.ETEL_ROOT ? path.join(process.env.ETEL_ROOT, 'delivery') : path.join(__dirname, '..');
let pass = 0; const fails = []; const t = (n, c, x) => { if (c) pass++; else fails.push(n + (x ? ' -> ' + x : '')); };
const rd = f => fs.existsSync(path.join(ROOT, 'js', f)) ? fs.readFileSync(path.join(ROOT, 'js', f), 'utf8') : '';
const FIX = rd('ride-address-fix.js'), SEARCH = rd('ride-place-search.js');
(async () => {
  const b = await chromium.launch(); const ctx = await b.newContext({ viewport: { width: 390, height: 844 } }); const p = await ctx.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.setContent('<!doctype html><body><input id="pickup-input"><input id="dropoff-input"></body>');
  await p.evaluate(() => {
    const ll = (a, b) => ({ lat: () => a, lng: () => b });
    window.GEO = { calls: 0, results: [], status: 'OK' }; window.NEAR = { list: [], calls: 0 };
    class AC { constructor(i, o) { this.i = i; this.opts = o || {}; this.set = []; this.ls = []; window.__acs = (window.__acs || []).concat([this]); } setOptions(o) { this.set.push(o); Object.assign(this.opts, o); } addListener(n, f) { this.ls.push(f); } getPlace() { return this.place; } fire(pl) { this.place = pl; this.ls.forEach(f => f()); } }
    window.google = { maps: { LatLngBounds: function (sw, ne) { this.sw = sw; this.ne = ne; },
      Geocoder: function () { this.geocode = function (req, cb) { window.GEO.calls++; setTimeout(() => cb(window.GEO.results, window.GEO.status), 5); }; },
      places: { Autocomplete: AC, PlacesService: function () { this.nearbySearch = function (req, cb) { window.NEAR.calls++; window.NEAR.req = req; setTimeout(() => cb(window.NEAR.list, 'OK'), 5); }; } } } };
    window.mkPlace = (name, lat, lng, types) => ({ name, types, geometry: { location: ll(lat, lng) }, formatted_address: 'Piassa St, Awasa, Ethiopia', address_components: [{ long_name: 'Awasa', types: ['locality'] }] });
    window.mkNear = (name, lat, lng, types) => ({ name, types: types || ['lodging', 'establishment'], geometry: { location: ll(lat, lng) } });
    window.RIDE = { pickupLatLng: { lat: 7.0479, lng: 38.4656 } };
    window.setPickup = function (lat, lng, addr) { RIDE.pickupLatLng = { lat, lng }; document.getElementById('pickup-input').value = addr; };
    window.setDropoff = function (lat, lng, addr) { RIDE.dropoffLatLng = { lat, lng }; document.getElementById('dropoff-input').value = addr; };
    RIDE.autocompletePickup = new google.maps.places.Autocomplete(document.getElementById('pickup-input'), { componentRestrictions: { country: 'ET' } });
    RIDE.autocompleteDropoff = new google.maps.places.Autocomplete(document.getElementById('dropoff-input'), { componentRestrictions: { country: 'ET' } });
    // what the bundle does when a place is picked: the street line wins
    RIDE.autocompleteDropoff.addListener('place_changed', function () { const q = RIDE.autocompleteDropoff.getPlace(); if (q.geometry) setDropoff(q.geometry.location.lat(), q.geometry.location.lng(), q.formatted_address || q.name); });
  });
  await p.addScriptTag({ content: FIX }); await p.addScriptTag({ content: SEARCH || '/* missing */' }); await p.waitForTimeout(1800);

  // ---- 1. search near the rider ----
  const o = await p.evaluate(() => { const a = RIDE.autocompleteDropoff, x = a.opts, c = x.bounds; return { has: !!c, strict: x.strictBounds, fields: x.fields, sw: c && c.sw, ne: c && c.ne, country: x.componentRestrictions && x.componentRestrictions.country, pk: !!RIDE.autocompletePickup.opts.bounds }; });
  t('search: the drop-off box gets a bounds bias around the pickup (not all of Ethiopia)', o.has && o.strict === false && o.sw && o.ne && o.sw.lat < 7.0479 && o.ne.lat > 7.0479 && o.sw.lng < 38.4656 && o.ne.lng > 38.4656 && (o.ne.lat - o.sw.lat) < 0.6, JSON.stringify(o));
  t('search: the bias is soft (strictBounds false), Ethiopia stays the country, the pickup box is biased too', o.country === 'ET' && o.pk);
  t('search: fields include name, address parts and types (to know a real place)', ['geometry', 'name', 'address_components', 'types'].every(k => (o.fields || []).indexOf(k) >= 0), JSON.stringify(o.fields));
  await p.evaluate(() => { RIDE.pickupLatLng = { lat: 9.03, lng: 38.74 }; }); await p.waitForTimeout(1800);
  const o2 = await p.evaluate(() => { const c = RIDE.autocompleteDropoff.opts.bounds || {}; return { sw: c.sw || { lat: 0, lng: 0 }, ne: c.ne || { lat: 0, lng: 0 } }; });
  t('search: moving the pickup to Addis moves the bias with it', o2.sw.lat < 9.03 && o2.ne.lat > 9.03 && o2.sw.lng < 38.74 && o2.ne.lng > 38.74, JSON.stringify(o2));
  await p.evaluate(() => { RIDE.pickupLatLng = null; }); await p.waitForTimeout(1800);
  t('search: nothing known yet: Hawassa is the bias centre', await p.evaluate(() => { const c = window.__etelPlaceSearchBias && window.__etelPlaceSearchBias(); return !!c && Math.abs(c.lat - 7.0621) < 0.01 && Math.abs(c.lng - 38.4763) < 0.01; }));
  await p.evaluate(() => { RIDE.pickupLatLng = { lat: 7.0479, lng: 38.4656 }; }); await p.waitForTimeout(1800);

  // ---- 2. a picked place: real name first ----
  const pick = async (pl) => { await p.evaluate(x => { document.getElementById('dropoff-input').value = ''; RIDE.autocompleteDropoff.fire(window.mkPlace(x.n, x.lat, x.lng, x.ty)); }, pl); await p.waitForTimeout(150); return p.evaluate(() => ({ v: document.getElementById('dropoff-input').value, a: RIDE.dropoffAddress || '' })); };
  let r = await pick({ n: '\u1234\u1295\u1275\u122b\u120d \u1206\u1274\u120d \u1200\u12cb\u1233 / Central Hotel Hawassa', lat: 7.0479, lng: 38.4656, ty: ['lodging', 'establishment', 'point_of_interest'] });
  t('picked place: the box starts with the REAL NAME (Amharic / English as Google writes it)', r.v.indexOf('\u1234\u1295\u1275\u122b\u120d \u1206\u1274\u120d \u1200\u12cb\u1233 / Central Hotel Hawassa') === 0, JSON.stringify(r));
  t('picked place: then the short code and the town, not "Awasa, Ethiopia"', /, [23456789CFGHJMPQRVWX]{4}\+[23456789CFGHJMPQRVWX]{3}, Hawassa$/.test(r.v) && !/Ethiopia|Awasa/.test(r.v), r.v);
  t('picked place: the app keeps the same text as the address it sends (RIDE.dropoffAddress)', r.a === r.v, JSON.stringify(r));
  r = await pick({ n: 'Piassa St', lat: 7.0479, lng: 38.4656, ty: ['route'] });
  t('picked street (no place name): left as the map wrote it', r.v === 'Piassa St, Awasa, Ethiopia', r.v);
  r = await pick({ n: '2FX9+57M', lat: 7.0479, lng: 38.4656, ty: ['plus_code'] });
  t('a plus code picked is not used as a name', !/^2FX9\+57M, /.test(r.v) || r.v.indexOf('Piassa') >= 0, r.v);

  // ---- 3. a map tap or the pin screen: a bad address becomes the nearest real place ----
  const tap = async (addr, results, near, lat, lng) => { await p.evaluate(x => { window.GEO.calls = 0; window.GEO.results = x.res; window.NEAR.list = x.near.map(n => window.mkNear(n[0], n[1], n[2], n[3])); window.NEAR.calls = 0; document.getElementById('dropoff-input').value = ''; setDropoff(x.lat, x.lng, x.addr); }, { addr, res: results, near, lat, lng }); await p.waitForTimeout(400); return p.evaluate(() => ({ v: document.getElementById('dropoff-input').value, a: RIDE.dropoffAddress || '', geo: window.GEO.calls, near: window.NEAR.calls })); };
  const town = { formatted_address: 'Hawassa, Ethiopia', types: ['locality', 'political'], address_components: [{ long_name: 'Hawassa' }] };
  const street = { formatted_address: '2FX9+57M, Piassa St, Awasa, Ethiopia', types: ['street_address'], address_components: [{ long_name: 'Piassa St' }] };
  r = await tap('2FX9+57M, Piassa St, Awasa, Ethiopia', [street, town], [['Central Hotel Hawassa', 7.0479, 38.4658, null]], 7.0479, 38.4656);
  t('your screenshot: a tap on the hotel shows "Central Hotel Hawassa, code, Hawassa" instead of "2FX9+57M, Piassa St, Awasa, Ethiopia"', r.v.indexOf('Central Hotel Hawassa, ') === 0 && /, Hawassa$/.test(r.v) && r.a === r.v, JSON.stringify(r));
  r = await tap('2FX9+57M, Piassa St, Awasa, Ethiopia', [street, town], [['Far Shop', 7.0500, 38.4700, null]], 7.0479, 38.4656);
  t('a place 500 m away is NOT used (street name first, then code and town)', r.v.indexOf('Piassa St, ') === 0 && !/Far Shop/.test(r.v), JSON.stringify(r));
  r = await tap('2FX9+57M, Piassa St, Awasa, Ethiopia', [street, town], [['Mehal Menged', 7.0479, 38.4656, ['route']], ['Hawassa', 7.0479, 38.4656, ['locality', 'political']]], 7.0479, 38.4656);
  t('streets and towns are never taken as the place name', r.v.indexOf('Piassa St, ') === 0, JSON.stringify(r));
  const poi = { formatted_address: 'Central Hotel, Piassa St, Hawassa', types: ['lodging', 'establishment'], address_components: [{ long_name: 'Central Hotel' }] };
  r = await tap('2FX9+57M, Piassa St, Awasa, Ethiopia', [poi, street, town], [], 7.0479, 38.4656);
  t('when the geocoder already knows the place name: used, no extra places lookup', r.v.indexOf('Central Hotel, ') === 0 && r.near === 0, JSON.stringify(r));
  r = await tap('Yaliteseyeme Menigedi, Awasa', [{ formatted_address: 'Yaliteseyeme Menigedi, Awasa', types: ['route'], address_components: [{ long_name: 'Yaliteseyeme Menigedi' }] }, town], [], 7.0479, 38.4656);
  t('unnamed road and no place near: code and town (as before)', /^[23456789CFGHJMPQRVWX]{4}\+[23456789CFGHJMPQRVWX]{3} Hawassa$/.test(r.v), JSON.stringify(r));

  // ---- 4. other scripts replace setDropoff later: the naming must still work, and only once ----
  await p.evaluate(() => { const prev = window.setDropoff; window.setDropoff = function (a, b, c) { return prev.apply(this, arguments); }; }); await p.waitForTimeout(1500);
  r = await tap('2FX9+57M, Piassa St, Awasa, Ethiopia', [street, town], [['Central Hotel Hawassa', 7.0479, 38.4658, null]], 7.0479, 38.4656);
  t('setDropoff replaced by another script: the real name still appears (this was the live bug)', r.v.indexOf('Central Hotel Hawassa, ') === 0, JSON.stringify(r));
  t('... and the map is asked once (not twice) for that tap', r.geo === 1 && r.near === 1, JSON.stringify(r));

  // ---- 5. the pin screen label ----
  const lab = await p.evaluate(() => new Promise(res => { if (typeof window.__etelPlaceLabel !== 'function') return res('(no __etelPlaceLabel)'); window.NEAR.list = [window.mkNear('Central Hotel Hawassa', 7.0479, 38.4658)]; window.__etelPlaceLabel(7.0479, 38.4656, [{ formatted_address: 'Piassa St, Awasa, Ethiopia', types: ['route'], address_components: [{ long_name: 'Piassa St' }] }, { formatted_address: 'Hawassa, Ethiopia', types: ['locality'], address_components: [{ long_name: 'Hawassa' }] }], res); }));
  t('pin screen: the label for a point starts with the real place name', /^Central Hotel Hawassa, [23456789CFGHJMPQRVWX]{4}\+[23456789CFGHJMPQRVWX]{3}, Hawassa$/.test(lab), lab);
  t('no page errors', errs.length === 0, errs.join(' | '));
  await b.close();
  console.log('PASS ' + pass + ' / FAIL ' + fails.length); fails.forEach(f => console.log('FAIL: ' + f)); process.exit(fails.length ? 1 : 0);
})();
