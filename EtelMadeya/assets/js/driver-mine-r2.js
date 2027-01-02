/* Etel-Madeya "My cars" (picture M5): one clear answer for each saved car, add a car, and the fuel history. Needs EtelID.
   No data = no number: liters are shown only when the station wrote them down. */
(function () {
  'use strict';
  var seq = 0, types = [], cars = [], max = 5, one = 0, formOpen = false;

  /* [English, Amharic]. Amharic is a draft until a native reader checks it. */
  var W = {
    title: ['My cars', 'መኪኖቼ'], add: ['Add a car', 'መኪና ጨምር'], loading: ['Loading...', 'በመጫን ላይ...'], failed: ['Could not load. Check your connection.', 'መጫን አልተቻለም። ግንኙነትዎን ያረጋግጡ።'], retry: ['Try again', 'እንደገና ይሞክሩ'],
    empty: ['Save your car to see your turn and your fuel history.', 'ተራዎን እና የነዳጅ ታሪክዎን ለማየት መኪናዎን ያስቀምጡ።'], full: ['You saved 5 cars. Remove one to add another.', '5 መኪና አስቀምጠዋል። ሌላ ለመጨመር አንዱን ያስወግዱ።'],
    inq: ['In queue', 'ወረፋ ላይ'], can: ['Can fuel', 'መቅዳት ይችላል'], tomorrow: ['Tomorrow', 'ነገ'], indays: ['In {n} days', 'በ{n} ቀን'], vip: ['VIP list', 'ቪአይፒ ዝርዝር'], waiting: ['Waiting list', 'መጠባበቂያ ዝርዝር'],
    at: ['at {n}', '{n}'], myturn: ['My turn', 'ተራዬ'], last: ['Last fuel: {n}', 'መጨረሻ የቀዳው፦ {n}'], never: ['No fuel recorded yet', 'እስካሁን የቀዳ የለም'], again: ['Can fuel again on {n}', 'እንደገና የሚቀዳው {n}'],
    history: ['History', 'ታሪክ'], remove: ['Remove', 'አስወግድ'], confirm: ['Remove this car from your account? The station records stay.', 'ይህን መኪና ከመለያዎ ያስወግዱ? የጣቢያው መዝገብ ይቆያል።'],
    month: ['This month', 'በዚህ ወር'], fills: ['fills', 'ጊዜ ቀድተዋል'], fuel: ['fuel', 'ነዳጅ'], kcars: ['cars', 'መኪናዎች'], fhist: ['Fuel history', 'የነዳጅ ታሪክ'], onecar: ['One car only.', 'የአንድ መኪና ብቻ።'], showall: ['Show all', 'ሁሉንም አሳይ'], nohist: ['No fuel has been recorded yet.', 'እስካሁን የተመዘገበ ነዳጅ የለም።'],
    cat: ['Plate color', 'የሰሌዳ ቀለም'], reg: ['Region', 'ክልል'], num: ['Plate number', 'የሰሌዳ ቁጥር'], type: ['Vehicle type', 'የተሽከርካሪ ዓይነት'], choose: ['Choose vehicle type', 'የተሽከርካሪ ዓይነት ይምረጡ'], nick: ['Name for this car (optional)', 'የመኪናው ስም (አማራጭ)'],
    save: ['Save car', 'መኪናውን አስቀምጥ'], cancel: ['Cancel', 'ተው'], needplate: ['Choose the plate color and region, and type the number.', 'የሰሌዳ ቀለምና ክልል ይምረጡ፣ ቁጥሩንም ይጻፉ።'], needtype: ['Choose the vehicle type.', 'የተሽከርካሪ ዓይነት ይምረጡ።'], noconn: ['No connection. Try again.', 'ግንኙነት የለም። እንደገና ይሞክሩ።'], saved: ['Car saved', 'መኪናው ተቀምጧል']
  };
  function text(k, n, am) { return W[k][am ? 1 : 0].split('{n}').join(n == null ? '' : n); }
  function tr(k, n) { var en = text(k, n, false), am = text(k, n, true); return '<span data-t="' + escHtml(en) + '|' + escHtml(am) + '">' + escHtml(currentLang === 'am' ? am : en) + '</span>'; }
  function el(id) { return document.getElementById(id); }
  function svg(d) { return '<svg viewBox="0 0 24 24" aria-hidden="true">' + d + '</svg>'; }
  function day(d) { return d ? new Date(String(d).slice(0, 10) + 'T00:00:00').toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short' }) : ''; }
  function liters(l) { return l == null ? '' : Number(l).toLocaleString('en-US', { maximumFractionDigits: 1 }) + ' L'; }
  function api(action, params, post) {
    var opt = { cache: 'no-store' }, url = API + '&action=' + action;
    if (post) { var fd = new FormData(); Object.keys(params).forEach(function (k) { fd.append(k, params[k]); }); opt = { method: 'POST', body: fd }; }
    else if (params) url += '&' + Object.keys(params).map(function (k) { return k + '=' + encodeURIComponent(params[k]); }).join('&');
    return fetch(url, opt).then(function (r) { return r.json(); });
  }

  window.initMinePage = function () {
    var root = el('mineRoot'); if (!root) return;
    var mine = ++seq;
    root.innerHTML = '<p class="t-note">' + tr('loading') + '</p>';
    api('driver_my_vehicles').then(function (d) {
      if (mine !== seq || !el('mineRoot')) return;
      if (d && d.code === 'NOT_SIGNED_IN') { el('mineRoot').innerHTML = window.madLockCard ? madLockCard() : ''; return; }
      if (!d || !d.success) throw new Error('bad answer');
      cars = d.vehicles || []; max = d.max; one = 0; formOpen = !cars.length; render();
    }).catch(function () {
      if (mine !== seq || !el('mineRoot')) return;
      el('mineRoot').innerHTML = '<div class="m-card t-note"><p>' + tr('failed') + '</p><button type="button" class="m-btn soft" id="mineRetry">' + tr('retry') + '</button></div>';
      el('mineRetry').onclick = window.initMinePage;
    });
  };

  function card(v) {
    var s = v.status || {}, q = v.now;
    var chip = q ? '<span class="chip go">' + tr('inq') + '</span>' : s.can_fuel_now ? '<span class="chip ok">' + tr('can') + '</span>' : '<span class="chip bl">' + (s.days_left === 1 ? tr('tomorrow') : tr('indays', s.days_left)) + '</span>';
    var body = '', actions = '';
    if (q) {
      var where = q.queue_type === 'normal' ? '<b class="mine-place">' + madOrdinal(q.position) + '</b> ' : '<b class="mine-place">' + tr(q.queue_type === 'vip' ? 'vip' : 'waiting') + '</b> ';
      body = '<div class="mine-now">' + where + '<span>' + tr('at', q.station) + '</span></div>';
      actions = '<button type="button" class="btn btn-primary">' + tr('myturn') + '</button>';
    } else if (s.can_fuel_now) {
      body = '<div class="mine-line">' + (s.last ? tr('last', day(s.last.date) + (s.last.liters != null ? ', ' + liters(s.last.liters) : '')) : tr('never')) + '</div>';
    } else {
      body = '<div class="mine-line">' + tr('again', day(s.next_date)) + '</div><span class="mine-bar"><i style="width:' + Math.round((s.progress || 0) * 100) + '%"></i></span>';
    }
    return '<div class="m-card mine-card" data-id="' + (+v.id) + '"><div class="t-row">' + vehPic(v.icon, v.type_name, 46) + '<div class="m-grow"><b class="mine-name">' + escHtml(v.nickname || (currentLang === 'am' && v.type_name_am ? v.type_name_am : v.type_name)) + '</b>' + plateHtml(v.plate_number) + '</div>' + chip + '</div>' +
      '<div class="mine-body">' + body + '</div><div class="mine-actions">' + actions + '<button type="button" class="mine-link mine-hbtn">' + tr('history') + '</button><button type="button" class="mine-link mine-del">' + tr('remove') + '</button></div></div>';
  }

  function form() {
    return '<form class="m-card mine-add" id="mineForm"' + (formOpen ? '' : ' hidden') + '><div class="mine-draw" id="minePreview"></div>' +
      '<label>' + tr('cat') + '</label><div id="mineCats" class="pcats"></div><label>' + tr('reg') + '</label><div id="mineRegs" class="pregs"></div>' +
      '<label for="minePlate">' + tr('num') + '</label><input type="text" id="minePlate" class="form-control" placeholder="06369" inputmode="numeric" maxlength="8">' +
      '<label for="mineType">' + tr('type') + '</label><select id="mineType" class="form-control"></select>' +
      '<label for="mineNick">' + tr('nick') + '</label><input type="text" id="mineNick" class="form-control" maxlength="40">' +
      '<div id="mineErr" class="mine-err" role="alert"></div><button type="submit" class="btn btn-primary btn-block">' + tr('save') + '</button>' +
      (cars.length ? '<button type="button" class="m-btn soft" id="mineCancel">' + tr('cancel') + '</button>' : '') + '</form>';
  }

  function render() {
    var root = el('mineRoot'); if (!root) return;
    document.body.classList.add('m-mine');
    root.innerHTML = '<div class="mine-top"><img src="assets/img/etel-madeya-badge.webp" width="640" height="640" alt=""><h1>' + tr('title') + '</h1>' +
      (cars.length && cars.length < max ? '<button type="button" id="mineAddBtn" class="mine-plus" aria-label="' + W.add[0] + '" aria-expanded="' + formOpen + '">' + svg('<path d="M12 5v14M5 12h14"/>') + '</button>' : '') + '</div>' +
      (cars.length ? '' : '<p class="t-note">' + tr('empty') + '</p>') + (cars.length < max ? form() : '') +
      '<div class="mine-grid">' + cars.map(card).join('') + '</div>' + (cars.length >= max ? '<p class="t-note">' + tr('full') + '</p>' : '') +
      (cars.length ? '<div id="mineMonth"></div><h2 class="mine-h2">' + tr('fhist') + '</h2><div id="mineHist"></div>' : '');
    Array.prototype.forEach.call(root.querySelectorAll('.mine-card'), function (box) {
      var id = +box.getAttribute('data-id'), v = cars.filter(function (x) { return +x.id === id; })[0];
      var go = box.querySelector('.btn-primary'); if (go) go.onclick = function () { navigate('check'); window.checkPlateNow(v.plate_number); };
      box.querySelector('.mine-hbtn').onclick = function () { one = id; history(); el('mineHist').scrollIntoView({ block: 'start' }); };
      box.querySelector('.mine-del').onclick = function () {
        if (!confirm(text('confirm', '', currentLang === 'am'))) return;
        api('driver_remove_vehicle', { id: id }, true).then(window.initMinePage).catch(function () { if (window.showNotification) showNotification(text('noconn', '', currentLang === 'am'), 'error'); });
      };
    });
    if (el('mineAddBtn')) el('mineAddBtn').onclick = function () { formOpen = !formOpen; el('mineForm').hidden = !formOpen; this.setAttribute('aria-expanded', formOpen); };
    if (el('mineForm')) wireForm();
    if (cars.length) { one = 0; history(); }
  }

  function wireForm() {
    var num = el('minePlate'), sel = el('mineType');
    function draw() {
      var c = window.plateCatSelected ? plateCatSelected('mineCats') : '', r = window.plateRegSelected ? plateRegSelected('mineRegs') : '', d = num.value.replace(/\D+/g, '');
      el('minePreview').innerHTML = c && r && d ? plateHtml(plateBuild(c, r, d)) : '';
    }
    plateCatButtons('mineCats', 'mad_mine_cat', draw); plateRegButtons('mineRegs', 'mad_mine_reg', draw); plateNumeric(num, draw);
    function fill() { sel.innerHTML = '<option value="">' + escHtml(text('choose', '', currentLang === 'am')) + '</option>' + types.map(function (t) { return '<option value="' + (+t.id) + '">' + escHtml(currentLang === 'am' && t.name_am ? t.name_am : t.name) + '</option>'; }).join(''); }
    if (types.length) fill(); else api('get_vehicle_types').then(function (d) { types = (d && d.types) || []; fill(); }).catch(function () { el('mineErr').innerHTML = tr('noconn'); });
    if (el('mineCancel')) el('mineCancel').onclick = function () { formOpen = false; el('mineForm').hidden = true; };
    el('mineForm').onsubmit = function (e) {
      e.preventDefault();
      var err = el('mineErr'), c = plateCatSelected('mineCats'), r = plateRegSelected('mineRegs'), d = num.value.replace(/\D+/g, '');
      err.textContent = '';
      if (!c || !r || !d) { err.innerHTML = tr('needplate'); return; }
      if (!sel.value) { err.innerHTML = tr('needtype'); return; }
      api('driver_add_vehicle', { plate_number: plateBuild(c, r, d), vehicle_type_id: sel.value, nickname: el('mineNick').value }, true).then(function (res) {
        if (res && res.success) { window.initMinePage(); if (window.showNotification) showNotification(text('saved', '', currentLang === 'am')); }
        else err.textContent = (res && res.message) || '';
      }).catch(function () { err.innerHTML = tr('noconn'); });
    };
  }

  function history() {
    var mine = seq;
    api('driver_fuel_history', one ? { id: one } : null).then(function (d) {
      if (mine !== seq || !el('mineHist')) return;
      if (!d || !d.success) throw new Error('bad answer');
      var m = d.month || {};
      if (!one) el('mineMonth').innerHTML = m.fills ? '<div class="m-card"><b>' + tr('month') + '</b><div class="o-kpis"><div><b>' + (+m.fills) + '</b><span>' + tr('fills') + '</span></div>' +
        (m.liters != null ? '<div><b>' + liters(m.liters) + '</b><span>' + tr('fuel') + '</span></div>' : '') + '<div><b>' + (+m.cars) + '</b><span>' + tr('kcars') + '</span></div></div></div>' : '';
      el('mineHist').innerHTML = (one ? '<p class="mine-one">' + tr('onecar') + ' <button type="button" class="mine-link" id="mineShowAll">' + tr('showall') + '</button></p>' : '') +
        (d.history.length ? '<div class="m-card mine-rows">' + d.history.map(function (h) {
          return '<div class="mine-row"><div class="m-grow"><b>' + escHtml(day(h.report_date)) + '</b><small>' + escHtml(h.station_name) + '</small></div>' + plateHtml(h.plate_number) + (h.liters != null ? '<b class="mine-l">' + liters(h.liters) + '</b>' : '') + '</div>';
        }).join('') + '</div>' : '<p class="t-note">' + tr('nohist') + '</p>');
      if (el('mineShowAll')) el('mineShowAll').onclick = function () { one = 0; history(); };
    }).catch(function () { if (mine === seq && el('mineHist')) el('mineHist').innerHTML = '<p class="t-note">' + tr('failed') + '</p>'; });
  }
})();
