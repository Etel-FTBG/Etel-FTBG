/* Etel-ID Edit profile (Premium v2). Same two server calls as before: etelid_profile_update (the whole form) and
   etelid_fayda_id_submit (front_image + back_image). Settings come from data attributes on #eid-pf (no inline script). */
(function () {
  'use strict';
  function $(id) { return document.getElementById(id); }
  var root = $('eid-pf'); if (!root) return;
  var _PF = { ajax: root.getAttribute('data-ajax'), nonce: root.getAttribute('data-nonce'), authNonce: root.getAttribute('data-auth-nonce'), portal: root.getAttribute('data-portal') };

  /* ---- Fayda ID self-submit (verification level 2) ---- */
  var _fidData = {};
  var fidToggle = $('fid-toggle');
  if (fidToggle) fidToggle.addEventListener('click', function () { var el = $('fid-upload'); if (el) el.hidden = !el.hidden; });
  function fidPreview(side) {
    var f = $('fid-' + side).files[0];
    if (!f) return;
    var reader = new FileReader();
    reader.onload = function (e) {
      _fidData[side] = e.target.result;
      var prev = $('fid-preview'), old = $('fid-prev-' + side);
      var img = document.createElement('img');
      img.id = 'fid-prev-' + side; img.className = 'eid-pf-fimg'; img.alt = ''; img.src = e.target.result;
      if (old) prev.replaceChild(img, old); else prev.appendChild(img);
      if (_fidData.front && _fidData.back) $('fid-submit').disabled = false;
    };
    reader.readAsDataURL(f);
  }
  function fidSubmit() {
    if (!_fidData.front || !_fidData.back) return;
    var btn = $('fid-submit'), lbl = $('fid-submit-lbl'), msg = $('fid-msg');
    btn.disabled = true; lbl.textContent = 'Submitting...';
    var body = 'action=etelid_fayda_id_submit&nonce=' + encodeURIComponent(_PF.authNonce)
      + '&front_image=' + encodeURIComponent(_fidData.front)
      + '&back_image=' + encodeURIComponent(_fidData.back);
    fetch(_PF.ajax, { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, body: body, credentials: 'same-origin' })
      .then(function (r) { return r.json(); })
      .then(function (j) {
        msg.className = 'eid-pf-fmsg ' + (j.success ? 'ok' : 'err');
        msg.textContent = (j.data && j.data.message) ? j.data.message : (j.success ? 'Submitted.' : 'Something went wrong.');
        if (j.success) { setTimeout(function () { window.location.reload(); }, 1400); }
        else { btn.disabled = false; lbl.textContent = 'Submit for Review'; }
      })
      .catch(function () {
        msg.className = 'eid-pf-fmsg err'; msg.textContent = 'Network error. Please try again.';
        btn.disabled = false; lbl.textContent = 'Submit for Review';
      });
  }
  ['front', 'back'].forEach(function (s) { var i = $('fid-' + s); if (i) i.addEventListener('change', function () { fidPreview(s); }); });
  var fs = $('fid-submit'); if (fs) fs.addEventListener('click', fidSubmit);

  /* ---- Profile photo: pick, shrink to 400px, keep as a data URL in the form ---- */
  function showImg(box, url) {
    if (!box) return;
    while (box.firstChild) box.removeChild(box.firstChild);
    var img = document.createElement('img'); img.src = url; img.alt = ''; box.appendChild(img);
  }
  function updatePhotoPreview(url) { showImg($('pf-photo-preview'), url); showImg($('pf-av-display'), url); }
  function photoErr(text) { var e = $('pf-photo-err'); e.textContent = text || ''; e.classList.toggle('show', !!text); }
  $('pf-photo-btn').addEventListener('click', function () { $('pf-photo-file').click(); });
  $('pf-photo-file').addEventListener('change', function () {
    var input = this; photoErr('');
    if (!input.files || !input.files[0]) return;
    var file = input.files[0];
    if (!file.type.match(/^image\//)) { photoErr('Please select an image file (JPG, PNG, WebP).'); return; }
    var reader = new FileReader();
    reader.onload = function (e) {
      var img = new Image();
      img.onload = function () {
        var MAX = 400, w = img.width, h = img.height;
        if (w > MAX || h > MAX) {
          if (w > h) { h = Math.round(h * MAX / w); w = MAX; }
          else       { w = Math.round(w * MAX / h); h = MAX; }
        }
        var canvas = document.createElement('canvas');
        canvas.width = w; canvas.height = h;
        canvas.getContext('2d').drawImage(img, 0, 0, w, h);
        var compressed = canvas.toDataURL('image/jpeg', 0.80);
        $('pf-photo-url').value = compressed;
        updatePhotoPreview(compressed);
      };
      img.src = e.target.result;
    };
    reader.readAsDataURL(file);
  });

  /* ---- Changing the email address asks for the current password ---- */
  (function () {
    var em = document.querySelector('[name=email]'), wrap = $('pf-curpw-wrap');
    if (!em || !wrap) return;
    var orig = (em.value || '').trim().toLowerCase();
    em.addEventListener('input', function () { wrap.hidden = ((em.value || '').trim().toLowerCase() === orig); });
  })();

  /* ---- Save ---- */
  function note(kind, text) {
    $('pf-err').classList.remove('show'); $('pf-ok').classList.remove('show');
    if (!text) return;
    $(kind === 'ok' ? 'pf-ok-text' : 'pf-err-text').textContent = text;
    var box = $(kind === 'ok' ? 'pf-ok' : 'pf-err'); box.classList.add('show');
    box.scrollIntoView({ behavior: 'smooth', block: 'center' });
  }
  $('pf-form').addEventListener('submit', function (e) {
    e.preventDefault();
    var btn = $('pf-submit-btn'), lbl = $('pf-submit-lbl');
    btn.disabled = true; lbl.textContent = 'Saving...'; note('', '');
    var data = new FormData(this);
    var body = 'action=etelid_profile_update&nonce=' + _PF.nonce;
    data.forEach(function (v, k) { body += '&' + encodeURIComponent(k) + '=' + encodeURIComponent(v); });
    fetch(_PF.ajax, { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, body: body })
      .then(function (r) { return r.json(); })
      .then(function (res) {
        if (res.success) {
          note('ok', (res.data && res.data.message) || 'Profile updated successfully!');
          var name = document.querySelector('[name=full_name]').value, nameEl = $('pf-display-name');
          if (nameEl && name) nameEl.textContent = name;
          var photoUrl = $('pf-photo-url').value;
          if (photoUrl) updatePhotoPreview(photoUrl);
          setTimeout(function () { window.location.href = _PF.portal; }, 2000);
        } else {
          note('err', (res.data && res.data.message) ? res.data.message : 'Update failed. Please try again.');
        }
        btn.disabled = false; lbl.textContent = 'Save Profile';
      })
      .catch(function () { btn.disabled = false; lbl.textContent = 'Save Profile'; note('err', 'Network error. Please try again.'); });
  });
})();
