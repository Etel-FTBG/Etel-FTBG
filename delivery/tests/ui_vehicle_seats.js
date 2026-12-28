// Seats per vehicle, set by the admin (Admin > Pricing) and shown to riders (ride-vehicle-list.js + admin-pricing-studio.js, the REAL files). Mocked API. Needs Playwright (node).
//   node delivery/tests/ui_vehicle_seats.js        ETEL_ROOT=/older/checkout node delivery/tests/ui_vehicle_seats.js   (fails on the old code)
// Real case (28 Dec 2026): the system said the Qute has 3 seats, but a Qute carries 4 riders + the driver. The numbers were fixed in the code.
const { chromium } = require('playwright'); const http = require('http'), fs = require('fs'), path = require('path');
let pass = 0; const fails = []; const t = (n, c, x) => { if (c) pass++; else fails.push(n + (x ? ' -> ' + x : '')); };
const ROOT = process.env.ETEL_ROOT || path.join(__dirname, '..', '..'); const D = fs.existsSync(path.join(ROOT, 'delivery')) ? ROOT : path.join(ROOT, '..');
const MIME = { '.html': 'text/html', '.js': 'application/javascript', '.css': 'text/css', '.json': 'application/json', '.png': 'image/png', '.svg': 'image/svg+xml', '.webp': 'image/webp' };
const srv = http.createServer((q, r) => { const p = path.join(D, decodeURIComponent(q.url.split('?')[0])); if (!p.startsWith(D) || !fs.existsSync(p) || fs.statSync(p).isDirectory()) { r.writeHead(404); return r.end('no'); } r.writeHead(200, { 'content-type': MIME[path.extname(p)] || 'application/octet-stream' }); r.end(fs.readFileSync(p)); });
const VLIST = fs.readFileSync(path.join(D, 'delivery/js/ride-vehicle-list.js'), 'utf8');
(async () => {
  await new Promise(r => srv.listen(0, r)); const HOST = 'http://127.0.0.1:' + srv.address().port; const b = await chromium.launch();
  // ---------- the rider's vehicle list ----------
  const rider = async (seats) => {
    const ctx = await b.newContext({ viewport: { width: 390, height: 800 }, serviceWorkers: 'block' }); const p = await ctx.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message));
    await p.setContent('<!doctype html><body><div id="view-book" data-step="2"><div id="vtype-row">' + ['bajaj', 'qute', 'car', 'ev_car', 'minibus', 'moto'].map(v => '<div class="vtype-chip" data-vtype="' + v + '"><span class="vt-name">' + v + '</span><span class="vt-price">ETB 100</span></div>').join('') + '</div></div></body>');
    await p.evaluate(s => { window.RIDE = { selectedVtype: 'bajaj' }; const real = window.fetch; window.fetch = function (u) { if (String(u).indexOf('ride_get_vehicle_types') >= 0) { const d = { vehicle_types: ['bajaj', 'qute', 'car', 'ev_car', 'minibus', 'moto'], rates: {}, eta_min: {}, driver_availability: { bajaj: 1, qute: 1, car: 1, ev_car: 1, minibus: 1, moto: 1 } }; if (s) d.seats = s; return Promise.resolve({ json: () => Promise.resolve({ success: true, data: d }) }); } return Promise.resolve({ json: () => Promise.resolve({ success: false }) }); }; }, seats);
    await p.addScriptTag({ content: VLIST }); await p.waitForTimeout(900);
    const out = await p.evaluate(() => { const o = {}; document.querySelectorAll('#vtype-row .vtype-chip').forEach(c => { const e = c.querySelector('.vt-eta'); o[c.getAttribute('data-vtype')] = e ? e.textContent.trim() : null; }); return o; });
    await ctx.close(); return { out, errs };
  };
  let r = await rider({ bajaj: 3, qute: 4, car: 5, ev_car: 4, minibus: 14, moto: 1 });
  t('rider: Qute shows "4 seats" (4 riders + the driver) from the server number, still with its note "has doors"', r.out.qute === '4 seats · has doors', JSON.stringify(r.out));
  t('rider: an admin number is used for every vehicle (car 5, minibus 14, bajaj 3, moto "1 seat")', r.out.car === '5 seats' && r.out.minibus === '14 seats' && r.out.bajaj === '3 seats' && r.out.moto === '1 seat', JSON.stringify(r.out));
  r = await rider({ qute: 6 });
  t('rider: the admin can change the Qute to 6 and the list follows', r.out.qute === '6 seats · has doors', JSON.stringify(r.out));
  r = await rider(null);
  t('rider: with no numbers from the server the built-in ones are used and Qute is 4, not 3', r.out.qute === '4 seats · has doors' && r.out.bajaj === '3 seats' && r.out.car === '4 seats' && r.out.minibus === '12 seats', JSON.stringify(r.out));
  t('rider: no page errors', r.errs.length === 0, r.errs.join('|'));
  // ---------- the admin pricing card ----------
  const ctx = await b.newContext({ viewport: { width: 1300, height: 1000 }, serviceWorkers: 'block' });
  await ctx.addInitScript(() => { window.ETEL_CAPS = ['*']; try { localStorage.setItem('etel_token', 't'); localStorage.setItem('etel_user', JSON.stringify({ id: 1, name: 'Owner', role: 'admin' })); } catch (e) {} });
  const p = await ctx.newPage(); const errs = []; const saves = []; p.on('pageerror', e => { if (!/admin-home\.js/.test(e.stack || '')) errs.push(e.message); });
  const row = (vt, base, seats) => { const o = { vehicle_type: vt, base_fare: base, per_km_rate: 30, per_km_rate_open: 30, wait_rate_per_min: 3, min_fare: base, min_fare_short_trip: base, active: 1 }; if (seats != null) o.seats = seats; return o; };
  await p.route('**/api/boot.php**', r => { let d = {}; try { d = JSON.parse(r.request().postData() || '{}'); } catch (e) {} const a = d.action; let data = {};
    if (a === 'admin_get_my_capabilities') data = { capabilities: ['*'], role: 'admin' };
    else if (a === 'admin_get_ride_fare_rules') data = { rules: [row('bajaj', 60, 3), row('qute', 120, 4), row('moto', 40, null)], ride_surge_multiplier: 1.3, open_alert_etb: 500, open_alert_default: 500 };
    else if (a === 'admin_update_ride_fare_rule') saves.push(d);
    else if (a === 'admin_live_ops') data = { now: {}, speed: {} };
    r.fulfill({ contentType: 'application/json', body: JSON.stringify({ success: true, data }) }); });
  await p.goto(HOST + '/delivery/admin.html', { waitUntil: 'load' }); await p.waitForTimeout(2300);
  await p.evaluate(() => { AdminWS.show('ride'); }); await p.waitForTimeout(300); await p.evaluate(() => { switchPage('pricing', document.querySelector('.nav-item[data-page="pricing"]')); }); await p.waitForTimeout(1200);
  await p.click('#pricing-studio .ps-tabs [data-tab="fares"]').catch(() => {}); await p.waitForTimeout(500);
  const card = async vt => p.evaluate(v => { const c = document.querySelector('.ps-v[data-vt="' + v + '"]'); if (!c) return null; const i = c.querySelector('input[data-f="seats"]'); return i ? { val: i.value, type: i.type, min: i.min, step: i.step, label: i.closest('label').textContent.trim() } : { none: true }; }, vt);
  const q = await card('qute');
  t('admin: the Qute card has a "Passenger seats" box with the saved number 4 (whole numbers, from 1)', q && q.val === '4' && q.type === 'number' && q.step === '1' && q.min === '1' && /Passenger seats/.test(q.label) && /driver/.test(q.label), JSON.stringify(q));
  const bj = await card('bajaj'); t('admin: the Bajaj card shows 3', bj && bj.val === '3', JSON.stringify(bj));
  saves.length = 0; try { await p.fill('.ps-v[data-vt="qute"] input[data-f="seats"]', '5', { timeout: 3000 }); } catch (e) { /* no seats box: the checks below fail */ } await p.click('.ps-v[data-vt="qute"] [data-save-vt]').catch(() => {}); await p.waitForTimeout(600);
  t('admin: Save sends the vehicle with its prices AND seats 5', saves.length === 1 && saves[0].vehicle_type === 'qute' && saves[0].seats === 5 && saves[0].base_fare === 120, JSON.stringify(saves[0]));
  saves.length = 0; const mo = await card('moto'); await p.click('.ps-v[data-vt="moto"] [data-save-vt]'); await p.waitForTimeout(600);
  t('admin: a vehicle whose seats box is empty (old server) saves its prices WITHOUT a seats value', mo && mo.val === '' && saves.length === 1 && !('seats' in saves[0]), JSON.stringify([mo, saves[0]]));
  t('admin: no page errors', errs.length === 0, errs.join('|'));
  await ctx.close(); await b.close(); srv.close();
  console.log('PASS ' + pass + ' / FAIL ' + fails.length); fails.forEach(f => console.log('FAIL: ' + f)); process.exit(fails.length ? 1 : 0);
})();
