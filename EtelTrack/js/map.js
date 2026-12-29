/* ETEL TRACK - map helpers (Leaflet). Used by Live, Zones and Replay. */
(function () {
  var TRK = window.TRK;
  var ARROW = '<svg viewBox="0 0 24 24"><path d="M12 2l7 19-7-4-7 4z"/></svg>';
  var DOT = '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="5"/></svg>';
  var HAWASSA = [7.0621, 38.4763];

  // Leaflet can run a queued redraw after its map was removed (the canvas is gone then). Skip such a redraw.
  if (window.L && L.Canvas && !L.Canvas.prototype._trkGuard) {
    var oldRedraw = L.Canvas.prototype._redraw;
    L.Canvas.include({ _trkGuard: true, _redraw: function () {
      if (!this._ctx) { this._redrawRequest = null; return; }
      return oldRedraw.call(this);
    } });
  }

  var LAYERS = {
    map: { url: 'https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', opt: { maxZoom: 19, referrerPolicy: 'strict-origin-when-cross-origin', attribution: '&copy; OpenStreetMap' } },
    sat: { url: 'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}', opt: { maxZoom: 18, attribution: 'Imagery &copy; Esri' } }
  };

  TRK.map = {
    HAWASSA: HAWASSA,
    // Create a map inside element $el. Returns { map, setLayer(name), toggleLayer() }.
    create: function (el) {
      var m = L.map(el, { zoomControl: false, attributionControl: true, preferCanvas: true }).setView(HAWASSA, 13);
      L.control.zoom({ position: 'bottomleft' }).addTo(m);
      var cur = localStorage.getItem('trk_layer') || 'map', tiles = null;
      function set(n) {
        cur = n; localStorage.setItem('trk_layer', n);
        if (tiles) { m.removeLayer(tiles); }
        tiles = L.tileLayer(LAYERS[n].url, LAYERS[n].opt).addTo(m);
      }
      set(cur);
      function zl() { el.classList.toggle('zl', m.getZoom() >= 14); }
      m.on('zoomend', zl); zl();
      return { map: m, setLayer: set, toggleLayer: function () { set(cur === 'map' ? 'sat' : 'map'); },
        // Leaving a page while the map is still zooming made Leaflet fail in a timer. Stop the animation first.
        destroy: function () { try { m.stop(); m._animatingZoom = false; var rd = m._renderer; if (rd && rd._redrawRequest) { L.Util.cancelAnimFrame(rd._redrawRequest); rd._redrawRequest = null; } m.remove(); if (rd && rd._redrawRequest) { L.Util.cancelAnimFrame(rd._redrawRequest); rd._redrawRequest = null; } } catch (e) { } } };
    },
    icon: function (v, selected) {
      var st = TRK.STATUS[v.status] || TRK.STATUS.never;
      var moving = v.status === 'moving';
      var html = '<div class="vm ' + v.status + (selected ? ' sel' : '') + (v.sos ? ' sos' : '') + '" style="--c:' + st.color + ';--rot:' + (v.heading || 0) + 'deg">' +
        (v.sos ? '<span class="alarm"></span>' : (selected ? '<span class="halo"></span>' : '')) + (moving ? '<span class="pulse"></span>' : '') +
        '<div class="veh">' + (window.TRK_VEH ? TRK_VEH.svg(v.vtype) : '') + '</div>' +
        '<span class="lbl">' + (v.sos ? TRK.esc(TRK.t('Emergency')) + ' · ' : '') + TRK.esc(v.plate) + '</span></div>';
      return L.divIcon({ html: html, className: '', iconSize: [64, 64], iconAnchor: [32, 32] });
    },
    // Colour of a speed on the green-amber-red scale (0 to limit*1.3)
    speedColor: function (s, limit) {
      var r = Math.max(0, Math.min(1, s / ((limit || 80) * 1.25)));
      return r < 0.5 ? '#0F7552' : (r < 0.8 ? '#C98A00' : '#B3261E');
    },
    zoneStyle: function (z) {
      var c = z.rule === 'enter' ? '#1E4FA8' : (z.rule === 'exit' ? '#0F7552' : '#C98A00');
      return { color: c, weight: 2, fillColor: c, fillOpacity: .12, dashArray: z.active ? null : '6 6' };
    },
    drawZone: function (z, group) {
      var layer = null;
      if (z.shape === 'circle' && z.data) { layer = L.circle([z.data.lat, z.data.lng], Object.assign({ radius: z.data.r }, TRK.map.zoneStyle(z))); }
      else if (z.shape === 'polygon' && z.data && z.data.points) { layer = L.polygon(z.data.points, TRK.map.zoneStyle(z)); }
      if (layer) {
        layer.bindTooltip(TRK.esc(z.name) + ' (' + (z.rule === 'both' ? 'enter + exit' : z.rule) + ')', { sticky: true });
        layer.addTo(group);
      }
      return layer;
    },
    // Standard layer-switch + fit buttons placed into $box
    controls: function (box, api, onFit) {
      box.innerHTML = '<button class="icon-btn" data-k="layer" title="Map / Satellite" aria-label="Switch map or satellite">' + TRK.icon('layers') + '</button>' +
        (onFit ? '<button class="icon-btn" data-k="fit" title="Fit all" aria-label="Fit all">' + TRK.icon('target') + '</button>' : '');
      TRK.$('[data-k=layer]', box).onclick = api.toggleLayer;
      if (onFit) { TRK.$('[data-k=fit]', box).onclick = onFit; }
    }
  };
})();
