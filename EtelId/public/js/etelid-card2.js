/* Etel-ID premium card: the hologram stripe and the shine move a little with device tilt (or the mouse on a computer).
   Does nothing when the person asked for reduced motion. No data leaves the page. */
(function () {
  'use strict';
  var mq = window.matchMedia ? window.matchMedia('(prefers-reduced-motion: reduce)') : null;
  if (mq && mq.matches) return;
  var cards = document.querySelectorAll('.eid-card');
  if (!cards.length) return;
  function set(x) {
    if (x > 1) x = 1; if (x < -1) x = -1;
    for (var i = 0; i < cards.length; i++) cards[i].style.setProperty('--eid-tx', x.toFixed(3));
  }
  var raf = 0, next = 0;
  function push(x) { next = x; if (raf) return; raf = requestAnimationFrame(function () { raf = 0; set(next); }); }
  window.addEventListener('deviceorientation', function (e) {
    if (e.gamma == null) return;
    push(e.gamma / 30);
  }, true);
  window.addEventListener('pointermove', function (e) {
    if (e.pointerType === 'touch') return;
    push((e.clientX / window.innerWidth) * 2 - 1);
  }, { passive: true });
})();
