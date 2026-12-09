// Admin > Ride > Group trips: limits, blocked people, SOS card, block button, driver position (js/admin-ride-groups.js) on the real admin.html, mocked API.
// NODE_PATH=/opt/node22/lib/node_modules node delivery/tests/ui_admin_group_safety.js
const { chromium } = require('playwright'); const http = require('http'); const fs = require('fs'); const path = require('path');
let pass = 0; const fails = []; const t = (n, c, x) => { if (c) pass++; else fails.push(n + (x ? ' -> ' + x : '')); };
const ROOT = path.join(__dirname, '..', '..');
const MIME = { '.html': 'text/html', '.js': 'application/javascript', '.css': 'text/css', '.json': 'application/json', '.png': 'image/png', '.svg': 'image/svg+xml' };
const srv = http.createServer((q, r) => { const p = path.join(ROOT, decodeURIComponent(q.url.split('?')[0])); if (!p.startsWith(ROOT) || !fs.existsSync(p) || fs.statSync(p).isDirectory()) { r.statusCode = 404; return r.end(''); } r.setHeader('Content-Type', MIME[path.extname(p)] || 'application/octet-stream'); r.end(fs.readFileSync(p)); });
const GROUP = { id: 7, kind: 'driver', state: 'on_trip', created_at: '2026-12-09 10:00:00', vehicle_type: 'car', seats_total: 3, riders: 2, total_fare: 300, distance_km: 5, pickup_address: 'Stadium', dropoff_address: 'Tabor', pickup_lat: 7.05, pickup_lng: 38.49, wallet_paid: 0, refund_due: false,
  organiser: { name: 'Driver D', phone: '0911' }, driver: { name: 'Driver D', phone: '0911' }, ride_id: 5, ride_status: 'in_progress', can_cancel: false, sos_open: 1, driver_pos: { lat: 7.06, lng: 38.5, seen: '2026-12-09 10:05:00' }, driver_id: 4,
  people: [{ user_id: 21, blocked: false, name: 'Rider One', phone: '0922', share: 100, pickup_address: 'A' }, { user_id: 22, blocked: true, name: 'Rider Two', phone: '0933', share: 100, pickup_address: 'B' }] };
(async () => {
  await new Promise(r => srv.listen(0, '127.0.0.1', r)); const HOST = 'http://127.0.0.1:' + srv.address().port; const b = await chromium.launch();
  for (const mode of [{ n: 'desktop', w: 1300, h: 900 }, { n: 'mobile', w: 390, h: 844 }]) {
    const ctx = await b.newContext({ viewport: { width: mode.w, height: mode.h }, serviceWorkers: 'block' });
    await ctx.addInitScript(() => { window.ETEL_CAPS = ['*']; try { localStorage.setItem('etel_token', 't'); localStorage.setItem('etel_user', JSON.stringify({ id: 1, name: 'Owner', role: 'admin', phone: '0900000000' })); } catch (e) {} });
    const p = await ctx.newPage(); const errs = []; const calls = []; p.on('pageerror', e => { if (!/admin-home\.js/.test(e.stack || '')) errs.push(e.message); });
    let limits = { seats_max: 0, max_total: 0 }, blocks = [{ user_id: 30, name: 'Old Blocked', phone: '0944', reason: 'Rude', created_at: '2026-12-01 10:00:00' }];
    await p.route('**/api/boot.php**', r => { let d = {}; try { d = JSON.parse(r.request().postData() || '{}'); } catch (e) {} const a = d.action; let data = {}; calls.push(d);
      if (a === 'admin_get_my_capabilities') data = { capabilities: ['*'], role: 'admin' };
      else if (a === 'admin_ride_groups') data = { settings: { ride_group_on: 1, ride_group_radius_km: 3, seats_max: limits.seats_max, max_total: limits.max_total }, counts: { live: 1, done_7d: 0, cancelled_7d: 0, avg_riders: 0 }, groups: [GROUP], looked_at: 1 };
      else if (a === 'admin_ride_group_blocks') data = { limits, blocks, sos: [{ id: 1, group_id: 7, user_id: 21, lat: 7.05, lng: 38.49, created_at: '2026-12-09 10:06:00', sos_id: 55, status: 'open', name: 'Rider One', phone: '0922' }] };
      else if (a === 'admin_ride_group_limits_save') { limits = { seats_max: d.seats_max, max_total: d.max_total }; data = { limits }; }
      else if (a === 'admin_ride_group_block') { blocks = blocks.concat([{ user_id: d.user_id, name: 'Rider One', phone: '0922', reason: d.reason, created_at: 'now' }]); data = { blocked: true }; }
      else if (a === 'admin_ride_group_unblock') { blocks = blocks.filter(x => x.user_id !== d.user_id); data = { blocked: false }; }
      else if (a === 'admin_ride_group_sos_resolve') data = { resolved: true };
      r.fulfill({ contentType: 'application/json', body: JSON.stringify({ success: true, data }) }); });
    await p.goto(HOST + '/delivery/admin.html', { waitUntil: 'load' }); await p.waitForTimeout(1200);
    await p.evaluate(() => { const n = document.querySelector('.nav-item[data-page="ridegroups"]'); if (n) n.classList.remove('etel-cap-hidden'); switchPage('ridegroups', n); }); await p.waitForTimeout(1800);
    const tx = await p.innerText('#panel-ridegroups');
    t(mode.n + ': the open SOS shows at the top with the person, group and a map link', /SOS in a group trip \(1\)/.test(tx) && /Rider One/.test(tx) && (await p.locator('a[href*="maps?q=7.05,38.49"]').count()) >= 1, tx.slice(0, 300));
    t(mode.n + ': the group card is flagged SOS open and has a Driver now link', /SOS open/.test(tx) && (await p.locator('a[href*="maps?q=7.06,38.5"]').count()) === 1);
    t(mode.n + ': Block shows for a rider who is not blocked, Blocked pill for the other', (await p.locator('[data-block="21"]').count()) === 1 && (await p.locator('[data-block="22"]').count()) === 0 && /Blocked/.test(tx));
    t(mode.n + ': the blocked list shows the old block with its reason', /Blocked from group trips \(1\)/.test(tx) && /Old Blocked/.test(tx) && /Rude/.test(tx));
    await p.selectOption('form[data-limits] [name="seats_max"]', '3'); await p.fill('form[data-limits] [name="max_total"]', '500'); await p.click('form[data-limits] button[type=submit]'); await p.waitForTimeout(500);
    const ls = calls.filter(c => c.action === 'admin_ride_group_limits_save')[0];
    t(mode.n + ': Save limits sends the seat cap and the price limit', ls && ls.seats_max === 3 && ls.max_total === 500, JSON.stringify(ls));
    await p.click('[data-block="21"]'); await p.waitForTimeout(300);
    t(mode.n + ': Block asks first', /Block Rider One from group trips\?/.test(await p.innerText('body')));
    await p.fill('textarea[data-reason]', 'Shouting'); await p.click('button[data-yes]'); await p.waitForTimeout(600);
    const bl = calls.filter(c => c.action === 'admin_ride_group_block')[0];
    t(mode.n + ': confirming sends the user id and the reason', bl && bl.user_id === 21 && bl.reason === 'Shouting', JSON.stringify(bl));
    await p.click('[data-unblock="30"]'); await p.waitForTimeout(600);
    t(mode.n + ': Allow again sends the unblock', calls.some(c => c.action === 'admin_ride_group_unblock' && c.user_id === 30));
    await p.click('[data-sos-done="55"]'); await p.waitForTimeout(500);
    t(mode.n + ': Dealt with sends the resolve', calls.some(c => c.action === 'admin_ride_group_sos_resolve' && c.sos_id === 55));
    t(mode.n + ': no script errors', errs.length === 0, errs.join('|'));
    await ctx.close();
  }
  await b.close(); srv.close();
  console.log(pass + ' passed, ' + fails.length + ' failed'); fails.forEach(f => console.log('  FAIL ' + f)); process.exit(fails.length ? 1 : 0);
})();
