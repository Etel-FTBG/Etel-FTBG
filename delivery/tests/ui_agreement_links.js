// The shop and agent apps each have a "My agreements" link to the signing page. Needs: php -S 127.0.0.1:8765 -t .
const fs = require('fs'), path = require('path');
const root = path.join(__dirname, '..');
let bad = 0;
const check = (n, ok) => { console.log((ok ? 'ok   ' : 'FAIL ') + n); if (!ok) bad++; };
const { chromium } = require('playwright');
(async () => {
  const browser = await chromium.launch();
  const page = await (await browser.newContext({ viewport: { width: 390, height: 844 }, serviceWorkers: 'block' })).newPage();
  await page.route('**/api/boot.php', r => {
    const a = JSON.parse(r.request().postData() || '{}').action;
    const d = a === 'fa_agent_me' ? { is_agent: true, roles: ['ride'], agent: { status: 'approved', full_name: 'Test Agent', phone: '0911000000', venue: 'Tabor', payout_phone: '', code: 'A1', tier: 'bronze', roles: ['ride'] } } : { agreements: [] };
    r.fulfill({ contentType: 'application/json', body: JSON.stringify({ success: true, data: d }) });
  });
  await page.addInitScript(() => { localStorage.setItem('etel_token', 't'); localStorage.setItem('etel_user', JSON.stringify({ id: 1, name: 'Test', role: 'customer' })); });
  await page.goto('http://127.0.0.1:8765/agent/index.html#/me');
  const link = page.locator('a[href="../agreement.html"]');
  await link.waitFor({ timeout: 8000 }).catch(() => {});
  check('agent profile shows the link', await link.count() === 1 && await link.isVisible());
  if (process.argv[2]) await page.screenshot({ path: path.join(process.argv[2], 'agent_me.png'), fullPage: true });
  check('shop menu has the link', /<a class="menu-item" href="agreement\.html"/.test(fs.readFileSync(path.join(root, 'servicegiver.html'), 'utf8')));
  await browser.close(); process.exit(bad ? 1 : 0);
})();
