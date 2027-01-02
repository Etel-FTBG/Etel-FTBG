/* Etel-ID application form (Premium v2). All page settings come from data attributes on #eid-apply (no inline script). */
var _apRoot = document.getElementById('eid-apply');
var EtelIDConfig = { nonce: _apRoot.getAttribute('data-nonce'), nonceAuth: _apRoot.getAttribute('data-nonce-auth'), ajax: _apRoot.getAttribute('data-ajax') };
var _eidCurrent  = 1;
var _eidData     = {};
var _ZONES_BY_REGION = JSON.parse(_apRoot.getAttribute('data-zones') || '{}');

/* - Mode choice (Quick Register vs Full Registration) -
   Both flows live on this same page/URL rather than a separate route,
   so switching between them is just toggling which panel is visible -
   no new rewrite rule needed, and "Back" from either flow returns
   here instead of leaving the page. */
function etelIDChooseMode(mode) {
  /* registering for ETEL work: only the full form (a quick Etel-ID is limited to Ride), and "Back" leaves to where the person came from */
  if (_apRoot.getAttribute('data-join') && mode !== 'full') { history.back(); return; }
  document.getElementById('af-mode-choice').style.display = (mode === null) ? 'block' : 'none';
  document.getElementById('af-mode-quick').style.display  = (mode === 'quick') ? 'block' : 'none';
  document.getElementById('af-mode-full').style.display   = (mode === 'full')  ? 'block' : 'none';
  window.scrollTo({top:0, behavior:'smooth'});
}

/* - Quick Register -
   Name + phone (+ optional email) only. The profile photo and Fayda ID
   are added later from the portal; until then the account is limited to
   Ride (see EtelID_DB::refresh_limited()). */
var _qrData = {};
function qrShowErr(msg) {
  var err = document.getElementById('qr-form-error');
  document.getElementById('qr-error-text').textContent = msg;
  err.classList.add('show');
  err.scrollIntoView({behavior:'smooth', block:'center'});
}

/* Same live database checks Full Registration's Step 1 already runs
 * (see apfCheckDuplicatePhone/Name/Email above) - Quick Register is a
 * single-page form with no step boundary, so they all run right
 * before submit instead of on a "Next" click. No DOB field exists
 * here, so apfCheckDuplicateName() is called with an empty dob (the
 * exact name+dob duplicate signal doesn't apply, but the given/
 * father's-name match-level tiering still does). */
/* Runs local field checks, then photo-quality checks (blur/blank
 * heuristic + face detection on the profile photo where the browser
 * supports it - see apfValidatePhotos()'s own comment), then the same
 * live duplicate-check chain as before - but instead of submitting
 * straight away, shows a Review & Confirm screen so a one-tap "Quick
 * Register" can no longer create an account from a single click
 * without the person seeing what they typed first. */
function etelIDQuickSubmit() {
  var fullName = document.getElementById('q-full_name').value.trim();
  var phone    = document.getElementById('q-phone').value.trim();
  var email    = document.getElementById('q-email').value.trim();

  if (!fullName || !phone) { qrShowErr('Full name and phone number are required.'); return; }
  if (!isRealFullName(fullName)) {
    qrShowErr("Enter your real full name - at least two names (e.g. given name and father's name), each at least 3 letters, not repeated or a placeholder word.");
    return;
  }
  if (!isValidEthiopianPhone(phone)) {
    qrShowErr('Enter a valid Ethiopian phone number, e.g. 0912345678 or +251123456789.');
    return;
  }
  if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    qrShowErr('Enter a valid email address, or leave it blank.');
    return;
  }

  var btn = document.getElementById('qr-submit-btn');
  var lbl = document.getElementById('qr-btn-label');
  btn.disabled = true;
  lbl.textContent = 'Checking...';

  function reset() { btn.disabled = false; lbl.textContent = 'Continue'; }

  apfCheckDuplicatePhone(phone, function(taken) {
    if (taken) { qrShowErr('An account with this phone number already exists. Please sign in instead.'); reset(); return; }
    apfCheckDuplicateName(fullName, '', function(result) {
      if (!apfApplyNameMatchLevel(result.matchLevel, qrShowErr)) { reset(); return; }
      if (!email) { qrShowReview(fullName, phone, email); reset(); return; }
      apfCheckDuplicateEmail(email, function(taken2) {
        if (taken2) { qrShowErr('This email is already registered. Please use a different email, or sign in instead.'); reset(); return; }
        qrShowReview(fullName, phone, email);
        reset();
      });
    });
  });
}

function qrShowReview(fullName, phone, email) {
  document.getElementById('af-mode-quick').style.display = 'none';
  document.getElementById('qr-review-state').style.display = 'block';
  var rows = [
    ['Full Name', fullName],
    ['Phone', phone],
    ['Email', email || 'Not provided'],
    ['Access', 'Ride now - add photo + Fayda ID later for everything else'],
  ];
  var html = '';
  rows.forEach(function(r) {
    html += '<div class="af-review-item">'
          + '<div class="af-review-lbl">' + apfEsc(r[0]) + '</div>'
          + '<div class="af-review-val">' + apfEsc(r[1]) + '</div>'
          + '</div>';
  });
  document.getElementById('qr-review-summary').innerHTML = html;
  window.scrollTo({top:0, behavior:'smooth'});
}

function qrBackToEdit() {
  document.getElementById('qr-review-state').style.display = 'none';
  document.getElementById('af-mode-quick').style.display = 'block';
  window.scrollTo({top:0, behavior:'smooth'});
}

function qrDoSubmit() {
  var fullName = document.getElementById('q-full_name').value.trim();
  var phone    = document.getElementById('q-phone').value.trim();
  var email    = document.getElementById('q-email').value.trim();
  var btn = document.getElementById('qr-confirm-btn');
  var lbl = document.getElementById('qr-confirm-lbl');
  btn.disabled = true;
  lbl.textContent = 'Registering...';

  var body = 'action=etelid_quick_register&nonce=' + EtelIDConfig.nonceAuth
    + '&full_name=' + encodeURIComponent(fullName)
    + '&phone=' + encodeURIComponent(phone)
    + '&email=' + encodeURIComponent(email);

  fetch(EtelIDConfig.ajax, {
    method:'POST',
    headers:{'Content-Type':'application/x-www-form-urlencoded'},
    body: body
  }).then(function(r){ return r.json(); }).then(function(res) {
    if (res.success) {
      document.getElementById('qr-review-state').style.display = 'none';
      document.getElementById('qr-success-state').style.display = 'block';
      document.getElementById('qr-res-etel-id').textContent = res.data.etel_id;
      document.getElementById('qr-res-temp-password').value = res.data.temp_password;
      document.getElementById('qr-res-portal-link').href = res.data.redirect || _apRoot.getAttribute('data-portal');
      window.scrollTo({top:0, behavior:'smooth'});
    } else {
      qrShowErr((res.data && res.data.message) ? res.data.message : 'Registration failed. Please try again.');
      btn.disabled = false;
      lbl.textContent = 'Confirm & Register';
    }
  }).catch(function() {
    btn.disabled = false;
    lbl.textContent = 'Confirm & Register';
    qrShowErr('Network error. Please try again.');
  });
}

/* Step 1 (name/dob/phone/email) and Step 2 (region/zone) both need a
 * live round-trip to the database before the wizard can move on - the
 * same duplicate-phone/name/email checks and region<->zone linking
 * already hardened on the /EtelId/ wizard (templates/auth-page.php),
 * ported here since this form submits through the exact same backend
 * (etelid_auth_register) and was missing the live client-side half of
 * that hardening. etelIDNext() stays synchronous for steps 3/4 (no DB
 * round-trip needed there) but goes async for 1 and 2. */
function etelIDNext(from) {
  if (!etelIDValidate(from)) return;
  if (from === 1) {
    var name  = document.getElementById('f-full_name').value.trim();
    var dob   = document.getElementById('f-dob').value;
    var phone = document.getElementById('f-phone').value.trim();
    var email = document.getElementById('f-email').value.trim();
    apfCheckDuplicatePhone(phone, function(taken) {
      if (taken) { showErr('An account with this phone number already exists. Please sign in instead.'); return; }
      apfCheckDuplicateName(name, dob, function(result) {
        if (result.duplicate) { showErr('An account with this name and date of birth already exists. Please sign in instead, or contact support if this is an error.'); return; }
        if (!apfApplyNameMatchLevel(result.matchLevel)) return;
        if (!email) { etelIDCollect(); etelIDGoto(2); return; }
        apfCheckDuplicateEmail(email, function(taken2) {
          if (taken2) { showErr('This email is already registered. Please use a different email, or sign in instead.'); return; }
          etelIDCollect(); etelIDGoto(2);
        });
      });
    });
    return;
  }
  if (from === 3) {
    /* Photo & Fayda ID are optional at this step (can be added later
     * from the portal), so apfValidatePhotos() only checks whichever
     * of the three were actually provided - see its own comment. */
    apfValidatePhotos(_eidData.photo_url || '', _eidData.fayda_front_image || '', _eidData.fayda_back_image || '', showErr, function(ok) {
      if (!ok) return;
      etelIDCollect();
      etelIDGoto(4);
      etelIDRenderReview();
    });
    return;
  }
  etelIDCollect();
  etelIDGoto(from + 1);
  if (from + 1 === 4) etelIDRenderReview();
}
function etelIDBack(from) { etelIDGoto(from - 1); }

function etelIDGoto(n) {
  document.getElementById('eid-step-' + _eidCurrent).style.display = 'none';
  var err = document.getElementById('eid-form-error');
  err.classList.remove('show');
  _eidCurrent = n;
  var panel = document.getElementById('eid-step-' + n);
  panel.style.display = 'block';
  [1,2,3,4].forEach(function(i) {
    var dot = document.getElementById('step-dot-' + i);
    dot.className = 'af-step' + (i < n ? ' done' : (i === n ? ' active' : ''));
  });
  window.scrollTo({top:0, behavior:'smooth'});
}

/* -- Validation hardening ported from templates/auth-page.php's /EtelId/
 * wizard, which already went through several rounds of live-testing
 * fixes - this form submits through the exact same backend
 * (etelid_auth_register) so the same real-name, phone-format, and
 * duplicate-checking rules apply; this was the missing client-side
 * half of that hardening on this form specifically. -- */
function hasAmharicChar(s) {
  for (var i = 0; i < s.length; i++) {
    var c = s.charCodeAt(i);
    if (c >= 4608 && c <= 4991) return true;
  }
  return false;
}
function countAmharicChars(s) {
  var n = 0;
  for (var i = 0; i < s.length; i++) {
    var c = s.charCodeAt(i);
    if (c >= 4608 && c <= 4991) n++;
  }
  return n;
}
var NAME_BLOCKLIST = ['test','tests','testing','asdf','asdfg','qwerty','xxx','xxxx',
  'aaa','aaaa','sample','dummy','none','unknown','foo','bar','abc','xyz','name',
  'fname','lname','firstname','lastname','fullname','na','nan','null','undefined',
  'admin','user','demo'];
function isPlaceholderWord(w) {
  if (NAME_BLOCKLIST.indexOf(w.toLowerCase()) !== -1) return true;
  if (/^([A-Za-z])\1+$/.test(w)) return true; /* "aaaa", "mmmm" */
  return false;
}
function isRealFullName(name) {
  var words = name.split(/\s+/).filter(function(w){ return w.length > 0; });
  if (words.length < 2) return false;
  var seen = {};
  for (var i = 0; i < words.length; i++) {
    var w = words[i];
    if (!/^[A-Za-z'-]{3,}$/.test(w)) return false;
    if (isPlaceholderWord(w)) return false;
    var lw = w.toLowerCase();
    if (seen[lw]) return false;
    seen[lw] = true;
  }
  return true;
}
function isRealAmharicName(nameAm) {
  var words = nameAm.split(/\s+/).filter(function(w){ return w.length > 0; });
  if (words.length < 2) return false;
  var seen = {};
  for (var i = 0; i < words.length; i++) {
    var w = words[i];
    if (w.length < 3 || countAmharicChars(w) < 3) return false;
    if (seen[w]) return false;
    seen[w] = true;
  }
  return true;
}
function isValidEthiopianPhone(phone) {
  var digits = (phone || '').replace(/[^0-9]/g, '');
  if (digits.length === 12 && digits.slice(0,3) === '251') digits = digits.slice(3);
  else if (digits.length === 10 && digits[0] === '0') digits = digits.slice(1);
  return /^[79][0-9]{8}$/.test(digits);
}
function ageFromDob(dob) {
  var d = new Date(dob + 'T00:00:00');
  if (isNaN(d.getTime())) return null;
  var now = new Date();
  var age = now.getFullYear() - d.getFullYear();
  var monthDiff = now.getMonth() - d.getMonth();
  if (monthDiff < 0 || (monthDiff === 0 && now.getDate() < d.getDate())) age--;
  return age;
}
function apfUpdateAgeHint() {
  var dob  = document.getElementById('f-dob').value;
  var hint = document.getElementById('f-age-hint');
  if (!dob) { hint.textContent = 'Gregorian calendar'; return; }
  var age = ageFromDob(dob);
  if (age === null) { hint.textContent = 'Gregorian calendar'; }
  else if (age < 0)  { hint.textContent = 'That date is in the future.'; }
  else { hint.textContent = 'Age: ' + age + (age === 1 ? ' year' : ' years'); }
}
function apfPopulateZones() {
  var region = document.getElementById('f-region').value;
  var sel    = document.getElementById('f-zone');
  sel.innerHTML = '';
  var zones = _ZONES_BY_REGION[region] || [];
  if (!region || !zones.length) {
    sel.disabled = true;
    var opt = document.createElement('option');
    opt.value = '';
    opt.textContent = region ? 'No zones available' : 'Select a region first';
    sel.appendChild(opt);
    return;
  }
  sel.disabled = false;
  var placeholder = document.createElement('option');
  placeholder.value = '';
  placeholder.textContent = '-- Select --';
  sel.appendChild(placeholder);
  zones.forEach(function(z){
    var o = document.createElement('option');
    o.value = z; o.textContent = z;
    sel.appendChild(o);
  });
}
/* Live duplicate checks against the database, same AJAX actions and
 * blocking rules templates/auth-page.php's wizard already uses (see
 * EtelID_DB::name_match_level()'s own comment for the 0-3 tiering) -
 * this form has no per-field error UI, only the single eid-form-error
 * banner, so a blocking result surfaces through showErr() instead of a
 * fieldErr()-style inline message. */
function apfPost(data, cb) {
  data.nonce = EtelIDConfig.nonceAuth;
  var body = Object.keys(data).map(function(k){return encodeURIComponent(k)+'='+encodeURIComponent(data[k]);}).join('&');
  fetch(EtelIDConfig.ajax,{method:'POST',headers:{'Content-Type':'application/x-www-form-urlencoded'},body:body})
    .then(function(r){return r.json();}).then(cb)
    .catch(function(){cb({success:false,data:{message:'Network error. Please try again.'}});});
}
var _apfDupPhoneCheck = { key: '', taken: false, checked: false };
function apfCheckDuplicatePhone(phone, cb) {
  var key = phone.toLowerCase();
  if (_apfDupPhoneCheck.checked && _apfDupPhoneCheck.key === key) { cb(_apfDupPhoneCheck.taken); return; }
  apfPost({ action: 'etelid_check_duplicate_phone', phone: phone }, function(r) {
    var taken = !!(r.success && r.data && r.data.taken);
    _apfDupPhoneCheck = { key: key, taken: taken, checked: true };
    cb(taken);
  });
}
var _apfDupNameCheck = { key: '', result: null, checked: false };
function apfCheckDuplicateName(name, dob, cb) {
  var key = name.toLowerCase() + '|' + dob;
  if (_apfDupNameCheck.checked && _apfDupNameCheck.key === key) { cb(_apfDupNameCheck.result); return; }
  apfPost({ action: 'etelid_check_duplicate_name', full_name: name, dob: dob }, function(r) {
    var result = {
      duplicate:  !!(r.success && r.data && r.data.duplicate),
      matchLevel: (r.success && r.data && r.data.match_level) ? r.data.match_level : 0,
    };
    _apfDupNameCheck = { key: key, result: result, checked: true };
    cb(result);
  });
}
var _apfDupEmailCheck = { key: '', taken: false, checked: false };
function apfCheckDuplicateEmail(email, cb) {
  var key = email.toLowerCase();
  if (_apfDupEmailCheck.checked && _apfDupEmailCheck.key === key) { cb(_apfDupEmailCheck.taken); return; }
  apfPost({ action: 'etelid_check_duplicate_email', email: email }, function(r) {
    var taken = !!(r.success && r.data && r.data.taken);
    _apfDupEmailCheck = { key: key, taken: taken, checked: true };
    cb(taken);
  });
}
function apfEsc(s) {
  var d = document.createElement('div');
  d.textContent = String(s == null ? '' : s);
  return d.innerHTML;
}

if (_apRoot.getAttribute('data-join')) etelIDChooseMode('full');
