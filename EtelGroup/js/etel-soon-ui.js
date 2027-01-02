/* ETEL - the Coming Soon screen: sunrise over Lake Hawassa (same look as the launch poster and video). Loaded by etel-soon.js only when the public must see it.
 * window.EtelSoonUI.show({ message_en, message_am, lang }) builds one full-screen layer: night sky, the sun rising behind Tabor hill, light on the lake,
 * the emblem, the title in Amharic and English, the message from Settings, a Register button (drivers, couriers, shops), call buttons, and "Member sign in".
 * All drawn with CSS and one small SVG: no video to download. Respects "reduce motion" (the finished picture, still).
 * Fonts come from /delivery/fonts (same site); if they cannot load, the phone's own fonts are used. ASCII only (Amharic as \u escapes). */
(function () {
  'use strict';
  if (window.EtelSoonUI) return;

  var T = {
    soon: '\u1260\u1245\u122D\u1265 \u1240\u1295',                        /* coming soon */
    city: '\u1260\u1200\u12CB\u1233',                            /* in Hawassa */
    subAm: '\u1309\u12DE \u12A5\u1293 \u12F4\u120A\u1268\u122A',                    /* ride and delivery */
    joinAm: '\u123E\u134C\u122E\u127D\u1363 \u1270\u120B\u120B\u12AA\u12CE\u127D\u1293 \u1231\u1246\u127D\u1363 \u12A0\u1201\u1291\u1291 \u12ED\u1218\u12DD\u1308\u1261', /* drivers, couriers and shops, register now */
    regAm: '\u12A5\u12DA\u1205 \u12ED\u1218\u12DD\u1308\u1261',                          /* register here */
    giftAm: '\u1275\u120D\u120D\u1245 \u1290\u1308\u122E\u127D\u1363 \u1235\u1326\u1273\u12CE\u127D \u12A5\u1293 \u1325\u1245\u121B\u1325\u1245\u121E\u127D \u12A5\u12E8\u1218\u1321 \u1290\u12CD', /* bigger things, gifts and benefits are coming */
    appAm: '\u12A0\u1295\u12F5 \u1218\u1270\u130D\u1260\u122A\u12EB\u1363 \u1201\u1209\u121D \u12A0\u1308\u120D\u130D\u120E\u1275', /* one app, all services */
    idAm: 'Etel-ID \u12EB\u12CD\u1321',                                      /* get your Etel-ID */
    signAm: '\u12E8\u12A0\u1263\u120B\u1275 \u1218\u130D\u1262\u12EB'                    /* member sign in */
  };
  var PHONES = [['0961 159 999', 'tel:+251961159999'], ['0989 184 444', 'tel:+251989184444']];

  var APK = '/delivery/apk/%E1%8A%A2E_Etel.apk';
  var F = '/delivery/fonts/';
  function face(name, w, file) { return '@font-face{font-family:"' + name + '";font-weight:' + w + ';font-display:swap;src:url(' + F + file + ') format("woff2")}'; }

  var CSS = [
    face('EsOutfit', 400, 'outfit-400.woff2'), face('EsOutfit', 700, 'outfit-700.woff2'),
    face('EsEthiopic', 400, 'noto-sans-ethiopic-400.woff2'), face('EsEthiopic', 700, 'noto-sans-ethiopic-700.woff2'),
    'html.etel-soon-on,html.etel-soon-on body{overflow:hidden!important}',
    '#etel-soon{--gold:#f6c22b;--sun:clamp(140px,29vmin,310px);position:fixed;inset:0;z-index:2147483647;overflow-x:hidden;overflow-y:auto;background:#040b1f;color:#fff;text-align:center;outline:none;',
    'font-family:EsOutfit,EsEthiopic,system-ui,-apple-system,"Segoe UI",Roboto,"Noto Sans Ethiopic",Nyala,sans-serif;font-weight:400;letter-spacing:0;line-height:1.35;-webkit-font-smoothing:antialiased;display:block}',
    '#etel-soon *{box-sizing:border-box}',
    '#etel-soon .es-page{min-height:100%;display:flex;flex-direction:column}',
    /* sky */
    '#etel-soon .es-sky{position:relative;flex:1 0 auto;overflow:hidden;display:flex;flex-direction:column;align-items:center;justify-content:center;padding:clamp(20px,4.5vh,56px) 20px calc(var(--sun)*.66 + 14px);background:linear-gradient(#050e27 0%,#0a1d4d 56%,#1b3f86 100%)}',
    '#etel-soon .es-stars{position:absolute;inset:0 0 45% 0;opacity:.75;background-image:radial-gradient(circle,#fff 0 1px,transparent 1.6px),radial-gradient(circle,#c9d8ff 0 .8px,transparent 1.4px),radial-gradient(circle,#ffe08a 0 1px,transparent 1.6px);background-size:190px 170px,130px 150px,310px 260px;background-position:20px 30px,90px 80px,160px 40px;-webkit-mask-image:linear-gradient(#000,transparent);mask-image:linear-gradient(#000,transparent);animation:es-dawn 7s ease-out both}',
    '@keyframes es-dawn{from{opacity:1}}',
    '#etel-soon .es-glow{position:absolute;left:50%;bottom:0;width:calc(var(--sun)*4.4);height:calc(var(--sun)*4.4);margin-left:calc(var(--sun)*-2.2);margin-bottom:calc(var(--sun)*-2);border-radius:50%;background:radial-gradient(circle,rgba(246,194,43,.5) 0,rgba(217,154,6,.17) 42%,transparent 69%);animation:es-glow 7s ease-out both}',
    '@keyframes es-glow{from{opacity:.15;transform:scale(.7)}}',
    '#etel-soon .es-sun{position:absolute;left:50%;bottom:calc(var(--sun)*-.34);width:var(--sun);height:var(--sun);margin-left:calc(var(--sun)*-.5);border-radius:50%;background:linear-gradient(#ffe08a,#f6c22b 52%,#d99a06);box-shadow:0 0 60px rgba(246,194,43,.35);animation:es-rise 7s .2s cubic-bezier(.16,.7,.25,1) both}',
    '@keyframes es-rise{from{transform:translateY(70%)}}',
    '#etel-soon .es-hill{position:absolute;left:0;bottom:0;width:100%;height:clamp(64px,12vh,130px);display:block}',
    /* words */
    '#etel-soon .es-in{position:relative;z-index:2;width:100%;max-width:880px;animation:es-up 1s both}',
    '#etel-soon .es-emb{display:block;width:clamp(92px,15.4vmin,160px);height:auto;aspect-ratio:1;margin:0 auto clamp(10px,2vh,22px);border:0;border-radius:0;box-shadow:none;background:none}',
    '#etel-soon h1{margin:0;padding:0;color:#fff;background:none;font-family:inherit;font-weight:700;letter-spacing:0;text-transform:none;text-shadow:none}',
    '#etel-soon h1 span{display:block}',
    '#etel-soon .es-am{font-size:clamp(31px,min(8.8vw,7.4vh),72px);line-height:1.2}',
    '#etel-soon .es-en{font-size:clamp(25px,min(7vw,5.8vh),58px);line-height:1.12;letter-spacing:-.015em;margin-top:clamp(6px,1.2vh,14px)}',
    '#etel-soon h1 b{color:var(--gold);font-weight:700}',
    '#etel-soon .es-sub{margin:clamp(8px,1.5vh,16px) 0 0;padding:0;color:#e1e8fb;font-size:clamp(16px,2.3vmin,23px);line-height:1.4}',
    '#etel-soon .es-msg{margin:clamp(4px,.8vh,10px) auto 0;padding:0;max-width:34em;color:#c9d3ec;font-size:clamp(15px,2vmin,20px);line-height:1.5}',
    /* lake */
    '#etel-soon .es-lake{position:relative;flex:0 0 auto;min-height:32vh;display:flex;flex-direction:column;align-items:center;padding:clamp(66px,8.5vh,86px) 20px calc(clamp(16px,3vh,30px) + env(safe-area-inset-bottom,0px));background:linear-gradient(#0d2355,#071634 36%,#040b1f);border-top:2px solid rgba(246,194,43,.55)}',
    '#etel-soon .es-path{position:absolute;left:0;right:0;top:9px;display:flex;flex-direction:column;align-items:center;gap:7px;pointer-events:none}',
    '#etel-soon .es-path i{display:block;height:3px;border-radius:2px;background:var(--gold);animation:es-wave 4.6s ease-in-out infinite alternate}',
    '@keyframes es-wave{from{transform:scaleX(.82) translateX(-5px)}to{transform:scaleX(1.1) translateX(6px)}}',
    '#etel-soon .es-join{position:relative;margin:0;padding:0;color:#fff;font-weight:700;font-size:clamp(17px,2.5vmin,24px);line-height:1.35}',
    '#etel-soon .es-join span{display:block}',
    '#etel-soon .es-join .e{color:#c9d3ec;font-weight:400;font-size:.88em}',
    '#etel-soon .es-app{position:relative;width:100%;max-width:440px;margin:18px auto 0;padding:22px 18px 18px;border-radius:26px;border:1.5px solid rgba(246,194,43,.8);background:linear-gradient(155deg,#1b3f86,#0a1d4d 55%,#081538);box-shadow:0 20px 50px rgba(0,0,0,.45),0 0 40px rgba(246,194,43,.16)}',
    '#etel-soon .es-app img{display:block;width:96px;height:96px;margin:0 auto 10px;border:0;border-radius:0;box-shadow:none;background:none}',
    '#etel-soon .es-app h2{margin:0;padding:0;color:var(--gold);font-family:inherit;font-size:clamp(26px,7.4vw,34px);font-weight:700;line-height:1.15;letter-spacing:0;text-transform:none;background:none;text-shadow:none}',
    '#etel-soon .es-app p{margin:6px 0 0;padding:0;color:#e1e8fb;font-size:16px}',
    '#etel-soon .es-app ul{display:flex;flex-wrap:wrap;justify-content:center;gap:8px;margin:14px 0 0;padding:0;list-style:none}',
    '#etel-soon .es-app li{margin:0;padding:6px 14px;border-radius:999px;background:rgba(255,255,255,.1);color:#fff;font-size:14px}',
    '#etel-soon a.es-dl{display:flex;align-items:center;justify-content:center;gap:10px;min-height:58px;margin-top:16px;border-radius:16px;background:var(--gold);color:#061230;-webkit-text-fill-color:#061230;font-weight:700;font-size:19px}',
    '#etel-soon a.es-dl svg{width:22px;height:22px;flex:none}',
    '#etel-soon .es-app small{display:block;margin-top:8px;color:#b9c6ea;font-size:13px}',
    '#etel-soon .es-calls{position:relative;display:flex;flex-wrap:wrap;justify-content:center;gap:10px 12px;margin:14px 0 0}',
    '#etel-soon a{text-decoration:none;-webkit-tap-highlight-color:transparent}',
    '#etel-soon a.es-reg{position:relative;display:inline-flex;align-items:center;justify-content:center;min-height:52px;margin-top:14px;padding:0 34px;border-radius:999px;background:var(--gold);color:#061230;-webkit-text-fill-color:#061230;font-weight:700;font-size:19px;transition:background-color .18s ease-out}',
    '#etel-soon a.es-reg:hover{background:#ffd75e}',
    '#etel-soon a.es-work{position:relative;display:inline-flex;align-items:center;justify-content:center;min-height:50px;margin-top:10px;padding:0 22px;border-radius:999px;border:1px solid rgba(246,194,43,.75);color:#ffe08a;-webkit-text-fill-color:#ffe08a;font-weight:700;font-size:16px}',
    '#etel-soon a.es-call{display:inline-flex;align-items:center;justify-content:center;gap:10px;min-height:50px;padding:0 24px;border-radius:999px;border:1px solid rgba(246,194,43,.75);color:#ffe08a;-webkit-text-fill-color:#ffe08a;font-weight:700;font-size:18px;font-variant-numeric:tabular-nums;white-space:nowrap;transition:background-color .18s ease-out}',
    '#etel-soon a.es-call svg{width:19px;height:19px;flex:none}',
    '#etel-soon a.es-call:hover{background:rgba(246,194,43,.14)}',
    '#etel-soon a.es-sign{position:relative;display:inline-flex;align-items:center;min-height:44px;margin-top:8px;padding:0 14px;color:#dfe7fb;-webkit-text-fill-color:#dfe7fb;font-size:16px;text-decoration:underline;text-decoration-color:rgba(246,194,43,.7);text-underline-offset:5px}',
    '#etel-soon a:focus-visible{outline:3px solid #fff;outline-offset:3px}',
    '@keyframes es-up{from{opacity:0;transform:translateY(16px)}}',
    /* a phone held sideways, or a very low window */
    '@media (max-height:520px){#etel-soon{--sun:120px}#etel-soon .es-emb{width:64px;margin-bottom:6px}#etel-soon .es-lake{min-height:0;padding-top:62px}}',
    '@media (max-width:420px){#etel-soon a.es-call{padding:0 13px;font-size:16px;gap:7px}#etel-soon .es-calls{gap:10px 8px}#etel-soon .es-lake{padding-left:12px;padding-right:12px}}',
    '@media (prefers-reduced-motion:reduce){#etel-soon *{animation:none!important;transition:none!important}}'
  ].join('\n');

  function el(tag, cls, text) { var e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; }
  function svg(box, d, attrs) {
    var NS = 'http://www.w3.org/2000/svg', s = document.createElementNS(NS, 'svg'), p = document.createElementNS(NS, 'path'), k;
    s.setAttribute('viewBox', box); s.setAttribute('aria-hidden', 'true'); s.setAttribute('focusable', 'false');
    p.setAttribute('d', d); for (k in attrs) p.setAttribute(k, attrs[k]);
    s.appendChild(p); return s;
  }
  /* gold word + white word */
  function line(cls, lang, gold, rest) { var s = el('span', cls); s.lang = lang; s.appendChild(el('b', '', gold)); s.appendChild(document.createTextNode(' ' + rest)); return s; }

  /* "One app, all services": the big card that downloads the ETEL app (the same file as the ETEL Group page). */
  function appCard() {
    var c = el('section', 'es-app'), img = el('img'); img.src = '/EtelGroup/icons/brand/etel-group-master.webp'; img.alt = ''; img.width = 96; img.height = 96;
    c.appendChild(img); c.appendChild(el('h2', '', 'One app, all services'));
    var am = el('p', '', T.appAm); am.lang = 'am'; c.appendChild(am);
    var ul = el('ul'); ['Ride', 'Delivery', 'Courier', 'Shops'].forEach(function (n) { ul.appendChild(el('li', '', n)); }); c.appendChild(ul);
    var a = el('a', 'es-dl'); a.href = APK; a.setAttribute('download', '');
    a.appendChild(svg('0 0 24 24', 'M11 3h2v10.2l3.6-3.6L18 11l-6 6-6-6 1.4-1.4 3.6 3.6zM5 19h14v2H5z', { fill: 'currentColor' }));
    a.appendChild(document.createTextNode('Download the ETEL app')); c.appendChild(a);
    c.appendChild(el('small', '', 'For Android phones'));
    return c;
  }

  function show(d) {
    d = d || {};
    if (document.getElementById('etel-soon')) return;
    var am = d.lang === 'am';
    var msg = (am && d.message_am) ? d.message_am : (d.message_en || 'Etel Group is getting ready.');
    var css = el('style'); css.id = 'etel-soon-css'; css.textContent = CSS; (document.head || document.documentElement).appendChild(css);

    var root = el('div'); root.id = 'etel-soon'; root.tabIndex = -1;
    root.setAttribute('role', 'dialog'); root.setAttribute('aria-modal', 'true'); root.setAttribute('aria-labelledby', 'etel-soon-t'); root.setAttribute('data-no-i18n', '1');
    var page = el('div', 'es-page');

    var sky = el('div', 'es-sky');
    sky.appendChild(el('div', 'es-stars')); sky.appendChild(el('div', 'es-glow')); sky.appendChild(el('div', 'es-sun'));
    var hill = svg('0 0 1080 140', 'M0 140V114L130 96L292 116L540 126L734 78L853 12L913 0L983 42L1080 82V140Z', { fill: '#071634' });
    hill.setAttribute('class', 'es-hill'); hill.setAttribute('preserveAspectRatio', 'none'); sky.appendChild(hill);

    var box = el('div', 'es-in');
    var img = el('img', 'es-emb'); img.alt = 'ETEL Group'; img.width = 168; img.height = 168; img.decoding = 'async';
    img.onerror = function () { img.onerror = null; img.src = '/EtelGroup/icons/icon-512.png'; };
    img.src = '/EtelGroup/icons/brand/etel-group-master.webp';
    box.appendChild(img);
    var h = el('h1'); h.id = 'etel-soon-t';
    h.appendChild(line('es-am', 'am', T.soon, T.city)); h.appendChild(line('es-en', 'en', 'Coming soon', 'to Hawassa'));
    box.appendChild(h);
    box.appendChild(el('p', 'es-sub', T.subAm + '  \u00B7  Ride and delivery'));
    box.appendChild(el('p', 'es-msg', msg));
    sky.appendChild(box);

    var lake = el('div', 'es-lake'), path = el('div', 'es-path');
    [[150, .62], [112, .55], [164, .47], [88, .38], [124, .28]].forEach(function (w, i) { var r = el('i'); r.style.width = 'calc(var(--sun)*' + (w[0] / 150) + ')'; r.style.opacity = w[1]; r.style.animationDelay = (-i * 1.3) + 's'; path.appendChild(r); });
    lake.appendChild(path);
    var join = el('p', 'es-join'), ja = el('span', '', T.giftAm); ja.lang = 'am'; join.appendChild(ja); join.appendChild(el('span', 'e', 'Bigger things, gifts and benefits are coming. Register now.')); lake.appendChild(join);
    var reg = el('a', 'es-reg es-id', T.idAm + '  \u00B7  Get my Etel-ID'); reg.href = '/EtelId/apply/'; lake.appendChild(reg);
    var work = el('a', 'es-work', 'Driver, courier or shop: register'); work.href = '/delivery/apply.html'; lake.appendChild(work);
    if (!window.ReactNativeWebView) lake.appendChild(appCard());   /* the ETEL app itself does not offer its own download */
    var calls = el('div', 'es-calls');
    PHONES.forEach(function (p) {
      var a = el('a', 'es-call'); a.href = p[1]; a.setAttribute('aria-label', 'Call ' + p[0]);
      a.appendChild(svg('0 0 24 24', 'M6.6 10.8a15.1 15.1 0 0 0 6.6 6.6l2.2-2.2a1 1 0 0 1 1-.25 11.4 11.4 0 0 0 3.6.57 1 1 0 0 1 1 1V20a1 1 0 0 1-1 1A17 17 0 0 1 3 4a1 1 0 0 1 1-1h3.5a1 1 0 0 1 1 1c0 1.25.2 2.45.57 3.57a1 1 0 0 1-.25 1z', { fill: 'currentColor' }));
      a.appendChild(document.createTextNode(p[0])); calls.appendChild(a);
    });
    lake.appendChild(calls);
    var sign = el('a', 'es-sign', am ? T.signAm : 'Member sign in'); sign.href = '/EtelId/login/'; lake.appendChild(sign);

    page.appendChild(sky); page.appendChild(lake); root.appendChild(page);
    document.documentElement.classList.add('etel-soon-on');
    (document.body || document.documentElement).appendChild(root);

    /* Tab stays inside the screen: the page under it is covered */
    root.addEventListener('keydown', function (e) {
      if (e.key !== 'Tab') return;
      var l = root.querySelectorAll('a'), first = l[0], last = l[l.length - 1], now = document.activeElement;
      if (e.shiftKey && (now === first || now === root)) { e.preventDefault(); last.focus(); }
      else if (!e.shiftKey && now === last) { e.preventDefault(); first.focus(); }
    });
    try { root.focus({ preventScroll: true }); } catch (x) { /* none */ }
  }

  window.EtelSoonUI = { show: show };
})();
