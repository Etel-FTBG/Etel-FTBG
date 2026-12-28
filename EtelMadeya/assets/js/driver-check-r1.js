/* Etel Madeya driver page: Check Position and the list of the station (moved out of driver-app-r8.js).
   Uses API, escHtml, plateHtml, vehPic, ICONS and currentLang of the page. */
(function () {
  'use strict';
  var shownPlate = '', pages = [], page = 1, info = { station: 'Station', list: 'normal' };

  /* [English, Amharic]. Amharic is a draft until a native reader checks it. */
  var W = {
    which: ['Which car is yours?', 'የትኛው መኪና የእርስዎ ነው?'],
    more: ['More than one car has this number. Tap your plate.', 'ይህ ቁጥር ያላቸው ከአንድ በላይ መኪናዎች አሉ። ሰሌዳዎን ይንኩ።'],
    vip: ['You are on the VIP list', 'በቪአይፒ ዝርዝር ውስጥ ነዎት'],
    waiting: ['You are on the waiting list', 'በመጠባበቂያ ዝርዝር ውስጥ ነዎት'],
    nonum: ['This list has no queue number. Ask the station staff.', 'ይህ ዝርዝር የወረፋ ቁጥር የለውም። የጣቢያውን ሠራተኛ ይጠይቁ።']
  };
  function tr(k) { var en = W[k][0], am = W[k][1]; return '<span data-t="' + en + '|' + am + '">' + (currentLang === 'am' ? am : en) + '</span>'; }
  function box() { return document.getElementById('positionResult'); }
  function note(text) { return '<div class="card"><div class="alert alert-warning">' + ICONS.error + ' ' + escHtml(text) + '</div></div>'; }
  function get(q) { return fetch(API + q).then(function (r) { return r.json(); }); }

  window.checkPosition = function (event) {
    if (event && event.preventDefault) event.preventDefault();
    window.checkPlateNow(document.getElementById('checkPlate').value.trim());
  };

  window.checkPlateNow = function (plate) {
    var out = box(); if (!out) return;
    out.innerHTML = '<div class="card"><p style="text-align:center;">Loading...</p></div>';
    get('&action=check_position&plate=' + encodeURIComponent(plate)).then(function (d) {
      if (window.madHandleAuth && madHandleAuth(d)) { out.innerHTML = ''; return; }
      if (d.success) { showCar(d.vehicle); loadList(d.vehicle); }
      else if (d.code === 'WHICH_CAR') showChoices(d.choices);
      else out.innerHTML = note(d.message || 'Vehicle not found in queue');
    }).catch(function () { out.innerHTML = note('Error checking position. Please try again.'); });
  };

  function showChoices(list) {
    var out = box();
    out.innerHTML = '<div class="card which-car"><h2 class="card-title">' + tr('which') + '</h2><p>' + tr('more') + '</p>' +
      list.map(function (c, i) { return '<button type="button" class="which-btn" data-i="' + i + '"><b>' + plateHtml(c.plate_number) + '</b><small>' + escHtml(c.station_name) + '</small></button>'; }).join('') + '</div>';
    Array.prototype.forEach.call(out.querySelectorAll('.which-btn'), function (b) { b.onclick = function () { window.checkPlateNow(list[+b.getAttribute('data-i')].plate_number); }; });
  }

  function showCar(v) {
    shownPlate = v.plate_number;
    var other = v.queue_type !== 'normal';
    var head = other
      ? '<h2 class="list-title">' + tr(v.queue_type === 'vip' ? 'vip' : 'waiting') + '</h2><p class="position-label">' + tr('nonum') + '</p>'
      : '<h2>Your Position</h2><div class="position-number">#' + v.position + '</div><p class="position-label">' + v.ahead + ' vehicles ahead of you</p>' +
        (v.alert ? '<div class="alert alert-warning">Your turn is coming soon! Please be ready.</div>' : '');
    box().innerHTML = '<div class="card"><div class="position-result">' + head +
      '<div class="vehicle-info"><p><strong>Plate:</strong> ' + plateHtml(v.plate_number) + '</p>' +
      '<p><strong>Vehicle Type:</strong> ' + escHtml(v.vehicle_type_name) + ' (' + escHtml(v.vehicle_type_name_am) + ')</p>' +
      '<p><strong>Queue Type:</strong> ' + escHtml(v.queue_type.toUpperCase()) + '</p>' +
      '<p><strong>Token:</strong> ' + escHtml(v.token) + '</p>' +
      '<p><strong>Station:</strong> ' + escHtml(v.station_name) + '</p></div>' +
      '<button type="button" id="checkRefresh" class="btn btn-primary">' + ICONS.refresh + ' Refresh</button></div></div><div id="activeQueueSection"></div>';
    document.getElementById('checkRefresh').onclick = function () { window.checkPlateNow(shownPlate); };
  }

  function loadList(v) {
    get('&action=driver_active_queue&controller_id=' + v.controller_id + '&list=' + encodeURIComponent(v.queue_type)).then(function (d) {
      if (window.madHandleAuth && madHandleAuth(d)) return;
      if (!d.success || !d.queue.length) return;
      pages = d.pages; page = 1;
      info = { station: d.station ? d.station.station_name : 'Station', list: d.list };
      for (var i = 0; i < pages.length; i++) if (pages[i].some(function (x) { return x.plate_number === shownPlate; })) { page = i + 1; break; }
      render();
    }).catch(function () { /* the car card is already shown */ });
  }

  function render() {
    var section = document.getElementById('activeQueueSection'); if (!section) return;
    var numbered = info.list === 'normal', data = pages[page - 1] || [];
    var title = info.list === 'vip' ? 'VIP list' : info.list === 'waiting' ? 'Waiting list' : 'Active Queue';
    var cell = '<th style="padding:8px;text-align:left;">';
    var rows = data.map(function (v) {
      var me = v.plate_number === shownPlate;
      return '<tr' + (me ? ' class="me" style="background:rgba(212,175,55,0.25);font-weight:bold;"' : '') + '>' + (numbered ? '<td>#' + escHtml(v.display_position) + '</td>' : '') +
        '<td>' + plateHtml(v.plate_number) + (me ? ' ← YOU' : '') + '</td><td>' + vehPic(v.icon, v.vehicle_type_name, 26) + ' ' + escHtml(v.vehicle_type_name) + '</td></tr>';
    }).join('');
    var nav = pages.length > 1 ? '<div class="queue-pages" style="text-align:center;margin-top:12px;"><strong>Import Page:</strong> ' +
      pages.map(function (x, i) { return '<button type="button" data-p="' + (i + 1) + '" style="padding:6px 14px;margin:2px;border:1px solid #d4af37;border-radius:6px;cursor:pointer;' + (i + 1 === page ? 'background:#d4af37;color:#000;' : '') + '">' + (i + 1) + '</button>'; }).join('') +
      '<div style="margin-top:6px;font-size:0.85em;opacity:0.7;">Page ' + page + ' of ' + pages.length + ' — ' + data.length + ' vehicles on this page</div></div>' : '';
    section.innerHTML = '<div class="card" style="margin-top:16px;"><h2 class="card-title">' + title + ' — ' + escHtml(info.station) + '</h2><div style="overflow-x:auto;">' +
      '<table style="width:100%;border-collapse:collapse;font-size:0.95em;"><thead><tr style="border-bottom:2px solid #d4af37;">' + (numbered ? cell + '#</th>' : '') + cell + 'Plate</th>' + cell + 'Type</th></tr></thead><tbody>' + rows + '</tbody></table></div>' + nav + '</div>';
    Array.prototype.forEach.call(section.querySelectorAll('.queue-pages button'), function (b) { b.onclick = function () { page = +b.getAttribute('data-p'); render(); }; });
  }
})();
