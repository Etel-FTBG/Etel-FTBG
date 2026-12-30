/* Etel-ID - "Set a new password" screen (templates/portal/mustchange.php). Same server call as before. */
(function () {
  'use strict';
  var box = document.getElementById('etelid-mcp-overlay');
  if (!box) return;
  function $(i) { return document.getElementById(i); }
  var form = $('mcp-form'), go = $('mcp-submit'), lbl = $('mcp-submit-lbl');
  document.body.style.overflow = 'hidden';
  function say(text, kind) { var m = $('mcp-msg'); m.textContent = text; m.className = 'eid-sh-msg' + (text ? ' show ' + (kind || 'err') : ''); }
  function post(body) { body.append('nonce', box.getAttribute('data-nonce')); return fetch(box.getAttribute('data-ajax'), { method: 'POST', body: body, credentials: 'same-origin' }).then(function (r) { return r.json(); }); }

  [].forEach.call(box.querySelectorAll('[data-eye]'), function (b) {
    b.addEventListener('click', function () {
      var i = $(b.getAttribute('data-eye')), show = i.type === 'password', use = b.querySelector('use');
      i.type = show ? 'text' : 'password';
      b.setAttribute('aria-pressed', show ? 'true' : 'false');
      if (use) use.setAttribute('href', use.getAttribute('href').replace(/#i-[a-z-]+$/, show ? '#i-eye-off' : '#i-eye'));
    });
  });
  var RULES = { len: function (v) { return v.length >= 8; }, 'case': function (v) { return /[a-z]/.test(v) && /[A-Z]/.test(v); }, num: function (v) { return /[0-9]/.test(v); }, sym: function (v) { return /[^A-Za-z0-9]/.test(v); } };
  $('mcp-new').addEventListener('input', function () {
    var v = this.value;
    [].forEach.call(box.querySelectorAll('[data-rule]'), function (li) { li.classList.toggle('met', RULES[li.getAttribute('data-rule')](v)); });
  });
  $('mcp-confirm').addEventListener('input', function () {
    if (!this.value) say('');
    else if (this.value === $('mcp-new').value) say('Passwords match.', 'ok');
    else if (this.value.length >= $('mcp-new').value.length) say('Passwords do not match.');
    else say('');
  });
  function busy(on) { go.disabled = on; lbl.textContent = on ? 'Saving...' : 'Save new password'; }
  form.addEventListener('submit', function (e) {
    e.preventDefault();
    var o = $('mcp-old').value, n = $('mcp-new').value, c = $('mcp-confirm').value;
    if (!o) { say('Enter your temporary password.'); $('mcp-old').focus(); return; }
    if (n.length < 8) { say('New password must be at least 8 characters.'); $('mcp-new').focus(); return; }
    if (n !== c) { say('Passwords do not match.'); $('mcp-confirm').focus(); return; }
    var fd = new FormData();
    fd.append('action', 'etelid_auth_change_password'); fd.append('old_password', o); fd.append('new_password', n); fd.append('confirm_password', c);
    busy(true); say('');
    post(fd).then(function (j) {
      if (j && j.success) { document.body.style.overflow = ''; box.remove(); return; }
      busy(false); say((j && j.data && j.data.message) || 'Could not change password.');
    }).catch(function () { busy(false); say('Network error. Please try again.'); });
  });
  $('mcp-signout').addEventListener('click', function () {
    var fd = new FormData(); fd.append('action', 'etelid_auth_logout');
    function leave(j) { window.location.href = (j && j.success && j.data && j.data.redirect) || box.getAttribute('data-login'); }
    post(fd).then(leave).catch(function () { say('Network error. Please try again.'); });
  });
  box.addEventListener('keydown', function (e) {   /* keep Tab inside */
    if (e.key !== 'Tab') return;
    var f = box.querySelectorAll('input, button:not([disabled])'), a = f[0], z = f[f.length - 1];
    if (e.shiftKey && document.activeElement === a) { e.preventDefault(); z.focus(); }
    else if (!e.shiftKey && document.activeElement === z) { e.preventDefault(); a.focus(); }
  });
  $('mcp-old').focus();
})();
