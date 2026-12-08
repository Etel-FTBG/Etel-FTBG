// Group trip: pay my share from the Etel Pay wallet (js/ride-group-pay.js). Real scripts, small stand-in page, fake API and fake Etel Pay.
// NODE_PATH=/opt/node22/lib/node_modules node delivery/tests/ui_ride_group_pay.js
const { chromium } = require('playwright'); const http = require('http'); const fs = require('fs'); const path = require('path');
let pass = 0; const fails = []; const t = (n, c, x) => { if (c) pass++; else fails.push(n + (x ? ' -> ' + x : '')); };
const ROOT = path.join(__dirname, '..', '..');
const PAGE = '<!doctype html><html><body><div id="view-book"><input id="pickup-input" value="Pickup A"><input id="dropoff-input" value="Place B"><div class="pay-row"></div></div>' +
  '<div id="arrived-ride-content"></div>' +
  '<script>window.RIDE={pickupLatLng:{lat:7.05,lng:38.49},dropoffLatLng:{lat:7.09,lng:38.52},lastRouteKm:5.5,selectedVtype:"car"};localStorage.setItem("etel_token","tk");localStorage.setItem("etel_user",JSON.stringify({phone:"+251911000001"}));' +
  'window.__full=[];window.openEtelPayWallet=function(r,f){window.__full.push([r,f]);};window.confirmPayment=function(){};window.prompt=function(){return "9876";};</script>' +
  '<script src="/delivery/js/ride-group.js"></script><script src="/delivery/js/ride-group-pay.js"></script></body></html>';
const srv = http.createServer((q, r) => {
  const u = decodeURIComponent(q.url.split('?')[0]);
  if (u === '/ride') { r.setHeader('Content-Type', 'text/html'); return r.end(PAGE); }
  const f = path.join(ROOT, u.replace(/\.\./g, '')); fs.readFile(f, (e, d) => { if (e) { r.statusCode = 404; return r.end('no'); } r.setHeader('Content-Type', 'application/javascript'); r.end(d); });
});
const G = (o) => Object.assign({ id: 7, kind: 'rider', state: 'on_trip', vehicle_type: 'car', pickup_address: 'Pickup A', dropoff_address: 'Place B', distance_km: 5.5, total_fare: 444, seats_total: 3, riders: 3, seats_left: 0,
  share_now: 148, share_if_join: 111, share_when_full: 148, fraction_when_full: '1/3', is_member: true, is_lead: false, is_creator: false, my_share: 148, can_join: false, can_book: false, ride_id: 55,
  wallet_ok: true, i_paid: false, wallet_paid: 0, cash_to_collect: 444, people: [{ name: 'Anna', me: false, lead: true, share: 148 }, { name: 'Me', me: true, lead: false, share: 148 }] }, o || {});
(async () => {
  await new Promise(res => srv.listen(0, '127.0.0.1', res)); const HOST = 'http://127.0.0.1:' + srv.address().port; const b = await chromium.launch();
  async function open(handler) {
    const ctx = await b.newContext({ viewport: { width: 390, height: 780 }, serviceWorkers: 'block' }); const pg = await ctx.newPage(); const calls = []; const pay = [];
    await pg.route('**/Etel.Pay/**', async r => { const body = JSON.parse(r.request().postData() || '{}'); pay.push(body); const out = body.action === 'ep_login_etelid' ? { success: true, data: { token: 'EPTOK' } } : { success: true, data: { tx_ref: 'EP-TX-123456' } }; return r.fulfill({ contentType: 'application/json', body: JSON.stringify(out) }); });
    await pg.route('**/api/boot.php**', async r => { const url = r.request().url(); const body = JSON.parse(r.request().postData() || '{}'); if (/get_etelpay_merchant/.test(url)) { calls.push({ action: 'get_etelpay_merchant' }); return r.fulfill({ contentType: 'application/json', body: JSON.stringify({ success: true, data: { phone: '+251900009999' } }) }); }
      calls.push(body); const out = handler(body) || { success: true, data: {} }; return r.fulfill({ contentType: 'application/json', body: JSON.stringify(out) }); });
    await pg.goto(HOST + '/ride'); await pg.waitForTimeout(600); return { pg, ctx, calls, pay };
  }
  // 1) the My group sheet
  let grp = G();
  let o = await open(a => {
    if (a.action === 'ride_group_mine') return { success: true, data: { group: grp } };
    if (a.action === 'ride_group_pay_wallet') { grp = G({ i_paid: true, wallet_ok: false, wallet_paid: 148, cash_to_collect: 296, people: [{ name: 'Anna', me: false, lead: true, share: 148 }, { name: 'Me', me: true, lead: false, share: 148, paid: true }] }); return { success: true, data: { group: grp } }; }
  });
  await o.pg.click('#etel-group-btn'); await o.pg.waitForTimeout(900);
  t('on the road, My group shows the pay-by-wallet button with my share', await o.pg.isVisible('[data-rgpay]') && /ETB 148/.test(await o.pg.textContent('#rgp-pay')), await o.pg.textContent('#rgp-body'));
  await o.pg.click('[data-rgpay]'); await o.pg.waitForTimeout(900);
  const send = o.pay.filter(p => p.action === 'ep_send')[0];
  t('it sent exactly my share (148) to the merchant with the ride note', send && send.amount === 148 && send.receiver === '+251900009999' && send.note === 'ETEL Ride #55', JSON.stringify(send));
  t('the PIN went only to Etel Pay (login call), not to our server', o.pay.some(p => p.action === 'ep_login_etelid' && p.pin === "9876") && !JSON.stringify(o.calls).includes("9876"), JSON.stringify(o.calls));
  const pc = o.calls.filter(c => c.action === 'ride_group_pay_wallet')[0];
  t('then it told our server the group and the transfer reference', pc && pc.group_id === 7 && pc.wallet_tx_ref === 'EP-TX-123456', JSON.stringify(pc));
  await o.pg.waitForTimeout(900);
  t('after paying: "You paid", no second button, cash left for the others', /You paid your share/.test(await o.pg.textContent('#rgp-body')) && !(await o.pg.$('[data-rgpay]')) && /ETB 296/.test(await o.pg.textContent('#rgp-pay')), await o.pg.textContent('#rgp-body'));
  t('the pending-transfer note is cleared after success', await o.pg.evaluate(() => localStorage.getItem('etel_pending_group_tx_7')) === null);
  await o.ctx.close();
  // 2) wallet switched off for this rider: nothing is offered
  grp = G({ wallet_ok: false });
  o = await open(a => (a.action === 'ride_group_mine' ? { success: true, data: { group: grp } } : null));
  await o.pg.click('#etel-group-btn'); await o.pg.waitForTimeout(900);
  t('wallet off: no pay button at all', !(await o.pg.$('[data-rgpay]')) && !(await o.pg.$('#rgp-pay')));
  await o.ctx.close();
  // 3) the organiser's arrived screen: the whole-fare wallet button is taken over
  grp = G({ is_creator: true, is_lead: true });
  o = await open(a => (a.action === 'ride_group_mine' ? { success: true, data: { group: grp } } : (a.action === 'ride_group_pay_wallet' ? { success: true, data: { group: grp } } : null)));
  await o.pg.evaluate(() => { document.getElementById('arrived-ride-content').innerHTML = '<button onclick="confirmPayment(55,\'cash\')">Pay Cash - ETB 444</button><button onclick="openEtelPayWallet(55,444)">Etel Pay</button>'; });
  await o.pg.waitForTimeout(900);
  const labels = await o.pg.$$eval('#arrived-ride-content button', els => els.map(e => e.textContent.replace(/\s+/g, ' ')));
  t('arrived screen: the cash button says finish trip with my share, the wallet button says my share', /Finish trip/.test(labels[0]) && /ETB 148/.test(labels[0]) && /ETB 148/.test(labels[1]), JSON.stringify(labels));
  await o.pg.evaluate(() => window.openEtelPayWallet(55, 444)); await o.pg.waitForTimeout(900);
  t('the whole-fare wallet payment is never started for a group ride', await o.pg.evaluate(() => window.__full.length) === 0, await o.pg.evaluate(() => JSON.stringify(window.__full)));
  t('instead my share is paid (ep_send 148)', o.pay.some(p => p.action === 'ep_send' && p.amount === 148));
  await o.ctx.close();
  // 4) a normal ride is untouched: the original wallet function still runs
  grp = null;
  o = await open(a => (a.action === 'ride_group_mine' ? { success: true, data: { group: null } } : null));
  await o.pg.evaluate(() => { document.getElementById('arrived-ride-content').innerHTML = '<button onclick="openEtelPayWallet(9,120)">Etel Pay</button>'; });
  await o.pg.waitForTimeout(600);
  await o.pg.evaluate(() => window.openEtelPayWallet(9, 120)); await o.pg.waitForTimeout(600);
  t('a normal ride still goes to the normal wallet payment', await o.pg.evaluate(() => JSON.stringify(window.__full)) === '[[9,120]]', await o.pg.evaluate(() => JSON.stringify(window.__full)));
  await o.ctx.close();
  // 5) cannot know if it is a group trip (network down): nothing is sent
  o = await open(a => (a.action === 'ride_group_mine' ? { success: false, message: 'down' } : null));
  await o.pg.evaluate(() => { document.getElementById('arrived-ride-content').innerHTML = '<button onclick="openEtelPayWallet(9,120)">Etel Pay</button>'; });
  await o.pg.waitForTimeout(600);
  await o.pg.evaluate(() => window.openEtelPayWallet(9, 120)); await o.pg.waitForTimeout(600);
  t('if the group check fails, no money is sent and the normal payment is not started', await o.pg.evaluate(() => window.__full.length) === 0 && o.pay.length === 0);
  await o.ctx.close();
  await b.close(); srv.close();
  console.log(fails.length ? fails.join('\n') + '\n' + fails.length + ' FAILED' : 'ALL PASS\n' + pass + ' checks passed'); process.exit(fails.length ? 1 : 0);
})();
