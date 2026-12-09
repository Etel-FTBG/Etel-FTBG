/* ETEL Ride and Driver apps - SOS button for a group trip. Shows a red SOS button inside the group box (#rgr for a rider, #dgp for a driver)
   only while the driver is coming or the trip is on the way. One tap opens a question ("Send SOS?"); Send tells ETEL staff and everyone else in the
   group trip (server: ride_group_sos in api/controllers/RideGroupSafetyController.php). Additive: no inline handlers; server text goes through esc. */
(function () {
'use strict';
var T = {
  en: { sos: 'SOS', ask: 'Send an SOS?', text: 'ETEL support and everyone in this group trip will be told, with your place. Use it only if you need help.', send: 'Send SOS', cancel: 'Cancel', sending: 'Sending...', fail: 'Could not send. Call the police on 991 now.', done: 'ETEL support and the people in your trip were told. Stay safe.', close: 'Close' },
  am: { sos: 'SOS', ask: 'SOS ይላክ?', text: 'የETEL ድጋፍ እና በዚህ የቡድን ጉዞ ያሉ ሁሉ ከቦታዎ ጋር ይነገራቸዋል። እርዳታ ሲፈልጉ ብቻ ይጠቀሙ።', send: 'SOS ላክ', cancel: 'ተው', sending: 'በመላክ ላይ...', fail: 'መላክ አልተቻለም። አሁኑኑ ፖሊስን በ991 ይደውሉ።', done: 'ለETEL ድጋፍ እና በጉዞዎ ያሉ ሰዎች ተነግሯቸዋል። ይጠንቀቁ።', close: 'ዝጋ' }
};
var CUR = null, BUSY = false, LAST = 0, LASTR = 0;
function lang() { try { return (localStorage.getItem('etel_lang') === 'am' || localStorage.getItem('etel_driver_lang') === 'am') ? 'am' : 'en'; } catch (e) { return 'en'; } }
function tx(k) { return (T[lang()] || T.en)[k] || T.en[k] || k; }
function esc(s) { return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'); }
function api(action, body) {
  var tok = ''; try { tok = localStorage.getItem('etel_token') || ''; } catch (e) { /* private window */ }
  var url = (window.ETEL && ETEL.api) || '/delivery/api/boot.php';
  return fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + tok }, body: JSON.stringify(Object.assign({ action: action }, body || {})) })
    .then(function (r) { return r.json(); });
}
function box() { return document.getElementById('rgr') || document.getElementById('dgp'); }
function isDriverSide() { return !!document.getElementById('dgp') && !document.getElementById('rgr'); }
function css() {
  if (document.getElementById('gsos-css')) return;
  var s = document.createElement('style'); s.id = 'gsos-css';
  s.textContent = '#gsos-b{display:block;width:100%;margin-top:10px;padding:12px;border-radius:12px;border:0;background:#d6364a;color:#fff !important;-webkit-text-fill-color:#fff !important;font:inherit;font-weight:800;font-size:14px;letter-spacing:.5px;cursor:pointer}' +
    '#gsos-m{position:fixed;inset:0;z-index:2147483200;display:flex;align-items:center;justify-content:center;padding:20px;background:rgba(0,0,0,.65);font-family:system-ui,sans-serif}' +
    '#gsos-m .bx{max-width:360px;width:100%;padding:20px;border-radius:18px;background:#1b1830;border:2px solid #d6364a;text-align:center}' +
    '#gsos-m *{color:#fff !important;-webkit-text-fill-color:#fff !important}#gsos-m h3{margin:0 0 8px;font-size:20px}#gsos-m p{margin:0 0 14px;line-height:1.45;font-size:14px}' +
    '#gsos-m button{width:100%;padding:13px;margin-top:8px;border-radius:12px;border:1px solid rgba(255,255,255,.4);background:transparent;font:inherit;font-size:15px;cursor:pointer}#gsos-m button.go{background:#d6364a;border-color:#d6364a;font-weight:800}';
  document.head.appendChild(s);
}
/* the group this person is in, while the driver is coming or the trip is on the way */
function refresh() {
  var b = box(); if (!b) { CUR = null; return; }
  LASTR = Date.now();
  api(isDriverSide() ? 'driver_group_mine' : 'ride_group_mine', {}).then(function (res) {
    var g = res && res.success && res.data && res.data.group;
    CUR = (g && (g.state === 'driver_coming' || g.state === 'on_trip')) ? g : null;
    paint();
  }).catch(function () { /* keep what we know */ });
}
function paint() {
  var b = box(), old = document.getElementById('gsos-b');
  if (!b || !CUR) { if (old) old.remove(); return; }
  if (old && old.parentNode === b) return;
  if (old) old.remove();
  css();
  var btn = document.createElement('button'); btn.type = 'button'; btn.id = 'gsos-b'; btn.textContent = tx('sos');
  btn.setAttribute('aria-label', tx('ask')); b.appendChild(btn);
}
function modal(html) {
  var m = document.getElementById('gsos-m');
  if (!m) { m = document.createElement('div'); m.id = 'gsos-m'; m.setAttribute('role', 'alertdialog'); m.setAttribute('aria-modal', 'true'); document.body.appendChild(m); }
  m.innerHTML = '<div class="bx">' + html + '</div>';
}
function closeModal() { var m = document.getElementById('gsos-m'); if (m) m.remove(); }
function ask() {
  css();
  modal('<h3>' + esc(tx('ask')) + '</h3><p>' + esc(tx('text')) + '</p><button type="button" class="go" data-gsos="send">' + esc(tx('send')) + '</button><button type="button" data-gsos="no">' + esc(tx('cancel')) + '</button>');
}
function send() {
  if (BUSY || !CUR) return;
  if (Date.now() - LAST < 3000) return;
  BUSY = true; LAST = Date.now();
  modal('<h3>' + esc(tx('sos')) + '</h3><p>' + esc(tx('sending')) + '</p>');
  var gid = CUR.id;
  function go(pos) {
    var body = { group_id: gid }; if (pos) { body.lat = pos.coords.latitude; body.lng = pos.coords.longitude; }
    api('ride_group_sos', body).then(function (res) {
      BUSY = false;
      modal('<h3>' + esc(tx('sos')) + '</h3><p>' + esc(res && res.success ? tx('done') : ((res && res.message) || tx('fail'))) + '</p><button type="button" data-gsos="no">' + esc(tx('close')) + '</button>');
    }).catch(function () { BUSY = false; modal('<h3>' + esc(tx('sos')) + '</h3><p>' + esc(tx('fail')) + '</p><button type="button" data-gsos="no">' + esc(tx('close')) + '</button>'); });
  }
  if (navigator.geolocation) navigator.geolocation.getCurrentPosition(go, function () { go(null); }, { timeout: 5000, maximumAge: 30000 }); else go(null);
}
document.addEventListener('click', function (e) {
  var t = e.target && e.target.closest ? e.target : null; if (!t) return;
  if (t.closest('#gsos-b')) { ask(); return; }
  var b = t.closest('[data-gsos]'); if (!b) return;
  if (b.getAttribute('data-gsos') === 'send') send(); else closeModal();
});
function start() {
  try { new MutationObserver(function () { if (CUR) paint(); else if (box() && !start.t && Date.now() - LASTR > 15000) start.t = setTimeout(function () { start.t = 0; refresh(); }, 800); }).observe(document.body, { childList: true, subtree: true }); } catch (e) {}
  setInterval(refresh, 20000); setTimeout(refresh, 2500);
}
if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else start();
})();
