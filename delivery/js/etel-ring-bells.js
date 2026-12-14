/* ETEL request ringtone for the Driver and Courier apps: "Hawassa Lake Bells" (chosen by the owner).
   The apps ring a new ride / job request with two plain beeps (js/driver.js _playRingBurst, js/courier.js _playCourierRingBurst, both inside the
   release bundles). This small script replaces the SOUND only, without touching the bundles: the first time such a burst starts its oscillators it
   is silenced and a bell melody (Tizita scale, about 1.7 s, repeats with the app's own 1.4 s ring loop) is played on the same audio context instead.
   Only oscillators started from those two functions are changed (the stack names them); every other sound in the apps is left alone.
   Same vibration, same loop, same stop on accept / decline / mute (the apps still own all of that).
   Switch back to the old beeps on one phone: localStorage.setItem('etel_ring_tone', 'classic'). Needs no server. ASCII only.
   Web Audio only plays while the app is open in the foreground, like before. */
(function (root) {
'use strict';
if (root.__etelRingBells) return;
root.__etelRingBells = true;
var O = root.OscillatorNode; if (!O || !O.prototype || !O.prototype.start) return;
var realStart = O.prototype.start, realStop = O.prototype.stop;
var NOTES = [[0, 0, 0.6], [7, 0.3, 0.6], [4, 0.6, 0.6], [9, 0.9, 0.8]];   // semitones above 659 Hz, start s, length s
var PARTS = [[1, 1, 1.0], [2.76, 0.32, 0.6], [5.4, 0.14, 0.35]];        // bell: partial ratio, gain, decay s
var ROOT = 659, ATT = 0.003, busy = false, last = new WeakMap(), masters = new WeakMap();
function classic() { try { return root.localStorage.getItem('etel_ring_tone') === 'classic'; } catch (e) { return false; } }
function isRing() { try { var s = String(new Error().stack || ''); return s.indexOf('_playRingBurst') >= 0 || s.indexOf('_playCourierRingBurst') >= 0; } catch (e) { return false; } }
function master(c) {
  var m = masters.get(c); if (m) return m;
  var comp = c.createDynamicsCompressor(); comp.threshold.value = -14; comp.ratio.value = 6;
  m = c.createGain(); m.gain.value = 0.7; m.connect(comp); comp.connect(c.destination); masters.set(c, m); return m;
}
function bells(c) {
  busy = true;
  try {
    var m = master(c), t0 = c.currentTime + 0.03;
    NOTES.forEach(function (n) {
      var f = ROOT * Math.pow(2, n[0] / 12), ts = t0 + n[1];
      PARTS.forEach(function (p) {
        var o = c.createOscillator(), g = c.createGain(), end = ts + n[2] + p[2];
        o.type = 'sine'; o.frequency.value = f * p[0];
        g.gain.setValueAtTime(0.0001, ts);
        g.gain.exponentialRampToValueAtTime(Math.max(0.5 * p[1], 0.0002), ts + ATT);
        g.gain.exponentialRampToValueAtTime(0.0001, end);
        o.connect(g); g.connect(m); realStart.call(o, ts); realStop.call(o, end + 0.05);
      });
    });
  } catch (e) { /* audio not available: stay quiet, the vibration still works */ }
  busy = false;
}
O.prototype.start = function (when) {
  if (busy || classic() || !isRing()) return realStart.apply(this, arguments);
  this.__etelMute = true;                                   // the old beep: never started
  var c = this.context, now = c.currentTime, prev = last.get(c);
  if (prev == null || now - prev > 0.5) { last.set(c, now); bells(c); }   // one melody per burst (a burst makes 4 beeps)
};
O.prototype.stop = function () {
  if (this.__etelMute) return;                              // a muted beep was never started: stopping it would throw
  return realStop.apply(this, arguments);
};
})(window);
