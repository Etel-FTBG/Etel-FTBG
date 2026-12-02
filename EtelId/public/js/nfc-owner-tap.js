/* NFC card page: when the person who signed in IS the card owner, show a
   "Freeze my card" button. The password is sent again and checked by the server. */
(function () {
  'use strict';
  var C = window.ETELID_NFC_EM;
  if (!C || !C.token) return;
  window.ETELID_NFC_OWNER = {
    show: function (ident, pass) {
      var host = document.getElementById('nfc-revealed');
      if (!host || document.getElementById('nfc-own-box')) return;
      var box = document.createElement('div');
      box.id = 'nfc-own-box';
      box.style.cssText = 'margin:0 0 16px;padding:12px 14px;border-radius:14px;border:1px solid rgba(212,175,55,.5);text-align:center;';
      box.innerHTML = '<div style="font-size:12px;margin:0 0 8px;opacity:.85;">This is your card. Lost it? Freeze it now.</div>'
        + '<button type="button" id="nfc-own-freeze" style="width:100%;padding:12px 14px;border-radius:14px;border:1px solid #1f7bff;'
        + 'background:#1f4fd8;color:#fff;font-weight:800;font-size:13px;letter-spacing:1px;text-transform:uppercase;cursor:pointer;">'
        + '\u2744\uFE0F Freeze my card</button><div id="nfc-own-msg" style="font-size:12.5px;margin-top:8px;"></div>';
      host.insertBefore(box, host.firstChild);
      var btn = document.getElementById('nfc-own-freeze');
      var msg = document.getElementById('nfc-own-msg');
      var armed = false, timer = null;
      btn.addEventListener('click', function () {
        if (!armed) {
          armed = true;
          btn.textContent = 'Tap again to FREEZE';
          timer = setTimeout(function () { armed = false; btn.textContent = '\u2744\uFE0F Freeze my card'; }, 6000);
          return;
        }
        clearTimeout(timer);
        btn.disabled = true;
        btn.textContent = 'Please wait...';
        var body = 'action=etelid_nfc_tap_freeze&nonce=' + encodeURIComponent(C.nonce)
          + '&token=' + encodeURIComponent(C.token) + '&identifier=' + encodeURIComponent(ident)
          + '&password=' + encodeURIComponent(pass);
        fetch(C.ajax, { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, body: body })
          .then(function (r) { return r.json(); })
          .then(function (res) {
            if (res && res.success) {
              btn.style.display = 'none';
              msg.style.color = '#2e7d32';
              msg.textContent = 'Your card is frozen. To use it again, open your EtelID portal > My NFC Card > Unfreeze.';
            } else {
              armed = false; btn.disabled = false; btn.textContent = '\u2744\uFE0F Freeze my card';
              msg.style.color = '#c62828';
              msg.textContent = (res && res.data && res.data.message) || 'Could not freeze. Please try again.';
            }
          })
          .catch(function () {
            armed = false; btn.disabled = false; btn.textContent = '\u2744\uFE0F Freeze my card';
            msg.style.color = '#c62828';
            msg.textContent = 'No connection. Please try again.';
          });
      });
    }
  };
})();
