// Driver app: the "Group trip" box must sit in the bottom sheet (not under the map) and show even when the API fails.
//   NODE_PATH=/opt/node22/lib/node_modules node delivery/tests/ui_driver_group_box.js
const { chromium } = require('playwright'); const fs = require('fs'); const path = require('path');
let pass = 0; const fails = []; const t = (n, c, x) => { if (c) pass++; else fails.push(n + (x ? ' -> ' + x : '')); };
const SRC = fs.readFileSync(path.join(__dirname, '../js/driver-group.js'), 'utf8');
const PAGE = '<!doctype html><html><body><div id="page-requests"><div class="drv-map-space" style="height:300px"></div><div id="req-sheet"><div id="active-ride-container"></div><div id="requests-list"></div></div></div></body></html>';
(async () => {
  const b = await chromium.launch();
  for (const ok of [true, false]) {
    const ctx = await b.newContext({ viewport: { width: 390, height: 800 } }); const p = await ctx.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message));
    await p.route('http://etel.test/', r => r.fulfill({ contentType: 'text/html', body: PAGE }));
    await p.route('http://etel.test/api/boot.php', r => r.fulfill({ contentType: 'application/json', body: JSON.stringify(ok ? { success: true, data: { group: null } } : { success: false, message: 'x' }) }));
    await p.goto('http://etel.test/'); await p.evaluate(() => { window.ETEL = { api: 'http://etel.test/api/boot.php' }; }); await p.addScriptTag({ content: SRC }); await p.waitForTimeout(700);
    t((ok ? 'API ok' : 'API fails') + ': the Group trip box is inside the bottom sheet, before the requests list', await p.evaluate(() => { const d = document.getElementById('dgp'); return !!d && d.parentNode.id === 'req-sheet' && d.nextElementSibling && d.nextElementSibling.id !== 'dgp'; }));
    t((ok ? 'API ok' : 'API fails') + ': it is below the map space and shows the post button', await p.evaluate(() => { const d = document.getElementById('dgp'), m = document.querySelector('.drv-map-space'); return d.getBoundingClientRect().top >= m.getBoundingClientRect().bottom - 1; }) && await p.isVisible('[data-g="open"]'));
    if (ok) {
      await p.click('[data-g="open"]'); await p.waitForTimeout(200);
      await p.fill('#dgp-dest', 'Mexico Square'); await p.selectOption('#dgp-seats', '4'); await p.evaluate(() => document.activeElement && document.activeElement.blur());
      await p.waitForTimeout(100); await p.evaluate(() => window.__dgpRefresh && window.__dgpRefresh());
      await p.waitForTimeout(16500);
      t('the open form keeps what the driver typed after the 15 second refresh', (await p.inputValue('#dgp-dest')) === 'Mexico Square' && (await p.inputValue('#dgp-seats')) === '4');
    }
    t('no script errors', errs.length === 0, errs.join(';'));
    await ctx.close();
  }
  await b.close(); console.log(pass + ' passed, ' + fails.length + ' failed'); fails.forEach(f => console.log('  FAIL ' + f)); process.exit(fails.length ? 1 : 0);
})();
