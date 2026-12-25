/* Etel-ID Security center: sign a device out, sign out all others, change password. */
(function () {
  'use strict';
  function box() { return document.getElementById('eid-security-view'); }
  function say(m) { var n = document.getElementById('eid-sec-msg'); if (n) n.textContent = m || ''; }
  function post(action, data, done) {
    var b = box(); if (!b) return;
    var body = 'action=' + encodeURIComponent(action) + '&nonce=' + encodeURIComponent(b.getAttribute('data-nonce'));
    for (var k in data) if (data.hasOwnProperty(k)) body += '&' + encodeURIComponent(k) + '=' + encodeURIComponent(data[k]);
    fetch(b.getAttribute('data-ajax'), { method: 'POST', credentials: 'same-origin', headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, body: body })
      .then(function (r) { return r.json(); }).then(done)
      .catch(function () { done({ success: false, data: { message: 'Network error. Please try again.' } }); });
  }
  function refresh() {
    var rows = document.querySelectorAll('#eid-sec-devices .eid-sec-dev'), others = 0;
    for (var i = 0; i < rows.length; i++) if (!rows[i].getAttribute('data-current')) others++;
    var all = document.getElementById('eid-sec-all'); if (all) all.style.display = others ? '' : 'none';
  }
  window.eidDeviceOut = function (id, btn) {
    btn.disabled = true; say('');
    post('etelid_devices_revoke', { id: id }, function (r) {
      if (r && r.success) { var row = btn.closest('.eid-sec-dev'); if (row) row.parentNode.removeChild(row); refresh(); say('Device signed out.'); }
      else { btn.disabled = false; say((r && r.data && r.data.message) || 'Could not sign that device out.'); }
    });
  };
  window.eidDevicesOthers = function (btn) {
    btn.disabled = true; say('');
    post('etelid_devices_revoke_others', {}, function (r) {
      btn.disabled = false;
      if (r && r.success) {
        var rows = document.querySelectorAll('#eid-sec-devices .eid-sec-dev');
        for (var i = 0; i < rows.length; i++) if (!rows[i].getAttribute('data-current')) rows[i].parentNode.removeChild(rows[i]);
        refresh(); say('Other devices signed out.');
      } else say((r && r.data && r.data.message) || 'Could not sign the other devices out.');
    });
  };
  /* The change-password panel lives under "More tools" on Home until the Profile step moves it. */
  window.eidChangePw = function () {
    if (window.eidView) window.eidView('home');
    var m = document.getElementById('eid-more'); if (m) m.open = true;
    var p = document.getElementById('p-pw-panel');
    if (p && !p.classList.contains('open') && typeof window.togglePw === 'function') window.togglePw();
    if (p) p.scrollIntoView();
  };
})();
