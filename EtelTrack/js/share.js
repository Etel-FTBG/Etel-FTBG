/* ETEL TRACK - the shared link page. One vehicle, until the link ends. No sign-in, no driver, no phone. */
(function () {
  var tok = (location.search.match(/[?&]t=([a-f0-9]{32})/) || [])[1] || '';
  var lang = localStorage.getItem('trk_lang') || 'en';
  var W = {
    en: { Speed: 'Speed', 'Last update': 'Last update', note: "You see only this vehicle. The driver's name and phone are not shown.", left: 'Shared with you for {x} more',
      moving: 'Moving', idle: 'Engine on, stopped', parked: 'Parked', offline: 'No signal', never: 'No signal yet', s: '{n} s ago', m: '{n} min ago', h: '{n} h ago', d: '{n} days ago',
      min: '{n} min', hm: '{h} h {m} min', days: '{n} days', ended: 'This link has ended.\nAsk the person who sent it for a new link.', bad: 'This link is not valid.',
      noconn: 'No connection. The place on the map may be old.', quiet: 'The vehicle has not sent anything for a while. You see its last known place.', nopos: 'No place has been sent yet.' },
    am: { Speed: 'ፍጥነት', 'Last update': 'መጨረሻ የታየው', note: 'የሚያዩት ይህን ተሽከርካሪ ብቻ ነው። የሹፌሩ ስምና ስልክ አይታይም።', left: 'ለተጨማሪ {x} ተጋርቶልዎታል',
      moving: 'በእንቅስቃሴ ላይ', idle: 'ሞተር በርቷል፣ ቆሟል', parked: 'ቆሟል', offline: 'ምልክት የለም', never: 'እስካሁን ምልክት የለም', s: 'ከ{n} ሰከንድ በፊት', m: 'ከ{n} ደቂቃ በፊት', h: 'ከ{n} ሰዓት በፊት', d: 'ከ{n} ቀን በፊት',
      min: '{n} ደቂቃ', hm: '{h} ሰዓት ከ{m} ደቂቃ', days: '{n} ቀናት', ended: 'ይህ ሊንክ ጊዜው አልቋል።\nየላከልዎትን ሰው አዲስ ሊንክ ይጠይቁ።', bad: 'ይህ ሊንክ ትክክል አይደለም።',
      noconn: 'ግንኙነት የለም። በካርታው ላይ ያለው ቦታ የቆየ ሊሆን ይችላል።', quiet: 'ተሽከርካሪው ለተወሰነ ጊዜ ምንም አልላከም። የሚያዩት መጨረሻ የታወቀበትን ቦታ ነው።', nopos: 'እስካሁን ቦታ አልተላከም።' }
  };
  var COL = { moving: '#0F7552', idle: '#8A6100', parked: '#1E4FA8' };
  var map = null, marker = null, line = null, first = true, timer = null, last = null, stopped = '', offline = false;
  function $(id) { return document.getElementById(id); }
  function w(k, o) { var s = (W[lang] || W.en)[k] || k; for (var n in (o || {})) { s = s.replace('{' + n + '}', o[n]); } return s; }
  function ago(ts) { if (!ts) { return '-'; } var s = Math.max(0, Math.floor(Date.now() / 1000) - ts); return s < 60 ? w('s', { n: s }) : (s < 3600 ? w('m', { n: Math.floor(s / 60) }) : (s < 86400 ? w('h', { n: Math.floor(s / 3600) }) : w('d', { n: Math.floor(s / 86400) }))); }
  function span(ts) { var s = Math.max(0, ts - Math.floor(Date.now() / 1000)); return s < 3600 ? w('min', { n: Math.ceil(s / 60) }) : (s < 86400 ? w('hm', { h: Math.floor(s / 3600), m: Math.floor((s % 3600) / 60) }) : w('days', { n: Math.floor(s / 86400) })); }

  function words() {
    document.documentElement.lang = lang;
    $('lang').textContent = lang === 'am' ? 'English' : 'አማርኛ';
    Array.prototype.forEach.call(document.querySelectorAll('[data-w]'), function (e) { e.textContent = w(e.getAttribute('data-w')); });
    if (stopped) { $('msg').textContent = w(stopped); }
    if (last) { draw(last); }
  }
  function stop(key) { stopped = key; clearInterval(timer); $('map').style.display = 'none'; $('card').style.display = 'none'; $('exp').textContent = ''; var m = $('msg'); m.style.display = 'flex'; m.textContent = w(key); }
  function draw(d) {
    last = d;
    $('plate').textContent = d.plate; $('lbl').textContent = d.label || ''; $('pic').innerHTML = TRK_VEH.svg(d.vtype);
    $('st').textContent = w(d.status); $('st').className = 'chip ' + d.status;
    var quiet = d.status === 'offline' || d.status === 'never';
    $('spd').textContent = quiet ? '-' : Math.round(d.speed) + ' km/h'; $('ago').textContent = ago(d.last_ts);
    $('exp').textContent = w('left', { x: span(d.expires) });
    var warn = offline ? 'noconn' : (d.lat === null ? 'nopos' : (d.status === 'offline' ? 'quiet' : ''));
    $('off').hidden = !warn; $('off').textContent = warn ? w(warn) : '';
    if (d.lat === null || !map) { return; }
    var ll = [d.lat, d.lng];
    var icon = L.divIcon({ className: '', iconSize: [64, 64], iconAnchor: [32, 32], html: '<div class="vm" style="--rot:' + Number(d.heading) + 'deg"><div class="veh">' + TRK_VEH.svg(d.vtype) + '</div></div>' });
    if (!marker) { marker = L.marker(ll, { icon: icon }).addTo(map); } else { marker.setLatLng(ll); marker.setIcon(icon); }
    if (line) { map.removeLayer(line); }
    if (d.trail && d.trail.length > 1) { line = L.polyline(d.trail, { color: COL[d.status] || '#1E4FA8', weight: 4, opacity: .75 }).addTo(map); }
    if (first) { map.setView(ll, 15); first = false; } else if (!map.getBounds().contains(ll)) { map.panTo(ll); }
  }
  function load() {
    fetch('api/share.php?t=' + tok, { cache: 'no-store' }).then(function (r) { return r.json(); }).then(function (j) {
      offline = false;
      if (j.success) { draw(j.data); } else if (j.message === 'This link has ended') { stop('ended'); } else if (j.message === 'This link is not valid') { stop('bad'); }
    }).catch(function () { offline = true; if (last) { draw(last); } else { $('off').hidden = false; $('off').textContent = w('noconn'); } });
  }

  $('lang').onclick = function () { lang = lang === 'am' ? 'en' : 'am'; localStorage.setItem('trk_lang', lang); words(); };
  words();
  if (!tok) { stop('bad'); return; }
  map = L.map('map', { zoomControl: true }).setView([7.0621, 38.4763], 13);
  L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', { maxZoom: 19, referrerPolicy: 'strict-origin-when-cross-origin', attribution: '&copy; OpenStreetMap' }).addTo(map);
  load(); timer = setInterval(load, 10000);
})();
