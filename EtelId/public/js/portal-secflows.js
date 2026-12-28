/* Etel-ID member security sheets (Premium v2, M1): change password, two-step sign-in, Face / fingerprint.
   Moved out of portal.php and portal-main.js with the SAME server calls and fields (etelid_auth_change_password, etelid_2fa_*,
   etelid_webauthn_*). Messages use classes (no inline colours). Two buttons ask a second tap instead of a browser confirm box. */
(function () {
  'use strict';
  function $(id) { return document.getElementById(id); }
  var host = $('eid-sheets'); if (!host) return;
  document.body.appendChild(host);           /* out of the page container, so nothing can cover it */
  var AJAX = host.getAttribute('data-ajax'), NONCE = host.getAttribute('data-nonce');

  /* same call the old panels used: urlencoded, action + nonce + the fields in the given order */
  function post(action, params) {
    params = params || {};
    var body = 'action=' + encodeURIComponent(action) + '&nonce=' + encodeURIComponent(NONCE);
    Object.keys(params).forEach(function (k) { body += '&' + encodeURIComponent(k) + '=' + encodeURIComponent(params[k]); });
    return fetch(AJAX, { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, body: body })
      .then(function (r) { return r.json(); })
      .catch(function (e) { return { success: false, data: { message: 'Network error: ' + e.message } }; });
  }
  function say(id, text, kind) { var el = $(id); el.textContent = text || ''; el.className = 'eid-sh-msg' + (text ? ' show ' + (kind || 'info') : ''); }
  function msgOf(res, fallback) { return (res && res.data && res.data.message) ? res.data.message : fallback; }

  /* ---- sheets: open, close, Escape, focus ---- */
  var openId = '', lastFocus = null;
  function open(id) {
    var el = $(id); if (!el) return;
    lastFocus = document.activeElement; openId = id; el.hidden = false; document.body.style.overflow = 'hidden';
    var c = el.querySelectorAll('.eid-sh-panel:not([hidden]) input, .eid-sh-panel:not([hidden]) select, input:not([type=hidden]), select, .eid-sheet-go'), t = null;
    for (var i = 0; i < c.length && !t; i++) if (c[i].getBoundingClientRect().width > 0) t = c[i];
    if (t && t.focus) t.focus();
  }
  function close(id) {
    var el = $(id || openId); if (!el) return;
    el.hidden = true; openId = ''; document.body.style.overflow = '';
    if (lastFocus && lastFocus.focus) { try { lastFocus.focus(); } catch (e) { /* ignore */ } }
  }
  host.addEventListener('click', function (e) {
    var c = e.target.closest ? e.target.closest('[data-close]') : null;
    if (c) { var sh = c.closest('.eid-sheet'); if (sh) { if (sh.id === 'eid-sh-2fa') closeTwoFa(); else close(sh.id); } return; }
    var eye = e.target.closest ? e.target.closest('[data-eye]') : null;
    if (eye) { var i = $(eye.getAttribute('data-eye')); if (i) i.type = (i.type === 'password') ? 'text' : 'password'; }
  });
  document.addEventListener('keydown', function (e) {
    if (!openId) return;
    if (e.key === 'Escape') { if (openId === 'eid-sh-2fa') closeTwoFa(); else close(openId); return; }
    if (e.key === 'Tab') {                    /* keep Tab inside the open sheet */
      var f = $(openId).querySelectorAll('button:not([disabled]), input:not([type=hidden])'); var vis = [];
      for (var i = 0; i < f.length; i++) if (f[i].getBoundingClientRect().width > 0) vis.push(f[i]);
      if (!vis.length) return;
      var a = vis[0], z = vis[vis.length - 1];
      if (e.shiftKey && document.activeElement === a) { e.preventDefault(); z.focus(); }
      else if (!e.shiftKey && document.activeElement === z) { e.preventDefault(); a.focus(); }
    }
  });
  /* a button that asks for a second tap (browser confirm boxes fail in app web views) */
  function twoTap(btn, armedText, run) {
    if (btn._armed) { btn._armed = false; clearTimeout(btn._t); btn.classList.remove('armed'); btn.textContent = btn._orig; run(); return; }
    btn._orig = btn.textContent; btn._armed = true; btn.classList.add('armed'); btn.textContent = armedText;
    btn._t = setTimeout(function () { btn._armed = false; btn.classList.remove('armed'); btn.textContent = btn._orig; }, 4000);
  }

  /* ================= change password ================= */
  window.eidChangePw = function () {
    say('eid-sh-pw-msg', '');
    open('eid-sh-pw');
  };
  $('eid-sh-pw-go').addEventListener('click', function () {
    var old = $('pw-old').value, nw = $('pw-new').value, cfm = $('pw-cfm').value, btn = this, lbl = $('eid-sh-pw-lbl');
    if (!old || !nw || !cfm) { say('eid-sh-pw-msg', 'Please fill in all fields.', 'err'); return; }
    if (nw.length < 6) { say('eid-sh-pw-msg', 'Password must be at least 6 characters.', 'err'); return; }
    if (nw !== cfm) { say('eid-sh-pw-msg', 'Passwords do not match.', 'err'); return; }
    btn.disabled = true; lbl.textContent = 'Updating...'; say('eid-sh-pw-msg', '');
    post('etelid_auth_change_password', { old_password: old, new_password: nw, confirm_password: cfm }).then(function (res) {
      if (res.success) {
        say('eid-sh-pw-msg', 'Password updated.', 'ok');
        $('pw-old').value = ''; $('pw-new').value = ''; $('pw-cfm').value = '';
        setTimeout(function () { if (openId === 'eid-sh-pw') close('eid-sh-pw'); }, 1600);
      } else say('eid-sh-pw-msg', msgOf(res, 'Error. Try again.'), 'err');
      btn.disabled = false; lbl.textContent = 'Update password';
    });
  });

  /* ================= two-step sign-in ================= */
  function view(which) { ['off', 'setup', 'codes', 'on'].forEach(function (v) { $('sh-2fa-' + v).hidden = (v !== which); }); }
  function tfMsg(text, ok) { say('eid-sh-2fa-msg', text, ok ? 'ok' : 'err'); }
  window.openTwoFaModal = function (e) {
    if (e && e.preventDefault) e.preventDefault();
    tfMsg('', true); view(''); open('eid-sh-2fa');
    post('etelid_2fa_status', {}).then(function (res) {
      if (!res.success) { tfMsg(msgOf(res, 'Could not load.'), false); return; }
      if (res.data.enabled) { $('sh-2fa-left').textContent = res.data.backup_left + ' of 8 backup codes left.'; view('on'); } else view('off');
      var t = $('eid-sh-2fa').querySelector('.eid-sh-panel:not([hidden]) input'); if (t) t.focus();
    });
  };
  function closeTwoFa() {
    close('eid-sh-2fa');
    $('sh-2fa-pw').value = ''; $('sh-2fa-code').value = ''; $('sh-2fa-manage-code').value = ''; $('sh-2fa-secret').textContent = ''; $('sh-2fa-qr').textContent = ''; $('sh-2fa-codes-list').textContent = '';
  }
  window.closeTwoFaModal = closeTwoFa;
  function showCodes(codes) { $('sh-2fa-codes-list').textContent = codes.join('\n'); view('codes'); }
  $('sh-2fa-begin').addEventListener('click', function () {
    post('etelid_2fa_begin', { password: $('sh-2fa-pw').value }).then(function (res) {
      if (!res.success) { tfMsg(msgOf(res, 'Could not start.'), false); return; }
      $('sh-2fa-pw').value = ''; tfMsg('', true);
      /* the QR is drawn here in the browser: the key never goes to any outside service */
      var box = $('sh-2fa-qr'); box.textContent = '';
      try { var qr = qrcode(0, 'M'); qr.addData(res.data.uri); qr.make(); box.innerHTML = qr.createSvgTag({ cellSize: 4, margin: 2 }); } catch (err) { /* the typed key below still works */ }
      $('sh-2fa-secret').textContent = res.data.secret.replace(/(.{4})/g, '$1 ').trim();
      view('setup'); $('sh-2fa-code').focus();
    });
  });
  $('sh-2fa-enable').addEventListener('click', function () {
    post('etelid_2fa_enable', { code: $('sh-2fa-code').value }).then(function (res) {
      if (!res.success) { tfMsg(msgOf(res, 'That code is not right.'), false); return; }
      $('sh-2fa-code').value = ''; tfMsg('Two-step sign-in is on.', true); showCodes(res.data.backup_codes);
    });
  });
  $('sh-2fa-saved').addEventListener('click', function () {
    $('sh-2fa-codes-list').textContent = ''; $('sh-2fa-left').textContent = '8 of 8 backup codes left.'; tfMsg('', true); view('on');
  });
  $('sh-2fa-copy').addEventListener('click', function () {
    var txt = $('sh-2fa-codes-list').textContent;
    if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(txt).then(function () { tfMsg('Copied.', true); }, function () { tfMsg('Could not copy. Select the codes and copy them.', false); });
    else tfMsg('Could not copy. Select the codes and copy them.', false);
  });
  $('sh-2fa-newcodes').addEventListener('click', function () {
    post('etelid_2fa_backup_codes', { code: $('sh-2fa-manage-code').value }).then(function (res) {
      if (!res.success) { tfMsg(msgOf(res, 'That code is not right.'), false); return; }
      $('sh-2fa-manage-code').value = ''; tfMsg('New backup codes created. The old ones no longer work.', true); showCodes(res.data.backup_codes);
    });
  });
  $('sh-2fa-disable').addEventListener('click', function () {
    twoTap(this, 'Tap again to turn off', function () {
      post('etelid_2fa_disable', { code: $('sh-2fa-manage-code').value }).then(function (res) {
        if (!res.success) { tfMsg(msgOf(res, 'That code is not right.'), false); return; }
        $('sh-2fa-manage-code').value = ''; tfMsg('Two-step sign-in is off.', true); view('off');
      });
    });
  });

  /* ================= Face / fingerprint (WebAuthn) ================= */
  function b64urlToBuf(s) {
    s = s.replace(/-/g, '+').replace(/_/g, '/'); while (s.length % 4) s += '=';
    var bin = atob(s), buf = new Uint8Array(bin.length); for (var i = 0; i < bin.length; i++) buf[i] = bin.charCodeAt(i); return buf.buffer;
  }
  function bufToB64url(buf) {
    var bytes = new Uint8Array(buf), bin = ''; for (var i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]);
    return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  }
  function bioMsg(text, kind) { say('eid-sh-bio-msg', text, kind); }
  window.openBioRegisterModal = function (e) {
    if (e && e.preventDefault) e.preventDefault();
    bioMsg(''); open('eid-sh-bio');
    var btn = $('sh-bio-register-btn');
    if (!window.PublicKeyCredential) { bioMsg('Your browser does not support device biometrics. Try Safari on iPhone, Chrome on Android, or a recent desktop browser.', 'err'); btn.hidden = true; return; }
    Promise.resolve().then(function () { return PublicKeyCredential.isUserVerifyingPlatformAuthenticatorAvailable(); }).then(function (ok) {
      if (!ok) { bioMsg('No Face ID, Touch ID or fingerprint sensor was found on this device.', 'err'); btn.hidden = true; return; }
      btn.hidden = false; bioLoadDevices();
    }, function () { btn.hidden = false; bioLoadDevices(); });
  };
  window.closeBioRegisterModal = function () { close('eid-sh-bio'); };
  function bioLoadDevices() {
    var box = $('sh-bio-devices'); box.textContent = '';
    post('etelid_webauthn_devices', {}).then(function (res) {
      if (!res.success) return;
      var list = (res.data && res.data.devices) || []; if (!list.length) return;
      var h = document.createElement('h3'); h.textContent = 'Your devices (' + list.length + ' of ' + ((res.data && res.data.max) || 5) + ')'; box.appendChild(h);
      list.forEach(function (d) {
        var row = document.createElement('div'); row.className = 'eid-sh-dev';
        var info = document.createElement('div'), n = document.createElement('b'), s = document.createElement('span');
        n.textContent = d.label || 'Device'; s.textContent = d.last_used_at ? ('Last used ' + d.last_used_at) : (d.created_at ? ('Added ' + d.created_at) : '');
        info.appendChild(n); info.appendChild(s);
        var del = document.createElement('button'); del.type = 'button'; del.textContent = 'Remove';
        del.addEventListener('click', function () {
          twoTap(del, 'Tap again', function () {
            post('etelid_webauthn_remove', { credential_id: d.id }).then(function (r) {
              bioMsg(msgOf(r, r.success ? 'Removed.' : 'Could not remove.'), r.success ? 'ok' : 'err'); bioLoadDevices();
            });
          });
        });
        row.appendChild(info); row.appendChild(del); box.appendChild(row);
      });
    });
  }
  $('sh-bio-register-btn').addEventListener('click', function () {
    var btn = this; btn.disabled = true; bioMsg('Requesting options...', 'info');
    post('etelid_webauthn_register_options', {}).then(function (optRes) {
      if (!optRes.success) throw new Error(msgOf(optRes, 'Could not start registration.'));
      var opt = optRes.data;
      var publicKey = {
        challenge: b64urlToBuf(opt.challenge), rp: opt.rp,
        user: { id: b64urlToBuf(opt.user.id), name: opt.user.name, displayName: opt.user.displayName },
        pubKeyCredParams: opt.pubKeyCredParams, authenticatorSelection: opt.authenticatorSelection, attestation: opt.attestation, timeout: opt.timeout,
        excludeCredentials: (opt.excludeCredentials || []).map(function (c) { return { type: c.type, id: b64urlToBuf(c.id) }; })
      };
      bioMsg('Follow the prompt on your device...', 'info');
      return navigator.credentials.create({ publicKey: publicKey });
    }).then(function (cred) {
      var payload = { id: cred.id, rawId: bufToB64url(cred.rawId), type: cred.type, response: { clientDataJSON: bufToB64url(cred.response.clientDataJSON), attestationObject: bufToB64url(cred.response.attestationObject) } };
      bioMsg('Saving...', 'info');
      return post('etelid_webauthn_register_verify', { credential: JSON.stringify(payload) });
    }).then(function (v) {
      if (!v.success) throw new Error(msgOf(v, 'Could not save credential.'));
      try { localStorage.setItem('etelid_has_passkey', '1'); } catch (e) { /* not remembered */ }
      bioMsg(msgOf(v, 'Registered!'), 'ok'); bioLoadDevices();
      setTimeout(function () { if (openId === 'eid-sh-bio') close('eid-sh-bio'); }, 1600);
    }).catch(function (err) {
      bioMsg(err && err.name === 'NotAllowedError' ? 'Cancelled or timed out.' : ((err && err.message) || 'Registration failed.'), 'err');
    }).then(function () { btn.disabled = false; });
  });
  /* shared with the Connect & Pay accounts page (portal-accounts.js) */
  window.eidSheet = { open: open, close: close, post: post, say: say, twoTap: twoTap, msgOf: msgOf };
})();
