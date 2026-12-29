/* ETEL Ride and Driver: small vehicle pictures. The apps ask for img/vehicles/<type>.png (also from inside the release bundle); this serves the
   256 px WebP in img/vehicles/app/ instead, and goes back to the PNG if the WebP cannot be loaded. Load it in <head>, before anything draws.
   Only these two pages load it: the admin and the other apps keep the PNG files. */
(function () {
  'use strict';
  if (window.__etelAppPics) return; window.__etelAppPics = true;
  var BIG = /(^|\/)img\/vehicles\/([a-z_]+)\.png(\?[^"']*)?$/;
  var proto = window.HTMLImageElement && HTMLImageElement.prototype, d = proto && Object.getOwnPropertyDescriptor(proto, 'src');
  if (!d || !d.set) return;   // very old browser: the PNG pictures as before
  function small(url) { return String(url).replace(BIG, function (m, a, name, q) { return a + 'img/vehicles/app/' + name + '.webp' + (q || ''); }); }
  function guard(img, png) {
    img.addEventListener('error', function () { img.etelKeepPng = png; d.set.call(img, png); }, { once: true });   /* keep the PNG: never swap it back */
  }
  Object.defineProperty(proto, 'src', {
    configurable: true, enumerable: d.enumerable, get: d.get,
    set: function (v) {
      if (typeof v === 'string' && v !== this.etelKeepPng && BIG.test(v)) { guard(this, v); d.set.call(this, small(v)); return; }
      d.set.call(this, v);
    }
  });
  /* Pictures written as HTML text (the bundle does that). */
  function fix(img) { var v = img.getAttribute('src'); if (v && v !== img.etelKeepPng && BIG.test(v)) img.src = v; }
  function scan(n) { if (n.nodeType !== 1) return; if (n.tagName === 'IMG') fix(n); else if (n.querySelectorAll) [].forEach.call(n.querySelectorAll('img'), fix); }
  new MutationObserver(function (list) {
    list.forEach(function (m) { if (m.type === 'attributes') scan(m.target); else [].forEach.call(m.addedNodes, scan); });
  }).observe(document.documentElement, { childList: true, subtree: true, attributes: true, attributeFilter: ['src'] });
})();
