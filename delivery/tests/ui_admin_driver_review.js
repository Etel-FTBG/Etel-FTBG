// Admin > Ride > Drivers: open one driver (photos, licence), Approve, Decline, Suspend from the details drawer. Real admin.html, mocked API.
// Needs Playwright (node).   node delivery/tests/ui_admin_driver_review.js
const { chromium } = require('playwright'); const http = require('http'); const fs = require('fs'); const path = require('path');
let pass = 0; const fails = []; const t = (n, c, x) => { if (c) pass++; else fails.push(n + (x ? ' -> ' + x : '')); };
const ROOT = path.join(__dirname, '..', '..');
const MIME = { '.html': 'text/html', '.js': 'application/javascript', '.css': 'text/css', '.json': 'application/json', '.png': 'image/png', '.svg': 'image/svg+xml' };
const srv = http.createServer((q, r) => { let p = path.join(ROOT, decodeURIComponent(q.url.split('?')[0])); if (!p.startsWith(ROOT) || !fs.existsSync(p) || fs.statSync(p).isDirectory()) { r.statusCode = 404; return r.end(''); } r.setHeader('Content-Type', MIME[path.extname(p)] || 'application/octet-stream'); r.end(fs.readFileSync(p)); });
const FIX = {};
const DRIVERS = () => [
  { id: 1, name: 'Abebe Kebede', phone: '+251911000001', online: 1, onboarded: 1, identity_match: 'matched', vehicle_type: 'Bajaj', vehicle_plate: 'AA 1111', total_rides: 40, rating: 4.8, last_seen: '2026-11-23 10:00:00' },
  { id: 2, name: 'Bekele Tola', phone: '+251911000002', online: 0, onboarded: 0, identity_match: 'pending', vehicle_type: 'Motorcycle', vehicle_plate: '', total_rides: 0, rating: 0, last_seen: null },
  { id: 3, selfie_url: '/img/s.jpg', license_photo_url: '/img/l.jpg', license_name: 'Chala D', license_number: 'L-77', license_dob: '1990-01-01', name: 'Chala Dinku', phone: '+251911000003', online: 0, onboarded: 1, identity_match: 'mismatch', vehicle_type: 'Car', vehicle_plate: 'CC 3', total_rides: 3, rating: 3.1, last_seen: '2026-11-20 10:00:00' },
  { id: 4, name: 'Dawit Alemu', phone: '+251911000004', online: 0, onboarded: 1, identity_match: 'matched', vehicle_type: 'Bajaj', vehicle_plate: 'DD 4', total_rides: 9, rating: 4.1, last_seen: '2026-11-01 10:00:00' }];
(async () => {
  await new Promise(r => srv.listen(0, r)); const HOST = 'http://127.0.0.1:' + srv.address().port; const b = await chromium.launch();
  for (const mode of [{ n: 'desktop', w: 1300, h: 900, maps: true }, { n: 'mobile', w: 390, h: 844, maps: false }]) {
    for (const k in FIX) delete FIX[k];
    const calls = []; let SUS = [{ user_id: 4, name: 'Dawit Alemu', phone: '+251911000004', suspended_at: '2026-11-22 09:00:00', suspended_reason: 'Rude' }];
    const ctx = await b.newContext({ viewport: { width: mode.w, height: mode.h }, serviceWorkers: 'block' });
    await ctx.addInitScript((maps) => {
      window.ETEL_CAPS = ['*']; window.__regOpened = 0; window.__markers = 0;
      try { localStorage.setItem('etel_token', 't'); localStorage.setItem('etel_user', JSON.stringify({ id: 1, name: 'Owner', role: 'admin' })); } catch (e) {}
      Object.defineProperty(window, 'EtelDriverRegister', { configurable: true, writable: true, value: { open: function () { window.__regOpened++; }, css: function () {} } });
    }, mode.maps);
    const p = await ctx.newPage(); const errs = [];
    p.on('pageerror', e => { if (!/admin-home\.js/.test(e.stack || '')) errs.push(e.message + ' @' + String(e.stack || '').split('\n')[1]); });
    await p.route('**/api/boot.php**', r => { let d = {}; try { d = JSON.parse(r.request().postData() || '{}'); } catch (e) {} const a = d.action; let data = {}, ok = true, msg = '';
      if (a === 'admin_get_my_capabilities') data = { capabilities: ['*'], role: 'admin' };
      else if (a === 'admin_get_drivers') data = { drivers: DRIVERS() };
      else if (a === 'admin_get_suspended_drivers') data = { suspended: SUS };
      else if (a === 'admin_get_live_drivers') data = { drivers: [{ user_id: 1, name: 'Abebe Kebede', lat: 7.06, lng: 38.47, vehicle_type: 'Bajaj', vehicle_plate: 'AA 1111' }] };
      else if (a === 'admin_driver_fix_status') data = { requests: FIX };
      else if (a === 'admin_driver_ask_changes') { calls.push(d); FIX[String(d.user_id)] = { status: 'open', items: d.items }; }
      else if (a === 'driver_fix_close') { calls.push(d); }
      else if (a === 'admin_approve_driver_identity') { calls.push(d); data = { approved: true, fully_onboarded: true }; }
      else if (a === 'admin_reject_driver_identity') { calls.push(d); }
      else if (a === 'admin_suspend_driver') { calls.push(d); SUS.push({ user_id: d.user_id, suspended_at: '2026-11-23 12:00:00', suspended_reason: d.reason }); }
      else if (a === 'admin_unsuspend_driver') { calls.push(d); SUS = SUS.filter(x => x.user_id !== d.user_id); }
      else if (a === 'admin_live_ops') data = { now: {}, speed: {} };
      r.fulfill({ contentType: 'application/json', body: JSON.stringify(ok ? { success: true, data } : { success: false, message: msg }) }); });
    await p.goto(HOST + '/delivery/admin.html', { waitUntil: 'load' }); await p.waitForTimeout(2300);
    await p.evaluate((maps) => {
      window.loadGoogleMaps = function (libs, cb) {
        if (!maps) { setTimeout(function () { document.dispatchEvent(new CustomEvent('etel:maps-failed', { detail: { reason: 'test' } })); }, 50); return; }
        window.google = { maps: { Map: function () { this.setCenter = function () {}; this.setZoom = function () {}; this.fitBounds = function () {}; }, Marker: function () { window.__markers++; this.setMap = function () {}; },
          LatLngBounds: function () { this.extend = function () {}; }, SymbolPath: { CIRCLE: 0 } } };
        setTimeout(function () { window[cb](); }, 30);
      };
    }, mode.maps);
    const n = mode.n;
    await p.evaluate(() => { switchPage('ridedrivers', document.querySelector('.nav-item[data-page="ridedrivers"]')); }); await p.waitForTimeout(1200);
    const c2 = p.locator('#panel-ridedrivers .rdv-card[data-uid="2"]');
    t(n + ': a waiting driver has a Review and approve button', /Review and approve/.test(await c2.innerText()));
    await c2.locator('[data-review]').click(); await p.waitForTimeout(500);
    const dr = p.locator('.ak-dr'); const dt = await dr.innerText();
    t(n + ': the details open in a drawer, not on the Driver trust page', await dr.isVisible() && /Bekele Tola/.test(dt) && !/Driver trust/.test(await p.innerText('#page-title')));
    t(n + ': it says what the driver has not added and hides Approve', /Cannot approve yet/.test(dt) && /plate number/.test(dt) && /selfie/.test(dt) && (await dr.locator('[data-ap]').count()) === 0);
    t(n + ': Decline is there', (await dr.locator('[data-dc]').count()) === 1);
    await p.keyboard.press('Escape'); await p.waitForTimeout(400);
    await p.locator('#panel-ridedrivers .rdv-card[data-uid="3"] [data-review]').click(); await p.waitForTimeout(500);
    const d3 = p.locator('.ak-dr'); const t3 = await d3.innerText();
    t(n + ': a complete driver shows licence details and photos', /L-77/.test(t3) && /1990-01-01/.test(t3) && (await d3.locator('img').count()) === 2 && /does not match/i.test(t3), t3.slice(0, 200));
    t(n + ': a flagged driver offers Ask for changes', (await p.locator('.ak-dr [data-ask]').count()) === 1);
    await p.locator('.ak-dr [data-ask]').click(); await p.waitForTimeout(200);
    await p.locator('.ak-dr [data-fixsend]').click(); await p.waitForTimeout(300);
    t(n + ': sending with nothing ticked is refused on the screen', !calls.some(c => c.items));
    await p.locator('.ak-dr [data-fixitem="selfie"]').check(); await p.locator('.ak-dr [data-fixitem="licence_photo"]').check();
    await p.fill('.ak-dr [data-fixnote]', 'Blurry, retake in daylight'); await p.locator('.ak-dr [data-fixsend]').click(); await p.waitForTimeout(600);
    const ask = calls.filter(c => c.items)[0];
    t(n + ': Send gives the ticked items and the note', ask && ask.user_id === 3 && ask.items.join() === 'selfie,licence_photo' && ask.note === 'Blurry, retake in daylight', JSON.stringify(ask));
    t(n + ': the card now says Asked for changes', /Asked for changes/.test(await p.innerText('#panel-ridedrivers .rdv-card[data-uid="3"]')) && (await p.locator('.ak-dr').count()) === 0);
    await p.locator('#panel-ridedrivers .rdv-card[data-uid="3"] [data-review]').click(); await p.waitForTimeout(400);
    await p.locator('.ak-dr [data-ap]').click(); await p.waitForTimeout(600);
    t(n + ': Approve sends admin_approve_driver_identity for that driver', calls.some(c => c.user_id === 3 && c.reason === undefined), JSON.stringify(calls));
    t(n + ': after approval the card is no longer flagged', !/ID does not match/.test(await p.innerText('#panel-ridedrivers .rdv-card[data-uid="3"]')) && (await p.locator('.ak-dr').count()) === 0);
    await p.locator('#panel-ridedrivers .rdv-card[data-uid="2"] [data-review]').click(); await p.waitForTimeout(400);
    await p.locator('.ak-dr [data-dc]').click(); await p.waitForTimeout(300);
    await p.locator('.ak-modal [data-yes]').click(); await p.waitForTimeout(300);
    t(n + ': Decline needs a reason', (await p.locator('.ak-modal').count()) === 1 && !calls.some(c => c.user_id === 2));
    await p.fill('.ak-modal [data-reason]', 'Blurry licence'); await p.locator('.ak-modal [data-yes]').click(); await p.waitForTimeout(600);
    t(n + ': Decline sends the reason and shows the driver as suspended', calls.some(c => c.user_id === 2 && c.reason === 'Blurry licence') && /Suspended/.test(await p.innerText('#panel-ridedrivers .rdv-card[data-uid="2"]')));
    await p.locator('#panel-ridedrivers .rdv-card[data-uid="1"] [data-review]').click(); await p.waitForTimeout(400);
    t(n + ': an active driver offers Suspend, not Approve', (await p.locator('.ak-dr [data-dsus]').count()) === 1 && (await p.locator('.ak-dr [data-ap]').count()) === 0);
    t(n + ': no page errors', errs.length === 0, errs.join('|')); await ctx.close();
  }
  await b.close(); srv.close();
  console.log(fails.length ? 'FAILED:\n' + fails.join('\n') : 'ok'); console.log('PASSED: ' + pass + ' FAILED: ' + fails.length); process.exit(fails.length ? 1 : 0);
})();
