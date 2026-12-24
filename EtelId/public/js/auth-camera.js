/* Etel-ID create account: photo and Fayda capture, register call, server post, password strength. */
var _capturedImg = { 'photo': '', 'fayda-front': '', 'fayda-back': '' };
var FAYDA_RATIO = 1.586;

function drawCropped(source, sx, sy, sw, sh, maxDim) {
  var outW = sw, outH = sh;
  if (outW > maxDim || outH > maxDim) {
    if (outW > outH) { outH = Math.round(outH * maxDim / outW); outW = maxDim; }
    else              { outW = Math.round(outW * maxDim / outH); outH = maxDim; }
  }
  var canvas = document.createElement('canvas');
  canvas.width = Math.round(outW); canvas.height = Math.round(outH);
  canvas.getContext('2d').drawImage(source, sx, sy, sw, sh, 0, 0, canvas.width, canvas.height);
  return canvas.toDataURL('image/jpeg', 0.85);
}

function finishCapture(kind, dataUrl) {
  _capturedImg[kind] = dataUrl;
  var box = document.getElementById('cam-box-' + kind);
  box.innerHTML = '<img src="' + dataUrl + '">';
  box.classList.add('filled');
  document.getElementById('cam-btns-' + kind).style.display = 'none';
  document.getElementById('cam-retake-' + kind).style.display = 'block';
  var err = document.getElementById('err-reg-' + kind);
  if (err) { err.classList.remove('show'); err.textContent = ''; }
}

function camRetake(kind) {
  _capturedImg[kind] = '';
  var cfg = CAM[kind];
  var box = document.getElementById('cam-box-' + kind);
  box.className = 'eid-cam-box' + (kind === 'photo' ? ' round' : '');
  box.innerHTML = cfg.crop ? '<div class="eid-cam-guide"></div>' : '';
  document.getElementById('cam-retake-' + kind).style.display = 'none';
  document.getElementById('cam-btns-' + kind).style.display = 'flex';
}

/* Upload fallback - centre-crops to the same card aspect ratio so a
 * gallery photo of the ID gets the same "just the card" treatment as
 * a live capture, instead of keeping the whole surrounding photo. */
function camFileChange(kind, input) {
  var f = input.files && input.files[0];
  if (!f) return;
  if (!f.type.match(/^image\//)) { fieldErr('reg-' + kind, 'Please select an image file.'); return; }
  var cfg = CAM[kind];
  var reader = new FileReader();
  reader.onload = function(e) {
    var img = new Image();
    img.onload = function() {
      var sx = 0, sy = 0, sw = img.width, sh = img.height;
      if (cfg.crop) {
        var srcRatio = img.width / img.height;
        if (srcRatio > FAYDA_RATIO) { sw = img.height * FAYDA_RATIO; sx = (img.width - sw) / 2; }
        else                        { sh = img.width / FAYDA_RATIO;  sy = (img.height - sh) / 2; }
      }
      finishCapture(kind, drawCropped(img, sx, sy, sw, sh, cfg.crop ? 1000 : 500));
    };
    img.src = e.target.result;
  };
  reader.readAsDataURL(f);
}

/* Returns whole years of age from a yyyy-mm-dd date-input value, or null
 * if unparseable. Negative means the date is in the future. */
function ageFromDob(dob) {
  var d = new Date(dob + 'T00:00:00');
  if (isNaN(d.getTime())) return null;
  var now = new Date();
  var age = now.getFullYear() - d.getFullYear();
  var monthDiff = now.getMonth() - d.getMonth();
  if (monthDiff < 0 || (monthDiff === 0 && now.getDate() < d.getDate())) age--;
  return age;
}
function updateAgeHint() {
  var dob  = document.getElementById('reg-dob').value;
  var hint = document.getElementById('reg-age-hint');
  if (!dob) { hint.textContent = ''; return; }
  var age = ageFromDob(dob);
  if (age === null) { hint.textContent = ''; }
  else if (age < 0)  { hint.textContent = 'That date is in the future.'; }
  else { hint.textContent = 'Age: ' + age + (age === 1 ? ' year' : ' years'); }
}
function regBack(from) {
  setRegStep(from-1);
}
function setRegStep(n) {
  _regStep = n;
  [1,2,3].forEach(function(i){
    document.getElementById('reg-step-'+i).style.display = i===n ? '' : 'none';
    var dot = document.getElementById('dot-'+i);
    dot.className = 'eid-reg-dot' + (i<n?' done':(i===n?' active':''));
  });
  window.scrollTo({top:0, behavior:'smooth'});
}
/* No separate Company/Role step - every self-registered member defaults
 * to Etel Group / Member, same as omitting these fields already works
 * for quick_register() (EtelID_Generator::create() falls back cleanly
 * when they're not sent). Staff/company assignment is handled later via
 * EtelGroup admin's Employees panel, not at self-registration time. */
function doRegister() {
  var btn = document.getElementById('reg-submit-btn');
  var lbl = document.getElementById('reg-submit-lbl');
  btn.disabled=true; lbl.textContent='Creating your Etel-ID…';
  var data = {
    action:'etelid_auth_register',
    phone:                document.getElementById('reg-phone').value,
    password:             document.getElementById('reg-password').value,
    password_confirm:     document.getElementById('reg-password-confirm').value,
    full_name:            document.getElementById('reg-full-name').value,
    full_name_am:         document.getElementById('reg-full-name-am').value,
    dob:                  document.getElementById('reg-dob').value,
    sex:                  document.getElementById('reg-sex').value,
    blood_type:           document.getElementById('reg-blood').value,
    email:                document.getElementById('reg-email').value,
    region:               document.getElementById('reg-region').value,
    zone:                 document.getElementById('reg-zone').value,
    nationality:          'Ethiopian',
    photo_url:            _capturedImg.photo,
    fayda_front_image:    _capturedImg['fayda-front'],
    fayda_back_image:     _capturedImg['fayda-back'],
  };
  post(data,function(r){
    if(r.success){ showOk(r.data.message+' Redirecting…'); setTimeout(function(){location.href=r.data.redirect;},800); }
    else {
      showErr(r.data.message||'Registration failed. Please try again.');
      btn.disabled=false; lbl.textContent='Create My Etel-ID';
    }
  });
}

/* ── AJAX helper ─────────────────────────────────── */
function post(data, cb) {
  data.nonce = _NONCE;
  var body = Object.keys(data).map(function(k){return encodeURIComponent(k)+'='+encodeURIComponent(data[k]);}).join('&');
  fetch(_AJAX,{method:'POST',headers:{'Content-Type':'application/x-www-form-urlencoded'},body:body})
    .then(function(r){return r.json();}).then(cb)
    .catch(function(){cb({success:false,data:{message:'Network error. Please try again.'}});});
}

/* ── Auto-detect: check if already logged in ── */
(function() {
  /* If there's a saved phone in localStorage (from remember me), pre-fill */
  var saved = localStorage.getItem('etelid_saved_phone');
  if (saved) {
    var phoneEl = document.getElementById('login-phone');
    if (phoneEl) { phoneEl.value = saved; }
    var remEl = document.getElementById('login-remember');
    if (remEl) remEl.checked = true;
  }
  /* If portal is reachable (session still active), auto-redirect */
  fetch(_AJAX, {
    method: 'POST',
    headers: {'Content-Type':'application/x-www-form-urlencoded'},
    body: 'action=etelid_auth_portal_data&nonce=' + _NONCE
  }).then(function(r){return r.json();}).then(function(res){
    if (res.success) {
      /* Already logged in — go straight to portal */
      window.location.href = _PORTAL;
    }
  }).catch(function(){/* ignore network errors */});
})();

/* Password strength meter + live requirements checklist */
function pwCheckItem(id, met) {
  var el = document.getElementById(id);
  el.style.color = met ? '#16a34a' : 'var(--ink3)';
  el.textContent = (met ? '[OK] ' : '[ ] ') + el.getAttribute('data-label');
}
document.getElementById('reg-password').addEventListener('input', function() {
  var pw        = this.value;
  var wrap      = document.getElementById('pw-strength-wrap');
  var fill      = document.getElementById('pw-strength-fill');
  var lbl       = document.getElementById('pw-strength-lbl');
  var checklist = document.getElementById('pw-checklist');
  if (!pw) { wrap.style.display='none'; checklist.style.display='none'; return; }
  wrap.style.display = 'block';
  checklist.style.display = 'block';

  var hasLen     = pw.length >= 8;
  var hasUpper   = /[A-Z]/.test(pw);
  var hasLower   = /[a-z]/.test(pw);
  var hasNum     = /[0-9]/.test(pw);
  var hasSpecial = /[^A-Za-z0-9]/.test(pw);

  pwCheckItem('pwc-len',     hasLen);
  pwCheckItem('pwc-upper',   hasUpper);
  pwCheckItem('pwc-lower',   hasLower);
  pwCheckItem('pwc-num',     hasNum);
  pwCheckItem('pwc-special', hasSpecial);

  var classesMet = [hasUpper, hasLower, hasNum, hasSpecial].filter(Boolean).length;
  var score = (hasLen ? 1 : 0) + classesMet + (pw.length >= 12 ? 1 : 0);
  var colors = ['#ef4444','#ef4444','#f59e0b','#eab308','#eab308','#22c55e','#16a34a'];
  var labels = ['Too Short','Very Weak','Weak','Fair','Good','Strong','Very Strong'];
  var i = hasLen ? Math.min(score, 6) : 0;
  fill.style.width       = (Math.round((i/6)*100))+'%';
  fill.style.background  = colors[i];
  lbl.textContent        = labels[i];
  lbl.style.color        = colors[i];
});

/* Enter key on login fields */
document.addEventListener('keydown',function(e){
  if(e.key==='Enter'){
    if(document.getElementById('panel-login').style.display!=='none') doLogin();
  }
});
