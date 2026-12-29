// Driver app W0 (trip reliability windows DW1, DW2, DW3, DW8) on the REAL driver page (release v27) with a mocked API. Needs Playwright (node). No server.
//   node delivery/tests/ui_driver_w0.js          ETEL_ROOT=/older/checkout node delivery/tests/ui_driver_w0.js   (fails on the old code)
// At 360/390 wide, light and dark, English and Amharic. SHOTS=<folder> also saves a picture of each window at 390 wide.
const { chromium } = require('playwright'); const http = require('http'), fs = require('fs'), path = require('path');
let pass = 0; const fails = []; const t = (n, c, x) => { if (c) pass++; else fails.push(n + (x ? ' -> ' + x : '')); };
const ROOT = process.env.ETEL_ROOT || path.join(__dirname, '..', '..'); const D = fs.existsSync(path.join(ROOT, 'delivery')) ? ROOT : path.join(ROOT, '..');
const MIME = { '.html': 'text/html', '.js': 'application/javascript', '.css': 'text/css', '.json': 'application/json', '.png': 'image/png', '.svg': 'image/svg+xml', '.webp': 'image/webp', '.woff2': 'font/woff2' };
const srv = http.createServer((q, r) => { const p = path.join(D, decodeURIComponent(q.url.split('?')[0])); if (!p.startsWith(D) || !fs.existsSync(p) || fs.statSync(p).isDirectory()) { r.statusCode = 404; return r.end(); } r.setHeader('Content-Type', MIME[path.extname(p)] || 'application/octet-stream'); fs.createReadStream(p).pipe(r); });
const RIDE = { id: 88, status: 'in_progress', passenger_name: 'Selam Bekele', passenger_phone: '0911223344', pickup_address: 'Near Tecno Campus gate', pickup_lat: 7.0701, pickup_lng: 38.4801, dropoff_address: 'Haile Resort, Hawassa', dropoff_lat: 7.05, dropoff_lng: 38.47, fare_final: 305, meter_fare: 305, traveled_km: 4.1, distance_km: 4.1, payment_method: 'cash', wait_active: false, wait_minutes: 0, wait_etb: 0 };
const ALL = { support_phone: '+251 911 000 111', support_telegram: 'https://t.me/sample_support', support_email: 'help@example.com' };

async function load(b, HOST, W, theme, lang, st, hub) {
  const ctx = await b.newContext({ viewport: { width: W, height: 780 }, serviceWorkers: 'block', geolocation: { latitude: 7.0621, longitude: 38.4763 }, permissions: ['geolocation'] });
  await ctx.addInitScript(([lg, th, hb]) => { if (hb) window.__etelHubBridge = true; if (sessionStorage.getItem('w0t')) return; sessionStorage.setItem('w0t', '1'); localStorage.setItem('etel_lang', lg); localStorage.setItem('etel_token', 'tk'); localStorage.setItem('etel_driver_theme', th); localStorage.setItem('etel_theme', th);
    localStorage.setItem('etel_user', JSON.stringify({ id: 7, role: 'driver', roles: ['driver'], name: 'Sample Driver', phone: '0900000000' })); }, [lang, theme, !!hub]);
  ctx.setDefaultTimeout(5000); const p = await ctx.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.route(/fonts\.googleapis|fonts\.gstatic|maps\.googleapis|maps\.gstatic|google\.com\/maps/, r => r.abort());
  await p.route('**/api/boot.php**', async r => {
    let body = {}; try { body = JSON.parse(r.request().postData() || '{}'); } catch (e) {}
    const a = new URL(r.request().url()).searchParams.get('action') || body.action; st.calls.push(a); if (a === 'submit_ride_issue') st.issue = body;
    const ok = data => r.fulfill({ contentType: 'application/json', body: JSON.stringify({ success: true, data }) });
    if (a === 'get_patch_info') return ok({ version: 'v27' });
    if (a === 'get_hub_apps') { if (st.hubFail) return r.abort(); return ok({ apps: {}, texts: st.texts || {} }); }
    if (a === 'driver_get_profile') return ok({ driver: { name: 'Sample Driver', onboarded: 1, online: st.online ? 1 : 0 }, active_ride: st.ride });
    if (a === 'driver_trip_still_waiting') { if (st.stillFail) return r.fulfill({ status: 500, contentType: 'application/json', body: '{"success":false}' }); st.ride = Object.assign({}, st.ride, { still_ask: false }); return ok({ quiet_minutes: 15 }); }
    if (a === 'driver_get_commission') return ok({ rate: 0.05 });
    ok({});
  });
  await p.goto(HOST + '/delivery/driver/index.html', { waitUntil: 'load' });
  await p.waitForFunction(() => document.getElementById('d2-home') && window.DRV, null, { timeout: 15000 }).catch(() => {}); await p.waitForTimeout(900);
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
const trip = (p, extra) => p.evaluate(rd => { DRV.isOnline = true; DRV.activeRide = rd; DRV._lastFixAt = Date.now(); try { renderActiveRide(rd); } catch (e) {} }, Object.assign({}, RIDE, extra || {}));

(async () => {
  await new Promise(r => srv.listen(0, r)); const HOST = 'http://127.0.0.1:' + srv.address().port; const b = await chromium.launch();
  const idx = fs.readFileSync(path.join(D, 'delivery/driver/index.html'), 'utf8');
  t('driver/index.html loads driver-w0.css and driver-w0.js', /driver-w0\.css/.test(idx) && /driver-w0\.js/.test(idx));
  for (const W of (process.env.ONE ? [390] : [360, 390])) for (const theme of (process.env.ONE ? ['light'] : ['light', 'dark'])) for (const lang of (process.env.ONE ? ['en'] : ['en', 'am'])) {
    const tag = W + '/' + theme + '/' + lang + ' ', am = lang === 'am', sh = theme + '-' + lang;
    try {   // DW1 location check, before Go online outside the ETEL app
      const st = { calls: [] }, r = await load(b, HOST, W, theme, lang, st), p = r.p;
      await p.evaluate(() => { navigator.__n = 0; });
      await p.click('#d2-home [data-a="go"]'); await p.waitForSelector(win);
      clean(tag + 'DW1: ', await audit(p, win), am); await shot(p, 'dw1-' + sh, W);
      t(tag + 'DW1: not online yet', !st.calls.includes('driver_go_online'));
      const href = await p.getAttribute('.w0-win a[data-w="get"]', 'href');
      t(tag + 'DW1: the gold button downloads the ETEL app', /\/delivery\/apk\/.*E_Etel\.apk$/.test(decodeURIComponent(href || '')), href);
      await p.click('.w0-win [data-w="stay"]'); await p.waitForTimeout(1500);
      t(tag + 'DW1: "Stay" closes it and goes online', !(await p.$(win)) && st.calls.includes('driver_go_online'), st.calls.filter(c => /online/.test(c)).join());
      await p.evaluate(() => { DRV.isOnline = false; window.goOnline(); }); await p.waitForTimeout(700);
      t(tag + 'DW1: not shown twice on one day', !(await p.$(win)));
      t(tag + 'DW1: no page errors', !r.errs.length, r.errs.join('|')); await r.ctx.close();
    } catch (e) { t(tag + 'DW1 ran', false, e.message.split('\n')[0]); }
    try {   // DW2 GPS stopped
      const st = { calls: [] }, r = await load(b, HOST, W, theme, lang, st, true), p = r.p;
      await trip(p); await p.waitForTimeout(1500);
      t(tag + 'DW2: nothing while positions come', !(await p.$('#w0-gps:not([hidden])')));
      await p.evaluate(() => { window.__gps = navigator.geolocation.getCurrentPosition.bind(navigator.geolocation); navigator.geolocation.getCurrentPosition = (ok, no) => no && no({ code: 2 }); navigator.geolocation.clearWatch(DRV.watchId); DRV._lastFixAt = Date.now() - 41000; });
      await p.waitForSelector('#w0-gps:not([hidden])', { timeout: 14000 });
      clean(tag + 'DW2: ', await audit(p, '#w0-gps'), am); await shot(p, 'dw2-' + sh, W);
      t(tag + 'DW2: says how long', /[4-9]\d/.test(await p.textContent('#w0-gps')));
      t(tag + 'DW2: "End trip" is still there, quiet; one gold button', await p.evaluate(() => { const gold = e => { const m = (getComputedStyle(e).backgroundColor.match(/\d+/g) || []).map(Number); return m[0] > 200 && m[1] > 150 && m[2] < 100; }; const end = document.querySelector('#d5-trip [data-a="end"]'), fix = document.querySelector('#w0-gps button'); return !!end && !gold(end) && gold(fix); }));
      await r.ctx.setGeolocation({ latitude: 7.0630, longitude: 38.4770 }); await p.evaluate(() => { navigator.geolocation.getCurrentPosition = window.__gps; });
      await p.waitForFunction(() => { const e = document.getElementById('w0-gps'); return !e || e.hidden; }, null, { timeout: 9000 }).catch(() => {});
      t(tag + 'DW2: goes away by itself when GPS is back', !(await p.$('#w0-gps:not([hidden])')));
      await p.evaluate(() => { navigator.geolocation.getCurrentPosition = (ok, no) => no && no({ code: 1 }); DRV._geoError = { code: 1 }; });
      await p.waitForSelector('#w0-gps:not([hidden])', { timeout: 6000 }).catch(() => {});
      t(tag + 'DW2: location permission off shows it at once', !!(await p.$('#w0-gps:not([hidden])')));
      await p.click('#w0-gps button'); await p.waitForTimeout(400);
      t(tag + 'DW2: the button says where to allow location', (await p.textContent('#w0-gps .w0-help')).trim().length > 10);
      await p.evaluate(() => { DRV.activeRide = null; }); await p.waitForTimeout(1500);
      t(tag + 'DW2: gone when the trip is over', !(await p.$('#w0-gps:not([hidden])')));
      t(tag + 'DW2: no page errors', !r.errs.length, r.errs.join('|')); await r.ctx.close();
    } catch (e) { t(tag + 'DW2 ran', false, e.message.split('\n')[0]); }
    try {   // DW3 is the trip finished?
      const st = { calls: [], ride: Object.assign({}, RIDE, { still_ask: true, still_minutes: 12 }) }, r = await load(b, HOST, W, theme, lang, st, true), p = r.p;
      await trip(p, {}); await p.evaluate(() => document.dispatchEvent(new Event('visibilitychange'))); await p.waitForSelector(win, { timeout: 8000 });
      const a = await audit(p, win); clean(tag + 'DW3: ', a, am); await shot(p, 'dw3-' + sh, W);
      t(tag + 'DW3: minutes, rider, distance, price', a && /12/.test(a.text) && /Selam/.test(a.text) && /4\.1/.test(a.text) && /305/.test(a.text), a && a.text);
      await p.waitForSelector('#sos-fab', { state: 'visible', timeout: 5000 }).catch(() => {});
      const above = await p.evaluate(() => { const s = document.getElementById('sos-fab'); if (!s) return 'no sos'; const b = s.getBoundingClientRect(); if (!b.width) return 'sos hidden'; const h = document.elementFromPoint(b.left + b.width / 2, b.top + b.height / 2); return s === h || s.contains(h); });
      t(tag + 'DW3: SOS stays on top and can be pressed', above === true, above);
      st.stillFail = true; await p.click('.w0-win [data-w="wait"]'); await p.waitForTimeout(600);
      t(tag + 'DW3: no signal keeps the window and says so', !!(await p.$(win)) && (await p.textContent('.w0-win [role="status"]')).trim().length > 5);
      st.stillFail = false; await p.click('.w0-win [data-w="wait"]'); await p.waitForTimeout(900);
      t(tag + 'DW3: "No, I am waiting" tells the server and closes', !(await p.$(win)) && st.calls.includes('driver_trip_still_waiting'));
      st.ride = Object.assign({}, RIDE, { still_ask: true, still_minutes: 27 });
      await p.evaluate(() => { window.__end = []; window.arrivedRide = i => window.__end.push(i); if (window.EtelDriverW0) window.EtelDriverW0.quietReset(); document.dispatchEvent(new Event('visibilitychange')); });
      await p.waitForSelector(win, { timeout: 8000 }); await p.click('.w0-win [data-w="yes"]'); await p.waitForTimeout(500);
      t(tag + 'DW3: "Yes" uses the normal End trip', JSON.stringify(await p.evaluate(() => window.__end)) === '[88]' && !(await p.$(win)));
      t(tag + 'DW3: no page errors', !r.errs.length, r.errs.join('|')); await r.ctx.close();
    } catch (e) { t(tag + 'DW3 ran', false, e.message.split('\n')[0]); }
    try {   // DW8 help
      const st = { calls: [], texts: ALL }, r = await load(b, HOST, W, theme, lang, st, true), p = r.p;
      await p.evaluate(() => window.openSupportContact()); await p.waitForSelector('.w0-win a[href^="tel:"]');
      const a = await audit(p, win); clean(tag + 'DW8: ', a, am); await shot(p, 'dw8-' + sh, W);
      const links = await p.$$eval('.w0-win a', x => x.map(e => e.getAttribute('href')));
      t(tag + 'DW8: the saved phone, Telegram and email', links.includes('tel:+251911000111') && links.includes('https://t.me/sample_support') && links.includes('mailto:help@example.com'), links.join());
      t(tag + 'DW8: no old sample number', !links.join().includes('251000000000') && !(await p.content()).includes('tel:+251000000000'));
      await p.keyboard.press('Escape'); await p.waitForTimeout(400);
      t(tag + 'DW8: Escape closes', !(await p.$(win)));
      await p.evaluate(() => window.openSupportContact()); await p.waitForSelector(win); await p.goBack(); await p.waitForTimeout(400);
      t(tag + 'DW8: the Back button closes, the page stays', !(await p.$(win)) && /driver\/index\.html/.test(p.url()));
      st.texts = {}; await p.evaluate(() => { localStorage.removeItem('etel_w0_support'); window.openSupportContact(); }); await p.waitForSelector('.w0-win [data-w="none"]');
      const e = await audit(p, win); clean(tag + 'DW8 nothing saved: ', e, am); await shot(p, 'dw8-empty-' + sh, W);
      t(tag + 'DW8: nothing saved = no call button', !(await p.$('.w0-win a[href^="tel:"], .w0-win a[href^="https://t.me"], .w0-win a[href^="mailto:"]')) && (am || /Etel has not added a phone number yet/.test(e.text)), e.text);
      await p.keyboard.press('Escape'); await p.waitForTimeout(300);
      st.hubFail = true; await p.evaluate(s => { localStorage.setItem('etel_w0_support', JSON.stringify(s)); window.openSupportContact(); }, ALL); await p.waitForTimeout(300);
      t(tag + 'DW8: no signal keeps the numbers saved last time', !!(await p.$('.w0-win a[href^="tel:"]')));
      await p.keyboard.press('Escape'); await p.waitForTimeout(300);
      await p.evaluate(() => { localStorage.removeItem('etel_w0_support'); window.openSupportContact(); }); await p.waitForSelector('.w0-win [data-w="retry"]');
      t(tag + 'DW8: no signal shows "Try again", not "no number"', !(await p.$('.w0-win [data-w="none"]')));
      st.hubFail = false; st.texts = ALL; await p.click('.w0-win [data-w="retry"]'); await p.waitForSelector('.w0-win a[href^="tel:"]');
      await p.keyboard.press('Escape'); await p.waitForTimeout(300);
      await trip(p); await p.waitForTimeout(1200); await p.evaluate(() => window.openSupportContact()); await p.waitForSelector('.w0-win [data-w="problem"]');
      clean(tag + 'DW8 on a trip: ', await audit(p, win), am);
      await p.click('.w0-win [data-w="problem"]'); clean(tag + 'DW8 problem form: ', await audit(p, win), am);
      await p.fill('.w0-win textarea', 'Sample words'); await p.click('.w0-win [data-w="send"]'); await p.waitForTimeout(600);
      t(tag + 'DW8: the problem is sent with the trip number', st.issue && st.issue.ride_id === 88 && st.issue.details === 'Sample words', JSON.stringify(st.issue));
      t(tag + 'DW8: no page errors', !r.errs.length, r.errs.join('|')); await r.ctx.close();
    } catch (e) { t(tag + 'DW8 ran', false, e.message.split('\n')[0] + ' ' + (e.stack.match(/ui_driver_w0\.js:\d+/) || [''])[0]); }
  }
  try {   // inside the ETEL app: no location check
    const st = { calls: [] }, r = await load(b, HOST, 390, 'light', 'en', st, true);
    await r.p.click('#d2-home [data-a="go"]'); await r.p.waitForTimeout(1200);
    t('inside the ETEL app: no window, goes online', !(await r.p.$(win)) && st.calls.includes('driver_go_online')); await r.ctx.close();
  } catch (e) { t('ETEL app case ran', false, e.message.split('\n')[0]); }
  await b.close(); srv.close();
  console.log(pass + ' passed, ' + fails.length + ' failed'); fails.slice(0, 40).forEach(f => console.log('FAIL ' + f)); process.exit(fails.length ? 1 : 0);
})();
