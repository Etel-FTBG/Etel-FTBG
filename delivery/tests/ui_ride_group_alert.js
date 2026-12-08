// Group trip: "Tell me about group trips near me" (js/ride-group-alert.js). Real scripts, small stand-in page, fake API.
// NODE_PATH=/opt/node22/lib/node_modules node delivery/tests/ui_ride_group_alert.js
const { chromium } = require('playwright'); const http = require('http'); const fs = require('fs'); const path = require('path');
let pass = 0; const fails = []; const t = (n, c, x) => { if (c) pass++; else fails.push(n + (x ? ' -> ' + x : '')); };
const ROOT = path.join(__dirname, '..', '..');
const PAGE = '<!doctype html><html><body><div id="view-book"><input id="pickup-input" value="Pickup A"><input id="dropoff-input" value="Place B"><div class="pay-row"></div></div>' +
  '<script>window.RIDE={pickupLatLng:{lat:7.05,lng:38.49},dropoffLatLng:{lat:7.09,lng:38.52},lastRouteKm:5.5,selectedVtype:"car"};localStorage.setItem("etel_token","tk");localStorage.setItem("etel_user",JSON.stringify({phone:"+251911000001"}));</script>' +
  '<script src="/delivery/js/ride-group.js"></script><script src="/delivery/js/ride-group-alert.js"></script></body></html>';
const srv = http.createServer((q, r) => {
  const u = decodeURIComponent(q.url.split('?')[0]);
  if (u === '/ride') { r.setHeader('Content-Type', 'text/html'); return r.end(PAGE); }
  const f = path.join(ROOT, u.replace(/\.\./g, '')); fs.readFile(f, (e, d) => { if (e) { r.statusCode = 404; return r.end('no'); } r.setHeader('Content-Type', 'application/javascript'); r.end(d); });
});
(async () => {
  await new Promise(res => srv.listen(0, '127.0.0.1', res)); const HOST = 'http://127.0.0.1:' + srv.address().port; const b = await chromium.launch();
  const ctx = await b.newContext({ viewport: { width: 390, height: 780 }, serviceWorkers: 'block' }); const pg = await ctx.newPage(); const calls = []; let on = false;
  await pg.route('**/api/boot.php**', async r => { const body = JSON.parse(r.request().postData() || '{}'); calls.push(body); let out = { success: true, data: {} };
    if (body.action === 'ride_group_watch') { if (body.on !== undefined) on = !!body.on; out = { success: true, data: { on } }; }
    if (body.action === 'ride_group_mine') out = { success: true, data: { group: null } };
    if (body.action === 'ride_group_nearby') out = { success: true, data: { groups: [] } };
    return r.fulfill({ contentType: 'application/json', body: JSON.stringify(out) }); });
  await pg.goto(HOST + '/ride'); await pg.waitForTimeout(500);
  await pg.click('#etel-group-btn'); await pg.waitForTimeout(900);
  t('the Join tab shows the alert switch, off', await pg.isVisible('#rga-cb') && !(await pg.isChecked('#rga-cb')));
  await pg.click('#rga-cb'); await pg.waitForTimeout(500);
  const onCall = calls.filter(c => c.action === 'ride_group_watch' && c.on === 1)[0];
  t('switching on sends my position', onCall && onCall.lat === 7.05 && onCall.lng === 38.49, JSON.stringify(onCall));
  t('the switch stays on', await pg.isChecked('#rga-cb'));
  await pg.click('[data-rgp-tab="start"]'); await pg.waitForTimeout(400);
  t('the switch is not shown on the Start tab', !(await pg.isVisible('#rga-cb').catch(() => false)));
  await pg.click('[data-rgp-tab="join"]'); await pg.waitForTimeout(700);
  t('back on Join the switch is still on', await pg.isChecked('#rga-cb'));
  await pg.click('#rga-cb'); await pg.waitForTimeout(500);
  const offCall = calls.filter(c => c.action === 'ride_group_watch' && c.on === 0)[0];
  t('switching off sends off', !!offCall && !(await pg.isChecked('#rga-cb')), JSON.stringify(offCall));
  await b.close(); srv.close();
  console.log(pass + ' passed, ' + fails.length + ' failed'); fails.forEach(f => console.log('  FAIL ' + f)); process.exit(fails.length ? 1 : 0);
})();
