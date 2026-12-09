// Driver app: waiting-for-approval card, Fix my documents, vehicle pictures panel, Fix now (js/driver-waiting.js + js/driver-fix.js, the real files).
// Needs Playwright (node). No server: the API is a mock.   node delivery/tests/ui_driver_waiting.js
const { chromium } = require('playwright'); const fs = require('fs'); const path = require('path');
let pass = 0; const fails = []; const t = (n, c, x) => { if (c) pass++; else fails.push(n + (x ? ' -> ' + x : '')); };
const W = fs.readFileSync(path.join(__dirname, '../js/driver-waiting.js'), 'utf8'), F = fs.readFileSync(path.join(__dirname, '../js/driver-fix.js'), 'utf8');
const PAGE = '<!doctype html><html><head><meta charset="utf-8"></head><body><div id="reg-overlay"></div><script>' +
  'window.Auth={getToken:function(){return "T"},logout:function(){window.__out=1}};window.__steps=[];window.__opened=0;' +
  'window.REG={data:{}};window.openReg=function(){window.__opened++;document.getElementById("reg-overlay").classList.add("open")};' +
  'window.regGoStep=function(n){window.__steps.push(n)};</scr' + 'ipt><script>' + W + '</scr' + 'ipt><script>' + F + '</scr' + 'ipt></body></html>';
const DRV_WAIT = { onboarded: 0, vehicle_plate: 'AA1234', selfie_url: 'http://x/s.jpg', license_photo_url: 'http://x/l.jpg', vehicle_type: 'bajaj', license_name: 'Abebe' };
(async () => {
  const b = await chromium.launch();
  const run = async (driver, fix) => {
    const ctx = await b.newContext({ viewport: { width: 390, height: 800 } }); const p = await ctx.newPage(); const errs = [], calls = [];
    p.on('pageerror', e => errs.push(e.message));
    await ctx.addInitScript(() => { localStorage.setItem('etel_token', 'T'); window.ETEL = { api: 'http://etel.test/api/boot.php' }; });
    await p.route('http://etel.test/', r => r.fulfill({ contentType: 'text/html', body: PAGE }));
    await p.route('http://etel.test/api/upload.php', r => r.fulfill({ contentType: 'application/json', body: JSON.stringify({ success: true, data: { url: 'http://etel.test/uploads/vehicle_photos/veh_' + Math.random().toString(36).slice(2) + '.jpg' } }) }));
    await p.route('http://etel.test/api/boot.php', r => { const d = JSON.parse(r.request().postData() || '{}'); calls.push(d); let data = {};
      if (d.action === 'driver_get_profile') data = { driver: driver, active_ride: null };
      else if (d.action === 'driver_get_fix_request') data = { request: fix, labels: {} };
      else if (d.action === 'vehicle_photos_save') data = { saved: true };
      r.fulfill({ contentType: 'application/json', body: JSON.stringify({ success: true, data }) }); });
    await p.goto('http://etel.test/'); await p.evaluate(() => { window.ETEL = { api: 'http://etel.test/api/boot.php' }; });
    return { p, ctx, errs, calls };
  };
  const trigger = async (r) => { await r.p.evaluate(() => { window.etelDriverWaitFix && 0; }); await r.p.reload(); await r.p.evaluate(() => { window.ETEL = { api: 'http://etel.test/api/boot.php' }; }); };
  // 1. waiting driver: the wizard the app opens is shut again, the card shows
  let r = await run(DRV_WAIT, null); await r.p.evaluate(() => { window.ETEL = { api: 'http://etel.test/api/boot.php' }; window.dispatchEvent(new Event('etel:bundle-ready')); });
  await r.p.waitForSelector('#dw-box', { timeout: 4000 }).catch(() => {});
  await r.p.evaluate(() => document.getElementById('reg-overlay').classList.add('open')); await r.p.waitForTimeout(300);
  let txt = await r.p.innerText('#dw-box').catch(() => '');
  t('a waiting driver sees the Waiting for approval card', /Waiting for approval/.test(txt), txt);
  t('the registration wizard is shut again while only waiting', await r.p.evaluate(() => !document.getElementById('reg-overlay').classList.contains('open')));
  t('no Fix button when the admin asked for nothing', !(await r.p.locator('[data-dw="fix"]').count()));
  await r.p.click('[data-dw="out"]'); t('Sign out works', await r.p.evaluate(() => window.__out === 1));
  t('no page errors (1)', r.errs.length === 0, r.errs.join('|')); await r.p.screenshot({ path: (process.env.ETEL_SHOTS || '/tmp') + '/driver_waiting.png' }); await r.ctx.close();
  // 2. admin asked for vehicle pictures: Fix opens the pictures panel, 3 files, save
  r = await run(DRV_WAIT, { id: 9, status: 'open', items: ['vehicle_photos'], note: 'Photos are dark' });
  await r.p.evaluate(() => window.dispatchEvent(new Event('etel:bundle-ready'))); await r.p.waitForSelector('[data-dw="fix"]', { timeout: 4000 });
  txt = await r.p.innerText('#dw-box');
  t('the card says what the admin needs and shows the note', /vehicle photos/.test(txt) && /Photos are dark/.test(txt), txt);
  await r.p.click('[data-dw="fix"]'); await r.p.waitForSelector('#dwp');
  t('Fix opens the vehicle pictures panel (not the wizard)', (await r.p.locator('#dwp [data-dwp-file]').count()) === 3 && await r.p.evaluate(() => window.__opened === 0));
  await r.p.click('[data-dwp="save"]'); t('save with no pictures is refused with a message', /all three/i.test(await r.p.innerText('#dwp-msg')));
  const png = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==', 'base64');
  for (const k of ['front', 'side', 'back']) await r.p.setInputFiles('[data-dwp-file="' + k + '"]', { name: k + '.png', mimeType: 'image/png', buffer: png });
  await r.p.waitForFunction(() => document.querySelectorAll('#dwp img').length === 3, null, { timeout: 4000 });
  await r.p.click('[data-dwp="save"]'); await r.p.waitForSelector('#dwp', { state: 'detached', timeout: 4000 });
  const sv = r.calls.filter(c => c.action === 'vehicle_photos_save')[0];
  t('save sends front, side and back links and the panel closes', !!sv && /vehicle_photos\//.test(sv.front) && /vehicle_photos\//.test(sv.side) && /vehicle_photos\//.test(sv.back), JSON.stringify(sv));
  t('no page errors (2)', r.errs.length === 0, r.errs.join('|')); await r.ctx.close();
  // 3. admin asked for the selfie: Fix opens the wizard at step 4 and the wizard stays open
  r = await run(DRV_WAIT, { id: 10, status: 'open', items: ['selfie'], note: '' });
  await r.p.evaluate(() => window.dispatchEvent(new Event('etel:bundle-ready'))); await r.p.waitForSelector('[data-dw="fix"]', { timeout: 4000 });
  await r.p.click('[data-dw="fix"]'); await r.p.waitForTimeout(900);
  t('Fix opens the wizard at the selfie step and it stays open', await r.p.evaluate(() => window.__steps.indexOf(4) >= 0 && document.getElementById('reg-overlay').classList.contains('open')), await r.p.evaluate(() => JSON.stringify(window.__steps)));
  t('the wizard fields are filled from the saved profile', await r.p.evaluate(() => REG.data.plate === 'AA1234' && REG.data.licenseName === 'Abebe'));
  await r.p.evaluate(() => document.getElementById('reg-overlay').classList.remove('open')); await r.p.waitForTimeout(500);
  t('closing the wizard shows the card again', await r.p.evaluate(() => getComputedStyle(document.getElementById('dw-box')).display !== 'none'));
  await r.ctx.close();
  // 4. resubmitted request: the card says it was sent, no Fix button
  r = await run(DRV_WAIT, { id: 11, status: 'resubmitted', items: ['selfie'], note: '' });
  await r.p.evaluate(() => window.dispatchEvent(new Event('etel:bundle-ready'))); await r.p.waitForSelector('#dw-box', { timeout: 4000 });
  txt = await r.p.innerText('#dw-box');
  t('after sending new details the card says the admin will check them, no Fix button', /will check them/.test(txt) && !(await r.p.locator('[data-dw="fix"]').count()), txt); await r.ctx.close();
  // 5. a driver who is not waiting (details missing): the wizard is NOT touched, no card
  r = await run({ onboarded: 0, vehicle_plate: '', selfie_url: '', license_photo_url: '' }, null);
  await r.p.evaluate(() => window.dispatchEvent(new Event('etel:bundle-ready'))); await r.p.waitForTimeout(500);
  await r.p.evaluate(() => document.getElementById('reg-overlay').classList.add('open')); await r.p.waitForTimeout(300);
  t('a new driver still gets the registration wizard and no card', await r.p.evaluate(() => document.getElementById('reg-overlay').classList.contains('open')) && !(await r.p.locator('#dw-box').count())); await r.ctx.close();
  // 6. approved driver + banner "Fix now" with the wizard ALREADY open: goes straight to the step (the old bug)
  r = await run({ onboarded: 1, vehicle_plate: 'AA1', selfie_url: 'a', license_photo_url: 'b' }, { id: 12, status: 'open', items: ['plate'], note: '' });
  await r.p.evaluate(() => { window.dispatchEvent(new Event('etel:bundle-ready')); document.getElementById('reg-overlay').classList.add('open'); });
  await r.p.waitForSelector('#dfx [data-dfx="fix"]', { timeout: 8000 });
  await r.p.click('#dfx [data-dfx="fix"]'); await r.p.waitForTimeout(300);
  t('Fix now with the wizard already open goes to the right step at once', await r.p.evaluate(() => window.__steps.indexOf(2) >= 0), await r.p.evaluate(() => JSON.stringify(window.__steps)));
  t('no page errors (6)', r.errs.length === 0, r.errs.join('|')); await r.ctx.close();
  t('no inline handlers in driver-waiting.js', !/\son(click|change|submit)=/.test(W));
  await b.close();
  console.log(fails.length ? 'FAILED:\n' + fails.join('\n') : 'ok'); console.log('PASSED: ' + pass + ' FAILED: ' + fails.length); process.exit(fails.length ? 1 : 0);
})();
