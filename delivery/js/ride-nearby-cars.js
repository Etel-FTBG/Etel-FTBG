/* ETEL Ride: cars on the rider map (additive; the app works without this file).
   1. The app calls hideNearbyCarMarkers() every time the pickup is set, but that function does not exist anywhere, so setPickup stopped with
      "hideNearbyCarMarkers is not defined" right after the zone circle and before the route was worked out. It is defined here (the cars refresh by
      themselves every 7 seconds, so nothing has to be hidden).
   2. The map showed only the cars of the chosen vehicle type, so a new rider saw one or two cars. It now starts with all online cars (the button
      "Show Selected Type Only" goes back). Same data, same endpoint: passenger_get_nearby_drivers. */
(function () {
'use strict';
if (window.__etelNearbyCars) return;
window.__etelNearbyCars = true;
if (typeof window.hideNearbyCarMarkers !== 'function') window.hideNearbyCarMarkers = function () { };
var n = 0, iv = setInterval(function () {
  n++;
  if (window.RIDE && window.RIDE.map && typeof window.toggleDriverMapFilter === 'function') {
    clearInterval(iv);
    try { if (RIDE.driverMapFilterMode === 'selected') window.toggleDriverMapFilter(); } catch (e) { }
  } else if (n > 60) clearInterval(iv);
}, 500);
})();
