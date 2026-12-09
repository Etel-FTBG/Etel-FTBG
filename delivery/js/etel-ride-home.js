/* ETEL: one fixed address for each app (additive; the pages still work without this file).
   Driver app  -> https://ride.etel.et/driver/
   Rider app   -> https://ride.etel.et/
   window.etelRideHome(target) maps every known short or long way to these two (ride/, ../ride/, driver/, ../driver/, /delivery/ride/,
   /delivery/driver/, and the same on ethelmarket.com or delivery.etel.et). Any other target is returned unchanged.
   Links (a href) are fixed on load and when new links appear. Local test hosts (localhost, 127.0.0.1) are left alone unless window.ETEL_RIDE_FORCE is set.
   No inline handlers. */
(function () {
'use strict';
if (window.etelRideHome && window.etelRideHome.v === 2) return;
var ORIGIN = 'https://ride.etel.et';
var HOST = '(?:ethelmarket\\.com|www\\.ethelmarket\\.com|delivery\\.etel\\.et|ride\\.etel\\.et)';
var RE_DRV = new RegExp('^(?:(?:\\.\\.?/)|/delivery/|/|https?://' + HOST + '/(?:delivery/)?)?driver/?(?:index\\.html)?$', 'i');
var RE_RIDE = new RegExp('^(?:(?:\\.\\.?/)|/delivery/|/|https?://' + HOST + '/(?:delivery/)?)?ride/?(?:index\\.html)?$', 'i');
function devHost() { return !window.ETEL_RIDE_FORCE && /^(localhost|127\.0\.0\.1|\[::1\])$/i.test(location.hostname); }
function split(t) { var m = /^([^?#]*)([?#].*)?$/.exec(t); return m ? [m[1], m[2] || ''] : [t, '']; }
function map(t) {
  if (typeof t !== 'string' || !t || devHost()) return t;
  var p = split(t);
  if (RE_DRV.test(p[0])) return ORIGIN + '/driver/' + p[1];
  if (RE_RIDE.test(p[0])) return ORIGIN + '/' + p[1];
  return t;
}
map.v = 2;
window.etelRideHome = map;
function fix(root) {
  var list = (root && root.querySelectorAll ? root : document).querySelectorAll('a[href]');
  for (var i = 0; i < list.length; i++) {
    var h = list[i].getAttribute('href'), n = map(h);
    if (n !== h) list[i].setAttribute('href', n);
  }
}
function start() {
  fix(document);
  if (window.MutationObserver) {
    var busy = false;
    new MutationObserver(function () {
      if (busy) return; busy = true;
      setTimeout(function () { busy = false; fix(document); }, 150);
    }).observe(document.body || document.documentElement, { childList: true, subtree: true });
  }
}
if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else start();
})();
