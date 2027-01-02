/* ETEL - Coming Soon page for the public (step 2 of the Coming Soon gate; shared, loaded by etel-langs.js).
 * Asks /EtelGroup/api/soon_status.php whether the gate is ON and whether this visitor may pass (admin, chosen member, chosen IP, chosen device).
 * Not allowed -> a full-screen Coming Soon page covers the page. Never runs on EtelId (people must sign in) or on the legal pages.
 * Any error or no answer -> nothing happens (fails open). The real protection for data is the API gate; this is the public-facing page. */
(function () {
  'use strict';
  if (window.__etelSoon) return;
  window.__etelSoon = 1;
  if (window.__ETEL_SOON_FORCE) {   /* a server page (Gebeya, Madeya ...) already knows the visitor is closed out */
    var F = window.__ETEL_SOON_FORCE, go0 = function () { show(F); };
    if (document.body) go0(); else document.addEventListener('DOMContentLoaded', go0);
    return;
  }
  var h = location.hostname, p = location.pathname;
  if (/^id\./i.test(h) && /\.etel\.et$/i.test(h)) return;
  if (/^\/EtelId(\/|$)/i.test(p)) return;
  if (/(^|\/)(privacy|terms|cookie-policy|delete-account)(\.html)?\/?$/i.test(p)) return;
  /* New drivers, couriers and shops register while the gate is ON: the sign-in page stays usable for them (apply.html never loads this file). */
  if (/\/login(\.html)?$/i.test(p) && /[?&](apply=1|role=(driver|courier|service_giver))(&|$)/.test(location.search)) return;
  var KEY = 'etel_soon_v1', TTL = 60000;

  function lang() { try { return localStorage.getItem('etel_lang') || 'en'; } catch (e) { return 'en'; } }
  function simple(d) {
    if (document.getElementById('etel-soon')) return;
    var msg = (lang() === 'am' && d.message_am) ? d.message_am : (d.message_en || 'Coming soon');
    var css = document.createElement('style');
    css.textContent = '#etel-soon{position:fixed;inset:0;z-index:2147483647;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:18px;padding:24px;text-align:center;' +
      'background:radial-gradient(circle at 50% 30%,#12254a 0%,#070d1c 70%);color:#f3e6bf;font-family:system-ui,-apple-system,Segoe UI,Roboto,sans-serif}' +
      '#etel-soon img{width:92px;height:92px;border-radius:50%;box-shadow:0 0 0 3px #c9a24a}' +
      '#etel-soon h1{margin:0;font-size:clamp(26px,6vw,40px);letter-spacing:.04em;color:#e6c26a}' +
      '#etel-soon p{margin:0;max-width:32em;font-size:clamp(16px,3.6vw,20px);line-height:1.5}' +
      '#etel-soon a{display:inline-block;margin-top:6px;padding:12px 26px;border-radius:999px;border:1px solid #c9a24a;color:#e6c26a;text-decoration:none;font-weight:600}' +
      'html.etel-soon-on,html.etel-soon-on body{overflow:hidden!important}';
    document.head.appendChild(css);
    var box = document.createElement('div');
    box.id = 'etel-soon';
    box.setAttribute('role', 'alertdialog');
    box.setAttribute('data-no-i18n', '1');
    var img = document.createElement('img'); img.src = '/EtelGroup/icons/tab-icon-96.png'; img.alt = 'Etel Group';
    var t = document.createElement('h1'); t.textContent = 'ETEL';
    var m = document.createElement('p'); m.textContent = msg;
    var r = document.createElement('a'); r.href = '/delivery/apply.html'; r.textContent = 'Register: driver, courier or shop';
    var g = document.createElement('p'); g.textContent = 'Bigger things, gifts and benefits are coming. Register now.';
    var i = document.createElement('a'); i.href = '/EtelId/apply/'; i.textContent = 'Get my Etel-ID';
    var a = document.createElement('a'); a.href = '/EtelId/login/'; a.textContent = 'Member sign in';
    box.appendChild(img); box.appendChild(t); box.appendChild(m); box.appendChild(g); box.appendChild(i); box.appendChild(r); box.appendChild(a);
    if (!window.ReactNativeWebView) { var k = document.createElement('a'); k.href = '/delivery/apk/%E1%8A%A2E_Etel.apk'; k.textContent = 'Download the ETEL app'; box.appendChild(k); }
    document.documentElement.classList.add('etel-soon-on');
    (document.body || document.documentElement).appendChild(box);
  }
  /* The cinematic screen (etel-soon-ui.js) is loaded only when it is needed; the plain screen above is the fallback. */
  function show(d) {
    if (document.getElementById('etel-soon')) return;
    d.lang = lang();
    if (window.EtelSoonUI) { window.EtelSoonUI.show(d); return; }
    var u = document.createElement('script');
    u.src = '/EtelGroup/js/etel-soon-ui.js?v=5'; u.async = true;
    u.onload = function () { if (window.EtelSoonUI) window.EtelSoonUI.show(d); else simple(d); };
    u.onerror = function () { simple(d); };
    (document.head || document.documentElement).appendChild(u);
  }
  function decide(d) {
    if (d && d.on && d.allowed === false) show(d);
  }
  var cached = null;
  try { cached = JSON.parse(sessionStorage.getItem(KEY) || 'null'); } catch (e) { cached = null; }
  if (cached && cached.t && Date.now() - cached.t < TTL) {
    if (cached.d && cached.d.on && cached.d.allowed === false) {
      if (document.body) decide(cached.d); else document.addEventListener('DOMContentLoaded', function () { decide(cached.d); });
    }
    return;
  }
  var go = function () {
    if (!window.fetch) return;
    fetch('/EtelGroup/api/soon_status.php', { credentials: 'same-origin', cache: 'no-store' })
      .then(function (r) { return r.ok ? r.json() : null; })
      .then(function (d) {
        if (!d || typeof d !== 'object') return;
        try { sessionStorage.setItem(KEY, JSON.stringify({ t: Date.now(), d: d })); } catch (e) {}
        if (document.body) decide(d); else document.addEventListener('DOMContentLoaded', function () { decide(d); });
      })['catch'](function () {});
  };
  go();
})();
