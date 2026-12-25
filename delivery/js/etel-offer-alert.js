/* ETEL Offers pop-up (Ride and Driver apps; additive script, no bundle release).
   A clear pop-up card at the top of the screen when a price offer arrives: the NEW OFFER label, the price in big numbers, who and where, a countdown line,
   ONE gold button (View ...) and a quiet "Later". A short two-note chime and a vibration help when the phone is in a pocket; when the page is in the
   background and the phone allows notifications, a system notification says the same and opens the app on tap.
   Several offers wait in a queue ("+2 more"). The same offer is shown once (remembered for this session). The page scripts call it:
       EtelOfferAlert.show({ key, title: [pieces], price: 'ETB 320', lines: [[pieces], ...], ttl: 60, view: 'View offer', onView: fn, more: 0 })
       EtelOfferAlert.close(key)
   A piece is a word the app translates, or { n: 'text' } for a name or a number that is shown as it is. No inline handlers; texts go through esc. */
(function () {
  'use strict';
  if (window.EtelOfferAlert) return;
  var T = { en: { later: 'Later', more: 'more', newoffer: 'New offer', close: 'Close' },
    am: { later: '\u1260\u128b\u120b', more: '\u1270\u1328\u121b\u122a', newoffer: '\u12a0\u12f2\u1235 \u1245\u1293\u123d', close: '\u12dd\u130b' } };
  var Q = [], cur = null, timer = 0, root = null, ctx = null, seen = {}, SEEN = 'etel_eoa_seen';
  try { seen = JSON.parse(sessionStorage.getItem(SEEN) || '{}') || {}; } catch (e) { seen = {}; }
  function lang() { try { return localStorage.getItem('etel_lang') === 'am' ? 'am' : 'en'; } catch (e) { return 'en'; } }
  function tx(k) { var l = T[lang()] || T.en; return l[k] == null ? T.en[k] : l[k]; }
  function esc(s) { return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'); }
  function pcs(a) { return (a || []).map(function (p) { return (p && typeof p === 'object') ? '<span data-no-i18n>' + esc(p.n) + '</span>' : '<span>' + esc(p) + '</span>'; }).join(' '); }
  function plain(a) { return (a || []).map(function (p) { return (p && typeof p === 'object') ? p.n : p; }).join(' '); }
  function remember(k) { seen[k] = 1; var ks = Object.keys(seen); if (ks.length > 60) delete seen[ks[0]]; try { sessionStorage.setItem(SEEN, JSON.stringify(seen)); } catch (e) { /* kept in memory */ } }
  function theme() {
    var h = document.documentElement.getAttribute('data-etel-theme'); if (h === 'light' || h === 'dark') return h;
    if (document.body && document.body.classList.contains('light-mode')) return 'light';
    return /\/driver\//.test(location.pathname) ? 'dark' : 'light';
  }
  function chime() {
    try {
      var A = window.AudioContext || window.webkitAudioContext; if (!A) return;
      ctx = ctx || new A(); if (ctx.state === 'suspended') ctx.resume();
      [880, 1175].forEach(function (f, i) {
        var o = ctx.createOscillator(), g = ctx.createGain(), t = ctx.currentTime + i * 0.18;
        o.type = 'sine'; o.frequency.value = f; g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.25, t + 0.02); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.16);
        o.connect(g); g.connect(ctx.destination); o.start(t); o.stop(t + 0.18);
      });
    } catch (e) { /* no sound is fine */ }
  }
  function sysNote(o) {
    try {
      if (!document.hidden || !('Notification' in window) || Notification.permission !== 'granted') return;
      var n = new Notification(plain(o.title), { body: (o.price ? o.price + '. ' : '') + (o.lines || []).map(plain).join('. '), tag: 'etel-offer-' + o.key });
      n.onclick = function () { try { window.focus(); n.close(); } catch (e) { /* gone */ } finish('view'); };
    } catch (e) { /* the pop-up is still there */ }
  }
  function host() {
    if (root && document.body.contains(root)) return root;
    root = document.createElement('div'); root.id = 'eoa'; root.className = 'eoa'; root.setAttribute('role', 'region'); root.setAttribute('aria-live', 'assertive');
    document.body.appendChild(root); return root;
  }
  function draw() {
    var o = cur, h = host(); if (!o) { h.innerHTML = ''; return; }
    var more = Q.length;
    h.innerHTML = '<div class="eoa-card" data-th="' + theme() + '" role="alertdialog" aria-labelledby="eoa-t" aria-describedby="eoa-d" tabindex="-1">' +
      '<div class="eoa-top"><span class="eoa-ico"><svg aria-hidden="true" width="20" height="20"><use href="../img/etel-icons.svg#i-tag"/></svg></span><span class="eoa-k">' + esc(tx('newoffer')) + '</span>' +
      (more ? '<span class="eoa-more"><span data-no-i18n>+' + more + '</span> <span>' + esc(tx('more')) + '</span></span>' : '') + '</div>' +
      (o.price ? '<div class="eoa-price" data-no-i18n>' + esc(o.price) + '</div>' : '') +
      '<h2 class="eoa-t" id="eoa-t">' + pcs(o.title) + '</h2>' +
      '<div class="eoa-d" id="eoa-d">' + (o.lines || []).map(function (l) { return '<p>' + pcs(l) + '</p>'; }).join('') + '</div>' +
      '<div class="eoa-bar" aria-hidden="true"><i></i></div>' +
      '<div class="eoa-row"><button type="button" class="eoa-view" data-eoa="view">' + esc(o.view || 'View') + '</button><button type="button" class="eoa-later" data-eoa="later">' + esc(tx('later')) + '</button></div></div>';
    var bar = h.querySelector('.eoa-bar i'); if (bar) bar.style.animationDuration = (o.ttl || 60) + 's';
    var a = document.activeElement, typing = a && /^(INPUT|TEXTAREA|SELECT)$/.test(a.tagName);
    if (!typing) { var b = h.querySelector('.eoa-view'); if (b) { try { b.focus({ preventScroll: true }); } catch (e) { b.focus(); } } }
  }
  function next() {
    if (cur || !Q.length) return;
    cur = Q.shift(); draw(); chime(); try { if (navigator.vibrate) navigator.vibrate([200, 100, 200]); } catch (e) { /* no vibration */ }
    sysNote(cur); window.clearTimeout(timer); timer = window.setTimeout(function () { finish('time'); }, (cur.ttl || 60) * 1000);
  }
  function finish(why) {
    var o = cur; if (!o) return; window.clearTimeout(timer); cur = null; draw();
    if (why === 'view' && typeof o.onView === 'function') { try { o.onView(); } catch (e) { /* the app keeps working */ } }
    window.setTimeout(next, 250);
  }
  window.EtelOfferAlert = {
    show: function (o) {
      if (!o || !o.key || !document.body) return false;
      var k = String(o.key); if (seen[k]) return false; remember(k); o.key = k;
      if (cur && cur.key === k) return false;
      Q.push(o); next(); if (cur && cur !== o) draw(); return true;
    },
    close: function (key) {
      key = String(key); Q = Q.filter(function (x) { return x.key !== key; });
      if (cur && cur.key === key) finish('gone'); else if (cur) draw();
    },
    open: function () { return !!cur; }
  };
  document.addEventListener('click', function (e) {
    var b = e.target && e.target.closest ? e.target.closest('[data-eoa]') : null; if (!b) return;
    finish(b.getAttribute('data-eoa') === 'view' ? 'view' : 'later');
  });
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && cur) { e.stopPropagation(); finish('later'); } });
  window.addEventListener('etel:lang', function () { if (cur) draw(); });
})();
