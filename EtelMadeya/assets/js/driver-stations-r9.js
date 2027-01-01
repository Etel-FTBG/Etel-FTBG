/* Etel-Madeya Stations (pictures M3, M4): the map with the list under it, and one station. Live every 10 seconds.
   No data = no number: a distance only with the phone's place, a wait only with serving data, fuel words only with a tank reading. */
(function () {
  'use strict';
  var EVERY = 10000, timer = null, seq = 0, all = [], loaded = false, offline = '', at = '', openId = 0, wanted = 0;
  var filt = { open: false, fuel: false, wait: false }, query = '', region = '';
  try { region = localStorage.getItem('mad_stn_region') || ''; } catch (e) { region = ''; }

  /* [English, Amharic]. Amharic is a draft until a native reader checks it. */
  var W = {
    ph: ['Station or area', 'ማደያ ወይም አካባቢ'], region: ['All regions', 'ሁሉም ክልሎች'], other: ['Other', 'ሌላ'],
    fopen: ['Open now', 'አሁን ክፍት'], ffuel: ['Has fuel', 'ነዳጅ አለው'], fwait: ['Shortest wait', 'አጭር ጥበቃ'],
    h1: ['1 open station', '1 ክፍት ማደያ'], hn: ['{n} open stations', '{n} ክፍት ማደያዎች'], sortd: ['Nearest first', 'ቅርብ በመጀመሪያ'], sortw: ['Shortest wait first', 'አጭር ጥበቃ በመጀመሪያ'], sortc: ['Fewest cars first', 'ጥቂት መኪና በመጀመሪያ'],
    open: ['Open', 'ክፍት'], closed: ['Closed', 'ዝግ'], today: ['Closed for today', 'ለዛሬ ተዘግቷል'], cars: ['{n} cars', '{n} መኪናዎች'], nowait: ['No wait', 'ወረፋ የለም'],
    enough: ['Fuel is enough', 'ነዳጅ በቂ ነው'], may: ['Fuel may run out', 'ነዳጅ ሊያልቅ ይችላል'], none: ['No fuel', 'ነዳጅ የለም'],
    enough2: ['The fuel left covers every car that is waiting now.', 'የቀረው ነዳጅ አሁን ለሚጠብቁት መኪናዎች ሁሉ ይበቃል።'], may2: ['The fuel may run out before every car is served.', 'ሁሉም መኪና ከመቅዳቱ በፊት ነዳጁ ሊያልቅ ይችላል።'], none2: ['This station has no fuel now.', 'ይህ ማደያ አሁን ነዳጅ የለውም።'], updated: ['updated {n}', 'የታደሰው {n}'],
    waiting: ['cars waiting', 'የሚጠብቁ መኪናዎች'], about: ['about', 'ገደማ'], served: ['served today', 'ዛሬ የቀዱ'], now: ['Waiting now', 'አሁን የሚጠብቁ'],
    todayrule: ['Today', 'ዛሬ'], rall: ['All plates, odd and even', 'ሁሉም ሰሌዳዎች፣ ጎዶሎና ሙሉ'], rodd: ['Only odd plate numbers', 'ጎዶሎ የሰሌዳ ቁጥሮች ብቻ'], reven: ['Only even plate numbers', 'ሙሉ የሰሌዳ ቁጥሮች ብቻ'],
    way: ['Show me the way', 'መንገዱን አሳየኝ'], back: ['Back', 'ተመለስ'], map: ['Stations', 'ማደያዎች'], kmaway: ['{n} km from you', 'ከእርስዎ {n} ኪ.ሜ'],
    nomatch: ['No station matches.', 'የሚዛመድ ማደያ የለም።'], showall: ['Show all stations', 'ሁሉንም ማደያዎች አሳይ'], nost: ['No stations yet.', 'እስካሁን ማደያ የለም።'],
    loading: ['Loading...', 'በመጫን ላይ...'], failed: ['Could not load. Check your connection.', 'መጫን አልተቻለም። ግንኙነትዎን ያረጋግጡ።'], offline: ['No connection. This is from {n}.', 'ግንኙነት የለም። ይህ የ{n} መረጃ ነው።']
  };
  function text(k, n, am) { return W[k][am ? 1 : 0].split('{n}').join(n == null ? '' : n); }
  function tr(k, n) { var en = text(k, n, false), am = text(k, n, true); return '<span data-t="' + escHtml(en) + '|' + escHtml(am) + '">' + escHtml(currentLang === 'am' ? am : en) + '</span>'; }
  function el(id) { return document.getElementById(id); }
  function svg(d) { return '<svg viewBox="0 0 24 24" aria-hidden="true">' + d + '</svg>'; }
  var I = { back: '<path d="m15 18-6-6 6-6"/>', nav: '<path d="m3 11 19-9-9 19-2-8z"/>', pump: '<path d="M3 21V5a2 2 0 0 1 2-2h7a2 2 0 0 1 2 2v16M2 21h13M6 8h5M14 11h2a2 2 0 0 1 2 2v4a2 2 0 0 0 4 0V9l-4-4"/>' };

  window.madStationsPage = function () {
    return '<div class="s-page"><div id="stnList"><div class="s-mapbox"><div id="stnMapWrap" class="stn-mapwrap"><div id="stnMap" class="stn-map"></div><div id="stnNavTop" class="stn-navtop" style="display:none"></div><div id="stnNavBot" class="stn-navbot" style="display:none"></div></div>' +
      '<div class="s-over"><div class="s-search"><input type="search" id="stnSearch" autocomplete="off" placeholder="' + escHtml(text('ph', '', currentLang === 'am')) + '" data-t-ph="' + W.ph[0] + '|' + W.ph[1] + '" aria-label="' + W.ph[0] + '"><select id="stnRegion" aria-label="Region"></select></div>' +
      '<div id="stnChips" class="s-chips">' + ['open', 'fuel', 'wait'].map(function (k) { return '<button type="button" data-f="' + k + '" aria-pressed="false">' + tr('f' + k) + '</button>'; }).join('') + '</div></div></div>' +
      '<div class="m-page"><div id="stnRoute" class="stn-route" style="display:none"></div><div id="stnNote"></div><div class="h-head"><h2 id="stnHead">' + tr('loading') + '</h2><small id="stnSort"></small></div><div id="stnGrid"></div></div></div>' +
      '<div id="stnOne" hidden></div></div>';
  };

  window.madStationsStop = function () { if (timer) clearInterval(timer); timer = null; seq++; openId = 0; if (window.MadMap) MadMap.stop(); };
  window.madStationsRefresh = function () { if (timer) poll(); };
  window.madStationOpen = function (id) {
    if (!el('stnOne')) { wanted = +id; navigate('stations'); return; }
    openId = +id; if (window.stnClear) stnClear(); showOne(); window.scrollTo(0, 0);
  };
  window.stnRegionPick = function (v) { region = v || ''; try { localStorage.setItem('mad_stn_region', region); } catch (e) {} if (window.stnClear) stnClear(); MadMap.refit(); draw(); };

  window.initStationsPage = function () {
    window.madStationsStop();
    openId = wanted; wanted = 0; query = ''; filt = { open: false, fuel: false, wait: false };
    if (!el('stnGrid')) return;
    el('stnSearch').oninput = function () { query = this.value.trim().toLowerCase(); draw(); };
    el('stnRegion').onchange = function () { window.stnRegionPick(this.value); };
    Array.prototype.forEach.call(el('stnChips').children, function (b) { b.onclick = function () { var k = b.getAttribute('data-f'); filt[k] = !filt[k]; draw(); }; });
    MadMap.start(draw);
    draw(); poll(); timer = setInterval(poll, EVERY);
  };

  function poll() {
    var mine = ++seq;
    fetch(API + '&action=public_stations', { cache: 'no-store' }).then(function (r) { return r.json(); }).then(function (d) {
      if (mine !== seq || !el('stnGrid')) return;
      if (window.madHandleAuth && madHandleAuth(d)) { window.madStationsStop(); el('mainContent').innerHTML = window.madLockCard ? madLockCard() : ''; return; }
      if (!d || !d.success) throw new Error('bad answer');
      all = d.stations || []; loaded = true; offline = ''; at = new Date().toTimeString().slice(0, 5); draw();
    }).catch(function () { if (mine !== seq || !el('stnGrid')) return; offline = loaded ? at : '-'; draw(); });
  }

  function dist(s) { var me = MadMap.me(); return me && s.lat != null && s.lng != null ? MadMap.km(me.lat, me.lng, s.lat, s.lng) : null; }
  function waitOf(s) { return s.is_open && s.fuel_status !== 'out' && s.wait && s.wait.minutes != null ? s.wait.minutes : null; }
  function waitChip(s) { var m = waitOf(s); return m == null ? '' : m === 0 ? '<span class="chip">' + tr('nowait') + '</span>' : '<span class="chip">' + madDuration(m) + '</span>'; }
  function fuelKey(s) { var f = s.fuel_status; return f === 'ok' || f === 'low' ? 'enough' : f === 'short' ? 'may' : f === 'out' ? 'none' : ''; }
  function fuelChip(s) { var k = fuelKey(s); return k ? '<span class="chip ' + (k === 'enough' ? 'ok' : 'bad') + '">' + tr(k) + '</span>' : ''; }
  function openChip(s) { return '<span class="chip ' + (s.is_open ? 'ok' : 'bad') + '">' + tr(s.is_open ? 'open' : s.day_closed ? 'today' : 'closed') + '</span>'; }

  function fillRegions() {
    var sel = el('stnRegion'), counts = {}, order = [];
    all.forEach(function (s) { var r = s.region || '__other'; if (!counts[r]) { counts[r] = 0; order.push(r); } counts[r]++; });
    order.sort(function (a, b) { return a === '__other' ? 1 : b === '__other' ? -1 : a.localeCompare(b); });
    if (region && loaded && !counts[region]) region = '';
    var am = currentLang === 'am';
    var html = '<option value="">' + escHtml(text('region', '', am)) + '</option>' + order.map(function (r) { return '<option value="' + escHtml(r) + '">' + escHtml(r === '__other' ? text('other', '', am) : r) + '</option>'; }).join('');
    if (sel.getAttribute('data-sig') !== html) { sel.innerHTML = html; sel.setAttribute('data-sig', html); }
    sel.value = region;
  }

  function picked() {
    var rows = all.filter(function (s) {
      if (region && (s.region || '__other') !== region) return false;
      if (filt.open && !s.is_open) return false;
      if (filt.fuel && !(s.is_open && (fuelKey(s) === 'enough' || fuelKey(s) === 'may'))) return false;
      return !query || (s.name + ' ' + (s.address || '') + ' ' + (s.region || '')).toLowerCase().indexOf(query) >= 0;
    });
    var near = !filt.wait && rows.some(function (s) { return dist(s) != null; });
    rows.sort(function (a, b) {
      if (a.is_open !== b.is_open) return a.is_open ? -1 : 1;
      if (filt.wait) { var x = waitOf(a), y = waitOf(b); if (x !== y) return x == null ? 1 : y == null ? -1 : x - y; }
      if (near) { var p = dist(a), q = dist(b); if (p !== q) return p == null ? 1 : q == null ? -1 : p - q; }
      return a.queued - b.queued;
    });
    return { rows: rows, sort: filt.wait ? 'sortw' : near ? 'sortd' : 'sortc' };
  }

  function draw() {
    if (!el('stnGrid')) return;
    fillRegions();
    Array.prototype.forEach.call(el('stnChips').children, function (b) { b.setAttribute('aria-pressed', filt[b.getAttribute('data-f')] ? 'true' : 'false'); });
    el('stnNote').innerHTML = offline && loaded ? '<p class="turn-offline stn-offline">' + tr('offline', offline) + '</p>' : '';
    if (!loaded) { el('stnHead').innerHTML = offline ? '' : tr('loading'); el('stnGrid').innerHTML = offline ? '<div class="m-card"><p>' + tr('failed') + '</p></div>' : ''; return; }
    var p = picked(), rows = p.rows, open = rows.filter(function (s) { return s.is_open; }).length;
    el('stnHead').innerHTML = open === 1 ? tr('h1') : tr('hn', open);
    el('stnSort').innerHTML = rows.length > 1 ? tr(p.sort) : '';
    var narrowed = query || region || filt.open || filt.fuel;
    el('stnGrid').innerHTML = rows.length ? rows.map(function (s) {
      var d = dist(s), under = [s.address || '', d != null ? d.toFixed(1) + ' km' : ''].filter(Boolean).join(' · ');
      return '<button type="button" class="m-card h-stn' + (s.is_open ? '' : ' shut') + '" data-id="' + (+s.id) + '"><span class="t-row"><span class="m-grow"><b>' + escHtml(s.name) + '</b>' + (under ? '<small>' + escHtml(under) + '</small>' : '') + '</span>' + openChip(s) + '</span>' +
        (s.is_open ? '<span class="h-chips"><span class="chip">' + tr('cars', s.queued) + '</span>' + waitChip(s) + fuelChip(s) + '</span>' : '') + '</button>';
    }).join('') : '<div class="m-card"><p>' + tr(narrowed ? 'nomatch' : 'nost') + '</p>' + (narrowed ? '<button type="button" class="m-btn soft" id="stnShowAll">' + tr('showall') + '</button>' : '') + '</div>';
    Array.prototype.forEach.call(el('stnGrid').querySelectorAll('[data-id]'), function (b) { b.onclick = function () { window.madStationOpen(b.getAttribute('data-id')); }; });
    if (el('stnShowAll')) el('stnShowAll').onclick = function () { query = ''; region = ''; filt.open = filt.fuel = false; el('stnSearch').value = ''; try { localStorage.removeItem('mad_stn_region'); } catch (e) {} MadMap.refit(); draw(); };
    MadMap.show(rows.slice());
    if (openId) showOne();
  }

  function showOne() {
    var box = el('stnOne'), s = all.filter(function (x) { return +x.id === openId; })[0];
    if (!box || !s) return;
    el('stnList').hidden = true; box.hidden = false; document.body.classList.add('m-turn');
    var d = dist(s), m = waitOf(s), k = fuelKey(s), am = currentLang === 'am';
    var where = [s.address || s.region || ''].filter(Boolean).map(escHtml).concat(d != null ? [tr('kmaway', d.toFixed(1))] : []).join(' · ');
    var most = Math.max.apply(null, (s.types || []).map(function (t) { return t.count; }).concat(1));
    box.innerHTML = '<div class="o-top"><div class="t-top"><button type="button" id="stnBack" class="t-back" aria-label="' + W.back[0] + '">' + svg(I.back) + '</button><b></b><span class="o-state ' + (s.is_open ? '' : 'o-closed') + '">' + tr(s.is_open ? 'open' : s.day_closed ? 'today' : 'closed') + (s.open_hours ? ' · ' + escHtml(s.open_hours) : '') + '</span></div>' +
      '<h1 class="o-name">' + escHtml(s.name) + '</h1>' + (where ? '<p>' + where + '</p>' : '') + '</div><div class="m-page">' +
      (offline ? '<p class="turn-offline stn-offline">' + tr('offline', offline) + '</p>' : '') +
      '<div class="m-card o-kpis"><div><b>' + (+s.queued) + '</b><span>' + tr('waiting') + '</span></div>' + (m ? '<div class="o-wait"><b>' + (m < 60 ? m + ' min' : Math.floor(m / 60) + ' h' + (m % 60 ? ' ' + (m % 60) : '')) + '</b><span>' + tr('about') + '</span></div>' : '') + '<div><b>' + (+s.served_today) + '</b><span>' + tr('served') + '</span></div></div>' +
      (k ? '<div class="m-card o-fuel ' + (k === 'enough' ? 'ok' : 'bad') + '"><div class="t-row">' + svg(I.pump) + '<b class="m-grow">' + tr(k) + '</b>' + (s.fuel_at ? '<small>' + tr('updated', s.fuel_at) + '</small>' : '') + '</div><p>' + tr(k + '2') + '</p></div>' : '') +
      (s.types && s.types.length ? '<div class="m-card"><b>' + tr('now') + '</b>' + s.types.map(function (t) {
        return '<div class="t-row o-type">' + vehPic(t.icon, t.name, 30) + '<span class="o-tn">' + escHtml(am && t.name_am ? t.name_am : t.name) + '</span><span class="o-bar"><i style="width:' + Math.round(t.count / most * 100) + '%"></i></span><b>' + (+t.count) + '</b></div>';
      }).join('') + '</div>' : '') +
      '<div class="m-card t-row o-rule"><span class="chip">' + tr('todayrule') + '</span><span class="m-grow">' + tr(s.rule === 'odd' ? 'rodd' : s.rule === 'even' ? 'reven' : 'rall') + '</span></div>' +
      (s.lat != null && s.lng != null ? '<button type="button" class="m-btn gold" id="stnWay">' + svg(I.nav) + tr('way') + '</button>' : '') + '</div>';
    el('stnBack').onclick = back;
    if (el('stnWay')) el('stnWay').onclick = function () { var id = openId; back(); window.stnSelect(id); };
  }
  function back() {
    openId = 0; document.body.classList.remove('m-turn');
    el('stnOne').hidden = true; el('stnOne').innerHTML = ''; el('stnList').hidden = false; MadMap.resize();
  }
})();
