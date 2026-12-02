/* NFC card page: "Emergency info" button for a helper. No sign-in needed.
   The server shows data only if the owner turned it on. */
(function () {
  'use strict';
  var C = window.ETELID_NFC_EM;
  var gate = document.getElementById('nfc-step-gate');
  if (!C || !C.token || !gate) return;

  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  var wrap = document.createElement('div');
  wrap.style.cssText = 'margin:0 0 16px;text-align:center;';
  wrap.innerHTML = '<button type="button" id="nfc-em-btn" style="width:100%;padding:12px 14px;border-radius:14px;'
    + 'border:1px solid rgba(239,68,68,.55);background:rgba(239,68,68,.12);color:#ffb4b4;font-weight:800;'
    + 'font-size:13px;letter-spacing:1px;text-transform:uppercase;cursor:pointer;">\uD83C\uDFE5 Emergency info</button>'
    + '<div id="nfc-em-out" style="display:none;margin-top:10px;text-align:left;padding:12px 14px;border-radius:14px;'
    + 'border:1px solid rgba(239,68,68,.4);background:rgba(239,68,68,.08);font-size:14px;line-height:1.55;"></div>';
  gate.insertBefore(wrap, gate.firstChild);

  var btn = document.getElementById('nfc-em-btn');
  var out = document.getElementById('nfc-em-out');
  btn.addEventListener('click', function () {
    if (out.style.display === 'block') { out.style.display = 'none'; return; }
    btn.disabled = true;
    out.style.display = 'block';
    out.textContent = 'Loading...';
    var body = 'action=etelid_nfc_emerg_view&token=' + encodeURIComponent(C.token);
    fetch(C.ajax, { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, body: body })
      .then(function (r) { return r.json(); })
      .then(function (res) {
        btn.disabled = false;
        if (!res || !res.success) { out.textContent = (res && res.data && res.data.message) || 'Not available.'; return; }
        var d = res.data, h = '';
        if (d.blood) h += '<div><b>Blood type:</b> ' + esc(d.blood) + '</div>';
        if (d.notes) h += '<div><b>Allergies / conditions:</b> ' + esc(d.notes) + '</div>';
        if (d.c_phone) {
          h += '<div><b>Call:</b> ' + (d.c_name ? esc(d.c_name) + ' ' : '')
            + '<a href="tel:' + esc(d.c_phone) + '" style="color:#ffd27a;font-weight:800;">' + esc(d.c_phone) + '</a></div>';
        }
        out.innerHTML = h;
      })
      .catch(function () { btn.disabled = false; out.textContent = 'No connection. Please try again.'; });
  });
})();
