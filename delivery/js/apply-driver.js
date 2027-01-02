/* The short driver application on apply.html (apply.html?job=driver). The name, date of birth and photo come from the person's Etel-ID;
   they give the vehicle and the licence, an admin approves. Data: work_apply_driver_info, work_apply_driver, api/upload.php.
   Amharic is a draft until a native speaker checks it. */
(function () {
'use strict';
var AM = {
  'Drive with ETEL': 'ከETEL ጋር ይንዱ', 'Give only your vehicle and your licence. An ETEL admin checks every application.': 'ተሽከርካሪዎን እና መንጃ ፈቃድዎን ብቻ ያስገቡ። እያንዳንዱን ማመልከቻ የETEL አስተዳዳሪ ይመረምራል።',
  'From your Etel-ID': 'ከEtel-IDዎ', 'Your name': 'ስምዎ', 'Date of birth': 'የትውልድ ቀን', 'Your photo': 'ፎቶዎ', 'Your vehicle': 'ተሽከርካሪዎ', 'Your licence': 'መንጃ ፈቃድዎ',
  'Bajaj': 'ባጃጅ', 'Motorcycle': 'ሞተር ሳይክል', 'Car': 'መኪና', 'Minibus': 'ሚኒባስ', 'Qute': 'ኪዩት', 'EV Bajaj': 'የኤሌክትሪክ ባጃጅ',
  'Plate number': 'የታርጋ ቁጥር', 'Colour (optional)': 'ቀለም (አማራጭ)', 'Make (optional)': 'ሞዴል (አማራጭ)', 'Other': 'ሌላ', 'Type the colour': 'ቀለሙን ይጻፉ', 'Type the make': 'ሞዴሉን ይጻፉ',
  'Black': 'ጥቁር', 'White': 'ነጭ', 'Blue': 'ሰማያዊ', 'Light Blue': 'ውሃ ሰማያዊ', 'Red': 'ቀይ', 'Yellow': 'ቢጫ', 'Green': 'አረንጓዴ', 'Silver': 'ብርማ', 'Choose from phone': 'ከስልክ ይምረጡ', 'Licence number': 'የመንጃ ፈቃድ ቁጥር',
  'Photo of your driving licence': 'የመንጃ ፈቃድዎ ፎቶ', 'A photo of your face': 'የፊትዎ ፎቶ', 'Take photo': 'ፎቶ ያንሱ', 'Photo added. Press to change.': 'ፎቶ ተጨምሯል። ለመቀየር ይጫኑ።',
  'Send application': 'ማመልከቻ ላክ', 'Sending...': 'በመላክ ላይ...', 'Back': 'ተመለስ', 'Loading...': 'በመጫን ላይ...',
  'Choose your vehicle.': 'ተሽከርካሪዎን ይምረጡ።', 'Enter your plate number.': 'የታርጋ ቁጥርዎን ያስገቡ።', 'Enter your licence number.': 'የመንጃ ፈቃድ ቁጥርዎን ያስገቡ።',
  'Take a photo of your driving licence.': 'የመንጃ ፈቃድዎን ፎቶ ያንሱ።', 'Enter your date of birth.': 'የትውልድ ቀንዎን ያስገቡ።', 'Take a selfie.': 'የራስዎን ፎቶ ያንሱ።',
  'Could not send the photo. Try again.': 'ፎቶውን መላክ አልተቻለም። እንደገና ይሞክሩ።', 'Could not reach the server. Try again.': 'ሰርቨሩን ማግኘት አልተቻለም። እንደገና ይሞክሩ።',
  'Waiting for approval': 'ፈቃድ በመጠበቅ ላይ', 'ETEL checks your details. You can go online when you are approved.': 'ETEL መረጃዎን ይመረምራል። ሲፈቀድልዎ መስመር ላይ መግባት ይችላሉ።', 'Open ETEL Driver': 'ETEL Driver ክፈት'
};
var NAMES = { bajaj: 'Bajaj', moto: 'Motorcycle', car: 'Car', minibus: 'Minibus', qute: 'Qute', ev_car: 'EV Bajaj' };
var COLORS = [['Black', '#1a1a1a'], ['White', '#f4f4f4'], ['Blue', '#1565c0'], ['Light Blue', '#42a5f5'], ['Red', '#c62828'], ['Yellow', '#f9a825'], ['Green', '#2e7d32'], ['Silver', '#9e9e9e']];
var MAKES = { bajaj: ['Bajaj', 'TVS', 'Piaggio'], moto: ['Bajaj', 'TVS', 'Honda', 'Yamaha', 'Lifan'], car: ['Toyota', 'Suzuki', 'Hyundai', 'Nissan', 'Kia', 'Volkswagen', 'Lifan'],
  minibus: ['Toyota', 'Suzuki', 'Nissan', 'Hyundai'], qute: ['Bajaj'], ev_car: ['Bajaj', 'TVS', 'Mahindra'] };

window.ETELApplyDriver = function (h) {
  var el = h.el;
  function T(s) { var am = false; try { am = localStorage.getItem('etel_lang') === 'am'; } catch (e) { } return am && AM[s] ? AM[s] : h.T(s); }
  function backButton() { var b = el('button', { type: 'button', 'class': 'back', text: T('Back') }); b.addEventListener('click', h.choose); return b; }
  function brand() { return el('div', { 'class': 'brand' }, [el('img', { src: 'assets/images/logo-driver.webp', alt: '', width: '44', height: '44' }), el('span', { text: 'ETEL ' }, [el('b', { text: 'Driver' })])]); }
  function say(text) { h.show([backButton(), brand(), el('p', { 'class': 'err', role: 'status', text: text })]); }
  function waiting() {
    if (h.closed) { h.show([brand()].concat(h.head('Application sent', 'ETEL is not open yet. We will check your details and call you.'))); return; }
    h.show([brand()].concat(h.head('Waiting for approval', ''), [el('p', { text: T('ETEL checks your details. You can go online when you are approved.') }), el('a', { 'class': 'gold', href: 'driver/', text: T('Open ETEL Driver') })]));
  }

  /* one photo: a large button that opens the camera; the file is sent only with the application */
  function shot(id, label, facing, changed) {
    var file = null, url = '';
    var input = el('input', { type: 'file', id: id, accept: 'image/*', capture: facing, hidden: '' });
    var pick = el('input', { type: 'file', id: id + '-file', accept: 'image/*', hidden: '' });   // no capture: the phone's photos and files
    var img = el('img', { alt: '' }); img.hidden = true;
    var words = el('span', { text: '📷 ' + T('Take photo') });
    var button = el('button', { type: 'button', 'class': 'shot' }, [img, words]);
    var other = el('button', { type: 'button', 'class': 'plain', text: '📁 ' + T('Choose from phone') });
    button.addEventListener('click', function () { input.click(); });
    other.addEventListener('click', function () { pick.click(); });
    [input, pick].forEach(function (i) {
      i.addEventListener('change', function () {
        if (!i.files || !i.files[0]) return;
        file = i.files[0]; url = '';
        img.src = URL.createObjectURL(file); img.hidden = false; words.textContent = T('Photo added. Press to change.');
        changed();
      });
    });
    return {
      nodes: [el('p', { 'class': 'lab', text: T(label) }), button, other, input, pick],
      has: function () { return !!file; },
      send: function (type) {
        if (url) return Promise.resolve(url);
        var fd = new FormData(); fd.append('image', file); fd.append('type', type);
        return fetch(ETEL.api.replace('boot.php', 'upload.php'), { method: 'POST', headers: { Authorization: 'Bearer ' + Auth.getToken() }, body: fd })
          .then(function (r) { return r.json(); })
          .then(function (d) { if (!d || !d.success) throw new Error((d && d.message) || ''); url = d.data.url; return url; });
      }
    };
  }

  /* tap one of the choices; "Other" opens a box to type it */
  function choices(name, label, id, max, attr) {
    var box = el('input', { id: id, maxlength: String(max), autocomplete: 'off', placeholder: T(label), 'aria-label': T(label) }); box.hidden = true;
    var row = el('div', { 'class': 'chips', role: 'group', 'aria-label': T(name) }), chosen = '';
    function set(values) {
      if (chosen !== 'other' && values.every(function (v) { return v[0] !== chosen; })) chosen = '';
      row.textContent = '';
      values.concat([['other', '']]).forEach(function (v) {
        var props = { type: 'button', 'aria-pressed': String(chosen === v[0]) }; props[attr] = v[0];
        var kids = v[1] ? [el('u', { style: 'background:' + v[1] })] : [];
        var chip = el('button', props, kids.concat([el('span', { text: T(v[0] === 'other' ? 'Other' : v[0]) })]));
        chip.addEventListener('click', function () {
          chosen = chosen === v[0] ? '' : v[0];
          Array.prototype.forEach.call(row.children, function (x) { x.setAttribute('aria-pressed', String(x.getAttribute(attr) === chosen)); });
          box.hidden = chosen !== 'other';
          if (!box.hidden) box.focus();
        });
        row.appendChild(chip);
      });
      box.hidden = chosen !== 'other';
    }
    return { nodes: [el('p', { 'class': 'lab', text: T(name) }), row, box], set: set, value: function () { return chosen === 'other' ? box.value.trim() : chosen; } };
  }

  function field(label, input) { return el('label', { text: T(label) }, [input]); }

  function form(info) {
    var type = '', progress;
    function input(id, max) { var i = el('input', { id: id, maxlength: String(max), autocomplete: 'off' }); i.addEventListener('input', function () { progress(); }); return i; }
    var tiles = el('div', { 'class': 'types veh', role: 'group', 'aria-label': T('Your vehicle') }, info.types.map(function (v) {
      var tile = el('button', { type: 'button', 'data-type': v, 'aria-pressed': 'false' }, [el('img', { src: 'img/vehicles/' + v + '.png', alt: '' }), el('span', { text: T(NAMES[v] || v) })]);
      tile.addEventListener('click', function () {
        type = v;
        make.set((MAKES[v] || []).map(function (m) { return [m, '']; }));
        Array.prototype.forEach.call(tiles.children, function (x) { x.setAttribute('aria-pressed', String(x === tile)); });
        progress();
      });
      return tile;
    }));
    var plate = input('wa-plate', 30), number = input('wa-lic', 60);
    var color = choices('Colour (optional)', 'Type the colour', 'wa-color', 40, 'data-color'), make = choices('Make (optional)', 'Type the make', 'wa-make', 60, 'data-make');
    color.set(COLORS); make.set([]);
    var dob = el('input', { id: 'wa-dob', type: 'date' }); dob.addEventListener('input', function () { progress(); });
    var licence = shot('wa-lic-photo', 'Photo of your driving licence', 'environment', function () { progress(); });
    var selfie = shot('wa-selfie', 'A photo of your face', 'user', function () { progress(); });
    var err = el('p', { 'class': 'err', role: 'status' });
    var send = el('button', { type: 'button', 'class': 'gold', id: 'wa-send', text: T('Send application') });

    var have = [['Your name', info.name]];
    if (info.has_dob) have.push(['Date of birth', '✓']);
    if (info.has_photo) have.push(['Your photo', '✓']);
    var from = el('div', { 'class': 'from', id: 'wa-from' }, [el('h2', { text: T('From your Etel-ID') })].concat(have.map(function (x) {
      return el('div', {}, [el('span', { text: T(x[0]) }), el('b', { text: x[1] })]);
    })));

    function vehicleMissing() { return !type ? 'Choose your vehicle.' : !plate.value.trim() ? 'Enter your plate number.' : ''; }
    function licenceMissing() {
      return !number.value.trim() ? 'Enter your licence number.' : !licence.has() ? 'Take a photo of your driving licence.'
        : !info.has_dob && !dob.value ? 'Enter your date of birth.' : !info.has_photo && !selfie.has() ? 'Take a selfie.' : '';
    }
    var one = h.section(1, T('Your vehicle'), [tiles, field('Plate number', plate)].concat(color.nodes, make.nodes));
    var lic = [field('Licence number', number)].concat(licence.nodes);
    if (!info.has_dob) lic.push(field('Date of birth', dob));
    if (!info.has_photo) lic = lic.concat(selfie.nodes);
    var two = h.section(2, T('Your licence'), lic);
    var bar = el('i'), count = el('b', { id: 'wa-count' });
    progress = function () {
      var ready = 0;
      [[one, vehicleMissing], [two, licenceMissing]].forEach(function (p, i) { var y = !p[1](); if (y) ready++; p[0].node.classList.toggle('done', y); p[0].num.textContent = y ? '✓' : String(i + 1); });
      bar.style.width = (ready * 50) + '%'; count.textContent = ready + ' / 2'; err.textContent = '';
    };

    send.addEventListener('click', function () {
      var need = vehicleMissing() || licenceMissing();
      if (need) { err.textContent = T(need); return; }
      send.disabled = true; send.textContent = T('Sending...'); err.textContent = '';
      function fail(m) { send.disabled = false; send.textContent = T('Send application'); err.textContent = m; }
      Promise.all([licence.send('driver_license'), info.has_photo ? '' : selfie.send('driver_selfie')]).then(function (urls) {
        api('work_apply_driver', { vehicle_type: type, vehicle_plate: plate.value.trim(), vehicle_color: color.value(), vehicle_make: make.value(),
          license_number: number.value.trim(), license_photo_url: urls[0], selfie_url: urls[1], license_dob: dob.value }).then(function (r) {
          if (!r || !r.success) return fail((r && r.message) || T('Could not reach the server. Try again.'));
          waiting();
        }, function () { fail(T('Could not reach the server. Try again.')); });
      }, function (e) { fail((e && e.message) || T('Could not send the photo. Try again.')); });
    });

    h.show([backButton(), brand()].concat([el('h1', { text: T('Drive with ETEL') }), el('p', { text: T('Give only your vehicle and your licence. An ETEL admin checks every application.') }),
      from, el('div', { 'class': 'prog' }, [el('div', { 'class': 'bar' }, [bar]), count]), one.node, two.node, send, err]));
    progress();
  }
  say(T('Loading...'));
  api('work_apply_driver_info', {}).then(function (r) {
    if (!r || !r.success) return say((r && r.message) || T('Could not reach the server. Try again.'));
    form(r.data);
  }, function () { say(T('Could not reach the server. Try again.')); });
};
})();
