/* Etel2FA.ask(message) -> Promise<string|null>
   Asks for the two-step code during sign-in and resolves with what was typed, or null if the person goes back.
   Used by login.html and admin-login.html when the server answers { requires_2fa: true }.
   G5 (21 Dec 2026): the ONE 6-box code screen of the new sign-in look (navy top, white card, dark = carbon, ONE gold button).
   Six boxes for the 6-digit authenticator code (the code fills in by itself where the phone offers it, paste works, Backspace goes back);
   "Use a backup code instead" shows one plain field for a backup code. No resend: an authenticator app makes the code itself.
   Same call as before (Etel2FA.ask) and the same answer (the code as text), so the sign-in pages did not change. */
(function () {
    "use strict";
    var CSS =
        '.e2{position:fixed;inset:0;z-index:100001;overflow:auto;background:#061230;font-family:Outfit,"Noto Sans Ethiopic",system-ui,sans-serif;' +
        '--t:#0E1524;--t2:#4A5468;--line:#CBD2DC;--card:#fff;--field:#fff;--ink:#8A6100;--bad:#8A1C14}' +
        '.e2.dark{--t:#E6EBF5;--t2:#AEB8CC;--line:#2A3140;--card:#0D0F14;--field:#151922;--ink:#F6C22B;--bad:#FFB4AB}' +
        '.e2-in{max-width:480px;min-height:100%;margin:0 auto;display:flex;flex-direction:column}' +
        '.e2-top{padding:14px 20px 34px;color:#fff}' +
        '.e2-back{display:inline-flex;align-items:center;gap:6px;min-height:44px;padding:0 14px 0 8px;margin-left:-8px;border:0;background:transparent;color:#fff;font:600 15px Outfit,system-ui,sans-serif;cursor:pointer}' +
        '.e2-top h2{margin:14px 0 0;font:700 clamp(28px,8.4vw,34px)/1.15 Outfit,system-ui,sans-serif;color:#fff}' +
        '.e2-gold{color:#F6C22B}' +
        '.e2-top p{margin:10px 0 0;font:400 16px/1.45 Outfit,"Noto Sans Ethiopic",system-ui,sans-serif;color:#D5DCEA}' +
        '.e2-sheet{flex:1;margin-top:-12px;padding:24px 20px calc(20px + env(safe-area-inset-bottom));background:var(--card);color:var(--t);border-radius:24px 24px 0 0}' +
        '.e2-boxes{display:grid;grid-template-columns:repeat(6,1fr);gap:8px}' +
        '.e2-b{width:100%;min-width:0;height:60px;padding:0;text-align:center;border-radius:14px;border:1.5px solid var(--line);background:var(--field);color:var(--t);font:700 26px Outfit,system-ui,sans-serif;box-sizing:border-box}' +
        '.e2-b:focus,.e2-backup:focus{outline:none;border-color:#B8860B;box-shadow:0 0 0 3px rgba(184,134,11,.25)}' +
        '.e2-backup{width:100%;min-height:56px;padding:0 14px;border-radius:14px;border:1.5px solid var(--line);background:var(--field);color:var(--t);font:600 20px Outfit,system-ui,sans-serif;letter-spacing:.12em;text-align:center;box-sizing:border-box}' +
        '.e2-link{display:inline-flex;align-items:center;min-height:44px;margin-top:10px;padding:0 4px;border:0;background:transparent;color:var(--ink);font:700 14px Outfit,system-ui,sans-serif;text-decoration:underline;text-underline-offset:3px;cursor:pointer}' +
        '.e2-link:focus-visible,.e2-back:focus-visible,.e2-go:focus-visible{outline:2px solid #B8860B;outline-offset:2px}' +
        '.e2-note{display:flex;align-items:flex-start;gap:8px;margin-top:14px;padding:12px 14px;border-radius:12px;background:rgba(184,134,11,.12);color:var(--t);font:400 14px/1.45 Outfit,system-ui,sans-serif}' +
        '.e2-note svg{width:18px;height:18px;flex:none;margin-top:2px;color:var(--ink)}' +
        '.e2-go{display:flex;align-items:center;justify-content:center;width:100%;min-height:52px;margin-top:18px;border:0;border-radius:14px;background:#F6C22B;color:#061230;font:700 16px Outfit,system-ui,sans-serif;cursor:pointer}' +
        '.e2-go[disabled]{background:var(--line);color:var(--t2);cursor:default}' +
        '.e2-hide{display:none!important}';
    function style() {
        if (document.getElementById("etel-2fa-css")) return;
        var s = document.createElement("style"); s.id = "etel-2fa-css"; s.textContent = CSS; document.head.appendChild(s);
    }
    function ask(message) {
        return new Promise(function (resolve) {
            var old = document.getElementById("etel-2fa-overlay");
            if (old) old.remove();
            style();
            var el = document.createElement("div");
            el.id = "etel-2fa-overlay";
            el.className = "e2" + ((document.body.classList.contains("dark-theme") || document.documentElement.getAttribute("data-theme") === "dark") ? " dark" : "");   // sign-in pages mark the body, the Agent app marks <html>
            el.setAttribute("role", "dialog");
            el.setAttribute("aria-modal", "true");
            el.setAttribute("aria-labelledby", "etel-2fa-title");
            var boxes = "";
            for (var i = 0; i < 6; i++) boxes += '<input class="e2-b" inputmode="numeric" pattern="[0-9]*" maxlength="6" autocomplete="' + (i === 0 ? "one-time-code" : "off") + '" aria-label="Digit ' + (i + 1) + ' of 6" data-i="' + i + '">';
            el.innerHTML =
                '<div class="e2-in"><header class="e2-top"><button type="button" class="e2-back" id="etel-2fa-cancel">\u2190 Back</button>' +
                '<h2 id="etel-2fa-title">Enter the <span class="e2-gold">code</span></h2><p id="etel-2fa-msg"></p></header>' +
                '<form class="e2-sheet" id="etel-2fa-form" novalidate>' +
                '<div class="e2-boxes" id="e2-boxes">' + boxes + '</div>' +
                '<input class="e2-backup e2-hide" id="etel-2fa-code" type="text" autocomplete="off" autocapitalize="characters" spellcheck="false" maxlength="24" aria-label="Backup code">' +
                '<button type="button" class="e2-link" id="e2-mode">Use a backup code instead</button>' +
                '<div class="e2-note"><svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3 20 6v6c0 4.5-3.4 8-8 9-4.6-1-8-4.5-8-9V6z"/><path d="m9 12 2 2 4-4"/></svg><span>ETEL never asks for this code by phone call. Do not share it.</span></div>' +
                '<button type="submit" class="e2-go" id="e2-go" disabled>Verify</button></form></div>';
            el.querySelector("#etel-2fa-msg").textContent = message || "Open your authenticator app and type the 6-digit code.";
            document.body.appendChild(el);
            var bs = Array.prototype.slice.call(el.querySelectorAll(".e2-b")), backup = el.querySelector("#etel-2fa-code"), go = el.querySelector("#e2-go"), modeBtn = el.querySelector("#e2-mode");
            var useBackup = false;
            function digits() { return bs.map(function (b) { return b.value; }).join(""); }
            function value() { return useBackup ? (backup.value || "").trim() : digits(); }
            function refresh() { go.disabled = useBackup ? value().length < 4 : digits().length < 6; }
            function fill(from, text) {
                var d = String(text || "").replace(/\D/g, "");
                for (var k = 0; k < d.length && from + k < 6; k++) bs[from + k].value = d.charAt(k);
                var next = Math.min(from + d.length, 5);
                bs[next].focus();
                refresh();
            }
            bs.forEach(function (b, idx) {
                b.addEventListener("input", function () {
                    var v = b.value.replace(/\D/g, "");
                    if (v.length > 1) { b.value = ""; fill(idx, v); return; }   // paste or autofill of the whole code
                    b.value = v;
                    if (v && idx < 5) bs[idx + 1].focus();
                    refresh();
                });
                b.addEventListener("keydown", function (e) {
                    if (e.key === "Backspace" && !b.value && idx > 0) { bs[idx - 1].value = ""; bs[idx - 1].focus(); refresh(); e.preventDefault(); }
                    else if (e.key === "ArrowLeft" && idx > 0) bs[idx - 1].focus();
                    else if (e.key === "ArrowRight" && idx < 5) bs[idx + 1].focus();
                });
                b.addEventListener("paste", function (e) {
                    var t = (e.clipboardData || window.clipboardData); if (!t) return;
                    e.preventDefault(); fill(idx, t.getData("text"));
                });
                b.addEventListener("focus", function () { try { b.select(); } catch (x) { /* ignore */ } });
            });
            backup.addEventListener("input", refresh);
            modeBtn.addEventListener("click", function () {
                useBackup = !useBackup;
                el.querySelector("#e2-boxes").classList.toggle("e2-hide", useBackup);
                backup.classList.toggle("e2-hide", !useBackup);
                modeBtn.textContent = useBackup ? "Use the 6-digit code instead" : "Use a backup code instead";
                refresh();
                (useBackup ? backup : bs[0]).focus();
            });
            function done(v) { document.removeEventListener("keydown", onKey, true); el.remove(); resolve(v); }
            function onKey(e) { if (e.key === "Escape") { e.preventDefault(); done(null); } }
            document.addEventListener("keydown", onKey, true);
            el.querySelector("#etel-2fa-form").addEventListener("submit", function (e) { e.preventDefault(); var v = value(); if (!go.disabled && v) done(v); });
            el.querySelector("#etel-2fa-cancel").addEventListener("click", function () { done(null); });
            setTimeout(function () { bs[0].focus(); }, 50);
        });
    }
    window.Etel2FA = { ask: ask };
})();
