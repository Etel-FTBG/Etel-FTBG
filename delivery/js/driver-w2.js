/* ETEL Driver W2: Vehicle and Fuel (DW5, DW6, DW10). Additive; same server actions, the window of js/driver-w0.js.
   Vehicle types are the server's list. A change waits for Etel's check, and the screen says so. Amharic is a draft. */
(function () {
  'use strict';
  if (window.__etelDriverW2) return; window.__etelDriverW2 = true;
  var NAMES = { bajaj: 'Bajaj', qute: 'Qute', car: 'Car', moto: 'Moto', motorcycle: 'Moto', ev_car: 'EV Car', minibus: 'Minibus' };
  var PICS = ['bajaj', 'qute', 'car', 'moto', 'ev_car', 'minibus'];
  var T = { en: { back: 'Back', vT: 'Vehicle', type: 'Type', make: 'Make and model', color: 'Colour', year: 'Year', plate: 'Plate number', safe: 'Your licence is safe', safe2: 'Only the vehicle changes here.', save: 'Save vehicle', saving: 'Saving...', saved: 'Saved.', sent: 'Sent. Etel will check it before it changes.', needp: 'Write the plate number.', fail: 'Could not save. Check your signal and try again.',
      wait: 'Waiting for Etel to check your change', waits: '{v}, plate {p}. You cannot send another one until it is checked.', rej: 'Your last change was not accepted', load: 'Loading...', lerr: 'Could not load. Check your signal.', retry: 'Try again',
      fT: 'Add fuel', fS: 'See what each km really costs you.', lit: 'Liters', paid: 'You paid (ETB)', odo: 'Km on the dashboard (you can skip this)', fsave: 'Save fuel', nl: 'Write how many liters you bought.', nc: 'Write how much you paid.', fsaved: 'Fuel saved.', cost: 'Your cost: ETB {n} for each km', from: 'From the km you wrote at your fill-ups.', est: 'Write the dashboard km two times to see your real cost for each km.' },
    am: { back: 'ተመለስ', vT: 'ተሽከርካሪ', type: 'ዓይነት', make: 'አምራችና ሞዴል', color: 'ቀለም', year: 'ዓመት', plate: 'የሰሌዳ ቁጥር', safe: 'መንጃ ፈቃድዎ አይነካም', safe2: 'እዚህ የሚቀየረው ተሽከርካሪው ብቻ ነው።', save: 'ተሽከርካሪውን አስቀምጥ', saving: 'በማስቀመጥ ላይ...', saved: 'ተቀምጧል።', sent: 'ተልኳል። ከመቀየሩ በፊት ኢቴል ያረጋግጣል።', needp: 'የሰሌዳ ቁጥሩን ይጻፉ።', fail: 'ማስቀመጥ አልተቻለም። መስመርዎን ፈትሸው እንደገና ይሞክሩ።',
      wait: 'ኢቴል ለውጥዎን እስኪያረጋግጥ በመጠበቅ ላይ', waits: '{v}፣ ሰሌዳ {p}። እስኪረጋገጥ ሌላ መላክ አይችሉም።', rej: 'የመጨረሻው ለውጥዎ አልተቀበለም', load: 'በመጫን ላይ...', lerr: 'መጫን አልተቻለም። መስመርዎን ይፈትሹ።', retry: 'እንደገና ሞክር',
      fT: 'ነዳጅ ይጨምሩ', fS: 'እያንዳንዱ ኪሜ በትክክል ምን ያህል እንደሚያስወጣዎ ይወቁ።', lit: 'ሊትር', paid: 'የከፈሉት (ETB)', odo: 'በዳሽቦርዱ ያለው ኪሜ (መዝለል ይችላሉ)', fsave: 'ነዳጁን አስቀምጥ', nl: 'ስንት ሊትር እንደገዙ ይጻፉ።', nc: 'ስንት እንደከፈሉ ይጻፉ።', fsaved: 'ነዳጁ ተቀምጧል።', cost: 'ወጪዎ፦ ለእያንዳንዱ ኪሜ ETB {n}', from: 'ነዳጅ ሲሞሉ ከጻፉት ኪሜ የተሰላ።', est: 'ለእያንዳንዱ ኪሜ እውነተኛ ወጪዎን ለማየት የዳሽቦርዱን ኪሜ ሁለት ጊዜ ይጻፉ።' } };
  function W() { return window.EtelDriverW0; }
  function lang() { try { return localStorage.getItem('etel_lang') === 'am' ? 'am' : 'en'; } catch (e) { return 'en'; } }
  function tx(k, o) { var v = (T[lang()] || T.en)[k]; if (v == null) v = T.en[k]; for (var x in (o || {})) v = v.split('{' + x + '}').join(o[x]); return v; }
  function esc(s) { return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'); }
  function ic(n) { return '<svg class="w0-ic" aria-hidden="true"><use href="../img/etel-icons.svg#i-' + n + '"/></svg>'; }
  function api(action, data) {
    var tk = '', body = { action: action }; for (var k in (data || {})) body[k] = data[k];
    try { tk = (window.Auth && Auth.getToken) ? Auth.getToken() : localStorage.getItem('etel_token'); } catch (e) { /* signed out */ }
    return fetch((window.ETEL && ETEL.api) || '/delivery/api/boot.php', { method: 'POST', headers: { 'Content-Type': 'application/json', 'Authorization': 'Bearer ' + tk }, body: JSON.stringify(body) })
      .then(function (r) { return r.json(); }).then(function (j) { if (!j || !j.success) { var e = new Error((j && j.message) || ''); e.said = (j && j.message) || ''; throw e; } return j.data || {}; });
  }
  function note(kind, icon, a, b) { return '<div class="w0-note ' + kind + '">' + ic(icon) + '<div><b>' + esc(a) + '</b>' + esc(b) + '</div></div>'; }
  function name(t) { return NAMES[t] || (t ? t.charAt(0).toUpperCase() + t.slice(1).replace(/_/g, ' ') : ''); }
  function field(id, label, value, extra) { return '<div><label class="w0-label" for="' + id + '">' + esc(label) + '</label><input id="' + id + '" class="w1d-in" value="' + esc(value) + '" ' + (extra || '') + '></div>'; }
  function say(el, s, bad) { var m = el.querySelector('.w0-help'); if (!m) return; m.textContent = s; m.className = 'w0-help' + (bad ? ' bad' : ' good'); if (s) m.scrollIntoView({ block: 'nearest' }); }

  /* ---------- Vehicle ---------- */
  function vehicle() {
    if (!W()) return;
    W().open('vehicle', tx('vT'), '', '<div class="w1d-wrap" id="w1d-veh"><p class="w0-none">' + esc(tx('load')) + '</p></div>');
    var box = W().box(), x = box.querySelector('.w0-x'); x.innerHTML = ic('left'); x.setAttribute('aria-label', tx('back'));
    var el = box.querySelector('#w1d-veh'), chosen = '', pending = null;
    function form(types, d, req) {
      chosen = String(d.vehicle_type || 'bajaj').toLowerCase();
      pending = req && req.status === 'pending' ? req : null;
      var tiles = types.map(function (t) {
        var k = String(t).toLowerCase(), pic = k === 'motorcycle' ? 'moto' : k;
        return '<button type="button" class="w1d-type" role="radio" aria-checked="' + (k === chosen) + '" data-t="' + esc(k) + '">' + (PICS.indexOf(pic) >= 0 ? '<img src="../img/vehicles/' + pic + '.png" alt="">' : ic('car')) + '<span>' + esc(name(k)) + '</span></button>';
      }).join('');
      el.innerHTML = (pending ? note('warn', 'clock', tx('wait'), tx('waits', { v: name(String(pending.requested_vehicle_type || '').toLowerCase()), p: pending.requested_vehicle_plate || '' })) : '') +
        (req && req.status === 'rejected' ? note('bad', 'alert', tx('rej'), req.reject_reason || '') : '') +
        '<p class="w0-label">' + esc(tx('type')) + '</p><div class="w1d-types" role="radiogroup">' + tiles + '</div>' + field('w1d-make', tx('make'), d.vehicle_make || '', 'maxlength="100"') +
        '<div class="w1d-two">' + field('w1d-color', tx('color'), d.vehicle_color || '', 'maxlength="50"') + field('w1d-year', tx('year'), Number(d.vehicle_year) ? d.vehicle_year : '', 'maxlength="4" inputmode="numeric"') + '</div>' +
        field('w1d-plate', tx('plate'), d.vehicle_plate || '', 'maxlength="50" autocapitalize="characters"') + note('info', 'shield', tx('safe'), tx('safe2')) + '<p class="w0-help" role="status"></p>' +
        '<button type="button" class="w0-btn gold" data-save="1"' + (pending ? ' disabled' : '') + '>' + esc(tx('save')) + '</button>';
    }
    function load() {
      el.innerHTML = '<p class="w0-none">' + esc(tx('load')) + '</p>';
      Promise.all([api('ride_get_vehicle_types'), api('driver_get_profile'), api('driver_get_pending_vehicle_change').catch(function () { return {}; })]).then(function (a) {
        if (!el.isConnected) return;
        var d = (a[1] && a[1].driver) || (window.DRV && DRV.driverProfile) || {}, types = a[0].vehicle_types && a[0].vehicle_types.length ? a[0].vehicle_types : [d.vehicle_type || 'bajaj'];
        form(types, d, a[2].request);
      }, function () { if (el.isConnected) el.innerHTML = '<p class="w0-none">' + esc(tx('lerr')) + '</p><button type="button" class="w0-btn gold" data-retry="1">' + esc(tx('retry')) + '</button>'; });
    }
    el.addEventListener('click', function (e) {
      var b = e.target.closest('button'); if (!b) return;
      if (b.hasAttribute('data-retry')) load();
      else if (b.hasAttribute('data-t')) { chosen = b.getAttribute('data-t'); [].forEach.call(el.querySelectorAll('[data-t]'), function (c) { c.setAttribute('aria-checked', String(c === b)); }); }
      else if (b.hasAttribute('data-save')) {
        var v = function (id) { return el.querySelector('#' + id).value.trim(); }, plate = v('w1d-plate');
        if (!plate) { say(el, tx('needp'), true); return; }
        b.disabled = true; b.textContent = tx('saving');
        api('driver_update_profile', { vehicle_type: chosen, vehicle_make: v('w1d-make'), vehicle_color: v('w1d-color'), vehicle_year: v('w1d-year'), vehicle_plate: plate.toUpperCase() }).then(function () {
          api('driver_get_pending_vehicle_change').catch(function () { return {}; }).then(function (p) {
            var waits = p.request && p.request.status === 'pending';
            b.textContent = tx('save'); b.disabled = !!waits; say(el, tx(waits ? 'sent' : 'saved'));
            api('driver_get_profile').then(function (d) { if (window.DRV && d.driver) DRV.driverProfile = d.driver; }, function () { /* next refresh */ });
          });
        }, function (err) { b.disabled = false; b.textContent = tx('save'); say(el, err.said || tx('fail'), true); });
      }
    });
    load();
  }

  /* ---------- Fuel ---------- */
  function fuel() {
    if (!W()) return;
    W().open('fuel', tx('fT'), tx('fS'), '<div class="w1d-wrap" id="w1d-fuel"><div class="w1d-two">' + field('w1d-lit', tx('lit'), '', 'type="number" min="0" step="0.1" inputmode="decimal"') + field('w1d-paid', tx('paid'), '', 'type="number" min="0" step="0.01" inputmode="decimal"') + '</div>' +
      field('w1d-odo', tx('odo'), '', 'type="number" min="0" step="1" inputmode="numeric"') + '<div id="w1d-cost"></div><p class="w0-help" role="status"></p><button type="button" class="w0-btn gold" data-fsave="1">' + esc(tx('fsave')) + '</button></div>');
    var el = W().box().querySelector('#w1d-fuel');
    function cost() {
      api('driver_get_fuel_summary', { period: 'month' }).then(function (d) {
        var c = el.querySelector('#w1d-cost'); if (!c) return;
        c.innerHTML = d.using_real_rate && d.real_cost_per_km != null ? note('good', 'check', tx('cost', { n: Number(d.real_cost_per_km).toFixed(2) }), tx('from')) : '<p class="w0-help">' + esc(tx('est')) + '</p>';
      }, function () { /* the form still works without the number */ });
    }
    el.addEventListener('click', function (e) {
      var b = e.target.closest('[data-fsave]'); if (!b) return;
      var n = function (id) { return parseFloat(el.querySelector('#' + id).value); }, lit = n('w1d-lit'), paid = n('w1d-paid'), odo = n('w1d-odo');
      if (!(lit > 0)) { say(el, tx('nl'), true); return; }
      if (!(paid > 0)) { say(el, tx('nc'), true); return; }
      b.disabled = true; b.textContent = tx('saving');
      api('driver_add_fuel_log', { liters: lit, cost_etb: paid, odometer_km: isFinite(odo) ? odo : null }).then(function () {
        b.disabled = false; b.textContent = tx('fsave'); ['w1d-lit', 'w1d-paid', 'w1d-odo'].forEach(function (id) { el.querySelector('#' + id).value = ''; }); say(el, tx('fsaved')); cost();
        try { if (window.loadFuelLogs) loadFuelLogs(); if (window.loadDriverKpiSummary) loadDriverKpiSummary((window.DRV && DRV._kpiPeriod) || 'today'); } catch (er) { /* the Money page refreshes itself */ }
      }, function (err) { b.disabled = false; b.textContent = tx('fsave'); say(el, err.said || tx('fail'), true); });
    });
    cost();
  }

  var took = false;
  function take() {
    if (took || !window.closeAnnouncements || typeof window.openVehicleInfoEdit !== 'function' || typeof window.openFuelLogForm !== 'function') return;
    took = true; clearInterval(iv);
    window.openVehicleInfoEdit = vehicle; window.openFuelLogForm = fuel;
  }
  var iv = setInterval(take, 300);
  window.addEventListener('etel:bundle-ready', function () { setTimeout(take, 0); });
  take();
})();
