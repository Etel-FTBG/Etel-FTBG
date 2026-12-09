/* ETEL: on ride.etel.et the Ride app lives at the front address "/", not at "/ride/" (additive; the pages work without this file).
   A relative link or redirect "ride/" written for the long address (ethelmarket.com/delivery/ride/) turns into https://ride.etel.et/ride/ on the short name.
   window.etelRideHome(target) gives "/" for "ride/" on ride.etel.et and returns every other target unchanged; links <a href="ride/"> are fixed the same way.
   Other hosts are not touched. No inline handlers. */
(function () {
'use strict';
if (window.etelRideHome) return;
function onRide() { return /^ride\.etel\.et$/i.test(location.hostname); }
window.etelRideHome = function (t) { return (onRide() && (t === 'ride/' || t === '../ride/' || t === './ride/')) ? '/' : t; };
function fix() {
  if (!onRide()) return;
  [].forEach.call(document.querySelectorAll('a[href="ride/"],a[href="../ride/"]'), function (a) { a.setAttribute('href', '/'); });
}
if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', fix); else fix();
})();
