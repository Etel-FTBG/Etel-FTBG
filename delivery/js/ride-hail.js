/* ETEL Ride R8 (Phase 2, approved picture 13): Street Hail. Additive layer (after ride-history.js). It draws ONE flat screen in #view-hail: a "Scan the driver code" box
   (camera), "or" a Driver code box (e.g. 3B45), "No drop-off yet? Pick a distance" chips (2 / 5 / 10 km) and the gold "Link this trip" button. The server
   action ride_hail_link (api/lib/ride_hail_link.php) links the trip when the rider is next to the driver. The sticker QR holds https://ride.etel.et/?hail=CODE,
   so a rider who scans it with the phone camera lands here with the code typed. The old nodes stay in the page and are hidden by CSS (css/ride-hail.css) while
   html[data-r8] is set. KEPT: the driver can still link the rider by phone number or Etel Code (a line says so; the app's own trip check opens that trip by itself),
   the open meter by km (the "Book a ride instead" button sets the chosen km with the old setManualKm, then opens Book). Text in English and Amharic (a draft). */
(function () {
'use strict';
if (window.__etelRideHail) return;
window.__etelRideHail = true;
var T = {
  en: { title: 'Street Hail', sub: 'Met an ETEL driver on the street? Link the trip.', scan: 'Scan the driver code', scanSub: 'On the sticker in the vehicle', or: 'or', codeL: 'Driver code', codeP: 'e.g. 3B45',
        dist: 'No drop-off yet? Pick a distance', distNone: 'No distance picked: the meter counts the km you ride.', link: 'Link this trip', linking: 'Linking…', ok: 'Linked with {d}', okSub: 'Opening your trip', book: 'Book a ride instead',
        other: 'A driver can also link you with your phone number or your Etel Code. The trip then opens here by itself.', phone: 'Your phone: {p}', watch: 'Waiting for a driver to link you',
        scanTitle: 'Scan the driver code', scanHelp: 'Point the camera at the code on the sticker.', close: 'Close', scanNo: 'The camera cannot scan here. Type the driver code instead.', camNo: 'Camera permission is off. Type the driver code instead.',
        e_code: 'That is not a driver code. It has 4 letters and numbers, like 3B45.', e_loc: 'Turn on your location so we can see you are next to the driver.', e_off: 'This driver is not online right now. Ask the driver to go online, then try again.',
        e_far: 'You are too far from this driver. Link the trip when you are next to the vehicle.', e_busy: 'This driver is on another trip. Try again when the trip ends.', e_mine: 'You already have a trip open. Finish or cancel it first.',
        e_blk: 'This driver cannot take a cash trip right now. Please ask another driver.', e_404: 'Driver code not found. Check the sticker, or ask the driver to link you by your phone number.', e_429: 'Too many wrong codes. Try again in an hour, or ask the driver to link you by your phone number.',
        e_net: 'No connection. Check your internet and try again.', e_gen: 'Could not link the trip. Please try again.', retry: 'Try again', km: '{n} km' },
  am: { title: 'የመንገድ ጥሪ', sub: 'በመንገድ ላይ የኤቴል ሹፌር አገኙ? ጉዞውን ያገናኙ።', scan: 'የሹፌር ኮዱን ይቃኙ', scanSub: 'በመኪናው ውስጥ ባለው ተለጣፊ ላይ', or: 'ወይም', codeL: 'የሹፌር ኮድ', codeP: 'ለምሳሌ 3B45',
        dist: 'መድረሻ የለም? ርቀት ይምረጡ', distNone: 'ርቀት አልተመረጠም፣ ሜትሩ የሚጓዙትን ኪ.ሜ ይቆጥራል።', link: 'ይህን ጉዞ አገናኝ', linking: 'በማገናኘት ላይ…', ok: 'ከ{d} ጋር ተገናኝቷል', okSub: 'ጉዞዎን በመክፈት ላይ', book: 'በምትኩ ጉዞ ይዘዙ',
        other: 'ሹፌሩ በስልክ ቁጥርዎ ወይም በኤቴል ኮድዎ ሊያገናኝዎ ይችላል። ጉዞው እዚህ ራሱ ይከፈታል።', phone: 'ስልክዎ፦ {p}', watch: 'ሹፌር እስኪያገናኝዎ በመጠበቅ ላይ',
        scanTitle: 'የሹፌር ኮዱን ይቃኙ', scanHelp: 'ካሜራውን በተለጣፊው ላይ ወዳለው ኮድ ያዙሩ።', close: 'ዝጋ', scanNo: 'ካሜራው እዚህ መቃኘት አይችልም። የሹፌሩን ኮድ ይጻፉ።', camNo: 'የካሜራ ፈቃድ ጠፍቷል። የሹፌሩን ኮድ ይጻፉ።',
        e_code: 'ይህ የሹፌር ኮድ አይደለም። 4 ፊደላትና ቁጥሮች አሉት፣ ለምሳሌ 3B45።', e_loc: 'ከሹፌሩ አጠገብ መሆንዎን ለማየት አካባቢዎን ያብሩ።', e_off: 'ሹፌሩ አሁን መስመር ላይ የለም። ሹፌሩ መስመር ላይ እንዲገባ ይጠይቁና እንደገና ይሞክሩ።',
        e_far: 'ከሹፌሩ በጣም ርቀዋል። ከተሽከርካሪው አጠገብ ሲሆኑ ጉዞውን ያገናኙ።', e_busy: 'ሹፌሩ በሌላ ጉዞ ላይ ነው። ጉዞው ሲያልቅ እንደገና ይሞክሩ።', e_mine: 'ክፍት ጉዞ አለዎት። መጀመሪያ ያጠናቅቁት ወይም ይሰርዙት።',
        e_blk: 'ይህ ሹፌር አሁን የጥሬ ገንዘብ ጉዞ መውሰድ አይችልም። ሌላ ሹፌር ይጠይቁ።', e_404: 'የሹፌር ኮድ አልተገኘም። ተለጣፊውን ያረጋግጡ ወይም ሹፌሩ በስልክ ቁጥርዎ እንዲያገናኝዎ ይጠይቁ።', e_429: 'ብዙ የተሳሳቱ ኮዶች። ከአንድ ሰዓት በኋላ ይሞክሩ ወይም ሹፌሩ በስልክ ቁጥርዎ እንዲያገናኝዎ ይጠይቁ።',
        e_net: 'ግንኙነት የለም። ኢንተርኔትዎን ያረጋግጡና እንደገና ይሞክሩ።', e_gen: 'ጉዞውን ማገናኘት አልተቻለም። እባክዎ እንደገና ይሞክሩ።', retry: 'እንደገና ይሞክሩ', km: '{n} ኪ.ሜ' }
};
var ALPHA = '23456789ABCDEFGHJKMNPQRSTUVWXYZ';
var S = { code: '', km: 5, st: 'idle', err: '', info: null, scan: '' };   /* st: idle | linking | linked ; scan: '' | 'on' | message */
var stream = null, rafId = 0, timer = 0, lastFocus = null, pending = '';
function lang() { try { return localStorage.getItem('etel_lang') === 'am' ? 'am' : 'en'; } catch (e) { return 'en'; } }
function tx(k, o) { var v = (T[lang()] || T.en)[k]; if (v == null) v = T.en[k]; v = String(v == null ? '' : v); if (o) { for (var x in o) { v = v.split('{' + x + '}').join(o[x]); } } return v; }
function esc(s) { return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'); }
function ic(n) { return '<svg viewBox="0 0 24 24" aria-hidden="true"><use href="../img/etel-icons.svg#i-' + n + '"/></svg>'; }
function $(id) { return document.getElementById(id); }
function shown(el) { return !!el && getComputedStyle(el).display !== 'none'; }
function call(fn, a) { try { if (typeof window[fn] === 'function') return window[fn](a); } catch (e) { /* the old button would do the same */ } }
function token() { try { return (window.Auth && Auth.getToken) ? Auth.getToken() : (localStorage.getItem('etel_token') || ''); } catch (e) { return ''; } }
function api() { return (window.ETEL && window.ETEL.api) ? window.ETEL.api : '/delivery/api/boot.php'; }
function user() { try { return JSON.parse(localStorage.getItem('etel_user') || '{}') || {}; } catch (e) { return {}; } }
/* same rule as the server (api/lib/ride_hail_link.php): the code, "3b 45", "3B-45" or the sticker link -> the clean code, or '' */
function norm(raw) {
  raw = String(raw == null ? '' : raw).trim(); if (!raw) return '';
  var m = raw.match(/[?&]hail=([A-Za-z0-9 _-]{3,12})/); if (m) raw = m[1];
  var c = raw.replace(/[^A-Za-z0-9]/g, '').toUpperCase();
  if (c.length < 4 || c.length > 6) return '';
  for (var i = 0; i < c.length; i++) { if (ALPHA.indexOf(c.charAt(i)) < 0) return ''; }
  return c;
}
function phoneShown() { var p = String(user().phone || '').replace(/^\+?251/, '0').replace(/\s+/g, ''); return /^0\d{9}$/.test(p) ? p.slice(0, 4) + ' ' + p.slice(4, 7) + ' ' + p.slice(7) : p; }

function card() {
  var linked = S.st === 'linked', busy = S.st === 'linking';
  var chips = [2, 5, 10].map(function (n) { var on = S.km === n; return '<button type="button" class="r8-chip' + (on ? ' on' : '') + '" role="radio" aria-checked="' + on + '" data-km="' + n + '">' + esc(tx('km', { n: n })) + '</button>'; }).join('');
  var ph = phoneShown();
  var msg = S.err ? '<p class="r8-err" role="alert">' + esc(S.err) + '</p>' : '';
  var ok = linked ? '<div class="r8-ok" role="status">' + ic('check') + '<div><p class="r8-okh">' + esc(tx('ok', { d: (S.info && S.info.driver_name) || '' })) + '</p><p class="r8-oks">' + esc(tx('okSub')) + '</p></div></div>' : '';
  return '<h2 class="r8-h">' + esc(tx('title')) + '</h2><p class="r8-sub">' + esc(tx('sub')) + '</p>' +
    '<button type="button" class="r8-scan" data-a="scan"' + (busy || linked ? ' disabled' : '') + '>' + ic('camera') + '<span class="r8-scanh">' + esc(tx('scan')) + '</span><span class="r8-scans">' + esc(tx('scanSub')) + '</span></button>' +
    '<p class="r8-or">' + esc(tx('or')) + '</p>' +
    '<label class="r8-field"><span class="r8-fl">' + esc(tx('codeL')) + '</span><input id="r8-code" class="r8-in" type="text" inputmode="text" autocomplete="off" autocapitalize="characters" spellcheck="false" maxlength="8" placeholder="' + esc(tx('codeP')) + '" value="' + esc(S.code) + '"' + (busy || linked ? ' disabled' : '') + '></label>' +
    '<p class="r8-dist">' + esc(tx('dist')) + '</p><div class="r8-chips" role="radiogroup" aria-label="' + esc(tx('dist')) + '">' + chips + '</div>' +
    (S.km ? '' : '<p class="r8-note">' + esc(tx('distNone')) + '</p>') +
    '<button type="button" class="r8-go" data-a="link"' + (busy || linked ? ' disabled' : '') + '>' + esc(tx(busy ? 'linking' : (S.err ? 'retry' : 'link'))) + '</button>' + msg + ok +
    '<div class="r8-other">' + ic('phone') + '<div><p>' + esc(tx('other')) + '</p>' + (ph ? '<p class="r8-ph">' + esc(tx('phone', { p: ph })) + '</p>' : '') + '<p class="r8-wait" role="status">' + esc(tx('watch')) + '</p></div></div>' +
    '<button type="button" class="r8-book" data-a="book">' + esc(tx('book')) + '</button>';
}
function scanHtml() {
  var on = S.scan === 'on';
  return '<div class="r8-sc" role="dialog" aria-modal="true" aria-label="' + esc(tx('scanTitle')) + '"><div class="r8-scbox"><div class="r8-sct"><h3>' + esc(tx('scanTitle')) + '</h3><button type="button" class="r8-x" data-a="close" aria-label="' + esc(tx('close')) + '">' + ic('x') + '</button></div>' +
    (on ? '<video id="r8-vid" class="r8-vid" playsinline muted></video><p class="r8-sch">' + esc(tx('scanHelp')) + '</p>' : '<p class="r8-sch r8-scerr" role="alert">' + esc(S.scan) + '</p>') + '<button type="button" class="r8-scclose" data-a="close">' + esc(tx('close')) + '</button></div></div>';
}
function host() {
  var h = $('r8'); if (h) return h;
  var v = $('view-hail'); if (!v) return null;
  h = document.createElement('div'); h.id = 'r8'; h.className = 'r8'; h.setAttribute('data-no-i18n', ''); v.insertBefore(h, v.firstChild);
  h.addEventListener('click', onClick);
  h.addEventListener('input', function (e) { if (e.target && e.target.id === 'r8-code') { var v2 = e.target.value.toUpperCase(); if (v2 !== e.target.value) e.target.value = v2; S.code = v2; if (S.err) { S.err = ''; repaint(true); } } });
  h.addEventListener('keydown', function (e) { if (e.key === 'Enter' && e.target && e.target.id === 'r8-code') { e.preventDefault(); link(); } });
  return h;
}
function repaint(keepFocus) {
  var h = $('r8'); if (!h) return;
  var f = keepFocus && document.activeElement && document.activeElement.id === 'r8-code', pos = f ? document.activeElement.selectionStart : 0;
  h.removeAttribute('data-k'); paint(); if (f) { var i = $('r8-code'); if (i) { i.focus(); try { i.setSelectionRange(pos, pos); } catch (e) { /* not needed */ } } }
}
function paint() {
  var v = $('view-hail'), on = shown(v), cur = document.documentElement.getAttribute('data-r8');
  if (!on) { if (cur) document.documentElement.removeAttribute('data-r8'); if (S.scan === 'on') stopScan(); return; }
  var h = host(); if (!h) return;
  var key = [lang(), S.st, S.km, S.err, S.scan, S.info ? S.info.driver_name : '', phoneShown(), S.st === 'idle' ? '' : S.code].join('|');
  if (h.getAttribute('data-k') !== key) {
    var focusCode = document.activeElement && document.activeElement.id === 'r8-code';
    h.innerHTML = card() + (S.scan ? scanHtml() : ''); h.setAttribute('data-k', key);
    if (focusCode) { var i = $('r8-code'); if (i) i.focus(); }
    if (S.scan === 'on') attach();
  }
  if (cur !== '1') document.documentElement.setAttribute('data-r8', '1');
}
/* map a server answer to a text the rider can read, in the rider's language */
function whyText(status, j) {
  var r = (j && (j.reason || (j.data && j.data.reason))) || '';
  if (r === 'need_location') return tx('e_loc'); if (r === 'driver_offline') return tx('e_off'); if (r === 'too_far') return tx('e_far'); if (r === 'driver_busy') return tx('e_busy');
  if (r === 'rider_busy') return tx('e_mine'); if (r === 'driver_blocked') return tx('e_blk');
  if (status === 404) return tx('e_404'); if (status === 429) return tx('e_429'); if (status === 400) return tx('e_code');
  return tx('e_gen');
}
function position(cb) {
  var done = false; function fin(p) { if (done) return; done = true; cb(p); }
  try {
    if (!navigator.geolocation) return fin(null);
    navigator.geolocation.getCurrentPosition(function (p) { fin({ lat: p.coords.latitude, lng: p.coords.longitude }); }, function () { fin(null); }, { enableHighAccuracy: true, timeout: 9000, maximumAge: 15000 });
    window.setTimeout(function () { fin(null); }, 10000);
  } catch (e) { fin(null); }
}
function link() {
  if (S.st !== 'idle') return;
  var c = norm(S.code);
  if (!c) { S.err = tx('e_code'); repaint(); return; }
  try { if (navigator.onLine === false) { S.err = tx('e_net'); repaint(); return; } } catch (e) { /* online */ }
  S.err = ''; S.st = 'linking'; repaint();
  position(function (p) {
    if (!p) { S.st = 'idle'; S.err = tx('e_loc'); repaint(); return; }
    var status = 0;
    fetch(api(), { method: 'POST', headers: { 'Content-Type': 'application/json', 'Authorization': 'Bearer ' + token() }, body: JSON.stringify({ action: 'ride_hail_link', code: c, km: S.km || 0, lat: p.lat, lng: p.lng }) })
      .then(function (r) { status = r.status; return r.json().catch(function () { return {}; }); })
      .then(function (j) {
        var d = j && j.data;
        if (status === 200 && d && d.ride_id) { S.st = 'linked'; S.info = d; S.err = ''; repaint(); window.setTimeout(function () { S.st = 'idle'; S.code = ''; S.info = null; S.err = ''; call('switchRideTab', 'active'); }, 1300); }
        else { S.st = 'idle'; S.err = whyText(status, j); repaint(); }
      }, function () { S.st = 'idle'; S.err = tx('e_net'); repaint(); });
  });
}
/* the camera: BarcodeDetector where the phone has it, else the jsQR file already in the app (loaded only now) */
function startScan() {
  if (!(navigator.mediaDevices && navigator.mediaDevices.getUserMedia)) { S.scan = tx('scanNo'); lastFocus = document.activeElement; repaint(); return; }
  lastFocus = document.activeElement; S.scan = 'on'; repaint();
}
function attach() {
  var v = $('r8-vid'), x = document.querySelector('.r8-x'); if (x) x.focus();
  if (!v) return;
  if (rafId) { window.clearTimeout(rafId); rafId = 0; } if (stream) { try { stream.getTracks().forEach(function (t) { t.stop(); }); } catch (e) { /* gone */ } stream = null; }
  navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' }, audio: false }).then(function (s) {
    if (S.scan !== 'on') { s.getTracks().forEach(function (t) { t.stop(); }); return; }
    stream = s; v.srcObject = s; var pl = v.play(); if (pl && pl.catch) pl.catch(function () { /* autoplay rules */ });
    var det = null; try { if (window.BarcodeDetector) det = new window.BarcodeDetector({ formats: ['qr_code'] }); } catch (e) { det = null; }
    var cv = document.createElement('canvas'), cx = cv.getContext('2d');
    function got(txt) { var c = norm(txt); if (!c) return false; S.code = c; stopScan(); link(); return true; }
    function frame() {
      rafId = 0; if (S.scan !== 'on' || !stream) return;
      var go = function () { rafId = window.setTimeout(frame, 220); };
      if (v.readyState >= 2 && v.videoWidth) {
        if (det) { det.detect(v).then(function (r) { if (r && r.length && got(r[0].rawValue)) return; go(); }, go); return; }
        if (window.jsQR) {
          cv.width = Math.min(640, v.videoWidth); cv.height = Math.round(cv.width * v.videoHeight / v.videoWidth); cx.drawImage(v, 0, 0, cv.width, cv.height);
          try { var im = cx.getImageData(0, 0, cv.width, cv.height), q = window.jsQR(im.data, cv.width, cv.height); if (q && q.data && got(q.data)) return; } catch (e) { /* next frame */ }
        }
      }
      go();
    }
    if (!det && !window.jsQR) { var sc = document.createElement('script'); sc.src = '../js/jsQR.js?v=1'; sc.onload = frame; sc.onerror = function () { S.scan = tx('scanNo'); stopScan(true); repaint(); }; document.head.appendChild(sc); } else frame();
  }, function () { S.scan = tx('camNo'); repaint(); });
}
function stopScan(keep) {
  if (rafId) { window.clearTimeout(rafId); rafId = 0; }
  if (stream) { try { stream.getTracks().forEach(function (t) { t.stop(); }); } catch (e) { /* gone */ } stream = null; }
  if (!keep) S.scan = '';
  repaint();
  if (lastFocus && lastFocus.focus) { try { lastFocus.focus(); } catch (e) { /* gone */ } }
}
function onClick(e) {
  var b = e.target.closest ? e.target.closest('button') : null; if (!b || b.disabled) return;
  if (b.hasAttribute('data-km')) { var n = parseInt(b.getAttribute('data-km'), 10); S.km = (S.km === n) ? 0 : n; S.err = ''; repaint(true); return; }
  var a = b.getAttribute('data-a');
  if (a === 'scan') { startScan(); return; }
  if (a === 'close') { stopScan(); return; }
  if (a === 'link') { link(); return; }
  if (a === 'book') { if (S.km) call('setManualKm', S.km); call('switchRideTab', 'book'); return; }
}
/* the sticker link: https://ride.etel.et/?hail=3B45 opens this screen with the code typed (once the rider is signed in) */
function fromLink() {
  try { var q = new URLSearchParams(location.search).get('hail'); if (q) { var c = norm(q); if (c) { pending = c; try { sessionStorage.setItem('etel_hail_pending', c); } catch (e) { /* ok */ } } } } catch (e) { /* no param */ }
  if (!pending) { try { pending = norm(sessionStorage.getItem('etel_hail_pending') || ''); } catch (e) { pending = ''; } }
}
function openPending() {
  if (!pending || !token() || typeof window.switchRideTab !== 'function' || !$('view-hail')) return;
  var c = pending; pending = ''; try { sessionStorage.removeItem('etel_hail_pending'); } catch (e) { /* ok */ }
  try { if (window.history && history.replaceState) { var u = new URL(location.href); u.searchParams.delete('hail'); history.replaceState(null, '', u.pathname + (u.search || '') + u.hash); } } catch (e) { /* ok */ }
  S.code = c; call('switchRideTab', 'hail'); window.setTimeout(function () { repaint(); }, 50);
}
function start() {
  fromLink(); paint();
  var v = $('view-hail'); if (v) new MutationObserver(function () { window.setTimeout(paint, 0); }).observe(v, { attributes: true, attributeFilter: ['style', 'class'] });
  timer = window.setInterval(function () { paint(); openPending(); }, 600);
  window.addEventListener('etel:lang', function () { window.setTimeout(function () { repaint(); }, 80); });
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && S.scan) { stopScan(); } });
  document.addEventListener('visibilitychange', function () { if (document.hidden && S.scan === 'on') stopScan(); });
}
function boot() { var n = 0, iv = window.setInterval(function () { if ($('view-hail') || ++n > 60) { window.clearInterval(iv); start(); } }, 250); }
if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot); else boot();
})();
