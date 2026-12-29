// EtelTrack TR4 screen test: Replay as trips. Run by hand:
//   node EtelTrack/tests/ui_tr4_test.js [screenshotDir]
const { spawn } = require('child_process');
const fs = require('fs'), os = require('os'), path = require('path');
const { chromium } = require('playwright');
const root = path.join(__dirname, '..');
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'trk4-ui-'));
const shots = process.argv[2] || path.join(dir, 'shots');
fs.mkdirSync(shots, { recursive: true });
const PORT = 8242, BASE = 'http://127.0.0.1:' + PORT, KEY = 'ui-setup-key-123456';
const env = Object.assign({}, process.env, { TRK_DRIVER: 'sqlite', TRK_SQLITE: path.join(dir, 'u.sqlite'), TRK_SETUP_KEY: KEY });
let fails = 0, passes = 0;
function check(n, c, x) { if (c) { passes++; console.log('  ok   ' + n); } else { fails++; console.log('  FAIL ' + n + (x !== undefined ? ' -> ' + JSON.stringify(x).slice(0, 400) : '')); } }
const sleep = (ms) => new Promise(r => setTimeout(r, ms));
const measure = (page, phone) => page.evaluate((phone) => {
  const w = window.innerWidth, root = document.getElementById('modal') || document.getElementById('app');
  const seen = (e) => { const r = e.getBoundingClientRect(), s = getComputedStyle(e); return r.width > 1 && r.height > 1 && s.visibility !== 'hidden'; };
  const all = Array.from(root.querySelectorAll('*'));
  const small = all.filter(e => !e.closest('svg,.sr') && seen(e) && Array.from(e.childNodes).some(n => n.nodeType === 3 && n.textContent.trim()) && parseFloat(getComputedStyle(e).fontSize) < 12.9).map(e => e.className + ' ' + e.textContent.trim().slice(0, 20));
  const low = !phone ? [] : all.filter(e => e.matches('button, a.btn, a.nav-i, select, input[type=datetime-local]') && seen(e) && !e.closest('.leaflet-control-container') && e.getBoundingClientRect().height < 43.5).map(e => e.id + ' ' + e.className + ' ' + Math.round(e.getBoundingClientRect().height));
  const wide = all.filter(e => !e.closest('.map') && seen(e) && (e.getBoundingClientRect().right > w + 1 || e.getBoundingClientRect().left < -1)).map(e => e.tagName + '.' + e.className);
  return { wide: wide.slice(0, 4), small: small.slice(0, 4), low: low.slice(0, 4) };
}, phone);
const clean = (m) => !m.wide.length && !m.small.length && !m.low.length;

(async () => {
  const srv = spawn('php', ['-S', '127.0.0.1:' + PORT, '-t', root], { env: env, stdio: 'ignore' });
  for (let i = 0; i < 40; i++) { try { await fetch(BASE + '/api/boot.php?action=ping'); break; } catch (e) { await sleep(150); } }
  const api = async (a, d, t) => (await (await fetch(BASE + '/api/boot.php?action=' + a, { method: 'POST', headers: t ? { 'X-Track-Token': t } : {}, body: JSON.stringify(d || {}) })).json());
  const browser = await chromium.launch();
  const errors = [];
  const open = async (w, h, theme, lang) => {
    const ctx = await browser.newContext({ viewport: { width: w, height: h }, serviceWorkers: 'block', deviceScaleFactor: 1, hasTouch: w < 900, isMobile: w < 900 });
    await ctx.route(/tile\.openstreetmap|arcgisonline/, r => r.abort());
    await ctx.addInitScript(([th, lg]) => { localStorage.setItem('trk_theme', th); localStorage.setItem('trk_lang', lg); }, [theme, lang]);
    const page = await ctx.newPage();
    page.on('pageerror', e => errors.push(w + ': ' + e.message));
    await page.goto(BASE + '/index.html');
    await page.fill('#lg-email', 'admin@x.et'); await page.fill('#lg-pass', 'a-long-password-1'); await page.click('#lg-btn');
    await page.waitForSelector('#app:not(.hidden)'); await sleep(500);
    return { ctx, page };
  };
  try {
    await api('setup', { key: KEY, name: 'National Admin', email: 'admin@x.et', password: 'a-long-password-1' });
    const T = (await api('login', { email: 'admin@x.et', password: 'a-long-password-1' })).data.token;
    const v = (await api('vehicle_save', { plate: 'AMB-1', label: 'Ambulance 01', vtype: 'ambulance' }, T)).data;
    await api('geo_save', { name: 'Health Bureau', shape: 'circle', data: { lat: 7.0, lng: 38.47, r: 200 }, rule: 'both' }, T);
    await api('geo_save', { name: 'Referral Hospital', shape: 'circle', data: { lat: 7.027, lng: 38.47, r: 200 }, rule: 'both' }, T);
    // two trips, ending some minutes ago (kept inside today)
    const midnight = () => { const d = new Date(); return Math.floor(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate(), -3) / 1000) + (d.getUTCHours() >= 21 ? 86400 : 0); };
    const now = Math.floor(Date.now() / 1000), today = midnight();
    let t = Math.max(today + 60, now - 3600), lat = 7.0, lng = 38.47; const pts = [];
    const step = Math.max(5, Math.min(30, Math.floor((now - t - 60) / 50)));
    const drive = (n) => { for (let i = 0; i < n; i++) { pts.push({ ts: t, lat: +lat.toFixed(5), lng: lng, spd: 33 }); t += step; lat += 0.0025; } };
    drive(11); for (let s = 0; s <= 330; s += step) { pts.push({ ts: t, lat: +lat.toFixed(5), lng: lng, spd: 0 }); t += step; } drive(12);
    for (let i = 0; i < pts.length; i += 40) { await (await fetch(BASE + '/api/device.php', { method: 'POST', body: JSON.stringify({ id: v.device_code, key: v.device_key, points: pts.slice(i, i + 40) }) })).text(); await sleep(1100); }
    const full = (await api('history', { id: v.id, from: today, to: now }, T)).data;
    check('(the test made 2 trips)', full.trips.length === 2, full.trips.length);

    console.log('Computer');
    let { ctx, page } = await open(1440, 900, 'light', 'en');
    await page.goto(BASE + '/index.html#/replay?id=' + v.id); await page.waitForSelector('.rp-trip');
    check('today as trips, with the total on top', /Today, 2 trips, [\d.]+ km/.test(await page.textContent('#rp-sum')), await page.textContent('#rp-sum'));
    const rows = await page.$$eval('.rp-trip', e => e.map(x => x.textContent));
    check('each trip: from-to time, places from zones, km', rows.length === 2 && /\d\d:\d\d to \d\d:\d\d/.test(rows[0]) && /Health Bureau to Referral Hospital/.test(rows[0]) && /km$/.test(rows[0]), rows);
    check('no zone at the far end: no name is made up', !/to (Unknown|near)/i.test(rows[1]) && /From Referral Hospital/.test(rows[1]), rows[1]);
    const max = () => page.$eval('#rp-seek', e => Number(e.max));
    const whole = await max();
    await page.click('.rp-trip >> nth=1'); await sleep(300);
    check('pressing a trip shows only that trip', await max() < whole && (await page.getAttribute('.rp-trip >> nth=1', 'aria-pressed')) === 'true' && (await page.textContent('#rp-t')).startsWith(new Date(full.trips[1].start_ts * 1000).toTimeString().slice(0, 2)));
    await page.click('#rp-play'); await sleep(900); const a = await page.textContent('#rp-t'); await sleep(900); const b = await page.textContent('#rp-t');
    check('Play moves along the trip', a !== b, [a, b]);
    await page.click('#rp-play');
    await page.click('#rp-spd'); check('the speed button goes 8x, 32x, 120x, 2x', (await page.textContent('#rp-spd')) === '32x');
    await page.click('.rp-trip >> nth=1'); await sleep(200);
    check('pressing it again shows the whole day', await max() === whole);
    let m = await measure(page, false); check('nothing outside, nothing under 13px', clean(m), m);
    await page.screenshot({ path: shots + '/computer.png' });
    await page.click('#rp-day'); await page.waitForSelector('[data-day]');
    check('7 days to choose, and a date and time for older ones', (await page.$$('[data-day]')).length === 7 && (await page.$('#rp-from')) !== null && (await page.$('#rp-to')) !== null);
    await page.click('[data-day] >> nth=3'); await page.waitForFunction(() => /no trips/.test(document.getElementById('rp-sum').textContent));
    check('a day with nothing says so, and shows no player', /No GPS points/.test(await page.textContent('#rp-err')) && await page.isHidden('#rp-bar'));
    await page.click('#rp-day'); await page.fill('#rp-from', await page.evaluate((ts) => TRK.localInput(ts), today - 86400)); await page.fill('#rp-to', await page.evaluate((ts) => TRK.localInput(ts), now)); await page.click('#rp-load'); await page.waitForSelector('.rp-trip');
    check('a longer period works and the rows show the date', /\d\d-\d\d · \d\d:\d\d/.test(await page.textContent('.rp-trip >> nth=0')), await page.textContent('.rp-trip >> nth=0'));
    await page.goto(BASE + '/index.html#/live'); await page.goto(BASE + '/index.html#/replay?id=' + v.id + '&at=' + (full.trips[1].start_ts + step * 3)); await page.waitForSelector('.rp-trip.on');
    check('from an alert: that trip is chosen, at that moment', (await page.getAttribute('.rp-trip >> nth=1', 'aria-pressed')) === 'true' && await page.$eval('#rp-seek', e => Number(e.value)) >= 2);
    await ctx.close();

    for (const [w, h] of [[360, 780], [390, 844]]) {
      for (const theme of ['light', 'dark']) {
        for (const lang of ['en', 'am']) {
          const tag = w + '-' + theme + '-' + lang;
          const o = await open(w, h, theme, lang), p = o.page;
          await p.goto(BASE + '/index.html#/replay?id=' + v.id); await p.waitForSelector('.rp-trip'); await sleep(400);
          let m = await measure(p, true);
          const inView = await p.evaluate(() => [document.getElementById('rp-play'), document.querySelector('.rp-trip'), document.getElementById('rp-back')].every(e => e.getBoundingClientRect().bottom <= window.innerHeight - 56 && e.getBoundingClientRect().width > 0));
          check(tag + ': map on top, Play, the first trip and Back in view; sizes right', inView && clean(m), [inView, m]);
          if (theme === 'light' || w === 390) await p.screenshot({ path: shots + '/' + tag + '.png' });
          await p.click('#rp-day'); await p.waitForSelector('[data-day]'); m = await measure(p, true);
          check(tag + ': choosing the day fits the phone', clean(m), m);
          await o.ctx.close();
        }
      }
    }
    check('no script errors', errors.length === 0, errors);
  } catch (e) { fails++; console.log('ERROR ' + e.stack); }
  await browser.close(); srv.kill();
  console.log('\n' + passes + ' passed, ' + fails + ' failed. Screenshots: ' + shots);
  process.exit(fails ? 1 : 0);
})();
