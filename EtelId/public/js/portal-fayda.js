/* Etel-ID admin Fayda Quick Register dialog (Premium v2, A2). Moved out of portal.php with the SAME server calls and fields:
   etelid_fayda_vision_extract (nonce, fayda_front_image, fayda_back_image) and etelid_fayda_quick_register (the 17 form fields).
   The browser OCR fallback (Tesseract) is our own copy. Messages and numbers from the server are shown as text. */
var box0 = document.getElementById('eid-fayda-modal');
var _pfNonce = box0 ? box0.getAttribute('data-nonce') : '', _pfAjax = box0 ? box0.getAttribute('data-ajax') : '', _pfOcr = box0 ? box0.getAttribute('data-ocr') : '';
var _pfScriptsLoaded = false;
function openFaydaModal(e) {
  if (e) e.preventDefault();
  box0.style.display = 'flex';
  document.body.style.overflow = 'hidden';
  if (!_pfScriptsLoaded) {
    _pfScriptsLoaded = true;
    var s2 = document.createElement('script'); s2.src = _pfOcr;
    document.body.appendChild(s2);
  }
}
function closeFaydaModal() { box0.style.display = 'none'; document.body.style.overflow = ''; }
if (box0) box0.addEventListener('click', function (e) { if (e.target === box0) closeFaydaModal(); });

(function(){
  var shots = { front: null, back: null };
  var extractBtn = document.getElementById('pf-extract-btn');
  var statusEl   = document.getElementById('pf-extract-status');

  function wireShot(side){
    var box  = document.getElementById('pf-' + side + '-box');
    var file = document.getElementById('pf-' + side + '-file');
    box.addEventListener('click', function(){ file.click(); });
    file.addEventListener('change', function(){
      var f = file.files[0];
      if (!f) return;
      var reader = new FileReader();
      reader.onload = function(e){
        shots[side] = e.target.result;
        box.classList.add('has-image');
        box.textContent = ''; var im = document.createElement('img'); im.src = e.target.result; im.alt = ''; box.appendChild(im);
        document.getElementById('pf_fayda_' + side + '_image').value = e.target.result;
        extractBtn.disabled = !(shots.front && shots.back);
      };
      reader.readAsDataURL(f);
    });
  }
  wireShot('front');
  wireShot('back');

  function digitsOnly(s){ return (s || '').replace(/[^0-9]/g, ''); }
  function linesOf(text){ return (text || '').split('\n').map(function(l){ return l.trim(); }).filter(Boolean); }

  /* ── Date of Birth ──────────────────────────────────────────
   * The front card prints TWO dates right after "Date of Birth":
   * an Ethiopian-calendar one (DD/MM/YYYY-ish) then the Gregorian
   * one (YYYY/MM/DD). Other dates (Print Date, Issue/Expiry on the
   * back) must NOT be picked up, so this only looks at a small
   * window right after the "birth" label on the FRONT, and prefers
   * the YYYY/MM/DD-shaped match (the Gregorian one). */
  function findDob(frontText){
    var lines = linesOf(frontText);
    var idx = -1;
    for (var i=0;i<lines.length;i++){
      if (/date of birth|የተወልዱ|የትውልድ/i.test(lines[i])) { idx = i; break; }
    }
    var window = idx >= 0 ? lines.slice(idx, idx+4).join(' ') : frontText;
    var ymd = window.match(/(\d{4})[\/\.\-](\d{1,2})[\/\.\-](\d{1,2})/);
    if (ymd) { var mm=('0'+ymd[2]).slice(-2), dd=('0'+ymd[3]).slice(-2); return ymd[1]+'-'+mm+'-'+dd; }
    var dmy = window.match(/(\d{1,2})[\/\.\-](\d{1,2})[\/\.\-](\d{4})/);
    if (dmy) { var dd2=('0'+dmy[1]).slice(-2), mm2=('0'+dmy[2]).slice(-2); return dmy[3]+'-'+mm2+'-'+dd2; }
    return '';
  }
  function findSex(text){
    if (/\bfemale\b/i.test(text) || /ሴት/.test(text)) return 'Female';
    if (/\bmale\b/i.test(text) || /ወንድ/.test(text)) return 'Male';
    return '';
  }
  /* ── Fayda FIN ───────────────────────────────────────────────
   * Anchor to the printed "FIN" label on the back. Deliberately
   * does NOT fall back to digits decoded from the QR — that QR
   * holds a signed/encrypted government payload, not plain text,
   * so any digit-looking substring in it is coincidental noise. */
  function findFin(backText){
    var m = (backText || '').match(/FIN\s*[:\-]?\s*([\d][\d\s]{8,18}[\d])/i);
    if (m) { var d = digitsOnly(m[1]); if (d.length >= 10 && d.length <= 13) return d; }
    return '';
  }
  var KNOWN_REGIONS = ['Addis Ababa','Oromia','Amhara','SNNP','Tigray','Sidama','South West Ethiopia','Central Ethiopia','Afar','Somali','Benishangul-Gumuz','Gambela','Harari','Dire Dawa'];
  function findRegion(backText){
    for (var i=0;i<KNOWN_REGIONS.length;i++){
      var re = new RegExp('\\b' + KNOWN_REGIONS[i].replace(/[\-\/]/g,'.') + '\\b', 'i');
      if (re.test(backText)) return KNOWN_REGIONS[i];
    }
    return '';
  }
  /* ── Zone / Woreda / Phone ──────────────────────────────────
   * The back card repeats each field as an Amharic label line,
   * an English label line, then the value (often Amharic value
   * then English value). So: find the English label line, then
   * take the next plausible value line — preferring one that's
   * mostly Latin script if both an Amharic and Latin value line
   * follow. */
  function valueAfterLabel(lines, labelRe, opts){
    opts = opts || {};
    for (var i=0;i<lines.length;i++){
      if (labelRe.test(lines[i])) {
        for (var j=i+1; j<Math.min(i+4, lines.length); j++){
          var v = lines[j];
          if (!v || labelRe.test(v)) continue;
          if (opts.digitsOnly) {
            var d = digitsOnly(v);
            if (d.length >= 9) return d.slice(0,10).replace(/^(\d{9})$/, '0$1');
            continue;
          }
          if (opts.latinOnly && !/^[A-Za-z0-9\s\.\-]+$/.test(v)) continue;
          if (/^[A-Za-z\u1200-\u137F0-9\s\.\-\/]{2,40}$/.test(v)) return v;
        }
      }
    }
    return '';
  }
  function findPhone(backText){ return valueAfterLabel(linesOf(backText), /phone number|ስልክ ቁ/i, { digitsOnly: true }); }
  function findZone(backText){ return valueAfterLabel(linesOf(backText), /subcity\s*\/\s*zone|ክፍለ ከተማ/i, { latinOnly: true }); }
  function findWoreda(backText){ return valueAfterLabel(linesOf(backText), /\bworeda\b|ወረዳ/i, { latinOnly: true }); }

  /* ── Name ────────────────────────────────────────────────────
   * Pure-Latin, multi-word, title-case-ish lines only — mixed
   * Latin/Ethiopic OCR noise (which the old version could match)
   * is excluded entirely rather than competing on length. */
  var IGNORE_LINES = /federal|democratic|republic|ethiopia|national|identification|identity|card|fayda|sex|date of birth|nationality|expiry|issued|print date|country of citizen/i;
  function findName(text){
    var lines = linesOf(text);
    var best = '';
    for (var i=0;i<lines.length;i++){
      var l = lines[i];
      if (IGNORE_LINES.test(l)) continue;
      if (/^[A-Z][A-Za-z]*(\s+[A-Z][A-Za-z]*){1,4}$/.test(l)) {
        if (l.length > best.length) best = l;
      }
    }
    return best;
  }

  function fillField(id, val){ if (val) document.getElementById(id).value = val; }

  function preprocessImage(dataUrl, cb){
    var img = new Image();
    img.onload = function(){
      var scale = Math.min( 2, Math.max( 1, 1600 / img.width ) );
      var w = Math.round(img.width * scale), h = Math.round(img.height * scale);
      var canvas = document.createElement('canvas');
      canvas.width = w; canvas.height = h;
      var ctx = canvas.getContext('2d');
      ctx.imageSmoothingEnabled = true;
      try { ctx.imageSmoothingQuality = 'high'; } catch(e){}
      ctx.drawImage(img, 0, 0, w, h);
      try {
        var imageData = ctx.getImageData(0, 0, w, h);
        var d = imageData.data;
        var contrast = 1.4, brightness = 14;
        for (var i = 0; i < d.length; i += 4) {
          var gray = 0.299*d[i] + 0.587*d[i+1] + 0.114*d[i+2];
          gray = (gray - 128) * contrast + 128 + brightness;
          gray = gray < 0 ? 0 : (gray > 255 ? 255 : gray);
          d[i] = d[i+1] = d[i+2] = gray;
        }
        ctx.putImageData(imageData, 0, 0);
      } catch(e) { /* tainted canvas or unsupported — use upscale-only result */ }
      cb(canvas.toDataURL('image/jpeg', 0.92));
    };
    img.onerror = function(){ cb(dataUrl); };
    img.src = dataUrl;
  }

  function runTesseractFallback(){
    statusEl.textContent = 'Sharpening photos for better reading…';
    Promise.all([
      new Promise(function(res){ preprocessImage(shots.front, res); }),
      new Promise(function(res){ preprocessImage(shots.back, res); })
    ]).then(function(prepped){
      var frontImg = prepped[0], backImg = prepped[1];
      statusEl.textContent = 'Scanning text (this can take 10–20s)…';
      function runOcr(langs){
        return Promise.all([
          Tesseract.recognize(frontImg, langs),
          Tesseract.recognize(backImg, langs)
        ]);
      }
      return runOcr('eng+amh').catch(function(){
        statusEl.textContent = 'Amharic OCR unavailable, retrying with English only…';
        return runOcr('eng');
      });
    }).then(function(results){
      var frontText = results[0] && results[0].data ? results[0].data.text : '';
      var backText  = results[1] && results[1].data ? results[1].data.text : '';
      var combined  = frontText + '\n' + backText;

      document.getElementById('pf_full_name').value = document.getElementById('pf_full_name').value || findName(frontText) || findName(backText);
      fillField('pf_dob', findDob(frontText));
      fillField('pf_sex', findSex(combined));
      fillField('pf_fayda_fin', findFin(backText));
      fillField('pf_region', findRegion(backText));
      fillField('pf_zone', findZone(backText));
      fillField('pf_woreda', findWoreda(backText));
      fillField('pf_phone', findPhone(backText));

      document.getElementById('pf_fayda_ocr_raw').value = combined.slice(0, 4000);
      statusEl.textContent = '✓ Extraction complete (basic OCR) — please review carefully.';
      statusEl.className = 'eap-g';
      extractBtn.disabled = false;
    }).catch(function(){
      statusEl.textContent = 'Could not read the photos automatically — fill in the fields by hand.';
      statusEl.className = 'eap-bad';
      extractBtn.disabled = false;
    });
  }

  extractBtn.addEventListener('click', function(){
    extractBtn.disabled = true;
    statusEl.textContent = 'Reading the card with AI vision…';
    statusEl.className = 'eap-g';

    var fd = new FormData();
    fd.append('action', 'etelid_fayda_vision_extract');
    fd.append('nonce', _pfNonce);
    fd.append('fayda_front_image', shots.front);
    fd.append('fayda_back_image', shots.back);

    fetch(_pfAjax, { method: 'POST', body: fd })
      .then(function(r){ return r.json(); })
      .then(function(data){
        if (data.success) {
          var d = data.data;
          document.getElementById('pf_full_name').value = document.getElementById('pf_full_name').value || d.full_name || '';
          fillField('pf_full_name_am', d.full_name_am);
          fillField('pf_dob', d.dob);
          fillField('pf_sex', d.sex);
          fillField('pf_nationality', d.nationality);
          fillField('pf_fayda_fin', d.fayda_fin);
          fillField('pf_region', d.region);
          fillField('pf_zone', d.zone);
          fillField('pf_woreda', d.woreda);
          fillField('pf_phone', d.phone);
          document.getElementById('pf_fayda_ocr_raw').value = JSON.stringify(d).slice(0, 4000);
          statusEl.textContent = '✓ Extraction complete — please review the fields below.';
          statusEl.className = 'eap-ok';
          extractBtn.disabled = false;
        } else if (data.data && data.data.code === 'no_api_key') {
          statusEl.textContent = 'AI vision not configured yet — falling back to basic OCR…';
          runTesseractFallback();
        } else {
          statusEl.textContent = ((data.data && data.data.message) || 'Vision extraction failed.') + ' Falling back to basic OCR…';
          runTesseractFallback();
        }
      })
      .catch(function(){
        statusEl.textContent = 'Network error reaching the vision API — falling back to basic OCR…';
        runTesseractFallback();
      });
  });

  document.getElementById('pf-form').addEventListener('submit', function(e){
    e.preventDefault();
    var btn = document.getElementById('pf-submit-btn');
    var res = document.getElementById('pf-result');
    btn.disabled = true; btn.textContent = 'Creating...';
    res.hidden = true;

    var fd = new FormData();
    fd.append('action', 'etelid_fayda_quick_register');
    fd.append('nonce', _pfNonce);
    fd.append('full_name', document.getElementById('pf_full_name').value);
    fd.append('full_name_am', document.getElementById('pf_full_name_am').value);
    fd.append('dob', document.getElementById('pf_dob').value);
    fd.append('sex', document.getElementById('pf_sex').value);
    fd.append('nationality', document.getElementById('pf_nationality').value);
    fd.append('fayda_fin', document.getElementById('pf_fayda_fin').value);
    fd.append('region', document.getElementById('pf_region').value);
    fd.append('zone', document.getElementById('pf_zone').value);
    fd.append('woreda', document.getElementById('pf_woreda').value);
    fd.append('phone', document.getElementById('pf_phone').value);
    fd.append('email', document.getElementById('pf_email').value);
    fd.append('primary_company_slug', document.getElementById('pf_primary_company_slug').value);
    fd.append('role', document.getElementById('pf_role').value);
    fd.append('notify_channel', (document.querySelector('input[name=pf_notify_channel]:checked')||{}).value || 'auto');
    fd.append('fayda_front_image', document.getElementById('pf_fayda_front_image').value);
    fd.append('fayda_back_image', document.getElementById('pf_fayda_back_image').value);
    fd.append('fayda_ocr_raw', document.getElementById('pf_fayda_ocr_raw').value);

    fetch(_pfAjax, { method: 'POST', body: fd })
      .then(function(r){ return r.json(); })
      .then(function(data){
        res.hidden = false; res.textContent = '';
        function line(txt, cls) { var d = document.createElement('div'); if (cls) d.className = cls; d.textContent = txt; res.appendChild(d); return d; }
        function link(href, txt) { var a = document.createElement('a'); a.href = href; a.target = '_blank'; a.rel = 'noopener'; a.className = 'eap-link'; a.textContent = txt; return a; }
        if (data && data.success) {
          var d = data.data;
          res.className = 'eap-msg ok';
          line('Created ' + d.etel_id, 'eap-strong');
          var ph = line('Phone: ' + d.phone + '   Temp password: '); var tp = document.createElement('strong'); tp.textContent = d.temp_password; ph.appendChild(tp);
          if (d.notify && d.notify.auto_sent) {
            line('Sent automatically via ' + (d.notify.auto_channel || '') + '.');
          } else {
            var row = document.createElement('div'); row.className = 'eap-actions';
            if (d.notify && d.notify.whatsapp_link) row.appendChild(link(d.notify.whatsapp_link, 'Send via WhatsApp'));
            if (d.notify && d.notify.telegram_link) row.appendChild(link(d.notify.telegram_link, 'Open Telegram'));
            res.appendChild(row);
          }
          document.getElementById('pf-form').reset();
          document.getElementById('pf-form').hidden = true;
          document.getElementById('pf-step1').hidden = true;
        } else {
          res.className = 'eap-msg err';
          var errMsg = (data && data.data && data.data.message) ? data.data.message
                     : (!data || typeof data !== 'object') ? 'Your session may have expired. Please fully reload this page (not from a background tab) and try again.'
                     : 'Could not create the member.';
          line(errMsg, 'eap-strong');
          btn.disabled = false; btn.textContent = 'Create Etel-ID & Send Password';
        }
      })
      .catch(function(err){
        res.hidden = false; res.className = 'eap-msg err'; res.textContent = '';
        var d = document.createElement('strong'); d.textContent = 'Network error: ' + err.message; res.appendChild(d);
        btn.disabled = false; btn.textContent = 'Create Etel-ID & Send Password';
      });
  });
})();
