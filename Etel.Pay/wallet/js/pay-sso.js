/* Continue with EtelID (hand-off sign-in) for the Etel Pay sign-in page. Plain ASCII.
   1. The button sends the browser to EtelID with a random secret (state) that only this tab knows.
   2. EtelID (where the person is signed in, two-step done there) sends the browser back here with a one-time code in the
      #fragment (never sent to a server). The fragment is wiped from the address bar at once.
   3. The code + our secret go to our server, which swaps them for the person with its service key. No password is typed or sent.
   Paying still needs the wallet PIN (or the member's own choice); this only signs in. */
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
  function say(msg) {
    if (typeof showErr === 'function') showErr(msg);
    else alert(msg);
  }
  // Etel-ID only returns to the listed addresses, and this page also opens as / or /login.
  function backTo() {
    var base = location.hostname === 'pay.etel.et' ? '/wallet' : '/Etel.Pay/wallet';
    return location.origin + base + '/login.html';
  }
  function go() {
    var st = rnd(); sessionStorage.setItem(KEY, st);
    location.href = ID_START + '?app=etelpay&return=' + encodeURIComponent(backTo()) + '&state=' + encodeURIComponent(st);
  }
  async function redeem(g) {
    var want = sessionStorage.getItem(KEY); sessionStorage.removeItem(KEY);
    if (!want || want !== g.state || !/^[a-f0-9]{64}$/.test(g.code)) { say('Sign-in expired. Please try again.'); return; }
    try {
      var j = await EP_API.call('ep_login_etelid_sso', { code: g.code, state: g.state });
      if (j && j.success && j.data && j.data.token) {
        EP_CORE.saveToken(j.data.token, j.data.phone || '');
        EP_CORE.nav('wallet');
        return;
      }
      say((j && j.data && j.data.message) || 'Sign-in failed. Please try again.');
    } catch (e) { say('Could not finish the sign-in. Please try again.'); }
  }
  function addButton() {
    var own = document.getElementById('ep-sso-btn');
    if (own) { own.onclick = go; return; }   // the page draws the button itself (new sign-in)
    var b = document.getElementById('etelid-btn-hero');
    if (!b) return;
    var x = document.createElement('button');
    x.type = 'button'; x.id = 'ep-sso-btn'; x.className = b.className; x.style.width = '100%'; x.style.marginTop = '8px';
    x.style.background = 'transparent'; x.style.border = '1px solid rgba(212,175,55,.6)';
    x.textContent = 'Continue with EtelID (no password here)';
    x.onclick = go;
    b.parentNode.insertBefore(x, b.nextSibling);
  }
    /* ?sso=auto (from the "Which admin?" screen on admin.etel.et): start "Continue with EtelID" by itself, once per minute at most (no loop if EtelID refuses) */
  function autoStart() {
    if (got || !/[?&]sso=auto(&|$)/.test(location.search)) return;
    var AK = KEY + '_auto', last = 0; try { last = parseInt(sessionStorage.getItem(AK) || '0', 10) || 0; } catch (e) { /* ignore */ }
    if (Date.now() - last < 60000) return;
    try { sessionStorage.setItem(AK, String(Date.now())); } catch (e) { /* ignore */ }
    go();
  }
function start() { addButton(); if (got) redeem(got); else autoStart(); }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else start();
})();
