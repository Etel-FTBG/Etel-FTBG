/* ETEL Ride - a pop-up when a driver sends you a price offer (additive script, no bundle release).
   Before: the offers were only listed on the "Searching" screen and only refreshed while that screen was open, so a rider on another screen
   (or with the phone in a pocket) did not see them. Now, while your trip is searching, the app asks the server every 4 seconds (ride_counter_list,
   the same action the list uses) and a NEW offer opens a pop-up (js/etel-offer-alert.js) with the price in big numbers, the driver, the distance and
   your own offer. "View offers" takes you to the list where you accept or decline. Nothing is accepted by the pop-up itself. Fails quietly. */
(function () {
  'use strict';
  if (window.__etelRideOfferAlert) return; window.__etelRideOfferAlert = true;
  var T = { en: { one: 'A driver offered you a price', many: 'Drivers offered you prices', view: 'View offers', mine: 'Your offer', away: 'km away', low: 'Lowest offer' },
    am: { one: '\u123e\u134c\u122d \u12cb\u130b \u12a0\u1245\u122d\u1266\u120d\u12ce\u1273\u120d', many: '\u123e\u134c\u122e\u127d \u12cb\u130b \u12a0\u1245\u122d\u1260\u12cd\u120d\u12ce\u1273\u120d', view: '\u1245\u1293\u123e\u127d\u1295 \u12ed\u1218\u120d\u12a8\u1271', mine: '\u12e8\u12a5\u122d\u1235\u12ce \u12cb\u130b', away: '\u12aa.\u121c \u122d\u1240\u1275', low: '\u12dd\u1245\u1270\u129b\u12cd \u1245\u1293\u123d' } };
  var curId = 0, timer = 0, busy = false, slow = 0, ann = {}, openKey = '';
  function lang() { try { return localStorage.getItem('etel_lang') === 'am' ? 'am' : 'en'; } catch (e) { return 'en'; } }
  function tx(k) { var l = T[lang()] || T.en; return l[k] == null ? T.en[k] : l[k]; }
  function token() { try { return (window.Auth && Auth.getToken) ? Auth.getToken() : (localStorage.getItem('etel_token') || ''); } catch (e) { return ''; } }
  function apiUrl() { return (window.ETEL && window.ETEL.api) ? window.ETEL.api : '/delivery/api/boot.php'; }
  function rideId() { try { return (window.RIDE && (RIDE.currentRideId || RIDE.currentRequestId)) || 0; } catch (e) { return 0; } }
  function api(action, body) {
    return fetch(apiUrl(), { method: 'POST', headers: { 'Content-Type': 'application/json', 'Authorization': 'Bearer ' + token() },
      body: JSON.stringify(Object.assign({ action: action }, body || {})) }).then(function (r) { return r.json(); });
  }
  function etb(v) { return 'ETB ' + Math.round(parseFloat(v) || 0); }
  function goView() {
    var act = function () { var p = document.getElementById('rop-offers'); if (!p) return; try { p.scrollIntoView({ block: 'center', behavior: 'smooth' }); } catch (e) { p.scrollIntoView(); } p.classList.add('eoa-flash'); window.setTimeout(function () { p.classList.remove('eoa-flash'); }, 3000); };
    var v = document.getElementById('view-searching');
    if (v && v.classList.contains('active')) { act(); return; }
    try { if (typeof window.switchRideTab === 'function') window.switchRideTab('active'); } catch (e) { /* the tab is not there */ }
    window.setTimeout(act, 700); window.setTimeout(act, 1800);
  }
  function alertFor(d) {
    var list = d.counters || [], fresh = [];
    list.forEach(function (c) { var k = curId + ':' + c.id + ':' + Math.round(c.price); if (c && c.id && !ann[k]) { ann[k] = 1; fresh.push(c); } });   /* only offers we have not told about yet */
    if (!fresh.length) return;
    var keys = fresh.map(function (c) { return c.id + ':' + Math.round(c.price); }), low = fresh.slice().sort(function (a, b) { return a.price - b.price; })[0];
    var mine = d.rider_offer != null ? [tx('mine'), { n: etb(d.rider_offer) }] : null, lines = [];
    if (fresh.length === 1) {
      var c = fresh[0], who = [{ n: c.driver_name || '' }];
      if (c.driver_rating > 0) who.push({ n: '\u2605 ' + c.driver_rating });
      if (c.plate || c.vehicle) who.push({ n: c.plate || c.vehicle });
      lines.push(who);
      if (c.km_away != null) lines.push([{ n: String(c.km_away) }, tx('away')]);
    } else lines.push([tx('low'), { n: etb(low.price) }]);
    if (mine) lines.push(mine);
    var key = 'ride' + curId + ':' + keys.sort().join(',');
    openKey = key;
    if (window.EtelOfferAlert) window.EtelOfferAlert.show({ key: key, title: [tx(fresh.length === 1 ? 'one' : 'many')], price: etb(low.price), lines: lines, ttl: Math.max(20, Math.min(90, (low.ttl_s || 90) - (low.age_s || 0))), view: tx('view'), onView: goView });
  }
  function poll() {
    if (busy || !token()) return;
    var id = rideId(); if (!id) { curId = 0; return; }
    if (id !== curId) { curId = id; ann = {}; }
    busy = true;
    api('ride_counter_list', { ride_id: id }).then(function (r) {
      busy = false; if (!r || !r.success || !r.data) return;
      var d = r.data;
      if (d.status !== 'searching') { if (openKey && window.EtelOfferAlert) { window.EtelOfferAlert.close(openKey); openKey = ''; } slow = 5; return; }   /* the trip moved on: nothing to show */
      slow = 0; alertFor(d);
    }).catch(function () { busy = false; });
  }
  function tick() { if (slow > 0) { slow--; return; } poll(); }
  function start() { timer = window.setInterval(tick, 4000); window.setTimeout(poll, 1500); }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else start();
})();
