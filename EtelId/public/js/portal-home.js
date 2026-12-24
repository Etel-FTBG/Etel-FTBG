/* Etel-ID Home: full screen QR and Share link. */
/* The QR screen must sit above the whole page (the top bar has its own layer), so move it to the end of <body>. */
(function () { var o = document.getElementById('eid-qr-ov'); if (o && o.parentNode !== document.body) document.body.appendChild(o); })();
var _eidWl = null;
function eidWake(on) {
  try {
    if (on && navigator.wakeLock) navigator.wakeLock.request('screen').then(function (l) { _eidWl = l; }, function () { /* not allowed */ });
    else if (!on && _eidWl) { _eidWl.release(); _eidWl = null; }
  } catch (e) { /* the screen may sleep: nothing else to do */ }
}
document.addEventListener('visibilitychange', function () { var o = document.getElementById('eid-qr-ov'); if (o && !o.hidden && document.visibilityState === 'visible') eidWake(true); });
function eidQrOpen() {
  var o = document.getElementById('eid-qr-ov');
  if (!o) return;
  o.hidden = false;
  document.body.style.overflow = 'hidden';
  eidWake(true);
  var x = o.querySelector('.eid-qr-x'); if (x) x.focus();
}
function eidQrClose() {
  var o = document.getElementById('eid-qr-ov');
  if (!o) return;
  o.hidden = true;
  document.body.style.overflow = '';
  eidWake(false);
}
document.addEventListener('keydown', function (e) { if (e.key === 'Escape') eidQrClose(); });
function eidShare() {
  var b = document.getElementById('eid-share');
  var url = b ? b.getAttribute('data-url') : '';
  if (!url) return;
  if (navigator.share) { navigator.share({ url: url }).catch(function () { /* cancelled */ }); return; }
  var done = function () { var s = b.querySelector('span'); if (s) { var old = s.textContent; s.textContent = 'Link copied'; setTimeout(function () { s.textContent = old; }, 1800); } };
  if (navigator.clipboard && navigator.clipboard.writeText) { navigator.clipboard.writeText(url).then(done, function () { window.prompt('Copy this link', url); }); }
  else { window.prompt('Copy this link', url); }
}
