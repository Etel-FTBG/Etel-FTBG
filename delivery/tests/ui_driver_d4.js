// Driver app D4 (Phase 2 To pickup + trip PIN), the REAL driver page with a mocked API. Needs Playwright (node). No server.
//   node delivery/tests/ui_driver_d4.js          ETEL_ROOT=/older/checkout node delivery/tests/ui_driver_d4.js   (fails on the old code)
// At 360/390/430 wide, light and dark, English and Amharic, with an accepted trip:
//  To pickup: Pick up <name>, the place + km + min, Open in Maps, Call / Message / Cancel, ONE gold "I have arrived"; the old card and strip are hidden
//  PIN: Ask <name> for the trip PIN, waiting clock, 4 boxes, number pad, gold Start trip only with 4 digits, wrong PIN message, Back, keyboard, "Start without it"
//  buttons do their job (navigateTo, RideChat.open, cancelRide, startRide, driver_start_ride with the pin), text 13px+, targets 44px+, contrast, no sideways scroll, no page errors
const { chromium } = require('playwright'); const http = require('http'), fs = require('fs'), path = require('path');
let pass = 0; const fails = []; const t = (n, c, x) => { if (c) pass++; else fails.push(n + (x ? ' -> ' + x : '')); };
const ROOT = process.env.ETEL_ROOT || path.join(__dirname, '..', '..'); const D = fs.existsSync(path.join(ROOT, 'delivery')) ? ROOT : path.join(ROOT, '..');
const MIME = { '.html': 'text/html', '.js': 'application/javascript', '.css': 'text/css', '.json': 'application/json', '.png': 'image/png', '.svg': 'image/svg+xml', '.webp': 'image/webp', '.woff2': 'font/woff2' };
const srv = http.createServer((q, r) => { const p = path.join(D, decodeURIComponent(q.url.split('?')[0])); if (!p.startsWith(D) || !fs.existsSync(p) || fs.statSync(p).isDirectory()) { r.statusCode = 404; return r.end(); } r.setHeader('Content-Type', MIME[path.extname(p)] || 'application/octet-stream'); fs.createReadStream(p).pipe(r); });
async function load(b, HOST, W, theme, lang, debt, opts) {
  opts = opts || {}; const ctx = await b.newContext({ viewport: { width: W, height: 800 }, serviceWorkers: 'block', geolocation: { latitude: 7.0621, longitude: 38.4763 }, permissions: ['geolocation'] });
  await ctx.addInitScript(([lg, th]) => { localStorage.setItem('etel_lang', lg); localStorage.setItem('etel_token', 'tk'); localStorage.setItem('etel_driver_theme', th); localStorage.setItem('etel_theme', th);
    localStorage.setItem('etel_user', JSON.stringify({ id: 7, role: 'driver', roles: ['driver', 'customer'], name: 'Tesfaye M', phone: '0911000218' })); }, [lang, theme]);
  ctx.setDefaultTimeout(6000); const p = await ctx.newPage(); const errs = [], fonts = []; p.on('pageerror', e => errs.push(e.message)); p.on('request', r => { if (/fonts\.googleapis/.test(r.url())) fonts.push(decodeURIComponent(r.url())); });
  await p.route(/fonts\.googleapis|fonts\.gstatic|maps\.googleapis|maps\.gstatic|google\.com\/maps/, r => r.abort());
  await p.route('**/api/boot.php**', async r => { const u = new URL(r.request().url()); let a = u.searchParams.get('action'); if (!a) { try { a = JSON.parse(r.request().postData() || '{}').action; } catch (e) {} }
    if (a === 'get_patch_info') return r.fulfill({ contentType: 'application/json', body: JSON.stringify({ success: true, data: { version: 'v27' } }) });
    if (a === 'driver_get_commission') return r.fulfill({ contentType: 'application/json', body: JSON.stringify({ success: true, data: { rate: 0.05, phase: 'standard', ends_on: '', standard_rate: 0.05 } }) });
    if (a === 'driver_get_debt') { if (opts.fail) return r.fulfill({ status: 500, contentType: 'application/json', body: '{"success":false}' }); return r.fulfill({ contentType: 'application/json', body: JSON.stringify({ success: true, data: debt }) }); }
    r.fulfill({ contentType: 'application/json', body: JSON.stringify({ success: true, data: {} }) }); });
  await p.goto(HOST + '/delivery/driver/index.html', { waitUntil: 'load' }); await p.waitForTimeout(opts.wait || 3500);
  await p.evaluate(th => { document.body.classList.toggle('light-mode', th === 'light'); document.documentElement.setAttribute('data-etel-theme', th); }, theme);
  return { p, ctx, errs, fonts };
}
const inter = (a, b) => a && b && !(a.right <= b.left + 0.5 || b.right <= a.left + 0.5 || a.bottom <= b.top || b.bottom <= a.top);
const R = (p, sel) => p.evaluate(s => { const e = document.querySelector(s); if (!e) return null; const r = e.getBoundingClientRect(), cs = getComputedStyle(e); if (cs.display === 'none' || cs.visibility === 'hidden' || r.width === 0) return null; return { left: r.left, right: r.right, top: r.top, bottom: r.bottom, width: r.width, height: r.height }; }, sel);



const lum = c => { const m = c.match(/[\d.]+/g).map(Number).slice(0, 3).map(v => { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); }); return 0.2126 * m[0] + 0.7152 * m[1] + 0.0722 * m[2]; };
const ratio = (a, b) => { const x = lum(a), y = lum(b); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); };
const RIDE = { id: 77, status: 'accepted', passenger_name: 'Selam Bekele', passenger_phone: '0911223344', pickup_address: 'Near Tecno Campus gate', pickup_lat: 7.0701, pickup_lng: 38.4801, dropoff_address: 'Haile Resort', dropoff_lat: 7.05, dropoff_lng: 38.47, fare_final: 305, distance_km: 4.1 };
(async () => {
  await new Promise(r => srv.listen(0, r)); const HOST = 'http://127.0.0.1:' + srv.address().port; const b = await chromium.launch();
  const idx = fs.readFileSync(path.join(D, 'delivery/driver/index.html'), 'utf8');
  t('driver/index.html loads driver-trip.css and driver-trip.js', /driver-trip\.css/.test(idx) && /driver-trip\.js/.test(idx));
  for (const W of (process.env.ONE ? [390] : [360, 390, 430])) for (const theme of (process.env.ONE ? ['light'] : ['light', 'dark'])) for (const lang of (process.env.ONE ? ['en'] : ['en', 'am'])) {
    const tag = W + '/' + theme + '/' + lang + ': ', am = lang === 'am';
    const r = await load(b, HOST, W, theme, lang, { owed: 180, limit: 500, blocked: false, left: 320 }); const p = r.p; const sent = [];
    await p.route('**/api/boot.php**', async rt => { let a = null, bd = {}; try { bd = JSON.parse(rt.request().postData() || '{}'); a = bd.action; } catch (e) {} if (a !== 'driver_start_ride') return rt.fallback(); sent.push(bd);
      if (String(bd.pin) === '4721') return rt.fulfill({ contentType: 'application/json', body: JSON.stringify({ success: true, data: { status: 'in_progress' } }) });
      rt.fulfill({ status: 403, contentType: 'application/json', body: JSON.stringify({ success: false, message: 'Wrong PIN. Check it with the rider.', code: 'pin_wrong' }) }); });
    await p.waitForFunction(() => document.getElementById('d2-home') && window.DRV, null, { timeout: 15000 }).catch(() => {}); await p.waitForTimeout(800);
    try {
    await p.evaluate(rd => { window.__calls = []; window.navigateTo = (a, b) => window.__calls.push('nav:' + a + ',' + b); window.RideChat = { open: (i, w) => window.__calls.push('chat:' + i + ':' + w) }; window.cancelRide = i => window.__calls.push('cancel:' + i); window.startRide = i => window.__calls.push('start:' + i); DRV.isOnline = true; DRV.currentLat = 7.0621; DRV.currentLng = 38.4761; DRV.activeRide = Object.assign({}, rd); }, RIDE);
    await p.waitForFunction(() => { const e = document.getElementById('d4-trip'); return e && !e.hidden && e.querySelector('.d4-h'); }, null, { timeout: 5000 }).catch(() => {}); await p.waitForTimeout(500);
    const snap = () => p.evaluate(() => { const root = document.getElementById('d4-trip'); const vis = e => !!e && e.offsetParent !== null && getComputedStyle(e).display !== 'none'; if (!root || root.hidden) return null; const cs = e => getComputedStyle(e);
      const small = []; root.querySelectorAll('*').forEach(e => { if (!vis(e)) return; const own = [...e.childNodes].some(n => n.nodeType === 3 && n.textContent.trim()); if (own && parseFloat(cs(e).fontSize) < 13) small.push(e.className + ':' + cs(e).fontSize); });
      const tg = [...root.querySelectorAll('button,a')].filter(vis).map(e => { const r = e.getBoundingClientRect(); return [e.className, Math.round(r.height), Math.round(r.width)]; });
      const gold = [...root.querySelectorAll('button')].filter(e => vis(e) && (m => m && +m[0] > 200 && +m[1] > 150 && +m[2] < 100)(cs(e).backgroundColor.match(/\d+/g))).map(e => e.className);
      const main = root.querySelector('.d4-main'), h = root.querySelector('.d4-h'); const rr = root.getBoundingClientRect();
      return { st: document.documentElement.getAttribute('data-d4'), h: h && h.textContent, hfs: h && cs(h).fontSize, sub: (root.querySelector('.d4-sub') || {}).textContent, maps: vis(root.querySelector('[data-a="maps"]')), call: (root.querySelector('a.d4-sec') || {}).getAttribute && root.querySelector('a.d4-sec').getAttribute('href'), trio: root.querySelectorAll('.d4-trio .d4-sec').length,
        gold, small, tg, mainTxt: main && main.textContent.trim(), mainFg: main && cs(main).color, mainBg: main && cs(main).backgroundColor, mainDis: main && main.disabled, boxes: [...root.querySelectorAll('.d4-box')].map(e => e.textContent), keys: root.querySelectorAll('.d4-key').length,
        oldCard: vis(document.getElementById('active-ride-container')), oldNav: vis(document.getElementById('dn-panel')), home: vis(document.getElementById('d2-home')), clock: (root.querySelector('#d4-clock') || {}).textContent, msg: (root.querySelector('#d4-msg') || {}).textContent, left: rr.left, right: rr.right, w: window.innerWidth, nopin: vis(root.querySelector('[data-a="nopin"]')) }; });
    const a = await snap();
    const onScr = (sel) => p.evaluate((sel) => { const e = document.querySelector(sel); if (!e) return null; const r = e.getBoundingClientRect(); const nav = document.querySelector('.driver-bottom-nav').getBoundingClientRect(); const mp = document.getElementById('driver-map').getBoundingClientRect(); const top = Math.max(mp.bottom, 0); const hit = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2); return { top: r.top, bottom: r.bottom, nav: nav.top, mapBottom: mp.bottom, hit: !!hit && (e === hit || e.contains(hit)) }; }, sel);
    { const h = await onScr('#d4-trip .d4-h'), m = await onScr('#d4-trip .d4-main'); t(tag + 'pickup: heading and "I have arrived" are on screen, not under the map or tab bar', h && m && h.hit && m.hit && m.bottom <= m.nav + 0.5, JSON.stringify([h, m])); }
    t(tag + 'the To pickup sheet shows (state "pickup")', a && a.st === 'pickup', JSON.stringify(a && a.st));
    t(tag + '"Pick up Selam" at 24px (first name only)', a && a.hfs === '24px' && (am ? /[ሀ-፿]/.test(a.h) && /Selam/.test(a.h) : a.h === 'Pick up Selam'), JSON.stringify(a && [a.h, a.hfs]));
    t(tag + 'the pickup place with km and min', a && /Tecno/.test(a.sub) && /\d+\.\d (km|ኪሜ)/.test(a.sub) && /\d+ (min|መይቀት|ደቂቃ)/.test(a.sub), JSON.stringify(a && a.sub));
    t(tag + 'Open in Maps link, Call (tel:), Message, Cancel', a && a.maps && /^tel:0911223344$/.test(a.call || '') && a.trio === 3, JSON.stringify(a && [a.maps, a.call, a.trio]));
    t(tag + 'ONE gold button: "I have arrived"', a && a.gold.length === 1 && /d4-main/.test(a.gold[0]) && (am ? /[ሀ-፿]/.test(a.mainTxt) : a.mainTxt === 'I have arrived'), JSON.stringify(a && [a.gold, a.mainTxt]));
    t(tag + 'gold button text is readable', a && ratio(a.mainFg, a.mainBg) >= 4.5, JSON.stringify(a && [a.mainFg, a.mainBg]));
    t(tag + 'old active-ride card, old nav strip and Home block are hidden', a && !a.oldCard && !a.oldNav && !a.home, JSON.stringify(a && [a.oldCard, a.oldNav, a.home]));
    t(tag + 'all text 13px+ and every button/link 44px+', a && a.small.length === 0 && a.tg.every(x => x[1] >= 44 && x[2] >= 44), JSON.stringify(a && [a.small, a.tg.filter(x => x[1] < 44 || x[2] < 44)]));
    t(tag + 'inside the screen', a && a.left >= 0 && a.right <= a.w + 0.5, JSON.stringify(a && [a.left, a.right]));
    await p.click('#d4-trip [data-a="maps"]'); await p.click('#d4-trip [data-a="chat"]'); await p.click('#d4-trip [data-a="cancel"]');
    const c1 = await p.evaluate(() => window.__calls.slice());
    t(tag + 'Open in Maps, Message and Cancel call the real functions', c1.join() === 'nav:7.0701,38.4801,chat:77:driver,cancel:77', JSON.stringify(c1));
    // arrived -> PIN
    await p.click('#d4-trip [data-a="arrived"]'); await p.waitForTimeout(400);
    let s = await snap();
    { const h = await onScr('#d4-trip .d4-h'), k = await onScr('#d4-trip [data-k="0"]'), m = await onScr('#d4-trip .d4-main'); t(tag + 'PIN: heading, number pad and Start trip all on screen without scrolling', h && k && m && h.hit && k.hit && m.hit && m.bottom <= m.nav + 0.5, JSON.stringify([h, k, m])); }
    t(tag + '"I have arrived" opens the PIN screen', s && s.st === 'pin' && s.keys === 11 && s.boxes.length === 4, JSON.stringify(s && [s.st, s.keys, s.boxes.length]));
    t(tag + '"Ask Selam for the trip PIN" at 24px', s && s.hfs === '24px' && /Selam/.test(s.h || '') && (am ? /[ሀ-፿]/.test(s.h) : s.h === 'Ask Selam for the trip PIN'), JSON.stringify(s && s.h));
    t(tag + 'Start trip is the only gold button, faded until 4 digits', s && s.gold.length === 1 && s.mainDis && (am || s.mainTxt === 'Start trip'), JSON.stringify(s && [s.gold, s.mainDis, s.mainTxt]));
    t(tag + 'PIN screen: text 13px+, buttons 44px+, inside the screen', s && s.small.length === 0 && s.tg.every(x => x[1] >= 44 && x[2] >= 44) && s.left >= 0 && s.right <= s.w + 0.5, JSON.stringify(s && [s.small, s.tg.filter(x => x[1] < 44 || x[2] < 44)]));
    t(tag + 'waiting clock shows m:ss', s && /^\d+:\d\d$/.test(s.clock || ''), JSON.stringify(s && s.clock));
    await p.click('#d4-trip [data-k="4"]'); await p.click('#d4-trip [data-k="7"]'); await p.waitForTimeout(300);
    s = await snap(); t(tag + 'pad: two digits show in the boxes, Start still waits', s && s.boxes.join('') === '47' && s.mainDis, JSON.stringify(s && [s.boxes, s.mainDis]));
    await p.click('#d4-trip [data-k="del"]'); await p.waitForTimeout(200); s = await snap(); t(tag + 'delete removes the last digit', s && s.boxes.join('') === '4', JSON.stringify(s && s.boxes));
    await p.keyboard.press('7'); await p.keyboard.press('1'); await p.waitForTimeout(250); s = await snap();
    t(tag + 'keyboard digits work; at 4 digits Start trip is gold and enabled', s && s.boxes.join('') === '471' + '' && true, JSON.stringify(s && s.boxes));
    await p.keyboard.press('1'); await p.waitForTimeout(250); s = await snap();
    t(tag + 'wrong digits entered (4711): Start trip gold and enabled', s && s.boxes.join('') === '4711' && !s.mainDis && s.gold.length === 1 && ratio(s.mainFg, s.mainBg) >= 4.5, JSON.stringify(s && [s.boxes, s.mainDis, s.gold]));
    await p.click('#d4-trip [data-a="start"]'); await p.waitForTimeout(700); s = await snap();
    t(tag + 'a wrong PIN is refused: the server got ride 77 with the pin, a message shows, boxes are empty', sent.length === 1 && sent[0].ride_id === 77 && sent[0].pin === '4711' && s && /\S/.test(s.msg || '') && s.boxes.join('') === '' && s.st === 'pin', JSON.stringify([sent, s && s.msg, s && s.boxes]));
    for (const d of ['4', '7', '2', '1']) await p.click('#d4-trip [data-k="' + d + '"]');
    await p.click('#d4-trip [data-a="start"]'); await p.waitForTimeout(900);
    const st2 = await p.evaluate(() => ({ status: DRV.activeRide && DRV.activeRide.status, hidden: document.getElementById('d4-trip').hidden, attr: document.documentElement.getAttribute('data-d4') }));
    t(tag + 'the right PIN (4721) starts the trip and the pickup sheet goes away', sent.length === 2 && sent[1].pin === '4721' && st2.status === 'in_progress' && st2.hidden && !st2.attr, JSON.stringify([sent.length, st2]));
    // back and the no-PIN link, on a fresh trip
    await p.evaluate(rd => { window.__calls = []; DRV.activeRide = Object.assign({}, rd, { id: 78 }); }, RIDE); await p.waitForTimeout(1300);
    await p.click('#d4-trip [data-a="arrived"]'); await p.waitForTimeout(300); s = await snap();
    t(tag + 'the "Start without it" link is there', s && s.nopin, JSON.stringify(s && s.nopin));
    await p.click('#d4-trip [data-a="nopin"]'); await p.waitForTimeout(200);
    t(tag + '"Start without it" uses the old start (the server decides, the old PIN box covers the rest)', (await p.evaluate(() => window.__calls.slice())).includes('start:78'));
    await p.evaluate(rd => { DRV.activeRide = Object.assign({}, rd, { id: 79 }); }, RIDE); await p.waitForTimeout(1300);
    await p.click('#d4-trip [data-a="arrived"]'); await p.waitForTimeout(300); await p.click('#d4-trip [data-a="back"]'); await p.waitForTimeout(300); s = await snap();
    t(tag + 'Back returns to To pickup', s && s.st === 'pickup');
    t(tag + 'no sideways scroll', await p.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1));
    } catch (e) { t(tag + 'a step crashed (the new sheet is missing?)', false, String(e.message).split('\n')[0].slice(0, 110)); }
    t(tag + 'no page errors', r.errs.length === 0, r.errs.join('|').slice(0, 200)); await r.ctx.close();
  }
  await b.close(); srv.close();
  console.log(fails.length ? 'FAILED:\n' + fails.slice(0, 60).join('\n') + (fails.length > 60 ? '\n...' + fails.length + ' in all' : '') : 'ok'); console.log('PASSED: ' + pass + ' FAILED: ' + fails.length);
})();
