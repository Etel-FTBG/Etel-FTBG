/* Mirrors applyNameMatchLevel() in auth-page.php: level 1 (given name
 * only) is too common in Ethiopian naming to act on; level 2 (given +
 * father's name both match) blocks, asking for a grandfather's name;
 * level 3 (the full entered name matches) is the strongest signal
 * available but still not DOB-backed, so it's allowed through. */
/* Copies the temp-password field's value and gives brief visual
 * confirmation - clipboard access needs a secure (https) context and
 * can be denied by the browser, so this falls back to just selecting
 * the text (still lets the person copy it manually) rather than
 * failing silently. */
function apfCopyPassword(fieldId, btn) {
  var field = document.getElementById(fieldId);
  field.select();
  field.setSelectionRange(0, 99999);
  function showCopied() {
    var original = btn.textContent;
    btn.textContent = 'Copied!';
    btn.classList.add('copied');
    setTimeout(function() { btn.textContent = original; btn.classList.remove('copied'); }, 1800);
  }
  if (navigator.clipboard && navigator.clipboard.writeText) {
    navigator.clipboard.writeText(field.value).then(showCopied).catch(function(){});
  }
}
function apfApplyNameMatchLevel(level, errFn) {
  errFn = errFn || showErr;
  if (level >= 2) {
    errFn("This given name and father's name match an existing record. Please also add your grandfather's name (a 3rd name), then continue.");
    return false;
  }
  return true;
}
document.getElementById('f-phone').addEventListener('blur', function() {
  var phone = this.value.trim();
  if (!phone || !isValidEthiopianPhone(phone)) return;
  apfCheckDuplicatePhone(phone, function(taken) {
    if (taken) showErr('An account with this phone number already exists. Please sign in instead.');
  });
});
document.getElementById('f-email').addEventListener('blur', function() {
  var email = this.value.trim();
  if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return;
  apfCheckDuplicateEmail(email, function(taken) {
    if (taken) showErr('This email is already registered. Please use a different email, or sign in instead.');
  });
});
/* Same blur checks, wired to Quick Register's own fields (q-*) and
 * error banner (qrShowErr) instead of Full Registration's (f- fields, showErr). */
document.getElementById('q-phone').addEventListener('blur', function() {
  var phone = this.value.trim();
  if (!phone || !isValidEthiopianPhone(phone)) return;
  apfCheckDuplicatePhone(phone, function(taken) {
    if (taken) qrShowErr('An account with this phone number already exists. Please sign in instead.');
  });
});
document.getElementById('q-full_name').addEventListener('blur', function() {
  var name = this.value.trim();
  if (!name || !isRealFullName(name)) return;
  apfCheckDuplicateName(name, '', function(result) {
    apfApplyNameMatchLevel(result.matchLevel, qrShowErr);
  });
});
document.getElementById('q-email').addEventListener('blur', function() {
  var email = this.value.trim();
  if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return;
  apfCheckDuplicateEmail(email, function(taken) {
    if (taken) qrShowErr('This email is already registered. Please use a different email, or sign in instead.');
  });
});

function etelIDValidate(step) {
  if (step === 1) {
    var name   = document.getElementById('f-full_name').value.trim();
    var nameAm = document.getElementById('f-full_name_am').value.trim();
    var dob    = document.getElementById('f-dob').value;
    var phone  = document.getElementById('f-phone').value.trim();
    var email  = document.getElementById('f-email').value.trim();
    if (!name || !dob || !phone) {
      showErr('Please fill in all required fields (marked with *).');
      return false;
    }
    if (!isRealFullName(name)) {
      showErr("Enter your real full name - at least two names (e.g. given name and father's name), each at least 3 letters, not repeated or a placeholder word.");
      return false;
    }
    if (nameAm && !isRealAmharicName(nameAm)) {
      showErr('Enter your full name in Amharic script (at least two real words, not repeated), or leave that field blank.');
      return false;
    }
    var age = ageFromDob(dob);
    if (age === null) { showErr('Enter a valid date of birth.'); return false; }
    if (age < 0)  { showErr('Date of birth cannot be in the future.'); return false; }
    if (age < 10) { showErr('You must be at least 10 years old to register.'); return false; }
    if (age > 120) { showErr('Enter a valid date of birth.'); return false; }
    if (!isValidEthiopianPhone(phone)) {
      showErr('Enter a valid Ethiopian phone number, e.g. 0912345678 or +251123456789.');
      return false;
    }
    if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      showErr('Enter a valid email address, or leave it blank.');
      return false;
    }
  }
  if (step === 2) {
    var region = document.getElementById('f-region').value;
    var zone   = document.getElementById('f-zone').value.trim();
    if (!region) { showErr('Region is required.'); return false; }
    if (!zone)   { showErr('Please select your zone/city.'); return false; }
    if ((_ZONES_BY_REGION[region] || []).indexOf(zone) === -1) {
      showErr('Select a zone/city that belongs to the chosen region.');
      return false;
    }
  }
  if (step === 3) {
    // Fayda ID is optional here, but if either side was added, both
    // must be present - same rule the backend enforces, checked here
    // too so the person finds out before submitting, not after.
    var hasFront = !!_eidFaydaData.front, hasBack = !!_eidFaydaData.back;
    if (hasFront !== hasBack) {
      showErr('Please add both sides of your Fayda ID, or skip this step entirely for now.');
      return false;
    }
  }
  return true;
}

function showErr(msg) {
  var err = document.getElementById('eid-form-error');
  document.getElementById('eid-error-text').textContent = msg;
  err.classList.add('show');
  err.scrollIntoView({behavior:'smooth', block:'center'});
}

function etelIDCollect() {
  /* No 'password'/'password_confirm' here - the person no longer sets
   * their own password on this form at all (see etelIDSubmit()'s own
   * comment); the backend issues a temporary one instead. */
  ['full_name','full_name_am','dob','sex','blood_type','nationality',
   'phone','email','region','zone','woreda'].forEach(function(f) {
    var el = document.getElementById('f-' + f);
    if (el) _eidData[f] = el.value;
  });
}

function etelIDRenderReview() {
  etelIDCollect();
  var d = _eidData;
  var rows = [
    ['Full Name', d.full_name], ['Amharic Name', d.full_name_am || '\u2014'],
    ['Date of Birth', d.dob], ['Sex', d.sex],
    ['Blood Type', d.blood_type || '\u2014'], ['Nationality', d.nationality],
    ['Phone', d.phone], ['Email', d.email || '\u2014'],
    ['Region', d.region || '\u2014'], ['Zone', d.zone || '\u2014'],
    ['Photo & Fayda ID', (d.photo_url || (d.fayda_front_image && d.fayda_back_image)) ? 'Added' : 'Skipped (can add later from your portal)'],
  ];
  var html = '';
  rows.forEach(function(r) {
    html += '<div class="af-review-item">'
          + '<div class="af-review-lbl">' + apfEsc(r[0]) + '</div>'
          + '<div class="af-review-val">' + apfEsc(r[1] || '\u2014') + '</div>'
          + '</div>';
  });
  document.getElementById('eid-review-summary').innerHTML = html;
}

function etelIDSubmit() {
  etelIDCollect();
  var btn = document.getElementById('eid-submit-btn');
  var lbl = document.getElementById('eid-btn-label');
  btn.disabled = true;
  lbl.textContent = 'Issuing your ID\u2026';
  /* Submits through etelid_auth_register (EtelID_Auth::register()), not the
     old etelid_apply action - auto-logs the member in and sends the welcome
     email. No 'password'/'password_confirm' sent at all any more - omitting
     them tells EtelID_Auth::register() to issue a temporary password
     instead (same mechanism Quick Register already uses), so the person
     never has to invent one at signup; res.data.temp_password below is
     what they'll use to sign in and then be prompted to change.
     Company/role/department/employee_number are no longer collected here
     at all - an administrator assigns those afterward from the admin
     panel, instead of a new member guessing at their own org assignment
     during self-registration. */
  var body = 'action=etelid_auth_register&nonce=' + EtelIDConfig.nonceAuth;
  var d = _eidData;
  ['full_name','full_name_am','dob','sex','blood_type','nationality',
   'phone','email','region','zone','woreda',
   'photo_url','fayda_front_image','fayda_back_image'].forEach(function(k) {
    if (d[k]) body += '&' + encodeURIComponent(k) + '=' + encodeURIComponent(d[k]);
  });
  fetch(EtelIDConfig.ajax, {
    method:'POST',
    headers:{'Content-Type':'application/x-www-form-urlencoded'},
    body: body
  }).then(function(r){ return r.json(); }).then(function(res) {
    if (res.success) {
      document.getElementById('eid-step-4').style.display = 'none';
      document.getElementById('eid-success-state').style.display = 'block';
      document.getElementById('res-etel-id').textContent = res.data.etel_id;
      document.getElementById('res-fin').textContent     = res.data.fin;
      document.getElementById('res-temp-password').value = res.data.temp_password;
      document.getElementById('res-verify-link').href    = res.data.verify_url;
      [1,2,3,4].forEach(function(i){
        document.getElementById('step-dot-'+i).className = 'af-step done';
      });
      window.scrollTo({top:0, behavior:'smooth'});
    } else {
      showErr((res.data && res.data.message) ? res.data.message : 'Submission failed. Please try again.');
      btn.disabled = false;
      lbl.textContent = 'Issue My Etel-ID';
    }
  }).catch(function() {
    btn.disabled = false;
    lbl.textContent = 'Issue My Etel-ID';
    showErr('Network error. Please try again.');
  });
}
