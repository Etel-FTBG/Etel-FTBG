/* ETEL TRACK - top-view vehicle pictures for the map (car, bus, truck, ambulance, motorbike).
   Each picture points UP (north) and is turned by the heading. The body takes the colour var(--c) (set by the status).
   Used by the Live map, Replay and the public share page. */
(function () {
  var GLASS = '#10223F', TYRE = '#1B1F2A', OUT = 'stroke:#fff;stroke-width:2;stroke-linejoin:round';
  var B = 'fill:var(--c,#8A94A6);' + OUT;          // body
  function r(x, y, w, h, rx, st) { return '<rect x="' + x + '" y="' + y + '" width="' + w + '" height="' + h + '" rx="' + (rx || 0) + '" style="' + st + '"/>'; }
  function p(d, st) { return '<path d="' + d + '" style="' + st + '"/>'; }
  function tyres(ys, x1, x2, w, h) { return ys.map(function (y) { return r(x1, y, w, h, 2, 'fill:' + TYRE) + r(x2, y, w, h, 2, 'fill:' + TYRE); }).join(''); }
  var HL = 'fill:#FFF6C8';
  var SHAPES = {
    car: tyres([11, 42], 4, 31, 5, 11) + r(7, 3, 26, 58, 11, B) +
      p('M11 21Q20 15 29 21L27 28H13Z', 'fill:' + GLASS) + r(11, 28, 18, 13, 3, 'fill:#fff;fill-opacity:.28') + p('M13 41H27L29 47Q20 52 11 47Z', 'fill:' + GLASS) +
      '<ellipse cx="13" cy="7" rx="2.6" ry="1.8" style="' + HL + '"/><ellipse cx="27" cy="7" rx="2.6" ry="1.8" style="' + HL + '"/>',
    bus: tyres([10, 28, 46], 3, 32, 5, 11) + r(6, 2, 28, 60, 7, B) +
      r(9, 6, 22, 9, 3, 'fill:' + GLASS) + r(10, 19, 20, 8, 2, 'fill:#fff;fill-opacity:.3') + r(10, 30, 20, 8, 2, 'fill:#fff;fill-opacity:.3') + r(10, 41, 20, 8, 2, 'fill:#fff;fill-opacity:.3') +
      r(9, 54, 22, 4, 2, 'fill:' + GLASS) + '<circle cx="12" cy="4.5" r="1.6" style="' + HL + '"/><circle cx="28" cy="4.5" r="1.6" style="' + HL + '"/>',
    truck: tyres([8, 40, 50], 4, 31, 5, 9) + r(8, 2, 24, 22, 6, B) + r(11, 7, 18, 8, 3, 'fill:' + GLASS) +
      r(6, 26, 28, 36, 3, 'fill:#EEF2F8;' + OUT) + r(9, 29, 22, 30, 2, 'fill:#10223F;fill-opacity:.1') + r(6, 25, 28, 2.5, 1, 'fill:var(--c,#8A94A6)'),
    ambulance: tyres([11, 42], 4, 31, 5, 11) + r(7, 3, 26, 58, 9, B) +
      p('M11 18Q20 13 29 18L27 24H13Z', 'fill:' + GLASS) + r(11, 26, 18, 22, 3, 'fill:#fff') +
      p('M18 29H22V33H26V37H22V41H18V37H14V33H18Z', 'fill:#D6372E') + r(11, 24, 8, 3, 1, 'fill:#D6372E') + r(21, 24, 8, 3, 1, 'fill:#1F56D6') +
      p('M13 50H27L28 55Q20 58 12 55Z', 'fill:' + GLASS) + '<ellipse cx="13" cy="6.5" rx="2.4" ry="1.7" style="' + HL + '"/><ellipse cx="27" cy="6.5" rx="2.4" ry="1.7" style="' + HL + '"/>',
    motorbike: r(18, 2, 4, 15, 2, 'fill:' + TYRE) + r(18, 46, 4, 15, 2, 'fill:' + TYRE) +
      '<ellipse cx="20" cy="27" rx="7" ry="13" style="' + B + '"/>' + r(7, 15, 26, 3.5, 1.7, 'fill:' + TYRE + ';' + OUT.replace('2', '1.2')) +
      '<ellipse cx="20" cy="33" rx="9.5" ry="5" style="fill:' + GLASS + ';stroke:#fff;stroke-width:1.2"/><circle cx="20" cy="33" r="4.4" style="fill:#fff"/>'
  };
  var SIZE = { car: [31, 50], bus: [35, 56], truck: [34, 54], ambulance: [32, 51], motorbike: [27, 43] };

  window.TRK_VEH = {
    // The SVG text for a type (unknown types draw as a car)
    svg: function (type) {
      var t = SHAPES[type] ? type : 'car', s = SIZE[t];
      return '<svg viewBox="0 0 40 64" width="' + s[0] + '" height="' + s[1] + '" aria-hidden="true" style="overflow:visible;display:block">' + SHAPES[t] + '</svg>';
    }
  };
})();
