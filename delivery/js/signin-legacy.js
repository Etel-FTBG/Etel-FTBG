/* ETEL sign-in page (login.html): INERT code, nothing calls it: plain login, register and the local forgot-password steps (G3 replaces the forgot flow). Moved out of login.html in G1, code unchanged unless noted. */
/* ── Login ── */
async function doLogin() {
  var phone = (document.getElementById('inp-phone').value||'').trim().replace(/\s/g,'');
  var pw    = (document.getElementById('inp-pw').value||'');
  if (!phone || !pw) { showAlert('Please fill in all fields.'); return; }
  var btn = document.getElementById('sbtn'), txt = document.getElementById('sbtn-txt');
  if(btn) btn.disabled = true;
  if(txt) txt.innerHTML = '<span class="del-spin"></span>';
  clearAlert();
  var action = _role==='service_giver' ? 'sg_login' : 'login';
  try {
    var loginBody = { phone: phone, password: pw, role: _role, app: _forceRideRedirect ? 'ride' : _role };
    var res = await api(action, loginBody);
    // Admin accounts with two-step sign-in switched on answer { requires_2fa: true }:
    // ask for the authenticator (or backup) code and send it with the same request.
    while (res && res.requires_2fa && window.Etel2FA) {
      var code = await Etel2FA.ask(res.message);
      if (!code) break;
      loginBody.totp_code = code;
      res = await api(action, loginBody);
    }
    if(btn) btn.disabled = false; if(txt) txt.textContent = 'Sign In →';
    if (!res.success) { showAlert(res.message || 'Invalid phone or password.'); return; }
    Auth.save(res.data);
    var u  = Auth.getUser();
    var ur = u ? u.role : null;
    if (!ur) { showAlert('Login error: role not found. Try again.'); return; }
    var map = { customer:'customer.html', courier:'courier/', driver:'driver/', service_giver:'servicegiver.html', admin:'admin.html' };
    // Admin accounts land on whichever tab they picked (Customer/Courier/
    // Driver/Service/Admin), not always admin.html - they're testing/
    // supporting that specific interface, and requireRole() on every page
    // now lets an admin account stay there regardless of the page's own
    // role gate. A non-admin account always goes to their real role's
    // app (ur), same as before.
    // If the Customer tab was the one actually used to sign in, always
    // land there regardless of the account's real role - the backend
    // now allows any EtelID through the Customer tab (see the matching
    // change in etelid_login/login), so the redirect must honor that
    // choice instead of bouncing a driver/courier/service_giver account
    // straight back to their own app, which would silently undo the
    // whole point of allowing the login through in the first place.
    var target = (_role === 'customer') ? 'customer.html' : ((ur === 'admin' && map[_role]) ? map[_role] : (map[ur] || 'index.html'));
    // Ride-only accounts (audit test users) on the Driver tab go to the Driver app if they are drivers, else the Ride app - never the Delivery customer page.
    if (u && u.ride_scoped && _role === 'driver') target = (ur === 'driver') ? 'driver/' : 'ride/';
    if (_autoRole) target = autoTarget(u); target = (window.etelRideHome ? etelRideHome(target) : target);
    // Same staff-role landing as the EtelID path (doEtelIdLogin above) -
    // now that the backend also returns staff_role for a plain
    // phone+password login, not just admin_etelid_login, this needs the
    // same redirect logic or a staff account signing in this way still
    // always falls through to the generic admin.html default. Only
    // applies when the Admin tab itself was selected - if an admin
    // deliberately picked Driver/Courier/etc to test that interface,
    // respect that choice and don't redirect them to their staff page.
    //
    // A genuine staff account's real staff_role always wins here too;
    // the sub-tab preview (_staffPreview) is only used as a fallback
    // when there's no real staff_role at all (a true full admin) - see
    // the matching comment in doEtelIdLogin above.
    if (_role === 'admin' && ur === 'admin') {
        var effectiveStaffRole2 = (u && u.staff_role) ? String(u.staff_role).trim().toLowerCase() : _staffPreview;
        var landing2 = STAFF_LANDING_PREVIEW[effectiveStaffRole2];
        if (landing2) target += '?landing=' + encodeURIComponent(landing2);
    }
    showAlert('Welcome! Redirecting...', 'ok');
    setTimeout(function() { location.href = ((ur === 'admin' && _role === 'customer') ? 'admin.html' : (safeRedirectTarget() || target)); }, 600);
  } catch(err) {
    if(btn) btn.disabled = false; if(txt) txt.textContent = 'Sign In →';
    showAlert('Server connection error. Please try again.');
  }
}

/* ── Register ── */
async function doRegister() {
  if (_role==='service_giver'||_role==='admin') { showAlert('This account type must be created by an administrator.'); return; }
  var name  = (document.getElementById('reg-name').value||'').trim();
  var phone = (document.getElementById('reg-phone').value||'').trim().replace(/\s/g,'');
  var pw    = (document.getElementById('reg-pw').value||'');
  if (!name||!phone||!pw) { showAlert('Please fill all required fields.'); return; }
  var btn=document.getElementById('rbtn'),txt=document.getElementById('rbtn-txt');
  if(btn) btn.disabled=true; if(txt) txt.innerHTML='<span class="del-spin"></span>';
  clearAlert();
  var body = { name:name, phone:phone, password:pw, role:_role, lang:'en' };
  if (_role==='courier') {
    var v=document.getElementById('reg-vehicle'), z=document.getElementById('reg-zone');
    if(v) body.vehicle=v.value; if(z) body.zone=z.value;
  }
  try {
    var res=await api('register',body);
    if(btn) btn.disabled=false; if(txt) txt.textContent='Create Account →';
    if (!res.success) { showAlert(res.message||'Registration failed.'); return; }
    showAlert('Account created! Signing in...','ok');
    setTimeout(async function() {
      var lr=await api('login',{phone:phone,password:pw});
      if(lr.success) { Auth.save(lr.data); var u=Auth.getUser(); var map={customer:'customer.html',courier:'courier/',driver:'driver/',service_giver:'servicegiver.html',admin:'admin.html'}; location.href=(function(t){return window.etelRideHome?etelRideHome(t):t;})(safeRedirectTarget()||map[u&&u.role]||'index.html'); }
    }, 800);
  } catch(err) {
    if(btn) btn.disabled=false; if(txt) txt.textContent='Create Account →';
    showAlert('Server connection error. Please try again.');
  }
}

/* ── Forgot password steps ── */
var _forgotStep = 1;
async function doForgotStep() {
  var btn=document.getElementById('frst-btn'), txt=document.getElementById('frst-btn-txt');
  if (_forgotStep===1) {
    var phone=(document.getElementById('frst-phone').value||'').trim().replace(/\s/g,'');
    if(!phone){showAlert('Phone number required.');return;}
    if(btn) btn.disabled=true; if(txt) txt.innerHTML='<span class="del-spin"></span>';
    try {
      var r=await api('reset_request',{phone:phone});
      if(btn) btn.disabled=false;
      if(!r.success){showAlert(r.message||'Could not send OTP.');if(txt) txt.textContent='Send OTP →';return;}
      document.getElementById('frst-otp-wrap').style.display='block';
      document.getElementById('frst-phone').readOnly=true;
      if(txt) txt.textContent='Verify OTP →';
      document.getElementById('del-card-sub').textContent='Step 2 of 3 — Verify OTP';
      showAlert('OTP sent! Check your Telegram or SMS.','ok');
      _forgotStep=2;
    } catch(e){if(btn)btn.disabled=false;if(txt)txt.textContent='Send OTP →';showAlert('Connection error.');}
  } else if (_forgotStep===2) {
    var otp=(document.getElementById('frst-otp').value||'').trim();
    if(!otp){showAlert('Enter the OTP code.');return;}
    if(btn)btn.disabled=true;if(txt)txt.innerHTML='<span class="del-spin"></span>';
    try {
      var phone2=(document.getElementById('frst-phone').value||'').trim().replace(/\s/g,'');
      var r2=await api('reset_verify',{phone:phone2,otp:otp});
      if(btn)btn.disabled=false;
      if(!r2.success){showAlert(r2.message||'Invalid OTP.');if(txt)txt.textContent='Verify OTP →';return;}
      document.getElementById('frst-otp-wrap').querySelector('input').readOnly=true;
      document.getElementById('frst-newpw-wrap').style.display='block';
      if(txt) txt.textContent='Set New Password →';
      document.getElementById('del-card-sub').textContent='Step 3 of 3 — New Password';
      clearAlert();
      _forgotStep=3;
    } catch(e){if(btn)btn.disabled=false;if(txt)txt.textContent='Verify OTP →';showAlert('Connection error.');}
  } else if (_forgotStep===3) {
    var np=(document.getElementById('frst-newpw').value||'');
    var cp=(document.getElementById('frst-confirmpw').value||'');
    if(!np||!cp){showAlert('Please fill both password fields.');return;}
    if(np!==cp){showAlert('Passwords do not match.');return;}
    if(np.length<8){showAlert('Password must be at least 8 characters.');return;}
    if(btn)btn.disabled=true;if(txt)txt.innerHTML='<span class="del-spin"></span>';
    try {
      var phone3=(document.getElementById('frst-phone').value||'').trim().replace(/\s/g,'');
      var otp3=(document.getElementById('frst-otp').value||'').trim();
      var r3=await api('reset_password',{phone:phone3,otp:otp3,new_password:np});
      if(btn)btn.disabled=false;
      if(!r3.success){showAlert(r3.message||'Password reset failed.');if(txt)txt.textContent='Set New Password →';return;}
      showAlert('Password reset! Signing in...','ok');
      _forgotStep=1;
      setTimeout(function(){ showForgot(null,'back'); document.getElementById('inp-phone').value=phone3; }, 1200);
    } catch(e){if(btn)btn.disabled=false;if(txt)txt.textContent='Set New Password →';showAlert('Connection error.');}
  }
}

