// Ride app: simpler Book tab with "More options" (js/ride-book-simple.js, the real file). Needs Playwright (node). No server.
//   node delivery/tests/ui_ride_book_simple.js
const { chromium } = require('playwright'); const fs = require('fs'); const path = require('path');
let pass = 0; const fails = []; const t = (n, c, x) => { if (c) pass++; else fails.push(n + (x ? ' -> ' + x : '')); };
const SRC = fs.readFileSync(path.join(__dirname, '../js/ride-book-simple.js'), 'utf8');
const PAGE = '<!doctype html><html><head><meta charset="utf-8"></head><body style="background:#111"><div id="view-book"><div class="loc-card" id="lc">addresses</div>' +
  '<a class="loc-card" href="https://delivery.etel.et/customer" id="pk">Sending a package instead?</a><div class="pay-row" id="pay">Cash</div><button id="go">Choose vehicle</button></div>' +
  '<script>' + SRC + '</scr' + 'ipt></body></html>';
const vis = (p, sel) => p.evaluate(s => { const e = document.querySelector(s); return !!e && getComputedStyle(e).display !== 'none'; }, sel);
(async () => {
  const b = await chromium.launch(); const ctx = await b.newContext({ viewport: { width: 390, height: 800 } }); const p = await ctx.newPage(); const errs = [];
  p.on('pageerror', e => errs.push(e.message));
  await p.route('http://etel.test/', r => r.fulfill({ contentType: 'text/html', body: PAGE }));
  await p.goto('http://etel.test/'); await p.waitForSelector('#bk-more', { timeout: 4000 });
  // other scripts add their buttons later
  await p.evaluate(() => { const v = document.getElementById('view-book'); ['rop-box', 'rp-box', 'etel-group-btn', 'etel-schedule-btn'].forEach(id => { const d = document.createElement('div'); d.id = id; d.textContent = id; v.appendChild(d); }); });
  await p.waitForTimeout(400);
  t('first visit: addresses, payment row and the vehicle button show', await vis(p, '#lc') && await vis(p, '#pay') && await vis(p, '#go'));
  t('first visit: the extras are hidden (package, price, promo, group)', !(await vis(p, '#pk')) && !(await vis(p, '#rop-box')) && !(await vis(p, '#rp-box')) && !(await vis(p, '#etel-group-btn')));
  t('the schedule button stays visible next to payment', await vis(p, '#etel-schedule-btn'));
  t('the More options chip is there and says what is inside', /More options/.test(await p.innerText('#bk-more')) && /Group trip/.test(await p.innerText('#bk-more')));
  await p.click('#bk-more'); await p.waitForTimeout(200);
  t('tap shows every extra and the chip says Fewer options', await vis(p, '#pk') && await vis(p, '#rop-box') && await vis(p, '#etel-group-btn') && /Fewer options/.test(await p.innerText('#bk-more')));
  await p.reload(); await p.waitForSelector('#bk-more');
  t('the choice is remembered after a reload', await vis(p, '#pk') && /Fewer options/.test(await p.innerText('#bk-more')));
  await p.click('#bk-more'); await p.waitForTimeout(200);
  t('tap again hides them', !(await vis(p, '#pk')) && /More options/.test(await p.innerText('#bk-more')));
  t('the extras are not removed from the page', await p.evaluate(() => !!document.getElementById('pk')));
  t('no page errors', errs.length === 0, errs.join('|'));
  t('no inline handlers', !/\son(click|change|input)=/.test(SRC));
  await p.screenshot({ path: (process.env.ETEL_SHOTS || '/tmp') + '/ride_book_simple.png' });
  await b.close();
  console.log(fails.length ? 'FAILED:\n' + fails.join('\n') : 'ok'); console.log('PASSED: ' + pass + ' FAILED: ' + fails.length); process.exit(fails.length ? 1 : 0);
})();
