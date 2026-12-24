/* ETEL Driver: "waiting for approval" screen + vehicle pictures panel + the "Fix now" router (additive; the app works without this file).
   1. A driver who already sent all details (vehicle, plate, licence photo, selfie) but is not approved yet used to see the registration
      wizard again at every sign in. Now: a full-screen card "Waiting for approval", what the admin asked to fix, Fix my documents,
      Check again (and an automatic check every 45 s; the page reloads when approved).
   2. window.etelDriverWaitFix(items): opens the right place for each item the admin asked for (wizard step, or the vehicle pictures panel).
      js/driver-fix.js (the banner) calls it, so "Fix now" always shows something.
   3. Vehicle pictures panel (front, side, back): api upload.php types vehicle_front/side/back, then vehicle_photos_save.
   No inline handlers; server text goes through esc. */
(function () {
'use strict';
if (window.__etelDriverWait) return;
window.__etelDriverWait = true;

var T = {
  en: { wait: 'Waiting for approval', waitp: 'Thank you. An ETEL admin is checking your details. You can start working as soon as you are approved. We check again by ourselves.',
    need: 'The admin needs', note: 'Note from the admin', sent: 'You sent new details. The admin will check them.', fix: 'Fix my documents', again: 'Check again', out: 'Sign out',
    ph_t: 'Vehicle pictures', ph_p: 'Send a clear picture of each side of your vehicle.', front: 'Front', side: 'Side', back: 'Back', tap: 'Tap to take a picture', save: 'Send pictures', cancel: 'Cancel',
    added: 'Added', up: 'Uploading...', need3: 'Add all three pictures first.', saved: 'Pictures sent.', fail: 'Could not send. Try again.',
    selfie: 'selfie', licence_photo: 'licence photo', licence_details: 'licence name, number or date of birth', plate: 'plate number', vehicle: 'vehicle type and details', vehicle_photos: 'vehicle photos', other: 'something else (see the note)' },
  am: { wait: 'ማረጋገጫ በመጠበቅ ላይ', waitp: 'አመሰግናለሁ። የኢቴል አስተዳዳሪ መረጃዎን እየፈተሸ ነው። ሲፀድቁ ወዲያው መሥራት ይችላሉ። በራስ-ሰር እንደግማለን።',
    need: 'አስተዳዳሪው የሚፈልገው', note: 'ከአስተዳዳሪው ማስታወሻ', sent: 'አዲስ መረጃ ልከዋል። አስተዳዳሪው ይመለከታል።', fix: 'ሰነዶቼን አስተካክል', again: 'እንደገና ፈትሽ', out: 'ውጣ',
    ph_t: 'የመኪና ፎቶዎች', ph_p: 'የመኪናዎን እያንዳንዱን ጎን በግልጽ ፎቶ ይላኩ።', front: 'ፊት', side: 'ጎን', back: 'ኋላ', tap: 'ፎቶ ለማንሳት ይንኩ', save: 'ፎቶዎችን ላክ', cancel: 'ተው',
    added: 'ታክሏል', up: 'በመጫን ላይ...', need3: 'መጀመሪያ ሦስቱንም ፎቶ ይጨምሩ።', saved: 'ፎቶዎች ተልከዋል።', fail: 'መላክ አልተቻለም። እንደገና ይሞክሩ።',
    selfie: 'ሴልፊ', licence_photo: 'የመንጃ ፈቃድ ፎቶ', licence_details: 'የመንጃ ፈቃድ ስም፣ ቁጥር ወይም የትውልድ ቀን', plate: 'የታርጋ ቁጥር', vehicle: 'የመኪና ዓይነትና ዝርዝር', vehicle_photos: 'የመኪና ፎቶዎች', other: 'ሌላ (ማስታወሻውን ይመልከቱ)' }
};
var STEP = { vehicle: 1, plate: 2, licence_details: 3, licence_photo: 3, selfie: 4, other: 1 };
var KEY = 'etel_drv_waiting';
var D = null, FIXREQ = null, FIX = false, TIMER = null, PH = { front: '', side: '', back: '' }, BUSY = 0, PENDING_PH = false;

function lang() { try { return localStorage.getItem('etel_lang') === 'am' ? 'am' : 'en'; } catch (e) { return 'en'; } }
function tx(k) { return (T[lang()] || T.en)[k] || T.en[k] || k; }
function esc(s) { return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'); }
function token() { try { return (window.Auth && Auth.getToken) ? Auth.getToken() : (localStorage.getItem('etel_token') || ''); } catch (e) { return ''; } }
function apiUrl() { return (window.ETEL && window.ETEL.api) ? window.ETEL.api : '/delivery/api/boot.php'; }
function api(action, body) {
  return fetch(apiUrl(), { method: 'POST', headers: { 'Content-Type': 'application/json', 'Authorization': 'Bearer ' + token() },
    body: JSON.stringify(Object.assign({ action: action }, body || {})) }).then(function (r) { return r.json(); }).catch(function () { return null; });
}
function upload(file, type) {
  var fd = new FormData(); fd.append('image', file); fd.append('type', type);
  return fetch(apiUrl().replace('boot.php', 'upload.php'), { method: 'POST', headers: { 'Authorization': 'Bearer ' + token() }, body: fd })
    .then(function (r) { return r.json(); }).then(function (j) { if (!j || !j.success || !j.data) throw new Error((j && j.message) || tx('fail')); return j.data.url; });
}
function overlay() { return document.getElementById('reg-overlay'); }
function isWaiting(d) { return !!(d && Number(d.onboarded) !== 1 && d.vehicle_plate && d.selfie_url && d.license_photo_url); }
function flag(on) { try { if (on) localStorage.setItem(KEY, '1'); else localStorage.removeItem(KEY); } catch (e) { } }
function flagged() { try { return localStorage.getItem(KEY) === '1'; } catch (e) { return false; } }

/* ---------- the waiting card ---------- */
function cardCss() { /* the look is in css/driver-waiting.css (flat, light and dark) */ }
function card() {
  cardCss();
  var box = document.getElementById('dw-box');
  if (!isWaiting(D) || FIX) { if (box) box.style.display = 'none'; return; }
  if (!box) {
    box = document.createElement('div'); box.id = 'dw-box';
    box.setAttribute('role', 'alertdialog'); box.setAttribute('aria-modal', 'true'); box.setAttribute('aria-labelledby', 'dw-title');
    box.className = 'dw-box';
    document.body.appendChild(box);
  }
  box.style.display = 'flex';
  var extra = '', canFix = false;
  if (FIXREQ && FIXREQ.status === 'resubmitted') extra = '<p class="dw-note">' + esc(tx('sent')) + '</p>';
  else if (FIXREQ && FIXREQ.status === 'open') {
    canFix = true;
    extra = '<div class="dw-need"><b>' + esc(tx('need')) + ':</b> ' +
      esc((FIXREQ.items || []).map(function (k) { return tx(k); }).join(', ')) + '.' + (FIXREQ.note ? '<br>' + esc(tx('note')) + ': ' + esc(FIXREQ.note) : '') + '</div>';
  }
  box.innerHTML = '<div class="dw-in"><span class="dw-ico"><svg class="dw-svg" aria-hidden="true" width="28" height="28"><use href="../img/etel-icons.svg#i-clock"/></svg></span>' +
    '<h2 id="dw-title" class="dw-h">' + esc(tx('wait')) + '</h2>' +
    '<p class="dw-p">' + esc(tx('waitp')) + '</p>' + extra +
    (canFix ? '<button type="button" class="dw-b go" data-dw="fix">' + esc(tx('fix')) + '</button>' : '') +
    '<button type="button" class="dw-b' + (canFix ? '' : ' go') + '" data-dw="again">' + esc(tx('again')) + '</button>' +
    '<button type="button" class="dw-b" data-dw="out">' + esc(tx('out')) + '</button></div>';
}

/* ---------- loading ---------- */
function refresh() {
  if (!token()) return Promise.resolve();
  return Promise.all([api('driver_get_profile', {}), api('driver_get_fix_request', {})]).then(function (r) {
    var p = r[0], f = r[1];
    if (p && p.success && p.data && p.data.driver) {
      var was = flagged();
      D = p.data.driver;
      if (Number(D.onboarded) === 1) { flag(false); if (was) { location.reload(); return; } }
      else flag(isWaiting(D));
    }
    FIXREQ = (f && f.success && f.data && f.data.request) || null;
    card();
    if (isWaiting(D) && !TIMER) TIMER = setInterval(refresh, 45000);
    if (!isWaiting(D) && TIMER) { clearInterval(TIMER); TIMER = null; }
  });
}

/* keep the registration wizard shut for a driver who is only waiting (unless they chose to fix something) */
function guard() {
  var o = overlay();
  if (!o) return;
  var run = function () {
    if (o.classList.contains('open')) { if (!FIX && (isWaiting(D) || (D === null && flagged()))) { o.classList.remove('open'); card(); } }
    else if (FIX && !PENDING_PH) { FIX = false; refresh().then(function () { if (PENDING_PH) openPhotos(); }); }
  };
  new MutationObserver(run).observe(o, { attributes: true, attributeFilter: ['class'] });
  run();
}

/* ---------- Fix router ---------- */
function prefill() {
  if (!D || !window.REG || !REG.data) return;
  var m = { vtype: 'vehicle_type', make: 'vehicle_make', color: 'vehicle_color', year: 'vehicle_year', plate: 'vehicle_plate', licenseName: 'license_name', licenseNum: 'license_number', licenseDob: 'license_dob' };
  Object.keys(m).forEach(function (k) { if (D[m[k]] && String(D[m[k]]) !== '0') REG.data[k] = D[m[k]]; });
}
function openWizardAt(step) {
  FIX = true; card(); prefill();
  var o = overlay();
  if (o && o.classList.contains('open')) { if (typeof window.regGoStep === 'function') window.regGoStep(step); return; }
  if (typeof window.openReg === 'function') { window.openReg(); setTimeout(function () { if (typeof window.regGoStep === 'function') window.regGoStep(step); }, 500); }
}
window.etelDriverWaitFix = function (items) {
  items = items || [];
  var first = 0;
  items.forEach(function (k) { if (STEP[k] && (!first || STEP[k] < first)) first = STEP[k]; });
  var photos = items.indexOf('vehicle_photos') >= 0;
  if (first) { PENDING_PH = photos; openWizardAt(first); return true; }
  if (photos) { openPhotos(); return true; }
  openWizardAt(1); return true;
};

/* ---------- vehicle pictures panel ---------- */
function phCss() { /* the look is in css/driver-waiting.css */ }
function phMsg(t) { var m = document.getElementById('dwp-msg'); if (m) m.textContent = t || ''; }
function phDraw() {
  var w = document.getElementById('dwp'); if (!w) return;
  ['front', 'side', 'back'].forEach(function (k) {
    var s = w.querySelector('[data-dwp-slot="' + k + '"]'); if (!s) return;
    s.querySelector('small').textContent = PH[k] ? tx('added') : tx('tap');
    var im = s.querySelector('img');
    if (PH[k] && !im) { im = document.createElement('img'); im.alt = ''; s.appendChild(im); }
    if (im) im.src = PH[k];
  });
}
function openPhotos() {
  PENDING_PH = false; FIX = true; card(); phCss(); PH = { front: '', side: '', back: '' };
  var w = document.getElementById('dwp'); if (w) w.remove();
  w = document.createElement('div'); w.id = 'dwp'; w.setAttribute('role', 'dialog'); w.setAttribute('aria-modal', 'true');
  var slots = ['front', 'side', 'back'].map(function (k) {
    return '<label class="dwp-s" data-dwp-slot="' + k + '"><b>' + esc(tx(k)) + '</b><small>' + esc(tx('tap')) + '</small><input type="file" accept="image/*" hidden data-dwp-file="' + k + '"></label>';
  }).join('');
  w.innerHTML = '<div class="dwp-b"><h3>' + esc(tx('ph_t')) + '</h3><p>' + esc(tx('ph_p')) + '</p>' + slots +
    '<div class="dwp-m" id="dwp-msg"></div><button type="button" class="go" data-dwp="save">' + esc(tx('save')) + '</button><button type="button" class="no" data-dwp="close">' + esc(tx('cancel')) + '</button></div>';
  document.body.appendChild(w);
}
function closePhotos() {
  var w = document.getElementById('dwp'); if (w) w.remove();
  FIX = false; refresh();
}
function onFile(inp) {
  var k = inp.getAttribute('data-dwp-file'), f = inp.files && inp.files[0]; if (!f || !k) return;
  BUSY++; phMsg(tx('up'));
  upload(f, 'vehicle_' + k).then(function (u) { PH[k] = u; phMsg(''); }).catch(function (e) { PH[k] = ''; phMsg(e.message || tx('fail')); }).then(function () { BUSY--; phDraw(); });
}
function savePhotos() {
  if (BUSY) { phMsg(tx('up')); return; }
  if (!PH.front || !PH.side || !PH.back) { phMsg(tx('need3')); return; }
  phMsg(tx('up'));
  api('vehicle_photos_save', { front: PH.front, side: PH.side, back: PH.back }).then(function (r) {
    if (r && r.success) { closePhotos(); } else phMsg((r && r.message) || tx('fail'));
  });
}

document.addEventListener('click', function (e) {
  var t = e.target && e.target.closest ? e.target.closest('[data-dw],[data-dwp]') : null; if (!t) return;
  var a = t.getAttribute('data-dw');
  if (a === 'again') { refresh(); }
  else if (a === 'out') { try { if (window.Auth && Auth.logout) Auth.logout(); } catch (x) { } }
  else if (a === 'fix') { window.etelDriverWaitFix(FIXREQ && FIXREQ.items); }
  else if (t.getAttribute('data-dwp') === 'save') savePhotos();
  else if (t.getAttribute('data-dwp') === 'close') closePhotos();
});
document.addEventListener('change', function (e) {
  var t = e.target; if (t && t.getAttribute && t.getAttribute('data-dwp-file')) onFile(t);
});

function start() {
  if (!token()) return;
  guard();
  refresh();
}
function boot() { if (typeof Auth !== 'undefined') start(); else window.addEventListener('etel:bundle-ready', start, { once: true }); }
if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot); else boot();
})();
