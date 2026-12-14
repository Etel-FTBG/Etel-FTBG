/* ETEL Driver (Phase 2 R8): "Your driver code" card on the Home page, above the Street Hail button (additive script, no bundle release).
   The code (4 letters and numbers, e.g. 3B45) comes from the api action driver_hail_code. The QR holds https://ride.etel.et/?hail=<code>: a rider who scans it
   with the phone camera lands in the Ride app with the code already typed. The old Street Hail button (link a customer by phone number or Etel Code) stays.
   Shown only to a verified driver (the server refuses the code to anyone else and the card then stays hidden). Own text in English and Amharic. Fails quietly. */
(function () {
    'use strict';
    if (window.__etelDriverHailCode) return;
    window.__etelDriverHailCode = true;
    var T = {
        en: { title: 'Your driver code', sub: 'Riders you meet on the street scan this or type it, and the trip is linked to you.', copy: 'Copy code', copied: 'Copied', share: 'Share link', err: 'Could not load your code.', retry: 'Try again', load: 'Loading your code', phone: 'You can still link a rider by phone number or Etel Code with Street Hail below.', msg: 'Link a trip with my ETEL driver code' },
        am: { title: 'የእርስዎ የሹፌር ኮድ', sub: 'በመንገድ የሚያገኟቸው መንገደኞች ይህን ይቃኛሉ ወይም ይጽፋሉ፣ ጉዞውም ከእርስዎ ጋር ይገናኛል።', copy: 'ኮዱን ቅዳ', copied: 'ተቀድቷል', share: 'አገናኙን አጋራ', err: 'ኮድዎን መጫን አልተቻለም።', retry: 'እንደገና ይሞክሩ', load: 'ኮድዎን በመጫን ላይ', phone: 'መንገደኛን በስልክ ቁጥር ወይም በኤቴል ኮድ ከታች ባለው የመንገድ ጥሪ ማገናኘት ይችላሉ።', msg: 'በኤቴል የሹፌር ኮድ ጉዞ አገናኝ' }
    };
    var state = { st: 'loading', code: '', link: '' }, busy = false;
    function lang() { try { return localStorage.getItem('etel_lang') === 'am' ? 'am' : 'en'; } catch (e) { return 'en'; } }
    function tx(k) { var v = (T[lang()] || T.en)[k]; return v == null ? T.en[k] : v; }
    function esc(s) { return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'); }
    function token() { try { return (window.Auth && Auth.getToken) ? Auth.getToken() : (localStorage.getItem('etel_token') || ''); } catch (e) { return ''; } }
    function apiUrl() { return (window.ETEL && window.ETEL.api) ? window.ETEL.api : '/delivery/api/boot.php'; }
    function host() {
        var h = document.getElementById('hc-card'); if (h) return h;
        var b = document.querySelector('.hail-btn-full'); if (!b || !b.parentNode) return null;
        h = document.createElement('div'); h.id = 'hc-card'; h.className = 'hc-card'; h.setAttribute('data-no-i18n', '');
        b.parentNode.insertBefore(h, b);
        h.addEventListener('click', onClick);
        return h;
    }
    function paint() {
        var h = host(); if (!h) return;
        if (state.st === 'hidden') { h.setAttribute('hidden', ''); return; }
        h.removeAttribute('hidden');
        var key = [lang(), state.st, state.code].join('|');
        if (h.getAttribute('data-k') === key) return;
        h.setAttribute('data-k', key);
        var body;
        if (state.st === 'loading') body = '<p class="hc-sub" role="status">' + esc(tx('load')) + '</p>';
        else if (state.st === 'error') body = '<p class="hc-sub" role="status">' + esc(tx('err')) + '</p><button type="button" class="hc-btn" data-a="retry">' + esc(tx('retry')) + '</button>';
        else body = '<div class="hc-row"><div class="hc-main"><div class="hc-code" aria-label="' + esc(tx('title')) + '">' + esc(state.code) + '</div><p class="hc-sub">' + esc(tx('sub')) + '</p></div><div class="hc-qr" id="hc-qr" aria-hidden="true"></div></div>' +
            '<div class="hc-acts"><button type="button" class="hc-btn" data-a="copy">' + esc(tx('copy')) + '</button><button type="button" class="hc-btn hc-ghost" data-a="share">' + esc(tx('share')) + '</button></div><p class="hc-sub hc-small">' + esc(tx('phone')) + '</p>';
        h.innerHTML = '<h3 class="hc-h">' + esc(tx('title')) + '</h3>' + body;
        if (state.st === 'ready') qr();
    }
    function qr() {
        var el = document.getElementById('hc-qr'); if (!el) return;
        function draw() { try { el.innerHTML = ''; new window.QRCode(el, { text: state.link, width: 112, height: 112, colorDark: '#061230', colorLight: '#ffffff', correctLevel: window.QRCode.CorrectLevel.M }); } catch (e) { /* the code itself is still shown */ } }
        if (window.QRCode) { draw(); return; }
        var s = document.createElement('script'); s.src = '../js/qrcode.min.js?v=1'; s.onload = draw; document.head.appendChild(s);
    }
    function onClick(e) {
        var b = e.target.closest ? e.target.closest('button') : null; if (!b) return;
        var a = b.getAttribute('data-a');
        if (a === 'retry') { load(true); return; }
        if (a === 'copy') {
            var done = function () { b.textContent = tx('copied'); window.setTimeout(function () { b.textContent = tx('copy'); }, 1500); };
            try { navigator.clipboard.writeText(state.code).then(done, done); } catch (err) { done(); }
            return;
        }
        if (a === 'share') {
            try { if (navigator.share) { navigator.share({ title: 'ETEL', text: tx('msg') + ': ' + state.code, url: state.link }); return; } } catch (err) { /* fall through */ }
            try { navigator.clipboard.writeText(state.link); b.textContent = tx('copied'); window.setTimeout(function () { b.textContent = tx('share'); }, 1500); } catch (err2) { /* nothing more to do */ }
        }
    }
    function load(force) {
        if (busy || !token()) return;
        if (!force && (state.st === 'ready' || state.st === 'hidden')) return;
        busy = true; if (state.st === 'error') { state.st = 'loading'; paint(); }
        fetch(apiUrl(), { method: 'POST', headers: { 'Content-Type': 'application/json', 'Authorization': 'Bearer ' + token() }, body: JSON.stringify({ action: 'driver_hail_code' }) })
            .then(function (r) { return r.json().then(function (j) { return { s: r.status, j: j }; }); })
            .then(function (x) {
                var d = x.j && x.j.data;
                if (x.s === 200 && d && d.code) { state = { st: 'ready', code: String(d.code), link: String(d.link || '') }; }
                else if (x.s === 401 || x.s === 403) { state.st = 'hidden'; }
                else { state.st = 'error'; }
            }, function () { state.st = 'error'; })
            .then(function () { busy = false; paint(); });
    }
    function tick() { if (!host()) return; paint(); load(false); }
    function boot() {
        tick();
        window.setInterval(tick, 3000);
        window.addEventListener('etel:lang', function () { var h = document.getElementById('hc-card'); if (h) h.removeAttribute('data-k'); paint(); });
    }
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot); else boot();
})();
