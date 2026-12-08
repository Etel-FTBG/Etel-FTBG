// Driver Group trip tools: close seats, message riders, remove a rider (js/driver-group.js). Stand-in page, fake API.
// NODE_PATH=/opt/node22/lib/node_modules node delivery/tests/ui_driver_group_tools.js
const { chromium } = require('playwright'); const fs = require('fs'); const path = require('path');
let pass = 0; const fails = []; const t = (n, c, x) => { if (c) pass++; else fails.push(n + (x ? ' -> ' + x : '')); };
const SRC = fs.readFileSync(path.join(__dirname, '../js/driver-group.js'), 'utf8');
const PAGE = '<!doctype html><html><body><div id="page-requests"><div id="req-sheet"><div id="active-ride-container"></div><div id="requests-list"></div></div></div></body></html>';
const G = (o) => Object.assign({ id: 7, kind: 'driver', state: 'driver_coming', pickup_address: 'Bole', dropoff_address: 'Mexico', total_fare: 444, seats_total: 3, riders: 2, seats_left: 1, share_when_full: 148, fraction_when_full: '1/3', locked: false, cash_to_collect: 444, wallet_paid: 0,
  people: [{ user_id: 11, name: 'Anna', share: 222, pickup_address: 'A', phone: '+2519' }, { user_id: 12, name: 'Bela', share: 222, pickup_address: 'B' }] }, o || {});
(async () => {
  const b = await chromium.launch();
  async function open(state, extra) { const ctx = await b.newContext({ viewport: { width: 390, height: 900 } }); const pg = await ctx.newPage(); const calls = []; const dialogs = []; const errs = []; pg.on('pageerror', e => errs.push(e.message));
    pg.on('dialog', async d => { dialogs.push(d.type() + ':' + d.message()); if (d.type() === 'prompt') await d.accept('I am 5 minutes away'); else await d.accept(); });
    await pg.route('http://etel.test/', r => r.fulfill({ contentType: 'text/html', body: PAGE }));
    await pg.route('http://etel.test/api/boot.php', r => { const body = JSON.parse(r.request().postData() || '{}'); calls.push(body); let d = {};
      if (body.action === 'driver_group_mine') d = { group: G(Object.assign({ state }, extra)) };
      if (body.action === 'driver_group_lock') d = { group: G({ state, locked: !!body.locked }) };
      if (body.action === 'driver_group_remove_rider') d = { group: G({ state, riders: 1, people: [{ user_id: 12, name: 'Bela', share: 444, pickup_address: 'B' }] }) };
      if (body.action === 'driver_group_message') d = { sent: 2 };
      r.fulfill({ contentType: 'application/json', body: JSON.stringify({ success: true, data: d }) }); });
    await pg.goto('http://etel.test/'); await pg.evaluate(() => { localStorage.setItem('etel_token', 't'); window.ETEL = { api: 'http://etel.test/api/boot.php' }; }); await pg.addScriptTag({ content: SRC }); await pg.waitForTimeout(700); return { pg, ctx, calls, dialogs, errs }; }
  let o = await open('driver_coming');
  t('before the trip: close seats, message and a Remove button for each rider are shown', await o.pg.isVisible('[data-g="lock"]') && await o.pg.isVisible('[data-g="msg"]') && (await o.pg.locator('[data-g="remove"]').count()) === 2);
  await o.pg.click('[data-g="lock"]'); await o.pg.waitForTimeout(400);
  const lc = o.calls.filter(c => c.action === 'driver_group_lock')[0];
  t('close seats sends locked=1 and then offers to open them', lc && lc.group_id === 7 && lc.locked === 1 && /Open the seats/.test(await o.pg.innerText('[data-g="lock"]')) && /Seats closed/.test(await o.pg.innerText('#dgp')), JSON.stringify(lc));
  await o.pg.click('[data-g="msg"]'); await o.pg.waitForTimeout(400);
  const mc = o.calls.filter(c => c.action === 'driver_group_message')[0];
  t('message sends the typed text to the group', mc && mc.group_id === 7 && mc.text === 'I am 5 minutes away', JSON.stringify(mc));
  await o.pg.click('[data-g="remove"][data-uid="11"]'); await o.pg.waitForTimeout(400);
  const rc = o.calls.filter(c => c.action === 'driver_group_remove_rider')[0];
  t('remove asks first, then sends that rider id', rc && rc.user_id === 11 && o.dialogs.some(d => /^confirm:Remove this rider/.test(d)), JSON.stringify(rc) + o.dialogs.join('|'));
  t('after removing, only the other rider is listed', (await o.pg.locator('[data-g="remove"]').count()) === 1 && /Bela/.test(await o.pg.innerText('#dgp')) && !/Anna/.test(await o.pg.innerText('#dgp')));
  t('no script errors', o.errs.length === 0, o.errs.join(';')); await o.ctx.close();
  o = await open('on_trip');
  t('once on the trip: no Remove and no lock, but he can still message', (await o.pg.locator('[data-g="remove"]').count()) === 0 && (await o.pg.locator('[data-g="lock"]').count()) === 0 && await o.pg.isVisible('[data-g="msg"]')); await o.ctx.close();
  o = await open('open', { people: [], riders: 0 });
  t('no riders yet: nothing to message', (await o.pg.locator('[data-g="msg"]').count()) === 0 && await o.pg.isVisible('[data-g="lock"]')); await o.ctx.close();
  await b.close(); console.log(pass + ' passed, ' + fails.length + ' failed'); fails.forEach(f => console.log('  FAIL ' + f)); process.exit(fails.length ? 1 : 0);
})();
