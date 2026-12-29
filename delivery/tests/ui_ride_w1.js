// Ride app W1 (RW1-RW5, RW10): "Last seen", Cancel, Tip, Schedule on the REAL rider page (release v16) with a mocked API. Needs Playwright (node). No server.
//   node delivery/tests/ui_ride_w1.js          ETEL_ROOT=/older/checkout node delivery/tests/ui_ride_w1.js   (fails on the old code)
// At 360/390 wide, light and dark, English and Amharic. SHOTS=<folder> also saves pictures at 390 wide. The phone is set to another time zone on purpose.
const { chromium } = require('playwright'); const http = require('http'), fs = require('fs'), path = require('path');
let pass = 0; const fails = []; const t = (n, c, x) => { if (c) pass++; else fails.push(n + (x ? ' -> ' + x : '')); };
const ROOT = process.env.ETEL_ROOT || path.join(__dirname, '..', '..'); const D = fs.existsSync(path.join(ROOT, 'delivery')) ? ROOT : path.join(ROOT, '..');
const MIME = { '.html': 'text/html', '.js': 'application/javascript', '.css': 'text/css', '.json': 'application/json', '.png': 'image/png', '.svg': 'image/svg+xml', '.webp': 'image/webp', '.woff2': 'font/woff2' };
const srv = http.createServer((q, r) => { const p = path.join(D, decodeURIComponent(q.url.split('?')[0])); if (!p.startsWith(D) || !fs.existsSync(p) || fs.statSync(p).isDirectory()) { r.statusCode = 404; return r.end(); } r.setHeader('Content-Type', MIME[path.extname(p)] || 'application/octet-stream'); fs.createReadStream(p).pipe(r); });
const AREA = { id: 1, code: 'hawassa', name: 'Hawassa', name_am: 'ሀዋሳ', lat: 7.0621, lng: 38.4763, radius_km: 50 };
const BASE = { id: 77, pickup_address: 'Tecno Campus', dropoff_address: 'Haile Resort', fare_estimate: 305, distance_km: 4.1, vehicle_type: 'bajaj', payment_method: 'cash', pickup_lat: 7.0621, pickup_lng: 38.4763, dropoff_lat: 7.07, dropoff_lng: 38.49 };
const DRIVER = { driver_name: 'Sample Driver', driver_phone: '0900000001', vehicle_plate: 'SAMPLE', vehicle_color: 'Blue', driver_lat: 7.065, driver_lng: 38.48 };
const RIDE = k => k === 'searching' ? Object.assign({}, BASE, { status: 'searching' }) : k ? Object.assign({}, BASE, DRIVER, { status: k }) : null;
const BANKS = [{ bank_key: 'cbe', display_name: 'CBE', account_name: 'Sample name', account_number: '1000 0000 0000' }, { bank_key: 'abyssinia', display_name: 'Abyssinia', account_name: 'Sample name', account_number: '2000 0000' }];

async function open(b, HOST, W, theme, lang, st) {
  const ctx = await b.newContext({ viewport: { width: W, height: 780 }, serviceWorkers: 'block', timezoneId: 'America/New_York', geolocation: { latitude: 7.0621, longitude: 38.4763 }, permissions: ['geolocation'] });
  await ctx.addInitScript(([lg, th]) => { localStorage.setItem('etel_lang', lg); localStorage.setItem('etel_ride_welcome_v1', '1'); localStorage.setItem('etel_token', 'tk'); localStorage.setItem('etel_theme', th);
    localStorage.setItem('etel_user', JSON.stringify({ id: 1, role: 'customer', name: 'Sample Rider', phone: '0900000000' })); }, [lang, theme]);
  ctx.setDefaultTimeout(5000); const p = await ctx.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.route(/fonts\.googleapis|fonts\.gstatic|maps\.googleapis|maps\.gstatic/, r => r.abort());
  await p.route('**/api/**', r => {
    let body = {}; try { body = JSON.parse(r.request().postData() || '{}'); } catch (e) {}
    const a = new URL(r.request().url()).searchParams.get('action') || body.action; st.calls.push([a, body]);
    const ok = data => r.fulfill({ contentType: 'application/json', body: JSON.stringify({ success: true, data }) });
    const no = message => r.fulfill({ contentType: 'application/json', body: JSON.stringify({ success: false, message }) });
    if (a === 'get_patch_info') return ok({ version: 'v16' });
    if (a === 'get_service_areas' || a === 'service_areas') return ok({ enforced: true, areas: [AREA], current: AREA });
    if (a === 'my_active_ride' || a === 'ride_status') { if (st.down && a === 'ride_status') return r.abort(); const d = RIDE(st.ride); return ok(d ? Object.assign(d, { driver_position_age: st.age }) : null); }
    if (a === 'sse_ride_status') return r.abort();
    if (a === 'cancel_ride') { st.ride = null; return ok({}); }
    if (a === 'ride_tip_info') { if (st.tipDown) return r.abort(); return ok(st.tip || { eligible: true, presets: [10, 20, 50, 100], max: 1000, driver_name: 'Tesfaye Sample', accounts: BANKS, chapa: false }); }
    if (a === 'ride_tip_give') return st.giveNo ? no('That reference was already used') : ok({ message: 'Thank you. We will check it.' });
    if (a === 'ride_get_scheduled') { if (st.listDown) return r.abort(); return ok({ scheduled: st.list || [] }); }
    if (a === 'ride_schedule') { if (st.schedNo) return no('You already have 5 scheduled rides - cancel one before adding another'); return ok({ scheduled_ride_id: 5 }); }
    if (a === 'ride_cancel_scheduled') { st.list = []; return ok({ cancelled: true }); }
    ok({});
  });
  await p.goto(HOST + '/delivery/ride/index.html', { waitUntil: 'load' }); await p.waitForTimeout(3000);
  await p.evaluate(th => { document.documentElement.setAttribute('data-etel-theme', th); }, theme);
  return { p, ctx, errs };
}
// Inside the screen, 13px+, 44px+, contrast 4.5+, nothing faded, no emoji.
const audit = async (p, sel) => (await p.waitForTimeout(600), p.evaluate(s => {
  const root = document.querySelector(s); if (!root) return null;
  const vis = e => e.getClientRects().length > 0 && getComputedStyle(e).visibility !== 'hidden';
  const lum = c => { const v = c.slice(0, 3).map(x => { x /= 255; return x <= 0.03928 ? x / 12.92 : Math.pow((x + 0.055) / 1.055, 2.4); }); return 0.2126 * v[0] + 0.7152 * v[1] + 0.0722 * v[2]; };
  const nums = c => (c.match(/[\d.]+/g) || []).map(Number);
  const bg = e => { for (; e; e = e.parentElement) { const c = nums(getComputedStyle(e).backgroundColor); if (c.length === 3 || c[3] > 0.9) return c; } return [255, 255, 255]; };
  const small = [], low = [], tiny = [], faded = [];
  [root, ...root.querySelectorAll('*')].forEach(e => {
    if (!vis(e) || e.tagName === 'OPTION') return; const cs = getComputedStyle(e), inDate = e.closest('.w1-date') && e.tagName === 'INPUT';
    if (!/^(BUTTON|INPUT)$/.test(e.tagName) && (parseFloat(cs.opacity) < 1 || cs.filter !== 'none')) faded.push(e.tagName + '.' + e.className);
    if ([...e.childNodes].some(n => n.nodeType === 3 && n.textContent.trim())) {
      if (parseFloat(cs.fontSize) < 13) small.push(e.textContent.trim().slice(0, 20));
      const a = lum(nums(cs.webkitTextFillColor || cs.color)), b = lum(bg(e)), k = (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
      if (k < 4.5 && !e.disabled) low.push(e.textContent.trim().slice(0, 20) + ' ' + k.toFixed(2));
    }
    if (/^(BUTTON|A|INPUT|SELECT)$/.test(e.tagName) && !inDate) { const r = e.getBoundingClientRect(); if (r.height < 43.5 || r.width < 43.5) tiny.push(e.textContent.trim().slice(0, 20) + ' ' + Math.round(r.height)); }
  });
  const r = root.getBoundingClientRect();
  return { small, low, tiny, faded, inside: r.left >= -0.5 && r.right <= innerWidth + 0.5 && r.bottom <= innerHeight + 0.5 && r.top >= -0.5, wide: document.documentElement.scrollWidth > innerWidth + 1 || root.scrollWidth > root.clientWidth + 1,
    emoji: /[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/u.test(root.textContent), text: root.textContent };
}, sel));
const clean = (tag, a, am) => {
  t(tag + 'is there', !!a); if (!a) return;
  t(tag + 'inside the screen, nothing wider', a.inside && !a.wide, JSON.stringify([a.inside, a.wide]));
  t(tag + 'text 13px+, targets 44px+, contrast 4.5+, nothing faded, no emoji', !a.small.length && !a.low.length && !a.tiny.length && !a.faded.length && !a.emoji, JSON.stringify([a.small, a.low, a.tiny, a.faded, a.emoji]));
  if (am) t(tag + 'in Amharic', /[\u1200-\u137F]/.test(a.text));
};
const shot = async (p, name, W) => { if (process.env.SHOTS && W === 390) await p.screenshot({ path: path.join(process.env.SHOTS, name + '.png') }); };
const win = '.w1-win';
const gone = async p => !(await p.$(win));
const reason = st => { const c = st.calls.filter(x => x[0] === 'cancel_ride').pop(); return c ? c[1].reason : null; };
const addis = days => new Date(Date.now() + 3 * 3600000 + days * 86400000).toISOString().slice(0, 10);

(async () => {
  await new Promise(r => srv.listen(0, r)); const HOST = 'http://127.0.0.1:' + srv.address().port; const b = await chromium.launch();
  const idx = fs.readFileSync(path.join(D, 'delivery/ride/index.html'), 'utf8');
  t('ride/index.html loads ride-w1.css, ride-w1.js and ride-w1-schedule.js', /ride-w1\.css/.test(idx) && /js\/ride-w1\.js/.test(idx) && /ride-w1-schedule\.js/.test(idx));
  const all = !process.env.ONE;
  for (const W of all ? [360, 390] : [390]) for (const theme of all ? ['light', 'dark'] : ['light']) for (const lang of all ? ['en', 'am'] : ['en']) {
    const tag = W + '/' + theme + '/' + lang + ' ', am = lang === 'am', sh = theme + '-' + lang;
    try {   // Cancel with no driver
      const st = { calls: [], ride: 'searching' }, r = await open(b, HOST, W, theme, lang, st), p = r.p;
      await p.evaluate(d => { RIDE.currentRequestId = 77; RIDE.activeRideData = d; }, RIDE('searching'));   // as right after booking
      await p.evaluate(() => window.showCancelReasons()); await p.waitForSelector(win);
      const a = await audit(p, win); clean(tag + 'cancel, no driver: ', a, am); await shot(p, 'cancel-none-' + sh, W);
      const words = await p.$$eval('.w1-win [data-r]', x => x.map(e => e.getAttribute('data-r')));
      t(tag + 'cancel, no driver: never a driver reason', words.length === 5 && !words.some(w => /Driver/i.test(w)), words.join());
      t(tag + 'cancel: nothing is chosen for the rider', (await p.$$('.w1-win [aria-checked="true"]')).length === 0);
      await p.click('.w1-win .w1-btn.gold'); await p.waitForTimeout(300);
      t(tag + 'cancel: "Keep looking" cancels nothing', await gone(p) && reason(st) === null);
      await p.evaluate(() => window.showCancelReasons()); await p.click('.w1-win [data-go]'); await p.waitForTimeout(700);
      t(tag + 'cancel: the reason can be skipped', reason(st) === 'No reason given' && await gone(p), reason(st));
      t(tag + 'cancel: no page errors', !r.errs.length, r.errs.join('|')); await r.ctx.close();
    } catch (e) { t(tag + 'cancel (no driver) ran', false, e.message.split('\n')[0]); }
    try {   // Cancel with a driver, and Last seen
      const st = { calls: [], ride: 'accepted', age: 20 }, r = await open(b, HOST, W, theme, lang, st), p = r.p;
      await p.evaluate(() => switchRideTab('active')); await p.waitForTimeout(2500);
      t(tag + 'last seen: nothing while the position is new', !(await p.$('#w1-seen')));
      await p.evaluate(() => window.showCancelReasons()); await p.waitForSelector(win);
      clean(tag + 'cancel, driver coming: ', await audit(p, win), am); await shot(p, 'cancel-driver-' + sh, W);
      const words = await p.$$eval('.w1-win [data-r]', x => x.map(e => e.getAttribute('data-r')));
      t(tag + 'cancel, driver coming: the driver reasons, saved in the same words as before', words.join('|') === 'Driver not moving|Driver not responding|Driver asked for more money|Driver asked to cancel|Plans changed', words.join('|'));
      const sos = await p.evaluate(() => { const s = document.getElementById('sos-fab'); if (!s || !s.offsetWidth) return 'no sos'; const b = s.getBoundingClientRect(), h = document.elementFromPoint(b.left + b.width / 2, b.top + b.height / 2); return s === h || s.contains(h); });
      t(tag + 'cancel: SOS stays on top', sos === true, sos);
      await p.keyboard.press('Escape'); await p.waitForTimeout(300); t(tag + 'cancel: Escape closes', await gone(p));
      await p.evaluate(() => window.showCancelReasons()); await p.goBack(); await p.waitForTimeout(300);
      t(tag + 'cancel: Back closes, the page stays', await gone(p) && /ride\/index\.html/.test(p.url()));
      st.age = 150; await p.evaluate(() => document.dispatchEvent(new Event('visibilitychange'))); await p.waitForSelector('#w1-seen', { timeout: 6000 });
      const seen = await audit(p, '#w1-seen'); await shot(p, 'seen-' + sh, W);
      t(tag + 'last seen: "2 min" and readable', seen && /2/.test(seen.text) && !seen.small.length && !seen.low.length && !seen.wide && (am || /Last seen 2 min ago/.test(seen.text) && /driver phone/.test(seen.text)), seen && JSON.stringify([seen.text, seen.low]));
      st.down = true; await p.evaluate(() => document.dispatchEvent(new Event('visibilitychange'))); await p.waitForTimeout(1500);
      t(tag + 'last seen: with no signal it does not blame the driver phone', am || /Your phone has no signal/.test(await p.textContent('#w1-seen')));
      st.down = false; st.age = 4; await p.evaluate(() => document.dispatchEvent(new Event('visibilitychange'))); await p.waitForTimeout(1800);
      t(tag + 'last seen: gone when the position is new again', !(await p.$('#w1-seen')));
      await p.evaluate(() => window.showCancelReasons()); await p.click('.w1-win [data-r="Driver not moving"]');
      t(tag + 'cancel: the tapped reason is marked', (await p.getAttribute('.w1-win [data-r="Driver not moving"]', 'aria-checked')) === 'true');
      await p.click('.w1-win [data-go]'); await p.waitForTimeout(700);
      t(tag + 'cancel: the chosen reason is sent', reason(st) === 'Driver not moving', reason(st));
      t(tag + 'driver: no page errors', !r.errs.length, r.errs.join('|')); await r.ctx.close();
    } catch (e) { t(tag + 'cancel (driver) / last seen ran', false, e.message.split('\n')[0]); }
    try {   // Tip
      const st = { calls: [], ride: null }, r = await open(b, HOST, W, theme, lang, st), p = r.p;
      await p.evaluate(() => EtelRideTip.open(77)); await p.waitForSelector('#tp-send');
      clean(tag + 'tip: ', await audit(p, win), am); await shot(p, 'tip-' + sh, W);
      t(tag + 'tip: both accounts from the server', /1000 0000 0000/.test(await p.textContent(win)) && /2000 0000/.test(await p.textContent(win)));
      await p.click('#tp-send'); t(tag + 'tip: asks for an amount', (await p.textContent('#tp-note')).trim().length > 5);
      await p.click('.tp-chip[data-a="20"]');
      t(tag + 'tip: the button says the amount', /20/.test(await p.textContent('#tp-send')));
      await p.click('.tp-copy[data-k="cbe"]'); await p.fill('#tp-ref', 'FT0000SAMPLE');
      st.giveNo = true; await p.click('#tp-send'); await p.waitForTimeout(500);
      t(tag + 'tip: a refusal shows and the button works again', /already used/.test(await p.textContent('#tp-note')) && await p.isEnabled('#tp-send'));
      st.giveNo = false; await p.click('#tp-send'); await p.waitForTimeout(600);
      const give = st.calls.filter(x => x[0] === 'ride_tip_give').pop()[1];
      t(tag + 'tip: sends the same things as before', give.ride_id === 77 && give.amount === 20 && give.bank_key === 'cbe' && give.payment_ref === 'FT0000SAMPLE', JSON.stringify(give));
      t(tag + 'tip: thank you', /Thank you/.test(await p.textContent(win)));
      for (const s of ['pending', 'approved', 'rejected']) {
        st.tip = { existing: { amount: 20, status: s } }; await p.evaluate(() => EtelRideTip.open(77)); await p.waitForSelector('.w1-big');
        clean(tag + 'tip ' + s + ': ', await audit(p, win), am);
      }
      st.tip = { eligible: true, presets: [10, 20], max: 100, accounts: [], chapa: true }; await p.evaluate(() => EtelRideTip.open(77)); await p.waitForSelector('#tp-chapa');
      clean(tag + 'tip, Chapa on and no account: ', await audit(p, win), am);
      t(tag + 'tip: no account says so', !(await p.$('.w1-bank')));
      st.tip = null; st.tipDown = true; await p.evaluate(() => EtelRideTip.open(77)); await p.waitForSelector('#tp-retry');
      st.tipDown = false; await p.click('#tp-retry'); await p.waitForSelector('#tp-send'); t(tag + 'tip: no signal, then "Try again" works', true);
      await p.click('#tp-close'); t(tag + 'tip: X closes', await gone(p));
      await p.evaluate(() => EtelRideTip.open(null)); await p.waitForSelector(win); clean(tag + 'tip with no trip: ', await audit(p, win), am);
      t(tag + 'tip: no page errors', !r.errs.length, r.errs.join('|')); await r.ctx.close();
    } catch (e) { t(tag + 'tip ran', false, e.message.split('\n')[0]); }
    try {   // Schedule
      const st = { calls: [], ride: null }, r = await open(b, HOST, W, theme, lang, st), p = r.p;
      await p.evaluate(() => { RIDE.pickupLatLng = null; RIDE.dropoffLatLng = null; document.getElementById('etel-schedule-btn').click(); }); await p.waitForSelector(win);
      clean(tag + 'schedule, no places: ', await audit(p, win), am); await shot(p, 'sched-none-' + sh, W);
      t(tag + 'schedule: missing places are said at the top and the gold button waits', !!(await p.$('.w1-body > .w1-note.warn:first-child')) && !(await p.isEnabled('#w1-go')));
      await p.click('.w1-win [data-s="places"]'); await p.waitForTimeout(700);
      t(tag + 'schedule: takes the rider to the place box', await gone(p) && (await p.evaluate(() => /pickup-input|dropoff-input/.test(document.activeElement.id))));
      await p.evaluate(() => { RIDE.pickupLatLng = { lat: 7.0621, lng: 38.4763 }; RIDE.dropoffLatLng = { lat: 7.07, lng: 38.49 }; RIDE.lastRouteKm = 4.1; RIDE.lastRouteDurLabel = null; RIDE.selectedVtype = 'bajaj'; RIDE.selectedPayment = 'cash';
        document.getElementById('pickup-input').value = 'Tecno Campus, Hawassa'; document.getElementById('dropoff-input').value = 'Haile Resort, Hawassa'; window.openScheduleRideSheet(); }); await p.waitForSelector(win);
      clean(tag + 'schedule: ', await audit(p, win), am); await shot(p, 'sched-' + sh, W);
      t(tag + 'schedule: the trip shows first', /Tecno Campus/.test(await p.textContent('.w1-body > .w1-note.plain:first-child')) && /4\.1/.test(await p.textContent('.w1-body > .w1-note.plain')));
      const days = await p.$$eval('.w1-win [data-d]', x => x.map(e => e.getAttribute('data-d')));
      t(tag + 'schedule: the days are Hawassa days, not the phone days', days.join() === [addis(0), addis(1), addis(2)].join(), days.join() + ' want ' + addis(0));
      await p.click('.w1-win [data-d="' + addis(1) + '"]'); await p.selectOption('#w1-hm', '7:30'); await p.click('.w1-win [data-ap="am"]');
      t(tag + 'schedule: the button says day and time', /7:30/.test(await p.textContent('#w1-go')), await p.textContent('#w1-go'));
      await p.click('#w1-go'); await p.waitForTimeout(600);
      const s = st.calls.filter(x => x[0] === 'ride_schedule').pop(); const sb = s && s[1];
      t(tag + 'schedule: same call, same time format, Hawassa time', !!sb && sb.scheduled_at === addis(1) + ' 07:30:00' && sb.pickup_addr === 'Tecno Campus, Hawassa' && sb.vehicle_type === 'bajaj' && sb.payment_method === 'cash' && sb.route_km === 4.1 && sb.dropoff_lat === 7.07, JSON.stringify(sb));
      t(tag + 'schedule: says it is booked', (await p.getAttribute('#w1-msg', 'class')).includes('good'));
      await p.click('.w1-win [data-ap="pm"]'); await p.click('#w1-go'); await p.waitForTimeout(500);
      t(tag + 'schedule: PM is 19:30', st.calls.filter(x => x[0] === 'ride_schedule').pop()[1].scheduled_at === addis(1) + ' 19:30:00');
      st.schedNo = true; await p.click('#w1-go'); await p.waitForTimeout(500);
      t(tag + 'schedule: the server reason shows', /already have 5/.test(await p.textContent('#w1-msg')));
      st.list = [{ id: 9, pickup_address: 'Home, Hawassa', dropoff_address: 'Bus station', scheduled_at: '2027-01-04 06:00:00', fare_estimate: 120 }];
      await p.evaluate(() => window.openScheduleRideSheet()); await p.waitForSelector('.w1-row');
      clean(tag + 'schedule with a booked ride: ', await audit(p, win), am);
      t(tag + 'schedule: the booked time is shown as saved (6:00)', /6:00/.test(await p.textContent('.w1-row')), await p.textContent('.w1-row'));
      await p.click('.w1-row [data-c="9"]'); await p.waitForTimeout(600);
      t(tag + 'schedule: a booked ride can be cancelled', st.calls.some(x => x[0] === 'ride_cancel_scheduled' && String(x[1].id) === '9') && !(await p.$('.w1-row')));
      st.listDown = true; await p.evaluate(() => window.openScheduleRideSheet()); await p.waitForSelector('.w1-win [data-s="reload"]'); t(tag + 'schedule: list error has "Try again"', true);
      t(tag + 'schedule: no page errors', !r.errs.length, r.errs.join('|')); await r.ctx.close();
    } catch (e) { t(tag + 'schedule ran', false, e.message.split('\n')[0]); }
  }
  await b.close(); srv.close();
  console.log(pass + ' passed, ' + fails.length + ' failed'); fails.slice(0, 40).forEach(f => console.log('FAIL ' + f)); process.exit(fails.length ? 1 : 0);
})();
