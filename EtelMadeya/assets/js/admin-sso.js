/* Continue with EtelID (hand-off sign-in) for the Madeya admin sign-in. Plain ASCII.
   The button sends the browser to EtelID with a random secret (state) kept only in this tab.
   EtelID returns a one-time code in the #fragment; the fragment is wiped at once. The code and
   the secret go to our server, which swaps them for the person and runs the same checks as the
   password sign-in. No password is typed or sent on this path. */
(function () {
  'use strict';
  var ID_START = 'https://id.etel.et/wp-json/etelid/v1/sso/start', KEY = 'etel_sso_state', got = null;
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
    location.href = ID_START + '?app=madeya-admin&return=' + encodeURIComponent(location.origin + location.pathname) + '&state=' + encodeURIComponent(st);
  }
  function fail(msg) {
    var d = document.getElementById('loginError');
    if (d) { d.textContent = msg; d.style.display = 'block'; }
  }
  async function redeem(g) {
    var want = sessionStorage.getItem(KEY); sessionStorage.removeItem(KEY);
    if (!want || want !== g.state || !/^[a-f0-9]{64}$/.test(g.code)) { fail('Sign-in expired. Please try again.'); return; }
    try {
      var fd = new FormData();
      fd.append('action', 'admin_etelid_sso');
      fd.append('code', g.code);
      fd.append('state', g.state);
      var res = await fetch(API, { method: 'POST', body: fd });
      var data = await res.json();
      if (data && data.success) { currentAdmin = data.admin; showMainPanel(); }
      else { fail((data && data.message) || 'Sign-in failed. Please try again.'); }
    } catch (e) { fail('Could not finish the sign-in. Please try again.'); }
  }
  function addButton() {
    var f = document.getElementById('etelidLoginForm');
    if (!f || document.getElementById('madeya-sso-btn')) return;
    var x = document.createElement('button');
    x.type = 'button'; x.id = 'madeya-sso-btn'; x.className = 'btn-block';
    x.style.cssText = 'width:100%;margin-bottom:10px;padding:12px;background:transparent;color:inherit;border:1px solid rgba(212,175,55,.6);border-radius:10px;cursor:pointer;font:inherit';
    x.textContent = 'Continue with EtelID (no password here)';
    x.onclick = go;
    f.parentNode.insertBefore(x, f);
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
