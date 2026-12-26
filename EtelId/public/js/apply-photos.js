
/* Profile photo - same canvas-resize-to-base64 technique already used
 * by the Edit Profile page's handlePhotoFile(), so both places produce
 * the same kind of compressed data URL the backend already expects in
 * the photo_url field. */
function etelIDPhotoFile(input) {
  if (!input.files || !input.files[0]) return;
  var file = input.files[0];
  if (!file.type.match(/^image\//)) { showErr('Please select an image file (JPG, PNG, WebP).'); return; }
  var reader = new FileReader();
  reader.onload = function(e) {
    var img = new Image();
    img.onload = function() {
      var MAX = 400;
      var w = img.width, h = img.height;
      if (w > MAX || h > MAX) {
        if (w > h) { h = Math.round(h * MAX / w); w = MAX; }
        else       { w = Math.round(w * MAX / h); h = MAX; }
      }
      var canvas = document.createElement('canvas');
      canvas.width = w; canvas.height = h;
      canvas.getContext('2d').drawImage(img, 0, 0, w, h);
      var compressed = canvas.toDataURL('image/jpeg', 0.80);
      _eidData.photo_url = compressed;
      document.getElementById('eid-photo-preview').innerHTML =
        '<img class="af-prev-photo" src="' + compressed + '" alt="">';
    };
    img.src = e.target.result;
  };
  reader.readAsDataURL(file);
}

/* Fayda front/back - same plain FileReader-to-base64 technique the Edit
 * Profile page's fidPreview() already uses for this exact document
 * type, stored straight into _eidData for etelIDSubmit() to send.
 * Takes the actual <input> element now, not a hardcoded ID lookup -
 * each side has two separate inputs now (camera + gallery), not one,
 * so 'eid-fayda-' + side no longer resolves to a real element. */
var _eidFaydaData = {};
function etelIDFaydaFile(side, input) {
  var f = input.files[0];
  if (!f) return;
  var reader = new FileReader();
  reader.onload = function(e) {
    _eidFaydaData[side] = e.target.result;
    _eidData['fayda_' + side + '_image'] = e.target.result;
    var prev = document.getElementById('eid-fayda-preview');
    var existing = document.getElementById('eid-fayda-prev-' + side);
    var imgHtml = '<img id="eid-fayda-prev-' + side + '" class="af-prev-fayda" src="' + e.target.result + '" alt="">';
    if (existing) { existing.outerHTML = imgHtml; } else { prev.insertAdjacentHTML('beforeend', imgHtml); }
  };
  reader.readAsDataURL(f);
}
/* -- Photo quality heuristics (client-side, no server/API needed) --
 * A live-reported case showed a random photo (a close-up of clothing
 * fabric) passing straight through as both the profile photo and the
 * Fayda ID sides. There is no server-side service here (no paid vision
 * API is connected) that could reliably confirm "this is a face" or
 * "this is a genuine ID document", so this is deliberately a
 * best-effort, free, client-side check rather than a guarantee:
 *   - apfImageSharpness() estimates detail/focus via average gradient
 *     magnitude on a downscaled grayscale copy of the image (a simple
 *     Sobel-like edge measure) - catches an image that's blank, a
 *     near-solid color, or badly out of focus (e.g. a finger over the
 *     lens), which a real photo of a face or document won't be. The
 *     threshold is intentionally lenient to avoid rejecting real
 *     photos taken in imperfect conditions.
 *   - For the profile photo specifically, the browser's own
 *     FaceDetector API (Shape Detection API - available in Chrome on
 *     Android, which is what was used live; not on every browser) is
 *     used to confirm an actual face is present. Where it's
 *     unavailable, this check is skipped rather than blocking
 *     registration on browsers that can't run it (fails open, not
 *     closed - it's a bonus check, not the only gate: the sharpness
 *     check above still runs everywhere). */
function apfImageSharpness(dataUrl, cb) {
  var img = new Image();
  img.onload = function() {
    var W = 80, H = Math.max(1, Math.round(80 * img.height / img.width));
    var canvas = document.createElement('canvas');
    canvas.width = W; canvas.height = H;
    var ctx = canvas.getContext('2d');
    ctx.drawImage(img, 0, 0, W, H);
    var data;
    try { data = ctx.getImageData(0, 0, W, H).data; } catch (e) { cb(null); return; }
    var gray = new Float32Array(W * H);
    for (var i = 0; i < W * H; i++) {
      gray[i] = 0.299 * data[i * 4] + 0.587 * data[i * 4 + 1] + 0.114 * data[i * 4 + 2];
    }
    var sum = 0, n = 0;
    for (var y = 0; y < H - 1; y++) {
      for (var x = 0; x < W - 1; x++) {
        var idx = y * W + x;
        sum += Math.abs(gray[idx] - gray[idx + 1]) + Math.abs(gray[idx] - gray[idx + W]);
        n++;
      }
    }
    cb(n ? sum / n : 0);
  };
  img.onerror = function() { cb(null); };
  img.src = dataUrl;
}
/* The browser's own native FaceDetector (Shape Detection API) turned
 * out to essentially never actually be present - live testing on
 * Chrome/Android (the one browser that ever shipped it) still let a
 * sharp, textured but face-less photo straight through, because
 * "typeof FaceDetector !== 'undefined'" was false there too, silently
 * skipping the whole check and leaving only the blur heuristic (which
 * can't tell a real face apart from any other sharp, detailed image).
 * Replaced with a real, free, open face-detection model (face-api.js,
 * a thin wrapper around TensorFlow.js's tiny face detector) loaded
 * lazily from a CDN on first use - actual AI inference in the browser,
 * not a browser API that mostly doesn't exist. Same fail-open design
 * throughout (script/model load failure, detection error) so a CDN
 * hiccup degrades to the blur-only check rather than blocking
 * registration outright. */
var _apfFaceApiScriptPromise = null;
function apfLoadFaceApiScript() {
  if (_apfFaceApiScriptPromise) return _apfFaceApiScriptPromise;
  _apfFaceApiScriptPromise = new Promise(function(resolve, reject) {
    if (typeof faceapi !== 'undefined') { resolve(); return; }
    var s = document.createElement('script');
    s.src = _apRoot.getAttribute('data-faceapi');
    s.onload = function() { resolve(); };
    s.onerror = function() { reject(new Error('face-api.js script failed to load')); };
    document.head.appendChild(s);
  });
  return _apfFaceApiScriptPromise;
}
var _apfFaceModelsPromise = null;
function apfLoadFaceModels() {
  if (_apfFaceModelsPromise) return _apfFaceModelsPromise;
  _apfFaceModelsPromise = apfLoadFaceApiScript().then(function() {
    var MODEL_URL = _apRoot.getAttribute('data-facemodels');
    return faceapi.nets.tinyFaceDetector.loadFromUri(MODEL_URL);
  });
  return _apfFaceModelsPromise;
}
function apfDetectFaceReal(dataUrl, cb) {
  apfLoadFaceModels().then(function() {
    var img = new Image();
    img.onload = function() {
      try {
        var options = new faceapi.TinyFaceDetectorOptions({ inputSize: 224, scoreThreshold: 0.5 });
        faceapi.detectSingleFace(img, options).then(function(result) {
          cb(!!result);
        }).catch(function() { cb(true); });
      } catch (e) { cb(true); }
    };
    img.onerror = function() { cb(true); };
    img.src = dataUrl;
  }).catch(function() { cb(true); });
}
function apfCheckPhotoQuality(dataUrl, checkFace, cb) {
  if (!dataUrl) { cb(true); return; }
  apfImageSharpness(dataUrl, function(sharpness) {
    if (sharpness !== null && sharpness < 3) {
      cb(false, 'That photo looks blank or too blurry to be useful. Please retake it in better light, holding the camera steady, or upload a clearer photo.');
      return;
    }
    if (checkFace) {
      apfDetectFaceReal(dataUrl, function(hasFace) {
        if (!hasFace) {
          cb(false, "We couldn't find a face in that photo. Please take a clear selfie of yourself, or upload a real photo.");
        } else {
          cb(true);
        }
      });
    } else {
      cb(true);
    }
  });
}
function apfValidatePhotos(photoUrl, faydaFront, faydaBack, showFn, cb) {
  apfCheckPhotoQuality(photoUrl, true, function(ok, msg) {
    if (!ok) { showFn(msg); cb(false); return; }
    apfCheckPhotoQuality(faydaFront, false, function(ok2, msg2) {
      if (!ok2) { showFn(msg2); cb(false); return; }
      apfCheckPhotoQuality(faydaBack, false, function(ok3, msg3) {
        if (!ok3) { showFn(msg3); cb(false); return; }
        cb(true);
      });
    });
  });
}
