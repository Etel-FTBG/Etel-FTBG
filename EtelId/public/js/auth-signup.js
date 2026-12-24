/* Etel-ID create account: name checks, steps 1-3 validation, duplicate checks. */
/* Ethiopic Unicode block is U+1200-U+137F (decimal 4608-4991). Written as
 * charCode comparison rather than a \u-escaped regex literal, since this
 * source file is otherwise kept ASCII-clean for the same WAF-safety
 * reason PHP files here are. */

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
/* Requires at least two names (given name + father's name, the standard
 * Ethiopian full-name convention), each at least 3 letters, no two
 * identical words, and not a common placeholder/keyboard-mash word -
 * "Da fa" (a genuine case seen live: two 2-letter nonsense words) passed
 * the original 2-letter-minimum, non-repeated-word-blind version.
 * Mirrors EtelID_Auth_Ajax::is_real_full_name() server-side. */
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
    if (seen[lw]) return false; /* same word repeated */
    seen[lw] = true;
  }
  return true;
}
/* Same shape as isRealFullName(), for the optional Amharic name field -
 * each word must actually contain Amharic script and be at least 3
 * characters (not a single stray glyph), with no word repeated - "chuch
 * chuch"-style repeated test input (a genuine case seen live) no longer
 * passes. Mirrors EtelID_Auth_Ajax::is_real_amharic_name() server-side. */
function isRealAmharicName(nameAm) {
  var words = nameAm.split(/\s+/).filter(function(w){ return w.length > 0; });
  if (words.length < 2) return false;
  var seen = {};
  for (var i = 0; i < words.length; i++) {
    var w = words[i];
    if (w.length < 3 || countAmharicChars(w) < 3) return false;
    if (seen[w]) return false; /* same word repeated */
    seen[w] = true;
  }
  return true;
}
/* Rebuilds the Zone/City <select> to only offer zones that belong to
 * whichever Region is currently selected - this is what stops a
 * region/zone mismatch (e.g. "Tigray" + "Shashamane and Hawassa",
 * a real case seen live) from being possible to submit at all. */
function populateZones() {
  var region = document.getElementById('reg-region').value;
  var sel    = document.getElementById('reg-zone');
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
  placeholder.textContent = '— Select —';
  sel.appendChild(placeholder);
  zones.forEach(function(z){
    var o = document.createElement('option');
    o.value = z; o.textContent = z;
    sel.appendChild(o);
  });
}
function isValidEthiopianPhone(phone) {
  var digits = (phone || '').replace(/[^0-9]/g, '');
  if (digits.length === 12 && digits.slice(0,3) === '251') digits = digits.slice(3);
  else if (digits.length === 10 && digits[0] === '0') digits = digits.slice(1);
  return /^[79][0-9]{8}$/.test(digits);
}
function regNext(from) {
  hideNotices(); clearFieldErrs();
  if (from===1) {
    var phone = document.getElementById('reg-phone').value.trim();
    var pw    = document.getElementById('reg-password').value;
    var pwc   = document.getElementById('reg-password-confirm').value;
    var ok = true;
    if (!phone) { fieldErr('reg-phone', 'Phone number is required.'); ok = false; }
    else if (!isValidEthiopianPhone(phone)) { fieldErr('reg-phone', 'Enter a valid Ethiopian phone number, e.g. 0912345678 or +251123456789.'); ok = false; }
    if (pw.length<8) { fieldErr('reg-password', 'Password must be at least 8 characters.'); ok = false; }
    if (pw!==pwc) { fieldErr('reg-password-confirm', 'Passwords do not match.'); ok = false; }
    if (!ok) return;
    /* Live duplicate-phone check against the database before advancing
     * to Step 2 - EtelID_Auth::register() already blocks a duplicate
     * phone at final submit, this surfaces the same signal immediately. */
    checkDuplicatePhone(phone, function(taken){
      if (taken) {
        fieldErr('reg-phone', 'An account with this phone number already exists. Please sign in instead.');
        return;
      }
      setRegStep(2);
    });
    return;
  }
  if (from===2) {
    var name    = document.getElementById('reg-full-name').value.trim();
    var nameAm  = document.getElementById('reg-full-name-am').value.trim();
    var dob     = document.getElementById('reg-dob').value;
    var email   = document.getElementById('reg-email').value.trim();
    var region  = document.getElementById('reg-region').value;
    var zone    = document.getElementById('reg-zone').value.trim();
    var ok2 = true;
    if (!name) { fieldErr('reg-full-name', 'Full name is required.'); ok2 = false; }
    else if (!isRealFullName(name)) { fieldErr('reg-full-name', 'Enter your real full name - at least two names (e.g. given name and father\'s name), each at least 3 letters, not repeated or a placeholder word.'); ok2 = false; }
    if (nameAm && !isRealAmharicName(nameAm)) { fieldErr('reg-full-name-am', 'Enter your full name in Amharic script (at least two real words, not repeated), or leave this blank.'); ok2 = false; }
    var dobOk = false;
    if (!dob)  { fieldErr('reg-dob', 'Date of birth is required.'); ok2 = false; }
    else {
      var age = ageFromDob(dob);
      if (age === null) { fieldErr('reg-dob', 'Enter a valid date.'); ok2 = false; }
      else if (age < 0) { fieldErr('reg-dob', 'Date of birth cannot be in the future.'); ok2 = false; }
      else if (age < 10) { fieldErr('reg-dob', 'You must be at least 10 years old to register.'); ok2 = false; }
      else if (age > 120) { fieldErr('reg-dob', 'Enter a valid date of birth.'); ok2 = false; }
      else { dobOk = true; }
    }
    if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) { fieldErr('reg-email', 'Enter a valid email address, or leave it blank.'); ok2 = false; }
    if (!region) { fieldErr('reg-region', 'Region is required.'); ok2 = false; }
    if (!zone)   { fieldErr('reg-zone', 'Please select your zone/city.'); ok2 = false; }
    else if (region && (_ZONES_BY_REGION[region]||[]).indexOf(zone) === -1) { fieldErr('reg-zone', 'Select a zone/city that belongs to the chosen region.'); ok2 = false; }
    if (!ok2) return;
    /* All local checks passed - run the live duplicate-name check, then
     * (if an email was given) the live duplicate-email check, against
     * the database, and if both come back clear, create the account
     * directly (no separate Company/Role step - see doRegister()). */
    if (!dobOk) return;
    checkDuplicateName(name, dob, function(result){
      if (result.duplicate) {
        fieldErr('reg-full-name', 'An account with this name and date of birth already exists. Please sign in instead, or contact support if this is an error.');
        return;
      }
      if (!applyNameMatchLevel(result.matchLevel)) return;
      if (!email) { setRegStep(3); return; }
      checkDuplicateEmail(email, function(taken){
        if (taken) {
          fieldErr('reg-email', 'This email is already registered. Please use a different email, or sign in instead.');
          return;
        }
        setRegStep(3);
      });
    });
    return;
  }
  if (from===3) {
    var ok3 = true;
    if (!_capturedImg.photo)        { fieldErr('reg-photo', 'Please add a profile photo.'); ok3 = false; }
    if (!_capturedImg['fayda-front']) { fieldErr('reg-fayda-front', 'Please add a photo of the front of your Fayda ID.'); ok3 = false; }
    if (!_capturedImg['fayda-back'])  { fieldErr('reg-fayda-back', 'Please add a photo of the back of your Fayda ID.'); ok3 = false; }
    if (!ok3) return;
    doRegister();
    return;
  }
}
/* Ethiopian full names are given-name + father's-name (+
 * grandfather's-name etc), not first/last in the Western sense - see
 * EtelID_DB::name_match_level()'s own comment. Mirrors its 0-3 scale
 * client-side: level 1 (given name only) is too common to act on;
 * level 2 (given + father's name both match) is a real live-reported
 * case - two different people whose first two names matched - and is
 * blocking until a 3rd (grandfather's) name is added; level 3 (the
 * full entered name matches) is the strongest name-only signal this
 * can produce but still isn't DOB-backed, so it stays a warning.
 * Returns false when Step 2 -> Step 3 should be held back. */
function applyNameMatchLevel(level) {
  var warnEl  = document.getElementById('warn-reg-full-name');
  if (level >= 2) {
    fieldErr('reg-full-name', "This given name and father's name match an existing record. Please also add your grandfather's name (a 3rd name) so we can tell you apart, then continue.");
    warnEl.style.display = 'none';
    return false;
  }
  if (level === 3) {
    warnEl.textContent = 'Note: this exact name already exists (different date of birth on file). If this is you, please sign in instead.';
    warnEl.style.display = 'block';
  } else {
    warnEl.style.display = 'none';
  }
  return true;
}
/* Live checks against the database (etelid_check_duplicate_name /
 * etelid_check_duplicate_email AJAX actions) - fire on blur of the
 * relevant field once it locally looks valid, and again as the final
 * gate before Step 2 -> Step 3, so a name+DOB combination that's
 * already registered, or an email already in use, is caught while
 * filling the form, not only after clicking "Create My Etel-ID" at
 * the very end. Name+DOB together blocks (a real duplicate signal);
 * a given+father's-name match (applyNameMatchLevel()'s level 2) also
 * blocks, asking for a 3rd name; email always blocks since it should
 * map to one account. */
var _dupNameCheck  = { key: '', result: null, checked: false };
var _dupEmailCheck = { key: '', taken: false, checked: false };
function checkDuplicateName(name, dob, cb) {
  var key = name.toLowerCase() + '|' + dob;
  if (_dupNameCheck.checked && _dupNameCheck.key === key) {
    cb(_dupNameCheck.result);
    return;
  }
  post({ action: 'etelid_check_duplicate_name', full_name: name, dob: dob }, function(r) {
    var result = {
      duplicate:   !!(r.success && r.data && r.data.duplicate),
      matchLevel:  (r.success && r.data && r.data.match_level) ? r.data.match_level : 0,
    };
    _dupNameCheck = { key: key, result: result, checked: true };
    cb(result);
  });
}
function checkDuplicateEmail(email, cb) {
  var key = email.toLowerCase();
  if (_dupEmailCheck.checked && _dupEmailCheck.key === key) {
    cb(_dupEmailCheck.taken);
    return;
  }
  post({ action: 'etelid_check_duplicate_email', email: email }, function(r) {
    var taken = !!(r.success && r.data && r.data.taken);
    _dupEmailCheck = { key: key, taken: taken, checked: true };
    cb(taken);
  });
}
var _dupPhoneCheck = { key: '', taken: false, checked: false };
function checkDuplicatePhone(phone, cb) {
  var key = phone.toLowerCase();
  if (_dupPhoneCheck.checked && _dupPhoneCheck.key === key) {
    cb(_dupPhoneCheck.taken);
    return;
  }
  post({ action: 'etelid_check_duplicate_phone', phone: phone }, function(r) {
    var taken = !!(r.success && r.data && r.data.taken);
    _dupPhoneCheck = { key: key, taken: taken, checked: true };
    cb(taken);
  });
}
document.getElementById('reg-phone').addEventListener('blur', function() {
  var phone = this.value.trim();
  if (!phone || !isValidEthiopianPhone(phone)) return;
  checkDuplicatePhone(phone, function(taken) {
    if (taken) {
      fieldErr('reg-phone', 'An account with this phone number already exists. Please sign in instead.');
    }
  });
});
document.getElementById('reg-full-name').addEventListener('blur', function() {
  var name = this.value.trim();
  var dob  = document.getElementById('reg-dob').value;
  if (!name || !dob || !isRealFullName(name) || ageFromDob(dob) === null) return;
  checkDuplicateName(name, dob, function(result) {
    if (result.duplicate) {
      fieldErr('reg-full-name', 'An account with this name and date of birth already exists. Please sign in instead, or contact support if this is an error.');
    } else {
      applyNameMatchLevel(result.matchLevel);
    }
  });
});
document.getElementById('reg-email').addEventListener('blur', function() {
  var email = this.value.trim();
  if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return;
  checkDuplicateEmail(email, function(taken) {
    if (taken) {
      fieldErr('reg-email', 'This email is already registered. Please use a different email, or sign in instead.');
    }
  });
});
/* -- Step 3: Profile photo + Fayda ID capture --
 * "Open Camera" is a plain <input type=file capture="user|environment">
 * (see cam-file-cam-<kind> in the HTML above), the exact same mechanism
 * templates/apply-form.php's already-working "Take Selfie"/"Take Photo"
 * buttons use - it launches the device's native camera app via an
 * Android/iOS intent, not a JS API. An earlier version of this used
 * getUserMedia() for a live in-page preview so the crop guide frame
 * could be shown while framing the shot; that turned out unreliable on
 * live devices (secure-context and per-origin permission requirements
 * that this proven, already-working native-camera pattern doesn't have
 * at all), so this now matches the reliable approach instead. The
 * guide frame stays as a purely visual alignment aid on the empty box
 * (see .eid-cam-guide in etelid-auth.css); the actual crop happens
 * after the fact in camFileChange(), the same way an uploaded gallery
 * photo is already cropped - a centre-crop to the ID-1 card ratio
 * (85.6mm x 54mm ~= 1.586:1) so the stored image is just the card, not
 * the desk/hand/background around it. */
var CAM = {
  'photo':        { crop: false },
  'fayda-front':  { crop: true  },
  'fayda-back':   { crop: true  }
};
