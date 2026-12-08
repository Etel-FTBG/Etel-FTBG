// Group trip (rider sheet + driver card). Real scripts, small stand-in pages, fake API.
// NODE_PATH=/opt/node22/lib/node_modules node delivery/tests/ui_ride_group.js
const { chromium } = require('playwright'); const http = require('http'); const fs = require('fs'); const path = require('path');
let pass = 0; const fails = []; const t = (n, c, x) => { if (c) pass++; else fails.push(n + (x ? ' -> ' + x : '')); };
const ROOT = path.join(__dirname, '..', '..');
const RIDE_PAGE = '<!doctype html><html data-theme="light"><head><style>html[data-theme="light"] h3{color:#3A2A00!important}</style></head><body><div id="view-book"><input id="pickup-input" value="Pickup A"><input id="dropoff-input" value="Place B"><div class="pay-row"></div></div>' +
  '<script>window.RIDE={pickupLatLng:{lat:7.05,lng:38.49},dropoffLatLng:{lat:7.09,lng:38.52},lastRouteKm:5.5,selectedVtype:"car"};localStorage.setItem("etel_token","tk");</script><script src="/delivery/js/ride-group.js"></script></body></html>';
const DRV_PAGE = '<!doctype html><html><body><div id="page-requests"><p>requests</p><div id="requests-list"><div class="req-card" id="req-card-31"><div class="req-top">ETB 444</div></div><div class="req-card" id="req-card-32"><div class="req-top">ETB 90</div></div></div></div><script>localStorage.setItem("etel_token","tk");</script><script src="/delivery/js/driver-group.js"></script></body></html>';
const srv = http.createServer((q, r) => {
  const u = decodeURIComponent(q.url.split('?')[0]);
  if (u === '/ride') { r.setHeader('Content-Type', 'text/html'); return r.end(RIDE_PAGE); }
  if (u === '/driver') { r.setHeader('Content-Type', 'text/html'); return r.end(DRV_PAGE); }
  const f = path.join(ROOT, u.replace(/\.\./g, '')); fs.readFile(f, (e, d) => { if (e) { r.statusCode = 404; return r.end('no'); } r.setHeader('Content-Type', 'application/javascript'); r.end(d); });
});
const G = (o) => Object.assign({ id: 7, kind: 'rider', state: 'open', vehicle_type: 'car', pickup_address: 'Pickup A', dropoff_address: 'Place B', distance_km: 5.5, total_fare: 444, seats_total: 3, riders: 1, seats_left: 2,
  share_now: 444, share_if_join: 222, share_when_full: 148, fraction_when_full: '1/3', is_member: true, is_lead: true, is_creator: true, my_share: 444, can_join: false, can_book: false, ride_id: null,
  people: [{ name: 'Anna', me: true, lead: true, share: 444, pickup_address: 'Pickup A' }] }, o || {});
(async () => {
  await new Promise(res => srv.listen(0, '127.0.0.1', res)); const HOST = 'http://127.0.0.1:' + srv.address().port; const b = await chromium.launch();
  async function open(url, handler) {
    const ctx = await b.newContext({ viewport: { width: 390, height: 780 }, serviceWorkers: 'block' }); const pg = await ctx.newPage(); const calls = [];
    await pg.route('**/api/boot.php', async r => { const body = JSON.parse(r.request().postData() || '{}'); calls.push(body); const out = handler(body) || { success: true, data: {} }; return r.fulfill({ contentType: 'application/json', body: JSON.stringify(out) }); });
    await pg.goto(HOST + url); await pg.waitForTimeout(500); return { pg, ctx, calls };
  }
  // 1) rider, nothing yet
  let state = { mine: null };
  let o = await open('/ride', a => {
    if (a.action === 'ride_group_mine') return { success: true, data: { group: state.mine } };
    if (a.action === 'ride_group_quote') return { success: true, data: { total_fare: 444, distance_km: 5.5, options: [{ seats: 2, fraction: '1/2', share: 222 }, { seats: 3, fraction: '1/3', share: 148 }, { seats: 4, fraction: '1/4', share: 111 }] } };
    if (a.action === 'ride_group_nearby') return { success: true, data: { groups: [G({ id: 9, dropoff_lat: 7.12, dropoff_lng: 38.56, is_member: false, is_creator: false, is_lead: false, can_join: true, km_from_you: 0.4, riders: 1, seats_left: 2, people: [] })] } };
    if (a.action === 'ride_group_join_quote') return { success: true, data: { allowed: true, total_fare: 444, share: 222, riders_after: 2 } };
    if (a.action === 'ride_group_join') { state.mine = G({ id: 9, riders: 2, seats_left: 1, is_creator: false, is_lead: false, my_share: 222, share_now: 222, people: [{ name: 'Anna', me: false, lead: true, share: 222 }, { name: 'Me', me: true, lead: false, share: 222 }] }); return { success: true, data: { group: state.mine } }; }
    if (a.action === 'ride_group_create') { state.mine = G(); return { success: true, data: { group: state.mine } }; }
    if (a.action === 'ride_group_cancel' || a.action === 'ride_group_leave') { state.mine = null; return { success: true, data: { cancelled: true } }; }
  });
  t('Group trip button is on the Book tab', await o.pg.isVisible('#etel-group-btn'));
  await o.pg.click('#etel-group-btn'); await o.pg.waitForTimeout(500);
  t('sheet opens', await o.pg.isVisible('#rgp-sheet'));
  const txt = await o.pg.textContent('#rgp-sheet');
  t('nearby group shows the price if I join (ETB 222, 1/2) and seats left', /ETB 222/.test(txt) && /1\/2/.test(txt) && /2 seats left/.test(txt) && /ETB 148/.test(txt), txt.slice(0, 300));
  const lum = c => { const m = c.match(/\d+/g).map(Number); return 0.2126 * m[0] + 0.7152 * m[1] + 0.0722 * m[2]; };
  t('title stays light even when the page forces dark headings', lum(await o.pg.$eval('#rgp-sheet h3', e => getComputedStyle(e).color)) > 150);
  await o.pg.click('[data-rgp-tab=start]'); await o.pg.waitForTimeout(400);
  const seats = await o.pg.$$eval('[data-rgp-seat]', els => els.map(e => e.textContent.replace(/\s+/g, ' ')));
  t('start tab shows 2, 3, 4 seats with 1/2, 1/3, 1/4 and the share', seats.length === 3 && /1\/2/.test(seats[0]) && /ETB 222/.test(seats[0]) && /1\/4/.test(seats[2]) && /ETB 111/.test(seats[2]), JSON.stringify(seats));
  await o.pg.click('[data-rgp-seat="4"]'); await o.pg.click('[data-rgp=create]'); await o.pg.waitForTimeout(500);
  const cr = o.calls.filter(c => c.action === 'ride_group_create')[0];
  t('create sends the places, car and 4 seats', cr && cr.seats === 4 && cr.vehicle_type === 'car' && cr.pickup_lat === 7.05 && cr.route_km === 5.5, JSON.stringify(cr));
  t('after creating, My group shows state, my share and cancel', /Waiting for riders/.test(await o.pg.textContent('#rgp-sheet')) && await o.pg.isVisible('[data-rgp=cancel]'));
  t('the button now says My group trip (1/3)', /My group trip \(1\/3\)/.test(await o.pg.textContent('#etel-group-btn')));
  t('book button is hidden with only 1 rider', !(await o.pg.isVisible('[data-rgp=book]')));
  await o.pg.click('[data-rgp=cancel]'); await o.pg.waitForTimeout(400);
  t('cancel returns to the join/start tabs', await o.pg.isVisible('[data-rgp-tab=join]'));
  await o.pg.click('[data-rgp-tab=join]'); await o.pg.waitForTimeout(600);
  t('the card shows where I get off and what I pay', /You get off at/.test(await o.pg.textContent('#rgp-q-9')) && /ETB 222/.test(await o.pg.textContent('#rgp-q-9')), await o.pg.textContent('#rgp-q-9'));
  await o.pg.click('[data-rgp-join="9"]'); await o.pg.waitForTimeout(500);
  const jn = o.calls.filter(c => c.action === 'ride_group_join')[0];
  t('join sends the group and my pickup', jn && jn.group_id === 9 && jn.pickup_lat === 7.05, JSON.stringify(jn));
  t('join also sends my own drop-off place (set on the Book tab)', jn && jn.dropoff_lat === 7.09 && jn.dropoff_lng === 38.52, JSON.stringify(jn));
  const jq = o.calls.filter(c => c.action === 'ride_group_join_quote')[0];
  t('the card asked the server what my own drop-off costs', jq && jq.group_id === 9 && jq.dropoff_lat === 7.09, JSON.stringify(jq));
  t('after joining I see my 1/2 share and Leave', /ETB 222/.test(await o.pg.textContent('#rgp-sheet')) && await o.pg.isVisible('[data-rgp=leave]'));
  await o.ctx.close();
  // 2) a page with no places set: Start tab explains
  o = await open('/ride', a => (a.action === 'ride_group_mine' ? { success: true, data: { group: null } } : { success: true, data: { groups: [] } }));
  await o.pg.evaluate(() => { window.RIDE.pickupLatLng = null; });
  await o.pg.click('#etel-group-btn'); await o.pg.click('[data-rgp-tab=start]'); await o.pg.waitForTimeout(300);
  t('without places the Start tab says set pick-up and drop-off first', /Set your pick-up and drop-off/.test(await o.pg.textContent('#rgp-sheet')));
  t('and there is no create button', !(await o.pg.isVisible('[data-rgp=create]')));
  await o.ctx.close();
  // 2b) live map: a stand-in google.maps records markers; the driver moves between refreshes
  let live = G({ state: 'driver_coming', riders: 2, seats_left: 1, is_creator: false, is_lead: false, my_share: 222, driver: { name: 'Dawit', plate: 'AA1' },
    driver_pos: { lat: 7.06, lng: 38.495 }, stops: [{ n: 1, me: false, lat: 7.05, lng: 38.49 }, { n: 2, me: true, lat: 7.052, lng: 38.492 }],
    dropoff_lat: 7.09, dropoff_lng: 38.52, pickup_lat: 7.05, pickup_lng: 38.49, people: [{ name: 'Anna', me: false, lead: true, share: 222 }, { name: 'Me', me: true, lead: false, share: 222 }] });
  o = await open('/ride', a => (a.action === 'ride_group_mine' ? { success: true, data: { group: live } } : { success: true, data: {} }));
  await o.pg.evaluate(() => {
    window.__mk = []; window.__fit = 0;
    window.google = { maps: { SymbolPath: { CIRCLE: 0 }, Map: function () { this.fitBounds = function () { window.__fit++; }; },
      Marker: function (op) { const m = { pos: op.position, label: op.label, icon: op.icon, map: op.map, setPosition(p) { m.pos = p; }, setMap(x) { m.map = x; } }; window.__mk.push(m); return m; },
      LatLngBounds: function () { this.extend = function () {}; }, event: { trigger() {} } } };
  });
  await o.pg.click('#etel-group-btn'); await o.pg.waitForTimeout(700);
  t('a map slot is shown once the driver is coming', await o.pg.isVisible('#rgp-map-slot'));
  let mk = await o.pg.evaluate(() => window.__mk.filter(m => m.map).map(m => ({ lat: m.pos.lat, lng: m.pos.lng, t: m.label && m.label.text })));
  t('map has the driver, 2 numbered stops and the drop-off', mk.length === 4 && mk.some(m => m.lat === 7.06) && mk.filter(m => m.t === '1' || m.t === '2').length === 2 && mk.some(m => m.t === 'B'), JSON.stringify(mk));
  const mine2 = await o.pg.evaluate(() => window.__mk.filter(m => m.map && m.icon && m.icon.fillColor === '#D4AF37').length);
  t('my own stop is the gold one', mine2 === 1, mine2);
  live = Object.assign({}, live, { driver_pos: { lat: 7.07, lng: 38.5 } });
  await o.pg.waitForTimeout(7600);
  const drv = await o.pg.evaluate(() => window.__mk.filter(m => m.label && m.label.text && m.label.text.length > 1 && m.map).map(m => m.pos.lat));
  t('the driver marker moves on the next refresh (7.06 to 7.07)', drv.length === 1 && drv[0] === 7.07, JSON.stringify(drv));
  t('the map is fitted once, not on every refresh', await o.pg.evaluate(() => window.__fit) === 1);
  live = Object.assign({}, live, { drops: [{ n: 1, me: false, lat: 7.09, lng: 38.52 }, { n: 2, me: true, lat: 7.07, lng: 38.50 }] });
  await o.pg.waitForTimeout(7600);
  const dm = await o.pg.evaluate(() => window.__mk.filter(m => m.map && m.icon && (m.icon.fillColor === '#1FA463' || m.icon.fillColor === '#B8860B')).map(m => m.label.text + ':' + m.icon.fillColor));
  t('separate drop-offs: one numbered green marker per rider (mine darker gold) and no single B', dm.length === 2 && dm.indexOf('2:#B8860B') >= 0 && dm.indexOf('1:#1FA463') >= 0, JSON.stringify(dm));
  await o.ctx.close();
  // 3) driver card
  let dmine = null;
  o = await open('/driver', a => {
    if (a.action === 'driver_group_mine') return { success: true, data: { group: dmine } };
    if (a.action === 'driver_group_cancel') { dmine = null; return { success: true, data: { cancelled: true } }; }
  });
  t('driver sees the post button on the Requests tab', await o.pg.isVisible('#dgp [data-g=open]'));
  await o.pg.click('#dgp [data-g=open]');
  t('the post form has destination, seats and leave-in', await o.pg.isVisible('#dgp-dest') && await o.pg.isVisible('#dgp-seats') && await o.pg.isVisible('#dgp-in'));
  await o.pg.click('#dgp [data-g=send]'); await o.pg.waitForTimeout(200);
  t('posting without choosing a place is refused in the page (nothing sent)', /Pick a place/.test(await o.pg.textContent('#dgp')) && o.calls.filter(c => c.action === 'driver_group_post').length === 0);
  await o.ctx.close();
  dmine = G({ kind: 'driver', state: 'driver_coming', riders: 2, seats_left: 1, is_creator: true, my_share: null, people: [
    { name: 'Bela', me: false, lead: true, share: 222, pickup_address: 'Pickup B', phone: '+251900000001', pickup_lat: 7.05, pickup_lng: 38.49 },
    { name: 'Chala', me: false, lead: false, share: 222, pickup_address: 'Pickup C', phone: '+251900000002', pickup_lat: 7.06, pickup_lng: 38.5 }] });
  o = await open('/driver', a => (a.action === 'driver_group_mine' ? { success: true, data: { group: dmine } } : { success: true, data: { cancelled: true } }));
  const dt = await o.pg.textContent('#dgp');
  t('driver card lists both riders with the cash to collect', /Bela/.test(dt) && /Chala/.test(dt) && /ETB 222/.test(dt) && /1 seat left/.test(dt), dt.slice(0, 300));
  const links = await o.pg.$$eval('#dgp a', els => els.map(e => e.getAttribute('href')));
  t('navigate and call links are there for each rider', links.filter(h => /google\.com\/maps\/dir/.test(h)).length === 2 && links.filter(h => /^tel:/.test(h)).length === 2, JSON.stringify(links));
  t('cancel shows while the trip has not started', await o.pg.isVisible('#dgp [data-g=cancel]'));
  await o.ctx.close();
  // 4) the "Group trip" label in the driver's request list
  o = await open('/driver', a => {
    if (a.action === 'driver_group_tags') { const tags = {}; if (a.ride_ids.indexOf(31) >= 0) tags['31'] = { group_id: 5, kind: 'rider', riders: 3, seats: 3, share: 148, drops: 2 }; if (a.ride_ids.indexOf(33) >= 0) tags['33'] = { group_id: 6, kind: 'driver', riders: 2, seats: 3, share: 222, drops: 1 }; return { success: true, data: { tags } }; }
    return { success: true, data: { group: null } };
  });
  const tg = await o.pg.$$eval('#requests-list .req-card', els => els.map(e => (e.querySelector('.dgp-tag') || {}).textContent || ''));
  t('only the group request gets the Group trip label', /Group trip/.test(tg[0]) && tg[1] === '', JSON.stringify(tg));
  t('the label says riders, the equal share and the number of drop-offs', /3 riders share this fare/.test(tg[0]) && /ETB 148 each/.test(tg[0]) && /2 drop-offs/.test(tg[0]), tg[0]);
  const ask = o.calls.filter(c => c.action === 'driver_group_tags')[0];
  t('it asked the server about the shown rides only', ask && ask.ride_ids.length === 2 && ask.ride_ids.indexOf(31) >= 0 && ask.ride_ids.indexOf(32) >= 0, JSON.stringify(ask));
  await o.pg.evaluate(() => { document.getElementById('requests-list').innerHTML = '<div class="req-card" id="req-card-33"><div class="req-top">ETB 444</div></div>'; });
  await o.pg.waitForTimeout(700);
  const tg2 = await o.pg.$$eval('#requests-list .req-card', els => els.map(e => (e.querySelector('.dgp-tag') || {}).textContent || ''));
  t('when the app redraws the list the label comes back on the new card (no drop-offs text for one drop-off)', /2 riders share/.test(tg2[0]) && !/drop-offs/.test(tg2[0]), JSON.stringify(tg2));
  await o.ctx.close();
  await b.close(); srv.close();
  console.log(fails.length ? fails.join('\n') + '\n' + fails.length + ' FAILED' : 'ALL PASS\n' + pass + ' checks passed'); process.exit(fails.length ? 1 : 0);
})();
