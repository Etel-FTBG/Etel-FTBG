/* Etel-ID: "Open Camera" on a computer.
 * On a phone, <input type=file capture> opens the camera app. On a computer the browser ignores "capture" and opens the file picker instead.
 * This file fixes that, and only on a computer: a file input marked data-webcam (user = selfie camera, environment = ID card with a guide frame)
 * opens a small camera window on the page. "Take photo" puts the picture in the SAME input and fires its normal change event, so the page's own
 * code (crop, preview, upload) runs exactly as if a photo had been picked. If there is no camera, the person says no, or the browser has none, the window
 * says so and offers "Choose a photo", which opens the normal file picker. Phones and tablets are never touched. No image leaves the browser here. */
(function () {
  'use strict';
  var ua = navigator.userAgent || '';
  var phone = /Android|iPhone|iPad|iPod|Mobile/i.test(ua) || (navigator.maxTouchPoints > 1 && /Mac/i.test(navigator.platform || ''));
  var fine = !window.matchMedia || window.matchMedia('(pointer: fine)').matches;
  if (phone || !fine) return;

  var dlg = null, video = null, stream = null, active = null, last = null;

  function el(tag, cls, txt) { var e = document.createElement(tag); if (cls) e.className = cls; if (txt) e.textContent = txt; return e; }
  function stop() { if (stream) { stream.getTracks().forEach(function (t) { t.stop(); }); stream = null; } if (video) video.srcObject = null; }
  function close() {
    stop();
    if (dlg) { dlg.hidden = true; }
    document.documentElement.classList.remove('etel-wc-open');
    var back = last; last = null; active = null;
    if (back && back.focus) { try { back.focus(); } catch (e) { /* the page moved on */ } }
  }
  function build() {
    if (dlg) return;
    dlg = el('div', 'etel-wc'); dlg.hidden = true; dlg.setAttribute('role', 'dialog'); dlg.setAttribute('aria-modal', 'true'); dlg.setAttribute('aria-labelledby', 'etel-wc-t');
    var box = el('div', 'etel-wc-box');
    var h = el('h2', 'etel-wc-t', 'Camera'); h.id = 'etel-wc-t';
    var stage = el('div', 'etel-wc-stage');
    video = document.createElement('video'); video.className = 'etel-wc-video'; video.setAttribute('playsinline', ''); video.muted = true; video.autoplay = true;
    var guide = el('div', 'etel-wc-guide'); guide.setAttribute('aria-hidden', 'true');
    stage.appendChild(video); stage.appendChild(guide);
    var msg = el('p', 'etel-wc-msg'); msg.id = 'etel-wc-msg'; msg.setAttribute('role', 'status');
    var row = el('div', 'etel-wc-row');
    var take = el('button', 'etel-wc-gold', 'Take photo'); take.type = 'button'; take.id = 'etel-wc-take';
    var pick = el('button', 'etel-wc-ghost', 'Choose a photo'); pick.type = 'button'; pick.id = 'etel-wc-pick';
    var cancel = el('button', 'etel-wc-ghost', 'Cancel'); cancel.type = 'button'; cancel.id = 'etel-wc-cancel';
    row.appendChild(take); row.appendChild(pick); row.appendChild(cancel);
    box.appendChild(h); box.appendChild(stage); box.appendChild(msg); box.appendChild(row); dlg.appendChild(box); document.body.appendChild(dlg);
    cancel.addEventListener('click', close);
    dlg.addEventListener('click', function (e) { if (e.target === dlg) close(); });
    dlg.addEventListener('keydown', function (e) {
      if (e.key === 'Escape') { e.preventDefault(); close(); return; }
      if (e.key === 'Tab') {
        var f = [take, pick, cancel].filter(function (b) { return !b.hidden && !b.disabled; });
        if (!f.length) return;
        var i = f.indexOf(document.activeElement);
        if (e.shiftKey && i <= 0) { e.preventDefault(); f[f.length - 1].focus(); }
        else if (!e.shiftKey && (i === f.length - 1)) { e.preventDefault(); f[0].focus(); }
      }
    });
    pick.addEventListener('click', function () { var inp = active; close(); if (inp) { inp.__etelWcSkip = true; inp.click(); } });
    take.addEventListener('click', function () {
      var inp = active; if (!inp || !video.videoWidth) return;
      var c = document.createElement('canvas'); c.width = video.videoWidth; c.height = video.videoHeight;
      c.getContext('2d').drawImage(video, 0, 0, c.width, c.height);
      c.toBlob(function (blob) {
        if (!blob) { say('Could not take the photo. Try again, or choose a photo.', true); return; }
        var file;
        try { file = new File([blob], 'camera.jpg', { type: 'image/jpeg' }); } catch (e) { file = null; }
        if (!file || !window.DataTransfer) { say('This browser cannot attach the photo. Please choose a photo instead.', true); return; }
        try { var dt = new DataTransfer(); dt.items.add(file); inp.files = dt.files; } catch (e2) { say('This browser cannot attach the photo. Please choose a photo instead.', true); return; }
        close();
        inp.dispatchEvent(new Event('change', { bubbles: true }));
      }, 'image/jpeg', 0.9);
    });
  }
  /* True when the SERVER's Permissions-Policy header switches the camera off for this page (for example camera=()): no browser setting can fix that,
     so the window says so instead of telling the person to allow the camera. */
  function policyBlocks() {
    try { var pp = document.permissionsPolicy || document.featurePolicy; return !!(pp && pp.allowsFeature && !pp.allowsFeature('camera')); } catch (e) { return false; }
  }
  var POLICY_MSG = 'The camera is turned off for this page by the website settings. Please choose a photo instead.';
  function say(t, bad) { var m = document.getElementById('etel-wc-msg'); if (m) { m.textContent = t || ''; m.className = 'etel-wc-msg' + (bad ? ' bad' : ''); } }

  function open(inp) {
    build(); active = inp; last = document.activeElement;
    var guided = inp.getAttribute('data-webcam') === 'environment';
    dlg.querySelector('.etel-wc-guide').hidden = !guided;
    dlg.querySelector('.etel-wc-video').className = 'etel-wc-video' + (guided ? '' : ' mirror');
    var take = document.getElementById('etel-wc-take'), pick = document.getElementById('etel-wc-pick');
    take.disabled = true; pick.hidden = false; say('Opening the camera...');
    dlg.hidden = false; document.documentElement.classList.add('etel-wc-open'); pick.focus();
    if (policyBlocks()) { say(POLICY_MSG, true); return; }
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) { say('This browser has no camera. Please choose a photo instead.', true); return; }
    navigator.mediaDevices.getUserMedia({ video: { facingMode: guided ? { ideal: 'environment' } : 'user', width: { ideal: 1280 }, height: { ideal: 720 } }, audio: false }).then(function (s) {
      if (active !== inp || dlg.hidden) { s.getTracks().forEach(function (t) { t.stop(); }); return; }
      stream = s; video.srcObject = s;
      var p = video.play(); if (p && p.catch) p.catch(function () { /* autoplay is allowed for a muted camera */ });
      take.disabled = false; say(guided ? 'Hold the ID card inside the frame, then tap Take photo.' : 'Look at the camera, then tap Take photo.'); take.focus();
    }).catch(function (err) {
      var n = err && err.name;
      if (policyBlocks()) { say(POLICY_MSG, true); return; }
      say(n === 'NotAllowedError' || n === 'SecurityError' ? 'The camera is blocked. Allow the camera for this site in your browser, or choose a photo instead.' : (n === 'NotFoundError' || n === 'OverconstrainedError' ? 'No camera was found on this computer. Please choose a photo instead.' : 'Could not open the camera. Please choose a photo instead.'), true);
    });
  }
  /* A click on a marked file input (a person's tap, or the page's own input.click()) opens the camera window instead of the file picker. */
  document.addEventListener('click', function (e) {
    var t = e.target;
    if (!t || t.tagName !== 'INPUT' || t.type !== 'file' || !t.hasAttribute('data-webcam')) return;
    if (t.__etelWcSkip) { t.__etelWcSkip = false; return; }
    e.preventDefault();
    open(t);
  }, true);
})();
