/* Continue with EtelID (hand-off sign-in). Plain ASCII.
   1. The button sends the browser to EtelID with a random secret (state) that only this tab knows.
   2. EtelID (where the person is signed in, two-step done there) sends the browser back to this page with a one-time code
      in the #fragment (never sent to a server). The fragment is wiped from the address bar at once.
   3. The code + our secret go to our server, which swaps them for the person with its service key. No password is typed here. */
(function () {
  'use strict';
  var ID_START = 'https://id.etel.et/wp-json/etelid/v1/sso/start', KEY = 'eg_sso_state', got = null;
  var h = location.hash || '';
  if (h.indexOf('etelid_code=') > -1) {
    var p = new URLSearchParams(h.slice(1));
    got = { code: p.get('etelid_code') || '', state: p.get('etelid_state') || '' };
    try { history.replaceState(null, '', location.pathname + location.search); } catch (e) { /* keep going */ }
  }
  function rnd() {
    var a = new Uint8Array(24); crypto.getRandomValues(a);
    return btoa(String.fromCharCode.apply(null, a)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  }
  function go() {
    var st = rnd(); sessionStorage.setItem(KEY, st);
    location.href = ID_START + '?app=gebeya&return=' + encodeURIComponent(location.origin + location.pathname) + '&state=' + encodeURIComponent(st);
  }
  async function redeem(g) {
    var want = sessionStorage.getItem(KEY); sessionStorage.removeItem(KEY);
    if (!want || want !== g.state || !/^[a-f0-9]{64}$/.test(g.code)) { loginErr('Sign-in expired. Please try again.'); return; }
    var raw = '';
    try {
      var r = await fetch(API + '?action=admin_etelid_sso_redeem', { method: 'POST', body: new URLSearchParams({ code: g.code, state: g.state }) });
      raw = await r.text();
      var d = JSON.parse(raw);
      if (d.ok) {
        TOKEN = d.data.token;
        localStorage.setItem('eg_admin_token', TOKEN);
        localStorage.setItem('eg_admin_ident', String(d.data.ident || 'etelid').toLowerCase());
        if (window.EtelDisplay && EtelDisplay.refreshUser) EtelDisplay.refreshUser();
        document.getElementById('login-screen').style.display = 'none';
        document.getElementById('app').style.display = 'flex';
        init();
      } else { loginErr(d.error || 'Sign-in failed'); }
    } catch (e) { loginErr('Could not finish the sign-in. Please try again.'); }
  }
  function addButton() {
    var b = document.getElementById('etelid-btn');
    if (!b || document.getElementById('eg-sso-btn')) return;
    var x = document.createElement('button');
    x.type = 'button'; x.id = 'eg-sso-btn'; x.className = 'login-btn'; x.style.marginTop = '.6rem';
    x.style.background = 'transparent'; x.style.border = '1px solid rgba(212,175,55,.6)'; x.style.color = '#F5E6A3';
    x.textContent = 'Continue with EtelID';
    x.onclick = go;
    b.parentNode.insertBefore(x, b.nextSibling);
    var n = document.createElement('p'); n.className = 'login-hint'; n.id = 'eg-sso-note';
    n.textContent = 'Already signed in to EtelID? Use this: no password is typed here.';
    x.parentNode.insertBefore(n, x.nextSibling);
  }
    /* ?sso=auto (from the "Which admin?" screen on admin.etel.et): start "Continue with EtelID" by itself, once per minute at most (no loop if EtelID refuses) */
  function autoStart() {
    if (got || !/[?&]sso=auto(&|$)/.test(location.search)) return;
    var AK = KEY + '_auto', last = 0; try { last = parseInt(sessionStorage.getItem(AK) || '0', 10) || 0; } catch (e) { /* ignore */ }
    if (Date.now() - last < 60000) return;
    try { sessionStorage.setItem(AK, String(Date.now())); } catch (e) { /* ignore */ }
    go();
  }
document.addEventListener('DOMContentLoaded', function () { addButton(); if (got) redeem(got); else autoStart(); });
})();
