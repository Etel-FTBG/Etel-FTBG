// Shared trip page (ride/share.html, RW9) with a mocked trip_share.php. Needs Playwright (node). No server.
//   node delivery/tests/ui_ride_w3.js          ETEL_ROOT=/older/checkout node delivery/tests/ui_ride_w3.js   (fails on the old code)
// At 360/390 wide, light and dark, English and Amharic. SHOTS=<folder> also saves pictures at 390 wide.
const { chromium } = require('playwright'); const http = require('http'), fs = require('fs'), path = require('path');
let pass = 0; const fails = []; const t = (n, c, x) => { if (c) pass++; else fails.push(n + (x ? ' -> ' + x : '')); };
const ROOT = process.env.ETEL_ROOT || path.join(__dirname, '..', '..'); const D = fs.existsSync(path.join(ROOT, 'delivery')) ? ROOT : path.join(ROOT, '..');
const MIME = { '.html': 'text/html', '.js': 'application/javascript', '.css': 'text/css', '.png': 'image/png', '.svg': 'image/svg+xml', '.woff2': 'font/woff2' };
const srv = http.createServer((q, r) => { const p = path.join(D, decodeURIComponent(q.url.split('?')[0])); if (!p.startsWith(D) || !fs.existsSync(p) || fs.statSync(p).isDirectory()) { r.statusCode = 404; return r.end(); } r.setHeader('Content-Type', MIME[path.extname(p)] || 'application/octet-stream'); fs.createReadStream(p).pipe(r); });
const DATA = { status: 'in_progress', driver_name: 'Sample Test Driver', driver_photo: '', driver_rating: '4.8', vehicle_plate: 'SAMPLE', vehicle_type: 'bajaj', vehicle_make: '', vehicle_color: 'Blue', driver_lat: 7.06, driver_lng: 38.48,
  pickup_address: 'Tecno Campus', dropoff_address: 'Haile Resort, <i>Hawassa</i>', started_at: '2026-12-29 09:00:00', position_age_seconds: 5 };

async function open(b, HOST, W, theme, lang, st) {
  const ctx = await b.newContext({ viewport: { width: W, height: 780 }, serviceWorkers: 'block' });
  await ctx.addInitScript(([lg, th]) => { if (sessionStorage.getItem('w3')) return; sessionStorage.setItem('w3', '1'); localStorage.setItem('etel_lang', lg); localStorage.setItem('etel_theme', th); }, [lang, theme]);
  ctx.setDefaultTimeout(9000); const p = await ctx.newPage(); const errs = [], out = []; p.on('pageerror', e => errs.push(e.message)); p.on('request', q => { if (!q.url().startsWith(HOST)) out.push(q.url()); });
  await p.route('**/api/boot.php**', r => r.fulfill({ contentType: 'application/json', body: '{"success":true,"data":{}}' }));
  await p.route('**/api/trip_share.php**', r => {
    st.calls++;
    if (st.down) return r.abort();
    if (st.code) return r.fulfill({ status: st.code, contentType: 'application/json', body: JSON.stringify({ success: false, message: 'x' }) });
    r.fulfill({ contentType: 'application/json', body: JSON.stringify({ success: true, data: st.data }) });
  });
  await p.goto(HOST + '/delivery/ride/share.html' + (st.noToken ? '' : '?t=abcdef0123456789'), { waitUntil: 'load' }); await p.waitForTimeout(700);
  return { p, ctx, errs, out };
}
const audit = p => p.evaluate(() => {
  const vis = e => e.getClientRects().length > 0 && getComputedStyle(e).visibility !== 'hidden';
  const lum = c => { const v = c.slice(0, 3).map(x => { x /= 255; return x <= 0.03928 ? x / 12.92 : Math.pow((x + 0.055) / 1.055, 2.4); }); return 0.2126 * v[0] + 0.7152 * v[1] + 0.0722 * v[2]; };
  const nums = c => (c.match(/[\d.]+/g) || []).map(Number);
  const bg = e => { for (; e; e = e.parentElement) { const c = nums(getComputedStyle(e).backgroundColor); if (c.length === 3 || c[3] > 0.9) return c; } return [255, 255, 255]; };
  const small = [], low = [], tiny = [];
  document.body.querySelectorAll('*').forEach(e => {
    if (!vis(e) || /SCRIPT|STYLE/.test(e.tagName) || e.closest('[id^="etel-d"]')) return; const cs = getComputedStyle(e);
    if ([...e.childNodes].some(n => n.nodeType === 3 && n.textContent.trim())) {
      if (parseFloat(cs.fontSize) < 13) small.push(e.textContent.trim().slice(0, 20));
      const a = lum(nums(cs.color)), b = lum(bg(e)), k = (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
      if (k < 4.5) low.push(e.textContent.trim().slice(0, 20) + ' ' + k.toFixed(2));
    }
    if (/^(BUTTON|A)$/.test(e.tagName)) { const r = e.getBoundingClientRect(); if (r.height < 43.5 || r.width < 43.5) tiny.push(e.id || e.textContent.trim().slice(0, 20)); }
  });
  return { small, low, tiny, wide: document.documentElement.scrollWidth > innerWidth + 1, emoji: /[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/u.test(document.body.innerText), text: document.body.innerText, html: document.documentElement.innerHTML };
});
const clean = (tag, a, am) => {
  t(tag + 'nothing wider, text 13px+, buttons 44px+, contrast 4.5+, no emoji', !a.wide && !a.small.length && !a.low.length && !a.tiny.length && !a.emoji, JSON.stringify([a.wide, a.small, a.low, a.tiny, a.emoji]));
  if (am) t(tag + 'in Amharic', /[\u1200-\u137F]/.test(a.text));
};
const shot = async (p, name, W) => { if (process.env.SHOTS && W === 390) await p.screenshot({ path: path.join(process.env.SHOTS, name + '.png') }); };

(async () => {
  await new Promise(r => srv.listen(0, r)); const HOST = 'http://127.0.0.1:' + srv.address().port; const b = await chromium.launch();
  const all = !process.env.ONE;
  for (const W of all ? [360, 390] : [390]) for (const theme of all ? ['light', 'dark'] : ['light']) for (const lang of all ? ['en', 'am'] : ['en']) {
    const tag = W + '/' + theme + '/' + lang + ' ', am = lang === 'am', sh = theme + '-' + lang;
    try {
      const st = { calls: 0, data: Object.assign({}, DATA) }, r = await open(b, HOST, W, theme, lang, st), p = r.p;
      await p.waitForSelector('.drv'); let a = await audit(p); clean(tag + 'live: ', a, am); await shot(p, 'share-live-' + sh, W);
      t(tag + 'nothing floats over the text', await p.evaluate(() => [...document.querySelectorAll('.route li, .drv b, .foot, #content h1')].every(e => { const r = e.getBoundingClientRect(), h = document.elementFromPoint(r.left + 20, r.top + r.height / 2); return r.bottom > innerHeight || e.contains(h) || h === e; })));
      t(tag + 'logo, and the theme asked for (light by default)', !!(await p.$('.brand img[src*="ride-icon"]')) && (await p.evaluate(() => getComputedStyle(document.querySelector('.sheet')).backgroundColor)) === (theme === 'light' ? 'rgb(255, 255, 255)' : 'rgb(21, 25, 34)'));
      t(tag + 'live: driver, plate, places; server words shown as text', /Sample D\./.test(a.text) && /SAMPLE/.test(a.text) && /<i>Hawassa<\/i>/.test(a.text) && !!(await p.$('.note.live')), a.text);
      st.data = Object.assign({}, DATA, { position_age_seconds: 150 }); await p.waitForSelector('.note.late');
      a = await audit(p); clean(tag + 'late: ', a, am); await shot(p, 'share-late-' + sh, W);
      t(tag + 'late: "Last seen 2 min ago"', am || /Last seen 2 min ago/.test(a.text), a.text);
      st.down = true; await p.waitForFunction(() => /signal|ምልክት የለውም/.test(document.getElementById('content').textContent), null, { timeout: 9000 });
      clean(tag + 'no signal: ', await audit(p), am); t(tag + 'no signal: keeps the trip on screen', !!(await p.$('.drv')));
      st.down = false; st.data = Object.assign({}, DATA, { status: 'searching', driver_name: null, driver_lat: null, driver_lng: null, position_age_seconds: null }); await p.waitForFunction(() => !document.querySelector('.drv'), null, { timeout: 9000 });
      a = await audit(p); clean(tag + 'searching: ', a, am); t(tag + 'searching: no driver box, no position line', !(await p.$('#content .note')) && (am || /Looking for a driver/.test(a.text)), a.text);
      st.code = 410; await p.waitForFunction(() => document.body.className === 'gone', null, { timeout: 9000 });
      a = await audit(p); clean(tag + 'ended: ', a, am); await shot(p, 'share-ended-' + sh, W);
      t(tag + 'ended: clear words, nothing of the trip left', (am || /The trip has ended/.test(a.text) && /does not work any more/.test(a.text)) && !/Sample|SAMPLE|Tecno/.test(a.text), a.text);
      const n = st.calls; await p.waitForTimeout(6000); t(tag + 'ended: stops asking the server', st.calls === n);
      await p.click('#lang'); t(tag + 'the language button changes the page', /[\u1200-\u137F]/.test(await p.textContent('#content')) !== am);
      t(tag + 'nothing is loaded from other sites', !r.out.length, r.out.join()); t(tag + 'no page errors', !r.errs.length, r.errs.join('|')); await r.ctx.close();
    } catch (e) { t(tag + 'live/late/ended ran', false, e.message.split('\n')[0]); }
    try {
      const st = { calls: 0, code: 404 }, r = await open(b, HOST, W, theme, lang, st);
      await r.p.waitForFunction(() => document.body.className === 'gone'); let a = await audit(r.p); clean(tag + 'bad link: ', a, am);
      t(tag + 'bad link: says it is not valid', am || /not valid/.test(a.text), a.text); await r.ctx.close();
      const st2 = { calls: 0, code: 500 }, r2 = await open(b, HOST, W, theme, lang, st2);
      await r2.p.waitForSelector('#retry'); clean(tag + 'server error: ', await audit(r2.p), am);
      st2.code = 0; st2.data = DATA; await r2.p.click('#retry'); await r2.p.waitForSelector('.drv'); t(tag + 'server error: "Try again" works', true); await r2.ctx.close();
      const st3 = { calls: 0, noToken: true }, r3 = await open(b, HOST, W, theme, lang, st3);
      t(tag + 'no token: not valid, no request', (await r3.p.evaluate(() => document.body.className)) === 'gone' && st3.calls === 0); await r3.ctx.close();
    } catch (e) { t(tag + 'bad link ran', false, e.message.split('\n')[0]); }
  }
  await b.close(); srv.close();
  console.log(pass + ' passed, ' + fails.length + ' failed'); fails.slice(0, 30).forEach(f => console.log('FAIL ' + f)); process.exit(fails.length ? 1 : 0);
})();
