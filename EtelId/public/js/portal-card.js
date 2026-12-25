/* Etel-ID Home / My card views, card flip and "Save to phone" (card picture). */
(function () {
  'use strict';
  var root = document.documentElement;
  function tabs(view) {
    var a = document.querySelectorAll('.eid-home-tabs a');
    for (var i = 0; i < a.length; i++) a[i].classList.toggle('on', a[i].getAttribute('data-view') === view);
  }
  var HASH = { card: '#card', security: '#security', profile: '#profile', apps: '#apps', emergency: '#emergency', lost: '#lost' };
  window.eidView = function (view, anchor) {
    root.setAttribute('data-eid-view', view);
    tabs(view);
    var h = HASH[view] || '';
    if (h) { if (location.hash !== h) history.replaceState(null, '', location.pathname + location.search + h); }
    else if (location.hash === '#card' || location.hash === '#security' || location.hash === '#profile' || location.hash === '#apps' || location.hash === '#emergency' || location.hash === '#lost') history.replaceState(null, '', location.pathname + location.search);
    var el = anchor ? document.getElementById(anchor) : null;
    if (el) el.scrollIntoView(); else window.scrollTo(0, 0);
    return false;
  };
  function fromHash() { return location.hash === '#card' ? 'card' : (location.hash === '#security' ? 'security' : (location.hash === '#profile' ? 'profile' : (location.hash === '#apps' ? 'apps' : (location.hash === '#emergency' ? 'emergency' : (location.hash === '#lost' ? 'lost' : 'home'))))); }
  window.addEventListener('hashchange', function () { window.eidView(fromHash()); });
  if (fromHash() !== 'home') window.eidView(fromHash()); else tabs('home');

  /* Open "More tools" and scroll to one of its parts (until those parts move into the new pages). */
  window.eidOpenMore = function (id) {
    window.eidView('home');
    var m = document.getElementById('eid-more'); if (m) m.open = true;
    var e = document.getElementById(id); if (e) e.scrollIntoView();
  };

  var calm = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  window.eidFlip = function () {
    var f = document.getElementById('eid-flip'); if (!f) return;
    var back = f.getAttribute('data-side') !== 'back';
    f.setAttribute('data-side', back ? 'back' : 'front');
    var l = document.getElementById('eid-flip-lbl'); if (l) l.textContent = back ? 'Front side' : 'Back side';
    if (calm) f.style.transition = 'none';
  };
  document.addEventListener('keydown', function (e) {
    var f = document.getElementById('eid-flip');
    if (f && document.activeElement === f && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); window.eidFlip(); }
  });

  /* Save to phone: draws the front of the card on a canvas and downloads a PNG. Nothing leaves the page. */
  function load(src) {
    return new Promise(function (ok, no) { var i = new Image(); i.onload = function () { ok(i); }; i.onerror = no; i.src = src; });
  }
  function rr(c, x, y, w, h, r) { c.beginPath(); c.moveTo(x + r, y); c.arcTo(x + w, y, x + w, y + h, r); c.arcTo(x + w, y + h, x, y + h, r); c.arcTo(x, y + h, x, y, r); c.arcTo(x, y, x + w, y, r); c.closePath(); }
  function cover(c, img, x, y, w, h) {
    var s = Math.max(w / img.width, h / img.height), iw = w / s, ih = h / s;
    c.drawImage(img, (img.width - iw) / 2, (img.height - ih) / 2, iw, ih, x, y, w, h);
  }
  function say(m) { var n = document.getElementById('eid-save-msg'); if (n) n.textContent = m || ''; }
  window.eidSaveCard = function () {
    var card = document.querySelector('#eid-mycard .eid-card-front') || document.querySelector('.eid-card-front');
    if (!card) return;
    say('');
    var q = function (s) { var e = card.querySelector(s); return e ? e.textContent.trim() : ''; };
    var img = function (s) { var e = card.querySelector(s); return e ? e.getAttribute('src') : ''; };
    var coin = img('.eid-card-wm'), photo = img('.eid-card-photo img'), qr = img('.eid-card-qr img');
    var guil = coin.replace(/public\/images\/[^?]*(\?.*)?$/, 'public/images/card-guilloche.svg');
    var fontsReady = document.fonts && document.fonts.ready ? document.fonts.ready : Promise.resolve();
    Promise.all([fontsReady, load(coin), load(guil), photo ? load(photo) : Promise.resolve(null), qr ? load(qr) : Promise.resolve(null)]).then(function (r) {
      var S = 4, W = 358 * S, H = 226 * S, cv = document.createElement('canvas'); cv.width = W; cv.height = H;
      var c = cv.getContext('2d'); c.scale(S, S);
      var font = "'Outfit','Noto Sans Ethiopic',sans-serif";
      c.save(); rr(c, 0, 0, 358, 226, 20); c.clip(); c.fillStyle = '#061230'; c.fillRect(0, 0, 358, 226);
      c.drawImage(r[2], 0, 0, 358, 226);
      c.globalAlpha = 0.12; c.save(); c.beginPath(); c.arc(358 * 0.52 + 104, 226 * 0.08 + 104, 104, 0, 7); c.clip(); c.drawImage(r[1], 358 * 0.52, 226 * 0.08, 208, 208); c.restore(); c.globalAlpha = 1;
      var hg = c.createLinearGradient(0, 0, 0, 226); hg.addColorStop(0, 'rgba(255,120,200,0)'); hg.addColorStop(0.2, 'rgba(255,120,200,.35)'); hg.addColorStop(0.45, 'rgba(120,220,255,.4)'); hg.addColorStop(0.7, 'rgba(246,194,43,.45)'); hg.addColorStop(0.9, 'rgba(160,255,190,.3)'); hg.addColorStop(1, 'rgba(255,255,255,0)');
      c.globalAlpha = 0.55; c.fillStyle = hg; c.fillRect(358 * 0.688, 0, 358 * 0.072, 226); c.globalAlpha = 1;
      ['#078930', '#FCDD09', '#DA121A'].forEach(function (col, i) { c.fillStyle = col; c.fillRect(i * 358 / 3, 0, 358 / 3 + 1, 4); });
      c.save(); c.beginPath(); c.arc(31, 29, 15, 0, 7); c.clip(); c.drawImage(r[1], 16, 14, 30, 30); c.restore();
      c.fillStyle = '#fff'; c.font = '700 14px ' + font; c.fillText('ETEL-ID', 54, 26);
      c.fillStyle = '#C9D0E0'; c.font = '400 13px ' + font; c.fillText(q('.eid-card-hd span'), 54, 41);
      c.fillStyle = '#D9A93A'; rr(c, 302, 16, 40, 30, 7); c.fill(); c.strokeStyle = '#9C7417'; c.lineWidth = 1; rr(c, 302.5, 16.5, 39, 29, 7); c.stroke();
      c.beginPath(); c.moveTo(308, 31); c.lineTo(336, 31); c.moveTo(308, 25); c.lineTo(336, 25); c.moveTo(308, 37); c.lineTo(336, 37); c.moveTo(322, 21); c.lineTo(322, 41); c.stroke();
      c.save(); rr(c, 16, 60, 78, 98, 12); c.clip(); if (r[3]) cover(c, r[3], 16, 60, 78, 98); else { c.fillStyle = '#0B1C45'; c.fillRect(16, 60, 78, 98); c.fillStyle = '#F6C22B'; c.font = '700 24px ' + font; c.textAlign = 'center'; c.fillText(q('.eid-card-init'), 55, 116); c.textAlign = 'left'; } c.restore();
      c.strokeStyle = '#F6C22B'; c.lineWidth = 2; rr(c, 17, 61, 76, 96, 11); c.stroke();
      c.fillStyle = '#A9B4CF'; c.font = '400 13px ' + font; c.fillText('Name', 107.4, 75);
      c.fillStyle = '#fff'; c.font = '700 20px ' + font; c.fillText(q('.eid-card-nm b'), 107.4, 98, 150);
      var am = q('.eid-card-am'); if (am) { c.fillStyle = '#E3E7EF'; c.font = '400 16px ' + font; c.fillText(am, 107.4, 118, 150); }
      c.fillStyle = '#F6C22B'; c.font = '700 16px ' + font; c.fillText(q('.eid-card-eid'), 107.4, am ? 142 : 124, 150);
      var okT = q('.eid-card-ok'), x = 16;
      if (okT) { c.fillStyle = 'rgba(76,199,150,.18)'; rr(c, x, 195, 78, 20, 10); c.fill(); c.fillStyle = '#5BD6A2'; c.font = '700 13px ' + font; c.fillText(okT, x + 24, 209); c.strokeStyle = '#5BD6A2'; c.lineWidth = 1.6; c.beginPath(); c.moveTo(x + 8, 205); c.lineTo(x + 12, 209); c.lineTo(x + 18, 200); c.stroke(); x += 88; }
      var vt = card.querySelector('.eid-card-ft > span:last-child'); if (vt && vt !== card.querySelector('.eid-card-ok')) { c.fillStyle = '#C9D0E0'; c.font = '400 13px ' + font; c.fillText(vt.textContent.trim(), x, 209); }
      if (r[4]) { c.fillStyle = '#fff'; rr(c, 280, 150, 62, 62, 8); c.fill(); c.drawImage(r[4], 283, 153, 56, 56); c.fillStyle = '#F6C22B'; rr(c, 304, 174, 14, 14, 2); c.fill(); c.fillStyle = '#061230'; c.font = '700 11px ' + font; c.textAlign = 'center'; c.fillText('E', 311, 185); c.textAlign = 'left'; }
      c.restore();
      cv.toBlob(function (b) {
        if (!b) { say('Could not make the picture here. Use Print card and choose Save as PDF.'); return; }
        var a = document.createElement('a'); a.href = URL.createObjectURL(b); a.download = 'etel-id-card.png';
        document.body.appendChild(a); a.click(); document.body.removeChild(a);
        setTimeout(function () { URL.revokeObjectURL(a.href); }, 4000);
        say('Card picture saved.');
      }, 'image/png');
    }).catch(function () { say('Could not make the picture here. Use Print card and choose Save as PDF.'); });
  };
})();
