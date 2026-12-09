// Driver app: "please fix your documents" banner (js/driver-fix.js). Real script, small stand-in page, fake API.
// NODE_PATH=/opt/node22/lib/node_modules node delivery/tests/ui_driver_fix.js
const { chromium } = require('playwright'); const http = require('http'); const fs = require('fs'); const path = require('path');
let pass = 0; const fails = []; const t = (n, c, x) => { if (c) pass++; else fails.push(n + (x ? ' -> ' + x : '')); };
const ROOT = path.join(__dirname, '..', '..');
const PAGE = '<!doctype html><html><body><div>driver app</div><script>localStorage.setItem("etel_token","tk");window.__reg=[];window.openReg=function(){window.__reg.push("open")};window.regGoStep=function(n){window.__reg.push("step"+n)};</script>' +
  '<script src="/delivery/js/driver-fix.js"></script></body></html>';
const srv = http.createServer((q, r) => {
  const u = decodeURIComponent(q.url.split('?')[0]);
  if (u === '/drv') { r.setHeader('Content-Type', 'text/html'); return r.end(PAGE); }
  const f = path.join(ROOT, u.replace(/\.\./g, '')); fs.readFile(f, (e, d) => { if (e) { r.statusCode = 404; return r.end('no'); } r.setHeader('Content-Type', 'application/javascript'); r.end(d); });
});
(async () => {
  await new Promise(res => srv.listen(0, '127.0.0.1', res)); const HOST = 'http://127.0.0.1:' + srv.address().port; const b = await chromium.launch();
  const ctx = await b.newContext({ viewport: { width: 390, height: 780 }, serviceWorkers: 'block' }); const pg = await ctx.newPage();
  let REQ = { id: 5, status: 'open', items: ['licence_photo', 'selfie', 'plate'], note: 'Photo is <b>blurry</b>' };
  await pg.route('**/api/boot.php**', async r => { const body = JSON.parse(r.request().postData() || '{}'); let out = { success: true, data: {} };
    if (body.action === 'driver_get_fix_request') out = { success: true, data: { request: REQ } };
    return r.fulfill({ contentType: 'application/json', body: JSON.stringify(out) }); });
  await pg.goto(HOST + '/drv'); await pg.waitForTimeout(4800);
  t('the banner shows when the admin asked for changes', await pg.isVisible('#dfx'));
  const tx = await pg.innerText('#dfx');
  t('it lists what to fix in plain words and the note', /selfie/.test(tx) && /licence photo/.test(tx) && /plate number/.test(tx) && /Photo is <b>blurry<\/b>/.test(tx), tx);
  t('the note is plain text (no html injected)', (await pg.locator('#dfx b').count()) === 1);
  await pg.click('[data-dfx="fix"]'); await pg.waitForTimeout(900);
  const reg = await pg.evaluate(() => window.__reg);
  t('Fix now opens the registration steps at the first step needed (plate = step 2)', reg[0] === 'open' && reg[1] === 'step2', JSON.stringify(reg));
  await pg.click('[data-dfx="hide"]'); await pg.waitForTimeout(200);
  t('Hide removes the banner', !(await pg.isVisible('#dfx').catch(() => false)));
  await b.close(); srv.close();
  console.log(pass + ' passed, ' + fails.length + ' failed'); fails.forEach(f => console.log('  FAIL ' + f)); process.exit(fails.length ? 1 : 0);
})();
