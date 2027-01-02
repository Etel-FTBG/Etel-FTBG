/* Etel-ID Reset password (Premium v2). Same two server actions and fields as before:
   etelid_forgot_password (identifier, channel) and etelid_reset_password (identifier, code, new_password), both with the public nonce. */
(function () {
  'use strict';
  function $(id) { return document.getElementById(id); }
  var root = $('eid-rp'); if (!root) return;
  var AJAX = root.getAttribute('data-ajax'), NONCE = root.getAttribute('data-nonce');
  var identifier = '', timer = null;

  function showErr(msg) {
    $('rp-err-text').textContent = msg; $('rp-err').classList.add('show'); window.scrollTo(0, 0);
  }
  function clearErr() { $('rp-err').classList.remove('show'); }
  function post(fields) {
    var body = Object.keys(fields).map(function (k) { return encodeURIComponent(k) + '=' + encodeURIComponent(fields[k]); }).join('&');
    return fetch(AJAX, { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, credentials: 'same-origin', body: body }).then(function (r) { return r.json(); });
  }
  function channel() { var c = document.querySelector('input[name="rp-channel"]:checked'); return c ? c.value : 'auto'; }

  /* channel chips */
  var chips = root.querySelectorAll('.eid-rp-ch');
  root.querySelectorAll('input[name="rp-channel"]').forEach(function (r) {
    r.addEventListener('change', function () { chips.forEach(function (c) { c.classList.toggle('on', c.querySelector('input').checked); }); });
  });

  function startCooldown() {
    var s = 60, btn = $('rp-resend-btn');
    btn.disabled = true; $('rp-resend-lbl').textContent = 'Resend code in'; $('rp-resend-timer').textContent = s; $('rp-resend-s').hidden = false;
    if (timer) clearInterval(timer);
    timer = setInterval(function () {
      s--; $('rp-resend-timer').textContent = s;
      if (s <= 0) { clearInterval(timer); btn.disabled = false; $('rp-resend-lbl').textContent = 'Resend code'; $('rp-resend-timer').textContent = ''; $('rp-resend-s').hidden = true; }
    }, 1000);
  }

  function sendCode() {
    clearErr();
    var id = $('rp-identifier').value.trim();
    if (!id) { showErr('Enter your phone number or Etel-ID.'); return; }
    var btn = $('rp-send-btn'); btn.disabled = true; $('rp-send-txt').textContent = 'Sending...';
    post({ action: 'etelid_forgot_password', nonce: NONCE, identifier: id, channel: channel() }).then(function (res) {
      btn.disabled = false; $('rp-send-txt').textContent = 'Send reset code';
      if (!res.success) { showErr((res.data && res.data.message) || 'Something went wrong. Please try again.'); return; }
      /* "success" can still mean nothing was sent (wait, or contact support): stay on step 1 and say so */
      if (res.data && (res.data.wait_seconds || res.data.contact_support)) { showErr(res.data.message); return; }
      identifier = id;
      $('rp-step2-sub').textContent = (res.data && res.data.message) || 'Enter the code we sent you, and choose a new password';
      $('rp-step-1').hidden = true; $('rp-step-2').hidden = false;
      $('rp-dot-1').className = 'eid-reg-dot done'; $('rp-dot-2').className = 'eid-reg-dot active';
      $('rp-code').focus(); $('rp-resend-btn').hidden = channel() === 'office'; startCooldown();
    }).catch(function () { btn.disabled = false; $('rp-send-txt').textContent = 'Send reset code'; showErr('No connection. Please try again.'); });
  }

  /* A code that came later (the office calls back): open step 2 without asking for a new one. */
  function haveCode() {
    clearErr();
    var id = $('rp-identifier').value.trim();
    if (!id) { showErr('Enter your phone number or Etel-ID.'); return; }
    identifier = id;
    $('rp-step2-sub').textContent = 'Enter your code, and choose a new password';
    $('rp-step-1').hidden = true; $('rp-step-2').hidden = false;
    $('rp-dot-1').className = 'eid-reg-dot done'; $('rp-dot-2').className = 'eid-reg-dot active';
    $('rp-resend-btn').hidden = true;
    $('rp-code').focus();
  }

  function resend() {
    var btn = $('rp-resend-btn'); btn.disabled = true; $('rp-resend-lbl').textContent = 'Sending...'; $('rp-resend-timer').textContent = ''; $('rp-resend-s').hidden = true;
    post({ action: 'etelid_forgot_password', nonce: NONCE, identifier: identifier, channel: channel() }).then(function (res) {
      if (res.success && res.data && (res.data.wait_seconds || res.data.contact_support)) { showErr(res.data.message); btn.disabled = false; $('rp-resend-lbl').textContent = 'Resend code'; return; }
      if (res.success) startCooldown();
      else { showErr((res.data && res.data.message) || 'Could not resend the code.'); btn.disabled = false; $('rp-resend-lbl').textContent = 'Resend code'; }
    }).catch(function () { showErr('No connection. Please try again.'); btn.disabled = false; $('rp-resend-lbl').textContent = 'Resend code'; });
  }

  function strength() {
    var pw = $('rp-new-password').value, score = 0;
    if (pw.length >= 8) score++;
    if (pw.length >= 10 && /[A-Z]/.test(pw) && /[0-9]/.test(pw)) score++;
    if (pw.length >= 10 && /[^A-Za-z0-9]/.test(pw) && /[A-Z]/.test(pw) && /[0-9]/.test(pw)) score++;
    var fill = $('rp-strength-fill'), lbl = $('rp-strength-lbl');
    var names = ['Weak', 'Good', 'Strong'], cls = ['weak', 'good', 'strong'];
    if (!pw.length) { fill.style.width = '0'; lbl.textContent = ''; lbl.className = 'eid-pw-strength-lbl'; return; }
    var i = Math.max(score - 1, 0);
    fill.style.width = ((i + 1) * 33.4) + '%'; fill.className = 'eid-pw-strength-fill ' + cls[i];
    lbl.textContent = names[i]; lbl.className = 'eid-pw-strength-lbl ' + cls[i];
  }

  function setPassword() {
    clearErr();
    var code = $('rp-code').value.trim(), np = $('rp-new-password').value, cp = $('rp-confirm-password').value;
    if (!code || code.length !== 6) { showErr('Enter the 6-digit code.'); return; }
    if (!np || np.length < 8) { showErr('Password must be at least 8 characters.'); return; }
    if (np !== cp) { showErr('Passwords do not match.'); return; }
    var btn = $('rp-reset-btn'); btn.disabled = true; $('rp-reset-txt').textContent = 'Updating...';
    post({ action: 'etelid_reset_password', nonce: NONCE, identifier: identifier, code: code, new_password: np }).then(function (res) {
      btn.disabled = false; $('rp-reset-txt').textContent = 'Set new password';
      if (!res.success) { showErr((res.data && res.data.message) || 'Something went wrong. Please try again.'); return; }
      if (timer) clearInterval(timer);
      root.querySelector('.eid-reg-dots').hidden = true; $('rp-step-2').hidden = true; $('rp-done').hidden = false; window.scrollTo(0, 0);
    }).catch(function () { btn.disabled = false; $('rp-reset-txt').textContent = 'Set new password'; showErr('No connection. Please try again.'); });
  }

  root.querySelectorAll('.eid-pw-toggle').forEach(function (b) {
    b.addEventListener('click', function () { var i = $(b.getAttribute('data-for')); i.type = (i.type === 'password') ? 'text' : 'password'; });
  });
  $('rp-send-btn').addEventListener('click', sendCode);
  $('rp-resend-btn').addEventListener('click', resend);
  $('rp-have-btn').addEventListener('click', haveCode);
  $('rp-reset-btn').addEventListener('click', setPassword);
  $('rp-new-password').addEventListener('input', strength);
  $('rp-identifier').addEventListener('keydown', function (e) { if (e.key === 'Enter') sendCode(); });
  $('rp-confirm-password').addEventListener('keydown', function (e) { if (e.key === 'Enter') setPassword(); });
  $('rp-code').addEventListener('input', function (e) { e.target.value = e.target.value.replace(/[^0-9]/g, ''); });
})();
