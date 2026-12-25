/* Etel-ID Emergency info: save the switches and fields (existing action etelid_nfc_emerg_save). */
(function () {
  'use strict';
  function $(id) { return document.getElementById(id); }
  window.eidEmergSave = function (btn) {
    var box = $('eid-emerg-view'); if (!box) return;
    var msg = $('em-msg'); msg.textContent = ''; btn.disabled = true;
    var d = { action: 'etelid_nfc_emerg_save', nonce: box.getAttribute('data-nonce'),
      on: $('em-on').checked ? '1' : '0', blood: $('em-blood').value, notes: $('em-notes').value, c_name: $('em-cname').value, c_phone: $('em-cphone').value,
      show_blood: $('em-show-blood').checked ? '1' : '0', show_notes: $('em-show-notes').checked ? '1' : '0', show_contact: $('em-show-contact').checked ? '1' : '0' };
    var body = Object.keys(d).map(function (k) { return encodeURIComponent(k) + '=' + encodeURIComponent(d[k]); }).join('&');
    fetch(box.getAttribute('data-ajax'), { method: 'POST', credentials: 'same-origin', headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, body: body })
      .then(function (r) { return r.json(); })
      .then(function (r) {
        btn.disabled = false;
        if (r && r.success) { msg.textContent = d.on === '1' ? 'Saved. Emergency info is ON.' : 'Saved. Emergency info is OFF.'; }
        else msg.textContent = (r && r.data && r.data.message) || 'Could not save. Please try again.';
      })
      .catch(function () { btn.disabled = false; msg.textContent = 'No connection. Please try again.'; });
  };
})();
