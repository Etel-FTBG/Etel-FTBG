/* ETEL Ride - offer your own price (additive script, no bundle release).

   1. Book screen, step 2 (v2, Phase 2 R3, picture 12): "Offer your price" opens a sheet (js/ride-sheet.js) with the usual price, a - / + stepper
      inside the allowed band (asked from ride_offer_bounds) and one button "Offer ETB x". The offer is sent with the booking (book_ride gets
      offer_fare). window.EtelOffer (get, open, usual, available, prefetch) and the event "etel:offer" let the Book screen show it.
   2. Searching screen: "Offers from drivers". Drivers can accept the offered price or counter it once; the rider sees the
      counters (ride_counter_list), picks one (ride_counter_accept), declines one, or raises their own offer
      (ride_raise_offer). When a driver is chosen the price is fixed: the trip is billed at exactly that price.
   Backend: api/lib/ride_price_offer.php. Text is translated by ride-i18n.js (Amharic). Fails quietly. */
(function () {
    'use strict';
    if (window.__etelRideOfferPrice) return;
    window.__etelRideOfferPrice = true;

    var on = false, offer = 0, bounds = null, lastKey = '', pollTimer = null, step = 10;

    function token() { try { return (window.Auth && Auth.getToken) ? Auth.getToken() : (localStorage.getItem('etel_token') || ''); } catch (e) { return ''; } }
    function apiUrl() { return (window.ETEL && window.ETEL.api) ? window.ETEL.api : '/delivery/api/boot.php'; }
    var realFetch = window.fetch ? window.fetch.bind(window) : null;
    function api(action, body) {
        return realFetch(apiUrl(), { method: 'POST', headers: { 'Content-Type': 'application/json', 'Authorization': 'Bearer ' + token() },
            body: JSON.stringify(Object.assign({ action: action }, body || {})) }).then(function (r) { return r.json(); });
    }
    function esc(s) { return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'); }
    function fareShown() {
        var el = document.getElementById('fare-amount');
        var m = el ? String(el.textContent || '').replace(/,/g, '').match(/(\d+(?:\.\d+)?)/) : null;
        return m ? parseFloat(m[1]) : 0;
    }
    function rideId() { try { return (window.RIDE && (RIDE.currentRideId || RIDE.currentRequestId)) || 0; } catch (e) { return 0; } }

    /* ---------- send the offer with the booking ---------- */
    if (realFetch) {
        window.fetch = function (input, init) {
            try {
                if (on && offer > 0 && init && typeof init.body === 'string' && init.body.indexOf('"book_ride"') !== -1) {
                    var b = JSON.parse(init.body);
                    if (b && b.action === 'book_ride' && !b.offer_fare) {
                        b.offer_fare = offer;
                        init = Object.assign({}, init, { body: JSON.stringify(b) });
                        var p = realFetch(input, init);
                        p.then(function (r) { return r.clone().json(); }).then(function (j) { if (j && j.success) { on = false; changed(); } }).catch(function () {});
                        return p;
                    }
                }
            } catch (e) { /* send the booking untouched */ }
            return realFetch(input, init);
        };
    }

    /* ---------- Book screen (step 2): the offer is made in a sheet (picture 12). The rest of the page reads it through window.EtelOffer. ---------- */
    var TT = {
      en: {
        title: 'Offer your price', usual: 'Usual price for this trip:', less: 'Less', more: 'More', inputLabel: 'Your offer in ETB',
        lowest: 'Lowest you can offer:', highest: 'highest:', slow: 'A lower offer may take longer to find a driver.',
        fast: 'A higher offer may be accepted sooner.', offer: 'Offer', keep: 'Keep', clear: 'Use the usual price', loading: 'Loading...',
        error: 'Could not load the price range.', offline: 'You are offline. Try again when you have a connection.', retry: 'Try again',
        off: 'Offering a price is not available right now.', notready: 'The price is not ready yet.' },
      am: {
        title: '\u12CB\u130B\u12CE\u1295 \u12EB\u1245\u122D\u1261',
        usual: '\u12E8\u1270\u1208\u1218\u12F0\u12CD \u12E8\u12DA\u1205 \u1309\u12DE \u12CB\u130B\u1366', less: '\u1240\u1295\u1235',
        more: '\u1328\u121D\u122D', inputLabel: '\u12E8\u12A5\u122D\u1235\u12CE \u1245\u1293\u123D \u1260\u1265\u122D',
        lowest: '\u12DD\u1245\u1270\u129B\u12CD \u121B\u1245\u1228\u1265 \u12E8\u121A\u127D\u1209\u1275\u1366',
        highest: '\u12A8\u134D\u1270\u129B\u12CD\u1366',
        slow: '\u12DD\u1245\u1270\u129B \u1245\u1293\u123D \u123E\u134C\u122D \u1208\u121B\u130D\u1298\u1275 \u130A\u12DC \u120A\u12C8\u1235\u12F5 \u12ED\u127D\u120B\u120D\u1362',
        fast: '\u12A8\u134D \u12EB\u1208 \u1245\u1293\u123D \u1276\u120E \u120A\u1240\u1260\u1209\u1275 \u12ED\u127D\u120B\u1209\u1362',
        offer: '\u12A0\u1245\u122D\u1265', keep: '\u12ED\u1240\u1325\u1209 \u1260',
        clear: '\u12E8\u1270\u1208\u1218\u12F0\u12CD\u1295 \u12CB\u130B \u1270\u1320\u1240\u121D', loading: '\u1260\u1218\u132B\u1295 \u120B\u12ED...',
        error: '\u12E8\u12CB\u130B \u12AD\u120D\u1209\u1295 \u1218\u132B\u1295 \u12A0\u120D\u1270\u127B\u1208\u121D\u1362',
        offline: '\u12A8\u1218\u1235\u1218\u122D \u12CD\u132D \u1290\u12CE\u1275\u1362 \u130D\u1295\u1299\u1290\u1275 \u1232\u12EB\u1308\u1299 \u12A5\u1295\u12F0\u1308\u1293 \u12ED\u121E\u12AD\u1229\u1362',
        retry: '\u12A5\u1295\u12F0\u1308\u1293 \u121E\u12AD\u122D',
        off: '\u12CB\u130B \u121B\u1245\u1228\u1265 \u12A0\u1201\u1295 \u12A0\u12ED\u1308\u129D\u121D\u1362', notready: 'ዋጋው ገና አልተዘጋጀም።' }
    };
    function lang() { try { return localStorage.getItem('etel_lang') === 'am' ? 'am' : 'en'; } catch (e) { return 'en'; } }
    function tx(k) { return (TT[lang()] || TT.en)[k] || TT.en[k]; }
    function ic(n) { return '<svg viewBox="0 0 24 24" aria-hidden="true"><use href="../img/etel-icons.svg#i-' + n + '"/></svg>'; }
    function clamp(v) {
        if (!bounds || bounds.enabled === false) return v;
        return Math.max(bounds.min, Math.min(bounds.max, v));
    }
    function changed() { try { window.dispatchEvent(new CustomEvent('etel:offer')); } catch (e) { /* the page just does not refresh the label */ } }
    function step2() { var v = document.getElementById('view-book'); return !!v && v.getAttribute('data-step') === '2'; }

    var loading = false, waiters = [], sh = null, STEP = 5;
    function loadBounds(cb) {
        var fare = fareShown();
        if (fare <= 0) { if (cb) cb(false); return; }
        if (bounds && bounds.fare === fare) { if (cb) cb(true); return; }
        if (cb) waiters.push(cb);
        if (loading) return;
        loading = true;
        api('ride_offer_bounds', { fare: fare }).then(function (r) {
            loading = false;
            var d = r && r.success && r.data;
            if (!d || d.enabled === false) bounds = { enabled: false, fare: fare };
            else bounds = { enabled: true, min: Math.round(d.min), max: Math.round(d.max), fare: fare };
            var w = waiters; waiters = []; w.forEach(function (f) { f(true); }); changed();
        }).catch(function () {
            loading = false; var w = waiters; waiters = []; w.forEach(function (f) { f(false); });
        });
    }
    function drawSheet() {
        var body = sh && sh.el.querySelector('#ofr-body'); if (!body) return;
        var fare = fareShown();
        if (fare <= 0) {
            body.innerHTML = '<div class="es-status" role="alert">' + esc(tx('notready')) + '</div><button type="button" class="es-main" id="ofr-retry" data-es-focus>' + esc(tx('retry')) + '</button>';
            body.querySelector('#ofr-retry').addEventListener('click', drawSheet);
            return;
        }
        if (!bounds || bounds.fare !== fare) {
            body.innerHTML = '<div class="es-status" role="status">' + esc(tx('loading')) + '</div>';
            loadBounds(function (ok) {
                if (!sh) return;
                if (ok) { drawSheet(); return; }
                body.innerHTML = '<div class="es-status" role="alert">' + esc(navigator.onLine === false ? tx('offline') : tx('error')) + '</div>' +
                    '<button type="button" class="es-main" id="ofr-retry" data-es-focus>' + esc(tx('retry')) + '</button>';
                body.querySelector('#ofr-retry').addEventListener('click', drawSheet);
            });
            return;
        }
        if (bounds.enabled === false) { body.innerHTML = '<div class="es-status" role="status">' + esc(tx('off')) + '</div>'; return; }
        var v = (on && offer > 0) ? clamp(offer) : fare;
        body.innerHTML = '<p class="es-sub">' + esc(tx('usual')) + ' <b data-no-i18n>ETB ' + esc(fare) + '</b></p>' +
            '<div class="ofr-step"><button type="button" class="ofr-pm" id="rop-minus" aria-label="' + esc(tx('less')) + '">&minus;</button>' +
            '<label class="ofr-val"><span data-no-i18n>ETB</span><input id="rop-input" type="number" inputmode="numeric" min="' + bounds.min + '" max="' + bounds.max + '" value="' + v + '" aria-label="' + esc(tx('inputLabel')) + '" data-es-focus></label>' +
            '<button type="button" class="ofr-pm" id="rop-plus" aria-label="' + esc(tx('more')) + '">+</button></div>' +
            '<p class="ofr-range">' + esc(tx('lowest')) + ' <b data-no-i18n>ETB ' + bounds.min + '</b> &middot; ' + esc(tx('highest')) + ' <b data-no-i18n>ETB ' + bounds.max + '</b></p>' +
            '<div class="es-note es-warn" id="ofr-warn" role="status" hidden>' + ic('clock') + '<span></span></div>' +
            '<button type="button" class="es-main" id="ofr-ok"></button>' +
            (on ? '<button type="button" class="es-link" id="ofr-clear">' + esc(tx('clear')) + '</button>' : '');
        var inp = body.querySelector('#rop-input'), ok = body.querySelector('#ofr-ok'), warn = body.querySelector('#ofr-warn');
        function cur() { var n = Math.round(parseFloat(inp.value)); return clamp(isNaN(n) ? fare : n); }
        function sync() {
            var c = cur();
            ok.textContent = (c === fare ? tx('keep') : tx('offer')) + ' ETB ' + c;
            warn.hidden = (c === fare);
            if (c !== fare) warn.querySelector('span').textContent = c < fare ? tx('slow') : tx('fast');
            body.querySelector('#rop-minus').disabled = c <= bounds.min;
            body.querySelector('#rop-plus').disabled = c >= bounds.max;
        }
        function set(n) { inp.value = clamp(n); sync(); }
        inp.addEventListener('input', sync);
        inp.addEventListener('change', function () { set(cur()); });
        body.querySelector('#rop-minus').addEventListener('click', function () { set(cur() - STEP); });
        body.querySelector('#rop-plus').addEventListener('click', function () { set(cur() + STEP); });
        ok.addEventListener('click', function () {
            var c = cur();
            if (c === fare) { on = false; } else { on = true; offer = c; }
            window.EtelSheet.close('ok'); changed();
        });
        var clr = body.querySelector('#ofr-clear');
        if (clr) clr.addEventListener('click', function () { on = false; window.EtelSheet.close('ok'); changed(); });
        sync();
    }
    function openOffer() {
        if (!window.EtelSheet) return;
        sh = window.EtelSheet.open({ title: tx('title'), html: '<div id="ofr-body"></div>', onClose: function () { sh = null; } });
        drawSheet();
    }
    window.EtelOffer = {
        get: function () { return (on && offer > 0) ? offer : 0; },
        open: openOffer,
        usual: fareShown,
        available: function () { var f = fareShown(); return !(f > 0 && bounds && bounds.fare === f && bounds.enabled === false); },   // only an answer "not allowed" hides the link; an unknown price does not
        prefetch: function () { if (step2()) loadBounds(); }
    };
    function watchFare() {
        var fa = document.getElementById('fare-amount');
        if (!fa) return false;
        var last = fareShown();
        new MutationObserver(function () {
            var f = fareShown();
            if (f !== last) { last = f; on = false; bounds = null; changed(); window.EtelOffer.prefetch(); }
        }).observe(fa, { childList: true, characterData: true, subtree: true });
        var view = document.getElementById('view-book');
        if (view) new MutationObserver(function () { window.EtelOffer.prefetch(); }).observe(view, { attributes: true, attributeFilter: ['data-step'] });
        window.addEventListener('etel:lang', function () { if (sh) { drawSheet(); } });
        return true;
    }

    /* ---------- Searching screen: offers from drivers ---------- */
    function panel() {
        var p = document.getElementById('rop-offers');
        if (p) return p;
        var view = document.getElementById('view-searching');
        var label = view && view.querySelector('.searching-label');
        if (!label || !label.parentNode) return null;
        p = document.createElement('div'); p.id = 'rop-offers'; p.style.display = 'none';
        label.parentNode.insertBefore(p, label.nextSibling);
        p.addEventListener('click', onClick);
        return p;
    }
    function drawOffers(d) {
        var p = panel(); if (!p) return;
        if (d.rider_offer == null || d.status !== 'searching') { p.style.display = 'none'; p.innerHTML = ''; lastKey = ''; return; }
        var key = JSON.stringify([d.rider_offer, d.max, (d.counters || []).map(function (c) { return [c.id, c.price]; })]);
        p.style.display = '';
        if (key === lastKey) return;
        lastKey = key;
        var html = '<div class="rop-head"><div><div class="rop-sub">Your offer</div><div class="rop-price" data-no-i18n>ETB ' + esc(d.rider_offer) + '</div></div>' +
            (d.rider_offer < d.max ? '<button type="button" class="rop-raise" data-act="raise">Raise offer</button>' : '') + '</div>';
        var list = d.counters || [];
        if (!list.length) {
            html += '<div class="rop-wait">Waiting for drivers to answer…</div>';
        } else {
            html += '<div class="rop-title">Offers from drivers</div>';
            for (var i = 0; i < list.length; i++) {
                var c = list[i];
                html += '<div class="rop-offer"><div class="rop-who"><b data-no-i18n>' + esc(c.driver_name || '') + '</b>' +
                    '<div class="rop-sub" data-no-i18n>' + (c.driver_rating > 0 ? '&#9733; ' + esc(c.driver_rating) + ' &middot; ' : '') + esc(c.plate || c.vehicle || '') + '</div>' +
                    (c.km_away != null ? '<div class="rop-sub"><span data-no-i18n>' + esc(c.km_away) + '</span> km away</div>' : '') + '</div>' +
                    '<div class="rop-act"><div class="rop-price" data-no-i18n>ETB ' + esc(c.price) + '</div>' +
                    '<div><button type="button" class="rop-ok" data-act="accept" data-id="' + c.id + '">Accept</button>' +
                    '<button type="button" class="rop-no" data-act="decline" data-id="' + c.id + '" aria-label="Decline">&times;</button></div></div></div>';
            }
            html += '<div class="rop-sub rop-fixed">The price is fixed once you choose a driver.</div>';
        }
        p.innerHTML = html;
        p.setAttribute('data-max', d.max); p.setAttribute('data-offer', d.rider_offer);
    }
    function onClick(e) {
        var b = e.target.closest ? e.target.closest('[data-act]') : null; if (!b || b.disabled) return;
        var act = b.getAttribute('data-act'), id = rideId(), p = document.getElementById('rop-offers');
        if (!id) return;
        b.disabled = true;
        var call;
        if (act === 'accept') call = api('ride_counter_accept', { ride_id: id, counter_id: parseInt(b.getAttribute('data-id'), 10) });
        else if (act === 'decline') call = api('ride_counter_decline', { ride_id: id, counter_id: parseInt(b.getAttribute('data-id'), 10) });
        else {
            var cur = parseFloat(p.getAttribute('data-offer')) || 0, mx = parseFloat(p.getAttribute('data-max')) || 0;
            call = api('ride_raise_offer', { ride_id: id, offer: Math.min(mx, cur + step) });
        }
        call.then(function (r) {
            lastKey = '';
            if (r && r.success) { poll(); }
            else { b.disabled = false; try { window.alert((r && r.message) || 'Could not do that'); } catch (x) {} poll(); }
        }).catch(function () { b.disabled = false; });
    }
    function searchingNow() { var v = document.getElementById('view-searching'); return v && v.classList.contains('active'); }
    function poll() {
        if (document.hidden || !searchingNow()) return;
        var id = rideId(); if (!id || !token()) return;
        api('ride_counter_list', { ride_id: id }).then(function (r) { if (r && r.success) drawOffers(r.data || {}); }).catch(function () {});
    }
    function start() {
        watchFare();
        if (!document.getElementById('fare-amount')) {
            var t = setInterval(function () { if (watchFare()) clearInterval(t); }, 1000);
        }
        pollTimer = setInterval(poll, 3000);
    }
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else start();
})();
