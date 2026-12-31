/* ETEL Admin - "ETEL app" > Native Driver > "Test week". By week and by driver: trips, kilometres, kilometres joined by a straight line, saved points that came late,
   ride alerts sent and opened, requests that ended with no answer. Read only, no phone numbers. A dash = not counted yet in that week.
   Data: admin_driver_week_report (api/lib/driver_test_week.php). Owner admins only. Needs js/admin-etel-driver.js. */
(function () {
'use strict';
var K = window.AdminKit;
if (!K || window.ETELDriverWeek) return;
var esc = K.esc;
var S = { data: null, err: '', all: null, more: false };
function repaint() { if (window.ETELHubApps) window.ETELHubApps.repaint(); }
function css() {
  if (document.getElementById('hw-css')) return;
  var s = document.createElement('style'); s.id = 'hw-css';
  s.textContent = [
    '.hd-card.hw-box::before{display:none!important}',   // no light sweep over a long list of numbers
    '.hw-week{border-top:1px solid var(--line);padding-top:12px;display:flex;flex-direction:column;gap:10px}.hw-week h4{margin:0;font-size:14px}',
    '.hw-drv{background:var(--soft);border-radius:14px;padding:12px}.hw-drv>b{font-size:15px;overflow-wrap:anywhere}.hw-tag{font-size:11.5px;color:var(--mute);margin-left:8px}',
    '.hw-nums{display:grid;grid-template-columns:repeat(auto-fill,minmax(118px,1fr));gap:10px 14px;margin:8px 0 0}',
    '.hw-nums div{display:flex;flex-direction:column}.hw-nums dt{font-size:12px;color:var(--mute);order:2}.hw-nums dd{margin:0;font-size:17px;font-weight:700;font-variant-numeric:tabular-nums}'
  ].join('');
  document.head.appendChild(s);
}
function num(v, dec) { return v === null || v === undefined ? '-' : Number(v).toFixed(dec || 0); }
function day(iso) { var p = iso.split('-'); return new Date(Date.UTC(+p[0], p[1] - 1, +p[2])); }
function weekName(iso, i) {
  var a = day(iso), b = new Date(a.getTime() + 6 * 864e5);
  var f = function (d) { return d.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', timeZone: 'UTC' }); };
  return (i === 0 ? 'This week, ' : i === 1 ? 'Last week, ' : '') + f(a) + ' to ' + f(b);
}
function cell(label, value) { return '<div><dt>' + label + '</dt><dd>' + value + '</dd></div>'; }
function driver(d) {
  var part = d.gap_km && d.km > 0 ? ' (' + (100 * d.gap_km / d.km).toFixed(1) + '%)' : '';
  return '<div class="hw-drv"><b>' + esc(d.name) + '</b>' + (d.test ? '<span class="hw-tag">test driver</span>' : '') + (d.points ? '<span class="hw-tag">App GPS used</span>' : '') +
    '<dl class="hw-nums">' + cell('Trips', num(d.trips)) + cell('Km counted', num(d.km, 1)) + cell('Km by straight line', num(d.gap_km, 1) + part) +
    cell('Points from the app', num(d.points)) + cell('Points sent late', num(d.late_points)) +
    cell('Holes in the GPS', num(d.holes)) + cell('Km in these holes', num(d.hole_km, 1)) + cell('Late points put back', num(d.put_back)) +
    (d.phone_got === null || d.phone_got === undefined ? '' : cell('Points the phone gave', num(d.phone_got)) + cell('Of these, counted', num(d.phone_used)) + cell('Given in the wrong order', num(d.phone_older))) +
    cell('Ride alerts sent', num(d.alerts)) + cell('Alerts to the ETEL app', num(d.app_alerts)) + cell('Alerts opened by a tap', num(d.opened)) +
    cell('Requests with no answer', num(d.no_answer)) + '</dl></div>';
}
function view() {
  css();
  var h = '<div class="hd-card hw-box"><h3>Test week</h3>';
  if (S.err) return h + '<p class="hd-note">' + esc(S.err) + '</p></div>';
  if (!S.data) return h + K.skeleton(2) + '</div>';
  var weeks = S.data.weeks;
  var hasTest = weeks.some(function (w) { return w.drivers.some(function (d) { return d.test; }); });
  var all = S.all === null ? !hasTest : S.all;
  h += '<p class="hd-note">Compare the weeks before and after App GPS. A dash means: not counted yet in that week. "Straight line" = no position for ' + S.data.late_seconds +
    ' seconds or more, so the road between is not known. "Hole" = the car moved, but no position came for ' + (S.data.hole_seconds || 15) +
    ' seconds or more. If the phone gave few points, the phone makes the holes. If the phone gave many and few are counted, they are lost on the way. "No answer" = the request ended without a driver, and this driver did not accept, decline or offer a price.</p>' +
    '<div class="ak-seg" role="radiogroup" aria-label="Which drivers">' + [['0', 'Chosen drivers'], ['1', 'All drivers']].map(function (m) {
      var on = (m[0] === '1') === all;
      return '<button type="button" role="radio" aria-checked="' + on + '" class="' + (on ? 'on' : '') + '" data-hw-all="' + m[0] + '">' + m[1] + '</button>';
    }).join('') + '</div>';
  weeks.slice(0, S.more ? weeks.length : 4).forEach(function (w, i) {
    var list = w.drivers.filter(function (d) { return all || d.test; });
    h += '<div class="hw-week"><h4>' + weekName(w.week, i) + '</h4>' + (list.length ? list.map(driver).join('') : '<p class="hd-note">Nothing in this week.</p>') + '</div>';
  });
  if (!S.more && weeks.length > 4) h += '<button type="button" class="ak-btn" data-hw-more>Show older weeks</button>';
  return h + '</div>';
}
function load() {
  return K.api('admin_driver_week_report', {}).then(function (r) {
    if (!K.okRes(r)) { S.err = K.failText(r, 'Could not load the test week.'); S.data = null; }
    else { S.err = ''; S.data = K.data(r); }
    repaint();
  });
}
/* True when the tap was for this card. */
function click(e) {
  var a = e.target.closest('[data-hw-all]');
  if (a) { S.all = a.getAttribute('data-hw-all') === '1'; repaint(); return true; }
  if (e.target.closest('[data-hw-more]')) { S.more = true; repaint(); return true; }
  return false;
}
window.ETELDriverWeek = { view: view, load: load, click: click };
})();
