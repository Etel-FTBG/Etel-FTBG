/* "Work with ETEL" (apply.html). A signed-in person applies for courier work: they choose how they travel, the rest comes from their Etel-ID, and an
   admin approves. Drivers fill the form in the Driver app (also approved by an admin). Data: work_apply_status, work_apply_courier. English / Amharic
   (the Amharic is a draft until a native speaker checks it). */
(function () {
'use strict';
var AM = { 'Work with ETEL': 'ከETEL ጋር ይስሩ', 'Choose the work. An ETEL admin checks every application.': 'ስራውን ይምረጡ። እያንዳንዱን ማመልከቻ የETEL አስተዳዳሪ ይመረምራል።',
  'Courier': 'ተላላኪ', 'Carry food, shop orders and parcels.': 'ምግብ፣ የሱቅ ትዕዛዞችን እና እሽጎችን ያድርሱ።', 'Driver': 'ሹፌር', 'Carry riders in your vehicle.': 'በተሽከርካሪዎ ተሳፋሪዎችን ያጓጉዙ።',
  'How do you travel?': 'በምን ይጓዛሉ?', 'Choose': 'ይምረጡ', 'Motorcycle': 'ሞተር ሳይክል', 'Bicycle': 'ብስክሌት', 'Bajaj': 'ባጃጅ', 'Car': 'መኪና', 'Qute': 'ኪዩት', 'Minibus': 'ሚኒባስ', 'EV Bajaj': 'የኤሌክትሪክ ባጃጅ',
  'Plate number': 'የታርጋ ቁጥር', 'Where do you usually start? (optional)': 'ብዙውን ጊዜ ከየት ይጀምራሉ? (አማራጭ)', 'Send application': 'ማመልከቻ ላክ', 'Back': 'ተመለስ',
  'Your name, photo and ID come from your Etel-ID. Anything missing you add in the next screen.': 'ስምዎ፣ ፎቶዎ እና መታወቂያዎ ከEtel-ID ይመጣሉ። የጎደለውን በሚቀጥለው ገጽ ያስገባሉ።',
  'Waiting for approval': 'ፈቃድ በመጠበቅ ላይ', 'Open ETEL Courier': 'ETEL Courier ክፈት', 'Open ETEL Driver': 'ETEL Driver ክፈት', 'You are a courier': 'እርስዎ ተላላኪ ነዎት',
  'Add anything still missing in the Courier app.': 'የጎደለውን በCourier መተግበሪያ ያስገቡ።', 'You are a driver': 'እርስዎ ሹፌር ነዎት', 'For deliveries, ask inside the Driver app.': 'ለማድረስ ስራ በDriver መተግበሪያ ውስጥ ይጠይቁ።',
  'This account can not apply. Ask the ETEL office.': 'በዚህ መለያ ማመልከት አይቻልም። የETEL ቢሮን ይጠይቁ።', 'Could not reach the server. Try again.': 'ሰርቨሩን ማግኘት አልተቻለም። እንደገና ይሞክሩ።', 'Choose how you travel.': 'በምን እንደሚጓዙ ይምረጡ።', 'Enter your plate number.': 'የታርጋ ቁጥርዎን ያስገቡ።' };
AM['Sign in first'] = 'መጀመሪያ ይግቡ';
AM['To apply as a courier or driver, sign in with your Etel-ID. We bring you back here.'] = 'ተላላኪ ወይም ሹፌር ለመሆን ለማመልከት በEtel-IDዎ ይግቡ። ወደዚህ ገጽ እንመልስዎታለን።';
AM['Sign in with Etel-ID'] = 'በEtel-ID ይግቡ';
AM['I do not have an Etel-ID yet'] = 'Etel-ID ገና የለኝም';
var VEH = [['motorcycle', 'Motorcycle'], ['bicycle', 'Bicycle'], ['bajaj', 'Bajaj'], ['car', 'Car'], ['qute', 'Qute'], ['minibus', 'Minibus'], ['ev_car', 'EV Bajaj']];
var box = document.getElementById('wa');
function T(s) { var am = false; try { am = localStorage.getItem('etel_lang') === 'am'; } catch (e) { } return am && AM[s] ? AM[s] : s; }
function el(tag, props, kids) {
  var n = document.createElement(tag);
  Object.keys(props || {}).forEach(function (k) { if (k === 'text') n.textContent = props[k]; else n.setAttribute(k, props[k]); });
  (kids || []).forEach(function (c) { n.appendChild(c); });
  return n;
}
function show(nodes) { box.textContent = ''; nodes.forEach(function (n) { box.appendChild(n); }); }
function head(title, sub) { return [el('h1', { text: T(title) }), el('p', { text: sub ? T(sub) : '' })]; }
function done(title, sub, href, label) { show(head(title, sub).concat([el('a', { 'class': 'gold', href: href, text: T(label) })])); }

function courierForm() {
  var sel = el('select', { id: 'wa-vt' }, [el('option', { value: '', text: T('Choose') })].concat(VEH.map(function (v) { return el('option', { value: v[0], text: T(v[1]) }); })));
  var plate = el('input', { id: 'wa-plate', maxlength: '20', autocomplete: 'off' });
  var plateRow = el('label', { text: T('Plate number') }, [plate]);
  var zone = el('input', { id: 'wa-zone', maxlength: '60', autocomplete: 'off' });
  var err = el('p', { 'class': 'err', role: 'status' });
  var send = el('button', { type: 'button', 'class': 'gold', id: 'wa-send', text: T('Send application') });
  var back = el('button', { type: 'button', 'class': 'back', text: T('Back') });
  plateRow.hidden = true;
  sel.addEventListener('change', function () { plateRow.hidden = !sel.value || sel.value === 'bicycle'; });
  back.addEventListener('click', choose);
  send.addEventListener('click', function () {
    if (!sel.value) { err.textContent = T('Choose how you travel.'); return; }
    if (!plateRow.hidden && !plate.value.trim()) { err.textContent = T('Enter your plate number.'); return; }
    send.disabled = true; err.textContent = '';
    api('work_apply_courier', { vehicle_type: sel.value, plate_number: plate.value.trim(), home_zone: zone.value.trim() }).then(function (r) {
      send.disabled = false;
      if (!r || !r.success) { err.textContent = (r && r.message) || T('Could not reach the server. Try again.'); return; }
      try { var u = Auth.getUser(); u.role = 'courier'; localStorage.setItem('etel_user', JSON.stringify(u)); } catch (e) { }
      location.href = 'courier/';
    }, function () { send.disabled = false; err.textContent = T('Could not reach the server. Try again.'); });
  });
  show([back].concat(head('Courier', 'Your name, photo and ID come from your Etel-ID. Anything missing you add in the next screen.'),
    [el('label', { text: T('How do you travel?') }, [sel]), plateRow, el('label', { text: T('Where do you usually start? (optional)') }, [zone]), send, err]));
}
function choose() {
  var c = el('button', { type: 'button', 'class': 'card', id: 'wa-courier' }, [el('b', { text: T('Courier') }), el('span', { text: T('Carry food, shop orders and parcels.') })]);
  c.addEventListener('click', courierForm);
  var d = el('a', { 'class': 'card', href: 'driver/' }, [el('b', { text: T('Driver') }), el('span', { text: T('Carry riders in your vehicle.') })]);
  show(head('Work with ETEL', 'Choose the work. An ETEL admin checks every application.').concat([c, d]));
}
/* Signed out: say so. After the sign-in, js/work-link.js on the customer page brings the person back here (same tab only). */
function signIn() {
  var go = el('a', { 'class': 'gold', href: 'login.html', id: 'wa-signin', text: T('Sign in with Etel-ID') });
  go.addEventListener('click', function () { try { sessionStorage.setItem('etel_want_apply', '1'); } catch (e) { } });
  show(head('Sign in first', 'To apply as a courier or driver, sign in with your Etel-ID. We bring you back here.')
    .concat([go, el('p', {}, []), el('a', { 'class': 'back', href: 'login.html?mode=register', text: T('I do not have an Etel-ID yet') })]));
}
function start() {
    if (!Auth.isLoggedIn()) { signIn(); return; }
  try { sessionStorage.removeItem('etel_want_apply'); } catch (e) { }
  api('work_apply_status', {}).then(function (r) {
    if (!r || !r.success) { show(head('Work with ETEL', (r && r.message) || 'Could not reach the server. Try again.')); return; }
    var s = r.data;
    if (s.role === 'courier') done(s.state === 'pending' ? 'Waiting for approval' : 'You are a courier', s.state === 'pending' ? 'Add anything still missing in the Courier app.' : '', 'courier/', 'Open ETEL Courier');
    else if (s.role === 'driver') done('You are a driver', 'For deliveries, ask inside the Driver app.', 'driver/', 'Open ETEL Driver');
    else if (s.role !== 'customer') show(head('Work with ETEL', 'This account can not apply. Ask the ETEL office.'));
    else choose();
  }, function () { show(head('Work with ETEL', 'Could not reach the server. Try again.')); });
}
start();
})();
