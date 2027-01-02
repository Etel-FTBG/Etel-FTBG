/* Etel-Madeya Admin, Settings: "SMS when 3 cars are left". Uses API, showTab, showNotification, escHtml. */
(function () {
  'use strict';
  function el(id) { return document.getElementById(id); }
  function toast(m, ok) { showNotification(escHtml(m), ok ? 'success' : 'error'); }
  function post(action, fields) {
    var fd = new FormData(); Object.keys(fields).forEach(function (k) { fd.append(k, fields[k]); });
    return fetch(API + '?action=' + action, { method: 'POST', body: fd }).then(function (r) { return r.json(); });
  }
  function show(d) {
    el('alSmsOn').checked = d.sms_on; el('alLimit').value = d.limit; el('alKey').value = '';
    el('alKeyState').textContent = d.has_key ? '(a key is saved)' : '(no key yet)';
    el('alUsed').textContent = 'Today: ' + d.used_today + ' SMS used, ' + d.failed_today + ' failed.';
  }
  function load() { fetch(API + '?action=get_alert_config', { cache: 'no-store' }).then(function (r) { return r.json(); }).then(function (d) { if (d.success) show(d); }).catch(function () { el('alUsed').textContent = 'Could not load.'; }); }
  var orig = window.showTab;
  window.showTab = function (name) { orig.apply(this, arguments); if (name === 'settings') load(); };
  el('alSave').onclick = function () {
    post('save_alert_config', { sms_on: el('alSmsOn').checked ? 1 : 0, sms_key: el('alKey').value.trim(), limit: el('alLimit').value || 0 })
      .then(function (d) { toast(d.message || 'Failed', d.success); if (d.success) show(d); }).catch(function () { toast('No connection', false); });
  };
  el('alTest').onclick = function () {
    var b = this; b.disabled = true;
    post('test_alert_sms', { phone: el('alPhone').value.trim() }).then(function (d) { toast(d.message || 'Failed', d.success); }).catch(function () { toast('No connection', false); }).then(function () { b.disabled = false; });
  };
})();
