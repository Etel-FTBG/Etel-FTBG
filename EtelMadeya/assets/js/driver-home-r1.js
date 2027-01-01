/* Etel-Madeya: Home of a signed-in driver (picture M1): search, my car and its turn, the open stations. Refreshes by itself.
   No data = no number: a distance only with the phone's place, a time only when the station has serving data. */
(function () {
  'use strict';
  var EVERY = 60000, timer = null, seq = 0, me = null;
  var W = {
    live: ['Your fuel queue, live', 'የነዳጅ ወረፋዎ በቀጥታ'], h1: ['Do not wait in line.', 'በሰልፍ አይጠብቁ።'], h2: ['Know your turn.', 'ተራዎን ይወቁ።'],
    mycar: ['My car', 'መኪናዬ'], allcars: ['All cars', 'ሁሉም መኪኖች'], save: ['Save your car to see your turn here.', 'ተራዎን እዚህ ለማየት መኪናዎን ያስቀምጡ።'], add: ['Add my car', 'መኪናዬን አስቀምጥ'],
    noq: ['Not in a queue now', 'አሁን ወረፋ ውስጥ የለም'], can: ['Can fuel today', 'ዛሬ መቅዳት ይችላል'], again: ['Can fuel again on {n}', 'እንደገና የሚቀዳው {n}'], vip: ['VIP list', 'ቪአይፒ ዝርዝር'], waiting: ['Waiting list', 'መጠባበቂያ ዝርዝር'],
    near: ['Open near you', 'በአቅራቢያዎ የተከፈቱ'], openst: ['Open stations', 'የተከፈቱ ማደያዎች'], map: ['Map', 'ካርታ'], open: ['Open', 'ክፍት'], cars: ['{n} cars', '{n} መኪናዎች'], nowait: ['No wait', 'ወረፋ የለም'],
    enough: ['Fuel is enough', 'ነዳጅ በቂ ነው'], may: ['Fuel may run out', 'ነዳጅ ሊያልቅ ይችላል'], none: ['No fuel', 'ነዳጅ የለም'],
    nost: ['No station is open right now.', 'አሁን የተከፈተ ማደያ የለም።'], loading: ['Loading...', 'በመጫን ላይ...'], failed: ['Could not load. Check your connection.', 'መጫን አልተቻለም። ግንኙነትዎን ያረጋግጡ።'], retry: ['Try again', 'እንደገና ይሞክሩ']
  };
  function tr(k, n) { var en = W[k][0].split('{n}').join(n), am = W[k][1].split('{n}').join(n); return '<span data-t="' + escHtml(en) + '|' + escHtml(am) + '">' + escHtml(currentLang === 'am' ? am : en) + '</span>'; }
  function get(q) { return fetch(API + q, { cache: 'no-store' }).then(function (r) { return r.json(); }); }
  function el(id) { return document.getElementById(id); }
  function failed() { return '<div class="m-card h-card"><p>' + tr('failed') + '</p><button type="button" class="m-btn soft" onclick="madHomeLoad()">' + tr('retry') + '</button></div>'; }

  window.madHomePage = function () {
    return '<div class="home-hero mad-hero"><div class="h-brand"><img src="assets/img/etel-madeya-badge.webp" width="640" height="640" alt="Etel-Madeya logo"><div><b>Etel-Madeya</b><small>' + tr('live') + '</small></div></div>' +
      '<h1 class="page-title">' + tr('h1') + '<br><em>' + tr('h2') + '</em></h1><div class="home-search">' + madSearchBox('homePlate', 'homeForm') + '</div></div>' +
      '<div class="m-page"><div class="h-head"><h2>' + tr('mycar') + '</h2><button type="button" onclick="navigate(\'mine\')">' + tr('allcars') + '</button></div>' +
      '<div id="homeCar"><p class="t-note">' + tr('loading') + '</p></div>' +
      '<div class="h-head"><h2 id="homeNear">' + tr('openst') + '</h2><button type="button" onclick="navigate(\'stations\')">' + tr('map') + '</button></div>' +
      '<div id="homeStations"><p class="t-note">' + tr('loading') + '</p></div></div>';
  };

  window.madHomeStop = function () { if (timer) clearInterval(timer); timer = null; seq++; };
  window.madHomeLoad = function () {
    if (!el('homeCar')) return;
    window.madHomeStop();
    load(); timer = setInterval(function () { if (!document.hidden) load(); }, EVERY);
    place();
  };
  /* The phone's place is used only when the person already allowed it: Home never asks. */
  function place() {
    if (!navigator.permissions || !navigator.geolocation) return;
    navigator.permissions.query({ name: 'geolocation' }).then(function (s) {
      if (s.state === 'granted') navigator.geolocation.getCurrentPosition(function (p) { me = p.coords; load(); });
    }).catch(function () {});
  }
  function load() {
    var mine = ++seq;
    get('&action=driver_my_vehicles').then(function (d) { if (mine === seq && el('homeCar')) cars(d); }).catch(function () { if (mine === seq && el('homeCar') && !el('homeCar').querySelector('.h-car')) el('homeCar').innerHTML = failed(); });
    get('&action=public_stations').then(function (d) { if (mine === seq && el('homeStations')) stations(d); }).catch(function () { if (mine === seq && el('homeStations') && !el('homeStations').querySelector('.h-stn')) el('homeStations').innerHTML = failed(); });
  }

  function cars(d) {
    var box = el('homeCar');
    if (!d || !d.success) { box.innerHTML = failed(); return; }
    var list = d.vehicles || [];
    if (!list.length) { box.innerHTML = '<div class="m-card h-card"><p>' + tr('save') + '</p><button type="button" class="m-btn navy" data-go="mine" onclick="navigate(\'mine\')">' + tr('add') + '</button></div>'; return; }
    var v = list.filter(function (x) { return x.now; })[0] || list[0], q = v.now, s = v.status || {}, right = '', under = '', bar = '';
    if (q) {
      under = '<small>' + escHtml(q.station) + '</small>';
      right = q.queue_type === 'normal' ? '<b class="h-place">' + madOrdinal(q.position) + '</b>' + (q.wait_minutes ? '<small>' + madDuration(q.wait_minutes) + '</small>' : '')
        : '<b class="h-list">' + tr(q.queue_type === 'vip' ? 'vip' : 'waiting') + '</b>';
      if (q.progress != null) bar = '<span class="h-bar"><i style="width:' + Math.round(q.progress * 100) + '%"></i></span>';
    } else {
      var day = s.next_date ? new Date(s.next_date + 'T00:00:00').toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short' }) : '';
      under = '<small>' + tr('noq') + '</small><small class="' + (s.can_fuel_now ? 't-ok' : '') + '">' + (s.can_fuel_now ? tr('can') : tr('again', day)) + '</small>';
    }
    box.innerHTML = '<button type="button" class="m-card h-card h-car"><span class="t-row">' + vehPic(v.icon, v.type_name, 44) + '<span class="m-grow">' + plateHtml(v.plate_number) + under + '</span><span class="h-right">' + right + '</span></span>' + bar + '</button>';
    box.querySelector('.h-car').onclick = function () { navigate('check'); window.checkPlateNow(v.plate_number); };
  }

  function km(a, b, c, d) { var t = Math.PI / 180, x = Math.pow(Math.sin((c - a) * t / 2), 2) + Math.cos(a * t) * Math.cos(c * t) * Math.pow(Math.sin((d - b) * t / 2), 2); return 12742 * Math.asin(Math.sqrt(x)); }
  function stations(d) {
    var box = el('homeStations');
    if (!d || !d.success) { box.innerHTML = failed(); return; }
    var list = (d.stations || []).filter(function (s) { return s.is_open; });
    list.forEach(function (s) { s.km = me && s.lat != null && s.lng != null ? km(me.latitude, me.longitude, s.lat, s.lng) : null; });
    var near = list.some(function (s) { return s.km != null; });
    list.sort(function (a, b) { return near ? (a.km == null ? 1e9 : a.km) - (b.km == null ? 1e9 : b.km) : a.queued - b.queued; });
    el('homeNear').innerHTML = tr(near ? 'near' : 'openst');
    if (!list.length) { box.innerHTML = '<div class="m-card"><p>' + tr('nost') + '</p></div>'; return; }
    box.innerHTML = list.slice(0, 3).map(function (s) {
      var w = s.wait || {}, f = s.fuel_status;
      return '<button type="button" class="m-card h-stn" onclick="madStationOpen(' + (+s.id) + ')"><span class="t-row"><span class="m-grow"><b>' + escHtml(s.name) + '</b>' + (s.km != null ? '<small>' + s.km.toFixed(1) + ' km</small>' : '') + '</span><span class="chip ok">' + tr('open') + '</span></span>' +
        '<span class="h-chips"><span class="chip">' + tr('cars', s.queued) + '</span>' +
        (f === 'out' ? '' : w.minutes === 0 ? '<span class="chip">' + tr('nowait') + '</span>' : w.minutes ? '<span class="chip">' + madDuration(w.minutes) + '</span>' : '') +
        (f === 'ok' || f === 'low' ? '<span class="chip ok">' + tr('enough') + '</span>' : f === 'short' ? '<span class="chip bad">' + tr('may') + '</span>' : f === 'out' ? '<span class="chip bad">' + tr('none') + '</span>' : '') + '</span></button>';
    }).join('');
  }
})();
