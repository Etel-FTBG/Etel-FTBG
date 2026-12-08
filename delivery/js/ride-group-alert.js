/* ETEL Ride - Group trip: "Tell me about group trips near me".
   On the Join tab of the Group trip sheet a rider can switch on an alert. While it is on, the server keeps his last position (kept fresh
   when he opens Join) and sends one push when a driver posts a group trip that starts near him. Switching off deletes the saved position.
   No inline handlers; the alert is optional and never blocks the sheet. */
(function () {
'use strict';
if (window.__etelRideGroupAlert) return;
window.__etelRideGroupAlert = true;

var T = {
  en: { label: 'Tell me when a driver posts a group trip near me', hint: 'We keep your last position only while this is on.', need: 'Your location is needed to switch this on.', fail: 'Could not change this. Try again.' },
  am: { label: 'ሹፌር በአቅራቢያዬ የቡድን ጉዞ ሲለጥፍ ንገሩኝ', hint: 'ይህ በርቶ እስካለ ድረስ የመጨረሻ ቦታዎን ብቻ እንይዛለን።', need: 'ለማብራት ቦታዎ ያስፈልጋል።', fail: 'መቀየር አልተቻለም። እንደገና ይሞክሩ።' }
};
function lang() { try { return localStorage.getItem('etel_lang') === 'am' ? 'am' : 'en'; } catch (e) { return 'en'; } }
function tx(k) { return (T[lang()] || T.en)[k] || T.en[k] || k; }
function esc(s) { return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'); }
function token() { try { return (window.Auth && Auth.getToken) ? Auth.getToken() : (localStorage.getItem('etel_token') || ''); } catch (e) { return ''; } }
function apiUrl() { return (window.ETEL && window.ETEL.api) ? window.ETEL.api : '/delivery/api/boot.php'; }
function api(action, body) {
  return fetch(apiUrl(), { method: 'POST', headers: { 'Content-Type': 'application/json', 'Authorization': 'Bearer ' + token() },
    body: JSON.stringify(Object.assign({ action: action }, body || {})) }).then(function (r) { return r.json(); });
}
function say(m) { if (typeof window.toast === 'function') window.toast(m, 'err'); }

var state = null;   // null = not known yet
function here(cb) {
  if (window.RIDE && RIDE.pickupLatLng) { cb({ lat: RIDE.pickupLatLng.lat, lng: RIDE.pickupLatLng.lng }); return; }
  if (!navigator.geolocation) { cb(null); return; }
  navigator.geolocation.getCurrentPosition(function (p) { cb({ lat: p.coords.latitude, lng: p.coords.longitude }); }, function () { cb(null); }, { timeout: 8000, maximumAge: 60000 });
}
function paint() {
  var cb = document.getElementById('rga-cb'); if (cb) { cb.checked = !!state; cb.disabled = false; }
}
function decorate() {
  var body = document.getElementById('rgp-body'); if (!body) return;
  var join = body.querySelector('[data-rgp-tab="join"].on'), main = document.getElementById('rgp-main'), row = document.getElementById('rga');
  if (!join || !main) { if (row) row.parentNode.removeChild(row); return; }
  if (row) return;
  row = document.createElement('div'); row.id = 'rga'; row.style.cssText = 'margin:0 0 10px;font-size:12.5px';
  row.innerHTML = '<label style="display:flex;gap:8px;align-items:flex-start;cursor:pointer"><input type="checkbox" id="rga-cb" data-rga style="margin-top:2px"><span><b>' + esc(tx('label')) + '</b><br><span style="opacity:.7">' + esc(tx('hint')) + '</span></span></label>';
  main.parentNode.insertBefore(row, main);
  if (state === null) api('ride_group_watch', {}).then(function (res) { state = !!(res && res.success && res.data && res.data.on); paint(); }).catch(function () { /* optional */ });
  else paint();
}
document.addEventListener('change', function (e) {
  var cb = e.target; if (!cb || !cb.getAttribute || cb.getAttribute('data-rga') === null) return;
  var want = cb.checked; cb.disabled = true;
  function send(pos) {
    api('ride_group_watch', { on: want ? 1 : 0, lat: pos ? pos.lat : 0, lng: pos ? pos.lng : 0 }).then(function (res) {
      if (res && res.success) state = !!(res.data && res.data.on); else { say((res && res.message) || tx('fail')); }
      paint();
    }).catch(function () { say(tx('fail')); paint(); });
  }
  if (!want) { send(null); return; }
  here(function (pos) { if (!pos) { say(tx('need')); paint(); return; } send(pos); });
});
function init() {
  new MutationObserver(function () { decorate(); }).observe(document.body, { childList: true, subtree: true });
  decorate();
}
if (document.readyState !== 'loading') init(); else document.addEventListener('DOMContentLoaded', init);
})();
