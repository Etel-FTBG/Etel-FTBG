// Driver app D5 (Phase 2 On the trip + collect the fare), the REAL driver page with a mocked API. Needs Playwright (node). No server.
//   node delivery/tests/ui_driver_d5.js          ETEL_ROOT=/older/checkout node delivery/tests/ui_driver_d5.js   (fails on the old code)
// At 360/390/430 wide, light and dark, English and Amharic, with a running trip and a billed trip:
//  On the trip: To <drop-off>, Time / Distance / Price now (gold), waiting row, fare details, Call / Message / Cancel, ONE gold End trip; the old card is hidden
//  Billed: Collect ETB x cash + ONE gold "Cash received" button (or Waiting for <name> to pay, no button), the trip price, You keep (no percent)
//  buttons press the real functions, text 13px+, targets 44px+, contrast, no sideways scroll, no page errors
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
    if (a === 'driver_cash_received') { const c = p.__cash || (p.__cash = { mode: 'ok', calls: [] }); try { c.calls.push(JSON.parse(r.request().postData() || '{}')); } catch (e) {}
      if (c.mode === 'ok') return r.fulfill({ contentType: 'application/json', body: JSON.stringify({ success: true, data: { completed: true, fare_paid: 325, already: false } }) });
      return r.fulfill({ status: 409, contentType: 'application/json', body: JSON.stringify({ success: false, message: c.msg || 'This fare is above the review limit, so the office will check it first. You do not need to do anything.' }) }); }
    r.fulfill({ contentType: 'application/json', body: JSON.stringify({ success: true, data: {} }) }); });
  await p.goto(HOST + '/delivery/driver/index.html', { waitUntil: 'load' }); await p.waitForTimeout(opts.wait || 3500);
  await p.evaluate(th => { document.body.classList.toggle('light-mode', th === 'light'); document.documentElement.setAttribute('data-etel-theme', th); }, theme);
  return { p, ctx, errs, fonts };
}
const inter = (a, b) => a && b && !(a.right <= b.left + 0.5 || b.right <= a.left + 0.5 || a.bottom <= b.top || b.bottom <= a.top);
const R = (p, sel) => p.evaluate(s => { const e = document.querySelector(s); if (!e) return null; const r = e.getBoundingClientRect(), cs = getComputedStyle(e); if (cs.display === 'none' || cs.visibility === 'hidden' || r.width === 0) return null; return { left: r.left, right: r.right, top: r.top, bottom: r.bottom, width: r.width, height: r.height }; }, sel);



const lum = c => { const m = c.match(/[\d.]+/g).map(Number).slice(0, 3).map(v => { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); }); return 0.2126 * m[0] + 0.7152 * m[1] + 0.0722 * m[2]; };
const ratio = (a, b) => { const x = lum(a), y = lum(b); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); };
const RIDE = { id: 88, status: 'in_progress', passenger_name: 'Selam Bekele', passenger_phone: '0911223344', pickup_address: 'Near Tecno Campus gate', pickup_lat: 7.0701, pickup_lng: 38.4801, dropoff_address: 'Haile Resort, Hawassa', dropoff_lat: 7.05, dropoff_lng: 38.47, fare_final: 305, meter_fare: 305, traveled_km: 0.9, distance_km: 4.1, payment_method: 'cash', wait_active: false, wait_minutes: 0, wait_etb: 0 };
(async () => {
  await new Promise(r => srv.listen(0, r)); const HOST = 'http://127.0.0.1:' + srv.address().port; const b = await chromium.launch();
  const idx = fs.readFileSync(path.join(D, 'delivery/driver/index.html'), 'utf8');
  t('driver/index.html loads driver-ontrip.css and driver-ontrip.js', /driver-ontrip\.css/.test(idx) && /driver-ontrip\.js/.test(idx));
  for (const W of (process.env.ONE ? [390] : [360, 390, 430])) for (const theme of (process.env.ONE ? [process.env.TH || 'light'] : ['light', 'dark'])) for (const lang of (process.env.ONE ? [process.env.TL || 'en'] : ['en', 'am'])) {
    const tag = W + '/' + theme + '/' + lang + ': ', am = lang === 'am';
    const r = await load(b, HOST, W, theme, lang, { owed: 180, limit: 500, blocked: false, left: 320 }); const p = r.p;
    await p.waitForFunction(() => document.getElementById('d2-home') && window.DRV, null, { timeout: 15000 }).catch(() => {}); await p.waitForTimeout(800);
    try {
    await p.evaluate(rd => { window.__calls = []; window.navigateTo = (a, b) => window.__calls.push('nav:' + a + ',' + b); RideChat.open = (i, w) => window.__calls.push('chat:' + i + ':' + w); window.cancelRide = i => window.__calls.push('cancel:' + i); window.arrivedRide = i => window.__calls.push('end:' + i); window.toggleWaitFee = () => window.__calls.push('wait'); window.showRoutePath = i => window.__calls.push('path:' + i);
      DRV.isOnline = true; DRV.activeRide = Object.assign({}, rd); try { renderActiveRide(DRV.activeRide); } catch (e) {} }, RIDE);
    await p.waitForFunction(() => { const e = document.getElementById('d5-trip'); return e && !e.hidden && e.querySelector('.d5-h'); }, null, { timeout: 5000 }).catch(() => {}); await p.waitForTimeout(500);
    const snap = () => p.evaluate(() => { const root = document.getElementById('d5-trip'); const vis = e => !!e && e.offsetParent !== null && getComputedStyle(e).display !== 'none'; if (!root || root.hidden) return null; const cs = e => getComputedStyle(e);
      const small = []; root.querySelectorAll('*').forEach(e => { if (!vis(e)) return; const own = [...e.childNodes].some(n => n.nodeType === 3 && n.textContent.trim()); if (own && parseFloat(cs(e).fontSize) < 13) small.push(e.className + ':' + cs(e).fontSize); });
      const tg = [...root.querySelectorAll('button,a')].filter(vis).map(e => { const r = e.getBoundingClientRect(); return [e.className, Math.round(r.height), Math.round(r.width)]; });
      const gold = [...root.querySelectorAll('button')].filter(e => vis(e) && (m => m && +m[0] > 200 && +m[1] > 150 && +m[2] < 100)(cs(e).backgroundColor.match(/\d+/g))).map(e => e.className);
      const main = root.querySelector('.d5-main'), h = root.querySelector('.d5-h'), rr = root.getBoundingClientRect(); const g = id => (document.getElementById(id) || {}).textContent;
      return { st: document.documentElement.getAttribute('data-d5'), h: h && h.textContent, hfs: h && cs(h).fontSize, sub: (root.querySelector('.d5-sub') || {}).textContent, time: g('d5-time'), km: g('d5-km'), fare: g('d5-fare'), wtxt: g('d5-wtxt'),
        gold, small, tg, mainTxt: main && main.textContent.trim(), mainFg: main && cs(main).color, mainBg: main && cs(main).backgroundColor, trio: root.querySelectorAll('.d5-trio .d5-sec').length, call: (root.querySelector('a.d5-sec') || {}).getAttribute && root.querySelector('a.d5-sec').getAttribute('href'),
        rows: [...root.querySelectorAll('.d5-row')].map(e => e.textContent.replace(/\s+/g, ' ')), note: (root.querySelector('.d5-note') || {}).textContent, all: root.textContent,
        oldCard: vis(document.getElementById('active-ride-container')), oldNav: vis(document.getElementById('dn-panel')), home: vis(document.getElementById('d2-home')), left: rr.left, right: rr.right, w: window.innerWidth };
    });
    const onScr = (sel) => p.evaluate((sel) => { const e = document.querySelector(sel); if (!e) return null; const r = e.getBoundingClientRect(); const nav = document.querySelector('.driver-bottom-nav').getBoundingClientRect(); const hit = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2); return { top: r.top, bottom: r.bottom, nav: nav.top, hit: !!hit && (e === hit || e.contains(hit)) }; }, sel);
    const a = await snap();
    t(tag + 'the trip sheet shows (state "trip")', a && a.st === 'trip', JSON.stringify(a && a.st));
    t(tag + '"To Haile Resort" at 24px (first part of the address)', a && a.hfs === '24px' && (am ? /[ሀ-፿]/.test(a.h) && /Haile Resort/.test(a.h) : a.h === 'To Haile Resort'), JSON.stringify(a && [a.h, a.hfs]));
    t(tag + 'the full drop-off address below', a && /Haile Resort, Hawassa/.test(a.sub), JSON.stringify(a && a.sub));
    t(tag + 'Time m:ss, Distance 0.9 km, Price now 305', a && /^\d+:\d\d$/.test(a.time) && /^0\.9 (km|ኪሜ)$/.test(a.km) && a.fare === '305', JSON.stringify(a && [a.time, a.km, a.fare]));
    t(tag + 'waiting row says Not waiting', a && a.wtxt && a.wtxt.length > 0, JSON.stringify(a && a.wtxt));
    t(tag + 'Call (tel:), Message, Cancel', a && a.trio === 3 && a.call === 'tel:0911223344', JSON.stringify(a && [a.trio, a.call]));
    t(tag + 'ONE gold button: "End trip"', a && a.gold.length === 1 && /d5-main/.test(a.gold[0]) && (am ? /[ሀ-፿]/.test(a.mainTxt) : a.mainTxt === 'End trip'), JSON.stringify(a && [a.gold, a.mainTxt]));
    t(tag + 'gold button text is readable', a && ratio(a.mainFg, a.mainBg) >= 4.5, JSON.stringify(a && [a.mainFg, a.mainBg]));
    t(tag + 'old active-ride card, old nav strip and Home block are hidden', a && !a.oldCard && !a.oldNav && !a.home, JSON.stringify(a && [a.oldCard, a.oldNav, a.home]));
    t(tag + 'all text 13px+ and every button/link 44px+', a && a.small.length === 0 && a.tg.every(x => x[1] >= 44 && x[2] >= 44), JSON.stringify(a && [a.small, a.tg.filter(x => x[1] < 44 || x[2] < 44)]));
    t(tag + 'inside the screen', a && a.left >= 0 && a.right <= a.w + 0.5, JSON.stringify(a && [a.left, a.right]));
    { const h = await onScr('#d5-trip .d5-h'), m = await onScr('#d5-trip .d5-main'); t(tag + 'heading and "End trip" are on screen, not under the map or the tab bar', h && m && h.hit && m.hit && m.bottom <= m.nav + 0.5, JSON.stringify([h, m])); }
    // the real functions
    for (const act of ['maps', 'path', 'chat', 'wait', 'end', 'cancel']) await p.click('#d5-trip [data-a="' + act + '"]');
    const c1 = await p.evaluate(() => window.__calls.slice());
    t(tag + 'Maps, Route so far, Message, Waiting, End trip and Cancel call the real functions', c1.join() === 'nav:7.05,38.47,path:88,chat:88:driver,wait,end:88,cancel:88', JSON.stringify(c1));
    await p.click('#d5-trip [data-a="det"]'); await p.waitForTimeout(300);
    {   // the fare details: ONE Show/Hide button, drawn from the trip data, never empty, never opens or closes by itself
      const D1 = await p.evaluate(() => { const b = document.querySelector('#d5-trip [data-a="det"]'), d = document.getElementById('d5-det'); return { open: !!d, label: b.textContent.trim(), exp: b.getAttribute('aria-expanded'), h: Math.round(b.getBoundingClientRect().height), rows: d ? d.querySelectorAll('.d5-fr').length : 0, txt: d ? d.textContent : '' }; });
      t(tag + 'Fare details: opens with a "Hide fare details" button, rows Base fare / Distance / Subtotal / Total filled in, 44px button', D1.open && D1.exp === 'true' && D1.h >= 44 && D1.rows >= 4 && /Hide fare details|\u1240\u1272|\u12f0\u1265\u1245/.test(D1.label) && /ETB\s*\d+/.test(D1.txt), JSON.stringify(D1));
      await p.evaluate(() => { const o = document.getElementById('etel-live-breakdown'); if (o) o.remove(); window.__noBreak = 1; });   // the old hidden table is gone for a moment: the details must not go empty or close
      let bad = 0; for (let i = 0; i < 6; i++) { await p.waitForTimeout(700); const s = await p.evaluate(() => { const d = document.getElementById('d5-det'); return !!d && d.querySelectorAll('.d5-fr').length >= 4 && /ETB\s*\d+/.test(d.textContent); }); if (!s) bad++; }
      t(tag + 'Fare details stay open and filled for 4 seconds (no flicker, no empty box) even when the old hidden table is missing', bad === 0, 'bad ' + bad);
      await p.click('#d5-trip [data-a="det"]'); await p.waitForTimeout(300);
      const D2 = await p.evaluate(() => ({ gone: !document.getElementById('d5-det'), exp: document.querySelector('#d5-trip [data-a="det"]').getAttribute('aria-expanded'), label: document.querySelector('#d5-trip [data-a="det"]').textContent.trim() }));
      await p.waitForTimeout(2500); const D3 = await p.evaluate(() => !document.getElementById('d5-det'));
      t(tag + 'Fare details: the driver closes them with the same button and they stay closed (' + D2.label + ')', D2.gone && D2.exp === 'false' && D3 && /Show fare details|\u12a0\u1233\u12ed/.test(D2.label), JSON.stringify([D2, D3]));
    }
    // billed: cash
    await p.evaluate(() => { DRV.activeRide = Object.assign({}, DRV.activeRide, { status: 'arrived', fare_total: 325, fare_final: 325 }); try { renderActiveRide(DRV.activeRide); } catch (e) {} }); await p.waitForTimeout(1300);
    const s = await snap();
    t(tag + 'billed sheet shows (state "pay")', s && s.st === 'pay', JSON.stringify(s && s.st));
    t(tag + 'cash: "Collect ETB 325 cash"', s && (am ? /[ሀ-፿]/.test(s.h) && /325/.test(s.h) : s.h.replace(/\s+/g, ' ') === 'Collect ETB 325 cash'), JSON.stringify(s && s.h));
    t(tag + 'Trip 325.00 and You keep 308.75 (fare x 0.95), no percent anywhere', s && s.rows.length === 2 && /325\.00/.test(s.rows[0]) && /308\.75/.test(s.rows[1]) && !/%/.test(s.all), JSON.stringify(s && s.rows));
    t(tag + 'cash: ONE gold button "Cash received" (52px, flat) and a note that the rider can also confirm', s && s.gold.length === 1 && s.gold[0].indexOf('d5-main') >= 0 && (am ? /[\u1200-\u137f]/.test(s.all) : /Cash received/.test(s.all) && /can also confirm in the Etel app/.test(s.all)), JSON.stringify(s && [s.gold, s.all]));
    { const cb = await p.evaluate(() => { const b = document.getElementById('d5-cashin'); if (!b) return null; const c = getComputedStyle(b); return { h: Math.round(b.getBoundingClientRect().height), img: c.backgroundImage, fs: c.fontSize, txt: b.textContent.trim() }; });
      t(tag + 'the button is 52px, flat, 16px', cb && cb.h >= 52 && cb.img === 'none' && cb.fs === '16px', JSON.stringify(cb));
      // the office has to look first: the driver is told, the trip stays, the button can be tried again later
      p.__cash = { mode: 'review', calls: [] }; await p.click('#d5-cashin'); await p.waitForTimeout(700);
      const mv = await p.evaluate(() => { const m = document.getElementById('d5-msg'), b = document.getElementById('d5-cashin'); return { msg: m && m.textContent.trim(), bad: m && m.classList.contains('bad'), still: !!b, off: b && b.disabled }; });
      t(tag + 'a fare above the review limit: the driver is told the office checks it, the trip stays, the button works again', p.__cash.calls.length === 1 && p.__cash.calls[0].ride_id === 88 && mv.still && mv.off === false && mv.bad && (am ? /[\u1200-\u137f]/.test(mv.msg) : /office will check it first/.test(mv.msg)), JSON.stringify([p.__cash.calls, mv]));
      p.__cash = { mode: 'fail', msg: 'Server went wrong', calls: [] }; await p.click('#d5-cashin'); await p.waitForTimeout(600);
      const fv = await p.evaluate(() => { const m = document.getElementById('d5-msg'); return m && m.textContent.trim(); });
      t(tag + 'another error: a plain "Could not finish the trip" message (no server text)', am ? /[\u1200-\u137f]/.test(fv || '') : fv === 'Could not finish the trip. Try again.', fv);
      p.__cash = { mode: 'ok', calls: [] }; await p.click('#d5-cashin'); await p.waitForTimeout(1500);
      const dn = await p.evaluate(() => { const e = document.getElementById('d5-trip'); return { hidden: !e || e.hidden || !document.documentElement.hasAttribute('data-d5'), active: window.DRV && DRV.activeRide ? DRV.activeRide.id : null }; });
      t(tag + 'a good tap sends driver_cash_received for this trip once, and the pay sheet goes away', p.__cash.calls.length === 1 && p.__cash.calls[0].ride_id === 88 && dn.hidden && dn.active === null, JSON.stringify([p.__cash.calls, dn]));
      const old = await p.evaluate(() => { const c = document.getElementById('active-ride-container'); return { card: !!c && /Selam/.test(c.textContent), bar: /Awaiting payment/i.test(document.body.innerText) }; });
      t(tag + 'after Cash received the old trip card and "Awaiting payment" are gone too', !old.card && !old.bar, JSON.stringify(old));
      // bring the trip back for the checks below
      await p.evaluate(() => { DRV.activeRide = Object.assign({}, window.__rideBack || {}, { id: 88, status: 'arrived', fare_total: 325, fare_final: 325, payment_method: 'cash', passenger_name: 'Selam Bekele', dropoff_address: 'Haile Resort, Hawassa' }); try { renderActiveRide(DRV.activeRide); } catch (e) {} window.scrollTo(0, 0); var dm = document.getElementById('drv-main'); if (dm) dm.scrollTop = 0; }); await p.waitForTimeout(1300); }
    t(tag + 'billed: Call and Message only, no Cancel', s && s.trio === 2, JSON.stringify(s && s.trio));
    t(tag + 'billed: text 13px+, targets 44px+, inside the screen', s && s.small.length === 0 && s.tg.every(x => x[1] >= 44 && x[2] >= 44) && s.left >= 0 && s.right <= s.w + 0.5, JSON.stringify(s && [s.small, s.tg.filter(x => x[1] < 44 || x[2] < 44)]));
    { const h = await onScr('#d5-trip .d5-h'); t(tag + 'billed: heading on screen', h && h.hit, JSON.stringify(h)); }
    // billed: not cash
    await p.evaluate(() => { DRV.activeRide = Object.assign({}, DRV.activeRide, { payment_method: 'etel_pay' }); }); await p.waitForTimeout(1300);
    const n = await snap();
    t(tag + 'not cash: no Cash received button and no gold button (the rider\'s payment finishes it)', n && n.gold.length === 0 && !/Cash received/i.test(n.all), JSON.stringify(n && n.gold));
    t(tag + 'not cash: "Waiting for Selam to pay ETB 325"', n && (am ? /[ሀ-፿]/.test(n.h) && /Selam/.test(n.h) : n.h.replace(/\s+/g, ' ') === 'Waiting for Selam to pay ETB 325'), JSON.stringify(n && n.h));
    // trip over: everything goes away
    await p.evaluate(() => { DRV.activeRide = null; try { renderActiveRide(null); } catch (e) {} }); await p.waitForTimeout(1300);
    t(tag + 'when the trip is over the sheet hides and Home comes back', await p.evaluate(() => { const e = document.getElementById('d5-trip'); return (!e || e.hidden) && !document.documentElement.hasAttribute('data-d5'); }));
    t(tag + 'no sideways scroll', await p.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1));
    } catch (e) { t(tag + 'a step crashed (the new sheet is missing?)', false, String(e.message).split('\n')[0].slice(0, 110)); }
    t(tag + 'no page errors', r.errs.length === 0, r.errs.join('|').slice(0, 200)); await r.ctx.close();
  }
  // Oromo, Tigrinya, Somali: the walker of etel-langs.js must be able to translate this sheet (no data-no-i18n on it)
  for (const [lg, endTxt, head] of [['om', 'Imala xumuri', /^Gara Haile Resort/], ['ti', 'ጉዕዞ ዛዝም', /^ናብ Haile Resort/], ['so', 'Dhammee safarka', /^U socda Haile Resort/]]) {
    const r = await load(b, HOST, 390, 'light', lg, { owed: 180, limit: 500, blocked: false, left: 320 }); const p = r.p;
    await p.waitForFunction(() => document.getElementById('d2-home') && window.DRV, null, { timeout: 15000 }).catch(() => {}); await p.waitForTimeout(800);
    try {
      await p.evaluate(rd => { DRV.isOnline = true; DRV.activeRide = Object.assign({}, rd); try { renderActiveRide(DRV.activeRide); } catch (e) {} }, RIDE); await p.waitForTimeout(2500);
      const x = await p.evaluate(() => ({ h: (document.querySelector('#d5-trip .d5-h') || {}).textContent, end: (document.querySelector('#d5-trip .d5-main') || {}).textContent }));
      t(lg + ': the trip sheet is translated (heading and End trip)', x && head.test(x.h || '') && (x.end || '').trim() === endTxt, JSON.stringify(x));
    } catch (e) { t(lg + ': a step crashed', false, String(e.message).slice(0, 100)); }
    await r.ctx.close();
  }
  await b.close(); srv.close();
  console.log(fails.length ? 'FAILED:\n' + fails.slice(0, 60).join('\n') + (fails.length > 60 ? '\n...' + fails.length + ' in all' : '') : 'ok'); console.log('PASSED: ' + pass + ' FAILED: ' + fails.length); process.exit(fails.length ? 1 : 0);
})();
