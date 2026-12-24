/* Etel-ID sign-in: passkey (Face / fingerprint) login. Shown only when this device knows a passkey. */
/* ── Sign in with device Face ID / Touch ID / fingerprint (WebAuthn) ── */
function _waB64urlToBuf(s){
  s = s.replace(/-/g,'+').replace(/_/g,'/');
  while (s.length % 4) s += '=';
  var bin = atob(s), buf = new Uint8Array(bin.length);
  for (var i=0;i<bin.length;i++) buf[i] = bin.charCodeAt(i);
  return buf.buffer;
}
function _waBufToB64url(buf){
  var bytes = new Uint8Array(buf), bin = '';
  for (var i=0;i<bytes.length;i++) bin += String.fromCharCode(bytes[i]);
  return btoa(bin).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,'');
}
/* The Face / Fingerprint button shows ONLY when this device is able to do passkeys AND this device knows a passkey
   (the flag is set when a passkey is saved in the portal, or after a passkey sign-in). Nothing is asked of the server. */
(async function initBioLogin(){
  var btn = document.getElementById('bio-login-btn');
  if (!btn || !window.PublicKeyCredential) return;
  var known = false;
  try { known = localStorage.getItem('etelid_has_passkey') === '1'; } catch (e) { known = false; }
  if (!known) return;
  try {
    var available = await PublicKeyCredential.isUserVerifyingPlatformAuthenticatorAvailable();
    if (available) btn.style.display = '';
  } catch(e) {}
})();

function _bioLabel(btn, txt) { var s = btn.querySelector('span'); if (s) s.textContent = txt; }

async function doBioLogin(){
  hideNotices(); clearFieldErrs();
  /* Phone is optional: empty = the device offers its own passkeys for this site. */
  var phone = document.getElementById('login-phone').value.trim();

  var btn = document.getElementById('bio-login-btn');
  btn.disabled = true;
  _bioLabel(btn, 'Checking…');

  try {
    var optRes = await new Promise(function(resolve){ post({action:'etelid_webauthn_login_options', identifier: phone}, resolve); });
    if (!optRes.success) throw new Error(optRes.data.message);
    var opt = optRes.data;

    var publicKey = {
      challenge: _waB64urlToBuf(opt.challenge),
      rpId: opt.rpId,
      timeout: opt.timeout,
      userVerification: opt.userVerification,
      allowCredentials: (opt.allowCredentials||[]).map(function(c){ return { type: c.type, id: _waB64urlToBuf(c.id), transports: c.transports }; }),
    };

    _bioLabel(btn, 'Follow the prompt…');
    var cred = await navigator.credentials.get({ publicKey: publicKey });

    var payload = {
      id: cred.id,
      response: {
        clientDataJSON: _waBufToB64url(cred.response.clientDataJSON),
        authenticatorData: _waBufToB64url(cred.response.authenticatorData),
        signature: _waBufToB64url(cred.response.signature),
      },
    };

    _bioLabel(btn, 'Signing in…');
    var loginRes = await new Promise(function(resolve){
      post({ action:'etelid_webauthn_login_verify', member_id: opt._member_id || 0, ses: opt._ses || '', credential: JSON.stringify(payload) }, resolve);
    });
    if (!loginRes.success) throw new Error(loginRes.data.message);

    if (loginRes.data.sso_token) {
      localStorage.setItem('etel_sso', JSON.stringify({ token: loginRes.data.sso_token, etel_id: loginRes.data.etel_id || null }));
    }
    try { localStorage.setItem('etelid_has_passkey', '1'); } catch (e) { /* not remembered */ }
    showOk(loginRes.data.message);
    setTimeout(function(){ location.href = loginRes.data.redirect; }, 400);
  } catch (err) {
    showErr(err.name === 'NotAllowedError' ? 'Cancelled or timed out.' : (err.message || 'Biometric sign-in failed.'));
    btn.disabled = false;
    _bioLabel(btn, 'Sign in with Face / Fingerprint');
  }
}

/* ── Register steps ─────────────────────────────── */
/* Mirrors EtelID_Security::valid_ethiopian_phone() (includes/class-etelid-security.php)
 * so an invalid phone (e.g. "09") is caught here, at the step the user
 * actually typed it into, instead of only at final submit after they've
 * filled in the rest of the wizard - the server-side check still runs
 * too (defense-in-depth), this just gives fast, in-place feedback. */
