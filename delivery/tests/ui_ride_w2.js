// Ride app W2 (RW6-RW8): Saved places, Settings, Report a problem, Contact support, Invite friends, driver card on the REAL rider page (release v16) with a mocked API. Needs Playwright (node). No server.
//   node delivery/tests/ui_ride_w2.js          ETEL_ROOT=/older/checkout node delivery/tests/ui_ride_w2.js   (fails on the old code)
// At 360/390 wide, light and dark, English and Amharic. SHOTS=<folder> also saves pictures at 390 wide.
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
  const ctx = await b.newContext({ viewport: { width: W, height: 780 }, serviceWorkers: 'block', geolocation: { latitude: 7.0621, longitude: 38.4763 }, permissions: ['geolocation'] });
  await ctx.addInitScript(([lg, th]) => { localStorage.setItem('etel_lang', lg); localStorage.setItem('etel_ride_welcome_v1', '1'); localStorage.setItem('etel_token', 'tk'); localStorage.setItem('etel_theme', th);
    localStorage.setItem('etel_user', JSON.stringify({ id: 1, role: 'customer', name: 'Sample Rider', phone: '0900000000' })); }, [lang, theme]);
  ctx.setDefaultTimeout(5000); const p = await ctx.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message)); p.on('dialog', d => d.accept());
  await p.route(/fonts\.googleapis|fonts\.gstatic|maps\.googleapis|maps\.gstatic/, r => r.abort());
  await p.route('**/api/**', r => {
    let body = {}; try { body = JSON.parse(r.request().postData() || '{}'); } catch (e) {}
    const a = new URL(r.request().url()).searchParams.get('action') || body.action; st.calls.push([a, body]);
    const ok = data => r.fulfill({ contentType: 'application/json', body: JSON.stringify({ success: true, data }) });
    const no = message => r.fulfill({ contentType: 'application/json', body: JSON.stringify({ success: false, message }) });
    if (st.down && st.down.indexOf(a) >= 0) return r.abort();
    if (st.no && st.no.indexOf(a) >= 0) return no('The server says no');
    if (a === 'get_patch_info') return ok({ version: 'v16' });
    if (a === 'get_service_areas' || a === 'service_areas') return ok({ enforced: true, areas: [AREA], current: AREA });
    if (a === 'customer_get_addresses') return ok({ addresses: st.addresses || [] });
    if (a === 'ride_get_favorite_routes') return ok({ routes: st.routes || [] });
    if (a === 'customer_get_settings') return ok({ notif_order_updates: true, notif_promotions: false });
    if (a === 'get_hub_apps') return ok({ apps: {}, texts: st.texts || {} });
    if (a === 'customer_get_referral_info') return ok({ referral_code: 'SAMPLE1', referred_count: 2, total_reward_etb: 40, reward_per_referral_etb: 20 });
    if (a === 'change_password') return ok({ token: 'tk2' });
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
const sosClear = p => p.evaluate(() => { const s = document.getElementById('sos-fab'); if (!s || !s.offsetWidth) return false; const a = s.getBoundingClientRect(), h = document.elementFromPoint(a.left + a.width / 2, a.top + a.height / 2);
  return (s === h || s.contains(h)) && ![...document.querySelectorAll('.w1-win .w2-group, .w1-win #w1-t, .w1-win .w1-x')].some(e => { let b = e.getBoundingClientRect(); if (e.id === 'w1-t') { const g = document.createRange(); g.selectNodeContents(e); b = g.getBoundingClientRect(); }   /* the title's words, not its empty line */ return a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom; }); });
const last = (st, a) => { const c = st.calls.filter(x => x[0] === a).pop(); return c ? c[1] : null; };
const ADDR = [{ id: 3, label: 'Home', address_line: 'Tabor, near the church', zone: 'Tabor', is_default: 1 }, { id: 4, label: '<b>Work</b>', address_line: 'Piassa, main street', zone: '', is_default: 0 }];
const ROUTES = [{ id: 8, label: 'Home to Work', pickup_address: 'Tabor', dropoff_address: 'Piassa' }];
const ALL = { support_phone: '+251 911 000 111', support_telegram: 'https://t.me/sample_support', support_email: 'help@example.com' };
const TRIP = { id: 77, status: 'in_progress', dropoff_address: 'Haile Resort, Hawassa', driver_name: 'Sample Driver', driver_phone: '0900000001', vehicle_plate: 'SAMPLE', vehicle_color: 'Blue', vehicle_type: 'bajaj', driver_rating: 4.8 };

(async () => {
  await new Promise(r => srv.listen(0, r)); const HOST = 'http://127.0.0.1:' + srv.address().port; const b = await chromium.launch();
  const idx = fs.readFileSync(path.join(D, 'delivery/ride/index.html'), 'utf8');
  t('ride/index.html loads ride-w2.css, ride-w2.js and ride-w2-more.js', /ride-w2\.css/.test(idx) && /js\/ride-w2\.js/.test(idx) && /ride-w2-more\.js/.test(idx));
  const all = !process.env.ONE;
  for (const W of all ? [360, 390] : [390]) for (const theme of all ? ['light', 'dark'] : ['light']) for (const lang of all ? ['en', 'am'] : ['en']) {
    const tag = W + '/' + theme + '/' + lang + ' ', am = lang === 'am', sh = theme + '-' + lang;
    try {   // Saved places and routes
      const st = { calls: [], addresses: ADDR, routes: ROUTES }, r = await open(b, HOST, W, theme, lang, st), p = r.p;
      await p.evaluate(() => window.openRideAddresses()); await p.waitForSelector('[data-edit="3"]');
      clean(tag + 'places: ', await audit(p, win), am); await shot(p, 'places-' + sh, W);
      t(tag + 'places: SOS stays on top and covers nothing', await sosClear(p));
      t(tag + 'places: one page with places and routes, server words shown as text', /<b>Work<\/b>/.test(await p.textContent(win)) && !!(await p.$('[data-book="8"]')));
      t(tag + 'places: one gold button', (await p.$$('.w1-win .w1-btn.gold')).length === 1);
      await p.click('[data-a="psave"]'); t(tag + 'places: asks where it is', (await p.textContent('#w2-msg')).trim().length > 5);
      await p.fill('#w2-line', 'Sample street'); await p.click('[data-a="psave"]'); await p.waitForTimeout(500);
      let s = last(st, 'customer_add_address');
      t(tag + 'places: saves a Home place', s && s.address_line === 'Sample street' && s.is_default === false && /Home|ቤት/.test(s.label), JSON.stringify(s));
      await p.click('[data-edit="3"]'); clean(tag + 'places, changing one: ', await audit(p, win), am);
      await p.click('[data-a="psave"]'); await p.waitForTimeout(500); s = last(st, 'customer_update_address');
      t(tag + 'places: changing keeps the zone and default', s && s.id === 3 && s.zone === 'Tabor' && s.is_default === true && s.address_line === 'Tabor, near the church', JSON.stringify(s));
      await p.click('[data-kind="other"]'); await p.fill('#w2-name', 'Mother'); await p.fill('#w2-line', 'Sample 2'); await p.click('[data-a="psave"]'); await p.waitForTimeout(500);
      t(tag + 'places: Other uses the name', last(st, 'customer_add_address').label === 'Mother');
      await p.click('[data-edit="4"]'); await p.click('[data-a="pdel"]'); t(tag + 'places: asks before deleting', !!(await p.waitForSelector('.ed-yes'))); await p.click('.ed-yes'); await p.waitForTimeout(400);
      t(tag + 'places: delete', last(st, 'customer_delete_address').id === 4);
      await p.click('[data-a="routeform"]'); await p.fill('#w2-from', 'A place'); await p.fill('#w2-to', 'B place'); clean(tag + 'route form: ', await audit(p, win), am); await p.click('[data-a="rsave"]'); await p.waitForTimeout(500);
      s = last(st, 'ride_add_favorite_route'); t(tag + 'places: saves a route', s && s.pickup_address === 'A place' && s.dropoff_address === 'B place' && !!s.label, JSON.stringify(s));
      await p.click('[data-rdel="8"]'); t(tag + 'places: asks before deleting', !!(await p.waitForSelector('.ed-yes'))); await p.click('.ed-yes'); await p.waitForTimeout(400); t(tag + 'places: deletes a route', last(st, 'ride_delete_favorite_route').id === 8);
      await p.evaluate(() => { window.__used = null; window.useRideFavoriteRoute = id => { window.__used = [id, (window._rideFavoritesCache || []).length]; }; }); await p.click('[data-book="8"]'); await p.waitForTimeout(500);
      t(tag + 'places: "Book" uses the old route loading', JSON.stringify(await p.evaluate(() => window.__used)) === '[8,1]' && await gone(p));
      st.down = ['customer_get_addresses']; await p.evaluate(() => window.openRideAddresses()); await p.waitForSelector('#w2-places [data-a="reload"]'); t(tag + 'places: no signal has "Try again"', true);
      st.down = []; st.addresses = []; st.routes = []; await p.click('#w2-places [data-a="reload"]'); await p.waitForTimeout(500);
      clean(tag + 'places, empty: ', await audit(p, win), am);
      await p.click('.w1-x'); await p.waitForTimeout(300); t(tag + 'places: Back closes', await gone(p));
      t(tag + 'places: no page errors', !r.errs.length, r.errs.join('|')); await r.ctx.close();
    } catch (e) { t(tag + 'places ran', false, e.message.split('\n')[0]); }
    try {   // Settings
      const st = { calls: [] }, r = await open(b, HOST, W, theme, lang, st), p = r.p;
      await p.evaluate(() => window.openRideSettings()); await p.waitForSelector('[data-n]');
      clean(tag + 'settings: ', await audit(p, win), am); await shot(p, 'settings-' + sh, W);
      t(tag + 'settings: SOS stays on top and covers nothing', await sosClear(p));
      t(tag + 'settings: switches show the saved choice', (await p.getAttribute('[data-n="notif_order_updates"]', 'aria-checked')) === 'true' && (await p.getAttribute('[data-n="notif_promotions"]', 'aria-checked')) === 'false');
      await p.click('[data-n="notif_promotions"]'); await p.waitForTimeout(400);
      t(tag + 'settings: a switch saves', last(st, 'customer_update_settings').notif_promotions === true);
      st.no = ['customer_update_settings']; await p.click('[data-n="notif_promotions"]'); await p.waitForTimeout(400);
      t(tag + 'settings: a refused switch goes back and says so', (await p.getAttribute('[data-n="notif_promotions"]', 'aria-checked')) === 'true' && (await p.textContent('#w2-nmsg')).length > 5); st.no = [];
      await p.click('[data-a="pw"]'); clean(tag + 'settings, password: ', await audit(p, win), am);
      await p.fill('#w2-cur', 'oldsample'); await p.fill('#w2-nw', 'short'); await p.click('[data-a="pwgo"]');
      t(tag + 'settings: short password refused', (await p.getAttribute('#w2-pmsg', 'class')).includes('bad') && !last(st, 'change_password'));
      await p.fill('#w2-nw', 'sample-new-1'); await p.click('[data-a="pwgo"]'); await p.waitForTimeout(500);
      t(tag + 'settings: password changed and the new sign-in kept', last(st, 'change_password').new_password === 'sample-new-1' && (await p.evaluate(() => localStorage.getItem('etel_token'))) === 'tk2');
      await p.click('[data-a="data"]'); await p.waitForTimeout(400);
      t(tag + 'settings: "Get my data" sends the same request', last(st, 'customer_send_message').subject === 'Data export request');
      await p.click('[data-a="legal"]'); clean(tag + 'settings, legal: ', await audit(p, win), am);
      t(tag + 'settings: privacy and terms links', !!(await p.$('a[href="../privacy.html"]')) && !!(await p.$('a[href="../terms.html"]')));
      const look = () => p.evaluate(() => [document.documentElement.getAttribute('data-etel-theme'), document.querySelector('[data-a="dark"]').getAttribute('aria-checked')]);
      await p.click('[data-a="dark"]'); await p.waitForTimeout(400); const one = await look(); await p.click('[data-a="dark"]'); await p.waitForTimeout(400); const two = await look();
      t(tag + 'settings: the dark switch changes the screen and shows it', one[0] !== two[0] && one[1] === String(one[0] === 'dark') && two[1] === String(two[0] === 'dark'), JSON.stringify([one, two]));
      await p.evaluate(() => { window.__del = 0; window.EtelDeleteAccount = { open: () => window.__del++ }; }); await p.click('[data-a="delacc"]'); await p.waitForTimeout(300);
      t(tag + 'settings: delete account opens the same screen', (await p.evaluate(() => window.__del)) === 1 && await gone(p));
      t(tag + 'settings: no page errors', !r.errs.length, r.errs.join('|')); await r.ctx.close();
    } catch (e) { t(tag + 'settings ran', false, e.message.split('\n')[0]); }
    try {   // Report, Support, Invite, driver card
      const st = { calls: [], texts: ALL }, r = await open(b, HOST, W, theme, lang, st), p = r.p;
      await p.evaluate(d => { RIDE.currentRideId = 77; RIDE.activeRideData = d; }, TRIP);
      await p.evaluate(() => window.showRideIssues()); await p.waitForSelector('.w1-win [data-r]');
      clean(tag + 'report: ', await audit(p, win), am); await shot(p, 'report-' + sh, W);
      t(tag + 'report: nothing is chosen for the rider', !(await p.$('.w1-win [aria-checked="true"]')));
      await p.click('[data-a="send"]'); t(tag + 'report: asks to choose', !last(st, 'submit_ride_issue') && (await p.textContent('#w2-msg')).length > 5);
      await p.click('[data-r="safety"]'); await p.waitForTimeout(500);
      t(tag + 'report: a safety problem shows Call first', !!(await p.$('#w2-danger a[href="tel:+251911000111"]')));
      clean(tag + 'report, safety: ', await audit(p, win), am);
      await p.click('[data-r="fare_dispute"]'); await p.fill('#w2-what', 'Sample words'); await p.click('[data-a="send"]'); await p.waitForTimeout(500);
      let s = last(st, 'submit_ride_issue'); t(tag + 'report: same call and words', s && s.ride_id === 77 && s.category === 'fare_dispute' && s.details === 'Sample words' && !(await p.$('[data-a="send"]')), JSON.stringify(s));
      await p.keyboard.press('Escape'); await p.waitForTimeout(300);
      await p.evaluate(() => window.openRideContactSupportForm()); await p.waitForSelector('#w2-contacts a[href^="tel:"]');
      clean(tag + 'support: ', await audit(p, win), am); await shot(p, 'support-' + sh, W);
      await p.click('[data-a="send"]'); t(tag + 'support: asks for words', !last(st, 'customer_send_message'));
      await p.fill('#w2-body', 'Sample message'); await p.click('[data-a="send"]'); await p.waitForTimeout(500);
      s = last(st, 'customer_send_message'); t(tag + 'support: same call', s && s.body === 'Sample message' && s.subject === 'Support request', JSON.stringify(s));
      await p.keyboard.press('Escape'); await p.waitForTimeout(300);
      st.texts = {}; await p.evaluate(() => { localStorage.removeItem('etel_w2_support'); window.openRideContactSupportForm(); }); await p.waitForSelector('#w2-contacts [data-none]');
      t(tag + 'support: nothing saved = no button', !(await p.$('#w2-contacts a'))); clean(tag + 'support, no contacts: ', await audit(p, win), am);
      await p.keyboard.press('Escape'); await p.waitForTimeout(300);
      await p.evaluate(() => window.openRideReferral()); await p.waitForSelector('.w2-code');
      clean(tag + 'invite: ', await audit(p, win), am); await shot(p, 'invite-' + sh, W);
      await p.evaluate(() => { window.__shared = null; navigator.share = d => { window.__shared = d; return Promise.resolve(); }; }); await p.click('[data-a="share"]');
      s = await p.evaluate(() => window.__shared); t(tag + 'invite: shares the code and link', s && /SAMPLE1/.test(s.text) && /login\.html\?ref=SAMPLE1$/.test(s.url), JSON.stringify(s));
      await p.keyboard.press('Escape'); await p.waitForTimeout(300);
      await p.evaluate(d => { RIDE.currentRideId = 77; RIDE.activeRideData = d; window.openDriverModal(); }, TRIP); await p.waitForSelector('.w2-plate');
      clean(tag + 'driver card: ', await audit(p, win), am); await shot(p, 'driver-' + sh, W);
      t(tag + 'driver card: Call, plate copy, rating', !!(await p.$('.w1-win a[href="tel:0900000001"]')) && !!(await p.$('[data-a="plate"]')) && /4\.8/.test(await p.textContent(win)));
      await p.keyboard.press('Escape'); await p.waitForTimeout(300);
      await p.evaluate(d => { RIDE.activeRideData = Object.assign({}, d, { driver_rating: 0 }); window.openDriverModal(); }, TRIP); await p.waitForSelector('.w2-plate');
      t(tag + 'driver card: no rating is not shown as 5.0', !/5\.0/.test(await p.textContent(win)) && (am || /New driver/.test(await p.textContent(win))));
      await p.evaluate(d => { RIDE.activeRideData = d; RIDE.currentRideId = d.id; window.openDriverModal(); }, TRIP); await p.click('.w1-win [data-a="chat"]'); await p.waitForTimeout(700);
      t(tag + 'driver card: Message opens the chat window', await p.evaluate(() => { const o = document.getElementById('rc-overlay'), ok = !!o && o.classList.contains('rc-open'); RideChat.close(); return ok; }));
      t(tag + 'windows: no page errors', !r.errs.length, r.errs.join('|')); await r.ctx.close();
    } catch (e) { t(tag + 'report/support/invite/driver ran', false, e.message.split('\n')[0]); }
  }
  await b.close(); srv.close();
  console.log(pass + ' passed, ' + fails.length + ' failed'); fails.slice(0, 40).forEach(f => console.log('FAIL ' + f)); process.exit(fails.length ? 1 : 0);
})();
