// Driver app W1/W2 (DW4 News, DW5/DW10 Vehicle, DW6 Fuel, DW7 ETEL Money, DW9 Invite, the Chats "New" mark) on the REAL driver page (release v27) with a mocked API. Needs Playwright (node). No server.
//   node delivery/tests/ui_driver_w1.js          ETEL_ROOT=/older/checkout node delivery/tests/ui_driver_w1.js   (fails on the old code)
// At 360/390 wide, light and dark, English and Amharic. SHOTS=<folder> also saves a picture of each window at 390 wide.
const { chromium } = require('playwright'); const http = require('http'), fs = require('fs'), path = require('path');
let pass = 0; const fails = []; const t = (n, c, x) => { if (c) pass++; else fails.push(n + (x ? ' -> ' + x : '')); };
const ROOT = process.env.ETEL_ROOT || path.join(__dirname, '..', '..'); const D = fs.existsSync(path.join(ROOT, 'delivery')) ? ROOT : path.join(ROOT, '..');
const MIME = { '.html': 'text/html', '.js': 'application/javascript', '.css': 'text/css', '.json': 'application/json', '.png': 'image/png', '.svg': 'image/svg+xml', '.webp': 'image/webp', '.woff2': 'font/woff2' };
const srv = http.createServer((q, r) => { const p = path.join(D, decodeURIComponent(q.url.split('?')[0])); if (!p.startsWith(D) || !fs.existsSync(p) || fs.statSync(p).isDirectory()) { r.statusCode = 404; return r.end(); } r.setHeader('Content-Type', MIME[path.extname(p)] || 'application/octet-stream'); fs.createReadStream(p).pipe(r); });
const ANN = [{ id: 1, category: 'news', title: 'Sample news <b>x</b>', body: 'Sample body', created_at: '2026-12-20 09:00:00', is_read: false },
  { id: 2, category: 'partner', title: 'Sample partner', body: 'Partner body', created_at: '2026-12-24 09:00:00', is_read: true }];
const PROFILE = { name: 'Sample Driver', onboarded: 1, online: 0, vehicle_type: 'qute', vehicle_make: 'Sample make', vehicle_color: 'Blue', vehicle_year: 2023, vehicle_plate: 'SAMPLE' };
async function load(b, HOST, W, theme, lang, st) {
  const ctx = await b.newContext({ viewport: { width: W, height: 780 }, serviceWorkers: 'block', geolocation: { latitude: 7.0621, longitude: 38.4763 }, permissions: ['geolocation'] });
  await ctx.addInitScript(([lg, th]) => { window.__etelHubBridge = true; localStorage.setItem('etel_lang', lg); localStorage.setItem('etel_token', 'tk'); localStorage.setItem('etel_driver_theme', th); localStorage.setItem('etel_theme', th);
    localStorage.setItem('etel_user', JSON.stringify({ id: 7, role: 'driver', roles: ['driver'], name: 'Sample Driver', phone: '0900000000' })); }, [lang, theme]);
  ctx.setDefaultTimeout(5000); const p = await ctx.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.route(/fonts\.googleapis|fonts\.gstatic|maps\.googleapis|maps\.gstatic|google\.com\/maps/, r => r.abort());
  await p.route('**/api/boot.php**', async r => {
    let body = {}; try { body = JSON.parse(r.request().postData() || '{}'); } catch (e) {}
    const a = new URL(r.request().url()).searchParams.get('action') || body.action; st.calls.push([a, body]);
    const ok = data => r.fulfill({ contentType: 'application/json', body: JSON.stringify({ success: true, data }) });
    const no = message => r.fulfill({ contentType: 'application/json', body: JSON.stringify({ success: false, message }) });
    if (st.down && st.down.indexOf(a) >= 0) return r.abort();
    if (a === 'get_patch_info') return ok({ version: 'v27' });
    if (a === 'driver_get_profile') return ok({ driver: PROFILE, active_ride: null });
    if (a === 'driver_get_announcements') return ok({ announcements: st.ann || [] });
    if (a === 'driver_get_debt') return ok({ owed: 120, limit: st.limit, blocked: false, left: 380 });
    if (a === 'driver_get_referral_info') return ok({ referral_code: 'SAMPLE', referred_count: 2 });
    if (a === 'ride_get_vehicle_types') return ok({ vehicle_types: ['bajaj', 'qute', 'car', 'moto', 'ev_car', 'minibus'] });
    if (a === 'driver_get_pending_vehicle_change') return ok({ request: st.request || null });
    if (a === 'driver_update_profile') { if (st.refuse) return no('You already have a vehicle change request awaiting admin review.'); st.request = { status: 'pending', requested_vehicle_type: body.vehicle_type, requested_vehicle_plate: body.vehicle_plate }; return ok({}); }
    if (a === 'driver_get_kpi_summary') return ok({ period: body.period, completed_rides: 1, gross_fare: 100, platform_fee: 0, net_earnings: 100, distance_km: 4, online_hours: 1, net_etb_per_hour: 100, fuel_cost_per_km: 8, using_real_fuel_rate: false, estimated_fuel_cost: 32, net_after_fuel: 68, net_etb_per_hour_after_fuel: 68, note: null });
    if (a === 'driver_list_fuel_logs') return ok({ logs: [] });
    if (a === 'driver_get_fuel_summary') return ok({ using_real_rate: !!st.real, real_cost_per_km: st.real ? 6.4 : null });
    ok({});
  });
  await p.goto(HOST + '/delivery/driver/index.html', { waitUntil: 'load' });
  await p.waitForFunction(() => document.getElementById('d2-home') && window.DRV && window.closeAnnouncements, null, { timeout: 15000 }).catch(() => {}); await p.waitForTimeout(1500);
  await p.evaluate(th => { document.body.classList.toggle('light-mode', th === 'light'); document.documentElement.setAttribute('data-etel-theme', th); }, theme);
  return { p, ctx, errs };
}
// Every window: inside the screen, 13px+, 44px+, contrast 4.5+, no emoji.
const audit = async (p, sel) => (await p.waitForTimeout(700), p.evaluate(s => {
  const root = document.querySelector(s); if (!root) return null;
  const vis = e => e.getClientRects().length > 0 && getComputedStyle(e).visibility !== 'hidden';
  const lum = c => { const v = c.slice(0, 3).map(x => { x /= 255; return x <= 0.03928 ? x / 12.92 : Math.pow((x + 0.055) / 1.055, 2.4); }); return 0.2126 * v[0] + 0.7152 * v[1] + 0.0722 * v[2]; };
  const nums = c => (c.match(/[\d.]+/g) || []).map(Number);
  const bg = e => { for (; e; e = e.parentElement) { const c = nums(getComputedStyle(e).backgroundColor); if (c.length === 3 || c[3] > 0.9) return c; } return [255, 255, 255]; };
  const small = [], low = [], tiny = [], faded = [];
  [root, ...root.querySelectorAll('*')].forEach(e => {
    if (!vis(e)) return; const cs = getComputedStyle(e);
    if (e.tagName !== 'BUTTON' && (parseFloat(cs.opacity) < 1 || cs.filter !== 'none')) faded.push(e.tagName + '.' + e.className);
    if ([...e.childNodes].some(n => n.nodeType === 3 && n.textContent.trim())) {
      if (parseFloat(cs.fontSize) < 13) small.push(e.textContent.trim().slice(0, 20));
      const a = lum(nums(cs.webkitTextFillColor || cs.color)), b = lum(bg(e)), k = (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
      if (k < 4.5) low.push(e.textContent.trim().slice(0, 20) + ' ' + k.toFixed(2));
    }
    if (/^(BUTTON|A|INPUT|TEXTAREA)$/.test(e.tagName)) { const r = e.getBoundingClientRect(); if (r.height < 44 || r.width < 44) tiny.push(e.textContent.trim().slice(0, 20) + ' ' + Math.round(r.height)); }
  });
  const r = root.getBoundingClientRect();
  return { small, low, tiny, faded, inside: r.left >= -0.5 && r.right <= innerWidth + 0.5 && r.bottom <= innerHeight + 0.5 && r.top >= -0.5, wide: document.documentElement.scrollWidth > innerWidth + 1 || root.scrollWidth > root.clientWidth + 1,
    emoji: /[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/u.test(root.textContent), text: root.textContent };
}, sel));
const clean = (tag, a, am) => {
  if (a) t(tag + 'nothing faded or blurred', !a.faded.length, a.faded.join());
  t(tag + 'window is there', !!a); if (!a) return;
  t(tag + 'inside the screen, nothing wider', a.inside && !a.wide, JSON.stringify([a.inside, a.wide]));
  t(tag + 'text 13px+, targets 44px+, contrast 4.5+, no emoji', !a.small.length && !a.low.length && !a.tiny.length && !a.emoji, JSON.stringify([a.small, a.low, a.tiny, a.emoji]));
  if (am) t(tag + 'in Amharic', /[\u1200-\u137F]/.test(a.text));
};
const shot = async (p, name, W) => { if (process.env.SHOTS && W === 390) await p.screenshot({ path: path.join(process.env.SHOTS, name + '.png') }); };
const win = '.w0-win';
const gone = async p => !(await p.$(win));
const last = (st, a) => { const c = st.calls.filter(x => x[0] === a).pop(); return c ? c[1] : null; };

(async () => {
  await new Promise(r => srv.listen(0, r)); const HOST = 'http://127.0.0.1:' + srv.address().port; const b = await chromium.launch();
  const idx = fs.readFileSync(path.join(D, 'delivery/driver/index.html'), 'utf8');
  t('driver/index.html loads driver-w1.css, driver-w1.js and driver-w2.js', /driver-w1\.css/.test(idx) && /js\/driver-w1\.js/.test(idx) && /js\/driver-w2\.js/.test(idx));
  const all = !process.env.ONE;
  for (const W of all ? [360, 390] : [390]) for (const theme of all ? ['light', 'dark'] : ['light']) for (const lang of all ? ['en', 'am'] : ['en']) {
    const tag = W + '/' + theme + '/' + lang + ' ', am = lang === 'am', sh = theme + '-' + lang;
    try {   // News, Money, Invite
      const st = { calls: [], ann: ANN, limit: 500 }, r = await load(b, HOST, W, theme, lang, st), p = r.p;
      await p.evaluate(() => window.openAnnouncements('news')); await p.waitForSelector('.w1d-news');
      clean(tag + 'news: ', await audit(p, win), am); await shot(p, 'news-' + sh, W);
      t(tag + 'news: the "Etel" tab first, server words as text, one New mark', (await p.$$('.w1d-news')).length === 1 && /<b>x<\/b>/.test(await p.textContent(win)) && (await p.$$('.w1d-badge')).length === 1);
      await p.click('[data-tab="all"]'); t(tag + 'news: All shows both', (await p.$$('.w1d-news')).length === 2);
      await p.click('[data-tab="partners"]'); t(tag + 'news: Partners', (await p.$$('.w1d-news')).length === 1 && /Sample partner/.test(await p.textContent(win)));
      t(tag + 'news: the unread one is marked read', last(st, 'driver_mark_announcement_read') && last(st, 'driver_mark_announcement_read').announcement_id === 1);
      await p.click('.w0-x'); await p.waitForTimeout(300); t(tag + 'news: Back closes', await gone(p));
      st.ann = []; await p.evaluate(() => window.openAnnouncements('partner')); await p.waitForTimeout(600); clean(tag + 'news, empty: ', await audit(p, win), am); await p.keyboard.press('Escape'); await p.waitForTimeout(300);
      st.down = ['driver_get_announcements']; await p.evaluate(() => window.openAnnouncements('news')); await p.waitForSelector('[data-retry]'); clean(tag + 'news, no signal: ', await audit(p, win), am);
      st.down = []; st.ann = ANN; await p.click('[data-retry]'); await p.waitForSelector('.w1d-news'); t(tag + 'news: "Try again" works', true); await p.keyboard.press('Escape'); await p.waitForTimeout(300);
      await p.evaluate(() => window.openEtelMoneyInfo()); await p.waitForTimeout(700);
      let a = await audit(p, win); clean(tag + 'money: ', a, am); await shot(p, 'money-' + sh, W);
      t(tag + 'money: the server limit, no percent, nothing about "not blocked"', /500/.test(a.text) && !/%|percent/i.test(a.text) && !/nothing is blocked/i.test(a.text), a.text);
      await p.evaluate(() => { window.__top = 0; window.openEtelMoneyTopup = () => window.__top++; }); await p.click('.w0-win [data-top]'); await p.waitForTimeout(400);
      t(tag + 'money: "Top up now" uses the old top up', (await p.evaluate(() => window.__top)) === 1 && await gone(p));
      st.limit = 0; await p.evaluate(() => window.openEtelMoneyInfo()); await p.waitForTimeout(600); t(tag + 'money: limit off says so', am || /No limit is set now/.test(await p.textContent(win))); await p.keyboard.press('Escape'); await p.waitForTimeout(300);
      st.down = ['driver_get_debt']; await p.evaluate(() => window.openEtelMoneyInfo()); await p.waitForTimeout(600); t(tag + 'money: no signal shows no number', !/500/.test(await p.textContent(win))); clean(tag + 'money, no signal: ', await audit(p, win), am); st.down = []; await p.keyboard.press('Escape'); await p.waitForTimeout(300);
      await p.evaluate(() => window.openReferral()); await p.waitForSelector('.w1d-code');
      clean(tag + 'invite: ', await audit(p, win), am); await shot(p, 'invite-' + sh, W);
      await p.evaluate(() => { window.__shared = null; navigator.share = d => { window.__shared = d; return Promise.resolve(); }; }); await p.click('[data-share]');
      const s = await p.evaluate(() => window.__shared); t(tag + 'invite: shares the code and the same sign-up link', s && /SAMPLE/.test(s.text) && /delivery\/login\?role=driver&mode=register/.test(s.text), JSON.stringify(s));
      await p.click('[data-copy]'); await p.waitForTimeout(300); t(tag + 'invite: copy says so', (await p.textContent('.w0-win .w0-help')).length > 3);
      t(tag + 'news/money/invite: no page errors', !r.errs.length, r.errs.join('|')); await r.ctx.close();
    } catch (e) { t(tag + 'news/money/invite ran', false, e.message.split('\n')[0]); }
    try {   // Vehicle and Fuel
      const st = { calls: [] }, r = await load(b, HOST, W, theme, lang, st), p = r.p;
      await p.evaluate(() => window.openVehicleInfoEdit()); await p.waitForSelector('[data-t]');
      clean(tag + 'vehicle: ', await audit(p, win), am); await shot(p, 'vehicle-' + sh, W);
      t(tag + 'vehicle: the server types, with Qute chosen', (await p.$$('.w1d-type')).length === 6 && (await p.getAttribute('[data-t="qute"]', 'aria-checked')) === 'true');
      await p.fill('#w1d-plate', ''); await p.click('[data-save]'); t(tag + 'vehicle: asks for the plate', !last(st, 'driver_update_profile'));
      await p.click('[data-t="car"]'); await p.fill('#w1d-plate', 'sample-2'); await p.click('[data-save]'); await p.waitForTimeout(800);
      let s = last(st, 'driver_update_profile');
      t(tag + 'vehicle: same call and fields', s && s.vehicle_type === 'car' && s.vehicle_plate === 'SAMPLE-2' && s.vehicle_make === 'Sample make' && s.vehicle_color === 'Blue' && s.vehicle_year === '2023', JSON.stringify(s));
      t(tag + 'vehicle: says Etel checks it first, and Save waits', (am || /Etel will check it/.test(await p.textContent(win))) && !(await p.isEnabled('[data-save]')));
      await p.click('.w0-x'); await p.waitForTimeout(300);
      await p.evaluate(() => window.openVehicleInfoEdit()); await p.waitForSelector('[data-t]'); clean(tag + 'vehicle, waiting: ', await audit(p, win), am);
      t(tag + 'vehicle: a waiting change is shown', !!(await p.$('.w0-win .w0-note.warn')) && !(await p.isEnabled('[data-save]'))); await p.click('.w0-x'); await p.waitForTimeout(300);
      st.request = { status: 'rejected', reject_reason: 'Sample reason' }; await p.evaluate(() => window.openVehicleInfoEdit()); await p.waitForSelector('[data-t]');
      t(tag + 'vehicle: a refused change shows the reason', /Sample reason/.test(await p.textContent(win))); clean(tag + 'vehicle, refused: ', await audit(p, win), am);
      st.refuse = true; await p.click('[data-save]'); await p.waitForTimeout(600); t(tag + 'vehicle: the server reason shows', /awaiting admin review/.test(await p.textContent('.w0-win .w0-help'))); st.refuse = false;
      await p.click('.w0-x'); await p.waitForTimeout(300);
      st.down = ['ride_get_vehicle_types']; await p.evaluate(() => window.openVehicleInfoEdit()); await p.waitForSelector('[data-retry]'); st.down = []; await p.click('[data-retry]'); await p.waitForSelector('[data-t]'); t(tag + 'vehicle: no signal, then "Try again"', true); await p.click('.w0-x'); await p.waitForTimeout(300);
      await p.evaluate(() => window.openFuelLogForm()); await p.waitForSelector('#w1d-lit'); await p.waitForTimeout(400);
      clean(tag + 'fuel: ', await audit(p, win), am);
      await p.click('[data-fsave]'); t(tag + 'fuel: asks for liters', !last(st, 'driver_add_fuel_log'));
      st.real = true; await p.fill('#w1d-lit', '9'); await p.fill('#w1d-paid', '1170'); await p.click('[data-fsave]'); await p.waitForTimeout(700);
      s = last(st, 'driver_add_fuel_log'); t(tag + 'fuel: same call', s && s.liters === 9 && s.cost_etb === 1170 && s.odometer_km === null, JSON.stringify(s));
      t(tag + 'fuel: no red error message', !(await p.evaluate(() => /Cannot|undefined|TypeError/.test((document.getElementById('driver-toasts') || {}).textContent || ''))));
      t(tag + 'fuel: the real cost per km from the server', /6\.40/.test(await p.textContent(win))); clean(tag + 'fuel saved: ', await audit(p, win), am); await shot(p, 'fuel-' + sh, W);
      await p.keyboard.press('Escape'); await p.waitForTimeout(300);
      await p.evaluate(() => { if (window.switchPage) switchPage('chats'); }); await p.waitForSelector('#page-chats .news-new-badge', { state: 'visible' });
      const k = await p.evaluate(() => { const e = document.querySelector('#page-chats .news-new-badge'), c = getComputedStyle(e); return [c.color, c.backgroundColor]; });
      t(tag + 'chats: the "New" mark is navy on gold', k[0] === 'rgb(6, 18, 48)' && k[1] === 'rgb(246, 194, 43)', k.join());
      t(tag + 'vehicle/fuel: no page errors', !r.errs.length, r.errs.join('|')); await r.ctx.close();
    } catch (e) { t(tag + 'vehicle/fuel ran', false, e.message.split('\n')[0]); }
  }
  await b.close(); srv.close();
  console.log(pass + ' passed, ' + fails.length + ' failed'); fails.slice(0, 40).forEach(f => console.log('FAIL ' + f)); process.exit(fails.length ? 1 : 0);
})();
