/* Etel-Madeya Admin: the overview (picture M9), the bottom tabs on a phone, and table labels on narrow screens.
   "Fuel left" is the station's real tank; no reading = no number. Uses API, escHtml, showTab, showAddController. */
(function () {
  'use strict';
  var data = null, seq = 0, failed = false;
  /* [English, Amharic]. Amharic is a draft until a native reader checks it. */
  var W = {
    overview: ['Overview', 'አጠቃላይ'], stations: ['Stations', 'ጣቢያዎች'], queue: ['Queue', 'ሰልፍ'], more: ['More', 'ሌሎች'], add: ['Add', 'ጨምር'], week: ['Cars served, last 7 days', 'የቀዱ መኪኖች፣ ባለፉት 7 ቀናት'], fuel: ['Fuel estimate details', 'የነዳጅ ግምት ዝርዝር'], activity: ['Recent activity', 'የቅርብ ጊዜ ሥራዎች'],
    served: ['cars served today', 'ዛሬ የቀዱ መኪኖች'], given: ['given today (about)', 'ዛሬ የተሰጠ (ገደማ)'], waiting: ['cars waiting', 'የሚጠብቁ መኪኖች'], open: ['stations open', 'ክፍት ጣቢያዎች'], of: ['{a} of {b}', '{a} ከ{b}'],
    low: ['Fuel may run out', 'ነዳጅ ሊያልቅ ይችላል'], empty: ['No fuel left', 'ነዳጅ አልቋል'], left: ['{a}, {b} L left', '{a}፣ {b} ሊ ቀርቷል'], see: ['Open', 'ክፈት'],
    good: ['Good', 'ጥሩ'], clow: ['Low', 'አነስተኛ'], cshort: ['Short', 'አይበቃም'], cout: ['Empty', 'አልቋል'], closed: ['Closed', 'ዝግ'], noread: ['No reading', 'ልኬት የለም'],
    line: ['{a} waiting, {b} served today', '{a} እየጠበቁ፣ ዛሬ {b} ቀድተዋል'], none: ['No stations yet.', 'ገና ጣቢያ የለም።'], loading: ['Loading...', 'በመጫን ላይ...'], failed: ['Could not load. Check the connection.', 'መጫን አልተቻለም። ግንኙነቱን ይመልከቱ።'],
    noact: ['No recent activity', 'የቅርብ ጊዜ ሥራ የለም'], notset: ['not set', 'አልገባም'], noserved: ['No vehicles served yet today', 'ዛሬ ገና የቀዳ የለም'], unk: ['{a} served vehicle(s) have no tank size set and are not counted.', '{a} መኪኖች የታንክ መጠን ስለሌላቸው አልተቆጠሩም።']
  };
  function am() { try { return localStorage.getItem('etel_lang') === 'am'; } catch (e) { return false; } }
  function t(k, a, b) { return W[k][am() ? 1 : 0].split('{a}').join(a == null ? '' : a).split('{b}').join(b == null ? '' : b); }
  function h(k, a, b) { return escHtml(t(k, a, b)); }
  function el(id) { return document.getElementById(id); }
  function n(v) { return Number(v || 0).toLocaleString('en-US', { maximumFractionDigits: 1 }); }
  function put(id, html) { var e = el(id); if (e && e._html !== html) { e.innerHTML = html; e._html = html; } }

  function chip(c) {
    if (c.day_closed) return ['gray', 'closed'];
    var f = c.fuel || {};
    if (!f.set) return ['gray', 'noread'];
    return { ok: ['ok', 'good'], low: ['warn', 'clow'], short: ['bad', 'cshort'], out: ['bad', 'cout'] }[f.status] || ['ok', 'good'];
  }

  function draw() {
    if (!data) { put('ovStations', '<p class="ov-note">' + h(failed ? 'failed' : 'loading') + '</p>'); return; }
    var s = data.stats, list = data.controllers;
    put('ovAlerts', list.filter(function (c) { return !c.day_closed && c.fuel.set && (c.fuel.status === 'short' || c.fuel.status === 'out'); }).map(function (c) {
      return '<button type="button" class="ov-alert" data-station="' + (+c.id) + '"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 4 2.8 20h18.4L12 4zM12 10v4.5M12 17.4v.1"/></svg><span class="ov-grow"><b>' + h(c.fuel.status === 'out' ? 'empty' : 'low') + '</b>' + h('left', c.station_name, n(c.fuel.remaining)) + '</span><b>' + h('see') + '</b></button>';
    }).join(''));
    put('ovKpis', [[n(s.served_today), 'served'], [n(s.liters.liters) + ' L', 'given'], [n(s.total_queued), 'waiting'], [t('of', s.stations_open, s.stations_total), 'open']].map(function (k) {
      return '<div><b>' + escHtml(k[0]) + '</b><span>' + h(k[1]) + '</span></div>';
    }).join(''));
    put('ovStations', list.length ? list.map(function (c) {
      var f = c.fuel, k = chip(c), pct = f.set && f.available > 0 ? Math.max(0, Math.min(100, Math.round(f.remaining / f.available * 100))) : 0;
      return '<button type="button" class="ov-station" data-station="' + (+c.id) + '"><span class="ov-row"><b class="ov-grow">' + escHtml(c.station_name) + '</b><span class="ov-chip ' + k[0] + '">' + h(k[1]) + '</span></span>' +
        (f.set ? '<span class="ov-row"><span class="ov-bar ' + k[0] + ' ov-grow"><i style="width:' + pct + '%"></i></span><span class="ov-num">' + n(f.remaining) + ' L</span></span>' : '') +
        '<small>' + h('line', n(c.queued_count), n(c.served_today)) + '</small></button>';
    }).join('') : '<p class="ov-note">' + h('none') + '</p>');
    var max = Math.max.apply(null, data.week.map(function (d) { return d.served; }).concat(1));
    put('ovWeek', data.week.map(function (d, i) {
      var day = new Date(d.date + 'T00:00:00').toLocaleDateString(am() ? 'am-ET' : 'en-GB', { weekday: 'short' });
      return '<div class="' + (i === data.week.length - 1 ? 'today' : '') + '"><small>' + n(d.served) + '</small><i style="height:' + (d.served ? Math.max(4, Math.round(d.served / max * 56)) : 0) + 'px"></i><small>' + escHtml(day) + '</small></div>';
    }).join(''));

    var L = s.liters;
    el('litToday').textContent = n(L.liters) + ' L'; el('litAvg').textContent = n(L.avg) + ' L'; el('litQueue').textContent = n(L.queue_liters) + ' L';
    put('litStations', list.length ? '<table class="lit-tbl"><thead><tr><th>Station</th><th>Served</th><th>Est. liters</th><th>Avg / vehicle</th><th>Queue needs</th></tr></thead><tbody>' +
      list.map(function (c) { return '<tr><td>' + escHtml(c.station_name) + (c.region ? '<br><small>' + escHtml(c.region) + '</small>' : '') + '</td><td>' + n(c.served_today) + '</td><td><b>' + n(c.est_liters) + ' L</b></td><td>' + n(c.avg_liters) + ' L</td><td>' + n(c.queue_liters) + ' L</td></tr>'; }).join('') + '</tbody></table>' : '<p class="ov-note">' + h('none') + '</p>');
    put('litTypes', (L.by_type || []).length ? '<table class="lit-tbl"><thead><tr><th>Vehicle type</th><th>Tank</th><th>Served</th><th>Est. liters</th></tr></thead><tbody>' +
      L.by_type.map(function (x) { return '<tr><td>' + escHtml(x.name) + '</td><td>' + (x.tank_liters === null ? h('notset') : n(x.tank_liters) + ' L') + '</td><td>' + n(x.served) + '</td><td><b>' + n(x.liters) + ' L</b></td></tr>'; }).join('') + '</tbody></table>' +
      (L.unknown ? '<p class="ov-note">' + h('unk', n(L.unknown)) + '</p>' : '') : '<p class="ov-note">' + h('noserved') + '</p>');
    put('recentActivity', data.activity.length ? data.activity.map(function (a) {
      return '<div class="ov-act"><b>' + escHtml(a.full_name) + '</b> ' + escHtml(a.action) + '<small>' + escHtml(new Date(String(a.created_at).replace(' ', 'T')).toLocaleString()) + '</small></div>';
    }).join('') : '<p class="ov-note">' + h('noact') + '</p>');
  }

  window.loadDashboard = function () {
    var mine = ++seq;
    return fetch(API + '?action=get_dashboard_stats', { cache: 'no-store' }).then(function (r) { return r.json(); }).then(function (d) {
      if (mine !== seq) return;
      if (!d.success) throw new Error('bad answer');
      data = d; failed = false; draw();
    }).catch(function () { if (mine === seq) { failed = true; data = null; draw(); } });
  };

  function words() {
    Array.prototype.forEach.call(document.querySelectorAll('[data-aw]'), function (x) { x.textContent = t(x.getAttribute('data-aw')); });
    el('amLang').textContent = am() ? 'EN' : 'አማ';
  }

  /* Phone: the other pages sit under "More". */
  var MORE = ['station', 'vehicles', 'reports', 'settings'];
  function closeMore() { var s = el('amSheet'); if (s) s.remove(); el('amMore').setAttribute('aria-expanded', 'false'); }
  function openMore() {
    var box = document.createElement('div'); box.id = 'amSheet'; box.className = 'am-sheet';
    box.innerHTML = '<div role="dialog" aria-modal="true" aria-label="' + h('more') + '">' + MORE.map(function (k) {
      var tab = document.querySelector('.am-tab[data-tab="' + k + '"]');
      return '<button type="button" data-more="' + k + '">' + tab.innerHTML + '</button>';
    }).join('') + '</div>';
    box.onclick = function (e) {
      var b = e.target.closest ? e.target.closest('[data-more]') : null;
      if (b) showTab(b.getAttribute('data-more'));
      closeMore();
    };
    document.body.appendChild(box);
    el('amMore').setAttribute('aria-expanded', 'true');
    box.querySelector('button').focus();
  }

  /* Narrow screens show a table row as a card: each cell carries its column's name. */
  function label() {
    Array.prototype.forEach.call(document.querySelectorAll('#mainPanel table.data-table'), function (tb) {
      var names = Array.prototype.map.call(tb.querySelectorAll('thead th'), function (x) { return x.textContent.trim(); });
      Array.prototype.forEach.call(tb.querySelectorAll('tbody tr'), function (tr) {
        if (tr.children.length !== names.length) return;
        Array.prototype.forEach.call(tr.children, function (td, i) { if (td.getAttribute('data-th') !== names[i]) td.setAttribute('data-th', names[i]); });
      });
    });
  }

  document.addEventListener('click', function (e) {
    if (!e.target.closest) return;
    var s = e.target.closest('[data-station]');
    if (s) { showTab('station'); window.madOpenStation(s.getAttribute('data-station')); return; }
    if (e.target.closest('#amMore')) { if (el('amSheet')) closeMore(); else openMore(); return; }
    if (e.target.closest('#amLang')) { try { localStorage.setItem('etel_lang', am() ? 'en' : 'am'); } catch (x) { /* not remembered */ } words(); draw(); }
  });
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape') closeMore(); });
  new MutationObserver(label).observe(el('mainPanel'), { childList: true, subtree: true });
  words(); label(); draw();
})();
