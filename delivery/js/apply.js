/* "Work with ETEL" (apply.html). A signed-in person applies for courier work: they choose how they travel, the rest comes from their Etel-ID, and an
   admin approves. Drivers use js/apply-driver.js (also approved by an admin). Data: work_apply_status, work_apply_courier. English / Amharic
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
AM['ETEL checks your details. You can go online when you are approved.'] = 'ETEL መረጃዎን ይመረምራል። ሲፈቀድልዎ መስመር ላይ መግባት ይችላሉ።';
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
AM['Pin on the map'] = 'በካርታ ላይ ያለ ምልክት';
AM['No pin yet.'] = 'ገና ምልክት አልተደረገም።';
AM['Search or drop a pin on the map'] = 'በካርታው ላይ ይፈልጉ ወይም ምልክት ያድርጉ';
AM['Change the pin'] = 'ምልክቱን ይቀይሩ';
AM['The map did not open. Use your location instead.'] = 'ካርታው አልተከፈተም። በምትኩ ያሉበትን ቦታ ይጠቀሙ።';
AM['Where is your shop?'] = 'ሱቅዎ የት ነው?';
AM['Confirm shop location'] = 'የሱቁን ቦታ አረጋግጥ';
AM['My current location'] = 'አሁን ያለሁበት ቦታ';
AM['Owner and sign-in'] = 'ባለቤት እና መግቢያ';
AM['The business'] = 'ንግዱ';
AM['Location'] = 'ቦታ';
AM['Landmark (optional)'] = 'መለያ ምልክት (አማራጭ)';
AM['Drop a pin on the map.'] = 'በካርታው ላይ ምልክት ያድርጉ።';
AM['for Business'] = 'ለንግድ';
AM['Create my Etel-ID'] = 'Etel-IDዬን ፍጠር';
AM['Then the business form opens.'] = 'ከዚያ የንግድ ቅጹ ይከፈታል።';
AM['Create your Etel-ID. Write down the temporary password it shows.'] = 'Etel-ID ይፍጠሩ። የሚያሳየውን ጊዜያዊ የይለፍ ቃል ይጻፉ።';
AM['Add your photo and your Fayda ID in your Etel-ID.'] = 'በEtel-IDዎ ፎቶዎን እና የፋይዳ መታወቂያዎን ያስገቡ።';
AM['Come back here, sign in and register your business.'] = 'ወደዚህ ተመልሰው ይግቡ እና ንግድዎን ይመዝግቡ።';
AM['Step 1: your Etel-ID'] = 'ደረጃ 1፦ የእርስዎ Etel-ID';
AM['Every business owner needs an Etel-ID. It is one account for all ETEL apps.'] = 'እያንዳንዱ የንግድ ባለቤት Etel-ID ያስፈልገዋል። ለሁሉም የETEL መተግበሪያዎች አንድ መለያ ነው።';
AM['Sign out'] = 'ውጣ';
AM['This account can not own a shop. Sign out, then sign in with the Etel-ID of the shop owner.'] = 'ይህ መለያ የሱቅ ባለቤት መሆን አይችልም። ወጥተው በሱቁ ባለቤት Etel-ID ይግቡ።';
var VEH = [['motorcycle', 'Motorcycle'], ['bicycle', 'Bicycle'], ['bajaj', 'Bajaj'], ['car', 'Car'], ['qute', 'Qute'], ['minibus', 'Minibus'], ['ev_car', 'EV Bajaj']];
AM['Application sent'] = 'ማመልከቻዎ ተልኳል';
AM['ETEL is not open yet. We will check your details and call you.'] = 'ETEL ገና አልተከፈተም። መረጃዎን መርምረን እንደውልልዎታለን።';
var box = document.getElementById('wa');
/* Coming Soon is ON for this visitor: registration works, the apps themselves do not yet, so no button leads into them. */
var closed = false;
var SOON = 'ETEL is not open yet. We will check your details and call you.';
function T(s) { var am = false; try { am = localStorage.getItem('etel_lang') === 'am'; } catch (e) { } return am && AM[s] ? AM[s] : s; }
function el(tag, props, kids) {
  var n = document.createElement(tag);
  Object.keys(props || {}).forEach(function (k) { if (k === 'text') n.textContent = props[k]; else n.setAttribute(k, props[k]); });
  (kids || []).forEach(function (c) { n.appendChild(c); });
  return n;
}
function show(nodes) { box.textContent = ''; nodes.forEach(function (n) { box.appendChild(n); }); }
function head(title, sub) { return [el('h1', { text: T(title) }), el('p', { text: sub ? T(sub) : '' })]; }
function done(title, sub, href, label) { show(closed ? head(title, SOON) : head(title, sub).concat([el('a', { 'class': 'gold', href: href, text: T(label) })])); }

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
var ICONS = { restaurant: '🍽️', cafe: '☕', fastfood: '🍔', grocery: '🛒', pharmacy: '💊', laundry: '🧺', electronics: '🔌', retail: '🛍️', delivery: '🚚', custom: '✨' };
/* The Google map (place search + drop a pin, js/etel-pin-pick.js). The key is public and restricted to ETEL's addresses. */
var mapsWait = null;
function loadMaps() {
  if (window.google && google.maps && google.maps.Map) return Promise.resolve(true);
  if (mapsWait) return mapsWait;
  mapsWait = new Promise(function (done) {
    api('get_config', {}).then(function (r) {
      var key = r && r.success && r.data && r.data.google_maps_api_key;
      if (!key) return done(false);
      window.__waMaps = function () { done(true); };
      var sc = document.createElement('script'); sc.async = true; sc.onerror = function () { done(false); };
      sc.src = 'https://maps.googleapis.com/maps/api/js?key=' + encodeURIComponent(key) + '&libraries=places&loading=async&callback=__waMaps';
      document.head.appendChild(sc);
    }, function () { done(false); });
  });
  return mapsWait;
}
/* The shop's place: { lat, lng, address } from the map or the phone, plus a small still map that shows the pin. */
function placeBox(onChange) {
  var at = null, mini = null, mark = null;
  var text = el('p', { 'class': 'where', id: 'wa-where', role: 'status', text: T('No pin yet.') });
  var view = el('div', { 'class': 'mini', id: 'wa-mini' }); view.hidden = true;
  var pick = el('button', { type: 'button', 'class': 'pick', id: 'wa-map', text: '📍 ' + T('Search or drop a pin on the map') });
  var gps = el('button', { type: 'button', 'class': 'plain', id: 'wa-pin', text: '📡 ' + T('Use my location') });
  function set(p) {
    /* Google's map code ("2FWR+W8J, Hawassa") means nothing to a courier or the admin: it is left out, the pin keeps the exact spot */
    p.address = String(p.address || '').replace(/^[23456789CFGHJMPQRVWX]{4,8}\+[23456789CFGHJMPQRVWX]{2,3},?\s*/i, '') || T('Pin on the map');
    at = p; text.textContent = p.address; text.className = 'where ok'; pick.textContent = '📍 ' + T('Change the pin');
    loadMaps().then(function (ok) {
      if (!ok) return;
      view.hidden = false;
      var pos = { lat: p.lat, lng: p.lng };
      if (!mini) { mini = new google.maps.Map(view, { center: pos, zoom: 16, disableDefaultUI: true, gestureHandling: 'none', clickableIcons: false, keyboardShortcuts: false }); mark = new google.maps.Marker({ map: mini, position: pos }); }
      else { mini.setCenter(pos); mark.setPosition(pos); }
    });
    onChange();
  }
  pick.addEventListener('click', function () {
    loadMaps().then(function (ok) {
      if (!ok || !window.EtelPinPick) { text.textContent = T('The map did not open. Use your location instead.'); text.className = 'where bad'; return; }
      document.documentElement.setAttribute('data-etel-theme', document.body.classList.contains('dark-theme') ? 'dark' : 'light');
      window.EtelPinPickIcons = 'img/';
      EtelPinPick.open({ title: T('Where is your shop?'), confirm: T('Confirm shop location'), lat: at && at.lat, lng: at && at.lng, onPick: function (p) { set({ lat: p.lat, lng: p.lng, address: p.address }); } });
    });
  });
  gps.addEventListener('click', function () {
    if (!navigator.geolocation) return;
    navigator.geolocation.getCurrentPosition(function (g) {
      var lat = g.coords.latitude, lng = g.coords.longitude;
      set({ lat: lat, lng: lng, address: T('My current location') + ' (' + lat.toFixed(5) + ', ' + lng.toFixed(5) + ')' });
    }, function () { text.textContent = T('Could not get the location.'); text.className = 'where bad'; });
  });
  loadMaps();
  return { nodes: [pick, view, text, gps], get: function () { return at; } };
}
function field(label, input) { return el('label', { text: T(label) }, [input]); }
function section(n, title, kids) {
  var num = el('i', { 'class': 'n', text: String(n) });
  return { num: num, node: el('section', { 'class': 'sec' }, [el('h2', {}, [num, el('span', { text: T(title) })])].concat(kids)) };
}
function businessForm() {
  var name = el('input', { id: 'wa-biz', maxlength: '120', autocomplete: 'organization' });
  var type = '';
  var tiles = el('div', { 'class': 'types', role: 'group', 'aria-label': T('Kind of business') }, TYPES.map(function (t) {
    var tile = el('button', { type: 'button', 'data-type': t[0], 'aria-pressed': 'false' }, [el('u', { text: ICONS[t[0]] }), el('span', { text: T(t[1]) })]);
    tile.addEventListener('click', function () {
      type = t[0];
      Array.prototype.forEach.call(tiles.children, function (x) { x.setAttribute('aria-pressed', String(x === tile)); });
      progress();
    });
    return tile;
  }));
  var place = placeBox(function () { progress(); });
  var land = el('input', { id: 'wa-addr', maxlength: '80', autocomplete: 'off' });
  var err = el('p', { 'class': 'err', role: 'status' });
  var send = el('button', { type: 'button', 'class': 'gold', id: 'wa-send', text: T('Send application') });
  var back = el('button', { type: 'button', 'class': 'back', text: T('Back') });
  back.addEventListener('click', choose);

  function shopMissing() { return name.value.trim().length < 2 ? 'Enter the business name.' : !type ? 'Choose the kind of business.' : ''; }
  var secs = [], n = 0, parts = [];
  secs.push(section(++n, 'The business', [field('Business name', name), el('p', { 'class': 'lab', text: T('Kind of business') }), tiles])); parts.push(function () { return !shopMissing(); });
  secs.push(section(++n, 'Location', place.nodes.concat([field('Landmark (optional)', land)]))); parts.push(function () { return !!place.get(); });
  var bar = el('i'), count = el('b', { id: 'wa-count' });
  function progress() {
    var ready = 0;
    parts.forEach(function (ok, i) { var y = ok(); if (y) ready++; secs[i].node.classList.toggle('done', y); secs[i].num.textContent = y ? '✓' : String(i + 1); });
    bar.style.width = Math.round(ready * 100 / parts.length) + '%';
    count.textContent = ready + ' / ' + parts.length;
    err.textContent = '';
  }
  [name].forEach(function (i) { i.addEventListener('input', progress); });

  send.addEventListener('click', function () {
    var need = shopMissing() || (!place.get() ? 'Drop a pin on the map.' : '');
    if (need) { err.textContent = T(need); return; }
    var at = place.get(), mark = land.value.trim();
    var shop = { business_name: name.value.trim(), service_type: type, address: (mark ? mark + ', ' : '') + at.address, lat: at.lat, lng: at.lng };
    apply('work_apply_business', shop, 'service_giver', 'servicegiver.html', send, err);
  });
  var top = head('Business', 'Your name and phone come from your Etel-ID. Customers see your shop only after ETEL verifies it.');
  var brand = el('div', { 'class': 'brand' }, [el('img', { src: 'assets/images/logo-service.webp', alt: '', width: '44', height: '44' }), el('span', { text: 'ETEL ' }, [el('b', { text: T('for Business') })])]);
  var prog = el('div', { 'class': 'prog' }, [el('div', { 'class': 'bar' }, [bar]), count]);
  show([back, brand].concat(top, [prog], secs.map(function (x) { return x.node; }), [send, err]));
  progress();
}
/* sell.etel.et: every shop owner has an Etel-ID first. Signed out, this says how to get one and brings them back to the business form. */
function needEtelId() {
  var make = el('a', { 'class': 'gold', href: '/EtelId/apply/', target: '_blank', rel: 'noopener', id: 'wa-create', text: T('Create my Etel-ID') });
  var go = el('a', { 'class': 'card', href: 'login.html?apply=1', id: 'wa-signin' }, [el('b', { text: T('I have an Etel-ID: sign in') }), el('span', { text: T('Then the business form opens.') })]);
  go.addEventListener('click', function () { try { sessionStorage.setItem('etel_want_apply', '1'); } catch (e) { } });
  var steps = el('ol', { 'class': 'how' }, [el('li', { text: T('Create your Etel-ID. Write down the temporary password it shows.') }), el('li', { text: T('Add your photo and your Fayda ID in your Etel-ID.') }), el('li', { text: T('Come back here, sign in and register your business.') })]);
  show(head('Step 1: your Etel-ID', 'Every business owner needs an Etel-ID. It is one account for all ETEL apps.').concat([steps, make, el('p', {}, []), go,
    el('a', { 'class': 'back', href: 'login.html?role=service_giver', text: T('Already registered? Sign in') })]));
}
/* Signed in with an account that can not own a shop (admin, driver, courier). */
function otherAccount() {
  var out = el('button', { type: 'button', 'class': 'gold', id: 'wa-out', text: T('Sign out') });
  out.addEventListener('click', function () { ['etel_token', 'etel_user', 'etel_courier', 'etel_service_giver', 'etel_sso'].forEach(function (k) { localStorage.removeItem(k); }); location.reload(); });
  show(head('Register your business', 'This account can not own a shop. Sign out, then sign in with the Etel-ID of the shop owner.').concat([out]));
}
function apply(action, body, role, next, send, err) {
  send.disabled = true; err.textContent = '';
  api(action, body).then(function (r) {
    send.disabled = false;
    if (!r || !r.success) { err.textContent = (r && r.message) || T('Could not reach the server. Try again.'); return; }
    /* a courier or driver keeps that role on this phone */
    try { var u = Auth.getUser(); if (u.role === 'customer') { u.role = role; localStorage.setItem('etel_user', JSON.stringify(u)); } } catch (e) { }
    if (closed) { show(head('Application sent', SOON)); return; }
    location.href = next;
  }, function () { send.disabled = false; err.textContent = T('Could not reach the server. Try again.'); });
}
function choose() {
  var c = el('button', { type: 'button', 'class': 'card', id: 'wa-courier' }, [el('b', { text: T('Courier') }), el('span', { text: T('Carry food, shop orders and parcels.') })]);
  c.addEventListener('click', courierForm);
  var b = el('button', { type: 'button', 'class': 'card', id: 'wa-business' }, [el('b', { text: T('Business') }), el('span', { text: T('Sell food or goods from your shop.') })]);
  b.addEventListener('click', businessForm);
  var d = el('button', { type: 'button', 'class': 'card', id: 'wa-driver' }, [el('b', { text: T('Driver') }), el('span', { text: T('Carry riders in your vehicle.') })]);
  d.addEventListener('click', driverForm);
  show(head('Work with ETEL', 'Choose the work. An ETEL admin checks every application.').concat([c, d, b]));
}
/* The driver form lives in js/apply-driver.js. */
function driverForm() { window.ETELApplyDriver({ T: T, el: el, show: show, head: head, section: section, choose: choose, closed: closed }); }
/* Signed out: say so. After the sign-in, js/work-link.js on the customer page brings the person back here (same tab only). */
function signIn() {
  var go = el('a', { 'class': 'gold', href: 'login.html?apply=1', id: 'wa-signin', text: T('Sign in with Etel-ID') });
  go.addEventListener('click', function () { try { sessionStorage.setItem('etel_want_apply', '1'); } catch (e) { } });
  show(head('Sign in first', 'To apply, sign in with your Etel-ID. We bring you back here.')
    .concat([go, el('p', {}, []), el('a', { 'class': 'back', href: '/EtelId/apply/', target: '_blank', rel: 'noopener', id: 'wa-create', text: T('I do not have an Etel-ID yet') })]));
}
/* sell.etel.et sends apply.html?job=business. It is kept for this tab, so it survives the trip through the sign-in page. */
function wantsShop() {
  var asked = /[?&]job=business(&|$)/.test(location.search);
  try { if (asked) sessionStorage.setItem('etel_want_shop', '1'); return asked || sessionStorage.getItem('etel_want_shop') === '1'; } catch (e) { return asked; }
}
/* Courier and Service Giver send a new person here with ?job= (js/core.js), and so does the sign-in page. Kept for this tab too. */
function wantsJob() {
  var m = /[?&]job=(courier|driver)(&|$)/.exec(location.search);
  try { if (m) sessionStorage.setItem('etel_want_job', m[1]); return m ? m[1] : sessionStorage.getItem('etel_want_job') || ''; } catch (e) { return m ? m[1] : ''; }
}
function start() {
    if (!Auth.isLoggedIn()) { if (wantsShop()) needEtelId(); else signIn(); return; }
  var shop = wantsShop(), job = wantsJob();
  try { sessionStorage.removeItem('etel_want_apply'); sessionStorage.removeItem('etel_want_shop'); sessionStorage.removeItem('etel_want_job'); } catch (e) { }
  api('work_apply_status', {}).then(function (r) {
    if (!r || !r.success) { show(head('Work with ETEL', (r && r.message) || 'Could not reach the server. Try again.')); return; }
    var s = r.data;
    /* approved since the last sign-in: keep the saved role right, or the Courier page would send the person back here */
    try { var u = JSON.parse(localStorage.getItem('etel_user') || 'null'); if (u && s.role && u.role !== s.role) { u.role = s.role; localStorage.setItem('etel_user', JSON.stringify(u)); } } catch (e) { }
    var hasJob = s.role === 'courier' || s.role === 'driver';
    /* a courier or driver can own a shop too */
    if (shop && hasJob && s.shop === 'none') businessForm();
    else if (shop && hasJob) done(s.shop === 'approved' ? 'You have a business' : 'Waiting for approval', s.shop === 'approved' ? '' : 'Meanwhile add your papers, menu and hours in the business app.', 'servicegiver.html', 'Open ETEL Business');
    else if (shop && s.role !== 'customer' && s.role !== 'service_giver') otherAccount();
    else if (s.role === 'courier') done(s.state === 'pending' ? 'Waiting for approval' : 'You are a courier', s.state === 'pending' ? 'Add anything still missing in the Courier app.' : '', 'courier/', 'Open ETEL Courier');
    else if (s.role === 'driver') done('You are a driver', 'For deliveries, ask inside the Driver app.', 'driver/', 'Open ETEL Driver');
    else if (s.role === 'service_giver') done(s.state === 'approved' ? 'You have a business' : 'Waiting for approval', s.state === 'approved' ? '' : 'Meanwhile add your papers, menu and hours in the business app.', 'servicegiver.html', 'Open ETEL Business');
    else if (s.role !== 'customer') show(head('Work with ETEL', 'This account can not apply. Ask the ETEL office.'));
    else if (shop) businessForm();
    else if (s.driver && job !== 'courier') done('Waiting for approval', 'ETEL checks your details. You can go online when you are approved.', 'driver/', 'Open ETEL Driver');
    else if (job === 'courier') courierForm();
    else if (job === 'driver') driverForm();
    else choose();
  }, function () { show(head('Work with ETEL', 'Could not reach the server. Try again.')); });
}
/* Ask once whether the apps are closed for this visitor (any error: treat as open), then start. */
var began = false;
function begin(d) { if (began) return; began = true; closed = !!(d && d.on && d.allowed === false); start(); }
setTimeout(begin, 4000);
fetch('/EtelGroup/api/soon_status.php', { credentials: 'same-origin', cache: 'no-store' })
  .then(function (r) { return r.ok ? r.json() : null; }).then(begin)['catch'](function () { begin(); });
})();
