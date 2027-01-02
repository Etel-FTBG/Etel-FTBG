/* Etel-Madeya staff page: Add a car (picture M7). The plate is drawn while it is typed, big keys, and a clear
   "can fuel today" answer before saving. The server checks every rule again when the car is added.
   Uses API, vehicleTypes, selectedVehicleTypeId, currentController, escHtml, vehPic, madeyaSendCar, showBlockedPlate. */
(function () {
  'use strict';
  var MAIN = ['SD', 'OR', 'AA', 'SP'];
  var cat = 0, reg = '', more = false, seq = 0, timer = null, ans = null, saving = false;

  /* [English, Amharic]. Amharic is a draft until a native reader checks it. */
  var W = {
    title: ['Add a car', 'መኪና ጨምር'], colour: ['Plate color and region', 'የሰሌዳ ቀለም እና ክልል'], vtype: ['Vehicle type', 'የመኪና ዓይነት'], more: ['More', 'ሌሎች'], less: ['Less', 'ያነሱ'],
    driver: ['Driver details (optional)', 'የሹፌር መረጃ (አማራጭ)'], dname: ['Driver name', 'የሹፌር ስም'], dphone: ['Driver phone', 'የሹፌር ስልክ'], add: ['Add to the queue', 'ወደ ሰልፍ አስገባ'], adding: ['Adding...', 'በማስገባት ላይ...'],
    hint: ['Choose the color and region, type the number and tap the vehicle type.', 'ቀለም እና ክልል ይምረጡ፣ ቁጥሩን ይጻፉ፣ የመኪናውን ዓይነት ይንኩ።'],
    checking: ['Checking...', 'በማረጋገጥ ላይ...'], can: ['This car can fuel today', 'ይህ መኪና ዛሬ መቅዳት ይችላል'], lastf: ['Last fuel: {n}.', 'የመጨረሻ ነዳጅ፦ {n}።'], place: ['New place: {n}', 'አዲስ ቦታ፦ {n}'],
    DUPLICATE_IN_QUEUE: ['Already in the queue', 'ቀድሞ በሰልፍ ውስጥ አለ'], SERVED_TODAY: ['Already got fuel today', 'ዛሬ ነዳጅ ቀድቷል'], FUEL_LIMIT: ['Cannot fuel yet', 'ገና መቅዳት አይችልም'],
    WRONG_PARITY: ['Not this plate today', 'ዛሬ ለዚህ ሰሌዳ አይደለም'], WRONG_VEHICLE_TYPE: ['Plate is saved as another vehicle type', 'ሰሌዳው በሌላ የመኪና ዓይነት ተመዝግቧል'],
    TYPE_NOT_ALLOWED: ['This type is not served today', 'ይህ ዓይነት ዛሬ አይስተናገድም'], DAY_CLOSED: ['The day is closed', 'ቀኑ ተዘግቷል'], no: ['This car cannot be added', 'ይህ መኪና ሊገባ አይችልም'],
    NEEDS_CONFIRM: ['Look at the car', 'መኪናውን ይመልከቱ'], twin: ['Another plate color has the same number. Tap Add and confirm.', 'ተመሳሳይ ቁጥር ያለው ሌላ ቀለም ሰሌዳ አለ። ጨምር ብለው ያረጋግጡ።'],
    nocheck: ['Could not check', 'ማረጋገጥ አልተቻለም'], nocheck2: ['Check the connection. Adding checks the rules again.', 'ግንኙነቱን ይመልከቱ። ሲጨመር ሕጎቹ እንደገና ይረጋገጣሉ።'],
    added: ['Added to the queue', 'ወደ ሰልፍ ገብቷል'], addedp: ['Place {n}. Token {t}', 'ቦታ {n}። ቶከን {t}'],
    pickcat: ['Choose the plate color (1 to 5).', 'የሰሌዳውን ቀለም (1-5) ይምረጡ።'], pickreg: ['Choose the region.', 'ክልሉን ይምረጡ።'], typenum: ['Type the plate number.', 'የሰሌዳ ቁጥሩን ይጻፉ።'], picktype: ['Tap the vehicle type.', 'የመኪናውን ዓይነት ይንኩ።'],
    odd: ['Odd plates only today', 'ዛሬ ጎዶሎ ቁጥር ብቻ'], even: ['Even plates only today', 'ዛሬ ሙሉ ቁጥር ብቻ'], notype: ['No vehicle types configured.', 'የመኪና ዓይነት አልተዘጋጀም።'], notoday: ['Not today', 'ዛሬ አይደለም'], del: ['Delete', 'አጥፋ']
  };
  function am() { try { return localStorage.getItem('etel_lang') === 'am'; } catch (e) { return false; } }
  function t(k, n) { return W[k][am() ? 1 : 0].split('{n}').join(n == null ? '' : n); }
  function el(id) { return document.getElementById(id); }
  function store(k, v) { try { if (v === undefined) return localStorage.getItem(k) || ''; localStorage.setItem(k, v); } catch (e) { return ''; } return v; }
  function digits() { return plateDigits(el('regPlate').value); }
  function plate() { return cat && reg && digits() ? plateBuild(cat, reg, digits()) : ''; }

  function drawPlate() {
    var x = PLATE_CATS.filter(function (c) { return c.c === cat; })[0];
    el('adPlate').style.setProperty('--pc', x ? x.color : '#8B93A7');
    el('adCat').textContent = cat || '?';
    el('adReg').textContent = reg || '--';
  }

  function drawPickers() {
    var cats = el('regCats'), regs = el('regRegs');
    cats.setAttribute('data-sel', cat || '');
    cats.innerHTML = PLATE_CATS.map(function (x) {
      return '<button type="button" class="pcat' + (x.c === cat ? ' sel' : '') + '" data-c="' + x.c + '" style="--pc:' + x.color + '" aria-pressed="' + (x.c === cat) + '" aria-label="' + x.c + ' ' + escHtml(am() ? x.am : x.name) + '">' + x.c + '</button>';
    }).join('');
    var shown = MAIN.slice();
    if (reg && shown.indexOf(reg) < 0) shown[3] = reg;
    regs.setAttribute('data-sel', reg);
    regs.innerHTML = (more ? PLATE_REGIONS.map(function (r) { return r.c; }) : shown).map(function (c) {
      var r = PLATE_REGIONS.filter(function (x) { return x.c === c; })[0];
      return '<button type="button" class="preg' + (c === reg ? ' sel' : '') + '" data-c="' + c + '" aria-pressed="' + (c === reg) + '" title="' + escHtml(am() ? r.am : r.name) + '">' + c + '</button>';
    }).join('') + '<button type="button" class="pmore" aria-expanded="' + more + '">' + escHtml(t(more ? 'less' : 'more')) + '</button>';
  }

  window.renderVtypeGrid = function () {
    initRegisterForm();   // the VIP and list forms keep their plate buttons
    var grid = el('vtypeGrid'); if (!grid) return;
    rule();
    if (!vehicleTypes.length) { grid.innerHTML = '<p>' + escHtml(t('notype')) + '</p>'; return; }
    // The type is tapped by the staff, never guessed: a plate stays with its first vehicle type.
    var open = vehicleTypes.filter(function (x) { return x.allowed !== false; });
    if (!selectedVehicleTypeId && open.length === 1) selectedVehicleTypeId = open[0].id;
    grid.innerHTML = vehicleTypes.map(function (x) {
      var ok = x.allowed !== false, on = x.id == selectedVehicleTypeId;
      return '<button type="button" class="vt-btn' + (on ? ' sel' : '') + (ok ? '' : ' disabled-type') + '" data-id="' + (+x.id) + '" aria-pressed="' + on + '"' + (ok ? '' : ' disabled') + '>' +
        vehPic(x.icon, x.name, 44) + '<span>' + escHtml(am() && x.name_am ? x.name_am : x.name) + '</span>' + (ok ? '' : '<small>' + escHtml(t('notoday')) + '</small>') + '</button>';
    }).join('');
  };

  function rule() {
    var r = (currentController || {}).odd_even_rule;
    el('regRule').textContent = r === 'odd' || r === 'even' ? t(r) : '';
  }

  var TICK = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m4 12 5 5L20 6"/></svg>';
  var STOP = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 4 2.8 20h18.4L12 4zM12 10v4.5M12 17.4v.1"/></svg>';
  function day(d) { var x = new Date(d + 'T00:00:00'); return x.toLocaleDateString(am() ? 'am-ET' : 'en-GB', { weekday: 'short', day: 'numeric', month: 'short' }); }
  function box(kind, title, text) {
    var b = el('adAnswer');
    b.className = 'ad-answer ' + kind;
    b.innerHTML = (kind === 'ok' ? TICK : (kind === 'hint' || kind === 'wait' ? '' : STOP)) + '<div><b>' + escHtml(title) + '</b>' + (text ? '<span>' + escHtml(text) + '</span>' : '') + '</div>';
  }
  function drawAnswer() {
    var d = ans;
    if (!d) { box('hint', t('hint')); return; }
    if (d.state) { box(d.state === 'wait' ? 'wait' : 'warn', t(d.state === 'wait' ? 'checking' : 'nocheck'), d.state === 'wait' ? '' : t('nocheck2')); return; }
    if (d.added) { box('ok', t('added'), t('addedp', d.place || '-').replace('{t}', d.token)); return; }
    if (d.success) { box('ok', t('can'), (d.last_date ? t('lastf', day(d.last_date)) + ' ' : '') + t('place', d.new_place)); return; }
    if (d.code === 'NEEDS_CONFIRM') { box('warn', t('NEEDS_CONFIRM'), t('twin')); return; }
    box('bad', t(W[d.code] ? d.code : 'no'), d.message || '');
  }

  /* Ask the server once the plate and the type are there. Only the answer for what is on screen is shown. */
  function ask() {
    var p = plate(), type = selectedVehicleTypeId, mine = ++seq;
    clearTimeout(timer);
    if (!p || !type) { ans = null; drawAnswer(); return; }
    ans = { state: 'wait' }; drawAnswer();
    timer = setTimeout(function () {
      var fd = new FormData(); fd.append('action', 'check_car'); fd.append('plate_number', p); fd.append('vehicle_type_id', type);
      fetch(API, { method: 'POST', body: fd }).then(function (r) { return r.json(); })
        .then(function (d) { if (mine === seq) { ans = d; drawAnswer(); } })
        .catch(function () { if (mine === seq) { ans = { state: 'off' }; drawAnswer(); } });
    }, 450);
  }

  window.selectVehicleType = function (id) { selectedVehicleTypeId = id; el('mcFb').className = 'mc-fb'; renderVtypeGrid(); ask(); };
  window.updateRegSummary = ask;
  window.updateRegParityHint = rule;
  window.clearRegForm = function () {
    ['regPlate', 'regDriverName', 'regDriverPhone'].forEach(function (id) { el(id).value = ''; });
    var fb = el('mcFb'); fb.className = 'mc-fb';
    var v = vehicleTypes.filter(function (x) { return x.allowed !== false; });
    selectedVehicleTypeId = v.length === 1 ? v[0].id : null;   // the next car is another car
    renderVtypeGrid(); ask();
  };
  window.showMcFb = function (msg, type, token) {
    el('mcFb').className = 'mc-fb show ' + type;
    el('mcFbMsg').textContent = msg;
    el('mcFbTk').textContent = token ? ('Token: ' + token) : '';
  };

  window.handleRegisterVehicle = function () {
    if (saving) return Promise.resolve();
    var need = !cat ? 'pickcat' : (!reg ? 'pickreg' : (!digits() ? 'typenum' : (!selectedVehicleTypeId ? 'picktype' : '')));
    if (need) { showMcFb(t(need), 'err'); return Promise.resolve(); }
    var p = plate(), btn = el('mcRegBtn'), fd = new FormData();
    fd.append('action', 'register'); fd.append('plate_number', p); fd.append('vehicle_type_id', selectedVehicleTypeId);
    fd.append('driver_name', el('regDriverName').value.trim()); fd.append('driver_phone', el('regDriverPhone').value.trim());
    saving = true; btn.disabled = true; btn.textContent = t('adding'); el('mcFb').className = 'mc-fb';
    return madeyaSendCar(fd, p).then(function (d) {
      if (d.cancelled) return;
      if (d.success) {
        var x = d.data || {};
        clearRegForm(); ans = { added: true, place: x.position, token: x.token }; drawAnswer();
        showMcFb('Registered successfully', 'ok', x.token);
        refreshActiveTabData();
      } else if (!showBlockedPlate(d)) showMcFb(d.message || t('no'), 'err');
      else ask();
    }).catch(function () { showMcFb(t('nocheck2'), 'err'); }).then(function () { saving = false; btn.disabled = false; btn.textContent = t('add'); });
  };

  function type(k) {
    var i = el('regPlate');
    i.value = k === 'del' ? i.value.slice(0, -1) : (i.value + k).replace(/\D+/g, '').slice(0, 10);
    el('mcFb').className = 'mc-fb'; ask();
  }

  function words() {
    Array.prototype.forEach.call(document.querySelectorAll('[data-aw]'), function (n) { n.textContent = t(n.getAttribute('data-aw')); });
    el('adKeys').innerHTML = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '', '0', 'del'].map(function (k) {
      if (!k) return '<span></span>';
      return '<button type="button" data-k="' + k + '"' + (k === 'del' ? ' aria-label="' + escHtml(t('del')) + '"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 5h11a1 1 0 0 1 1 1v12a1 1 0 0 1-1 1H9l-6-7zM12 9l6 6M18 9l-6 6"/></svg>' : '>' + k) + '</button>';
    }).join('');
    drawPickers(); drawPlate(); drawAnswer(); rule();
    if (vehicleTypes.length) renderVtypeGrid();
  }

  cat = +store('mad_reg_cat') || 0;
  reg = store('mad_reg_reg');
  plateNumeric(el('regPlate'), ask);
  el('regPlate').setAttribute('inputmode', 'none');   // the big keys below are the keyboard on a phone
  el('tab-register').addEventListener('click', function (e) {
    var b = e.target.closest ? e.target.closest('button') : null; if (!b || b.disabled) return;
    if (b.id === 'mcRegBtn') { handleRegisterVehicle(); return; }
    if (b.hasAttribute('data-k')) { type(b.getAttribute('data-k')); return; }
    if (b.classList.contains('pmore')) { more = !more; drawPickers(); return; }
    if (b.classList.contains('pcat')) { cat = +b.getAttribute('data-c'); store('mad_reg_cat', String(cat)); }
    else if (b.classList.contains('preg')) { reg = b.getAttribute('data-c'); store('mad_reg_reg', reg); more = false; }
    else if (b.classList.contains('vt-btn')) { selectVehicleType(+b.getAttribute('data-id')); return; }
    else return;
    el('mcFb').className = 'mc-fb'; drawPickers(); drawPlate(); ask();
  });
  document.addEventListener('click', function (e) { if (e.target.closest && e.target.closest('#stLang')) setTimeout(words, 0); });
  // This screen has its own bottom bar (answer and Add), like the picture: the tabs come back with the back button.
  var screen = el('tab-register');
  function open() { document.body.classList.toggle('ad-open', screen.classList.contains('active')); }
  new MutationObserver(open).observe(screen, { attributes: true, attributeFilter: ['class'] });
  words();
})();
