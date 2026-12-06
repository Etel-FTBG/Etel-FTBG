// Admin > Rides: a role that can only BOOK rides sees Cancel only while the ride is searching (no driver yet), never Complete. Needs Playwright (node). API is a mock.
//   (cd <repo root> && python3 -m http.server 8098 &)   then   node delivery/tests/ui_admin_rides_book_only.js
const { chromium } = require('playwright');
const HOST = process.env.ETEL_HOST || 'http://127.0.0.1:8098';
let pass = 0; const fails = []; const t = (n, c, x) => { if (c) pass++; else fails.push(n + (x ? ' -> ' + x : '')); };
(async () => {
  const b = await chromium.launch();
  const cases = [
    { n: 'call center (book only)', caps: ['rides.view', 'rides.book', 'users.view'], manage: false },
    { n: 'view only', caps: ['rides.view'], manage: false, noCancel: true },
    { n: 'ride manager', caps: ['rides.view', 'rides.manage'], manage: true },
    { n: 'super admin', caps: ['*'], manage: true }
  ];
  for (const c of cases) {
    const ctx = await b.newContext({ viewport: { width: 1360, height: 900 }, serviceWorkers: 'block' });
    await ctx.addInitScript(() => { try { localStorage.setItem('etel_token', 't'); localStorage.setItem('etel_user', JSON.stringify({ id: 1, name: 'Test', role: 'admin', phone: '0900000000' })); } catch (e) {} });
    const p = await ctx.newPage(); const errs = [];
    p.on('pageerror', e => { if (!/admin-home\.js|admin-support-desk\.js/.test(e.stack || '')) errs.push(e.message); });
    await p.route('**/api/boot.php**', r => {
      let d = {}; try { d = JSON.parse(r.request().postData() || '{}'); } catch (e) {}
      let data = {};
      if (d.action === 'admin_get_my_capabilities') data = { capabilities: c.caps, name: 'Test' };
      if (d.action === 'admin_get_rides') data = { total: 3, rides: [
        { id: 501, status: 'searching', passenger_name: 'Abebe', passenger_phone: '0911000001', pickup_address: 'A', dropoff_address: 'B', created_at: '2026-12-06 10:00:00' },
        { id: 503, status: 'accepted', passenger_name: 'Mulu', passenger_phone: '0911000003', pickup_address: 'E', dropoff_address: 'F', created_at: '2026-12-06T10:03:00' },
        { id: 502, status: 'in_progress', passenger_name: 'Sara', passenger_phone: '0911000002', pickup_address: 'C', dropoff_address: 'D', created_at: '2026-12-06 10:05:00' } ] };
      r.fulfill({ contentType: 'application/json', body: JSON.stringify({ success: true, data }) });
    });
    await p.goto(HOST + '/delivery/admin.html', { waitUntil: 'load' }); await p.waitForTimeout(1800);
    await p.evaluate(() => { if (window.switchPage) window.switchPage('rides'); }); await p.waitForTimeout(1500);
    const rows = [[501, '[data-cancel]', 'Cancel (searching)', !!(c.manage || !c.noCancel)], [503, '[data-cancel]', 'Cancel (accepted)', c.manage], [502, '[data-complete]', 'Complete', c.manage]];
    for (const [id, btn, label, shown] of rows) {
      await p.locator('#rides-pro [data-open="' + id + '"]').first().click(); await p.waitForTimeout(400);
      const n = await p.locator('.ak-drawer ' + btn + ', [role=dialog] ' + btn).count();
      t(c.n + ': ' + label + ' button ' + (shown ? 'is shown' : 'is hidden'), shown ? n >= 1 : n === 0, 'count ' + n);
      await p.keyboard.press('Escape'); await p.waitForTimeout(300);
    }
    t(c.n + ': no page errors', errs.length === 0, errs.join(' | '));
    await ctx.close();
  }
  await b.close();
  console.log(pass + ' passed, ' + fails.length + ' failed'); fails.forEach(f => console.log('FAIL ' + f)); process.exit(fails.length ? 1 : 0);
})();
