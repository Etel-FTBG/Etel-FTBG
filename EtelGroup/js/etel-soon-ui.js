/* ETEL - the cinematic Coming Soon screen (gold and blue, animated). Loaded by etel-soon.js only when the public must see it.
 * window.EtelSoonUI.show({ message_en, message_am, lang }) builds one full-screen layer: letterbox curtain, aurora light, rotating golden rays,
 * a gold dust canvas, the emblem with turning rings, a metallic title that shines, the message and a "Member sign in" button.
 * Respects "reduce motion" (static, no canvas). No images except the Etel emblem. No external fonts (works under every page's CSP). */
(function () {
  'use strict';
  if (window.EtelSoonUI) return;

  var AM = {
    group: '\u12A2\u1275\u12A4\u120D \u1261\u12F5\u1295',          /* Etel Group (Amharic) */
    soon: '\u1260\u1245\u122D\u1265 \u1240\u1295',                  /* coming soon (Amharic) */
    sign: '\u12ED\u130D\u1261'                                      /* sign in (Amharic) */
  };
  var COMPANIES = ['Delivery', 'Ride', 'Pay', 'Taxi', 'Gebeya', 'Madeya'];

  var CSS = [
    '#etel-soon{--g1:#fff1bf;--g2:#e6c26a;--g3:#c9a24a;--g4:#8a6a1f;--b1:#030814;--b2:#0a1a3d;--b3:#1b4aa8;--b4:#4d86ff;--mx:0;--my:0;',
    'position:fixed;inset:0;z-index:2147483647;overflow:hidden;color:#f6ebcb;background:radial-gradient(120% 90% at 50% 20%,#0d2250 0%,#06122b 45%,#02050f 100%);',
    "font-family:system-ui,-apple-system,'Segoe UI',Roboto,'Noto Sans Ethiopic','Nyala',sans-serif;-webkit-font-smoothing:antialiased;display:block}",
    '#etel-soon *{box-sizing:border-box}',
    'html.etel-soon-on,html.etel-soon-on body{overflow:hidden!important}',
    '#etel-soon .es-l{position:absolute;inset:0;pointer-events:none}',
    /* aurora */
    '#etel-soon .es-aur{filter:blur(70px);opacity:.9;transform:translate3d(calc(var(--mx)*-18px),calc(var(--my)*-12px),0)}',
    '#etel-soon .es-aur i{position:absolute;border-radius:50%;mix-blend-mode:screen;animation:es-drift 22s ease-in-out infinite alternate}',
    '#etel-soon .es-aur i:nth-child(1){width:58vmax;height:58vmax;left:-14vmax;top:-18vmax;background:radial-gradient(circle,rgba(61,123,255,.55),transparent 68%)}',
    '#etel-soon .es-aur i:nth-child(2){width:50vmax;height:50vmax;right:-16vmax;top:6vmax;background:radial-gradient(circle,rgba(230,194,106,.42),transparent 66%);animation-duration:28s;animation-delay:-8s}',
    '#etel-soon .es-aur i:nth-child(3){width:46vmax;height:46vmax;left:18vmax;bottom:-26vmax;background:radial-gradient(circle,rgba(27,74,168,.7),transparent 70%);animation-duration:25s;animation-delay:-14s}',
    '@keyframes es-drift{0%{transform:translate3d(0,0,0) scale(1)}50%{transform:translate3d(5vmax,3vmax,0) scale(1.12)}100%{transform:translate3d(-4vmax,5vmax,0) scale(.96)}}',
    /* rays */
    '#etel-soon .es-rays{display:flex;align-items:center;justify-content:center;opacity:.55;-webkit-mask-image:radial-gradient(circle at 50% 46%,#000 0,transparent 62%);mask-image:radial-gradient(circle at 50% 46%,#000 0,transparent 62%)}',
    '#etel-soon .es-rays i{width:170vmax;height:170vmax;flex:none;background:repeating-conic-gradient(from 0deg,rgba(255,226,140,.0) 0 7deg,rgba(255,226,140,.20) 8.5deg,rgba(255,226,140,0) 10deg);animation:es-spin 90s linear infinite}',
    '@keyframes es-spin{to{transform:rotate(360deg)}}',
    /* gold floor grid */
    '#etel-soon .es-floor{top:55%;perspective:520px;overflow:hidden;opacity:.55;-webkit-mask-image:linear-gradient(#0000,#000 40%,#000);mask-image:linear-gradient(#0000,#000 40%,#000)}',
    '#etel-soon .es-floor i{position:absolute;left:-50%;right:-50%;top:0;height:200%;transform:rotateX(68deg);transform-origin:50% 0;',
    'background-image:linear-gradient(rgba(230,194,106,.55) 1px,transparent 1px),linear-gradient(90deg,rgba(230,194,106,.35) 1px,transparent 1px);background-size:64px 64px;animation:es-floor 6s linear infinite}',
    '@keyframes es-floor{to{background-position:0 64px,0 0}}',
    '#etel-soon canvas.es-fx{width:100%;height:100%}',
    '#etel-soon .es-vig{background:radial-gradient(ellipse at center,transparent 38%,rgba(1,3,10,.82) 100%)}',
    "#etel-soon .es-grain{opacity:.07;mix-blend-mode:overlay;background-image:url(\"data:image/svg+xml;utf8,<svg xmlns='http://www.w3.org/2000/svg' width='160' height='160'><filter id='n'><feTurbulence type='fractalNoise' baseFrequency='.9' numOctaves='2' stitchTiles='stitch'/></filter><rect width='100%' height='100%' filter='url(%23n)'/></svg>\");animation:es-grain 1.2s steps(6) infinite}",
    '@keyframes es-grain{0%{transform:translate(0,0)}25%{transform:translate(-3%,2%)}50%{transform:translate(2%,-3%)}75%{transform:translate(-2%,-1%)}100%{transform:translate(3%,3%)}}',
    /* stage */
    '#etel-soon .es-stage{position:relative;z-index:3;height:100%;display:flex;flex-direction:column;align-items:center;justify-content:center;text-align:center;padding:clamp(28px,6vh,72px) 20px;gap:clamp(10px,1.8vh,22px)}',
    '#etel-soon .es-emb{position:relative;width:clamp(150px,24vmin,300px);aspect-ratio:1;transform:translate3d(calc(var(--mx)*10px),calc(var(--my)*8px),0);animation:es-in 1.6s .5s cubic-bezier(.2,.8,.2,1) both,es-float 7s 2.2s ease-in-out infinite}',
    '#etel-soon .es-emb:before{content:"";position:absolute;inset:-34%;border-radius:50%;background:radial-gradient(circle,rgba(255,214,120,.55),rgba(61,123,255,.25) 45%,transparent 70%);filter:blur(16px);animation:es-pulse 4.5s ease-in-out infinite}',
    '#etel-soon .es-emb img{position:absolute;inset:7%;width:86%;height:86%;border-radius:50%;object-fit:cover;box-shadow:0 0 0 2px rgba(230,194,106,.85),0 0 40px rgba(230,194,106,.45),0 18px 60px rgba(0,0,0,.6)}',
    '#etel-soon .es-ring{position:absolute;inset:0;animation:es-spin 38s linear infinite}',
    '#etel-soon .es-ring.r2{inset:-9%;animation-duration:64s;animation-direction:reverse;opacity:.85}',
    '#etel-soon .es-ring svg{width:100%;height:100%;display:block;overflow:visible}',
    '#etel-soon .es-bead{position:absolute;left:50%;top:-1.5%;width:7%;height:7%;margin-left:-3.5%;border-radius:50%;background:radial-gradient(circle at 35% 30%,#fff7d6,#e6c26a 55%,#8a6a1f);box-shadow:0 0 16px 4px rgba(255,214,120,.75)}',
    '#etel-soon .es-eye{font-size:clamp(11px,1.5vmin,17px);letter-spacing:.46em;text-transform:uppercase;color:var(--g2);opacity:0;animation:es-up 1.2s 1.1s ease both;margin-top:clamp(6px,1.6vh,18px)}',
    '#etel-soon .es-eye b{font-weight:600;color:#cfe0ff}',
    '#etel-soon h1.es-t{margin:0;font-weight:700;line-height:1.02;font-family:"Cormorant Garamond","Playfair Display",Didot,"Bodoni 72",Georgia,"Times New Roman",serif;font-size:clamp(40px,9.4vmin,150px);letter-spacing:.14em;padding-left:.14em;text-transform:uppercase;',
    'background:linear-gradient(100deg,#8a6a1f 0%,#e6c26a 18%,#fff6cf 32%,#e6c26a 46%,#b58a2d 62%,#fff1bf 78%,#c9a24a 100%);background-size:240% 100%;-webkit-background-clip:text;background-clip:text;color:transparent;-webkit-text-fill-color:transparent;',
    'filter:drop-shadow(0 6px 26px rgba(230,194,106,.35));animation:es-track 2.2s 1.2s cubic-bezier(.2,.8,.2,1) both,es-shine 6s 3.4s ease-in-out infinite}',
    '@keyframes es-track{0%{opacity:0;letter-spacing:.7em;filter:blur(14px) drop-shadow(0 0 0 transparent)}100%{opacity:1;letter-spacing:.14em;filter:blur(0) drop-shadow(0 6px 26px rgba(230,194,106,.35))}}',
    '@keyframes es-shine{0%,18%{background-position:100% 0}60%,100%{background-position:0 0}}',
    '#etel-soon .es-am{margin:0;font-size:clamp(18px,3.2vmin,40px);letter-spacing:.12em;color:#cfe0ff;opacity:0;animation:es-up 1.2s 1.9s ease both}',
    '#etel-soon .es-div{display:flex;align-items:center;gap:14px;width:min(420px,70vw);opacity:0;animation:es-up 1.2s 2.1s ease both}',
    '#etel-soon .es-div i{flex:1;height:1px;background:linear-gradient(90deg,transparent,var(--g3),transparent)}',
    '#etel-soon .es-div s{width:9px;height:9px;transform:rotate(45deg);background:var(--g2);box-shadow:0 0 14px 3px rgba(230,194,106,.7)}',
    '#etel-soon .es-msg{margin:0;max-width:34em;font-size:clamp(15px,2.2vmin,26px);line-height:1.6;color:#efe3c0;opacity:0;animation:es-up 1.2s 2.3s ease both;text-shadow:0 2px 18px rgba(0,0,0,.6)}',
    '#etel-soon .es-chips{display:flex;flex-wrap:wrap;justify-content:center;gap:10px;margin:4px 0 0;padding:0;list-style:none;opacity:0;animation:es-up 1.2s 2.6s ease both}',
    '#etel-soon .es-chips li{padding:7px 16px;border-radius:999px;font-size:clamp(11px,1.5vmin,16px);letter-spacing:.14em;text-transform:uppercase;color:#e9d9a3;border:1px solid rgba(230,194,106,.38);background:linear-gradient(180deg,rgba(27,74,168,.35),rgba(6,18,43,.55));backdrop-filter:blur(6px);-webkit-backdrop-filter:blur(6px);box-shadow:inset 0 1px 0 rgba(255,241,191,.18)}',
    '#etel-soon a.es-btn{position:relative;overflow:hidden;display:inline-flex;align-items:center;gap:10px;margin-top:clamp(6px,1.6vh,20px);padding:15px 38px;border-radius:999px;text-decoration:none;font-weight:700;letter-spacing:.12em;text-transform:uppercase;font-size:clamp(12px,1.7vmin,18px);color:#241705;',
    'background:linear-gradient(180deg,#fff1bf,#e6c26a 45%,#b58a2d);box-shadow:0 0 0 1px rgba(255,241,191,.6) inset,0 10px 34px rgba(230,194,106,.38),0 0 60px rgba(61,123,255,.25);opacity:0;animation:es-up 1.2s 2.9s ease both;transition:transform .25s ease,box-shadow .25s ease}',
    '#etel-soon a.es-btn:hover,#etel-soon a.es-btn:focus-visible{transform:translateY(-2px) scale(1.03);box-shadow:0 0 0 1px #fff1bf inset,0 14px 44px rgba(230,194,106,.55),0 0 80px rgba(61,123,255,.4);outline:none}',
    '#etel-soon a.es-btn:after{content:"";position:absolute;top:0;left:-70%;width:45%;height:100%;background:linear-gradient(100deg,transparent,rgba(255,255,255,.7),transparent);transform:skewX(-20deg);animation:es-sweep 4.5s 4s ease-in-out infinite}',
    '@keyframes es-sweep{0%,60%{left:-70%}100%{left:130%}}',
    '#etel-soon .es-foot{position:absolute;z-index:3;left:0;right:0;bottom:clamp(34px,7vh,70px);text-align:center;font-size:clamp(10px,1.3vmin,14px);letter-spacing:.3em;text-transform:uppercase;color:rgba(230,194,106,.6);opacity:0;animation:es-up 1.2s 3.2s ease both}',
    '@keyframes es-up{0%{opacity:0;transform:translate3d(0,22px,0)}100%{opacity:1;transform:none}}',
    '@keyframes es-in{0%{opacity:0;transform:scale(.7) translate3d(0,24px,0);filter:blur(10px)}100%{opacity:1;transform:none;filter:none}}',
    '@keyframes es-float{0%,100%{translate:0 0}50%{translate:0 -10px}}',
    '@keyframes es-pulse{0%,100%{opacity:.75;transform:scale(1)}50%{opacity:1;transform:scale(1.08)}}',
    /* letterbox curtain */
    '#etel-soon .es-bar{position:absolute;left:0;right:0;z-index:5;background:#000;height:50.5%;pointer-events:none;animation:es-bar 2s .15s cubic-bezier(.77,0,.18,1) forwards}',
    '#etel-soon .es-bar.t{top:0;border-bottom:1px solid rgba(230,194,106,.55)}',
    '#etel-soon .es-bar.b{bottom:0;border-top:1px solid rgba(230,194,106,.55)}',
    '@keyframes es-bar{to{height:clamp(26px,6vh,68px)}}',
    '@media (max-width:560px){#etel-soon .es-eye{letter-spacing:.3em}#etel-soon .es-chips li{padding:6px 12px}#etel-soon h1.es-t{letter-spacing:.08em}}',
    '@media (prefers-reduced-motion:reduce){#etel-soon *,#etel-soon *:before,#etel-soon *:after{animation:none!important;transition:none!important;opacity:1!important;transform:none!important;filter:none!important}',
    '#etel-soon .es-bar{height:clamp(26px,6vh,68px)!important}#etel-soon .es-floor,#etel-soon canvas.es-fx{display:none}#etel-soon h1.es-t{background-position:30% 0}}'
  ].join('\n');

  function el(tag, cls, text) { var e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; }

  function ringSvg(ticks, r, w) {
    var NS = 'http://www.w3.org/2000/svg', s = document.createElementNS(NS, 'svg');
    s.setAttribute('viewBox', '0 0 200 200'); s.setAttribute('aria-hidden', 'true');
    var d = document.createElementNS(NS, 'defs'), g = document.createElementNS(NS, 'linearGradient');
    g.setAttribute('id', 'esg' + ticks); g.setAttribute('x1', '0'); g.setAttribute('y1', '0'); g.setAttribute('x2', '1'); g.setAttribute('y2', '1');
    [['0', '#fff1bf'], ['.5', '#c9a24a'], ['1', '#8a6a1f']].forEach(function (p) { var st = document.createElementNS(NS, 'stop'); st.setAttribute('offset', p[0]); st.setAttribute('stop-color', p[1]); g.appendChild(st); });
    d.appendChild(g); s.appendChild(d);
    var c = document.createElementNS(NS, 'circle'); c.setAttribute('cx', 100); c.setAttribute('cy', 100); c.setAttribute('r', r); c.setAttribute('fill', 'none'); c.setAttribute('stroke', 'url(#esg' + ticks + ')'); c.setAttribute('stroke-width', w); s.appendChild(c);
    for (var i = 0; i < ticks; i++) {
      var a = (i / ticks) * Math.PI * 2, long = i % 6 === 0, r1 = r + 3, r2 = r + (long ? 9 : 5);
      var l = document.createElementNS(NS, 'line');
      l.setAttribute('x1', 100 + Math.cos(a) * r1); l.setAttribute('y1', 100 + Math.sin(a) * r1); l.setAttribute('x2', 100 + Math.cos(a) * r2); l.setAttribute('y2', 100 + Math.sin(a) * r2);
      l.setAttribute('stroke', long ? '#fff1bf' : '#c9a24a'); l.setAttribute('stroke-width', long ? 1.4 : .8); l.setAttribute('opacity', long ? .95 : .6); s.appendChild(l);
    }
    return s;
  }

  function dust(cv, root) {
    var ctx = cv.getContext && cv.getContext('2d'); if (!ctx) return;
    var dpr = Math.min(window.devicePixelRatio || 1, 2), W = 0, H = 0, P = [], raf = 0, alive = true;
    function size() { W = root.clientWidth; H = root.clientHeight; cv.width = W * dpr; cv.height = H * dpr; ctx.setTransform(dpr, 0, 0, dpr, 0, 0); }
    function make(init) {
      var big = Math.random() < .12;
      return { x: Math.random() * W, y: init ? Math.random() * H : H + 20, r: big ? 1.6 + Math.random() * 2.2 : .5 + Math.random() * 1.2, v: .15 + Math.random() * .5, d: (Math.random() - .5) * .25, t: Math.random() * 6.28, s: .6 + Math.random() * 1.4, blue: Math.random() < .28 };
    }
    size();
    var n = Math.round(Math.min(110, Math.max(36, (W * H) / 18000)));
    for (var i = 0; i < n; i++) P.push(make(true));
    function frame() {
      if (!alive) return;
      ctx.clearRect(0, 0, W, H); ctx.globalCompositeOperation = 'lighter';
      for (var i = 0; i < P.length; i++) {
        var p = P[i]; p.y -= p.v; p.x += p.d + Math.sin(p.t) * .12; p.t += .02 * p.s;
        if (p.y < -20) P[i] = make(false);
        var a = .35 + .65 * Math.abs(Math.sin(p.t * 1.3)), rr = p.r * 5;
        var g = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, rr);
        g.addColorStop(0, (p.blue ? 'rgba(160,200,255,' : 'rgba(255,230,150,') + (a * .9) + ')'); g.addColorStop(1, 'rgba(255,220,120,0)');
        ctx.fillStyle = g; ctx.beginPath(); ctx.arc(p.x, p.y, rr, 0, 6.2832); ctx.fill();
      }
      raf = requestAnimationFrame(frame);
    }
    window.addEventListener('resize', size);
    document.addEventListener('visibilitychange', function () { if (document.hidden) { cancelAnimationFrame(raf); } else { raf = requestAnimationFrame(frame); } });
    raf = requestAnimationFrame(frame);
    return function stop() { alive = false; cancelAnimationFrame(raf); };
  }

  function show(d) {
    d = d || {};
    if (document.getElementById('etel-soon')) return;
    var am = d.lang === 'am';
    var msg = (am && d.message_am) ? d.message_am : (d.message_en || 'Etel Group is getting ready.');
    var css = el('style'); css.id = 'etel-soon-css'; css.textContent = CSS; (document.head || document.documentElement).appendChild(css);

    var root = el('div'); root.id = 'etel-soon'; root.setAttribute('role', 'alertdialog'); root.setAttribute('aria-modal', 'true'); root.setAttribute('aria-label', 'Etel Group - coming soon'); root.setAttribute('data-no-i18n', '1');
    var aur = el('div', 'es-l es-aur'); aur.appendChild(el('i')); aur.appendChild(el('i')); aur.appendChild(el('i'));
    var rays = el('div', 'es-l es-rays'); rays.appendChild(el('i'));
    var floor = el('div', 'es-l es-floor'); floor.appendChild(el('i'));
    var cv = el('canvas', 'es-l es-fx'); cv.setAttribute('aria-hidden', 'true');
    root.appendChild(aur); root.appendChild(rays); root.appendChild(floor); root.appendChild(cv);
    root.appendChild(el('div', 'es-l es-vig')); root.appendChild(el('div', 'es-l es-grain'));

    var st = el('main', 'es-stage');
    var emb = el('div', 'es-emb');
    var r1 = el('div', 'es-ring'); r1.appendChild(ringSvg(72, 92, 1.6)); r1.appendChild(el('span', 'es-bead'));
    var r2 = el('div', 'es-ring r2'); r2.appendChild(ringSvg(48, 94, .8)); var b2 = el('span', 'es-bead'); b2.style.top = 'auto'; b2.style.bottom = '-1.5%'; b2.style.width = b2.style.height = '5%'; r2.appendChild(b2);
    var img = el('img'); img.alt = 'Etel Group'; img.decoding = 'async'; img.src = '/EtelGroup/icons/icon-512.png';
    emb.appendChild(r2); emb.appendChild(img); emb.appendChild(r1);
    st.appendChild(emb);
    var eye = el('div', 'es-eye'); eye.appendChild(document.createTextNode('Etel Group \u00B7 ')); eye.appendChild(el('b', '', AM.group)); st.appendChild(eye);
    st.appendChild(el('h1', 'es-t', 'Coming Soon'));
    st.appendChild(el('p', 'es-am', AM.soon));
    var dv = el('div', 'es-div'); dv.appendChild(el('i')); dv.appendChild(el('s')); dv.appendChild(el('i')); st.appendChild(dv);
    st.appendChild(el('p', 'es-msg', msg));
    var ul = el('ul', 'es-chips'); COMPANIES.forEach(function (c) { ul.appendChild(el('li', '', c)); }); st.appendChild(ul);
    var a = el('a', 'es-btn', am ? AM.sign : 'Member sign in'); a.href = '/EtelId/login/'; st.appendChild(a);
    root.appendChild(st);
    root.appendChild(el('div', 'es-foot', 'Hawassa \u00B7 Ethiopia'));
    root.appendChild(el('div', 'es-bar t')); root.appendChild(el('div', 'es-bar b'));

    document.documentElement.classList.add('etel-soon-on');
    (document.body || document.documentElement).appendChild(root);

    var still = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (!still) {
      dust(cv, root);
      var tick = 0;
      root.addEventListener('pointermove', function (e) {
        if (tick) return; tick = requestAnimationFrame(function () {
          tick = 0; root.style.setProperty('--mx', ((e.clientX / root.clientWidth) * 2 - 1).toFixed(3)); root.style.setProperty('--my', ((e.clientY / root.clientHeight) * 2 - 1).toFixed(3));
        });
      });
    }
    root.addEventListener('keydown', function (e) { if (e.key === 'Tab') { e.preventDefault(); a.focus(); } });
    setTimeout(function () { try { a.focus({ preventScroll: true }); } catch (x) { /* none */ } }, 3200);
  }

  window.EtelSoonUI = { show: show };
})();
