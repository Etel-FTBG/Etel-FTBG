// Admin > Rides > one ride: "Filled distance" shows only when some kilometres were joined by a straight line. Needs Playwright (node). API is a mock.
//   (cd <repo root> && python3 -m http.server 8098 &)   then   node delivery/tests/ui_admin_ride_filled.js
const { chromium } = require('playwright');
const HOST = process.env.ETEL_HOST || 'http://127.0.0.1:8098';
let pass = 0; const fails = []; const t = (n, c, x) => { if (c) pass++; else fails.push(n + (x ? ' -> ' + x : '')); };
(async () => {
  const b = await chromium.launch();
  for (const width of [1360, 390, 360]) for (const gap of [1.84, 0]) {
    const n = width + 'px, gap ' + gap;
    const ctx = await b.newContext({ viewport: { width, height: 800 }, serviceWorkers: 'block' });
    await ctx.addInitScript(() => { try { localStorage.setItem('etel_token', 't'); localStorage.setItem('etel_user', JSON.stringify({ id: 1, name: 'Test', role: 'admin' })); } catch (e) {} });
    const p = await ctx.newPage(); const errs = [];
    p.on('pageerror', e => { if (!/admin-home\.js|admin-support-desk\.js/.test(e.stack || '')) errs.push(e.message); });
    await p.route('**/api/boot.php**', r => {
      let d = {}; try { d = JSON.parse(r.request().postData() || '{}'); } catch (e) {}
      let data = {};
      if (d.action === 'admin_get_my_capabilities') data = { capabilities: ['*'], name: 'Test' };
      if (d.action === 'admin_rides_page') data = { rows: [], counts: {}, total: 0, page: 1, pages: 1, vehicles: [] };
      if (d.action === 'admin_ride_extra') data = { id: 7, code: 'R-007', status: 'completed', vehicle: 'bajaj', rider: { name: 'Sample', phone: '' }, driver: null,
        from: 'A', to: 'B', distance_km: 6.2, driven_km: 6.2, gap_km: gap, quote: 200, final: 210, lines: {}, timeline: [], pay_method: 'cash' };
      r.fulfill({ contentType: 'application/json', body: JSON.stringify({ success: true, data }) });
    });
    await p.goto(HOST + '/delivery/admin.html', { waitUntil: 'load' }); await p.waitForTimeout(1800);
    await p.evaluate(() => { if (window.switchPage) window.switchPage('rides'); }); await p.waitForTimeout(800);
    await p.evaluate(() => window.AdminRidP.dr.open(7)); await p.waitForTimeout(600);
    const got = await p.evaluate(() => {
      const dr = document.getElementById('ridp-dr'), dt = [...dr.querySelectorAll('dt')].find(x => x.textContent === 'Filled distance');
      if (!dt) return { has: false };
      const dd = dt.nextElementSibling, box = dd.getBoundingClientRect();
      return { has: true, text: dd.textContent, size: parseFloat(getComputedStyle(dd).fontSize), right: box.right, w: innerWidth };
    });
    if (gap > 0) {
      t(n + ': the line is shown', got.has && /1\.84 km joined by a straight line/.test(got.text), got.text);
      t(n + ': text is 13px or more', got.has && got.size >= 13, got.size);
      t(n + ': it fits the screen', got.has && got.right <= got.w, got.right);
    } else t(n + ': no line when nothing was filled', !got.has);
    t(n + ': no page errors', errs.length === 0, errs.join(' | '));
    await ctx.close();
  }
  await b.close();
  console.log(pass + ' passed, ' + fails.length + ' failed'); fails.forEach(f => console.log('FAIL ' + f)); process.exit(fails.length ? 1 : 0);
})();
