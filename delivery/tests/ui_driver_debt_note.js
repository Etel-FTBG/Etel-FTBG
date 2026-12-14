// Audit C3: the driver app bar for unpaid commission (js/driver-debt-note.js, the real file). Needs Playwright (node). No server.
//   node delivery/tests/ui_driver_debt_note.js
const { chromium } = require('playwright'); const fs = require('fs'); const path = require('path');
let pass = 0; const fails = []; const t = (n, c, x) => { if (c) pass++; else fails.push(n + (x ? ' -> ' + x : '')); };
const SRC = fs.readFileSync(path.join(__dirname, '../js/driver-debt-note.js'), 'utf8');
const CSS = fs.readFileSync(path.join(__dirname, '../css/driver-d0.css'), 'utf8');
const PAGE = '<!doctype html><html><head><meta charset="utf-8"><style>' + CSS + '</style></head><body style="background:#111;color:#fff"><div id="req-sheet"></div><div id="page-money"><div class="money-page"></div></div><div class="etel-money-card" style="margin-top:300px">money</div>' +
  '<script>window.__topup=0;window.openEtelMoneyTopup=function(){window.__topup++};</scr' + 'ipt><script>' + SRC + '</scr' + 'ipt></body></html>';
async function run(b, debt, opts) {
  opts = opts || {};
  const ctx = await b.newContext({ viewport: { width: 390, height: 800 } }); const p = await ctx.newPage(); const errs = [];
  p.on('pageerror', e => errs.push(e.message));
  await ctx.addInitScript(o => { try { if (o.token !== false) localStorage.setItem('etel_token', 'tk'); if (o.lang) localStorage.setItem('etel_lang', o.lang); } catch (e) {} }, opts);
  await p.route('http://etel.test/', r => r.fulfill({ contentType: 'text/html', body: PAGE }));
  let asked = 0;
  await p.route('**/api/boot.php', r => { asked++; r.fulfill({ contentType: 'application/json', body: JSON.stringify({ success: true, data: debt }) }); });
  await p.goto('http://etel.test/delivery/driver/'.replace('/delivery/driver/', '/')); await p.waitForTimeout(700);
  return { p, ctx, errs, asked: () => asked };
}
(async () => {
  const b = await chromium.launch();
  let r = await run(b, { owed: 600, limit: 500, blocked: true, left: 0 });
  t('over the limit: the red card shows on Home and on Money', await r.p.locator('#etel-debt-note[data-state="blocked"]').count() === 1 && await r.p.locator('#etel-debt-note-money[data-state="blocked"]').count() === 1);
  const tx = await r.p.innerText('#etel-debt-note');
  t('it says how much is owed, the limit, and that wallet trips still come', /ETB\s*600/.test(tx) && /500/.test(tx) && /Wallet trips still come/.test(tx), tx);
  const box = await r.p.locator('#etel-debt-note button').boundingBox();
  t('the Pay now button is easy to tap (44px or more)', box && box.height >= 44, JSON.stringify(box));
  await r.p.click('#etel-debt-note button');
  t('Pay now opens the existing top-up', await r.p.evaluate(() => window.__topup) === 1);
  t('no page errors', r.errs.length === 0, r.errs.join('|')); await r.ctx.close();

  r = await run(b, { owed: 420, limit: 500, blocked: false, left: 80 });
  t('at 84% of the limit: a warning (not red)', await r.p.locator('#etel-debt-note[data-state="warn"]').count() === 1); await r.ctx.close();

  r = await run(b, { owed: 100, limit: 500, blocked: false, left: 400 });
  t('far from the limit: the card is STILL visible (always visible)', await r.p.locator('#etel-debt-note[data-state="ok"]:visible').count() === 1 && /100/.test(await r.p.innerText('#etel-debt-note')));
  r = await run(b, { owed: 0, limit: 500, blocked: false, left: 500 });
  t('owing nothing: "You owe Etel ETB 0 / 500" shows', /You owe Etel/.test(await r.p.innerText('#etel-debt-note')) && /ETB\s*0/.test(await r.p.innerText('#etel-debt-note'))); await r.ctx.close();

  r = await run(b, { owed: 5000, limit: 0, blocked: false, left: null });
  t('limit switched off: nothing shows', await r.p.locator('#etel-debt-note:visible').count() === 0); await r.ctx.close();

  r = await run(b, { owed: 600, limit: 500, blocked: true, left: 0 }, { token: false });
  t('not signed in: nothing shows and the server is not asked', await r.p.locator('#etel-debt-note:visible').count() === 0 && r.asked() === 0, r.asked()); await r.ctx.close();

  t('no inline handlers in the script', !/\son(click|change|input)=/.test(SRC));
  await b.close();
  console.log(fails.length ? 'FAILED:\n' + fails.join('\n') : 'ok'); console.log('PASSED: ' + pass + ' FAILED: ' + fails.length); process.exit(fails.length ? 1 : 0);
})();
