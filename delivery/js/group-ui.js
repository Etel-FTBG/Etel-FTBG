/* ETEL Group trip - shared look for the rider sheet and the driver box (premium cards).
   Gives js/ride-group.js and js/driver-group.js the same pieces: route line, seat chips, progress steps, avatars, pills.
   Both scripts still work without this file (they fall back to plain text), so it is optional. All text is escaped. */
(function () {
'use strict';
if (window.EtelGroupUI) return;
function esc(s) { return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'); }
function lang() { try { return localStorage.getItem('etel_lang') === 'am' ? 'am' : 'en'; } catch (e) { return 'en'; } }
var L = {
  en: { s1: 'Riders', s2: 'Driver', s3: 'On the way', s4: 'Done', taken: 'taken', free: 'free' },
  am: { s1: 'ተሳፋሪዎች', s2: 'ሹፌር', s3: 'በመንገድ', s4: 'ተጠናቋል', taken: 'ተይዟል', free: 'ክፍት' }
};
function t(k) { return (L[lang()] || L.en)[k] || L.en[k] || k; }
var PERSON = '<svg viewBox="0 0 24 24" width="15" height="15" aria-hidden="true"><circle cx="12" cy="8" r="4" fill="currentColor"/><path d="M4 21c0-4.4 3.6-7 8-7s8 2.6 8 7" fill="currentColor"/></svg>';
var RULES = [
  '{--gx-fg:#EDEDF5;--gx-mut:#AEB0C6;--gx-line:rgba(255,255,255,.14);--gx-card:rgba(255,255,255,.05);--gx-gold:#D4AF37;--gx-gold2:#F6E7B0;--gx-ink:#1a1a2e;--gx-ok:#58d68d;--gx-bad:#ff8a80}',
  '.gx-hero{display:flex;justify-content:space-between;align-items:flex-end;gap:10px;margin:10px 0 4px}',
  '.gx-price{font-size:26px;font-weight:800;line-height:1;letter-spacing:-.5px;color:var(--gx-gold2) !important;-webkit-text-fill-color:var(--gx-gold2) !important}',
  '.gx-cap{font-size:11.5px;color:var(--gx-mut) !important;-webkit-text-fill-color:var(--gx-mut) !important;line-height:1.4}',
  '.gx-route{position:relative;margin:8px 0 2px;padding-left:22px;display:flex;flex-direction:column;gap:9px}',
  '.gx-route:before{content:"";position:absolute;left:6px;top:9px;bottom:9px;width:2px;background:linear-gradient(var(--gx-gold),rgba(212,175,55,.25))}',
  '.gx-pt{position:relative;font-size:13.5px;font-weight:700;line-height:1.3;color:var(--gx-fg) !important;-webkit-text-fill-color:var(--gx-fg) !important}',
  '.gx-pt:before{content:"";position:absolute;left:-22px;top:3px;width:10px;height:10px;border-radius:50%;background:var(--gx-gold);box-shadow:0 0 0 3px rgba(212,175,55,.2)}',
  '.gx-pt.b:before{background:var(--gx-ink);border:2px solid var(--gx-gold);box-sizing:border-box;box-shadow:none}',
  '.gx-seats{display:flex;gap:5px;justify-content:flex-end}',
  '.gx-seat{width:26px;height:26px;border-radius:50%;display:flex;align-items:center;justify-content:center;border:1.5px dashed var(--gx-line);color:var(--gx-mut) !important}',
  '.gx-seat svg{fill:currentColor}.gx-seat.on{border:0;background:linear-gradient(135deg,#FFE9A8,#D4AF37);color:var(--gx-ink) !important}',
  '.gx-seat.me{box-shadow:0 0 0 2px var(--gx-ink),0 0 0 4px var(--gx-gold)}',
  '.gx-steps{display:flex;align-items:flex-start;margin:0 0 14px}',
  '.gx-step{flex:1;text-align:center;position:relative;font-size:10.5px;font-weight:700;color:var(--gx-mut) !important;-webkit-text-fill-color:var(--gx-mut) !important}',
  '.gx-step:before{content:"";display:block;width:12px;height:12px;border-radius:50%;margin:0 auto 5px;background:transparent;border:2px solid var(--gx-line);position:relative;z-index:1;box-sizing:border-box}',
  '.gx-step:after{content:"";position:absolute;top:5px;left:calc(50% + 8px);right:calc(-50% + 8px);height:2px;background:var(--gx-line)}',
  '.gx-step:last-child:after{display:none}',
  '.gx-step.done:before{background:var(--gx-gold);border-color:var(--gx-gold)}.gx-step.done:after{background:var(--gx-gold)}',
  '.gx-step.now{color:var(--gx-gold2) !important;-webkit-text-fill-color:var(--gx-gold2) !important}',
  '.gx-step.now:before{background:var(--gx-gold);border-color:var(--gx-gold);box-shadow:0 0 0 4px rgba(212,175,55,.25);animation:gxpulse 1.6s ease-in-out infinite}',
  '@keyframes gxpulse{50%{box-shadow:0 0 0 7px rgba(212,175,55,.08)}}',
  '.gx-av{width:34px;height:34px;border-radius:50%;flex:0 0 34px;display:flex;align-items:center;justify-content:center;font-size:13px;font-weight:800;background:linear-gradient(135deg,#2b2b45,#17172a);border:1.5px solid rgba(212,175,55,.55);color:var(--gx-gold2) !important;-webkit-text-fill-color:var(--gx-gold2) !important}',
  '.gx-av.me{background:linear-gradient(135deg,#FFE9A8,#D4AF37);color:var(--gx-ink) !important;-webkit-text-fill-color:var(--gx-ink) !important}',
  '.gx-pill{display:inline-block;padding:3px 10px;border-radius:999px;font-size:11px;font-weight:800;letter-spacing:.2px;border:1px solid rgba(212,175,55,.5);background:rgba(212,175,55,.14);color:var(--gx-gold2) !important;-webkit-text-fill-color:var(--gx-gold2) !important}',
  '.gx-pill.ok{border-color:rgba(88,214,141,.55);background:rgba(88,214,141,.14);color:var(--gx-ok) !important;-webkit-text-fill-color:var(--gx-ok) !important}',
  '.gx-pill.bad{border-color:rgba(255,138,128,.55);background:rgba(255,138,128,.14);color:var(--gx-bad) !important;-webkit-text-fill-color:var(--gx-bad) !important}',
  '.gx-row{display:flex;align-items:center;gap:10px;padding:8px 0}.gx-row+.gx-row{border-top:1px solid var(--gx-line)}',
  '.gx-grow{flex:1;min-width:0}.gx-name{font-weight:800;font-size:13.5px}',
  '.gx-tiles{display:flex;gap:8px;margin:10px 0}.gx-tile{flex:1;border:1px solid var(--gx-line);background:var(--gx-card);border-radius:12px;padding:8px 6px;text-align:center}',
  '.gx-tile b{display:block;font-size:15px;font-weight:800;color:var(--gx-gold2) !important;-webkit-text-fill-color:var(--gx-gold2) !important}',
  '.gx-call{display:inline-flex;align-items:center;justify-content:center;padding:8px 14px;border-radius:999px;font-weight:800;font-size:12.5px;text-decoration:none;background:linear-gradient(135deg,#FFE9A8,#D4AF37);color:var(--gx-ink) !important;-webkit-text-fill-color:var(--gx-ink) !important}',
  '.gx-chip{display:inline-block;padding:2px 8px;border-radius:8px;font-size:11.5px;font-weight:800;border:1px solid var(--gx-line);letter-spacing:.5px}',
  '.gx-card{box-shadow:0 8px 24px rgba(0,0,0,.28)}'
];
function css() {
  if (document.getElementById('gx-css')) return;
  var roots = ['#rgp-sheet', '#dgp'], out = '';
  roots.forEach(function (r, i) {
    out += RULES.map(function (x) { return x.charAt(0) === '{' ? r + x : (x.charAt(0) === '@' ? (i ? '' : x) : r + ' ' + x); }).join('');
  });
  out += 'body.light-mode #dgp{--gx-fg:#2a2110;--gx-mut:#6e6450;--gx-line:rgba(120,90,10,.22);--gx-card:rgba(255,255,255,.7);--gx-gold2:#7a5800;--gx-ink:#fff;--gx-ok:#1e8449;--gx-bad:#c0392b}' +
    'body.light-mode #dgp .gx-av{background:linear-gradient(135deg,#fff7dc,#f1dfa0)}body.light-mode #dgp .gx-card{box-shadow:none}';
  var s = document.createElement('style'); s.id = 'gx-css'; s.textContent = out; document.head.appendChild(s);
}
function initials(n) { var p = String(n || '?').trim().split(/\s+/); return (p[0].charAt(0) + (p[1] ? p[1].charAt(0) : '')).toUpperCase(); }
window.EtelGroupUI = {
  ready: true, esc: esc,
  css: css,
  route: function (a, b) { return '<div class="gx-route"><div class="gx-pt">' + esc(a || 'Starts near the driver') + '</div><div class="gx-pt b">' + esc(b || 'Set when you join') + '</div></div>'; },
  seats: function (total, riders, mine) {
    var o = '<div class="gx-seats" aria-label="' + esc(riders + '/' + total) + '">';
    for (var i = 0; i < total; i++) o += '<span class="gx-seat' + (i < riders ? ' on' : '') + (mine && i === 0 && riders > 0 ? ' me' : '') + '">' + PERSON + '</span>';
    return o + '</div>';
  },
  steps: function (state) {
    var idx = { open: 0, finding: 1, driver_coming: 2, on_trip: 3, done: 4 }[state];
    if (idx === undefined) return '';
    var names = [t('s1'), t('s2'), t('s3'), t('s4')], o = '<div class="gx-steps">';
    names.forEach(function (n, i) { o += '<div class="gx-step' + (i < idx ? ' done' : (i === idx ? ' now' : '')) + (idx === 4 ? ' done' : '') + '">' + esc(n) + '</div>'; });
    return o + '</div>';
  },
  avatar: function (name, me) { return '<span class="gx-av' + (me ? ' me' : '') + '">' + esc(initials(name)) + '</span>'; },
  pill: function (text, kind) { return '<span class="gx-pill' + (kind ? ' ' + kind : '') + '">' + esc(text) + '</span>'; }
};
css();
})();
