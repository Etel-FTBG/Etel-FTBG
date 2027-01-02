/* A new driver applies on apply.html (the short form, filled from their Etel-ID), not in the Driver app's long wizard: when the wizard
   opens for a customer who has sent nothing yet, go there. Someone who already sent their licence stays: the waiting card and
   "Fix my documents" use the wizard. */
(function () {
'use strict';
var overlay = document.getElementById('reg-overlay');
if (!overlay) return;
function check() {
  var u = null; try { u = JSON.parse(localStorage.getItem('etel_user') || 'null'); } catch (e) { }
  var d = typeof DRV !== 'undefined' && DRV.driverProfile;
  if (overlay.classList.contains('open') && u && u.role === 'customer' && d && !d.license_photo_url && !d.selfie_url) location.replace('../apply.html?job=driver');
}
new MutationObserver(check).observe(overlay, { attributes: true, attributeFilter: ['class'] });
check();
})();
