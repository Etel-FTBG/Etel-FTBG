/* ETEL Driver - the old fee label. Dagi decided on 14 Dec 2026: no fee percent in the driver app.
   This file now only keeps the span #kpi-fee-pct empty (it used to fill it with a number). ASCII only. */
(function () {
    'use strict';
    if (window.__etelDriverFeeLabel) return;
    window.__etelDriverFeeLabel = true;
    function clear() { var el = document.getElementById('kpi-fee-pct'); if (el && el.textContent) el.textContent = ''; el && el.removeAttribute('title'); }
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', clear); else clear();
    window.addEventListener('etel:bundle-ready', clear);
    setTimeout(clear, 3000);
})();
