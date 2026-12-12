/* A drawn, simplified Hawassa map for mock-ups only (the real apps use Google Maps). Lake Hawassa on the west. */
window.hawassaMap = function (o) {
  o = o || {};
  var w = o.w || 390, h = o.h || 600, am = o.am;
  var L = function (en, a) { return am ? a : en; };
  var s = '<svg viewBox="0 0 390 600" width="' + w + '" height="' + h + '" preserveAspectRatio="xMidYMid slice" style="display:block" aria-label="Map">';
  s += '<rect width="390" height="600" fill="var(--map-land)"/>';
  // lake
  s += '<path d="M0 0H92C118 60 104 120 120 170 140 236 112 300 128 360 146 430 108 500 124 600H0Z" fill="var(--map-water)"/>';
  // parks
  s += '<path d="M128 360c40-8 70 6 80 40s-30 54-70 40z" fill="var(--map-park)"/><rect x="262" y="70" width="86" height="64" rx="10" fill="var(--map-park)"/>';
  // minor roads
  var minor = ['M150 0V600', 'M210 0V600', 'M270 0V600', 'M330 0V600', 'M120 100H390', 'M126 220H390', 'M130 330H390', 'M120 450H390', 'M124 540H390'];
  minor.forEach(function (d) { s += '<path d="' + d + '" stroke="var(--map-road-2)" stroke-width="5" fill="none"/>'; });
  // main roads
  s += '<path d="M118 160 C180 170 240 150 390 175" stroke="var(--map-road)" stroke-width="11" fill="none" stroke-linecap="round"/>';
  s += '<path d="M240 0 C236 120 248 260 236 380 C228 470 250 540 244 600" stroke="var(--map-road)" stroke-width="12" fill="none"/>';
  s += '<path d="M126 400 C200 392 300 410 390 396" stroke="var(--map-road)" stroke-width="9" fill="none"/>';
  // hex heat (driver / courier)
  if (o.hex) {
    var hx = [[300, 250, .55], [326, 265, .35], [300, 280, .4], [274, 265, .3], [190, 470, .45], [216, 485, .25], [190, 500, .3]];
    hx.forEach(function (c) {
      var x = c[0], y = c[1], r = 15, pts = [];
      for (var i = 0; i < 6; i++) { var a = Math.PI / 3 * i + Math.PI / 6; pts.push((x + r * Math.cos(a)).toFixed(1) + ',' + (y + r * Math.sin(a)).toFixed(1)); }
      s += '<polygon points="' + pts.join(' ') + '" fill="#F6C22B" fill-opacity="' + c[2] + '" stroke="#E0AC12" stroke-opacity=".7" stroke-width="1"/>';
    });
  }
  // labels
  var lab = function (x, y, t, sz) { s += '<text x="' + x + '" y="' + y + '" font-size="' + (sz || 13) + '" fill="var(--map-label)" font-family="var(--font)" font-weight="500">' + t + '</text>'; };
  lab(20, 300, L('Lake Hawassa', 'የሐዋሳ ሐይቅ'), 14);
  lab(250, 205, L('Piassa', 'ፒያሳ')); lab(282, 62, L('University', 'ዩኒቨርሲቲ')); lab(150, 380, L('Amora Gedel', 'አሞራ ገደል'));
  lab(262, 300, L('Tabor', 'ታቦር')); lab(160, 520, L('Atote', 'አቶቴ'));
  // route
  if (o.route) {
    s += '<path d="M300 260 C292 230 250 222 242 190 C236 168 206 166 176 168 C160 170 156 140 158 110" stroke="var(--blue-500)" stroke-width="5" fill="none" stroke-linecap="round" stroke-linejoin="round"/>';
    s += '<circle cx="300" cy="260" r="8" fill="#fff" stroke="var(--blue-500)" stroke-width="4"/>';
    s += '<g transform="translate(146 86)"><path d="M12 30s-10-9-10-17a10 10 0 0 1 20 0c0 8-10 17-10 17z" fill="var(--navy-900)" stroke="#fff" stroke-width="2"/><circle cx="12" cy="13" r="4" fill="#F6C22B"/></g>';
  }
  if (o.car) {
    s += '<g transform="translate(' + o.car[0] + ' ' + o.car[1] + ')"><circle r="15" fill="var(--navy-900)" stroke="#fff" stroke-width="3"/><path d="M-6 3 -4.5 -2.5A1.5 1.5 0 0 1 -3 -3.5h6a1.5 1.5 0 0 1 1.5 1L6 3v3h-12z" fill="#F6C22B"/></g>';
  }
  if (o.me) s += '<circle cx="' + o.me[0] + '" cy="' + o.me[1] + '" r="18" fill="var(--blue-500)" fill-opacity=".16"/><circle cx="' + o.me[0] + '" cy="' + o.me[1] + '" r="7" fill="var(--blue-500)" stroke="#fff" stroke-width="3"/>';
  return s + '</svg>';
};
