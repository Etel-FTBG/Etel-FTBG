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
AM['To apply, sign in with your Etel-ID. We bring you back here.'] = 'ለማመልከት በEtel-IDዎ ይግቡ። ወደዚህ ገጽ እንመልስዎታለን።';
AM['Sign in with Etel-ID'] = 'በEtel-ID ይግቡ';
AM['I do not have an Etel-ID yet'] = 'Etel-ID ገና የለኝም';
AM['Business'] = 'ንግድ';
AM['Sell food or goods from your shop.'] = 'ከሱቅዎ ምግብ ወይም ዕቃ ይሽጡ።';
AM['Business name'] = 'የንግድ ስም';
AM['Kind of business'] = 'የንግድ ዓይነት';
AM['Area'] = 'አካባቢ';
AM['Where is it? (optional)'] = 'የት ነው? (አማራጭ)';
AM['Use my location'] = 'ያለሁበትን ቦታ ተጠቀም';
AM['Press this while you are at the shop. (optional)'] = 'ሱቁ ውስጥ ሆነው ይጫኑ። (አማራጭ)';
AM['Location saved.'] = 'ቦታው ተቀምጧል።';
AM['Could not get the location.'] = 'ቦታውን ማግኘት አልተቻለም።';
AM['Enter the business name.'] = 'የንግዱን ስም ያስገቡ።';
AM['Choose the kind of business.'] = 'የንግድ ዓይነት ይምረጡ።';
AM['Choose your area.'] = 'አካባቢዎን ይምረጡ።';
AM['Your name and phone come from your Etel-ID. Customers see your shop only after ETEL verifies it.'] = 'ስምዎ እና ስልክዎ ከEtel-ID ይመጣሉ። ደንበኞች ሱቅዎን የሚያዩት ETEL ካረጋገጠ በኋላ ነው።';
AM['Restaurant'] = 'ምግብ ቤት';
AM['Cafe'] = 'ካፌ';
AM['Fast food'] = 'ፈጣን ምግብ';
AM['Grocery'] = 'ሸቀጣሸቀጥ';
AM['Pharmacy'] = 'ፋርማሲ';
AM['Laundry'] = 'የልብስ ንጽህና';
AM['Electronics'] = 'ኤሌክትሮኒክስ';
AM['Shop'] = 'ሱቅ';
AM['Delivery company'] = 'የማድረስ ድርጅት';
AM['Other'] = 'ሌላ';
AM['You have a business'] = 'የንግድ መለያ አለዎት';
AM['Meanwhile add your papers, menu and hours in the business app.'] = 'እስከዚያ ሰነዶችዎን፣ ሜኑዎን እና ሰዓትዎን በንግድ መተግበሪያው ያስገቡ።';
AM['Open ETEL Business'] = 'ETEL Business ክፈት';
AM['Register your business'] = 'ንግድዎን ይመዝግቡ';
AM['You are signed in with another account. This makes a new account for the shop owner, with a new phone number.'] = 'በሌላ መለያ ገብተዋል። ይህ ለሱቁ ባለቤት በአዲስ ስልክ ቁጥር አዲስ መለያ ይፈጥራል።';
AM['No account needed. Customers see your shop only after ETEL approves it.'] = 'መለያ አያስፈልግም። ደንበኞች ሱቅዎን የሚያዩት ETEL ከፈቀደ በኋላ ነው።';
AM['Your name'] = 'ስምዎ';
AM['Phone number'] = 'ስልክ ቁጥር';
AM['Password'] = 'የይለፍ ቃል';
AM['Password again'] = 'የይለፍ ቃል በድጋሚ';
AM['Enter your name.'] = 'ስምዎን ያስገቡ።';
AM['Enter your phone number.'] = 'ስልክ ቁጥርዎን ያስገቡ።';
AM['Password: 8 characters or more.'] = 'የይለፍ ቃል፦ 8 ፊደል ወይም ከዚያ በላይ።';
AM['The two passwords are not the same.'] = 'ሁለቱ የይለፍ ቃሎች አይመሳሰሉም።';
AM['I have an Etel-ID: sign in'] = 'Etel-ID አለኝ፦ ግባ';
AM['Already registered? Sign in'] = 'ተመዝግበዋል? ይግቡ';
AM['We got your registration. ETEL will check it. Meanwhile add your papers, menu and hours.'] = 'ምዝገባዎ ደርሶናል። ETEL ይመረምረዋል። እስከዚያ ሰነዶችዎን፣ ሜኑዎን እና ሰዓትዎን ያስገቡ።';
AM['Registered. The owner signs in with this phone number and password.'] = 'ተመዝግቧል። ባለቤቱ በዚህ ስልክ ቁጥር እና የይለፍ ቃል ይገባል።';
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
    apply('work_apply_courier', { vehicle_type: sel.value, plate_number: plate.value.trim(), home_zone: zone.value.trim() }, 'courier', 'courier/', send, err);
  });
  show([back].concat(head('Courier', 'Your name, photo and ID come from your Etel-ID. Anything missing you add in the next screen.'),
    [el('label', { text: T('How do you travel?') }, [sel]), plateRow, el('label', { text: T('Where do you usually start? (optional)') }, [zone]), send, err]));
}
var TYPES = [['restaurant', 'Restaurant'], ['cafe', 'Cafe'], ['fastfood', 'Fast food'], ['grocery', 'Grocery'], ['pharmacy', 'Pharmacy'], ['laundry', 'Laundry'], ['electronics', 'Electronics'], ['retail', 'Shop'], ['delivery', 'Delivery company'], ['custom', 'Other']];
function options(list) { return [el('option', { value: '', text: T('Choose') })].concat(list.map(function (v) { return el('option', { value: v[0], text: T(v[1]) }); })); }
/* owner: a shop that registers itself (no account yet, or signed in with an account that can not apply). */
function businessForm(owner) {
  var signedIn = Auth.isLoggedIn();
  var me = el('input', { id: 'wa-name', maxlength: '120', autocomplete: 'name' });
  var phone = el('input', { id: 'wa-phone', type: 'tel', maxlength: '16', autocomplete: 'tel' });
  var pw = el('input', { id: 'wa-pw', type: 'password', maxlength: '100', autocomplete: 'new-password' });
  var pw2 = el('input', { id: 'wa-pw2', type: 'password', maxlength: '100', autocomplete: 'new-password' });
  var name = el('input', { id: 'wa-biz', maxlength: '120', autocomplete: 'organization' });
  var type = el('select', { id: 'wa-type' }, options(TYPES));
  var zones = (window.ETEL || (typeof ETEL !== 'undefined' ? ETEL : {})).zones || [];
  var zone = el('select', { id: 'wa-area' }, options(zones.map(function (z) { var n = typeof z === 'string' ? z : (z.name || z.en || ''); return [n, n]; })));
  var addr = el('input', { id: 'wa-addr', maxlength: '200', autocomplete: 'off' });
  var at = null, pin = el('button', { type: 'button', 'class': 'card', id: 'wa-pin' }, [el('b', { text: T('Use my location') }), el('span', { text: T('Press this while you are at the shop. (optional)') })]);
  pin.addEventListener('click', function () {
    if (!navigator.geolocation) return;
    navigator.geolocation.getCurrentPosition(function (p) { at = p.coords; pin.querySelector('span').textContent = T('Location saved.'); }, function () { pin.querySelector('span').textContent = T('Could not get the location.'); });
  });
  var err = el('p', { 'class': 'err', role: 'status' });
  var send = el('button', { type: 'button', 'class': 'gold', id: 'wa-send', text: T('Send application') });
  var back = el('button', { type: 'button', 'class': 'back', text: T('Back') });
  back.addEventListener('click', function () { if (owner) location.href = 'sell'; else choose(); });
  send.addEventListener('click', function () {
    if (owner) {
      var miss = me.value.trim().length < 2 ? 'Enter your name.' : phone.value.replace(/\D/g, '').length < 9 ? 'Enter your phone number.' : pw.value.length < 8 ? 'Password: 8 characters or more.' : pw.value !== pw2.value ? 'The two passwords are not the same.' : '';
      if (miss) { err.textContent = T(miss); return; }
    }
    var need = name.value.trim().length < 2 ? 'Enter the business name.' : !type.value ? 'Choose the kind of business.' : !zone.value ? 'Choose your area.' : '';
    if (need) { err.textContent = T(need); return; }
    var shop = { business_name: name.value.trim(), service_type: type.value, zone: zone.value, address: addr.value.trim(), lat: at ? at.latitude : '', lng: at ? at.longitude : '' };
    if (!owner) { apply('work_apply_business', shop, 'service_giver', 'servicegiver.html', send, err); return; }
    shop.name = me.value.trim(); shop.phone = phone.value.trim(); shop.password = pw.value;
    send.disabled = true; err.textContent = '';
    api('sg_self_register', shop).then(function (r) {
      send.disabled = false;
      if (!r || !r.success) { err.textContent = (r && r.message) || T('Could not reach the server. Try again.'); return; }
      registered(r.data, signedIn);
    }, function () { send.disabled = false; err.textContent = T('Could not reach the server. Try again.'); });
  });
  var top = owner ? head('Register your business', signedIn ? 'You are signed in with another account. This makes a new account for the shop owner, with a new phone number.' : 'No account needed. Customers see your shop only after ETEL approves it.')
    : head('Business', 'Your name and phone come from your Etel-ID. Customers see your shop only after ETEL verifies it.');
  var who = owner ? [el('label', { text: T('Your name') }, [me]), el('label', { text: T('Phone number') }, [phone]), el('label', { text: T('Password') }, [pw]), el('label', { text: T('Password again') }, [pw2])] : [];
  var more = owner && !signedIn ? [el('p', {}, []), etelIdLink(), el('p', {}, []), el('a', { 'class': 'back', href: 'login.html?role=service_giver', text: T('Already registered? Sign in') })] : [];
  show([back].concat(top, who,
    [el('label', { text: T('Business name') }, [name]), el('label', { text: T('Kind of business') }, [type]), el('label', { text: T('Area') }, [zone]), el('label', { text: T('Where is it? (optional)') }, [addr]), pin, send, err], more));
}
function etelIdLink() {
  var a = el('a', { 'class': 'back', href: 'login.html', id: 'wa-etelid', text: T('I have an Etel-ID: sign in') });
  a.addEventListener('click', function () { try { sessionStorage.setItem('etel_want_apply', '1'); } catch (e) { } });
  return a;
}
/* The new owner is signed in, unless someone else (an admin, a driver) was already signed in on this device. */
function registered(data, signedIn) {
  try { sessionStorage.removeItem('etel_want_shop'); } catch (e) { }
  if (!signedIn) { Auth.save(data); done('Waiting for approval', 'We got your registration. ETEL will check it. Meanwhile add your papers, menu and hours.', 'servicegiver.html', 'Open ETEL Business'); return; }
  show(head('Waiting for approval', 'Registered. The owner signs in with this phone number and password.').concat([el('p', { text: data.user.phone })]));
}
function apply(action, body, role, next, send, err) {
  send.disabled = true; err.textContent = '';
  api(action, body).then(function (r) {
    send.disabled = false;
    if (!r || !r.success) { err.textContent = (r && r.message) || T('Could not reach the server. Try again.'); return; }
    try { var u = Auth.getUser(); u.role = role; localStorage.setItem('etel_user', JSON.stringify(u)); } catch (e) { }
    location.href = next;
  }, function () { send.disabled = false; err.textContent = T('Could not reach the server. Try again.'); });
}
function choose() {
  var c = el('button', { type: 'button', 'class': 'card', id: 'wa-courier' }, [el('b', { text: T('Courier') }), el('span', { text: T('Carry food, shop orders and parcels.') })]);
  c.addEventListener('click', courierForm);
  var b = el('button', { type: 'button', 'class': 'card', id: 'wa-business' }, [el('b', { text: T('Business') }), el('span', { text: T('Sell food or goods from your shop.') })]);
  b.addEventListener('click', function () { businessForm(false); });
  var d = el('a', { 'class': 'card', href: 'driver/' }, [el('b', { text: T('Driver') }), el('span', { text: T('Carry riders in your vehicle.') })]);
  show(head('Work with ETEL', 'Choose the work. An ETEL admin checks every application.').concat([c, d, b]));
}
/* Signed out: say so. After the sign-in, js/work-link.js on the customer page brings the person back here (same tab only). */
function signIn() {
  var go = el('a', { 'class': 'gold', href: 'login.html', id: 'wa-signin', text: T('Sign in with Etel-ID') });
  go.addEventListener('click', function () { try { sessionStorage.setItem('etel_want_apply', '1'); } catch (e) { } });
  show(head('Sign in first', 'To apply, sign in with your Etel-ID. We bring you back here.')
    .concat([go, el('p', {}, []), el('a', { 'class': 'back', href: 'login.html?mode=register', text: T('I do not have an Etel-ID yet') })]));
}
/* sell.etel.et sends apply.html?job=business. It is kept for this tab, so it survives the trip through the sign-in page. */
function wantsShop() {
  var asked = /[?&]job=business(&|$)/.test(location.search);
  try { if (asked) sessionStorage.setItem('etel_want_shop', '1'); return asked || sessionStorage.getItem('etel_want_shop') === '1'; } catch (e) { return asked; }
}
function start() {
    if (!Auth.isLoggedIn()) { if (wantsShop()) businessForm(true); else signIn(); return; }
  var shop = wantsShop();
  try { sessionStorage.removeItem('etel_want_apply'); sessionStorage.removeItem('etel_want_shop'); } catch (e) { }
  api('work_apply_status', {}).then(function (r) {
    if (!r || !r.success) { show(head('Work with ETEL', (r && r.message) || 'Could not reach the server. Try again.')); return; }
    var s = r.data;
    if (shop && s.role !== 'customer' && s.role !== 'service_giver') businessForm(true);
    else if (s.role === 'courier') done(s.state === 'pending' ? 'Waiting for approval' : 'You are a courier', s.state === 'pending' ? 'Add anything still missing in the Courier app.' : '', 'courier/', 'Open ETEL Courier');
    else if (s.role === 'driver') done('You are a driver', 'For deliveries, ask inside the Driver app.', 'driver/', 'Open ETEL Driver');
    else if (s.role === 'service_giver') done(s.state === 'approved' ? 'You have a business' : 'Waiting for approval', s.state === 'approved' ? '' : 'Meanwhile add your papers, menu and hours in the business app.', 'servicegiver.html', 'Open ETEL Business');
    else if (s.role !== 'customer') show(head('Work with ETEL', 'This account can not apply. Ask the ETEL office.'));
    else if (shop) businessForm(false);
    else choose();
  }, function () { show(head('Work with ETEL', 'Could not reach the server. Try again.')); });
}
start();
})();
