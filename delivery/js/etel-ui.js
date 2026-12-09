/* ETEL UI kit - shared by the rider and driver bundles.
 *
 * 1. EtelUI.icon(name, size)  - one drawn SVG icon family (24px grid, 1.75
 *    stroke, round caps, currentColor) so nav, buttons and badges stop using
 *    emoji as icons.
 * 2. EtelUI.vehicleGlyph(type) - the same family, for Bajaj / Moto / Car /
 *    Minibus / Qute.
 * 3. EtelUI.mapStyles(isLight) - carbon + gold map styling, applied client
 *    side. Both maps used to be created with a Cloud mapId, which ignores
 *    `styles` entirely and left the rider map in default light Google colours
 *    under a dark gold UI. All markers in this app are classic
 *    google.maps.Marker, which does not need a mapId.
 * 4. EtelUI.glideMarker(marker, pos, {type}) eases a marker to a new fix and
 *    turns the badge to its heading.
 *    EtelUI.vehicleMarker(type, opts) - google.maps.Marker icon (round carbon
 *    badge, gold ring, vehicle glyph) replacing emoji-on-circle pins.
 */
(function () {
    "use strict";

    var GOLD = "#E5C76B";
    var CARBON = "#0F0F16";

    /* Paths drawn for a 24x24 grid. Strokes only, no fills. */
    var P = {
        car: '<path d="M3.5 16.5v-3a1.2 1.2 0 0 1 .9-1.15L6.2 11l1.5-3.1A1.8 1.8 0 0 1 9.3 7h5.4a1.8 1.8 0 0 1 1.6.9L17.8 11l1.8.35a1.2 1.2 0 0 1 .9 1.15v4"/><path d="M5.5 16.5h-2M20.5 16.5h-2M9.2 16.5h5.6"/><circle cx="7.5" cy="16.5" r="1.9"/><circle cx="16.5" cy="16.5" r="1.9"/><path d="M6.4 11h11.2"/>',
        bajaj: '<path d="M4 17V9.6a1 1 0 0 1 .3-.7L7 6h7.2a1 1 0 0 1 .9.55L16.7 10H19a1.5 1.5 0 0 1 1.5 1.5V17"/><path d="M4 17h1.6M9.4 17h5.2M18.4 17h2.1"/><circle cx="7.5" cy="17" r="1.9"/><circle cx="16.5" cy="17" r="1.9"/><path d="M4 10h12.7M10 6v4"/>',
        moto: '<circle cx="6" cy="16.5" r="3"/><circle cx="18" cy="16.5" r="3"/><path d="M6 16.5l3.2-6.2h3.6l3.7 6.2"/><path d="M9.2 10.3L8.2 8H6M12.8 10.3l1.3-2.8H17M10.4 13.2h4"/>',
        minibus: '<rect x="3" y="6.5" width="18" height="10" rx="2"/><path d="M3 12h18M9 6.5V12M15 6.5V12"/><circle cx="7.5" cy="17.5" r="1.7"/><circle cx="16.5" cy="17.5" r="1.7"/>',
        hail: '<path d="M7.5 9l1.1-3h6.8l1.1 3"/><path d="M12 6V4.5M10.2 4.5h3.6"/><rect x="3.5" y="9" width="17" height="7.5" rx="1.8"/><path d="M7 16.5v2M17 16.5v2M3.5 13h17"/>',
        pin: '<path d="M12 21s-6.5-5.6-6.5-11a6.5 6.5 0 0 1 13 0c0 5.4-6.5 11-6.5 11z"/><circle cx="12" cy="10" r="2.3"/>',
        history: '<path d="M4 12a8 8 0 1 0 2.4-5.7L4 8.5"/><path d="M4 4v4.5h4.5M12 8v4.2l2.8 1.8"/>',
        phone: '<path d="M6.8 4h2.6l1.3 3.6-1.7 1.2a10 10 0 0 0 5.2 5.2l1.2-1.7 3.6 1.3v2.6a2 2 0 0 1-2.1 2A14.5 14.5 0 0 1 4.8 6.1 2 2 0 0 1 6.8 4z"/>',
        chat: '<path d="M5 6.5h14a1.5 1.5 0 0 1 1.5 1.5v7a1.5 1.5 0 0 1-1.5 1.5h-7l-4 3v-3H5A1.5 1.5 0 0 1 3.5 15V8A1.5 1.5 0 0 1 5 6.5z"/><path d="M8 10.5h8M8 13h5"/>',
        alert: '<path d="M12 4.5l8.5 14.5h-17z"/><path d="M12 10.2v4M12 16.6v.1"/>',
        share: '<path d="M8 12.5l8-4M8 11.5l8 4"/><circle cx="6.5" cy="12" r="2"/><circle cx="17.5" cy="8" r="2"/><circle cx="17.5" cy="16" r="2"/>',
        route: '<circle cx="6" cy="18" r="2"/><circle cx="18" cy="6" r="2"/><path d="M8 18h6.5a3 3 0 0 0 0-6h-5a3 3 0 0 1 0-6H16"/>',
        flag: '<path d="M6 20V4.5M6 5.5h10.5l-2 3.5 2 3.5H6"/>',
        star: '<path d="M12 4l2.4 5 5.4.7-4 3.8 1 5.4L12 16.2 7.2 18.9l1-5.4-4-3.8 5.4-.7z"/>',
        shield: '<path d="M12 3.5l7 2.6v5.4c0 4.2-2.9 7.3-7 9-4.1-1.7-7-4.8-7-9V6.1z"/><path d="M12 8.5v4M12 15.2v.1"/>',
        close: '<path d="M6 6l12 12M18 6L6 18"/>',
        check: '<path d="M5 12.5l4.5 4.5L19 7.5"/>',
        sun: '<circle cx="12" cy="12" r="3.6"/><path d="M12 3.5v2M12 18.5v2M3.5 12h2M18.5 12h2M6 6l1.4 1.4M16.6 16.6L18 18M18 6l-1.4 1.4M7.4 16.6L6 18"/>',
        moon: '<path d="M19.5 14.2A7.5 7.5 0 0 1 9.8 4.5a7.5 7.5 0 1 0 9.7 9.7z"/>',
        wallet: '<path d="M4 8.5A2.5 2.5 0 0 1 6.5 6H18a1.5 1.5 0 0 1 1.5 1.5V9"/><rect x="3.5" y="8.5" width="17" height="10" rx="2"/><path d="M16.5 13.5h.1"/>',
        locate: '<circle cx="12" cy="12" r="3.5"/><path d="M12 3v3.5M12 17.5V21M3 12h3.5M17.5 12H21"/>',
        clock: '<circle cx="12" cy="12" r="8.5"/><path d="M12 7.5V12l3 2"/>',
        doc: '<path d="M7 3.5h10a1 1 0 0 1 1 1V20l-2-1.3L14 20l-2-1.3L10 20l-2-1.3L6 20V4.5a1 1 0 0 1 1-1z"/><path d="M9 8.5h6M9 12h6"/>',
        camera: '<path d="M4.5 8.5h3l1.5-2h6l1.5 2h3a1 1 0 0 1 1 1V18a1 1 0 0 1-1 1h-15a1 1 0 0 1-1-1V9.5a1 1 0 0 1 1-1z"/><circle cx="12" cy="13.5" r="3.2"/>',
        bolt: '<path d="M13 3.5L6.5 13.2H12l-1 7.3 6.5-9.7H12z"/>',
        bell: '<path d="M6 16.5V11a6 6 0 0 1 12 0v5.5l1.5 1.5h-15z"/><path d="M10 20a2 2 0 0 0 4 0"/>',
        building: '<rect x="5" y="4" width="14" height="16" rx="1.2"/><path d="M9 8.5h1.5M13.5 8.5H15M9 12h1.5M13.5 12H15M10.5 20v-3.5h3V20"/>',
        logout: '<path d="M10 4.5H6.5a1 1 0 0 0-1 1v13a1 1 0 0 0 1 1H10"/><path d="M14.5 8l4 4-4 4M18.5 12H9.5"/>',
        fuel: '<path d="M6 20V5.5a1 1 0 0 1 1-1h6a1 1 0 0 1 1 1V20M5 20h10"/><path d="M8 8.5h4M14 10.5h1.7a1.3 1.3 0 0 1 1.3 1.3v4.2a1.2 1.2 0 0 0 2.4 0V9L17 6.5"/>',
        plus: '<path d="M12 5.5v13M5.5 12h13"/>',
        tool: '<path d="M19.5 7.5l-3 3-2.5-.5-.5-2.5 3-3a4 4 0 0 0-5 5.2l-7 7a1.7 1.7 0 0 0 2.4 2.4l7-7a4 4 0 0 0 5.2-4.9z"/>',
        refresh: '<path d="M19 12a7 7 0 1 1-2.1-5"/><path d="M19 4.5V8h-3.5"/>',
        gift: '<rect x="4" y="9" width="16" height="4" rx="1"/><path d="M5.5 13v7h13v-7M12 9v11M12 9c-1-3.5-5-4-5-1.5C7 9 9 9 12 9zM12 9c1-3.5 5-4 5-1.5C17 9 15 9 12 9z"/>',
        signal: '<path d="M5 12a10 10 0 0 1 14 0M8 15a6 6 0 0 1 8 0"/><circle cx="12" cy="18" r="1"/>',
        medal: '<circle cx="12" cy="9.5" r="4.5"/><path d="M9 13.5L7.5 20l4.5-2.2 4.5 2.2-1.5-6.5"/>',
        trophy: '<path d="M8 4.5h8v5a4 4 0 0 1-8 0z"/><path d="M8 6.5H5v1.5a3 3 0 0 0 3 3M16 6.5h3V8a3 3 0 0 1-3 3M12 13.5V17M8.5 19.5h7M10 17h4"/>',
        ban: '<circle cx="12" cy="12" r="8.5"/><path d="M6 6l12 12"/>',
        mail: '<rect x="3.5" y="6" width="17" height="12" rx="1.5"/><path d="M4 7l8 6 8-6"/>',
        home: '<path d="M4 11l8-6.5 8 6.5M6 9.5V19.5h12V9.5M10 19.5v-5h4v5"/>',
        lock: '<rect x="5.5" y="11" width="13" height="8.5" rx="1.5"/><path d="M8.5 11V8.5a3.5 3.5 0 0 1 7 0V11"/>',
        headset: '<path d="M5 14v-2a7 7 0 0 1 14 0v2"/><rect x="4" y="14" width="3.5" height="5" rx="1.2"/><rect x="16.5" y="14" width="3.5" height="5" rx="1.2"/>',
        chart: '<path d="M5 19.5V5M5 19.5h14"/><path d="M8.5 15l3.5-4 3 2.5 3.5-5"/>',
        map: '<path d="M4 6.5l5-2 6 2.5 5-2v12.5l-5 2-6-2.5-5 2z"/><path d="M9 4.5v12.5M15 7v12.5"/>',
        globe: '<circle cx="12" cy="12" r="8.5"/><path d="M3.5 12h17M12 3.5c3 3 3 14 0 17M12 3.5c-3 3-3 14 0 17"/>',
        heart: '<path d="M12 19.5s-7-4.3-7-9.5a4 4 0 0 1 7-2.5 4 4 0 0 1 7 2.5c0 5.2-7 9.5-7 9.5z"/>',
        id: '<rect x="3.5" y="6" width="17" height="12" rx="1.8"/><circle cx="9" cy="11" r="1.8"/><path d="M6.5 15.5a2.8 2.8 0 0 1 5 0M14 10.5h4M14 13.5h3"/>',
        users: '<circle cx="9" cy="9" r="3"/><circle cx="16.5" cy="10" r="2.4"/><path d="M3.5 19a5.5 5.5 0 0 1 11 0M14.5 15.2A4.5 4.5 0 0 1 20.5 19"/>',
        box: '<path d="M4 8l8-4 8 4v8.5l-8 4-8-4z"/><path d="M4 8l8 4 8-4M12 12v8.5"/>',
        menu: '<path d="M5 7h14M5 12h14M5 17h14"/>',
        user: '<circle cx="12" cy="8.5" r="3.5"/><path d="M5 19.5a7 7 0 0 1 14 0"/>'
    };

    var VEHICLE_ALIAS = { qute: "bajaj", tuk: "bajaj", rickshaw: "bajaj", bike: "moto", scooter: "moto", van: "minibus", bus: "minibus", sedan: "car" };

    function norm(type) {
        var t = String(type || "").toLowerCase();
        if (P[t] && (t === "car" || t === "bajaj" || t === "moto" || t === "minibus")) return t;
        for (var k in VEHICLE_ALIAS) { if (t.indexOf(k) !== -1) return VEHICLE_ALIAS[k]; }
        if (t.indexOf("moto") !== -1) return "moto";
        return "car";
    }

    function svg(inner, size, extra) {
        size = size || 20;
        return '<svg xmlns="http://www.w3.org/2000/svg" width="' + size + '" height="' + size +
            '" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" ' +
            'stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"' + (extra || "") + '>' + inner + '</svg>';
    }

    function icon(name, size) { return P[name] ? svg(P[name], size) : ""; }
    function vehicleGlyph(type, size) { return svg(P[norm(type)], size); }

    /* ---- Map styling: carbon + gold, restrained ------------------------- */
    var DARK = [
        { elementType: "geometry", stylers: [{ color: "#0f0f16" }] },
        { elementType: "labels.text.fill", stylers: [{ color: "#8f8878" }] },
        { elementType: "labels.text.stroke", stylers: [{ color: "#0f0f16" }] },
        { elementType: "labels.icon", stylers: [{ visibility: "off" }] },
        { featureType: "administrative", elementType: "geometry.stroke", stylers: [{ color: "#2a2418" }] },
        { featureType: "administrative.land_parcel", stylers: [{ visibility: "off" }] },
        { featureType: "poi", stylers: [{ visibility: "off" }] },
        { featureType: "poi.park", elementType: "geometry", stylers: [{ visibility: "on" }, { color: "#111a15" }] },
        { featureType: "transit", stylers: [{ visibility: "off" }] },
        { featureType: "road", elementType: "geometry", stylers: [{ color: "#1d1d29" }] },
        { featureType: "road", elementType: "geometry.stroke", stylers: [{ color: "#0f0f16" }] },
        { featureType: "road", elementType: "labels.text.fill", stylers: [{ color: "#716b5e" }] },
        { featureType: "road.arterial", elementType: "geometry", stylers: [{ color: "#2a2635" }] },
        { featureType: "road.highway", elementType: "geometry", stylers: [{ color: "#4a3b17" }] },
        { featureType: "road.highway", elementType: "geometry.stroke", stylers: [{ color: "#2a2210" }] },
        { featureType: "road.highway", elementType: "labels.text.fill", stylers: [{ color: "#c9ab55" }] },
        { featureType: "water", elementType: "geometry", stylers: [{ color: "#0a1119" }] },
        { featureType: "water", elementType: "labels.text.fill", stylers: [{ color: "#3d4a5c" }] }
    ];
    var LIGHT = [
        { elementType: "geometry", stylers: [{ color: "#f2efe8" }] },
        { elementType: "labels.icon", stylers: [{ visibility: "off" }] },
        { elementType: "labels.text.fill", stylers: [{ color: "#6b6558" }] },
        { elementType: "labels.text.stroke", stylers: [{ color: "#f7f4ee" }] },
        { featureType: "administrative.land_parcel", stylers: [{ visibility: "off" }] },
        { featureType: "poi", stylers: [{ visibility: "off" }] },
        { featureType: "poi.park", elementType: "geometry", stylers: [{ visibility: "on" }, { color: "#dfe8d6" }] },
        { featureType: "transit", stylers: [{ visibility: "off" }] },
        { featureType: "road", elementType: "geometry", stylers: [{ color: "#ffffff" }] },
        { featureType: "road", elementType: "geometry.stroke", stylers: [{ color: "#e4ddcd" }] },
        { featureType: "road.highway", elementType: "geometry", stylers: [{ color: "#f1d88a" }] },
        { featureType: "road.highway", elementType: "geometry.stroke", stylers: [{ color: "#dcbf6a" }] },
        { featureType: "water", elementType: "geometry", stylers: [{ color: "#cfdfe9" }] }
    ];

    function mapStyles(isLight) { return isLight ? LIGHT : DARK; }

    /* ---- Vehicle marker ---------------------------------------------------
       A 44px carbon badge with a gold ring and the vehicle glyph in gold.
       opts.ring overrides the ring colour (e.g. the selected driver). */
    /* ---- Blue car (Qute) ---------------------------------------------------
       A top-down car in blue instead of the gold badge, so Qute drivers read
       as their own thing on the map. It turns with the heading (nose up when
       there is none yet), so no separate chevron is needed. */
    var BLUE = "#3B8CFF";
    function isQute(type) { return /qute/i.test(String(type || "")); }
    function blueCarMarker(opts) {
        var size = opts.size || 44;
        var hasHeading = typeof opts.heading === "number" && isFinite(opts.heading);
        var rot = hasHeading ? Math.round(opts.heading) : 0;
        var box = Math.round(size * 1.25);
        var markup =
            '<svg xmlns="http://www.w3.org/2000/svg" width="' + box + '" height="' + box + '" viewBox="0 0 64 64">' +
            '<g transform="rotate(' + rot + ' 32 32)">' +
            '<ellipse cx="32" cy="35" rx="15" ry="26" fill="rgba(0,0,0,.28)"/>' +
            '<rect x="19" y="6" width="26" height="52" rx="11" fill="' + BLUE + '" stroke="#0A1B3D" stroke-width="2.2"/>' +
            '<path d="M23.5 20.5c2.6-2.4 14.4-2.4 17 0l-1.6 7.2h-13.8z" fill="#0A1B3D"/>' +
            '<rect x="24" y="31" width="16" height="9" rx="2.5" fill="#79B5FF"/>' +
            '<path d="M24.5 44h15l1.2 5.4c-4.6 1.6-12.8 1.6-17.4 0z" fill="#0A1B3D"/>' +
            '<rect x="14.5" y="22" width="5" height="7" rx="2.5" fill="#1F6FE0" stroke="#0A1B3D" stroke-width="1.4"/>' +
            '<rect x="44.5" y="22" width="5" height="7" rx="2.5" fill="#1F6FE0" stroke="#0A1B3D" stroke-width="1.4"/>' +
            '<rect x="22.5" y="8.2" width="5" height="2.6" rx="1.3" fill="#FFE9A8"/><rect x="36.5" y="8.2" width="5" height="2.6" rx="1.3" fill="#FFE9A8"/>' +
            '<rect x="23" y="53.6" width="5" height="2.2" rx="1.1" fill="#FF5A5F"/><rect x="36" y="53.6" width="5" height="2.2" rx="1.1" fill="#FF5A5F"/>' +
            '</g></svg>';
        var out = { url: "data:image/svg+xml;charset=UTF-8," + encodeURIComponent(markup) };
        if (window.google && google.maps && google.maps.Size) {
            out.scaledSize = new google.maps.Size(box, box);
            out.anchor = new google.maps.Point(box / 2, box / 2);
        }
        return out;
    }

    function vehicleMarker(type, opts) {
        opts = opts || {};
        if (isQute(type)) return blueCarMarker(opts);
        var ring = opts.ring || GOLD;
        var size = opts.size || 44;
        var inner = P[norm(type)];
        var hasHeading = typeof opts.heading === "number" && isFinite(opts.heading);
        // With a heading the canvas grows by 12px a side so a gold chevron
        // can sit outside the ring and point where the vehicle is going.
        var pad = hasHeading ? 12 : 0;
        var box = size + pad * 2;
        var k = size / 44;
        var markup =
            '<svg xmlns="http://www.w3.org/2000/svg" width="' + box + '" height="' + box + '" viewBox="0 0 ' + box + ' ' + box + '">' +
            '<g transform="translate(' + pad + ' ' + pad + ') scale(' + k + ')">' +
            '<circle cx="22" cy="22" r="19" fill="' + CARBON + '" stroke="' + ring + '" stroke-width="2.5"/>' +
            '<g transform="translate(9 9) scale(1.1)" fill="none" stroke="' + GOLD + '" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round">' + inner + '</g>' +
            '</g>' +
            (hasHeading
                ? '<g transform="rotate(' + Math.round(opts.heading) + ' ' + box / 2 + ' ' + box / 2 + ')">' +
                  '<path d="M' + box / 2 + ' 1.5 L' + (box / 2 + 6.5) + ' 11 L' + box / 2 + ' 8 L' + (box / 2 - 6.5) + ' 11 Z" fill="' + GOLD + '" stroke="' + CARBON + '" stroke-width="1.2" stroke-linejoin="round"/></g>'
                : '') +
            '</svg>';
        var url = "data:image/svg+xml;charset=UTF-8," + encodeURIComponent(markup);
        var out = { url: url };
        if (window.google && google.maps && google.maps.Size) {
            out.scaledSize = new google.maps.Size(box, box);
            out.anchor = new google.maps.Point(box / 2, box / 2);
        }
        return out;
    }

    /* ---- Gliding markers --------------------------------------------------
       Position updates arrive every few seconds; setPosition() makes the
       vehicle teleport. glideMarker() eases it from where it is to the new
       fix and, for the drawn badge, turns the chevron to the direction of
       travel (smoothed, ignoring jitter under ~4 m). Jumps over 600 m snap,
       and users who ask for reduced motion get the plain jump. */
    var RAD = Math.PI / 180;
    function metres(a, b) {
        var dLat = (b.lat - a.lat) * 111320;
        var dLng = (b.lng - a.lng) * 111320 * Math.cos(a.lat * RAD);
        return Math.sqrt(dLat * dLat + dLng * dLng);
    }
    function bearing(a, b) {
        var dLng = (b.lng - a.lng) * Math.cos(a.lat * RAD);
        var dLat = b.lat - a.lat;
        return (Math.atan2(dLng, dLat) / RAD + 360) % 360;
    }
    function turnToward(from, to, t) {
        var d = ((to - from + 540) % 360) - 180;
        return (from + d * t + 360) % 360;
    }
    function ease(t) { return t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2; }
    function reducedMotion() {
        try { return window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches; } catch (e) { return false; }
    }
    var headingIcons = {};

    function glideMarker(marker, to, opts) {
        opts = opts || {};
        var g = marker.__eg || (marker.__eg = {});
        var cur = marker.getPosition && marker.getPosition();
        var target = { lat: to.lat, lng: to.lng };
        if (g.raf) { (window.cancelAnimationFrame || clearTimeout)(g.raf); g.raf = 0; }
        if (!cur) { marker.setPosition(target); return; }
        var from = { lat: cur.lat(), lng: cur.lng() };
        var dist = metres(from, target);

        // Turn the badge chevron only when the marker is the drawn badge
        // (a photo icon has no front), and only for real movement.
        var icon = marker.getIcon && marker.getIcon();
        var drawn = icon && typeof icon.url === "string" && icon.url.indexOf("data:image/svg+xml") === 0;
        if (opts.type && drawn && dist >= 4 && dist < 600) {
            g.h = g.h == null ? bearing(from, target) : turnToward(g.h, bearing(from, target), 0.6);
            var bucket = (Math.round(g.h / 15) * 15) % 360;
            if (g.bucket !== bucket || g.type !== opts.type) {
                g.bucket = bucket; g.type = opts.type;
                var key = (isQute(opts.type) ? "qute" : norm(opts.type)) + "|" + bucket + "|" + (opts.size || 44) + "|" + (opts.ring || "");
                marker.setIcon(headingIcons[key] || (headingIcons[key] = vehicleMarker(opts.type, { heading: bucket, size: opts.size, ring: opts.ring })));
            }
        }

        if (dist < 0.5) return;
        if (dist >= 600 || reducedMotion()) { marker.setPosition(target); return; }

        var dur = Math.max(400, Math.min(2500, opts.duration || 1400));
        var t0 = (window.performance && performance.now) ? performance.now() : Date.now();
        var raf = window.requestAnimationFrame || function (f) { return setTimeout(function () { f(Date.now()); }, 16); };
        (function step(now) {
            var t = Math.min(1, ((typeof now === "number" ? now : Date.now()) - t0) / dur);
            var e = ease(t);
            marker.setPosition({ lat: from.lat + (target.lat - from.lat) * e, lng: from.lng + (target.lng - from.lng) * e });
            g.raf = t < 1 ? raf(step) : 0;
        })(t0);
    }

    /* Replaces `<span data-ei="car" data-size="18"></span>` placeholders, so
       static HTML can use the icon family without inlining every path. */
    function hydrate(root) {
        var nodes = (root || document).querySelectorAll("[data-ei]");
        for (var i = 0; i < nodes.length; i++) {
            var n = nodes[i];
            if (n.getAttribute("data-ei-done")) continue;
            var name = n.getAttribute("data-ei");
            var size = parseInt(n.getAttribute("data-size") || "20", 10);
            n.innerHTML = (name.indexOf("vehicle:") === 0) ? vehicleGlyph(name.slice(8), size) : icon(name, size);
            n.setAttribute("data-ei-done", "1");
        }
    }


    /* ---- Emoji -> icon upgrade -------------------------------------------
       The apps render ~350 emoji as icons, many of them inside HTML built by
       JavaScript at runtime. Instead of editing every string, walk the text
       nodes and swap each known emoji for the matching drawn icon, and keep
       watching for new nodes. Unknown emoji are left alone. Nothing in the
       app reads these glyphs back out of the DOM. */
    var EMOJI = {
        "📍": "pin", "🏁": "flag", "🚗": "car", "🚙": "car",
        "🚖": "hail", "🛺": "bajaj", "🛵": "moto", "🚐": "minibus", "🚌": "minibus",
        "⭐": "star-fill", "★": "star-fill", "☆": "star",
        "✓": "check", "✅": "check", "✔": "check", "✕": "close", "✖": "close", "❌": "close",
        "⚠": "alert", "💬": "chat", "🗺": "map", "🧭": "route", "🛣": "route",
        "⏱": "clock", "🕘": "clock", "🕓": "clock", "⏰": "clock",
        "💰": "wallet", "💵": "wallet", "💳": "wallet", "🏦": "wallet",
        "🧑": "user", "👤": "user", "👥": "users", "🚶": "user",
        "📋": "history", "🧾": "doc", "📄": "doc", "📰": "doc", "📝": "doc",
        "📷": "camera", "📸": "camera", "⚡": "bolt", "🚀": "bolt",
        "🛡": "shield", "🛟": "shield", "🔔": "bell", "🏢": "building",
        "🚪": "logout", "⛽": "fuel", "➕": "plus", "🔧": "tool", "⚙": "tool",
        "🔄": "refresh", "📡": "signal", "🏅": "medal", "🏆": "trophy",
        "🚫": "ban", "📵": "ban", "🎁": "gift", "✉": "mail", "🎯": "locate",
        "📟": "route", "📲": "phone", "📱": "phone", "📦": "box",
        "🏠": "home", "🔒": "lock", "🔐": "lock", "🎧": "headset",
        "☰": "menu", "📈": "chart", "📊": "chart", "🌐": "globe",
        "🪪": "id", "❤": "heart"
    };
    var EMOJI_RE = new RegExp("(" + Object.keys(EMOJI).join("|") + ")\\uFE0F?", "g");
    var SKIP_TAGS = { SCRIPT: 1, STYLE: 1, TEXTAREA: 1, INPUT: 1, SELECT: 1, OPTION: 1, TITLE: 1, SVG: 1, svg: 1, NOSCRIPT: 1 };

    function emojiIconEl(ch) {
        var name = EMOJI[ch];
        var span = document.createElement("span");
        span.className = "ei-i";
        span.setAttribute("aria-hidden", "true");
        span.setAttribute("data-emoji", ch);
        span.style.cssText = "display:inline-flex;align-items:center;vertical-align:-.2em;line-height:0;flex:none" +
            (name === "star-fill" ? ";color:" + GOLD : "");
        var inner = name === "star-fill" ? P.star : (P[name] || P.pin);
        span.innerHTML = '<svg xmlns="http://www.w3.org/2000/svg" width="1.15em" height="1.15em" viewBox="0 0 24 24" ' +
            'fill="' + (name === "star-fill" ? "currentColor" : "none") + '" stroke="currentColor" stroke-width="1.75" ' +
            'stroke-linecap="round" stroke-linejoin="round" focusable="false">' + inner + '</svg>';
        return span;
    }

    function skipNode(node) {
        for (var p = node.parentNode; p && p.nodeType === 1; p = p.parentNode) {
            if (SKIP_TAGS[p.tagName] || p.isContentEditable || (p.classList && (p.classList.contains("ei-i") || p.classList.contains("gm-style")))) return true;
            if (p.getAttribute && p.getAttribute("data-no-emoji-icons") !== null) return true;
        }
        return false;
    }

    function upgradeTextNode(node) {
        var text = node.nodeValue;
        if (!text || text.length > 2000) return;
        EMOJI_RE.lastIndex = 0;
        if (!EMOJI_RE.test(text)) return;
        if (skipNode(node)) return;
        EMOJI_RE.lastIndex = 0;
        var frag = document.createDocumentFragment(), last = 0, m;
        while ((m = EMOJI_RE.exec(text))) {
            if (m.index > last) frag.appendChild(document.createTextNode(text.slice(last, m.index)));
            frag.appendChild(emojiIconEl(m[1]));
            last = m.index + m[0].length;
        }
        if (last < text.length) frag.appendChild(document.createTextNode(text.slice(last)));
        node.parentNode.replaceChild(frag, node);
    }

    function upgradeEmoji(root) {
        root = root || document.body;
        if (!root) return;
        if (root.nodeType === 3) { upgradeTextNode(root); return; }
        if (root.nodeType !== 1 || SKIP_TAGS[root.tagName]) return;
        var walker = document.createTreeWalker(root, 4, null), nodes = [], n;
        while ((n = walker.nextNode())) nodes.push(n);
        for (var i = 0; i < nodes.length; i++) upgradeTextNode(nodes[i]);
    }

    var pending = [], scheduled = false;
    function flush() {
        scheduled = false;
        var list = pending; pending = [];
        for (var i = 0; i < list.length; i++) { if (list[i].isConnected) upgradeEmoji(list[i]); }
    }
    function startEmojiObserver() {
        if (!window.MutationObserver || !document.body || startEmojiObserver.on) return;
        startEmojiObserver.on = true;
        upgradeEmoji(document.body);
        new MutationObserver(function (muts) {
            for (var i = 0; i < muts.length; i++) {
                var m = muts[i];
                if (m.type === "characterData") pending.push(m.target);
                else for (var j = 0; j < m.addedNodes.length; j++) pending.push(m.addedNodes[j]);
            }
            if (pending.length && !scheduled) {
                scheduled = true;
                (window.requestAnimationFrame || setTimeout)(flush);
            }
        }).observe(document.body, { childList: true, subtree: true, characterData: true });
    }

    /* ---- Version and diagnostics --------------------------------------------
       "Which version am I actually running?" is the first question whenever
       a screen looks old. Releases, CSS and HTML are uploaded separately by
       hand, so any of the three can lag. This panel shows the release that
       is loaded, the one the server wants this user on, whether the design
       stylesheet matches its HTML, and whether Google Maps is healthy.
       Open it from the version line in the driver's Profile, the rider's
       Settings, or by tapping the logo five times. */
    function deliveryRoot() {
        var loc = window.location.pathname, marker = "/delivery/", idx = loc.indexOf(marker);
        var dir = idx >= 0 ? loc.substring(0, idx + marker.length) : loc.substring(0, loc.lastIndexOf("/") + 1).replace(/\/(driver|ride|courier)\/$/, "/");
        return window.location.protocol + "//" + window.location.host + dir;
    }
    function cssInfo() {
        var out = [], links = document.querySelectorAll('link[rel="stylesheet"]');
        for (var i = 0; i < links.length; i++) {
            try {
                var u = new URL(links[i].href, window.location.href);
                if (u.origin !== window.location.origin) continue;
                out.push({ name: u.pathname.split("/").pop(), v: u.searchParams.get("v") || "-" });
            } catch (e) {}
        }
        return out;
    }
    function cssSentinel() {
        // Each design stylesheet declares --etel-css-<app>: "<its ?v= value>".
        // Empty means the file was not uploaded (or an old copy is cached).
        try {
            var key = (window.ETEL_APP === "ride") ? "rider" : (window.ETEL_APP || "");
            var v = getComputedStyle(document.documentElement).getPropertyValue("--etel-css-" + key);
            return String(v || "").replace(/["'\s]/g, "");
        } catch (e) { return ""; }
    }
    function designCssLink() {
        var all = cssInfo();
        for (var i = 0; i < all.length; i++) if (/premium\.css$/.test(all[i].name)) return all[i];
        return null;
    }
    function versionInfo(cb) {
        var app = window.ETEL_APP || "";
        var info = {
            app: app, loaded: window.__ETEL_LOADED_VERSION || "unknown", expected: null, checked: false,
            css: cssInfo(), sentinel: cssSentinel(), design: designCssLink(),
            mapsOk: !window.ETEL_MAPS_FAILED, mapsError: window.ETEL_MAPS_ERROR || null,
            online: navigator.onLine !== false, page: window.location.origin + window.location.pathname
        };
        var token = null;
        try { token = localStorage.getItem("etel_token"); } catch (e) {}
        if (!token || !window.fetch || !app) { cb(info); return; }
        fetch(deliveryRoot() + "api/boot.php?action=get_patch_info&app=" + encodeURIComponent(app) +
              "&current_version=" + encodeURIComponent(info.loaded) + "&t=" + Date.now(),
              { headers: { "Authorization": "Bearer " + token } })
            .then(function (r) { return r.json(); })
            .then(function (d) {
                if (d && d.success && d.data && d.data.version) { info.expected = d.data.version; info.checked = true; }
                cb(info);
            })
            .catch(function () { cb(info); });
    }
    function versionText(i) {
        var lines = ["ETEL " + i.app + " diagnostics", "Release loaded: " + i.loaded,
            "Release on server for you: " + (i.expected || "could not check"),
            "Design CSS: " + (i.design ? i.design.name + " ?v=" + i.design.v : "none") + ", file says " + (i.sentinel || "NOT LOADED"),
            "Stylesheets: " + i.css.map(function (c) { return c.name + "?v=" + c.v; }).join(", "),
            "Maps: " + (i.mapsOk ? "ok" : "FAILED " + (i.mapsError ? i.mapsError.code : "")),
            "Online: " + i.online, "Page: " + i.page, "Device time: " + new Date().toString()];
        if (i.mapsError && i.mapsError.url) lines.push("Maps URL to authorize: " + i.mapsError.url);
        return lines.join("\n");
    }
    function showVersion() {
        var old = document.getElementById("etel-ver-overlay");
        if (old) old.remove();
        var el = document.createElement("div");
        el.id = "etel-ver-overlay";
        el.setAttribute("role", "dialog");
        el.setAttribute("aria-label", "About this version");
        el.style.cssText = "position:fixed;inset:0;z-index:100000;background:rgba(0,0,0,.62);display:flex;align-items:flex-end;justify-content:center;font-family:Outfit,system-ui,sans-serif";
        var card = document.createElement("div");
        card.style.cssText = "width:100%;max-width:520px;max-height:86vh;overflow:auto;background:#11131C;color:#F7F5EE;border:1px solid rgba(212,175,55,.3);border-bottom:0;border-radius:22px 22px 0 0;padding:18px 18px calc(18px + env(safe-area-inset-bottom,0px));box-shadow:0 -20px 50px rgba(0,0,0,.5)";
        card.innerHTML = '<div style="font-weight:800;font-size:18px;margin-bottom:12px">About this version</div><div id="etel-ver-body" style="font-size:14px;color:#C4C6D0">Checking…</div>';
        el.appendChild(card);
        el.addEventListener("click", function (e) { if (e.target === el) el.remove(); });
        document.body.appendChild(el);

        versionInfo(function (i) {
            var body = card.querySelector("#etel-ver-body");
            if (!body) return;
            function chip(ok, text) {
                return '<span style="display:inline-block;padding:2px 10px;border-radius:999px;font-size:12px;font-weight:700;background:' + (ok ? "rgba(53,209,124,.16)" : "rgba(239,83,80,.18)") + ';color:' + (ok ? "#35D17C" : "#FF7773") + '">' + text + "</span>";
            }
            function row(k, v) {
                return '<div style="display:flex;justify-content:space-between;gap:12px;padding:9px 0;border-bottom:1px solid rgba(255,255,255,.08)"><span style="color:#9A9AAE">' + k + '</span><span style="text-align:right;color:#F7F5EE;word-break:break-word">' + v + "</span></div>";
            }
            function esc(t) { return String(t).replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; }); }
            var upToDate = i.checked && i.expected === i.loaded;
            var rel = esc(i.loaded) + " " + (i.checked ? chip(upToDate, upToDate ? "Up to date" : "Newer: " + esc(i.expected)) : chip(false, "Could not check"));
            var cssOk = !!i.sentinel && (!i.design || i.sentinel === String(i.design.v));
            var cssTxt = !i.sentinel ? "Design file not loaded " + chip(false, "Re-upload the CSS")
                : (i.design && i.sentinel !== String(i.design.v) ? esc(i.sentinel) + " " + chip(false, "Page expects " + esc(i.design.v))
                : esc(i.sentinel) + " " + chip(true, "Matches"));
            var maps = i.mapsOk ? chip(true, "Working") : chip(false, "Failed" + (i.mapsError ? ": " + esc(i.mapsError.code) : ""));
            var html = row("App", esc(i.app || "?")) + row("Release loaded", rel) + row("Design stylesheet", cssTxt) +
                row("Google Maps", maps) + row("Network", i.online ? "Online" : "Offline");
            if (!i.mapsOk) {
                var hint = i.mapsError && i.mapsError.url ? "Add this exact address to the key's website restrictions in Google Cloud: <b style=\"color:#F4D56A\">" + esc(i.mapsError.url) + "</b>" :
                    "Check the Maps key: website restrictions, billing and the Maps JavaScript API in Google Cloud.";
                html += '<div style="margin:10px 0;padding:10px 12px;border-radius:12px;background:rgba(239,83,80,.1);color:#FFB4B2;font-size:13px;line-height:1.5">' + hint + "</div>";
            }
            if (!upToDate && i.checked) html += '<div style="margin:10px 0;color:#F4D56A;font-size:13px">Tap Reload to pick up the newer release.</div>';
            if (!cssOk) html += '<div style="margin:10px 0;color:#F4D56A;font-size:13px">The page and its stylesheet are from different uploads, so parts of the design may look old.</div>';
            html += '<div style="display:flex;gap:8px;margin-top:14px;flex-wrap:wrap">' +
                '<button id="etel-ver-reload" style="flex:1;min-height:46px;border:0;border-radius:14px;background:linear-gradient(135deg,#F4D56A,#C89A24);color:#16120A;font-weight:800;font-size:15px">Reload</button>' +
                '<button id="etel-ver-copy" style="flex:1;min-height:46px;border-radius:14px;border:1px solid rgba(255,255,255,.16);background:transparent;color:#F7F5EE;font-weight:700;font-size:14px">Copy details</button>' +
                '<button id="etel-ver-clear" style="flex:1 1 100%;min-height:44px;border-radius:14px;border:1px solid rgba(255,255,255,.16);background:transparent;color:#C4C6D0;font-size:13px">Clear cache and reload</button>' +
                '<button id="etel-ver-close" style="flex:1 1 100%;min-height:44px;border:0;background:transparent;color:#9A9AAE;font-size:14px">Close</button></div>';
            body.innerHTML = html;
            body.querySelector("#etel-ver-reload").onclick = function () { window.location.reload(); };
            body.querySelector("#etel-ver-close").onclick = function () { el.remove(); };
            body.querySelector("#etel-ver-copy").onclick = function (e) {
                var t = versionText(i), b = e.currentTarget;
                function done() { b.textContent = "Copied"; }
                if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(t).then(done, function () { window.prompt("Copy:", t); });
                else window.prompt("Copy:", t);
            };
            body.querySelector("#etel-ver-clear").onclick = function () {
                if (typeof window.etelForceClearCacheAndReload === "function") {
                    if (window.confirm("This clears everything cached on THIS device, then reloads. You will be logged out and need to sign in again. Continue?")) window.etelForceClearCacheAndReload();
                } else window.location.reload();
            };
        });
    }
    // Five quick taps on the app logo open the panel (no visible clutter).
    function wireVersionTap() {
        var els = document.querySelectorAll(".ride-logo-box,.drv-logo-box");
        for (var i = 0; i < els.length; i++) {
            if (els[i].getAttribute("data-ver-tap")) continue;
            els[i].setAttribute("data-ver-tap", "1");
            (function (el) {
                var n = 0, t0 = 0;
                el.addEventListener("click", function () {
                    var now = Date.now();
                    if (now - t0 > 2500) n = 0;
                    t0 = now; n++;
                    if (n >= 5) { n = 0; showVersion(); }
                });
            })(els[i]);
        }
    }

    window.EtelUI = {
        icon: icon,
        vehicleGlyph: vehicleGlyph,
        vehicleType: norm,
        mapStyles: mapStyles,
        vehicleMarker: vehicleMarker,
        glideMarker: glideMarker,
        showVersion: showVersion,
        versionInfo: versionInfo,
        hydrate: hydrate,
        upgradeEmoji: upgradeEmoji,
        GOLD: GOLD
    };

    if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", function () { hydrate(); startEmojiObserver(); });
    else { hydrate(); startEmojiObserver(); }
    // Pages load this bundle asynchronously (release-loader.js); anything
    // injected before it finished gets its icons filled in here.
    window.addEventListener("etel:bundle-ready", function () { hydrate(); wireVersionTap(); });
    if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", wireVersionTap); else wireVersionTap();
})();
