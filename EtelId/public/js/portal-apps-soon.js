/* Etel-ID admin "Apps coming soon" dialog. Server calls: etelid_panel_apps_soon_get and etelid_panel_apps_soon_save { soon: "ride,pay" }
   (Super Admin only). Uses the portal's own _eidPanel helper. Names from the server are shown as text. */
(function () {
  'use strict';
  var box = document.getElementById('eid-apps-modal');
  if (!box || typeof _eidPanel !== 'function') return;
  function $(id) { return document.getElementById(id); }
  function msg(text, kind) { var m = $('eid-apps-msg'); m.hidden = !text; m.className = 'eap-msg ' + (kind || ''); m.textContent = text || ''; }
  function render(apps) {
    var box2 = $('eid-apps-list'); box2.textContent = '';
    apps.forEach(function (a) {
      var l = document.createElement('label'); l.className = 'eap-check';
      var i = document.createElement('input'); i.type = 'checkbox'; i.value = a.slug; i.checked = !!a.soon;
      var s = document.createElement('span'); s.textContent = a.label;
      l.appendChild(i); l.appendChild(s); box2.appendChild(l);
    });
  }
  function load() {
    $('eid-apps-list').textContent = 'Loading...'; msg('');
    _eidPanel('etelid_panel_apps_soon_get', {}).then(function (res) {
      if (res && res.success) render(res.data.apps || []); else { $('eid-apps-list').textContent = ''; msg((res && res.data && res.data.message) || 'Could not load.', 'err'); }
    });
  }
  window.openAppsSoonModal = function (e) { if (e) e.preventDefault(); box.style.display = 'flex'; document.body.style.overflow = 'hidden'; load(); };
  window.closeAppsSoonModal = function () { box.style.display = 'none'; document.body.style.overflow = ''; };
  box.addEventListener('click', function (e) { if (e.target === box) window.closeAppsSoonModal(); });
  window.saveAppsSoon = function () {
    var on = Array.prototype.map.call($('eid-apps-list').querySelectorAll('input:checked'), function (i) { return i.value; });
    var btn = $('eid-apps-save'); btn.disabled = true; msg('');
    _eidPanel('etelid_panel_apps_soon_save', { soon: on.join(',') }).then(function (res) {
      btn.disabled = false;
      if (res && res.success) { render(res.data.apps || []); msg('Saved. Members see the change on their next visit.', 'ok'); }
      else msg((res && res.data && res.data.message) || 'Could not save.', 'err');
    });
  };
})();
