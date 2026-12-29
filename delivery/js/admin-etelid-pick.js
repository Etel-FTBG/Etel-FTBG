/* ETEL Admin - the first step of the Courier and Driver desks: find the person by their Etel-ID (phone number, Etel Code or Etel-ID) instead of typing
   them in again. The name and phone come from EtelID (the server reads them again when saving); they sign in with their Etel-ID password.
   A Fayda ID is not required: the desk vouches for the person. Data: admin_etelid_person, admin_register_courier / admin_register_driver. */
(function () {
'use strict';
var K = window.AdminKit;
if (!K || window.EtelIdPick) return;
var esc = K.esc;

function html(D) {
  var p = D.person;
  var out = '<div class="dv-f" data-f="eid-q"><span>Phone number, Etel Code or Etel-ID <em>*</em></span><div class="dv-pw"><input id="eid-q" class="ak-in" autocomplete="off" value="' + esc(D.q || '') + '" placeholder="09XXXXXXXX or E1234 or ET-2026-00001">' +
    '<button type="button" class="ak-btn gold" data-eid-find>Find</button></div><small id="eid-note" data-h="They need an Etel-ID with a verified phone number." role="status">They need an Etel-ID with a verified phone number.</small></div>';
  if (!p) return out;
  out += '<div class="dv-box" style="margin-top:0"><div style="font-weight:800;font-size:16px">' + esc(p.full_name) + '</div><div class="ak-fh" style="margin:2px 0">' + esc(p.phone) + ' · ' + esc(p.etel_id) + '</div>' +
    '<div class="ak-fh" style="margin:0">' + (D.business ? (p.fayda ? 'Fayda ID is on file in their Etel-ID.' : 'No Fayda ID on their Etel-ID yet. Check an ID in person.') :
    'From their Etel-ID: ' + esc([p.photo ? 'photo' : '', p.fayda ? 'Fayda ID' : '', p.kin_phone ? 'emergency contact' : ''].filter(Boolean).join(', ') || 'name and phone only') + '. The steps ask only for the rest.' +
    (p.fayda ? '' : ' Check an ID in person.')) + '</div></div>';
  if (p.account === 'taken') out += '<p class="ak-fh" style="color:var(--red,#d6364a)">' + esc(p.account_text) + '</p>';
  else if (p.account === 'link') out += '<p class="ak-fh">They already have this account. Link it so they can sign in with their Etel-ID password.</p><button type="button" class="ak-btn gold" data-eid-link>Link account</button>';
  else if (p.account === 'upgrade') out += '<p class="ak-fh">Their customer account becomes this account too.</p>';
  return out;
}
/* true when the registration can go on with this person */
function ready(D) { return !!D.person && (D.person.account === 'new' || D.person.account === 'upgrade'); }
function why(D) { return !D.person ? 'Press Find first.' : D.person.account === 'link' ? 'Press Link account.' : D.person.account === 'taken' ? D.person.account_text : ''; }
/* puts what Etel-ID has into the form, and takes it out again when the person changes */
function drop(D) {
  if (D.selfie && D.selfie.etelid) D.selfie = null;
  (D.filled || []).forEach(function (k) { D[k] = ''; }); D.filled = [];
}
function fill(D, role) {
  var p = D.person;
  drop(D);
  if (p.photo) D.selfie = { url: 'etelid', preview: p.photo, etelid: true };
  var put = role === 'courier' ? (p.kin_phone ? { en: p.kin_name, ep: p.kin_phone.replace(/\s/g, '') } : {}) : role === 'driver' ? { lname: p.full_name, ldob: p.dob || '' } : {};
  Object.keys(put).forEach(function (k) { if (!D[k] && put[k]) { D[k] = put[k]; D.filled.push(k); } });
}
/* the selfie to send: '' for the Etel-ID photo, which the server copies itself */
function selfie(D) { return D.selfie && !D.selfie.etelid ? D.selfie.url || '' : ''; }
function note(text) { var n = document.getElementById('eid-note'); if (n) n.textContent = text; }
function find(D, role, redraw) {
  var i = document.getElementById('eid-q'), q = i ? i.value.trim() : '';
  if (!q) { note('Enter a phone number, Etel Code or Etel-ID.'); return; }
  D.q = q; D.person = null; D.name = ''; D.phone = ''; drop(D); note('Looking in EtelID…');
  K.api('admin_etelid_person', { q: q, role: role }).then(function (res) {
    if (D.q !== q) return;
    if (!K.okRes(res)) { redraw(); note(K.failText(res)); return; }
    D.person = K.data(res); D.name = D.person.full_name; D.phone = D.person.phone; fill(D, role); redraw();
  }).catch(function () { note('Could not reach the server. Try again.'); });
}
/* a typed change means the person shown is no longer the one asked for */
function typed(D) { var i = document.getElementById('eid-q'); if (i && D.person && i.value.trim() !== D.q) { D.person = null; D.name = ''; D.phone = ''; drop(D); return true; } return false; }
function link(D, role, btn, done) {
  btn.disabled = true;
  K.api(role === 'service_giver' ? 'admin_create_service_giver' : 'admin_register_' + role, { etel_id: D.person.etel_id }).then(function (res) {
    btn.disabled = false;
    if (!K.okRes(res)) { note(K.failText(res)); return; }
    done(K.data(res));
  }).catch(function () { btn.disabled = false; note('Could not reach the server. Try again.'); });
}
function message(D, app, openLine, after) {
  return 'Welcome to ETEL, ' + D.name + '! Your ' + app + ' account is ready.\n' + openLine + '\nSign in with your Etel-ID password and phone ' + D.phone + '.' + after;
}

window.EtelIdPick = { html: html, ready: ready, why: why, find: find, typed: typed, selfie: selfie, link: link, message: message };
})();
