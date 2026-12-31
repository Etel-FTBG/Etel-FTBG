// Driver app: the money page shows the amount that "Cash received" settles, and the Message buttons open the real chat window.
// The REAL pages with a pretend server. Needs Playwright (node).   node delivery/tests/ui_driver_amount_chat.js      SHOTS=/dir takes pictures
//   ETEL_ROOT=/older/checkout node delivery/tests/ui_driver_amount_chat.js   (fails on the old code)
const { chromium } = require('playwright'); const http = require('http'), fs = require('fs'), path = require('path');
let pass = 0; const fails = []; const t = (n, c, x) => { if (c) pass++; else fails.push(n + (x ? ' -> ' + x : '')); };
const ROOT = process.env.ETEL_ROOT || path.join(__dirname, '..', '..'); const D = fs.existsSync(path.join(ROOT, 'delivery')) ? ROOT : path.join(ROOT, '..');
const MIME = { '.html': 'text/html', '.js': 'application/javascript', '.css': 'text/css', '.json': 'application/json', '.png': 'image/png', '.svg': 'image/svg+xml', '.webp': 'image/webp', '.woff2': 'font/woff2' };
const srv = http.createServer((q, r) => { const p = path.join(D, decodeURIComponent(q.url.split('?')[0])); if (!p.startsWith(D) || !fs.existsSync(p) || fs.statSync(p).isDirectory()) { r.statusCode = 404; return r.end(); } r.setHeader('Content-Type', MIME[path.extname(p)] || 'application/octet-stream'); fs.createReadStream(p).pipe(r); });
const SHOTS = process.env.SHOTS || '';
const RIDE = { id: 88, status: 'in_progress', passenger_name: 'Selam Bekele', passenger_phone: '0911223344', pickup_address: 'Near Tecno Campus gate', pickup_lat: 7.0701, pickup_lng: 38.4801, dropoff_address: 'Haile Resort, Hawassa', dropoff_lat: 7.05, dropoff_lng: 38.47, payment_method: 'cash', traveled_km: 2.1, meter_fare: 255.84, fare_total: 255.84, fare_final: 280, fare_base: 100, fare_distance: 155.84 };
const METER = { fare_total: 255.84, fare_base: 100, fare_distance: 155.84, distance_km: 2.1 };
// answer = what the server says to End trip; row = the same trip on the next update; old = a server without cash_due
const CASES = [
  { n: 'agreed price', answer: { fare: 305, cash_due: 305 }, row: { fare_final: 305, cash_due: 305 }, big: '305', trip: '305.00', keep: '289.75' },
  { n: 'agreed price, older server', answer: { fare: 305 }, row: { fare_final: 305 }, big: '305', trip: '305.00', keep: '289.75' },
  { n: 'promo code', answer: { fare: 225.84, cash_due: 225.84, promo_code: 'NEW', promo_discount: 30 }, row: { fare_final: 225.84, cash_due: 225.84, promo_code: 'NEW', promo_discount: 30 }, big: '226', trip: '225.84', keep: null },
  { n: 'group trip', answer: { fare: 300, cash_due: 200, is_group: true }, row: { fare_final: 300, cash_due: 200, is_group: true }, big: '200', trip: '300.00', keep: null },
  { n: 'normal trip', answer: { fare: 255.84, cash_due: 255.84 }, row: { fare_final: 255.84, cash_due: 255.84 }, big: '256', trip: '255.84', keep: '243.05' },
];
const MSGS = [{ id: 1, sender_role: 'passenger', sender_name: 'Selam', body: 'I am at the gate', sent_at: '2026-12-31 11:58:00' }, { id: 2, sender_role: 'driver', sender_name: 'Tesfaye', body: 'On my way', sent_at: '2026-12-31 11:59:00' }];
async function open(b, HOST, W, theme, lang) {
  const ctx = await b.newContext({ viewport: { width: W, height: 800 }, deviceScaleFactor: SHOTS ? 2 : 1, serviceWorkers: 'block', geolocation: { latitude: 7.0621, longitude: 38.4763 }, permissions: ['geolocation'] });
  await ctx.addInitScript(([lg, th]) => { localStorage.setItem('etel_lang', lg); localStorage.setItem('etel_token', 'tk'); localStorage.setItem('etel_driver_theme', th); localStorage.setItem('etel_theme', th);
    localStorage.setItem('etel_user', JSON.stringify({ id: 7, role: 'driver', roles: ['driver', 'customer'], name: 'Tesfaye M', phone: '0911000218' })); }, [lang, theme]);
  ctx.setDefaultTimeout(6000); const p = await ctx.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message)); p.on('dialog', d => d.accept());
  p.srv = { active: null, answer: {} };
  await p.route(/fonts\.googleapis|fonts\.gstatic|maps\.googleapis|maps\.gstatic|google\.com\/maps/, r => r.abort());
  await p.route('**/api/boot.php**', async r => { const u = new URL(r.request().url()); let a = u.searchParams.get('action'); if (!a) { try { a = JSON.parse(r.request().postData() || '{}').action; } catch (e) {} }
    const say = d => r.fulfill({ contentType: 'application/json', body: JSON.stringify({ success: true, data: d }) });
    if (a === 'get_patch_info') return say({ version: 'v27' });
    if (a === 'driver_get_commission') return say({ rate: 0.05, phase: 'standard', ends_on: '', standard_rate: 0.05 });
    if (a === 'driver_get_debt') return say({ owed: 180, limit: 500, blocked: false, left: 320 });
    if (a === 'driver_arrived') return say(Object.assign({ arrived: true }, METER, p.srv.answer));
    if (a === 'driver_get_profile') return say({ user_id: 7, name: 'Tesfaye M', is_online: 1, active_ride: p.srv.active });
    if (a === 'get_ride_messages') return say({ messages: MSGS, other_typing: false });
    say({}); });
  await p.goto(HOST + '/delivery/driver/index.html', { waitUntil: 'load' });
  await p.waitForFunction(() => document.getElementById('d5-trip') && window.DRV, null, { timeout: 15000 }); await p.waitForTimeout(1200);
  await p.evaluate(th => { document.body.classList.toggle('light-mode', th === 'light'); document.documentElement.setAttribute('data-etel-theme', th); }, theme);
  return { p, ctx, errs };
}
const put = (p, r) => { p.srv.active = r; return p.evaluate(rd => { DRV.isOnline = true; DRV.activeRide = Object.assign({}, rd); renderActiveRide(DRV.activeRide); }, r); };
const page = p => p.evaluate(() => { const g = s => [...document.querySelectorAll('#d5-trip ' + s)].map(e => e.textContent.trim()); return { st: document.documentElement.getAttribute('data-d5'), big: g('.d5-h .d5-money')[0], rows: g('.d5-row b') }; });
// the chat window is open, on top, for this trip and as the driver
const chat = p => p.evaluate(() => { const o = document.getElementById('rc-overlay'), q = document.getElementById('rc-panel'); if (!o || !q || !o.classList.contains('rc-open')) return 'closed'; const r = q.getBoundingClientRect(), e = document.elementFromPoint(r.left + r.width / 2, r.top + 30); return e && q.contains(e) ? 'open' : 'covered'; });
// every text of the chat window against the first solid colour behind it (WCAG 4.5)
const faint = p => p.evaluate(() => { const n = c => c.match(/[\d.]+/g).map(Number), L = c => { const m = n(c).slice(0, 3).map(v => { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); }); return 0.2126 * m[0] + 0.7152 * m[1] + 0.0722 * m[2]; };
  const back = e => { for (; e; e = e.parentElement) { const s = getComputedStyle(e), g = s.backgroundImage.match(/rgb\([^)]*\)/), c = n(s.backgroundColor); if (g) return g[0]; if (c.length < 4 || c[3] > 0.9) return s.backgroundColor; } return 'rgb(255,255,255)'; };
  const out = []; document.querySelectorAll('#rc-panel *').forEach(e => { if (!e.offsetParent || ![...e.childNodes].some(x => x.nodeType === 3 && x.textContent.trim())) return; const a = L(getComputedStyle(e).color), z = L(back(e)), r = (Math.max(a, z) + 0.05) / (Math.min(a, z) + 0.05); if (r < 4.5) out.push((e.id || e.className) + ' ' + r.toFixed(1)); }); return out; });
async function press(p, sel) { await p.click(sel); await p.waitForTimeout(700); const s = await chat(p); p.faint = await faint(p); if (SHOTS && p.shot) await p.screenshot({ path: SHOTS + '/' + p.shot + '-chat.png' }); await p.evaluate(() => { try { RideChat.close(); } catch (e) { /* it was not open */ } }); await p.waitForTimeout(400); return s; }
(async () => {
  await new Promise(r => srv.listen(0, r)); const HOST = 'http://127.0.0.1:' + srv.address().port; const b = await chromium.launch();
  const looks = process.env.ONE ? [[390, 'light', 'en']] : [[360, 'light', 'en'], [390, 'dark', 'en'], [360, 'dark', 'am'], [390, 'light', 'am']];
  for (const [W, theme, lang] of looks) {
    const tag = W + '/' + theme + '/' + lang + ': ', { p, ctx, errs } = await open(b, HOST, W, theme, lang); if (SHOTS) p.shot = [W, theme, lang].join('-');
    try {
      await put(p, Object.assign({}, RIDE, { status: 'accepted' })); await p.waitForSelector('#d4-trip [data-a="chat"]', { state: 'visible' }); await p.waitForTimeout(400);
      { const s = await press(p, '#d4-trip [data-a="chat"]'); t(tag + 'on the way to the rider: Message opens the chat', s === 'open', s); }
      for (const c of CASES) {
        await put(p, RIDE); await p.waitForSelector('#d5-trip [data-a="end"]', { state: 'visible' }); await p.waitForTimeout(300);
        if (c === CASES[0]) { const s = await press(p, '#d5-trip [data-a="chat"]'); t(tag + 'on the trip: Message opens the chat', s === 'open', s); t(tag + 'every text in the chat window is easy to read', s === 'open' && !p.faint.length, p.faint.join(', ')); }
        p.srv.answer = c.answer; p.srv.active = Object.assign({}, RIDE, METER, { status: 'arrived', arrived_at: '2026-12-31 12:00:00' }, c.row);
        await p.click('#d5-trip [data-a="end"]'); await p.click('.ed-yes'); await p.waitForFunction(() => document.documentElement.getAttribute('data-d5') === 'pay'); await p.waitForTimeout(150);
        const ok = s => (s.big || '').replace(/^\D+/, '') === c.big && s.rows[0] === c.trip && (c.keep === null ? s.rows.length === 1 : s.rows[1] === c.keep);
        if (c === CASES[0]) t(tag + 'the amount is in view, not scrolled under the map', await p.evaluate(() => { const h = document.querySelector('#d5-trip .d5-h'), r = h.getBoundingClientRect(), e = document.elementFromPoint(r.left + 20, r.top + 3); return !!e && h.contains(e); }));
        const now = await page(p); t(tag + c.n + ': right after End trip', ok(now), JSON.stringify(now));
        await p.evaluate(() => _applyActiveRideUpdate(null)); await put(p, p.srv.active); await p.waitForTimeout(1200);
        const next = await page(p); t(tag + c.n + ': after the next update of the server', ok(next), JSON.stringify(next));
        if (SHOTS) await p.screenshot({ path: SHOTS + '/' + p.shot + '-' + c.n.replace(/\W+/g, '-') + '.png' });
        if (c === CASES[0]) { const s = await press(p, '#d5-trip [data-a="chat"]'); t(tag + 'on the money page: Message opens the chat', s === 'open', s); }
      }
      t(tag + 'no page errors', errs.length === 0, errs.slice(0, 3).join(' | '));
    } catch (e) { fails.push(tag + 'stopped: ' + e.message.split('\n')[0]); }
    await ctx.close();
  }
  await b.close(); srv.close(); console.log(pass + ' passed, ' + fails.length + ' failed'); fails.forEach(f => console.log('  FAIL ' + f)); process.exit(fails.length ? 1 : 0);
})();
