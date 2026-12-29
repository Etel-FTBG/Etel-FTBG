/* ETEL Pay Verify identity: with Etel-ID, or by sending a document for review. It moves no money.
   Server words are written with textContent, never as HTML. Pictures are sent only when Submit is pressed. */
(function () {
  'use strict';
  var WORDS = {
    en: { title: 'Verify identity', sub: 'Show who you are', off: 'No internet. Check your connection.', verified: 'Identity verified', verifiedS: 'Your identity is verified. Your daily limit is shown in Limits and safety.', seeLimits: 'Limits and safety', backMe: 'Back to Me',
          pending: 'Your documents are waiting for review.', eid: 'Verify with Etel-ID', eidS: 'Fastest. No document to upload.', docs: 'Upload a document', docsS: 'ETEL checks it by hand', eidHow: 'Your wallet phone number is checked with Etel-ID.', connect: 'Connect Etel-ID and verify', noEid: 'No Etel-ID yet? Create one',
          docType: 'Document type', natId: 'Ethiopian National ID', passport: 'Passport', licence: 'Driving licence', front: 'Photo of the document front', selfie: 'Selfie with the document (optional)', submit: 'Submit for review', needFront: 'Add a photo of the front.', badPhoto: 'That picture could not be read.', sentOk: 'Sent for review.', failed: 'It did not work. Try again.', loadErr: 'Could not load.', retry: 'Try again',
          home: 'Home', histNav: 'History', scan: 'Scan', me: 'Me' },
    am: { title: 'ማንነት ያረጋግጡ', sub: 'ማንነትዎን ያሳዩ', off: 'ኢንተርኔት የለም። ግንኙነትዎን ያረጋግጡ።', verified: 'ማንነትዎ ተረጋግጧል', verifiedS: 'ማንነትዎ ተረጋግጧል። የቀን ገደብዎ በገደብና ደህንነት ውስጥ ይታያል።', seeLimits: 'ገደብና ደህንነት', backMe: 'ወደ እኔ ተመለስ',
          pending: 'ሰነዶችዎ ማረጋገጫ እየጠበቁ ነው።', eid: 'በEtel-ID ያረጋግጡ', eidS: 'ፈጣኑ። ሰነድ መጫን አያስፈልግም።', docs: 'ሰነድ ይጫኑ', docsS: 'ETEL በእጅ ያረጋግጣል', eidHow: 'የዋሌት ስልክ ቁጥርዎ በEtel-ID ይረጋገጣል።', connect: 'Etel-ID አገናኝና አረጋግጥ', noEid: 'Etel-ID የለዎትም? ይፍጠሩ',
          docType: 'የሰነድ ዓይነት', natId: 'የኢትዮጵያ ብሔራዊ መታወቂያ', passport: 'ፓስፖርት', licence: 'መንጃ ፈቃድ', front: 'የሰነዱ ፊት ፎቶ', selfie: 'ከሰነዱ ጋር የራስዎ ፎቶ (አማራጭ)', submit: 'ለማረጋገጫ ላክ', needFront: 'የፊቱን ፎቶ ይጨምሩ።', badPhoto: 'ስዕሉ አልተነበበም።', sentOk: 'ለማረጋገጫ ተልኳል።', failed: 'አልተሳካም። እንደገና ይሞክሩ።', loadErr: 'አልተጫነም።', retry: 'እንደገና ይሞክሩ',
          home: 'መነሻ', histNav: 'ታሪክ', scan: 'ስካን', me: 'እኔ' }
  };
  var lang = 'en', docs = { front: '', selfie: '' }, sending = false;
  function $(id) { return document.getElementById(id); }
  function w(k) { return WORDS[lang][k]; }
  function say(id, msg) { $(id).textContent = msg || ''; $(id).hidden = !msg; }

  async function load() {
    $('load-err').hidden = true;
    try {
      var b = await EP_API.getBalance();
      if (!b || !b.success) throw new Error('no status');
      var done = b.data.kyc_status === 'verified';
      $('done-box').hidden = !done; $('flow').hidden = done; $('pending').hidden = b.data.kyc_status !== 'pending';
      $('fin').textContent = done && b.data.etelid_fin ? 'Etel-ID: ' + b.data.etelid_fin : '';
    } catch (e) { $('load-err').hidden = false; }
  }
  function path(which) {
    ['etelid', 'docs'].forEach(function (k) { $('path-' + k).hidden = k !== which; $('way-' + k).setAttribute('aria-expanded', k === which ? 'true' : 'false'); });
    $('path-' + which).scrollIntoView({ block: 'nearest' });
  }
  async function etelid() {
    if (sending) return; sending = true; $('eid-go').disabled = true; say('eid-err', ''); say('eid-result', '');
    try {
      var j = await EP_API.call('ep_etelid_kyc_sync', {}), d = (j && j.data) || {};
      if (j && j.success) {
        say('eid-result', [d.full_name, d.etelid_fin ? 'Etel-ID: ' + d.etelid_fin : '', d.message].filter(Boolean).join(' · '));
        if (d.kyc_status === 'verified') await load();
      } else say('eid-err', d.message || w('failed'));
    } catch (e) { say('eid-err', w('failed')); }
    sending = false; $('eid-go').disabled = false;
  }
  /* keep the picture readable but not huge (the server takes up to 3 MB) */
  function pick(key, input) {
    var f = input.files[0]; docs[key] = ''; $('prev-' + key).hidden = true; input.parentNode.classList.remove('has');
    if (!f) return;
    var url = URL.createObjectURL(f), img = new Image();
    img.onload = function () {
      var k = Math.min(1, 1600 / Math.max(img.width, img.height)), c = document.createElement('canvas');
      c.width = Math.max(1, Math.round(img.width * k)); c.height = Math.max(1, Math.round(img.height * k));
      var g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); g.drawImage(img, 0, 0, c.width, c.height);
      var data = c.toDataURL('image/jpeg', 0.85);
      URL.revokeObjectURL(url);
      docs[key] = data.split(',')[1]; $('prev-' + key).src = data; $('prev-' + key).hidden = false; input.parentNode.classList.add('has');
    };
    img.onerror = function () { URL.revokeObjectURL(url); say('doc-err', w('badPhoto')); };
    img.src = url;
  }
  async function submit(ev) {
    ev.preventDefault();
    if (sending) return;
    if (!docs.front) return say('doc-err', w('needFront'));
    sending = true; $('doc-go').disabled = true; say('doc-err', '');
    try {
      var j = await EP_API.call('ep_kyc_submit', { doc_type: $('doc-type').value, doc_front_b64: docs.front, selfie_b64: docs.selfie || null });
      if (j && j.success) { EP_CORE.toast(w('sentOk'), 'ok'); setTimeout(function () { EP_CORE.nav('profile'); }, 1500); return; }
      say('doc-err', (j && j.data && j.data.message) || w('failed'));
    } catch (e) { say('doc-err', w('failed')); }
    sending = false; $('doc-go').disabled = false;
  }
  function words() {
    var els = document.querySelectorAll('[data-w]');
    for (var i = 0; i < els.length; i++) els[i].textContent = w(els[i].getAttribute('data-w'));
  }
  function signal() { $('off').hidden = navigator.onLine !== false; }

  EP_CORE.onReady(function () {
    EP_CORE.registerSW();
    if (!EP_CORE.requireAuth()) return;
    lang = EP_CORE.getLang() === 'am' ? 'am' : 'en';
    words(); signal();
    $('way-etelid').addEventListener('click', function () { path('etelid'); });
    $('way-docs').addEventListener('click', function () { path('docs'); });
    $('eid-go').addEventListener('click', etelid);
    $('doc-front').addEventListener('change', function () { say('doc-err', ''); pick('front', this); });
    $('doc-selfie').addEventListener('change', function () { pick('selfie', this); });
    $('path-docs').addEventListener('submit', submit);
    $('retry').addEventListener('click', load);
    window.addEventListener('online', function () { signal(); load(); });
    window.addEventListener('offline', signal);
    window.addEventListener('load', function () { var b = $('etel-apps-btn'); if (b) $('hd-apps').appendChild(b); });
    load();
  });
})();
