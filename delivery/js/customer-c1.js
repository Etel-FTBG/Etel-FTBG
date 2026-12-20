/* Customer app, step C1 (frame). Loaded after customer.js. Three jobs:
   1. the menu sheet: opens from the header menu button; its rows press the REAL old buttons (refresh, help, apps) so nothing is lost,
   2. the "Deliver to" line in the header: the saved default address, else the address typed in the cart, else the city,
   3. the old website footer links are copied into the menu.
   No inline script: this is a file, and it uses addEventListener only. */
(function () {
    'use strict';
    if (window.__etelCustomerC1) return;
    window.__etelCustomerC1 = true;

    var menu = null, opener = null;
    function $(id) { return document.getElementById(id); }
    function pressReal(id) { var b = $(id); if (b) b.click(); }

    function openMenu(from) {
        menu = menu || $('c1-menu');
        if (!menu) return;
        opener = from || null;
        menu.hidden = false;
        document.documentElement.classList.add('c1-lock');
        var x = menu.querySelector('.c1-menu-x'); if (x) x.focus();
    }
    function closeMenu() {
        menu = menu || $('c1-menu');
        if (!menu || menu.hidden) return;
        menu.hidden = true;
        document.documentElement.classList.remove('c1-lock');
        if (opener && opener.focus) { try { opener.focus(); } catch (e) {} }
    }

    document.addEventListener('click', function (ev) {
        var t = ev.target && ev.target.closest ? ev.target.closest('[data-c1]') : null;
        if (t) {
            var k = t.getAttribute('data-c1');
            if (k === 'menu') { openMenu(t); return; }
            if (k === 'close') { closeMenu(); return; }
            if (k === 'refresh') { closeMenu(); pressReal('etel-refresh-btn'); return; }
            if (k === 'help') { closeMenu(); pressReal('etel-help-fab'); return; }
            if (k === 'apps') { closeMenu(); pressReal('etel-apps-btn'); return; }
            if (k === 'profile') { closeMenu(); if (typeof toggleProfile === 'function') toggleProfile(); return; }
        }
        // a link row in the menu closes it (the page or tab opens as before)
        var a = ev.target && ev.target.closest ? ev.target.closest('#c1-menu-links a') : null;
        if (a) closeMenu();
    });
    document.addEventListener('keydown', function (ev) {
        if (ev.key === 'Escape') closeMenu();
        // keep the Tab key inside the open menu
        if (ev.key === 'Tab' && menu && !menu.hidden) {
            var f = menu.querySelectorAll('button,a[href]'), vis = [];
            for (var i = 0; i < f.length; i++) { if (f[i].getClientRects().length) vis.push(f[i]); }
            if (!vis.length) return;
            var first = vis[0], last = vis[vis.length - 1];
            if (ev.shiftKey && document.activeElement === first) { ev.preventDefault(); last.focus(); }
            else if (!ev.shiftKey && document.activeElement === last) { ev.preventDefault(); first.focus(); }
        }
    });

    // the old footer links, copied (the footer itself is hidden)
    function copyLinks() {
        var box = $('c1-menu-links'), src = document.querySelectorAll('.app-footer .footer-links a');
        if (!box || box.children.length || !src.length) return;
        for (var i = 0; i < src.length; i++) {
            var a = src[i].cloneNode(true);
            a.className = 'c1-row c1-link';
            a.removeAttribute('style');
            box.appendChild(a);
        }
    }

    // ---- the "Deliver to" line ----
    var PLUS = /^[23456789CFGHJMPQRVWX]{4}\+[23456789CFGHJMPQRVWX]{2,3}$/;
    var defAddr = '', lastShown = '';
    function tidy(line) {
        var parts = String(line || '').split(',').map(function (p) { return p.trim(); }).filter(function (p) { return p && !PLUS.test(p) && !/^Ethiopia$/i.test(p); });
        return parts.slice(0, 3).join(', ');
    }
    function cityName() {
        var c = document.querySelector('#c1-menu-city .eta-chip span');
        return (c && c.textContent.trim() && !/\u2026|\.\.\./.test(c.textContent)) ? c.textContent.trim() : 'Hawassa';
    }
    function paintAddr() {
        var el = $('c1-addr'); if (!el) return;
        var typed = '';
        try { typed = typeof _deliveryAddr === 'string' ? _deliveryAddr : ''; } catch (e) {}
        var txt = tidy(typed) || defAddr || cityName();
        if (txt !== lastShown) { el.textContent = txt; lastShown = txt; }
    }
    function loadDefault() {
        try {
            if (typeof apiGet !== 'function' || typeof Auth === 'undefined' || !Auth.getToken()) return;
            apiGet('customer_get_addresses', {}).then(function (res) {
                var list = (res && res.success && res.data && res.data.addresses) || [];
                var d = list.filter(function (a) { return a && (a.is_default == 1 || a.is_default === true); })[0] || list[0];
                defAddr = d ? tidy(d.address_line || d.label) : '';
                paintAddr();
            }).catch(function () {});
        } catch (e) {}
    }

    function start() {
        copyLinks(); paintAddr(); loadDefault();
        window.addEventListener('etel-area-change', paintAddr);
        document.addEventListener('visibilitychange', function () { if (document.visibilityState === 'visible') loadDefault(); });
        setInterval(paintAddr, 3000);
        setInterval(loadDefault, 90000);
    }
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else start();
})();
