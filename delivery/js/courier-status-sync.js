/* ETEL Courier - the Online / Offline label follows the server (additive script, no bundle release).
   The release bundle reads the state once when the page opens, and a failed read left a courier who is online shown as Offline;
   a courier on a delivery ('busy') was shown Offline too. This reads again until the server answers, and again when the page comes
   back to the screen or the internet returns. It only reads: it never switches the courier online or offline. */
(function () {
  'use strict';
  if (window.__etelCourierStatus) return;
  window.__etelCourierStatus = true;
  var WAITS = [2000, 4000, 8000, 15000, 30000], tries = 0, timer = 0, busy = false;
  function state() { try { return !!COURIER_IS_ONLINE; } catch (e) { return null; } }
  function again() { clearTimeout(timer); timer = setTimeout(read, WAITS[Math.min(tries++, WAITS.length - 1)]); }
  function read() {
    if (busy) return;
    var before = state();
    if (before === null || typeof apiGet !== 'function' || typeof setCourierOnlineUI !== 'function') return again();
    busy = true;
    apiGet('courier_get_profile', {}).then(function (res) {
      busy = false;
      var st = res && res.success && res.data && res.data.status;
      if (!st) return again();
      if (state() !== before) return again();   // the courier pressed Go online / Go offline meanwhile
      tries = 0; clearTimeout(timer);
      var on = st === 'online' || st === 'busy';
      if (on !== before) { COURIER_IS_ONLINE = on; setCourierOnlineUI(on); }
    }, function () { busy = false; again(); });
  }
  function now() { tries = 0; clearTimeout(timer); timer = setTimeout(read, 200); }
  document.addEventListener('visibilitychange', function () { if (document.visibilityState === 'visible') now(); });
  window.addEventListener('online', now);
  again();
})();
