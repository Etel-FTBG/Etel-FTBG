/* Etel-Madeya staff page: Fuel, deliveries, end of day and Reports (picture M8). Nothing is guessed: no tank
   reading = no liter number. Served liters use the type's tank size where none were typed, so they say "about".
   Uses API, escHtml, plateHtml, vehPic, showNotification, ICONS, loadStats. */
(function () {
  'use strict';
  var PAGE = 50, stats = null, rows = [], liters = null, shown = PAGE, seq = 0, busy = false;

  /* [English, Amharic]. Amharic is a draft until a native reader checks it. */
  var W = {
    title: ['Fuel', 'ነዳጅ'], reports: ['Reports', 'ሪፖርት'], delivery: ['New delivery', 'አዲስ ነዳጅ ገባ'], reading: ['Tank reading', 'የታንክ ልኬት'], deliveries: ['Deliveries', 'የገባ ነዳጅ'], print: ['Print the day summary', 'የቀኑን ማጠቃለያ አትም'],
    left: ['Left in the tank', 'በታንኩ የቀረ'], of: ['of {a} L at {b}', 'ከ{a} ሊ፣ በ{b}'], needs: ['Queue needs {a} L', 'ሰልፉ {a} ሊ ይፈልጋል'], short: ['Not enough: {a} L short', 'አይበቃም፦ {a} ሊ ይጎድላል'], out: ['No fuel left', 'ነዳጅ አልቋል'],
    noset: ['No tank reading yet', 'የታንክ ልኬት ገና አልገባም'], noset2: ['Record a delivery or a tank reading. No number is shown before that.', 'የገባ ነዳጅ ወይም የታንክ ልኬት ያስገቡ። ከዚያ በፊት ቁጥር አይታይም።'], unk: ['{a} waiting cars have no tank size and are not counted.', '{a} የሚጠብቁ መኪኖች የታንክ መጠን ስለሌላቸው አልተቆጠሩም።'],
    nodel: ['No deliveries recorded yet.', 'ገና የገባ ነዳጅ አልተመዘገበም።'], wasread: ['Tank reading', 'የታንክ ልኬት'], wasdel: ['Delivery', 'የገባ ነዳጅ'],
    end: ['End of the day', 'የቀኑ መዝጊያ'], endline: ['{a} cars served, {b} L (about). {c} cars are still waiting.', '{a} መኪኖች ቀድተዋል፣ {b} ሊ (ገደማ)። {c} መኪኖች እየጠበቁ ነው።'], close: ['Close the day', 'ቀኑን ዝጋ'],
    sure: ['Close the day for this station?', 'የዚህን ጣቢያ ቀን ይዝጉ?'], sure2: ['No more cars can be added or served today until an admin opens it again.', 'አስተዳዳሪ እስኪከፍት ድረስ ዛሬ መኪና መጨመርም ሆነ ነዳጅ መስጠት አይቻልም።'], yes: ['Yes, close the day', 'አዎ፣ ቀኑን ዝጋ'], cancel: ['Cancel', 'ተው'],
    closed: ['Day closed at {a}', 'ቀኑ በ{a} ተዘግቷል'], by: ['by {a}', 'የዘጋው {a}'], closed2: ['Ask an admin to open it again if this was a mistake.', 'በስህተት ከሆነ አስተዳዳሪ እንዲከፍት ይጠይቁ።'], see: ['See the day summary', 'የቀኑን ማጠቃለያ ይመልከቱ'], preview: ['Preview the summary', 'ማጠቃለያውን ቀድመው ይመልከቱ'],
    liters: ['Liters', 'ሊትር'], supplier: ['Supplier (optional)', 'አቅራቢ (አማራጭ)'], save: ['Save', 'አስቀምጥ'], need: ['Type the liters.', 'ሊትሩን ይጻፉ።'], saved: ['Saved', 'ተቀምጧል'], dayclosed: ['Day closed: {a} cars', 'ቀኑ ተዘግቷል፦ {a} መኪኖች'],
    served: ['cars served', 'የቀዱ መኪኖች'], about: ['liters (about)', 'ሊትር (ገደማ)'], avg: ['average L (about)', 'አማካይ ሊ (ገደማ)'], search: ['Search plate', 'ሰሌዳ ፈልግ'], match: ['Already served on this day: {a}', 'በዚህ ቀን ቀድቷል፦ {a}'],
    none: ['No cars served on this day.', 'በዚህ ቀን የቀዳ መኪና የለም።'], nomatch: ['No car matches.', 'የሚዛመድ መኪና የለም።'], more: ['Show more', 'ተጨማሪ አሳይ'], loading: ['Loading...', 'በመጫን ላይ...'], failed: ['Did not work. Try again.', 'አልተሳካም። እንደገና ይሞክሩ።'], noconn: ['No connection.', 'ግንኙነት የለም።']
  };
  function am() { try { return localStorage.getItem('etel_lang') === 'am'; } catch (e) { return false; } }
  function t(k, a, b, c) { return W[k][am() ? 1 : 0].split('{a}').join(a == null ? '' : a).split('{b}').join(b == null ? '' : b).split('{c}').join(c == null ? '' : c); }
  function h(k, a, b, c) { return escHtml(t(k, a, b, c)); }
  function el(id) { return document.getElementById(id); }
  function num(v) { return Number(v || 0).toLocaleString('en-US', { maximumFractionDigits: 1 }); }
  function pad(n) { return (n < 10 ? '0' : '') + n; }
  function today() { var d = new Date(); return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()); }   // the phone's own date, also after midnight
  function dayName(d) { return new Date(d + 'T00:00:00').toLocaleDateString(am() ? 'am-ET' : 'en-GB', { weekday: 'short', day: 'numeric', month: 'short' }); }
  function when(stamp) { var s = String(stamp || ''), time = s.slice(11, 16); return s.slice(0, 10) === today() ? time : dayName(s.slice(0, 10)) + ' ' + time; }
  function closed() { return !!(stats && stats.day && stats.day.closed); }

  /* Redraw only what changed: a button replaced under a finger loses the tap. */
  function put(n, html) { if (n._html !== html) { n.innerHTML = html; n._html = html; } }

  function drawTank() {
    var box = el('fuelCard'), f = stats && stats.fuel;
    if (!f) { put(box, '<p class="st-note">' + h('loading') + '</p>'); return; }
    if (!f.set) { put(box, '<div id="fcStatus"><b>' + h('noset') + '</b><p>' + h('noset2') + '</p></div>'); return; }
    var pct = f.available > 0 ? Math.max(0, Math.min(100, Math.round(f.remaining / f.available * 100))) : 0;
    var chip = f.status === 'out' ? ['bad', h('out')] : (f.status === 'short' ? ['bad', h('short', num(f.short_by))] : [f.status === 'low' ? 'warn' : 'ok', h('needs', num(f.queue_liters))]);
    put(box, '<div class="fu-tank"><div class="fu-glass ' + chip[0] + '" role="img" aria-label="' + pct + '%"><i style="height:' + pct + '%"></i><b>' + pct + '%</b></div><div id="fcStatus"><span>' + h('left') + '</span><strong>' + num(f.remaining) + ' L</strong>' +
      '<span>' + h('of', num(f.available), when(f.updated_at)) + '</span><span class="st-chip ' + chip[0] + '">' + chip[1] + '</span></div></div>' + (f.unknown ? '<p>' + h('unk', f.unknown) + '</p>' : ''));
  }

  function drawDay() {
    var box = el('dayCard'), d = stats && stats.day;
    if (!d) { box.hidden = true; return; }
    box.hidden = false;
    var link = '<a class="st-more-link fu-link" href="station-summary.php?date=' + encodeURIComponent(d.date) + '" target="_blank" rel="noopener">';
    if (d.closed) {
      put(box, '<b>' + h('closed', String(d.closed_at).slice(11, 16)) + '</b>' + (d.closed_by ? '<p>' + h('by', d.closed_by) + '</p>' : '') + '<p>' + h('closed2') + '</p>' + link + h('see') + '</a>');
      return;
    }
    var L = stats.liters || {};
    put(box, '<b>' + h('end') + '</b><p>' + h('endline', num(L.served), num(L.liters), num(L.queued)) + '</p><button type="button" class="st-btn soft" id="dayBtn">' + h('close') + '</button>' + link + h('preview') + '</a>');
  }

  function loadDeliveries() {
    return fetch(API + '&action=get_fuel_deliveries', { cache: 'no-store' }).then(function (r) { return r.json(); }).then(function (d) {
      if (!d.success) return;
      suppliers = d.suppliers || [];
      el('fcList').innerHTML = d.rows.length ? d.rows.map(function (r) {
        var del = r.kind === 'delivery';
        return '<div class="fu-row"><div class="st-grow"><b>' + escHtml(del ? (r.supplier || t('wasdel')) : t('wasread')) + '</b><small>' + escHtml(when(r.created_at)) + '</small></div><b class="' + (del ? 'fu-plus' : '') + '">' + (del ? '+' : '') + num(r.liters) + ' L</b></div>';
      }).join('') : '<p class="st-note">' + h('nodel') + '</p>';
    }).catch(function () { el('fcList').innerHTML = '<p class="st-note">' + h('noconn') + '</p>'; });
  }
  var suppliers = [];

  function toast(msg, bad) { showNotification((bad ? ICONS.error : ICONS.success) + ' ' + escHtml(msg), bad ? 'error' : 'success'); }
  function post(action, fields) {
    var fd = new FormData(); Object.keys(fields).forEach(function (k) { fd.append(k, fields[k]); });
    return fetch(API + '&action=' + action, { method: 'POST', body: fd }).then(function (r) { return r.json(); });
  }

  /* One window for a delivery, a tank reading and closing the day. send(form) returns the request, or null when a number is missing. */
  function sheet(label, inner, go, send, done) {
    var box = document.createElement('div'); box.className = 'st-sheet';
    box.innerHTML = '<form role="dialog" aria-modal="true" aria-label="' + escHtml(label) + '"><b class="fu-title">' + escHtml(label) + '</b>' + inner + '<p class="st-err" role="alert"></p>' +
      '<button type="submit" class="st-btn gold big">' + escHtml(go) + '</button><button type="button" class="st-btn soft st-cancel">' + h('cancel') + '</button></form>';
    function shut() { box.remove(); document.removeEventListener('keydown', esc); }
    function esc(e) { if (e.key === 'Escape') shut(); }
    box.querySelector('.st-cancel').onclick = shut;
    box.querySelector('form').onsubmit = function (e) {
      e.preventDefault();
      if (busy) return;
      var req = send(box), err = box.querySelector('.st-err');
      if (!req) { err.textContent = t('need'); return; }
      busy = true; box.querySelector('[type=submit]').disabled = true;
      req.then(function (d) {
        if (d && d.success) { shut(); done(d); loadStats(); loadDeliveries(); }
        else err.textContent = (d && d.message) || t('failed');
      }).catch(function () { err.textContent = t('noconn'); }).then(function () {
        busy = false; var b = box.querySelector('[type=submit]'); if (b) b.disabled = false;
      });
    };
    document.addEventListener('keydown', esc);
    document.body.appendChild(box);
    var first = box.querySelector('input') || box.querySelector('.st-cancel'); first.focus();
  }
  function field(id, label, type, more) { return '<label for="' + id + '">' + h(label) + '</label><input id="' + id + '" type="' + type + '" autocomplete="off" ' + more + '>'; }
  var NUMBER = 'inputmode="decimal" min="0" max="10000000" step="0.1"';

  function delivery() {
    sheet(t('delivery'), field('fcDelL', 'liters', 'number', NUMBER) + field('fcSup', 'supplier', 'text', 'list="fcSupList" maxlength="120"') +
      '<datalist id="fcSupList">' + suppliers.map(function (s) { return '<option value="' + escHtml(s) + '">'; }).join('') + '</datalist>', t('save'), function (box) {
      var l = parseFloat(box.querySelector('#fcDelL').value);
      return l > 0 ? post('add_fuel_delivery', { liters: l, supplier: box.querySelector('#fcSup').value.trim() }) : null;
    }, function () { toast(t('saved')); });
  }
  function reading() {
    sheet(t('reading'), field('fcInput', 'liters', 'number', NUMBER), t('save'), function (box) {
      var v = box.querySelector('#fcInput').value;
      return v !== '' && +v >= 0 ? post('set_fuel_available', { liters: v }) : null;
    }, function () { toast(t('saved')); });
  }
  function closeDay() {
    var L = (stats && stats.liters) || {};
    sheet(t('sure'), '<p>' + h('sure2') + '</p><p>' + h('endline', num(L.served), num(L.liters), num(L.queued)) + '</p>', t('yes'), function () { return post('close_day', {}); },
      function (d) { toast(t('dayclosed', d.served)); });
  }

  /* ---- Reports ---- */
  function drawReport() {
    var L = liters, q = el('reportSearch').value.replace(/[^0-9A-Za-z]/g, '').toUpperCase();
    var list = q ? rows.filter(function (r) { return String(r.plate_number).replace(/[^0-9A-Za-z]/g, '').toUpperCase().indexOf(q) >= 0; }) : rows;
    var k = el('reportLiters');
    k.hidden = !L;
    if (L) k.innerHTML = '<div><b>' + num(rows.length) + '</b><span>' + h('served') + '</span></div>' + (L.served ? '<div><b>' + num(L.liters) + '</b><span>' + h('about') + '</span></div><div><b>' + num(L.avg) + '</b><span>' + h('avg') + '</span></div>' : '');
    var types = L ? (L.by_type || []).filter(function (x) { return x.served; }) : [];
    el('reportByType').innerHTML = types.length ? '<div class="st-card fu-list">' + types.map(function (x) { return '<div class="fu-row">' + vehPic('', x.name, 30) + '<span class="st-grow">' + escHtml(x.name) + ' × ' + x.served + '</span><b>' + (x.liters > 0 ? num(x.liters) + ' L' : '') + '</b></div>'; }).join('') + '</div>' : '';
    var m = el('reportMatchAlert'); m.hidden = !(q && list.length); m.textContent = m.hidden ? '' : t('match', list.length);
    el('reportTableBody').innerHTML = list.length ? list.slice(0, shown).map(function (r) {
      var l = +r.fuel_amount_liters > 0 ? '<b>' + num(r.fuel_amount_liters) + ' L</b>' : '';
      return '<div class="fu-row">' + vehPic(r.vehicle_type_icon, r.vehicle_type_name, 30) + '<div class="st-grow">' + plateHtml(r.plate_number) + '<small>' + escHtml((r.served_time || '') + ' · ' + (r.vehicle_type_name || '') + (r.token ? ' · ' + r.token : '')) + '</small></div>' + l + '</div>';
    }).join('') : '<p class="st-note">' + h(q ? 'nomatch' : 'none') + '</p>';
    el('reportMore').innerHTML = list.length > shown ? '<button type="button" class="st-btn soft" id="reportMoreBtn">' + h('more') + '</button>' : '';
  }

  window.initReport = function () { el('reportDate').value = today(); el('reportDate').max = today(); };
  window.loadReport = function () {
    var date = el('reportDate').value || today(), mine = ++seq;
    el('reportPrint').href = 'station-summary.php?date=' + encodeURIComponent(date);
    rows = []; liters = null; shown = PAGE;
    el('reportTableBody').innerHTML = '<p class="st-note">' + h('loading') + '</p>';
    el('reportByType').innerHTML = ''; el('reportLiters').hidden = true;
    return fetch(API + '&action=get_report&date=' + encodeURIComponent(date), { cache: 'no-store' }).then(function (r) { return r.json(); }).then(function (d) {
      if (mine !== seq) return;
      if (!d.success) throw new Error('bad answer');
      rows = d.report || []; liters = d.liters || null; drawReport();
    }).catch(function () { if (mine === seq) el('reportTableBody').innerHTML = '<p class="st-note">' + h('failed') + '</p>'; });
  };

  function words() {
    Array.prototype.forEach.call(document.querySelectorAll('[data-fw]'), function (n) { n.textContent = t(n.getAttribute('data-fw')); });
    el('reportSearch').placeholder = t('search'); el('reportSearch').setAttribute('aria-label', t('search'));
    el('fuDate').textContent = dayName(today());
  }

  window.MadFuel = {
    stats: function (s) {
      stats = s; drawTank(); drawDay();
      el('fuDel').disabled = el('fuRead').disabled = false;
      if (el('tab-fuel').classList.contains('active')) loadDeliveries();
    }
  };

  el('fuDel').onclick = delivery;
  el('fuRead').onclick = reading;
  el('reportDate').onchange = function () { loadReport(); };
  el('reportSearch').oninput = function () { shown = PAGE; drawReport(); };
  document.addEventListener('click', function (e) {
    if (!e.target.closest) return;
    if (e.target.closest('#dayBtn')) closeDay();
    else if (e.target.closest('#reportMoreBtn')) { shown += PAGE; drawReport(); }
    else if (e.target.closest('#stLang')) setTimeout(function () { words(); drawTank(); drawDay(); loadDeliveries(); if (liters) drawReport(); }, 0);
  });
  words();
  drawTank();
})();
