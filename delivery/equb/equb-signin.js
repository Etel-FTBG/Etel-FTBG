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
var TXT = {
  en: {"brand": "Etel Group \u00b7 Hawassa", "title": "Welcome to Equb", "tag": "Save together with people you trust.", "badge": "Equb", "id": "Etel ID or phone", "ph_id": "Phone or EtelID", "pw": "Password", "ph_pw": "Enter password", "code": "Authenticator code", "forgot": "Forgot password?", "show": "Show password", "hide": "Hide password", "go": "Sign in", "busy": "Signing in...", "err": "Could not sign in. Check your details.", "offline": "Cannot reach the server. Check your internet and try again.", "secure": "Secure EtelID", "out": "Sign out"},
  am: {"brand": "\u12a2\u1275\u12a4\u120d \u130d\u1229\u1355 \u00b7 \u1203\u12cb\u1233", "title": "\u12a5\u1295\u12b3\u1295 \u12c8\u12f0 \u12a5\u1241\u1265", "tag": "\u12a8\u121a\u1270\u121b\u1218\u1291\u1263\u1278\u12cd \u1230\u12ce\u127d \u130b\u122d \u1260\u130b\u122b \u12ed\u1246\u1325\u1261\u1362", "badge": "\u12a5\u1241\u1265", "id": "\u12e8\u12a2\u1275\u12a4\u120d \u1218\u1273\u12c8\u1242\u12eb \u12c8\u12ed\u121d \u1235\u120d\u12ad", "ph_id": "\u1235\u120d\u12ad \u12c8\u12ed\u121d \u12e8\u12a2\u1275\u12a4\u120d \u1218\u1273\u12c8\u1242\u12eb", "pw": "\u12e8\u12ed\u1208\u134d \u1243\u120d", "ph_pw": "\u12e8\u12ed\u1208\u134d \u1243\u120d \u12eb\u1235\u1308\u1261", "code": "\u12e8\u121b\u1228\u130b\u1308\u132b \u12ae\u12f5", "forgot": "\u12e8\u12ed\u1208\u134d \u1243\u120d \u1228\u1231?", "show": "\u12e8\u12ed\u1208\u134d \u1243\u120d \u12a0\u1233\u12ed", "hide": "\u12e8\u12ed\u1208\u134d \u1243\u120d \u12f0\u1265\u1245", "go": "\u130d\u1263", "busy": "\u1260\u1218\u130d\u1263\u1275 \u120b\u12ed...", "err": "\u1218\u130d\u1263\u1275 \u12a0\u120d\u1270\u127b\u1208\u121d\u1362 \u1218\u1228\u1303\u12ce\u1295 \u12eb\u1228\u130b\u130d\u1321\u1362", "offline": "\u12a2\u1295\u1270\u122d\u1294\u1275 \u12e8\u1208\u121d\u1362 \u130d\u1295\u1299\u1290\u1275\u12ce\u1295 \u12eb\u1228\u130b\u130d\u1321 \u12a5\u1293 \u12a5\u1295\u12f0\u1308\u1293 \u12ed\u121e\u12ad\u1229\u1362", "secure": "\u12f0\u1205\u1295\u1290\u1271 \u12e8\u1270\u1320\u1260\u1240", "out": "\u12cd\u1323"}
};
function lang() { return ls('etel_lang') === 'am' ? 'am' : 'en'; }   // etel_lang is the choice every ETEL app shares; other languages show English for now
function t(k) { return TXT[lang()][k] || TXT.en[k]; }
function esc(x) { return String(x).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/"/g, '&quot;'); }
function root() { return document.getElementById('esl'); }
function render() {
  var r = root(); if (!r) return;
  var tt = t('title'), i = tt.lastIndexOf(' '), head = i > -1 ? tt.slice(0, i + 1) : '', last = tt.slice(i + 1);
  r.innerHTML = '<div class="esl"><main class="esl-in"><header class="esl-top"><div class="esl-bar"><span class="esl-logo">' + ic('users') + '</span><div class="esl-brand"><b>ETEL</b><small>' + esc(t('brand')) + '</small></div></div>' +
    '<h1 class="esl-h1">' + esc(head) + '<span class="esl-gold">' + esc(last) + '</span></h1><p class="esl-tag">' + esc(t('tag')) + '</p><span class="esl-badge">' + ic('users') + esc(t('badge')) + '</span></header>' +
    '<section class="esl-sheet"><div class="esl-err" id="esl-err" role="alert" hidden></div>' +
    '<form id="esl-form" autocomplete="on"><label class="esl-f"><span>' + esc(t('id')) + '</span><div class="esl-w"><span class="esl-pre" id="esl-pre"><span class="esl-flag" aria-hidden="true"><i></i><i></i><i></i></span>+251</span>' +
    '<input class="esl-i" id="esl-id" name="ident" autocomplete="username" autocapitalize="off" spellcheck="false" placeholder="' + esc(t('ph_id')) + '" required></div></label>' +
    '<label class="esl-f"><span>' + esc(t('pw')) + '</span><div class="esl-w">' + ic('lock') + '<input class="esl-i" id="esl-pw" type="password" name="pw" autocomplete="current-password" placeholder="' + esc(t('ph_pw')) + '" required>' +
    '<button type="button" class="esl-eye" id="esl-eye" aria-label="' + esc(t('show')) + '" aria-pressed="false">' + ic('eye') + '</button></div></label>' +
    '<label class="esl-f" id="esl-2fa" hidden><span>' + esc(t('code')) + '</span><div class="esl-w">' + ic('shield') + '<input class="esl-i" id="esl-code" name="totp" inputmode="numeric" autocomplete="one-time-code" maxlength="8"></div></label>' +
    '<div class="esl-row"><a class="esl-link" href="/EtelId/reset-password/" target="_blank" rel="noopener">' + esc(t('forgot')) + '</a></div>' +
    '<button class="esl-go" type="submit" id="esl-go">' + esc(t('go')) + '</button></form>' +
    '<ul class="esl-trust"><li>' + ic('shield') + '<span>' + esc(t('secure')) + '</span></li></ul></section></main></div>';
  var id = document.getElementById('esl-id'), pw = document.getElementById('esl-pw');
  id.value = S.ident; pw.value = S.pw;
  id.addEventListener('input', function () { S.ident = id.value; var p = document.getElementById('esl-pre'); if (p) p.hidden = !/^[0-9 +]*$/.test(id.value); });
  pw.addEventListener('input', function () { S.pw = pw.value; });
  document.getElementById('esl-eye').addEventListener('click', function () { var show = pw.type === 'password'; pw.type = show ? 'text' : 'password'; this.setAttribute('aria-pressed', String(show)); this.setAttribute('aria-label', show ? t('hide') : t('show')); });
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
  btn.disabled = true; btn.textContent = t('busy');
  var body = { action: 'etelid_login', identifier: S.ident.replace(/\s/g, ''), password: S.pw, totp_code: code ? code.value.trim() : '' };
  fetch(API, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) })
    .then(function (r) { return r.json(); })
    .then(function (j) {
      btn.disabled = false; btn.textContent = t('go');
      if (j && j.success && j.data && j.data.token) {
        ls(KEY_TOK, j.data.token); ls(KEY_USER, JSON.stringify(j.data.user || {}));
        S.pw = ''; S.err = ''; S.need2fa = false; hide(); if (S.done) S.done(); return;
      }
      if (j && j.requires_2fa) S.need2fa = true;
      S.err = (j && j.message) ? j.message : t('err'); paint();
      var c2 = document.getElementById('esl-code'); if (S.need2fa && c2) c2.focus();
    })
    .catch(function () { btn.disabled = false; btn.textContent = t('go'); S.err = t('offline'); paint(); });
}
function hide() { document.body.classList.remove('esl-on'); var so = document.getElementById('signout-btn'); if (so) { so.style.display = ''; so.textContent = t('out'); } var r = root(); if (r) r.innerHTML = ''; }
function langChanged() { var so = document.getElementById('signout-btn'); if (so) so.textContent = t('out'); if (document.body.classList.contains('esl-on')) { var e = document.getElementById('esl-id'), p = document.getElementById('esl-pw'); if (e) S.ident = e.value; if (p) S.pw = p.value; render(); } }
window.addEventListener('etel:lang', langChanged);
window.addEventListener('storage', function (ev) { if (ev.key === 'etel_lang') langChanged(); });
window.EqubSignIn = {
  show: function (onDone, msg) {
    S.done = onDone; S.err = msg || ''; S.need2fa = false; S.pw = '';
    var so = document.getElementById('signout-btn'); if (so) so.style.display = 'none';
    var l = document.getElementById('loading'); if (l) l.style.display = 'none';
    document.body.classList.add('esl-on'); render(); langChanged();
  },
  signOut: function () { ls(KEY_TOK, null); ls(KEY_USER, null); S.ident = ''; var a = document.getElementById('app'); if (a) { a.style.display = 'none'; a.innerHTML = ''; } window.EqubSignIn.show(S.done); }
};
langChanged();   // the Sign out button follows the saved language from the start
})();
