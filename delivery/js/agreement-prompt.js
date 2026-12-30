/* A small card "Sign your ETEL agreement", shown only when the owner has opened an agreement for this account and it is not signed. "Later" hides it for a day. */
(function () {
    'use strict';
    if (window.__etelAgreementPrompt) return;
    window.__etelAgreementPrompt = 1;
    var KEY = 'etel_agr_later';
    function get(k) { try { return localStorage.getItem(k) || ''; } catch (e) { return ''; } }
    function show() {
        var d = document.createElement('div');
        d.id = 'etel-agr-card'; d.setAttribute('role', 'dialog'); d.setAttribute('aria-label', 'Sign your agreement');
        d.style.cssText = 'position:fixed;left:10px;right:10px;bottom:84px;max-width:480px;margin:0 auto;z-index:99980;background:#0a1d4d;color:#fff;border:1px solid #f6c22b;border-radius:16px;padding:14px;display:flex;gap:10px;align-items:center;font:14px/1.4 system-ui,sans-serif;box-shadow:0 10px 30px rgba(0,0,0,.4)';
        d.innerHTML = '<span style="flex:1">Please read and sign your ETEL agreement.</span><a href="/delivery/agreement.html" style="background:#f6c22b;color:#061230;font-weight:700;border-radius:10px;padding:9px 14px;text-decoration:none">Sign</a><button type="button" style="background:none;border:0;color:#c9d8ff;font:inherit;padding:9px 4px">Later</button>';
        d.querySelector('button').addEventListener('click', function () { try { localStorage.setItem(KEY, String(Date.now() + 864e5)); } catch (e) { /* asked again */ } d.remove(); });
        document.body.appendChild(d);
    }
    setTimeout(function () {
        var t = get('etel_token');
        if (!t || Number(get(KEY)) > Date.now()) return;
        fetch('/delivery/api/boot.php', { method: 'POST', headers: { 'Content-Type': 'application/json', 'Authorization': 'Bearer ' + t }, body: JSON.stringify({ action: 'agreement_mine' }) })
            .then(function (r) { return r.json(); })
            .then(function (j) { if (j && j.success && (j.data.agreements || []).some(function (a) { return a.open && !a.signed; })) show(); })
            .catch(function () { /* next start */ });
    }, 6000);
})();
