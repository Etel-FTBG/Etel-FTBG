/* Etel-Madeya staff page: Now and Queue (picture M6). Big buttons, few taps, a clear answer.
   Giving fuel and "Not here" need a second tap, so one wrong touch changes nothing.
   Uses API, vehicleTypes, escHtml, plateHtml, vehPic, mcSwitchTab, showNotification and showLoginScreen of the page. */
(function () {
  'use strict';
  var PAGE = 50, seq = 0, lists = null, stats = null, at = '', offline = false, busy = false, armed = null, armTimer = null;
  var seg = 'normal', query = '', type = 0, shown = PAGE, open = 0;

  /* [English, Amharic]. Amharic is a draft until a native reader checks it. */
  var W = {
    now: ['Now', 'አሁን'], queue: ['Queue', 'ሰልፍ'], fuel: ['Fuel', 'ነዳጅ'], report: ['Reports', 'ሪፖርት'],
    next: ['Next car', 'ቀጣይ መኪና'], waited: ['waiting {n}', 'የጠበቀው {n}'], about: ['about {n} L', 'ገደማ {n} ሊ'],
    give: ['Fuel given', 'ነዳጅ ተሰጥቷል'], nothere: ['Not here', 'አልመጣም'], other: ['Other liters', 'ሌላ ሊትር'], again: ['Tap again to confirm', 'ለማረጋገጥ እንደገና ይንኩ'],
    waiting: ['waiting', 'እየጠበቁ'], served: ['served', 'የቀዱ'], left: ['liters left', 'ሊትር ቀርቷል'], after: ['After this car', 'ከዚህ በኋላ'], all: ['See all', 'ሁሉንም ይመልከቱ'],
    add: ['Add a car', 'መኪና ጨምር'], empty: ['No cars waiting.', 'የሚጠብቅ መኪና የለም።'], vipn: ['VIP list: {n}', 'ቪአይፒ ዝርዝር፦ {n}'],
    open: ['Open', 'ክፍት'], closed: ['Day closed', 'ቀኑ ተዘግቷል'], closed2: ['No more cars today. An admin can open the day again.', 'ዛሬ ተጨማሪ መኪና የለም። አስተዳዳሪ ቀኑን መልሶ መክፈት ይችላል።'],
    normal: ['Normal', 'መደበኛ'], vip: ['VIP', 'ቪአይፒ'], wlist: ['Waiting list', 'መጠባበቂያ'], search: ['Search plate', 'ሰሌዳ ፈልግ'], types: ['All types', 'ሁሉም ዓይነቶች'],
    none: ['No cars in this list.', 'በዚህ ዝርዝር መኪና የለም።'], nomatch: ['No car matches.', 'የሚዛመድ መኪና የለም።'], more: ['Show more', 'ተጨማሪ አሳይ'], tovip: ['VIP', 'ቪአይፒ'], remove: ['Remove', 'አስወግድ'], addvip: ['Add a VIP car', 'ቪአይፒ መኪና ጨምር'],
    removeq: ['Remove {n} from the queue? The car loses its place.', '{n} ከሰልፉ ይወገድ? መኪናው ቦታውን ያጣል።'],
    liters: ['Liters given', 'የተሰጠ ሊትር'], save: ['Save: fuel given', 'አስቀምጥ፦ ነዳጅ ተሰጥቷል'], cancel: ['Cancel', 'ተው'], need: ['Type the liters.', 'ሊትሩን ይጻፉ።'],
    done: ['Fuel given: {n}', 'ነዳጅ ተሰጥቷል፦ {n}'], moved: ['Moved to the waiting list: {n}', 'ወደ መጠባበቂያ ተዛውሯል፦ {n}'], viped: ['Moved to VIP: {n}', 'ወደ ቪአይፒ ተዛውሯል፦ {n}'], removed: ['Removed: {n}', 'ተወግዷል፦ {n}'],
    loading: ['Loading...', 'በመጫን ላይ...'], failed: ['Did not work. Try again.', 'አልተሳካም። እንደገና ይሞክሩ።'], offline: ['No connection. This is from {n}. Buttons are off.', 'ግንኙነት የለም። ይህ የ{n} መረጃ ነው። ቁልፎቹ አይሠሩም።'], noconn: ['No connection.', 'ግንኙነት የለም።']
  };
  function am() { try { return localStorage.getItem('etel_lang') === 'am'; } catch (e) { return false; } }
  function t(k, n) { return W[k][am() ? 1 : 0].split('{n}').join(n == null ? '' : n); }
  function h(k, n) { return escHtml(t(k, n)); }
  function el(id) { return document.getElementById(id); }
  function svg(d) { return '<svg viewBox="0 0 24 24" aria-hidden="true">' + d + '</svg>'; }
  var TICK = '<path d="m4 12 5 5L20 6"/>', PLUS = '<path d="M12 5v14M5 12h14"/>';
  function dur(m) { m = +m || 0; return m < 60 ? m + ' min' : Math.floor(m / 60) + ' h ' + (m % 60); }
  function name(v) { return am() && v.vehicle_type_name_am ? v.vehicle_type_name_am : v.vehicle_type_name; }
  function plain(p) { return String(p || '').replace(/^([1-5])-/, '$1 ').replace(/-/g, ' '); }
  function off() { return busy || offline ? ' disabled' : ''; }
  function act(a, v, cls, label) {
    var on = armed && armed.a === a && armed.id === +v.id;
    return '<button type="button" class="st-btn ' + cls + (on ? ' armed' : '') + '" data-a="' + a + '" data-id="' + (+v.id) + '"' + off() + '>' + (on ? h('again') : label) + '</button>';
  }

  /* Redraw only what changed: a button replaced under a finger loses the tap. */
  function put(n, html) { if (n._html !== html) { n.innerHTML = html; n._html = html; } }

  function find(id) {
    var all = lists ? lists.normal.concat(lists.vip, lists.waiting) : [];
    return all.filter(function (v) { return +v.id === +id; })[0];
  }

  window.MadStaff = {
    start: function () { el('stTabs').hidden = false; words(); draw(); this.load(); loadStats(); },
    stats: function (s) { stats = s; draw(); },
    load: load
  };

  function load() {
    var mine = ++seq;
    return fetch(API + '&action=get_queue&queue_type=all', { cache: 'no-store' }).then(function (r) {
      if (r.status === 401) { el('stTabs').hidden = true; showLoginScreen(); return null; }
      return r.json();
    }).then(function (d) {
      if (!d || mine !== seq) return;
      if (!d.success) throw new Error('bad answer');
      lists = { normal: [], vip: [], waiting: [] };
      d.queue.forEach(function (v) { (lists[v.queue_type] || lists.normal).push(v); });
      offline = false; at = new Date().toTimeString().slice(0, 5); draw();
    }).catch(function () { if (mine === seq) { offline = true; armed = null; draw(); } });
  }

  function words() {
    Array.prototype.forEach.call(document.querySelectorAll('#stTabs [data-w]'), function (s) { s.textContent = t(s.getAttribute('data-w')); });
    el('stLang').textContent = am() ? 'EN' : 'አማ';
    document.documentElement.lang = am() ? 'am' : 'en';
  }

  function closed() { return !!(stats && stats.day && stats.day.closed); }

  function draw() {
    var chip = el('stDay'), ban = el('stBanner');
    if (!chip) return;
    chip.hidden = !stats; chip.textContent = closed() ? t('closed') : t('open'); chip.className = 'st-chip ' + (closed() ? 'bad' : 'ok');
    ban.hidden = !offline; ban.textContent = offline ? (lists ? t('offline', at) : t('noconn')) : '';
    drawNow(); drawQueue();
  }

  function drawNow() {
    var box = el('tab-now'); if (!box) return;
    if (!lists) { put(box, '<p class="st-note">' + h(offline ? 'noconn' : 'loading') + '</p>'); return; }
    var q = lists.normal, v = q[0], s = stats || {}, shut = closed(), html = '';
    if (shut) html += '<div class="st-card"><b>' + h('closed') + '</b><p>' + h('closed2') + '</p></div>';
    else if (v) {
      var tank = v.tank_liters != null && +v.tank_liters > 0 ? ' · ' + h('about', +v.tank_liters) : '';
      html += '<div class="st-next"><div class="st-row"><span class="st-tag">' + h('next') + '</span><small>' + h('waited', dur(v.waited_min)) + '</small></div>' +
        '<div class="st-row st-car">' + vehPic(v.icon, v.vehicle_type_name, 70) + '<div>' + plateHtml(v.plate_number) + '<small>' + escHtml(name(v)) + tank + '</small></div></div>' +
        act('give', v, 'gold big', svg(TICK) + h('give')) + '<div class="st-pair">' + act('gone', v, 'dim', h('nothere')) + act('other', v, 'dim', h('other')) + '</div></div>';
    } else html += '<div class="st-card st-empty"><p>' + h('empty') + '</p></div>';
    var fuel = s.fuel && s.fuel.set ? '<div><b>' + Math.round(s.fuel.remaining).toLocaleString('en-US') + '</b><span>' + h('left') + '</span></div>' : '';
    html += '<div class="st-card st-kpis"><div><b>' + q.length + '</b><span>' + h('waiting') + '</span></div>' + (stats ? '<div><b>' + (+s.total_served_today || 0) + '</b><span>' + h('served') + '</span></div>' : '') + fuel + '</div>';
    if (lists.vip.length) html += '<button type="button" class="st-card st-link" data-a="seg-vip"><b>' + h('vipn', lists.vip.length) + '</b><span>' + h('all') + '</span></button>';
    if (q.length > 1) html += '<div class="st-card"><div class="st-row"><b class="st-grow">' + h('after') + '</b><button type="button" class="st-more-link" data-a="seg-normal">' + h('all') + '</button></div>' +
      q.slice(1, 4).map(function (x) { return '<div class="st-row st-line"><b class="st-n">' + (+x.display_position) + '</b>' + vehPic(x.icon, x.vehicle_type_name, 30) + '<div class="st-grow">' + plateHtml(x.plate_number) + '<small>' + escHtml(name(x)) + '</small></div></div>'; }).join('') + '</div>';
    if (!shut) html += '<button type="button" class="st-btn ' + (v ? 'navy' : 'gold big') + '" id="addCarBtn" data-a="add">' + svg(PLUS) + h('add') + '</button>';
    put(box, html);
  }

  function drawQueue() {
    var box = el('tab-queue'); if (!box) return;
    if (!el('stSeg')) {
      box.innerHTML = '<div class="st-seg" id="stSeg"></div><div class="st-find"><input type="search" id="stSearch" autocomplete="off"><select id="stType"></select></div><div id="stList"></div>';
      el('stSearch').oninput = function () { query = this.value.replace(/[^0-9A-Za-z]/g, '').toUpperCase(); shown = PAGE; drawList(); };
      el('stType').onchange = function () { type = +this.value; shown = PAGE; drawList(); };
    }
    put(el('stSeg'), [['normal', 'normal'], ['vip', 'vip'], ['waiting', 'wlist']].map(function (s) {
      return '<button type="button" data-a="seg-' + s[0] + '" aria-pressed="' + (seg === s[0]) + '">' + h(s[1]) + (lists ? ' <b>' + lists[s[0]].length + '</b>' : '') + '</button>';
    }).join(''));
    el('stSearch').placeholder = t('search'); el('stSearch').setAttribute('aria-label', t('search'));
    var html = '<option value="0">' + h('types') + '</option>' + (window.vehicleTypes || vehicleTypes).map(function (x) { return '<option value="' + (+x.id) + '">' + escHtml(am() && x.name_am ? x.name_am : x.name) + '</option>'; }).join('');
    if (el('stType').getAttribute('data-sig') !== html) { el('stType').innerHTML = html; el('stType').setAttribute('data-sig', html); el('stType').value = String(type); }
    drawList();
  }

  function drawList() {
    var box = el('stList'); if (!box) return;
    if (!lists) { put(box, '<p class="st-note">' + h(offline ? 'noconn' : 'loading') + '</p>'); return; }
    var rows = lists[seg].filter(function (v) {
      return (!type || +v.vehicle_type_id === type) && (!query || String(v.plate_number).replace(/[^0-9A-Za-z]/g, '').toUpperCase().indexOf(query) >= 0);
    });
    var shut = closed();
    put(box, (rows.length ? '<div class="st-card st-rows">' + rows.slice(0, shown).map(function (v) {
      var on = open === +v.id;
      return '<div class="st-item"><button type="button" class="st-row st-head" data-a="open" data-id="' + (+v.id) + '" aria-expanded="' + on + '"><b class="st-n">' + (+v.display_position) + '</b>' + vehPic(v.icon, v.vehicle_type_name, 30) +
        '<span class="st-grow">' + plateHtml(v.plate_number) + '<small>' + escHtml(name(v)) + ' · ' + h('waited', dur(v.waited_min)) + '</small></span>' + svg(on ? '<path d="m6 15 6-6 6 6"/>' : '<path d="m6 9 6 6 6-6"/>') + '</button>' +
        (on ? '<div class="st-acts">' + (shut ? '' : act('give', v, 'gold', h('give')) + act('other', v, 'soft', h('other'))) + (seg !== 'waiting' ? act('gone', v, 'soft', h('nothere')) : '') + (seg !== 'vip' ? act('vip', v, 'soft', h('tovip')) : '') + act('remove', v, 'red', h('remove')) + '</div>' : '') + '</div>';
    }).join('') + '</div>' : '<div class="st-card st-empty"><p>' + h(query || type ? 'nomatch' : 'none') + '</p></div>') +
      (rows.length > shown ? '<button type="button" class="st-btn soft" data-a="more">' + h('more') + '</button>' : '') +
      (seg === 'vip' && !shut ? '<button type="button" class="st-btn navy" data-a="addvip">' + svg(PLUS) + h('addvip') + '</button>' : ''));
  }

  function post(action, fields) {
    var fd = new FormData(); Object.keys(fields).forEach(function (k) { fd.append(k, fields[k]); });
    return fetch(API + '&action=' + action, { method: 'POST', body: fd }).then(function (r) { return r.json(); });
  }
  function toast(msg, bad) { showNotification((bad ? ICONS.error : ICONS.success) + ' ' + escHtml(msg), bad ? 'error' : 'success'); }

  /* One request at a time; the buttons stay off until the new list is here. */
  function run(action, fields, okKey, v, after) {
    if (busy) return;
    busy = true; armed = null; draw();
    post(action, fields).then(function (d) {
      if (d && d.success) { open = 0; if (after) after(); toast(t(okKey, plain(v.plate_number))); }
      else if (d && d.code === 'NEED_LITERS') { sheet(v, true); }
      else toast((d && d.message) || t('failed'), true);
    }).catch(function () { toast(t('noconn'), true); }).then(load).then(function () {
      busy = false; draw(); loadStats();
    });
  }

  function arm(a, id) {
    armed = { a: a, id: id }; clearTimeout(armTimer);
    armTimer = setTimeout(function () { armed = null; draw(); }, 5000);
    draw();
  }

  /* "Other liters": type what the pump really gave. The box starts empty: nothing is guessed. */
  function sheet(v, needed) {
    var box = document.createElement('div'); box.className = 'st-sheet';
    box.innerHTML = '<form role="dialog" aria-modal="true" aria-label="' + h('liters') + '">' + plateHtml(v.plate_number) + '<label for="stLiters">' + h('liters') + '</label>' +
      '<input id="stLiters" type="number" inputmode="decimal" min="0.1" max="10000" step="0.1" autocomplete="off"><p class="st-err" role="alert">' + (needed ? h('need') : '') + '</p>' +
      '<button type="submit" class="st-btn gold big">' + h('save') + '</button><button type="button" class="st-btn soft st-cancel">' + h('cancel') + '</button></form>';
    function shut() { box.remove(); document.removeEventListener('keydown', esc); }
    function esc(e) { if (e.key === 'Escape') shut(); }
    box.querySelector('.st-cancel').onclick = shut;
    box.querySelector('form').onsubmit = function (e) {
      e.preventDefault();
      var l = parseFloat(box.querySelector('input').value);
      if (!(l > 0)) { box.querySelector('.st-err').textContent = t('need'); return; }
      shut(); run('serve_vehicle', { queue_id: v.id, fuel_liters: l }, 'done', v);
    };
    document.addEventListener('keydown', esc);
    document.body.appendChild(box);
    box.querySelector('input').focus();
  }

  document.addEventListener('click', function (e) {
    if (e.target.closest && e.target.closest('#stLang')) {
      try { localStorage.setItem('etel_lang', am() ? 'en' : 'am'); } catch (x) { /* not remembered */ }
      words(); draw(); return;
    }
    var b = e.target.closest ? e.target.closest('#mainPanel [data-a]') : null;
    if (!b || b.disabled) return;
    var a = b.getAttribute('data-a'), id = +b.getAttribute('data-id'), v = id ? find(id) : null;
    if (a.indexOf('seg-') === 0) { seg = a.slice(4); open = 0; shown = PAGE; if (!el('tab-queue').classList.contains('active')) mcSwitchTab('queue'); draw(); return; }
    if (a === 'add') { mcSwitchTab('register'); return; }
    if (a === 'addvip') { mcSwitchTab('vip'); return; }
    if (a === 'more') { shown += PAGE; drawList(); return; }
    if (a === 'open') { open = open === id ? 0 : id; armed = null; drawList(); return; }
    if (!v) { load(); return; }
    if (a === 'other') { sheet(v, false); return; }
    if (a === 'vip') { run('move_to_vip', { queue_id: id }, 'viped', v); return; }
    if (a === 'remove') { if (confirm(t('removeq', plain(v.plate_number)))) run('remove_from_queue', { queue_id: id }, 'removed', v); return; }
    if (!(armed && armed.a === a && armed.id === id)) { arm(a, id); return; }
    if (a === 'give') run('serve_vehicle', { queue_id: id }, 'done', v);
    else if (a === 'gone') run('move_to_waiting', { queue_id: id }, 'moved', v);
  });
})();
