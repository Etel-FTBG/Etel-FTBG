/* ETEL TRACK - sensors (fuel, temperature, external power, door) and the Traccar link help */
(function () {
  var TRK = window.TRK, $ = TRK.$, esc = TRK.esc, t = TRK.t;
  var X = TRK.sens = {};

  function spark(pts, color) {
    if (!pts || pts.length < 2) { return '<div class="muted sp-empty">no history yet</div>'; }
    var w = 220, h = 38, min = Infinity, max = -Infinity, t0 = pts[0][0], t1 = pts[pts.length - 1][0];
    pts.forEach(function (p) { if (p[1] < min) { min = p[1]; } if (p[1] > max) { max = p[1]; } });
    if (max - min < 1) { max = min + 1; }
    var d = pts.map(function (p, i) {
      return (i ? 'L' : 'M') + (((p[0] - t0) / Math.max(1, t1 - t0)) * w).toFixed(1) + ' ' + (h - 3 - ((p[1] - min) / (max - min)) * (h - 6)).toFixed(1);
    }).join(' ');
    return '<svg class="spark" viewBox="0 0 ' + w + ' ' + h + '" preserveAspectRatio="none"><path d="' + d + '" fill="none" stroke="' + color + '" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"/></svg>';
  }

  X.card = function (host, vid) {
    host.innerHTML = '';
    TRK.api('sens_get', { vehicle_id: vid, hours: 24 }).then(function (r) {
      if (!document.body.contains(host) || !r.success) { return; }
      var L = r.data.latest, S = r.data.series, keys = Object.keys(L);
      if (!keys.length) {
        host.innerHTML = '<div class="card pad"><h3>Sensors</h3><div class="muted">No sensor data yet. Fuel level, temperature, door and external power show here when the tracker sends them.</div></div>';
        return;
      }
      var now = Math.floor(Date.now() / 1000), tm = r.data.temp_max;
      function tile(label, k, fmt, color, warn) {
        if (!L[k]) { return ''; }
        var old = now - L[k].ts > 3600;
        return '<div class="sens' + (warn ? ' warn' : '') + (old ? ' old' : '') + '"><small>' + label + '</small><b>' + fmt(L[k].v) + '</b>' +
          (k === 'fuel' ? '<div class="gauge"><i style="width:' + Math.max(2, Math.min(100, L[k].v)) + '%"></i></div>' : '') +
          (k !== 'door' ? spark(S[k], color) : '') + '<small class="muted">' + TRK.ago(L[k].ts) + '</small></div>';
      }
      host.innerHTML = '<div class="card pad"><h3>Sensors <small class="muted">last 24 hours</small></h3><div class="sens-grid">' +
        tile('Fuel level', 'fuel', function (v) { return Math.round(v) + ' %'; }, '#1E9E62', L.fuel && L.fuel.v <= 15) +
        tile('Temperature', 'temp', function (v) { return v.toFixed(1) + ' &deg;C'; }, '#3B6FD4', tm > 0 && L.temp && L.temp.v > tm) +
        tile('External power', 'pwr', function (v) { return v.toFixed(1) + ' V'; }, '#E39B1B', L.pwr && L.pwr.v < 5) +
        tile('Door', 'door', function (v) { return v ? 'Open' : 'Closed'; }, '#8A94A6', L.door && L.door.v === 1) +
        '</div></div>';
    });
  };

  // For admins: how to connect other tracker brands through Traccar
  X.connect = function () {
    TRK.api('traccar_info').then(function (r) {
      if (!r.success) { TRK.toast(r.message, 'bad'); return; }
      var d = r.data;
      var m = TRK.modal('Other tracker brands (Traccar)',
        '<p>Etel Track can also show trackers that are not ours (Teltonika, Concox, Queclink, Coban, Ruptela and 200+ more). They connect to a <b>Traccar</b> server, and Traccar forwards every position here.</p>' +
        '<p class="pill-line"><span class="st ' + (d.enabled ? 'ok' : 'expired') + '">' + (d.enabled ? 'Link is ON' : 'Link is OFF') + '</span> ' +
        (d.enabled ? d.vehicles + ' vehicle(s) have a tracker ID' + (d.last_ts ? ', last data ' + TRK.ago(d.last_ts) : '') : 'Put TRK_TRACCAR_KEY (24+ random characters) in api/config.php to switch it on.') + '</p>' +
        '<ol class="steps"><li>In Traccar\'s <code>traccar.xml</code> add: <code>forward.enable = true</code>, <code>forward.json = true</code> and</li></ol>' +
        '<label class="field"><span>forward.url</span><input readonly onclick="this.select()" value="' + esc(d.url) + '"></label>' +
        '<ol class="steps" start="2"><li>Replace <code>YOUR_TRK_TRACCAR_KEY</code> with your own key from <code>api/config.php</code>. Never share the key.</li>' +
        '<li>Open the vehicle profile, press Edit, and type the tracker\'s IMEI (the Traccar "identifier") in <b>Tracker ID</b>.</li></ol>' +
        '<div class="row end gap"><button class="btn" data-c2>' + t('Close') + '</button></div>', { cls: 'wide' });
      $('[data-c2]', m).onclick = TRK.closeModal;
    });
  };
})();
