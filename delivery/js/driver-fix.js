/* ETEL Driver: "please fix your documents" banner (additive; the app works without this file).
   The admin asks a waiting driver to fix things (selfie, licence photo ...). The server stores it (api/lib/driver_fix.php);
   here the driver sees what to fix, taps "Fix now" (opens the registration steps at the right step) and, once new details
   are sent, the banner says it waits for the admin. Data: driver_get_fix_request, every 90 s while the app is open.
   No inline handlers; server text goes through esc. */
(function () {
'use strict';
if (window.__etelDriverFix) return;
window.__etelDriverFix = true;

var T = {
  en: { title: 'Please fix your documents', need: 'The admin needs', note: 'Note from the admin', fix: 'Fix now', sent: 'Sent. The admin will check your new details.', hide: 'Hide',
    selfie: 'selfie', licence_photo: 'licence photo', licence_details: 'licence name, number or date of birth', plate: 'plate number', vehicle: 'vehicle type and details', vehicle_photos: 'vehicle photos', other: 'something else (see the note)' },
  am: { title: 'እባክዎ ሰነዶችዎን ያስተካክሉ', need: 'አስተዳዳሪው የሚፈልገው', note: 'ከአስተዳዳሪው ማስታወሻ', fix: 'አሁን አስተካክል', sent: 'ተልኳል። አስተዳዳሪው አዲሱን መረጃዎን ይመለከታል።', hide: 'ደብቅ',
    selfie: 'ሴልፊ', licence_photo: 'የመንጃ ፈቃድ ፎቶ', licence_details: 'የመንጃ ፈቃድ ስም፣ ቁጥር ወይም የትውልድ ቀን', plate: 'የታርጋ ቁጥር', vehicle: 'የመኪና ዓይነትና ዝርዝር', vehicle_photos: 'የመኪና ፎቶዎች', other: 'ሌላ (ማስታወሻውን ይመልከቱ)' }
};
var STEP = { vehicle: 1, plate: 2, licence_details: 3, licence_photo: 3, selfie: 4, vehicle_photos: 1, other: 1 };
function lang() { try { return localStorage.getItem('etel_lang') === 'am' ? 'am' : 'en'; } catch (e) { return 'en'; } }
function tx(k) { return (T[lang()] || T.en)[k] || T.en[k] || k; }
function esc(s) { return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'); }
function token() { try { return (window.Auth && Auth.getToken) ? Auth.getToken() : (localStorage.getItem('etel_token') || ''); } catch (e) { return ''; } }
function apiUrl() { return (window.ETEL && window.ETEL.api) ? window.ETEL.api : '/delivery/api/boot.php'; }
function api(action, body) {
  return fetch(apiUrl(), { method: 'POST', headers: { 'Content-Type': 'application/json', 'Authorization': 'Bearer ' + token() },
    body: JSON.stringify(Object.assign({ action: action }, body || {})) }).then(function (r) { return r.json(); });
}

var cur = null, hidden = '';
function css() {
  if (document.getElementById('dfx-css')) return;
  var s = document.createElement('style'); s.id = 'dfx-css';
  s.textContent = '#dfx{position:fixed;left:50%;transform:translateX(-50%);bottom:84px;z-index:8500;width:min(440px,calc(100vw - 20px));padding:12px 14px;border-radius:16px;font-family:Outfit,sans-serif;background:linear-gradient(180deg,#26210f,#14110a);border:1px solid rgba(212,175,55,.65);box-shadow:0 10px 30px rgba(0,0,0,.45)}' +
    '#dfx *{color:#F4EBD0 !important;-webkit-text-fill-color:#F4EBD0 !important}#dfx b{font-size:14.5px;color:#F6E7B0 !important;-webkit-text-fill-color:#F6E7B0 !important}' +
    '#dfx .dfx-t{font-size:12.5px;margin-top:4px;line-height:1.45}#dfx .dfx-r{display:flex;gap:8px;margin-top:10px}' +
    '#dfx button{flex:1;padding:10px;border-radius:10px;border:1px solid rgba(212,175,55,.5);background:transparent;font:inherit;font-weight:700;font-size:13px;cursor:pointer}' +
    '#dfx button.go{border:0;background:linear-gradient(135deg,#FFE9A8,#D4AF37);color:#1a1a2e !important;-webkit-text-fill-color:#1a1a2e !important}';
  document.head.appendChild(s);
}
function paint() {
  var old = document.getElementById('dfx');
  if (!cur || String(cur.id) === hidden) { if (old) old.remove(); return; }
  css();
  var h;
  if (cur.status === 'resubmitted') h = '<b>' + esc(tx('title')) + '</b><div class="dfx-t">' + esc(tx('sent')) + '</div><div class="dfx-r"><button type="button" data-dfx="hide">' + esc(tx('hide')) + '</button></div>';
  else {
    var names = (cur.items || []).map(function (k) { return tx(k); });
    h = '<b>' + esc(tx('title')) + '</b><div class="dfx-t">' + esc(tx('need')) + ': ' + esc(names.join(', ')) + '.' + (cur.note ? '<br>' + esc(tx('note')) + ': ' + esc(cur.note) : '') + '</div>' +
      '<div class="dfx-r"><button type="button" class="go" data-dfx="fix">' + esc(tx('fix')) + '</button><button type="button" data-dfx="hide">' + esc(tx('hide')) + '</button></div>';
  }
  if (!old) { old = document.createElement('div'); old.id = 'dfx'; document.body.appendChild(old); }
  old.innerHTML = h;
}
function load() {
  if (!token() || document.hidden) return;
  api('driver_get_fix_request', {}).then(function (res) {
    cur = (res && res.success && res.data && res.data.request) || null;
    paint();
  }).catch(function () { /* keep what we have */ });
}
document.addEventListener('click', function (e) {
  var t = e.target && e.target.closest ? e.target.closest('[data-dfx]') : null; if (!t || !cur) return;
  if (t.getAttribute('data-dfx') === 'hide') { hidden = String(cur.id); paint(); return; }
  /* driver-waiting.js knows every place a fix can happen (wizard step or the vehicle pictures panel) */
  if (typeof window.etelDriverWaitFix === 'function') { window.etelDriverWaitFix(cur.items || []); return; }
  var first = 4; (cur.items || []).forEach(function (k) { if ((STEP[k] || 1) < first) first = STEP[k] || 1; });
  var o = document.getElementById('reg-overlay');
  if (o && o.classList.contains('open') && typeof window.regGoStep === 'function') { window.regGoStep(first); return; }
  if (typeof window.openReg === 'function') {
    window.openReg();
    setTimeout(function () { if (typeof window.regGoStep === 'function') window.regGoStep(first); }, 600);
  }
});
setTimeout(load, 4000); setInterval(load, 90000);
})();
