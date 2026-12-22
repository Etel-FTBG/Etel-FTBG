/* Continue with EtelID (hand-off sign-in) for the admin sign-in page. Plain ASCII.
   1. The button sends the browser to EtelID with a random secret (state) that only this tab knows.
   2. EtelID (where the person is signed in, two-step done there) sends the browser back here with a one-time code in the
      #fragment (never sent to a server). The fragment is wiped from the address bar at once.
   3. The code + our secret go to our server, which swaps them for the person with its service key and runs the same
      checks as the password sign-in. No password is typed or sent on this path. */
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
    location.href = ID_START + '?app=delivery-admin&return=' + encodeURIComponent(location.origin + location.pathname) + '&state=' + encodeURIComponent(st);
  }
  async function redeem(g) {
    var want = sessionStorage.getItem(KEY); sessionStorage.removeItem(KEY);
    if (!want || want !== g.state || !/^[a-f0-9]{64}$/.test(g.code)) { showAlert('Sign-in expired. Please try again.'); return; }
    try {
      var res = await api('admin_etelid_sso', { code: g.code, state: g.state });
      if (!res || !res.success) { showAlert((res && res.message) || 'Sign-in failed. Please try again.'); return; }
      Auth.save(res.data);
      var u = Auth.getUser();
      if (!u || u.role !== 'admin') { showAlert('This sign-in is for administrators only.'); return; }
      var target = 'admin.html';
      var sr = u.staff_role ? String(u.staff_role).trim().toLowerCase() : '';
      var map = (typeof STAFF_LANDING !== 'undefined') ? STAFF_LANDING : {};
      if (sr && map[sr]) target += '?landing=' + encodeURIComponent(map[sr]);
      showAlert('Welcome! Signing in via EtelID...', 'ok');
      setTimeout(function () { location.href = target; }, 600);
    } catch (e) { showAlert('Could not finish the sign-in. Please try again.'); }
  }
  function addButton() {
    var b = document.getElementById('del-etelid-btn');
    if (!b || document.getElementById('del-sso-btn')) return;
    var x = document.createElement('button');
    x.type = 'button'; x.id = 'del-sso-btn'; x.className = 'del-auth-sso';
    var NS = 'http://www.w3.org/2000/svg', sv = document.createElementNS(NS, 'svg'), us = document.createElementNS(NS, 'use'), tx = document.createElement('span');
    sv.setAttribute('class', 'si-ic'); sv.setAttribute('aria-hidden', 'true'); us.setAttribute('href', 'img/etel-icons.svg#i-idcard'); sv.appendChild(us);
    tx.textContent = 'Sign in with EtelID'; x.appendChild(sv); x.appendChild(tx);
    x.onclick = go;
    var slot = document.getElementById('si-sso-slot');
    if (slot) slot.appendChild(x); else b.parentNode.insertBefore(x, b.nextSibling);
  }
  document.addEventListener('DOMContentLoaded', function () { addButton(); if (got) redeem(got); });
})();
