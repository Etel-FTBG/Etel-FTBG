/* Portal "Emergency Info": opt-in. What a finder sees after tapping the card.
   Uses the portal's own _eidPanel() and _eidPanelMsg() helpers. */
(function () {
  'use strict';
  var body = document.getElementById('p-emerg-body');
  if (!body || typeof _eidPanel !== 'function') return;

  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  var TYPES = ['', 'A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-'];

  function render(v) {
    var on = !!(v && v.on);
    var h = '<p style="font-size:12px;color:var(--g5);margin:0 0 12px;">'
      + 'If you are hurt, a helper can tap your card and press <b>Emergency info</b>. '
      + 'They do <b>not</b> need to sign in. They see ONLY what you fill in below: no name, no photo, no address. '
      + 'It is <b>off</b> until you turn it on.</p>';
    h += '<label style="display:flex;align-items:center;gap:10px;margin:0 0 14px;font-size:13px;font-weight:700;">'
      + '<input type="checkbox" id="p-em-on"' + (on ? ' checked' : '') + ' style="width:20px;height:20px;"> Show my emergency info when my card is tapped</label>';
    h += '<div style="font-size:11px;letter-spacing:1.2px;text-transform:uppercase;color:var(--g5);margin:0 0 4px;">Blood type</div>';
    h += '<select id="p-em-blood" class="p-pw-input" style="width:100%;margin-bottom:10px;">';
    for (var i = 0; i < TYPES.length; i++) {
      h += '<option value="' + TYPES[i] + '"' + ((v && v.blood === TYPES[i]) ? ' selected' : '') + '>' + (TYPES[i] || 'Not shared') + '</option>';
    }
    h += '</select>';
    h += '<div style="font-size:11px;letter-spacing:1.2px;text-transform:uppercase;color:var(--g5);margin:0 0 4px;">Allergies or conditions (short)</div>';
    h += '<input type="text" id="p-em-notes" class="p-pw-input" maxlength="200" placeholder="Example: allergic to penicillin; diabetic" value="' + esc(v && v.notes) + '" style="width:100%;margin-bottom:10px;">';
    h += '<div style="font-size:11px;letter-spacing:1.2px;text-transform:uppercase;color:var(--g5);margin:0 0 4px;">Emergency contact</div>';
    h += '<div style="display:flex;gap:8px;margin-bottom:12px;flex-wrap:wrap;">'
      + '<input type="text" id="p-em-cname" class="p-pw-input" maxlength="60" placeholder="Name (example: my brother)" value="' + esc(v && v.c_name) + '" style="flex:1 1 140px;">'
      + '<input type="tel" id="p-em-cphone" class="p-pw-input" maxlength="20" placeholder="09..." value="' + esc(v && v.c_phone) + '" style="flex:1 1 120px;"></div>';
    h += '<button type="button" class="p-pw-btn" id="p-em-save" style="width:100%;">Save emergency info</button>';
    h += '<div id="p-em-msg" class="p-pw-msg" style="display:none;"></div>';
    body.innerHTML = h;
    var save = document.getElementById('p-em-save');
    save.addEventListener('click', function () {
      save.disabled = true;
      _eidPanel('etelid_nfc_emerg_save', {
        on: document.getElementById('p-em-on').checked ? '1' : '0',
        blood: document.getElementById('p-em-blood').value,
        notes: document.getElementById('p-em-notes').value,
        c_name: document.getElementById('p-em-cname').value,
        c_phone: document.getElementById('p-em-cphone').value
      }).then(function (res) {
        save.disabled = false;
        if (res && res.success) { _eidPanelMsg('p-em-msg', res.data.on ? 'Saved. Emergency info is ON.' : 'Saved. Emergency info is OFF.', true); }
        else { _eidPanelMsg('p-em-msg', (res && res.data && res.data.message) || 'Could not save. Please reload and try again.', false); }
      });
    });
  }

  _eidPanel('etelid_nfc_emerg_get', {}).then(function (res) {
    if (res && res.success) { render(res.data); }
    else { body.innerHTML = '<p style="font-size:12.5px;color:var(--g5);margin:0;">Could not load. Please reload.</p>'; }
  });
})();
