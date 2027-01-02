/* Etel-Madeya driver page: Check Position and "My turn" (pictures M1, M2). Refreshes by itself.
   No data = no number. Uses API, escHtml, plateHtml, vehPic, ICONS and currentLang of the page. */
(function () {
  'use strict';
  var EVERY = 30000, timer = null, seq = 0, plate = '', car = null, at = '', queueOpen = false, list = null, offline = false;

  /* [English, Amharic]. {n} = number or text. Amharic is a draft until a native reader checks it. */
  var W = {
    title: ['My turn', 'ተራዬ'], check: ['Check my place', 'ወረፋዬን አሳይ'], plate: ['Plate number', 'የሰሌዳ ቁጥር'], go: ['Check', 'አሳይ'],
    live: ['Live', 'ቀጥታ'], youare: ['You are', 'የእርስዎ ቦታ'], before1: ['1 car before you', 'ከፊትዎ 1 መኪና አለ'], beforen: ['{n} cars before you', 'ከፊትዎ {n} መኪናዎች አሉ'], next: ['You are next', 'ቀጣዩ እርስዎ ነዎት'],
    mins: ['About {n} minutes', 'ወደ {n} ደቂቃ'], hours: ['About {n}', 'ወደ {n}'], around: ['around {n}', '{n} አካባቢ'],
    vip: ['You are on the VIP list', 'በቪአይፒ ዝርዝር ውስጥ ነዎት'], waiting: ['You are on the waiting list', 'በመጠባበቂያ ዝርዝር ውስጥ ነዎት'],
    nonum: ['This list has no queue number. Ask the station staff.', 'ይህ ዝርዝር የወረፋ ቁጥር የለውም። የጣቢያውን ሠራተኛ ይጠይቁ።'],
    ready: ['Your turn is near. Please be ready.', 'ተራዎ ቀርቧል። እባክዎ ይዘጋጁ።'], token: ['Token', 'ቶከን'],
    enough: ['Fuel is enough', 'ነዳጅ በቂ ነው'], may: ['Fuel may run out', 'ነዳጅ ሊያልቅ ይችላል'], none: ['No fuel', 'ነዳጅ የለም'], closed: ['The station is closed now', 'ጣቢያው አሁን ተዘግቷል'],
    route: ['Go', 'መንገድ'], all: ['See the whole queue', 'ሙሉውን ወረፋ ይመልከቱ'], cars: ['{n} cars', '{n} መኪናዎች'], you: ['You', 'እርስዎ'],
    gone: ['This car is not in a queue now.', 'ይህ መኪና አሁን ወረፋ ውስጥ የለም።'], gone2: ['The station adds your car. If you already got fuel, you are done.', 'መኪናዎን ጣቢያው ይመዘግባል። ነዳጅ ከቀዱ ጨርሰዋል።'],
    which: ['Which car is yours?', 'የትኛው መኪና የእርስዎ ነው?'], more: ['More than one car has this number. Tap your plate.', 'ይህ ቁጥር ያላቸው ከአንድ በላይ መኪናዎች አሉ። ሰሌዳዎን ይንኩ።'],
    loading: ['Loading...', 'በመጫን ላይ...'], failed: ['Could not check. Try again.', 'ማረጋገጥ አልተቻለም። እንደገና ይሞክሩ።'], retry: ['Try again', 'እንደገና ይሞክሩ'],
    offline: ['No connection. This is from {n}.', 'ግንኙነት የለም። ይህ የ{n} መረጃ ነው።'], back: ['Back', 'ተመለስ']
  };
  function text(k, n, am) { return W[k][am ? 1 : 0].split('{n}').join(n == null ? '' : n); }
  function tr(k, n) { var en = text(k, n, false), am = text(k, n, true); return '<span data-t="' + escHtml(en) + '|' + escHtml(am) + '">' + escHtml(currentLang === 'am' ? am : en) + '</span>'; }
  function both(en, am) { return '<span data-t="' + en + '|' + am + '">' + (currentLang === 'am' ? am : en) + '</span>'; }
  function ordinal(n) { var t = n % 100, e = t > 10 && t < 14 ? 'th' : ['th', 'st', 'nd', 'rd'][n % 10] || 'th'; return both(n + e, n + 'ኛ'); }
  function duration(m) { if (m < 60) return tr('mins', m); var h = Math.floor(m / 60), r = m % 60; return tr('hours', h + ' h' + (r ? ' ' + r + ' min' : '')); }
  function svg(d) { return '<svg viewBox="0 0 24 24" aria-hidden="true">' + d + '</svg>'; }
  var I = { search: '<circle cx="11" cy="11" r="7"/><path d="m21 21-4.3-4.3"/>', back: '<path d="m15 18-6-6 6-6"/>', pin: '<path d="M20 10c0 6-8 12-8 12S4 16 4 10a8 8 0 0 1 16 0Z"/><circle cx="12" cy="10" r="3"/>', nav: '<path d="m3 11 19-9-9 19-2-8z"/>' };
  window.madOrdinal = ordinal; window.madDuration = duration;

  /* The search box, used here and on Home. */
  window.madSearchBox = function (id, formId) {
    return '<form class="t-search" id="' + formId + '" onsubmit="return madSearch(event, \'' + id + '\')"><input type="text" id="' + id + '" inputmode="numeric" pattern="[0-9]*" maxlength="10" required placeholder="' +
      escHtml(text('plate', '', currentLang === 'am')) + '" data-t-ph="' + W.plate[0] + '|' + W.plate[1] + '" aria-label="' + W.plate[0] + '"><button type="submit">' + svg(I.search) + tr('go') + '</button></form>';
  };
  window.madSearch = function (event, id) {
    event.preventDefault();
    var v = document.getElementById(id).value.replace(/\D+/g, '');
    if (!v) return false;
    if (!document.getElementById('positionResult')) navigate('check');
    window.checkPlateNow(v);
    return false;
  };
  window.madCheckPage = function () {
    return '<div class="m-page t-page"><div class="t-ask"><h1 class="page-title">' + tr('check') + '</h1>' + window.madSearchBox('checkPlate', 'checkForm') + '</div><div id="positionResult" aria-live="polite"></div></div>';
  };

  function box() { return document.getElementById('positionResult'); }
  function view(on) { var p = document.querySelector('.t-page'); if (p) p.classList.toggle('t-mine', on); document.body.classList.toggle('m-turn', on); }
  function backBtn() { return '<button type="button" id="turnBack" class="t-back" aria-label="' + W.back[0] + '">' + svg(I.back) + '</button>'; }
  function get(q) { return fetch(API + q, { cache: 'no-store' }).then(function (r) { return r.json(); }); }
  function wire() { var b = document.getElementById('turnBack'); if (b) b.onclick = function () { navigate('check'); }; }

  window.madTurnStop = function () { if (timer) clearInterval(timer); timer = null; seq++; document.body.classList.remove('m-turn'); };

  window.checkPlateNow = function (p) {
    if (!box()) return;
    window.madTurnStop();
    plate = p; car = null; queueOpen = false; list = null; offline = false;
    box().innerHTML = '<p class="t-note">' + tr('loading') + '</p>';
    load();
    timer = setInterval(function () { if (!document.hidden) load(); }, EVERY);
  };
  window.madTurnRefresh = function () { if (timer) load(); };
  document.addEventListener('visibilitychange', function () { if (!document.hidden) window.madTurnRefresh(); });

  function load() {
    var mine = ++seq;
    get('&action=check_position&plate=' + encodeURIComponent(plate)).then(function (d) {
      if (mine !== seq || !box()) return;
      offline = false;
      if (window.madHandleAuth && madHandleAuth(d)) { window.madTurnStop(); box().innerHTML = ''; view(false); return; }
      if (d.success) {
        car = d.vehicle; plate = car.plate_number; at = new Date().toTimeString().slice(0, 5);
        if (car.queue_type !== 'normal') queueOpen = true;
        show(); if (queueOpen) loadList();
      } else if (d.code === 'WHICH_CAR') { window.madTurnStop(); choices(d.choices); }
      else { window.madTurnStop(); gone(); }
    }).catch(function () {
      if (mine !== seq || !box()) return;
      if (car) { offline = true; show(); return; }
      box().innerHTML = '<div class="m-card t-note"><p>' + tr('failed') + '</p><button type="button" class="m-btn soft" id="turnRetry">' + tr('retry') + '</button></div>';
      document.getElementById('turnRetry').onclick = function () { window.checkPlateNow(plate); };
    });
  }

  function gone() {
    var had = !!car; car = null; view(false);
    box().innerHTML = '<div class="m-card turn-gone">' + (had ? '<p>' + plateHtml(plate) + '</p>' : '') + '<p><b>' + tr('gone') + '</b></p><p>' + tr('gone2') + '</p></div>';
  }
  function choices(items) {
    view(false);
    box().innerHTML = '<div class="m-card which-car"><h2>' + tr('which') + '</h2><p>' + tr('more') + '</p>' +
      items.map(function (c, i) { return '<button type="button" class="which-btn" data-i="' + i + '"><b>' + plateHtml(c.plate_number) + '</b><small>' + escHtml(c.station_name) + '</small></button>'; }).join('') + '</div>';
    Array.prototype.forEach.call(box().querySelectorAll('.which-btn'), function (b) { b.onclick = function () { window.checkPlateNow(items[+b.getAttribute('data-i')].plate_number); }; });
  }

  function ring() {
    var v = car, normal = v.queue_type === 'normal';
    var arc = normal && v.progress > 0 ? '<circle class="t-arc" cx="110" cy="110" r="96" stroke-dasharray="' + Math.round(603 * v.progress) + ' 603" transform="rotate(-90 110 110)"/>' : '';
    var inner = normal ? '<small>' + tr('youare') + '</small><b class="position-number">' + ordinal(v.position) + '</b><span>' + (v.ahead === 0 ? tr('next') : v.ahead === 1 ? tr('before1') : tr('beforen', v.ahead)) + '</span>'
      : '<h2 class="list-title">' + tr(v.queue_type === 'vip' ? 'vip' : 'waiting') + '</h2>';
    return '<div class="turn-ring' + (normal ? '' : ' t-list') + '"><svg viewBox="0 0 220 220" aria-hidden="true"><circle cx="110" cy="110" r="96"/>' + arc + '</svg><div>' + inner + '</div></div>' +
      (normal ? (v.wait_minutes ? '<p class="turn-eta">' + duration(v.wait_minutes) + ' · ' + tr('around', v.eta) + '</p>' : '') : '<p class="turn-eta">' + tr('nonum') + '</p>');
  }

  function show() {
    var v = car; view(true);
    var fuel = !v.station_open ? '<span class="t-bad">' + tr('closed') + '</span>' : v.fuel === 'enough' ? '<span class="t-ok">' + tr('enough') + '</span>' : v.fuel === 'may_run_out' ? '<span class="t-bad">' + tr('may') + '</span>' : v.fuel === 'none' ? '<span class="t-bad">' + tr('none') + '</span>' : '';
    var route = v.lat != null && v.lng != null ? '<a class="t-go" target="_blank" rel="noopener" href="https://www.google.com/maps/dir/?api=1&destination=' + (+v.lat) + ',' + (+v.lng) + '&travelmode=driving">' + svg(I.nav) + tr('route') + '</a>' : '';
    var title = currentLang === 'am' ? v.vehicle_type_name_am : v.vehicle_type_name;
    box().innerHTML = '<div class="position-result"><div class="t-top">' + backBtn() + '<b>' + tr('title') + '</b><span class="t-live">' + (offline ? '' : tr('live')) + '</span></div>' + ring() + '</div>' +
      (offline ? '<p class="turn-offline">' + tr('offline', at) + '</p>' : '') +
      (v.alert && v.ahead <= 5 ? '<p class="turn-ready">' + tr('ready') + '</p>' : '') +
      '<div class="m-card vehicle-info"><div class="t-row">' + vehPic(v.icon, v.vehicle_type_name, 40) + '<div class="m-grow">' + plateHtml(v.plate_number) + '<small>' + escHtml(title || v.vehicle_type_name) + '</small></div>' +
      '<div class="t-token"><small>' + tr('token') + '</small><b>' + escHtml(v.token) + '</b></div></div>' +
      '<div class="t-row t-line">' + svg(I.pin) + '<div class="m-grow"><b>' + escHtml(v.station_name) + '</b><small>' + fuel + '</small></div>' + route + '</div></div>' +
      '<button type="button" class="m-card t-all" id="queueToggle" aria-expanded="' + queueOpen + '"><b>' + tr('all') + '</b>' + (v.queue_type === 'normal' ? '<span>' + tr('cars', v.queued) + '</span>' : '') + '</button>' +
      '<div id="activeQueueSection"></div>';
    wire();
    if (window.madAlert) window.madAlert(v, box().querySelector('.vehicle-info'));
    document.getElementById('queueToggle').onclick = function () { queueOpen = !queueOpen; this.setAttribute('aria-expanded', queueOpen); if (queueOpen) loadList(); else { list = null; document.getElementById('activeQueueSection').innerHTML = ''; } };
    if (queueOpen && list) drawList();
  }

  function loadList() {
    var mine = seq;
    get('&action=driver_active_queue&controller_id=' + car.controller_id + '&list=' + encodeURIComponent(car.queue_type)).then(function (d) {
      if (mine !== seq || !car || !d.success) return;
      list = d; drawList();
    }).catch(function () { /* the card above says there is no connection */ });
  }
  function drawList() {
    var el = document.getElementById('activeQueueSection'); if (!el || !queueOpen) return;
    var numbered = list.list === 'normal';
    el.innerHTML = '<div class="m-card t-queue"><table><thead><tr>' + (numbered ? '<th>#</th>' : '') + '<th>' + tr('plate') + '</th><th></th></tr></thead><tbody>' + list.queue.map(function (r) {
      var me = r.plate_number === car.plate_number;
      return '<tr' + (me ? ' class="me"' : '') + '>' + (numbered ? '<td>#' + escHtml(r.display_position) + '</td>' : '') + '<td>' + plateHtml(r.plate_number) + (me ? ' <em>' + tr('you') + '</em>' : '') + '</td><td>' + vehPic(r.icon, r.vehicle_type_name, 24) + '</td></tr>';
    }).join('') + '</tbody></table></div>';
  }
})();
