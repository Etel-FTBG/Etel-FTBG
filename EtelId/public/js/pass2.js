/* Etel-ID second verification (Premium v2): face photo, then a few details. Same server action and fields as before:
   action etelid_pass2_submit + nonce + face_image + occupation, income_range, source_of_funds, next_of_kin_name, next_of_kin_phone. */
(function () {
  'use strict';
  function $(id) { return document.getElementById(id); }
  var root = $('eid-p2'); if (!root) return;
  var box = $('p2-cam-box'), video = $('p2-video'), canvas = $('p2-canvas'), file = $('p2-file');
  var bStart = $('p2-start'), bCap = $('p2-capture'), bRetake = $('p2-retake'), bUp = $('p2-upload');
  var stream = null, face = '';
  var FIELDS = ['occupation', 'income_range', 'source_of_funds', 'next_of_kin_name', 'next_of_kin_phone'];

  function note(kind, text) {
    $('p2-err').classList.remove('show'); $('p2-ok').classList.remove('show');
    if (!text) return;
    $(kind === 'ok' ? 'p2-ok-text' : 'p2-err-text').textContent = text;
    $(kind === 'ok' ? 'p2-ok' : 'p2-err').classList.add('show');
    window.scrollTo(0, 0);
  }
  function fieldErr(id, text) {
    var e = $('p2-err-' + id), f = $(id);
    if (e) { e.textContent = text || ''; e.classList.toggle('show', !!text); }
    if (f) f.classList.toggle('has-error', !!text);
  }
  function stopCam() { if (stream) { stream.getTracks().forEach(function (t) { t.stop(); }); stream = null; } }
  function showPhoto(url) {
    face = url; stopCam();
    video.hidden = true; box.classList.remove('live'); box.classList.add('filled');
    var old = box.querySelector('img'); if (old) box.removeChild(old);
    var img = document.createElement('img'); img.src = url; img.alt = ''; box.appendChild(img);
    bStart.hidden = true; bCap.hidden = true; bUp.hidden = true; bRetake.hidden = false;
    fieldErr('face', '');
  }
  function reset() {
    face = ''; stopCam();
    var old = box.querySelector('img'); if (old) box.removeChild(old);
    video.hidden = true; box.classList.remove('live', 'filled');
    bStart.hidden = false; bCap.hidden = true; bUp.hidden = false; bRetake.hidden = true;
  }
  function faceErr(text) { var e = $('p2-err-face'); e.textContent = text || ''; e.classList.toggle('show', !!text); }

  bStart.addEventListener('click', function () {
    faceErr('');
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) { faceErr('This browser has no camera. Use "Upload a selfie instead".'); return; }
    navigator.mediaDevices.getUserMedia({ video: { facingMode: 'user' }, audio: false }).then(function (s) {
      stream = s; video.srcObject = s; video.hidden = false; box.classList.add('live');
      bStart.hidden = true; bCap.hidden = false;
    }).catch(function () { faceErr('Could not open the camera. Use "Upload a selfie instead".'); });
  });
  bCap.addEventListener('click', function () {
    canvas.width = video.videoWidth || 480; canvas.height = video.videoHeight || 480;
    canvas.getContext('2d').drawImage(video, 0, 0, canvas.width, canvas.height);
    showPhoto(canvas.toDataURL('image/jpeg', 0.85));
  });
  bRetake.addEventListener('click', reset);
  bUp.addEventListener('click', function () { file.click(); });
  file.addEventListener('change', function () {
    var f = file.files && file.files[0]; if (!f) return;
    var r = new FileReader(); r.onload = function (e) { showPhoto(e.target.result); }; r.readAsDataURL(f);
  });

  function step(n) {
    $('p2-step-1').hidden = (n !== 1); $('p2-step-2').hidden = (n !== 2);
    $('p2-dot-1').className = 'eid-reg-dot ' + (n === 1 ? 'active' : 'done');
    $('p2-dot-2').className = 'eid-reg-dot' + (n === 2 ? ' active' : '');
    note('', ''); window.scrollTo(0, 0);
  }
  $('p2-next').addEventListener('click', function () {
    if (!face) { faceErr('Please take a photo or upload a selfie first.'); return; }
    step(2);
  });
  $('p2-back').addEventListener('click', function () { step(1); });

  $('p2-submit').addEventListener('click', function () {
    var btn = this, v = {}, ok = true;
    FIELDS.forEach(function (id) {
      v[id] = $(id).value.trim();
      if (!v[id]) { fieldErr(id, 'Please fill this in.'); ok = false; } else fieldErr(id, '');
    });
    if (!face) { step(1); faceErr('Please take a photo or upload a selfie first.'); return; }
    if (!ok) return;
    btn.disabled = true; $('p2-submit-txt').textContent = 'Submitting...';
    var fd = new FormData();
    fd.append('action', 'etelid_pass2_submit');
    fd.append('nonce', root.getAttribute('data-nonce'));
    fd.append('face_image', face);
    FIELDS.forEach(function (id) { fd.append(id, v[id]); });
    fetch(root.getAttribute('data-ajax'), { method: 'POST', body: fd, credentials: 'same-origin' })
      .then(function (r) { return r.json(); })
      .then(function (j) {
        if (j && j.success) {
          note('ok', 'Verification complete. Taking you to your portal...');
          setTimeout(function () { window.location.href = root.getAttribute('data-portal'); }, 1400);
        } else {
          note('err', (j && j.data && j.data.message) ? j.data.message : 'Something went wrong. Please try again.');
          btn.disabled = false; $('p2-submit-txt').textContent = 'Complete verification';
        }
      })
      .catch(function () { note('err', 'No connection. Please try again.'); btn.disabled = false; $('p2-submit-txt').textContent = 'Complete verification'; });
  });
})();
