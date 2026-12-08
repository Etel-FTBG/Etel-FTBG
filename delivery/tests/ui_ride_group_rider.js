// Group trip: rider tools (js/ride-group-rider.js). Real scripts, small stand-in page, fake API.
// NODE_PATH=/opt/node22/lib/node_modules node delivery/tests/ui_ride_group_rider.js
const { chromium } = require('playwright'); const http = require('http'); const fs = require('fs'); const path = require('path');
let pass = 0; const fails = []; const t = (n, c, x) => { if (c) pass++; else fails.push(n + (x ? ' -> ' + x : '')); };
const ROOT = path.join(__dirname, '..', '..');
const PAGE = '<!doctype html><html><body><div id="view-book"><input id="pickup-input" value="Pickup A"><input id="dropoff-input" value="Midway <b>X</b>"><div class="pay-row"></div></div>' +
  '<script>window.RIDE={pickupLatLng:{lat:7.05,lng:38.49},lastRouteKm:5.5,selectedVtype:"car"};localStorage.setItem("etel_token","tk");localStorage.setItem("etel_user",JSON.stringify({phone:"+251911000001"}));window.__toasts=[];window.toast=function(m){window.__toasts.push(m)};</script>' +
  '<script src="/delivery/js/group-ui.js"></script><script src="/delivery/js/ride-group.js"></script><script src="/delivery/js/ride-group-rider.js"></script></body></html>';
const srv = http.createServer((q, r) => {
  const u = decodeURIComponent(q.url.split('?')[0]);
  if (u === '/ride') { r.setHeader('Content-Type', 'text/html'); return r.end(PAGE); }
  const f = path.join(ROOT, u.replace(/\.\./g, '')); fs.readFile(f, (e, d) => { if (e) { r.statusCode = 404; return r.end('no'); } r.setHeader('Content-Type', 'application/javascript'); r.end(d); });
});
const G = { id: 7, kind: 'driver', state: 'driver_coming', pickup_address: 'A', dropoff_address: 'B', pickup_lat: 7.05, pickup_lng: 38.49, dropoff_lat: 7.09, dropoff_lng: 38.52, total_fare: 120, my_share: 60, seats_total: 3, riders: 2, seats_left: 1,
  people: [{ name: 'Me', me: true, lead: true, share: 60 }, { name: 'Sam', me: false, share: 60 }], is_member: true, is_creator: false, locked: true, i_paid: false, ride_id: 55,
  driver: { name: 'Abebe', plate: 'AA 123', vehicle: 'white Vitz', rating: 4.6, rating_count: 12, trips: 80 } };
(async () => {
  await new Promise(res => srv.listen(0, '127.0.0.1', res)); const HOST = 'http://127.0.0.1:' + srv.address().port; const b = await chromium.launch();
  const ctx = await b.newContext({ viewport: { width: 390, height: 780 }, serviceWorkers: 'block' }); const pg = await ctx.newPage(); const calls = []; const lines = []; let rated = false;
  await pg.route('**/api/boot.php**', async r => { const body = JSON.parse(r.request().postData() || '{}'); calls.push(body); let out = { success: true, data: {} };
    if (body.action === 'ride_group_mine') out = { success: true, data: { group: G } };
    if (body.action === 'ride_group_nearby') out = { success: true, data: { groups: [] } };
    if (body.action === 'ride_group_chat_list') out = { success: true, data: { messages: lines.filter(m => m.id > (body.after_id || 0)) } };
    if (body.action === 'ride_group_chat_send') { lines.push({ id: lines.length + 1, me: true, driver: false, name: 'Me', text: body.text }); out = { success: true, data: { id: lines.length } }; }
    if (body.action === 'ride_group_to_rate') out = { success: true, data: { group: rated ? null : { id: 9, pickup_address: 'A', dropoff_address: 'B', my_share: 50, driver: { name: 'Kebede' } } } };
    if (body.action === 'ride_group_rate') { rated = true; out = { success: true, data: { rated: true } }; }
    if (body.action === 'ride_get_share_link') out = { success: true, data: { share_url: 'https://x.test/share.html?t=abc' } };
    return r.fulfill({ contentType: 'application/json', body: JSON.stringify(out) }); });
  await pg.addInitScript(() => { window.__shared = null; navigator.share = function (d) { window.__shared = d; return Promise.resolve(); }; window.confirm = function () { return true; }; });
  await pg.goto(HOST + '/ride'); await pg.waitForTimeout(500);
  await pg.click('#etel-group-btn'); await pg.waitForTimeout(1200);
  t('the rider tools card is shown in My group', await pg.isVisible('#rgr'));
  const card = await pg.innerText('#rgr');
  t('it shows the driver rating, count and trips', /4\.6/.test(card) && /12/.test(card) && /80/.test(card), card);
  t('it says the driver closed the seats', /closed the seats/i.test(card), card);
  await pg.click('[data-rgr="share"]'); await pg.waitForTimeout(500);
  const sh = await pg.evaluate(() => window.__shared);
  t('share trip gives the live link and the route', sh && /share\.html\?t=abc/.test(sh.text) && /A -> B/.test(sh.text), JSON.stringify(sh));
  await pg.click('[data-rgr="drop"]'); await pg.waitForTimeout(200);
  t('change drop-off without a place on the Book tab says so', (await pg.evaluate(() => window.__toasts.join('|'))).indexOf('Book tab') >= 0);
  await pg.evaluate(() => { window.RIDE.dropoffLatLng = { lat: 7.07, lng: 38.5 }; });
  await pg.click('[data-rgr="drop"]'); await pg.waitForTimeout(500);
  const dc = calls.filter(c => c.action === 'ride_group_change_drop')[0];
  t('change drop-off sends the new place', dc && dc.group_id === 7 && dc.dropoff_lat === 7.07 && dc.dropoff_lng === 38.5, JSON.stringify(dc));
  await pg.click('[data-rgr="chat"]'); await pg.waitForTimeout(700);
  t('the chat opens with an input', await pg.isVisible('#rgr-text'));
  await pg.fill('#rgr-text', 'half typed <i>x</i>');
  await pg.waitForTimeout(8500);   // the sheet repaints every 7 seconds
  t('the typed text survives the repaint', (await pg.inputValue('#rgr-text')) === 'half typed <i>x</i>' && await pg.isVisible('#rgr'));
  await pg.fill('#rgr-text', 'I am here <b>now</b>'); await pg.click('[data-rgr="send"]'); await pg.waitForTimeout(700);
  const cs = calls.filter(c => c.action === 'ride_group_chat_send')[0];
  t('sending posts the text', cs && cs.group_id === 7 && cs.text === 'I am here <b>now</b>', JSON.stringify(cs));
  t('the sent line is shown as plain text (no html injected)', (await pg.innerText('#rgr-log')).indexOf('<b>now</b>') >= 0 && (await pg.locator('#rgr-log b').count()) === 1);
  t('the input is empty after sending', (await pg.inputValue('#rgr-text')) === '');
  t('no rating card on top of the open group sheet', !(await pg.isVisible('#rgr-rate').catch(() => false)));
  await pg.click('[data-rgp="close"]'); await pg.waitForTimeout(2500);
  t('the rating card appears after the sheet is closed', await pg.isVisible('#rgr-rate'));
  await pg.click('#rgr-rate [data-star="4"]'); await pg.waitForTimeout(600);
  const rc = calls.filter(c => c.action === 'ride_group_rate')[0];
  t('tapping 4 stars sends 4 for that group', rc && rc.group_id === 9 && rc.stars === 4, JSON.stringify(rc));
  t('the rating card goes away', !(await pg.isVisible('#rgr-rate').catch(() => false)));
  await b.close(); srv.close();
  console.log(pass + ' passed, ' + fails.length + ' failed'); fails.forEach(f => console.log('  FAIL ' + f)); process.exit(fails.length ? 1 : 0);
})();
