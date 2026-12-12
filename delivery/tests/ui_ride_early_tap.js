// Audit I2: a rider taps a ride tab BEFORE the ride bundle has loaded. The inline onclick="switchRideTab('hail')" must not throw
// "switchRideTab is not defined", and the tap must be applied as soon as the bundle is ready.
// Needs Playwright (node).   node delivery/tests/ui_ride_early_tap.js
const { chromium } = require('playwright'); const http = require('http'); const fs = require('fs'); const path = require('path');
let pass = 0; const fails = []; const t = (n, c, x) => { if (c) pass++; else fails.push(n + (x ? ' -> ' + x : '')); };
const ROOT = path.join(__dirname, '..', '..');
const MIME = { '.html': 'text/html', '.js': 'application/javascript', '.css': 'text/css', '.json': 'application/json', '.png': 'image/png', '.svg': 'image/svg+xml' };
const srv = http.createServer((q, r) => { let p = path.join(ROOT, decodeURIComponent(q.url.split('?')[0])); if (!p.startsWith(ROOT) || !fs.existsSync(p) || fs.statSync(p).isDirectory()) { r.statusCode = 404; return r.end(''); } r.setHeader('Content-Type', MIME[path.extname(p)] || 'application/octet-stream'); r.end(fs.readFileSync(p)); });
(async () => {
  await new Promise(r => srv.listen(0, r)); const HOST = 'http://127.0.0.1:' + srv.address().port; const b0 = await chromium.launch();
  const ctx = await b0.newContext({ viewport: { width: 390, height: 844 }, serviceWorkers: 'block' });
  await ctx.addInitScript(() => { try { localStorage.setItem('etel_lang', 'en'); localStorage.setItem('etel_token', 'tk'); localStorage.setItem('etel_user', JSON.stringify({ id: 1, role: 'customer', name: 'T', phone: '0900000000' })); } catch (e) {} });
  const p = await ctx.newPage(); const errs = [];
  p.on('pageerror', e => errs.push(e.message));
  // Hold the ride bundle back for 2.5 seconds: a slow phone.
  await p.route(/\/js\/releases\/ride\/.*\.js(\?.*)?$/, async r => { await new Promise(x => setTimeout(x, 2500)); r.continue().catch(() => {}); });
  await p.route('**/api/**', r => r.fulfill({ contentType: 'application/json', body: JSON.stringify({ success: false, message: 'test' }) }));
  await p.goto(HOST + '/delivery/ride/index.html', { waitUntil: 'domcontentloaded' });
  await p.waitForSelector('.ride-tab[data-tab="hail"]', { state: 'attached' });
  t('bundle is not loaded yet when we tap (test setup)', await p.evaluate(() => !document.querySelector('.ride-tab.active')));
  await p.evaluate(() => document.querySelector('.ride-tab[data-tab="hail"]').click());
  await p.evaluate(() => document.querySelector('.ride-tab[data-tab="history"]').click());
  t('early tap: no "is not defined" error', !errs.some(e => /switchRideTab|not defined/i.test(e)), errs.join(' | '));
  await p.waitForFunction(() => !!document.querySelector('.ride-tab.active'), null, { timeout: 15000 }).catch(() => {});
  await p.waitForTimeout(500);
  const act = await p.evaluate(() => { const a = document.querySelector('.ride-tab.active'); return a ? a.getAttribute('data-tab') : ''; });
  t('after the bundle loads, the LAST early tap is applied (history)', act === 'history', 'active=' + act);
  t('the real function replaced the stub', await p.evaluate(() => typeof window.switchRideTab === 'function' && !window.switchRideTab.__etelEarlyStub));
  await p.evaluate(() => document.querySelector('.ride-tab[data-tab="hail"]').click()); await p.waitForTimeout(200);
  t('normal tap after load still works', await p.evaluate(() => document.querySelector('.ride-tab[data-tab="hail"]').classList.contains('active')));
  t('no error at all on the page', !errs.some(e => /switchRideTab|not defined/i.test(e)), errs.join(' | '));
  await b0.close(); srv.close();
  console.log(fails.length ? 'FAILED:\n' + fails.join('\n') : 'ok'); console.log('PASSED: ' + pass + ' FAILED: ' + fails.length); process.exit(fails.length ? 1 : 0);
})();
