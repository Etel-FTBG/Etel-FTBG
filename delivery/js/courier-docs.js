/* ETEL Courier app - documents. A courier who signed up on their own sends ID, selfie, licence, emergency contact, plate and vehicle photos
   here, and fixes anything the admin asked for ("Ask for changes"). Shows: a banner when the admin asked for a fix, a "Send my documents"
   button inside the waiting-for-approval card (courier-approval.js), and one form. Server: courier_docs_get / courier_docs_save (CourierDocsController.php).
   Additive: no inline handlers; every server text goes through esc(). */
(function () {
'use strict';
var D = null, UP = {}, BUSY = 0, TIMER = null;
function esc(s) { return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'); }
function role() { try { var u = Auth.getUser(); return u && u.role; } catch (e) { return null; } }
function call(action, body) {
  return fetch(ETEL.api + '?action=' + action, { method: 'POST', headers: { 'Content-Type': 'application/json', 'Authorization': 'Bearer ' + Auth.getToken() }, body: JSON.stringify(Object.assign({ action: action }, body || {})) })
    .then(function (r) { return r.json(); }).catch(function () { return { success: false, message: 'No connection. Try again.' }; });
}
function upload(file, type) {
  var fd = new FormData(); fd.append('image', file); fd.append('type', type);
  return fetch(ETEL.api.replace('boot.php', 'upload.php'), { method: 'POST', headers: { 'Authorization': 'Bearer ' + Auth.getToken() }, body: fd })
    .then(function (r) { return r.json(); }).then(function (j) { if (!j || !j.success || !j.data) throw new Error((j && j.message) || 'Upload failed'); return j.data.url; });
}
function names(keys) { var L = (D && D.labels) || {}; return (keys || []).map(function (k) { return L[k] || k; }); }
function fixItems() { return (D && D.fix && D.fix.status === 'open' && D.fix.items) ? D.fix.items : []; }

/* ---------- banner + waiting card button ---------- */
function banner() {
  var el = document.getElementById('cdx'), it = fixItems();
  if (!it.length) { if (el) el.remove(); return; }
  css();
  if (!el) {
    el = document.createElement('div'); el.id = 'cdx'; el.setAttribute('role', 'alert');
    el.style.cssText = 'position:fixed;left:10px;right:10px;top:10px;z-index:2147482000;background:#2b2147;border:1px solid #D4AF37;border-radius:14px;padding:12px 14px;color:#f4efe0;font-family:system-ui,sans-serif;font-size:14px;box-shadow:0 8px 28px rgba(0,0,0,.45)';
    document.body.appendChild(el);
  }
  el.innerHTML = '<b style="color:#F2CC6B">Please fix your documents</b><div style="margin:4px 0 8px;line-height:1.4">We need: ' + esc(names(it).join(', ')) + '.' + (D.fix.note ? ' ' + esc(D.fix.note) : '') + '</div>' +
    '<button type="button" data-cdx-open style="padding:9px 16px;border:0;border-radius:10px;background:#D4AF37;color:#1c1500;font-weight:700;cursor:pointer">Fix now</button>';
}
function capButton() {
  var box = document.getElementById('cap-box');
  if (!box || document.getElementById('cdx-cap') || !D) return;
  var anchor = document.getElementById('cap-again'); if (!anchor) return;
  var w = document.createElement('div'); w.id = 'cdx-cap'; w.style.cssText = 'margin:0 0 12px;padding:10px;border-radius:12px;background:rgba(255,255,255,.08);font-size:13px;line-height:1.45;text-align:left';
  var miss = D.missing || [];
  w.innerHTML = (miss.length ? '<b style="color:#F2CC6B">Still needed:</b> ' + esc(names(miss).join(', ')) + '.' : '<b style="color:#8be3a8">All documents sent.</b> We will check them soon.') +
    '<button type="button" data-cdx-open style="width:100%;margin-top:8px;padding:11px;border:0;border-radius:10px;background:#fff;color:#1c1500;font-weight:700;font-size:14px;cursor:pointer">' + (miss.length ? 'Send my documents' : 'Change my documents') + '</button>';
  anchor.parentNode.insertBefore(w, anchor);
}

/* ---------- form ---------- */
function photoField(key, label, hint, type, itemKey) {
  var have = D.have[key], up = UP[key], fix = fixItems().indexOf(itemKey) >= 0;
  return '<div class="cdf-f' + (fix ? ' fx' : '') + '"><span class="cdf-l">' + esc(label) + (fix ? ' <em>Please fix</em>' : '') + '</span>' +
    '<button type="button" class="cdf-up" data-pick="' + esc(key) + '">' + (up ? (up.url ? '✓ Ready to send. Change' : 'Uploading…') : (have ? '✓ Saved. Tap to change' : '📷 ' + esc(hint))) + '</button>' +
    '<input type="file" accept="image/*" hidden data-file="' + esc(key) + '" data-type="' + esc(type) + '"' + (key === 'selfie_url' ? ' capture="user"' : '') + '></div>';
}
function textField(key, label, ph, itemKey, extra) {
  var fix = fixItems().indexOf(itemKey) >= 0, v = (UP['t_' + key] != null) ? UP['t_' + key] : ((D.text && D.text[key]) || (key === 'plate_number' ? D.plate_number : '') || '');
  return '<label class="cdf-f' + (fix ? ' fx' : '') + '"><span class="cdf-l">' + esc(label) + (fix ? ' <em>Please fix</em>' : '') + '</span><input data-t="' + esc(key) + '" value="' + esc(v) + '" placeholder="' + esc(ph) + '" maxlength="100"' + (extra || '') + '></label>';
}
function css() {
  if (document.getElementById('cdf-css')) return;
  var s = document.createElement('style'); s.id = 'cdf-css';
  s.textContent = '#cdf{position:fixed;inset:0;z-index:2147483300;background:#121021;color:#f4efe0;font-family:system-ui,sans-serif;overflow:auto;-webkit-overflow-scrolling:touch}' +
    '#cdf .in{max-width:460px;margin:0 auto;padding:16px 16px 40px}#cdf h2{margin:0 0 4px;font-size:21px;color:#F2CC6B}#cdf p{margin:0 0 12px;opacity:.85;font-size:13px;line-height:1.45}' +
    '#cdf h3{margin:18px 0 8px;font-size:14px;color:#F2CC6B}.cdf-f{display:block;margin:0 0 12px;padding:8px;border-radius:10px;border:1px solid transparent}.cdf-f.fx{border-color:#D4AF37;background:rgba(212,175,55,.1)}' +
    '.cdf-l{display:block;font-size:13px;margin-bottom:5px}.cdf-l em{font-style:normal;color:#ffce54;font-weight:700;margin-left:6px}' +
    '#cdf input:not([type=file]),#cdf select{width:100%;box-sizing:border-box;padding:11px;border-radius:10px;border:1px solid rgba(255,255,255,.25);background:#1d1a31;color:#fff;font-size:15px}' +
    '.cdf-up{width:100%;padding:12px;border-radius:10px;border:1px dashed rgba(255,255,255,.4);background:transparent;color:#fff;font-size:14px;cursor:pointer}' +
    '.cdf-go{width:100%;padding:14px;border:0;border-radius:12px;background:linear-gradient(135deg,#D4AF37,#8B7230);color:#1c1500;font-weight:700;font-size:16px;cursor:pointer;margin-top:8px}' +
    '.cdf-x{width:100%;padding:12px;margin-top:8px;border:1px solid rgba(255,255,255,.3);border-radius:12px;background:transparent;color:inherit;font-size:14px;cursor:pointer}#cdf-msg{margin:10px 0 0;font-size:13px;color:#ffb4bc;min-height:18px}' +
    /* computer screens: the phone skin (courier-k9.css) does not apply and the page's theme painted these texts dark on the dark form */
    '@media (min-width:900px){html body #cdx#cdx div{color:#f4efe0!important;-webkit-text-fill-color:#f4efe0!important}html body #cdx#cdx b{color:#F2CC6B!important;-webkit-text-fill-color:#F2CC6B!important}' +
    'html body #cdf#cdf h2,html body #cdf#cdf h3{color:#F2CC6B!important;-webkit-text-fill-color:#F2CC6B!important}' +
    'html body #cdf#cdf p,html body #cdf#cdf p b,html body #cdf#cdf .cdf-l,html body #cdf#cdf .cdf-x{color:#f4efe0!important;-webkit-text-fill-color:#f4efe0!important}}';
  document.head.appendChild(s);
}
function readTexts() { var o = {}; Array.prototype.forEach.call(document.querySelectorAll('#cdf [data-t]'), function (i) { o[i.getAttribute('data-t')] = i.value; UP['t_' + i.getAttribute('data-t')] = i.value; }); return o; }
function openForm() {
  if (!D) return;
  css();
  var old = document.getElementById('cdf'), keep = old ? old.scrollTop : 0;
  if (old) readTexts();
  var el = old || document.createElement('div'); el.id = 'cdf'; el.setAttribute('role', 'dialog'); el.setAttribute('aria-modal', 'true');
  var types = D.id_types || {}, cur = (UP.t_id_type != null) ? UP.t_id_type : (D.text.id_type || 'national_id');
  /* 'etelid': the Fayda is on file in their Etel-ID (only the server sets it): nothing to send, unless the admin asked for a fix */
  var onFile = D.text.id_type === 'etelid' && fixItems().indexOf('id') < 0;
  if (cur === 'etelid') cur = 'national_id';
  var opts = Object.keys(types).filter(function (k) { return k !== 'etelid'; }).map(function (k) { return '<option value="' + esc(k) + '"' + (k === cur ? ' selected' : '') + '>' + esc(types[k]) + '</option>'; }).join('');
  var h = '<div class="in"><h2>Your documents</h2><p>Send clear photos. An ETEL admin checks them before you can start work. Your details are private.</p>';
  if (D.fix && D.fix.status === 'open') h += '<p style="color:#ffce54"><b>The admin asked you to fix:</b> ' + esc(names(D.fix.items).join(', ')) + '.' + (D.fix.note ? ' ' + esc(D.fix.note) : '') + '</p>';
  h += '<h3>Identity</h3>' + (onFile ? '<p>✓ Your Fayda ID is on file in your Etel-ID. Nothing to send.</p>' :
    '<label class="cdf-f' + (fixItems().indexOf('id') >= 0 ? ' fx' : '') + '"><span class="cdf-l">Kind of ID</span><select data-t="id_type">' + opts + '</select></label>' +
    textField('id_number', 'ID number', 'ID number', 'id') + photoField('id_photo_url', 'ID photo', 'Take a photo of your ID', 'courier_id', 'id')) +
    photoField('selfie_url', 'Selfie (your face)', 'Take a selfie', 'courier_selfie', 'selfie');
  if (D.needs_licence) h += '<h3>Driving licence</h3>' + textField('licence_number', 'Licence number', 'Licence number', 'licence') + photoField('licence_photo_url', 'Licence photo', 'Photo of your licence', 'courier_licence', 'licence');
  if (D.needs_plate || D.needs_vehicle_photos) h += '<h3>Vehicle</h3>';
  if (D.needs_plate) h += textField('plate_number', 'Plate number', 'e.g. 1 SD 10181', 'plate');
  if (D.needs_vehicle_photos) h += photoField('front', 'Vehicle front', 'Photo of the front', 'vehicle_front', 'vehicle_photos') + photoField('side', 'Vehicle side', 'Photo of the side', 'vehicle_side', 'vehicle_photos') + photoField('back', 'Vehicle back', 'Photo of the back', 'vehicle_back', 'vehicle_photos');
  h += '<h3>Emergency contact</h3>' + textField('emergency_name', 'Name', 'Who we call if something happens', 'emergency') + textField('emergency_phone', 'Phone', '09...', 'emergency', ' inputmode="tel"') + textField('address', 'Home address (optional)', 'Kebele, area', 'other') +
    '<div id="cdf-msg" role="status"></div><button type="button" class="cdf-go" data-save>Send to ETEL</button><button type="button" class="cdf-x" data-close>Close</button></div>';
  el.innerHTML = h;
  if (!old) document.body.appendChild(el);
  el.scrollTop = keep;
}
function msg(t) { var m = document.getElementById('cdf-msg'); if (m) m.textContent = t || ''; }
function save() {
  if (BUSY) { msg('Please wait: a photo is still uploading.'); return; }
  var t = readTexts(), body = {}, k;
  ['id_type', 'id_number', 'licence_number', 'emergency_name', 'emergency_phone', 'address', 'plate_number'].forEach(function (f) { if (t[f] != null && String(t[f]).trim() !== '') body[f] = t[f]; });
  ['id_photo_url', 'selfie_url', 'licence_photo_url', 'front', 'side', 'back'].forEach(function (f) { if (UP[f] && UP[f].url) body[f] = UP[f].url; });
  msg('Sending...');
  call('courier_docs_save', body).then(function (r) {
    if (!r || !r.success) { msg((r && r.message) || 'Could not save. Try again.'); return; }
    UP = {};
    var miss = r.data.missing || [];
    load(function () {
      closeForm();
      var n = document.getElementById('cdx-cap'); if (n) n.remove();
      capButton(); banner();
      if (miss.length) { try { alert('Saved. Still needed: ' + names(miss).join(', ') + '.'); } catch (e) {} }
    });
  });
}
function closeForm() { var f = document.getElementById('cdf'); if (f) f.remove(); }
function pick(key, file, type) {
  if (!file || !/^image\//.test(file.type)) { msg('Choose a picture file.'); return; }
  var f = { url: '' }; UP[key] = f; BUSY++; openForm();
  upload(file, type).then(function (u) { f.url = u; msg(''); }).catch(function (e) { delete UP[key]; msg(e.message); }).then(function () { BUSY--; openForm(); });
}

/* ---------- data ---------- */
function load(cb) {
  call('courier_docs_get', {}).then(function (r) {
    if (r && r.success && r.data) { D = r.data; banner(); capButton(); autoOpen(); if (D.approval_status === 'pending' && !TIMER) TIMER = setInterval(function () { load(); }, 90000); }
    if (cb) cb();
  });
}
function autoOpen() {
  try {
    if (D.approval_status === 'approved' && !fixItems().length) return;
    if (!(D.missing || []).length && !fixItems().length) return;
    if (sessionStorage.getItem('cdx_auto')) return;
    sessionStorage.setItem('cdx_auto', '1'); openForm();
  } catch (e) {}
}
document.addEventListener('click', function (e) {
  var t = e.target && e.target.closest ? e.target : null; if (!t) return;
  var b;
  if ((b = t.closest('[data-cdx-open]'))) { openForm(); return; }
  if (!document.getElementById('cdf') || !document.getElementById('cdf').contains(t)) return;
  if ((b = t.closest('[data-pick]'))) { var i = document.querySelector('#cdf [data-file="' + b.getAttribute('data-pick') + '"]'); if (i) i.click(); return; }
  if (t.closest('[data-save]')) { save(); return; }
  if (t.closest('[data-close]')) closeForm();
});
document.addEventListener('change', function (e) {
  var i = e.target; if (!i || !i.getAttribute || i.getAttribute('data-file') == null) return;
  pick(i.getAttribute('data-file'), i.files && i.files[0], i.getAttribute('data-type'));
});
function start() {
  if (typeof Auth === 'undefined' || !Auth.isLoggedIn() || role() !== 'courier') return;
  load();
  try { new MutationObserver(function () { capButton(); }).observe(document.body, { childList: true, subtree: true }); } catch (e) {}
}
if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else start();
})();
