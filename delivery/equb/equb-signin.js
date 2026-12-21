/* ETEL Equb - its own sign-in. The Equb page used to ask people to "log into an Etel app first" and read that app's sign-in from the browser.
   On its own name (equb.etel.et) there is no other app, so the page now signs the person in itself: the same call every ETEL app uses
   (etelid_login: phone or EtelID + password, and the authenticator code when the server asks). The token is saved under the same keys
   (etel_token, etel_user) as the other apps, so the rest of the page works as before. Nothing else about Equb changes. */
(function () {
'use strict';
var KEY_TOK = 'etel_token', KEY_USER = 'etel_user', ICONS = '../img/etel-icons.svg';
var S = { ident: '', pw: '', need2fa: false, err: '', done: null };
function ic(n) { return '<svg class="esl-ic" aria-hidden="true"><use href="' + ICONS + '#i-' + n + '"/></svg>'; }
function ls(k, v) { try { if (v === undefined) return localStorage.getItem(k); if (v === null) localStorage.removeItem(k); else localStorage.setItem(k, v); } catch (e) { /* private window */ } return null; }
function root() { return document.getElementById('esl'); }
function render() {
  var r = root(); if (!r) return;
  r.innerHTML = '<div class="esl"><main class="esl-in"><header class="esl-top"><div class="esl-bar"><span class="esl-logo">' + ic('users') + '</span><div class="esl-brand"><b>ETEL</b><small>Etel Group \u00b7 Hawassa</small></div></div>' +
    '<h1 class="esl-h1">Welcome to <span class="esl-gold">Equb</span></h1><p class="esl-tag">Save together with people you trust.</p><span class="esl-badge">' + ic('users') + 'Equb</span></header>' +
    '<section class="esl-sheet"><div class="esl-err" id="esl-err" role="alert" hidden></div>' +
    '<form id="esl-form" autocomplete="on"><label class="esl-f"><span>Etel ID or phone</span><div class="esl-w"><span class="esl-pre" id="esl-pre"><span class="esl-flag" aria-hidden="true"><i></i><i></i><i></i></span>+251</span>' +
    '<input class="esl-i" id="esl-id" name="ident" autocomplete="username" autocapitalize="off" spellcheck="false" placeholder="Phone or EtelID" required></div></label>' +
    '<label class="esl-f"><span>Password</span><div class="esl-w">' + ic('lock') + '<input class="esl-i" id="esl-pw" type="password" name="pw" autocomplete="current-password" placeholder="Enter password" required>' +
    '<button type="button" class="esl-eye" id="esl-eye" aria-label="Show password" aria-pressed="false">' + ic('eye') + '</button></div></label>' +
    '<label class="esl-f" id="esl-2fa" hidden><span>Authenticator code</span><div class="esl-w">' + ic('shield') + '<input class="esl-i" id="esl-code" name="totp" inputmode="numeric" autocomplete="one-time-code" maxlength="8"></div></label>' +
    '<div class="esl-row"><a class="esl-link" href="/EtelId/reset-password/" target="_blank" rel="noopener">Forgot password?</a></div>' +
    '<button class="esl-go" type="submit" id="esl-go">Sign in</button></form>' +
    '<ul class="esl-trust"><li>' + ic('shield') + '<span>Secure EtelID</span></li></ul></section></main></div>';
  var id = document.getElementById('esl-id'), pw = document.getElementById('esl-pw');
  id.value = S.ident; pw.value = S.pw;
  id.addEventListener('input', function () { S.ident = id.value; var p = document.getElementById('esl-pre'); if (p) p.hidden = !/^[0-9 +]*$/.test(id.value); });
  pw.addEventListener('input', function () { S.pw = pw.value; });
  document.getElementById('esl-eye').addEventListener('click', function () { var show = pw.type === 'password'; pw.type = show ? 'text' : 'password'; this.setAttribute('aria-pressed', String(show)); this.setAttribute('aria-label', show ? 'Hide password' : 'Show password'); });
  document.getElementById('esl-form').addEventListener('submit', submit);
  paint();
  (S.need2fa ? document.getElementById('esl-code') : id).focus();
}
function paint() {
  var e = document.getElementById('esl-err'); if (e) { e.hidden = !S.err; e.textContent = S.err; }
  var f = document.getElementById('esl-2fa'); if (f) f.hidden = !S.need2fa;
  var p = document.getElementById('esl-pre'), id = document.getElementById('esl-id'); if (p && id) p.hidden = !/^[0-9 +]*$/.test(id.value);
}
function submit(ev) {
  ev.preventDefault();
  var btn = document.getElementById('esl-go'), code = document.getElementById('esl-code');
  btn.disabled = true; btn.textContent = 'Signing in...';
  var body = { action: 'etelid_login', identifier: S.ident.replace(/\s/g, ''), password: S.pw, totp_code: code ? code.value.trim() : '' };
  fetch(API, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) })
    .then(function (r) { return r.json(); })
    .then(function (j) {
      btn.disabled = false; btn.textContent = 'Sign in';
      if (j && j.success && j.data && j.data.token) {
        ls(KEY_TOK, j.data.token); ls(KEY_USER, JSON.stringify(j.data.user || {}));
        S.pw = ''; S.err = ''; S.need2fa = false; hide(); if (S.done) S.done(); return;
      }
      if (j && j.requires_2fa) S.need2fa = true;
      S.err = (j && j.message) ? j.message : 'Could not sign in. Check your details.'; paint();
      var c2 = document.getElementById('esl-code'); if (S.need2fa && c2) c2.focus();
    })
    .catch(function () { btn.disabled = false; btn.textContent = 'Sign in'; S.err = 'Cannot reach the server. Check your internet and try again.'; paint(); });
}
function hide() { document.body.classList.remove('esl-on'); var so = document.getElementById('signout-btn'); if (so) so.style.display = ''; var r = root(); if (r) r.innerHTML = ''; }
window.EqubSignIn = {
  show: function (onDone, msg) {
    S.done = onDone; S.err = msg || ''; S.need2fa = false; S.pw = '';
    var so = document.getElementById('signout-btn'); if (so) so.style.display = 'none';
    var l = document.getElementById('loading'); if (l) l.style.display = 'none';
    document.body.classList.add('esl-on'); render();
  },
  signOut: function () { ls(KEY_TOK, null); ls(KEY_USER, null); S.ident = ''; var a = document.getElementById('app'); if (a) { a.style.display = 'none'; a.innerHTML = ''; } window.EqubSignIn.show(S.done); }
};
})();
