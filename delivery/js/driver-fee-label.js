/* ETEL Driver - the "Platform fee" label on the performance card shows the rate the driver really pays today
   (additive script, no bundle release). Before, the page said "(5%)" as fixed text, even while a launch plan charged 0% or 2%,
   or after the owner changed the standard rate. Reads driver_get_commission (the same API as driver-commission-note.js).
   If the rate cannot be read, the label stays "Platform fee" with no number: never a wrong number. ASCII only. */
(function () {
    'use strict';
    if (window.__etelDriverFeeLabel) return;
    window.__etelDriverFeeLabel = true;
    function apiUrl() {
        var path = window.location.pathname, mk = '/delivery/', i = path.indexOf(mk);
        var base = i >= 0 ? path.substring(0, i + mk.length) : path.substring(0, path.lastIndexOf('/') + 1).replace(/\/(driver|ride|courier)\/$/, '/');
        return window.location.protocol + '//' + window.location.host + base + 'api/boot.php';
    }
    function token() { try { return (window.Auth && Auth.getToken) ? Auth.getToken() : (localStorage.getItem('etel_token') || ''); } catch (e) { return ''; } }
    function pct(r) { var n = Math.round(parseFloat(r) * 10000) / 100; return isFinite(n) ? String(n) : ''; }
    function paint(rate, std) {
        var el = document.getElementById('kpi-fee-pct');
        if (!el) return;
        var p = pct(rate);
        if (p === '') { el.textContent = ''; return; }
        el.textContent = ' (' + p + '%)';
        var s = pct(std);
        el.title = (s !== '' && s !== p) ? ('Your rate today. The standard rate is ' + s + '%.') : 'Your rate today';
    }
    var tries = 0;
    function run() {
        tries++;
        if (!token()) { if (tries < 4) setTimeout(run, 4000); return; }
        fetch(apiUrl(), { method: 'POST', headers: { 'Content-Type': 'application/json', 'Authorization': 'Bearer ' + token() }, body: JSON.stringify({ action: 'driver_get_commission' }) })
            .then(function (r) { return r.json(); })
            .then(function (j) {
                var d = j && j.success && j.data;
                if (d && d.rate !== undefined && d.rate !== null) paint(d.rate, d.standard_rate);
                else if (tries < 3) setTimeout(run, 6000);
            }).catch(function () { if (tries < 3) setTimeout(run, 6000); });
    }
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', function () { setTimeout(run, 1500); });
    else setTimeout(run, 1500);
})();
