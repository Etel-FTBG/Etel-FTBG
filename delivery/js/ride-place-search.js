/* ETEL Ride - the address search works like Google Maps (additive script, no bundle release).
   1. The pickup and drop-off search boxes now look NEAR the rider first (about 25 km around the pickup, the map centre or the rider's area, else Hawassa).
      Before, they searched all of Ethiopia, so "cen" showed Addis Ababa places first.
   2. A place picked from the list is written with its REAL NAME in front, then the short code, then the town:
          Central Hotel Hawassa, 2FX9+57M, Hawassa
      (before: only the street line "Piassa St, Awasa, Ethiopia", so the driver and the rider did not see the name of the place).
   A plain street or an address with no place name is left as the map wrote it. The script that turns plus codes into names is js/ride-address-fix.js. */
(function () {
    'use strict';
    if (window.__etelPlaceSearch) return;
    window.__etelPlaceSearch = true;

    var HAW = { lat: 7.0621, lng: 38.4763 }, HALF = 0.22;   // about 25 km each way
    var POI = ['establishment', 'point_of_interest', 'premise'];

    function num(v) { v = Number(v); return isFinite(v) ? v : null; }
    function centre() {
        var R = window.RIDE || {}, p = R.pickupLatLng;
        if (p && num(p.lat) != null && num(p.lng) != null) return { lat: +p.lat, lng: +p.lng };
        try { var c = R.map && R.map.getCenter && R.map.getCenter(); if (c) return { lat: c.lat(), lng: c.lng() }; } catch (e) { /* next */ }
        try { var a = window.EtelArea && window.EtelArea.get && window.EtelArea.get(); if (a && num(a.lat) != null && num(a.lng) != null) return { lat: +a.lat, lng: +a.lng }; } catch (e) { /* next */ }
        return HAW;
    }
    function boundsFor(c) {
        var dl = HALF / Math.max(0.2, Math.cos(c.lat * Math.PI / 180));
        return new google.maps.LatLngBounds({ lat: c.lat - HALF, lng: c.lng - dl }, { lat: c.lat + HALF, lng: c.lng + dl });
    }
    function has(types, list) { for (var i = 0; i < list.length; i++) if ((types || []).indexOf(list[i]) !== -1) return true; return false; }

    // the label for a place the rider picked: real name, short code, town
    function labelFor(place, lat, lng) {
        var name = String(place.name || '').replace(/^\s+|\s+$/g, '');
        if (!name || !has(place.types, POI) || /^[23456789CFGHJMPQRVWX]{4,8}\+/i.test(name)) return '';
        var code = typeof window.__etelShortCode === 'function' ? window.__etelShortCode(lat, lng) : '', town = '';
        (place.address_components || []).forEach(function (c) { if (!town && (c.types || []).indexOf('locality') !== -1) town = c.long_name; });
        if (town && typeof window.__etelTown === 'function') town = window.__etelTown(town);
        if (!town && code && code.length < 9) town = 'Hawassa';
        return name + (code ? ', ' + code : '') + (town ? ', ' + town : '');
    }
    function listen(ac, kind) {
        ac.addListener('place_changed', function () {
            var p = ac.getPlace(), g = p && p.geometry && p.geometry.location; if (!g) return;
            var lat = g.lat(), lng = g.lng(), label = labelFor(p, lat, lng); if (!label) return;
            var inp = document.getElementById(kind + '-input'), R = window.RIDE;
            if (inp) inp.value = label;
            if (R) R[kind + 'Address'] = label;
        });
    }

    var lastC = { pickup: null, dropoff: null };
    function setup(ac, kind) {
        if (!ac || !window.google || !google.maps || !google.maps.LatLngBounds) return;
        if (!ac.__etelPS) { ac.__etelPS = 1; listen(ac, kind); lastC[kind] = null; }
        var c = centre(), l = lastC[kind];
        if (!l || Math.abs(l.lat - c.lat) > 0.02 || Math.abs(l.lng - c.lng) > 0.02) {   // about 2 km: look again
            lastC[kind] = c;
            try { ac.setOptions({ bounds: boundsFor(c), strictBounds: false, fields: ['geometry', 'name', 'formatted_address', 'address_components', 'types'] }); } catch (e) { /* the box keeps working */ }
        }
    }
    function tick() {
        var R = window.RIDE; if (!R) return;
        setup(R.autocompletePickup, 'pickup'); setup(R.autocompleteDropoff, 'dropoff');
    }
    window.__etelPlaceSearchBias = centre;   // for the tests
    setInterval(tick, 1500); tick();
})();
