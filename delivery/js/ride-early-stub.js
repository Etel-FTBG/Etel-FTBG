/* Audit I2: the ride tabs use inline onclick="switchRideTab('x')", but the real function comes with the ride bundle,
   which loads later (slow phones). A tap before that used to fail with "switchRideTab is not defined".
   This tiny file runs first: it keeps the LAST tap, and applies it as soon as the real function arrives. */
(function () {
  if (typeof window.switchRideTab === 'function') return;
  var last = null;
  function stub(tab) { last = tab; }
  stub.__etelEarlyStub = true;
  window.switchRideTab = stub;
  var tries = 0, timer = null;
  function replay() {
    var f = window.switchRideTab;
    if (typeof f !== 'function' || f === stub || f.__etelEarlyStub) return false;
    if (timer) { clearInterval(timer); timer = null; }
    if (last !== null) { var t = last; last = null; try { f(t); } catch (e) {} }
    return true;
  }
  window.addEventListener('etel:bundle-ready', function () { setTimeout(replay, 0); });
  timer = setInterval(function () { tries++; if (replay() || tries > 120) { if (timer) clearInterval(timer); timer = null; } }, 250);
})();
