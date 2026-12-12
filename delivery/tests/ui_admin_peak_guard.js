// Audit C6: Admin > Pricing > Peak hours: before saving, the schedule is checked (dry run). With warnings a box asks "Save anyway".
// Mocked API. Needs Playwright (node).   node delivery/tests/ui_admin_peak_guard.js
const { chromium } = require('playwright'); const http = require('http'); const fs = require('fs'); const path = require('path');
let pass = 0; const fails = []; const t = (n, c, x) => { if (c) pass++; else fails.push(n + (x ? ' -> ' + x : '')); };
const ROOT = path.join(__dirname, '..', '..');
const MIME = { '.html': 'text/html', '.js': 'application/javascript', '.css': 'text/css', '.json': 'application/json', '.png': 'image/png', '.svg': 'image/svg+xml' };
const srv = http.createServer((q, r) => { let p = path.join(ROOT, decodeURIComponent(q.url.split('?')[0])); if (!p.startsWith(ROOT) || !fs.existsSync(p) || fs.statSync(p).isDirectory()) { r.statusCode = 404; return r.end(''); } r.setHeader('Content-Type', MIME[path.extname(p)] || 'application/octet-stream'); r.end(fs.readFileSync(p)); });
(async () => {
  await new Promise(r => srv.listen(0, r)); const HOST = 'http://127.0.0.1:' + srv.address().port; const b = await chromium.launch();
  const ctx = await b.newContext({ viewport: { width: 1300, height: 900 }, serviceWorkers: 'block' });
  await ctx.addInitScript(() => { window.ETEL_CAPS = ['*']; try { localStorage.setItem('etel_token', 't'); localStorage.setItem('etel_user', JSON.stringify({ id: 1, name: 'Owner', role: 'admin' })); } catch (e) {} });
  const p = await ctx.newPage(); const errs = []; const calls = []; let warn = ['"Morning rush" is named for the morning but it starts at 18:00 (Every day, 18:00 to 20:00 (x1.2)). Check the name.'];
  p.on('pageerror', e => { if (!/admin-home\.js/.test(e.stack || '')) errs.push(e.message); });
  await p.route('**/api/boot.php**', r => { let d = {}; try { d = JSON.parse(r.request().postData() || '{}'); } catch (e) {} const a = d.action; let data = {};
    if (a === 'admin_get_my_capabilities') data = { capabilities: ['*'], role: 'admin' };
    else if (a === 'admin_get_ride_fare_rules') data = { rules: [{ vehicle_type: 'bajaj', base_fare: 120, per_km_rate: 32, per_km_rate_open: 30, wait_rate_per_min: 3, min_fare: 120, min_fare_short_trip: 150, active: 1 }], ride_surge_multiplier: 1.3 };
    else if (a === 'admin_get_ride_peak_windows') data = { windows: [{ label: 'Morning rush', days: [1, 2, 3, 4, 5, 6, 7], start: '18:00', end: '20:00', multiplier: 1.2 }], is_default: false, warnings: warn };
    else if (a === 'admin_update_ride_peak_windows') { calls.push({ dry: !!d.dry_run }); data = d.dry_run ? { saved: false, windows: d.windows, warnings: warn } : { message: 'Peak-hour schedule updated', windows: d.windows, warnings: warn }; }
    else if (a === 'admin_live_ops') data = { now: {}, speed: {} };
    r.fulfill({ contentType: 'application/json', body: JSON.stringify({ success: true, data }) }); });
  await p.goto(HOST + '/delivery/admin.html', { waitUntil: 'load' }); await p.waitForTimeout(2300);
  await p.evaluate(() => { AdminWS.show('ride'); }); await p.waitForTimeout(300);
  await p.evaluate(() => { switchPage('pricing', document.querySelector('.nav-item[data-page="pricing"]')); }); await p.waitForTimeout(1200);
  await p.click('#pricing-studio [data-tab="peak"]'); await p.waitForTimeout(500);
  t('the stored schedule shows its warning on the Peak hours tab', /named for the morning but it starts at 18:00/.test(await p.innerText('#pricing-studio')));
  await p.click('[data-save-win]'); await p.waitForTimeout(600);
  t('Save first checks (dry run), nothing is saved yet', calls.length === 1 && calls[0].dry === true, JSON.stringify(calls));
  const box = await p.innerText('body');
  t('a box lists the warning and offers Save anyway', /Check this schedule before saving/.test(box) && /named for the morning/.test(box) && /Save anyway/.test(box));
  await p.keyboard.press('Escape'); const cancel = p.locator('.ak-modal button', { hasText: /Cancel|Not now|Close/i }).first();
  if (await cancel.count()) await cancel.click(); await p.waitForTimeout(400);
  t('cancelling saves nothing', calls.length === 1, JSON.stringify(calls));
  await p.click('[data-save-win]'); await p.waitForTimeout(500);
  await p.locator('.ak-modal button', { hasText: /Save anyway/ }).first().click(); await p.waitForTimeout(800);
  t('Save anyway then saves for real', calls.length === 3 && calls[1].dry === true && calls[2].dry === false, JSON.stringify(calls));
  warn = []; calls.length = 0;
  await p.click('#pricing-studio [data-tab="peak"]'); await p.waitForTimeout(300); await p.click('[data-save-win]'); await p.waitForTimeout(800);
  t('with no warnings: checked once, then saved at once without a box', calls.length === 2 && calls[0].dry === true && calls[1].dry === false && !/Check this schedule before saving/.test(await p.innerText('body')), JSON.stringify(calls));
  t('no page errors', errs.length === 0, errs.join('|'));
  await b.close(); srv.close();
  console.log(fails.length ? 'FAILED:\n' + fails.join('\n') : 'ok'); console.log('PASSED: ' + pass + ' FAILED: ' + fails.length); process.exit(fails.length ? 1 : 0);
})();
