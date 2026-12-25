/* ETEL Driver - a pop-up when a rider offers a price (additive script, no bundle release).
   A rider can offer their own price. Before: the request card only carried a small "Rider's offer" tag. Now a NEW offer, or an offer the rider RAISED,
   opens a pop-up (js/etel-offer-alert.js): the price in big numbers, where from and to, the distance. "View offer" opens Home and marks the request card,
   where you accept the price or send a counter-offer. The pop-up closes by itself when the request is gone. Data: the same live updates the app already
   receives (etel:stream, sent on by js/etel-sse-poll.js). Nothing is accepted by the pop-up. No server change. */
(function () {
  'use strict';
  if (window.__etelDriverOfferAlert) return; window.__etelDriverOfferAlert = true;
  var T = { en: { fresh: 'A rider offered a price', raised: 'The rider raised the offer', view: 'View offer', km: 'km', mine: 'Your counter-offer' },
    am: { fresh: '\u1270\u1233\u134b\u122a \u12cb\u130b \u12a0\u1245\u122d\u1267\u120d', raised: '\u1270\u1233\u134b\u122a\u12cd \u1245\u1293\u1239\u1295 \u1328\u121d\u122f\u120d', view: '\u1245\u1293\u1239\u1295 \u12ed\u1218\u120d\u12a8\u1271', km: '\u12aa\u121c', mine: '\u12eb\u1240\u1228\u1261\u1275 \u12cb\u130b' } };
  var last = {}, keys = {};   // request id -> the offer we last told about, and the key of its pop-up
  function lang() { try { return localStorage.getItem('etel_lang') === 'am' ? 'am' : 'en'; } catch (e) { return 'en'; } }
  function tx(k) { var l = T[lang()] || T.en; return l[k] == null ? T.en[k] : l[k]; }
  function etb(v) { return 'ETB ' + Math.round(parseFloat(v) || 0); }
  function cardId(card) {
    var t = card.querySelector('[data-ride-id]'); if (t) return parseInt(t.getAttribute('data-ride-id'), 10);
    var m = String(card.id || '').match(/(\d+)$/); if (m) return parseInt(m[1], 10);
    var b = card.querySelectorAll('[onclick]');
    for (var i = 0; i < b.length; i++) { var q = String(b[i].getAttribute('onclick')).match(/\(\s*['"]?(\d+)['"]?/); if (q) return parseInt(q[1], 10); }
    return 0;
  }
  function goView(id) {
    var act = function () {
      var cards = document.querySelectorAll('#requests-list .req-card');
      for (var i = 0; i < cards.length; i++) if (cardId(cards[i]) === id) {
        try { cards[i].scrollIntoView({ block: 'center', behavior: 'smooth' }); } catch (e) { cards[i].scrollIntoView(); }
        cards[i].classList.add('eoa-flash'); (function (c) { window.setTimeout(function () { c.classList.remove('eoa-flash'); }, 3000); })(cards[i]); return;
      }
    };
    try { if (typeof window.switchPage === 'function') window.switchPage('requests'); } catch (e) { /* already there */ }
    window.setTimeout(act, 500); window.setTimeout(act, 1500);
  }
  function busyTrip() { try { var r = window.DRV && DRV.activeRide; return !!(r && r.id && /^(accepted|arrived|in_progress|arriving)$/.test(String(r.status))); } catch (e) { return false; } }
  document.addEventListener('etel:stream', function (ev) {
    var d = ev && ev.detail; if (!d || d.kind !== 'driver' || !d.data || !d.data.requests || !window.EtelOfferAlert) return;
    var seen = {};
    d.data.requests.forEach(function (r) {
      var id = Number(r.id), off = parseFloat(r.rider_offer) || 0; if (!id || off <= 0) return;
      seen[id] = true;
      var before = last[id]; last[id] = off;
      if (busyTrip()) return;
      var raised = before != null && off > before; if (before != null && !raised) return;
      var from = r.pickup_address || r.pickup_addr || '', to = r.dropoff_address || r.dropoff_addr || '', km = parseFloat(r.trip_km != null ? r.trip_km : r.distance_km) || 0, lines = [];
      if (from || to) lines.push([{ n: (from || '?') + ' \u2192 ' + (to || '?') }]);
      if (km > 0) lines.push([{ n: km.toFixed(1) }, tx('km')]);
      if (parseFloat(r.my_counter) > 0) lines.push([tx('mine'), { n: etb(r.my_counter) }]);
      keys[id] = 'drv' + id + ':' + Math.round(off); window.EtelOfferAlert.show({ key: keys[id], title: [tx(raised ? 'raised' : 'fresh')], price: etb(off), lines: lines, ttl: 45, view: tx('view'), onView: function () { goView(id); } });
    });
    Object.keys(last).forEach(function (k) { if (!seen[k]) { delete last[k]; if (keys[k]) { window.EtelOfferAlert.close(keys[k]); delete keys[k]; } } });   /* the request is gone: close its pop-up */
  });
})();
