// Group trip premium look (js/group-ui.js with js/ride-group.js and js/driver-group.js). Stand-in pages, fake API.
// NODE_PATH=/opt/node22/lib/node_modules node delivery/tests/ui_group_look.js
const { chromium } = require('playwright'); const http = require('http'); const fs = require('fs'); const path = require('path');
let pass = 0; const fails = []; const t = (n, c, x) => { if (c) pass++; else fails.push(n + (x ? ' -> ' + x : '')); };
const ROOT = path.join(__dirname, '..', '..');
const RPAGE = '<!doctype html><html><body><div id="view-book"><input id="pickup-input" value="Bole"><input id="dropoff-input" value="Mexico"></div><script>window.RIDE={pickupLatLng:{lat:9,lng:38.76},dropoffLatLng:{lat:9.02,lng:38.74},selectedVtype:"car"};localStorage.setItem("etel_token","t");</script><script src="/delivery/js/group-ui.js"></script><script src="/delivery/js/ride-group.js"></script></body></html>';
const DPAGE = '<!doctype html><html><body><div id="page-requests"><div id="req-sheet"><div id="active-ride-container"></div><div id="requests-list"></div></div></div><script>localStorage.setItem("etel_token","t");window.ETEL={api:"/api/boot.php"}</script><script src="/delivery/js/group-ui.js"></script><script src="/delivery/js/driver-group.js"></script></body></html>';
const G = (o) => Object.assign({ id: 7, kind: 'driver', state: 'driver_coming', vehicle_type: 'car', pickup_address: 'Bole <b>x</b>', dropoff_address: 'Mexico Square', distance_km: 5.5, total_fare: 444, seats_total: 4, riders: 2, seats_left: 2, share_now: 222, share_if_join: 148, share_when_full: 111, fraction_when_full: '1/4',
  is_member: true, is_lead: false, is_creator: false, my_share: 222, can_join: false, can_book: false, ride_id: 55, driver: { name: 'Dawit Bekele', plate: 'AA 3-45821', vehicle: 'Vitz', phone: '+251911000002' },
  people: [{ name: 'Anna Org', me: false, lead: true, share: 222, pickup_address: 'Bole' }, { name: 'Me Rider', me: true, lead: false, share: 222, pickup_address: 'Edna' }], cash_to_collect: 444, wallet_paid: 0 }, o || {});
const srv = http.createServer((q, r) => { const u = q.url.split('?')[0]; if (u === '/r') { r.setHeader('Content-Type', 'text/html'); return r.end(RPAGE); } if (u === '/d') { r.setHeader('Content-Type', 'text/html'); return r.end(DPAGE); }
  fs.readFile(path.join(ROOT, u.replace(/\.\./g, '')), (e, d) => { if (e) { r.statusCode = 404; return r.end(); } r.setHeader('Content-Type', 'application/javascript'); r.end(d); }); });
(async () => { await new Promise(res => srv.listen(0, '127.0.0.1', res)); const H = 'http://127.0.0.1:' + srv.address().port; const b = await chromium.launch();
  async function open(url, state, extra) { const ctx = await b.newContext({ viewport: { width: 390, height: 820 } }); const pg = await ctx.newPage(); const errs = []; pg.on('pageerror', e => errs.push(e.message));
    await pg.route('**/api/boot.php**', r => { const a = JSON.parse(r.request().postData() || '{}').action; let d = {}; if (a === 'ride_group_mine' || a === 'driver_group_mine') d = { group: G(Object.assign({ state }, extra)) }; r.fulfill({ contentType: 'application/json', body: JSON.stringify({ success: true, data: d }) }); });
    await pg.goto(H + url); await pg.waitForTimeout(700); return { pg, ctx, errs }; }
  let o = await open('/r', 'driver_coming'); await o.pg.click('#etel-group-btn'); await o.pg.waitForTimeout(800);
  t('rider sheet: progress steps with the current step marked', (await o.pg.locator('#rgp-sheet .gx-step').count()) === 4 && (await o.pg.locator('#rgp-sheet .gx-step.now').innerText()) === 'On the way');
  t('rider sheet: route line, 4 seat chips (2 taken), avatars', (await o.pg.locator('#rgp-sheet .gx-pt').count()) === 2 && (await o.pg.locator('#rgp-sheet .gx-seat').count()) === 4 && (await o.pg.locator('#rgp-sheet .gx-seat.on').count()) === 2 && (await o.pg.locator('#rgp-sheet .gx-av').count()) >= 3);
  t('rider sheet: my price, driver name, plate and call link are shown', /ETB 222/.test(await o.pg.innerText('#rgp-body')) && /Dawit Bekele/.test(await o.pg.innerText('#rgp-body')) && /AA 3-45821/.test(await o.pg.innerText('#rgp-body')) && (await o.pg.locator('a.gx-call[href="tel:+251911000002"]').count()) === 1);
  t('server text is escaped (no injected tag)', (await o.pg.locator('#rgp-body b', { hasText: 'x' }).count()) === 0 && /Bole <b>x<\/b>/.test(await o.pg.innerText('#rgp-body')));
  t('no script errors (rider)', o.errs.length === 0, o.errs.join(';')); await o.ctx.close();
  o = await open('/r', 'cancelled'); await o.pg.click('#etel-group-btn').catch(() => {}); await o.pg.waitForTimeout(600);
  t('a cancelled trip shows a red pill and no progress steps', (await o.pg.locator('#rgp-sheet .gx-pill.bad').count()) === 1 && (await o.pg.locator('#rgp-sheet .gx-steps').count()) === 0); await o.ctx.close();
  o = await open('/d', 'on_trip');
  t('driver box: steps, fare tiles, seat chips and avatars', (await o.pg.locator('#dgp .gx-step').count()) === 4 && (await o.pg.locator('#dgp .gx-tile').count()) === 3 && (await o.pg.locator('#dgp .gx-seat').count()) === 4 && (await o.pg.locator('#dgp .gx-av').count()) === 2);
  t('driver box: the box is below nothing hidden and still has the cancel/navigate controls', (await o.pg.locator('#dgp [data-g="cancel"]').count()) === 0 && (await o.pg.locator('#dgp a.g-b').count()) >= 2);
  t('no script errors (driver)', o.errs.length === 0, o.errs.join(';')); await o.ctx.close();
  await b.close(); srv.close(); console.log(pass + ' passed, ' + fails.length + ' failed'); fails.forEach(f => console.log('  FAIL ' + f)); process.exit(fails.length ? 1 : 0); })();
