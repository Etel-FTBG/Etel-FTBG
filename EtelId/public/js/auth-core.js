/* Etel-ID sign-in: tabs, notices, password eye, password login. Config (_NONCE, _AJAX, _PORTAL) comes from the page. */
var _regStep = 1;

/* ── Tab switch (sign in <-> create account) ─────── */
var _TXT = {
  login:  { a: 'Your', s: 'One account for every ETEL service', am: '\u1208\u1201\u1209\u121d \u12e8ETEL \u12a0\u1308\u120d\u130d\u120e\u1276\u127d \u12a0\u1295\u12f5 \u1218\u1208\u12eb' },
  signup: { a: 'Create your', s: 'Three short steps to your account', am: '\u12603 \u1240\u120b\u120d \u12f0\u1228\u1303\u12ce\u127d \u1218\u1208\u12eb\u12ce\u1295 \u12ed\u134d\u1320\u1229' }
};
function switchTab(tab) {
  var x = _TXT[tab] || _TXT.login;
  document.getElementById('panel-login').style.display  = tab==='login'  ? '' : 'none';
  document.getElementById('panel-signup').style.display = tab==='signup' ? '' : 'none';
  document.getElementById('switch-to-signup').style.display = tab==='login'  ? '' : 'none';
  document.getElementById('switch-to-login').style.display  = tab==='signup' ? '' : 'none';
  document.getElementById('eid-auth-page').setAttribute('data-mode', tab);
  document.getElementById('auth-title-a').textContent  = x.a;
  document.getElementById('auth-subtitle').textContent = x.s;
  document.getElementById('auth-sub-am').textContent   = x.am;
  hideNotices();
  window.scrollTo(0, 0);
}

/* ── Password eye ───────────────────────────────── */
function togglePw(id, btn) {
  var inp = document.getElementById(id);
  var show = inp.type === 'password';
  inp.type = show ? 'text' : 'password';
  var u = btn.querySelector('use');
  if (u) u.setAttribute('href', u.getAttribute('href').replace(/#i-[a-z-]+$/, show ? '#i-eye-off' : '#i-eye'));
  btn.setAttribute('aria-pressed', show ? 'true' : 'false');
}

/* ── Notices ────────────────────────────────────── */
function showErr(msg) {
  hideNotices();
  var el = document.getElementById('auth-notice-err');
  document.getElementById('auth-notice-err-text').textContent = msg;
  el.classList.add('show');
  el.scrollIntoView({behavior:'smooth',block:'center'});
}
function showOk(msg) {
  hideNotices();
  var el = document.getElementById('auth-notice-ok');
  document.getElementById('auth-notice-ok-text').textContent = msg;
  el.classList.add('show');
}
function hideNotices() {
  document.getElementById('auth-notice-err').classList.remove('show');
  document.getElementById('auth-notice-ok').classList.remove('show');
}

/* ── Field error ─────────────────────────────────── */
function fieldErr(id, msg) {
  var el = document.getElementById('err-'+id);
  var inp = document.getElementById(id.replace('err-reg-','reg-').replace(/-/g,'_'));
  if (el) { el.textContent=msg; el.classList.add('show'); }
  /* try direct id match */
  var inp2 = document.getElementById(id.replace('reg-','').replace(/-/g,'_')) || document.getElementById(id);
  if (inp2) inp2.classList.add('has-error');
}
function clearFieldErrs() {
  document.querySelectorAll('.eid-af-err').forEach(function(e){e.classList.remove('show');e.textContent='';});
  document.querySelectorAll('.has-error').forEach(function(e){e.classList.remove('has-error');});
}

/* ── Login ──────────────────────────────────────── */
function doLogin() {
  hideNotices(); clearFieldErrs();
  var phone = document.getElementById('login-phone').value.trim();
  var pw    = document.getElementById('login-password').value;
  var remember = document.getElementById('login-remember') && document.getElementById('login-remember').checked;
  if (!phone||!pw) { showErr('Please enter your phone number (or Etel Code) and password.'); return; }
  var btn = document.getElementById('login-btn');
  btn.disabled=true; btn.textContent='Signing in…';
  var _redirect = (typeof _WPADMIN_REDIRECT !== 'undefined' && _WPADMIN_REDIRECT) ? 'wpadmin' : '';
  var totpEl = document.getElementById('login-totp');
  var totp = totpEl ? totpEl.value.trim() : '';
  post({action:'etelid_auth_login',phone:phone,password:pw,totp_code:totp,remember:remember?'1':'0',redirect:_redirect},function(r){
    if(r.success){
      /* Save phone for Remember Me auto-fill */
      if (r.data.remember) {
        localStorage.setItem('etelid_saved_phone', r.data.phone);
      } else {
        localStorage.removeItem('etelid_saved_phone');
      }
      /* Cross-app SSO for etel-ai-widget.js (and anything else reading
         this key) - previously nothing on this page ever wrote it, so
         the AI widget always thought a genuinely signed-in member was
         a stranger whenever they'd logged in directly on EtelID's own
         portal rather than via Delivery/Ride's login. */
      if (r.data.sso_token) {
        localStorage.setItem('etel_sso', JSON.stringify({ token: r.data.sso_token, etel_id: r.data.etel_id || null }));
      }
      showOk(r.data.message);
      setTimeout(function(){ location.href = r.data.redirect; }, 400);
    } else {
      showErr(r.data.message);
      btn.disabled=false;
      btn.textContent='Sign In';
      if (r.data && r.data.requires_2fa) {
        /* password was right, this account also needs the code */
        var row = document.getElementById('login-2fa-row');
        if (row) { row.style.display = ''; var t = document.getElementById('login-totp'); if (t) { t.focus(); t.select(); } }
      }
    }
  });
}

