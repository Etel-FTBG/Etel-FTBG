// Offers pop-up on the Ride and the Driver pages (js/etel-offer-alert.js + ride-offer-alert.js + driver-offer-alert.js, the REAL files, real pages, mocked API).
// Needs Playwright (node).   node delivery/tests/ui_offer_alert.js     ETEL_ROOT=/older/checkout node ... (fails on old code)    ONE=1 = 390 / light / English only
const { chromium } = require('playwright'); const http = require('http'), fs = require('fs'), path = require('path');
let pass = 0; const fails = []; const t = (n, c, x) => { if (c) pass++; else fails.push(n + (x ? ' -> ' + x : '')); };
const ROOT = process.env.ETEL_ROOT || path.join(__dirname, '..', '..'); const D = fs.existsSync(path.join(ROOT, 'delivery')) ? ROOT : path.join(ROOT, '..');
const MIME = { '.html': 'text/html', '.js': 'application/javascript', '.css': 'text/css', '.json': 'application/json', '.png': 'image/png', '.svg': 'image/svg+xml', '.webp': 'image/webp' };
const srv = http.createServer((q, r) => { const p = path.join(D, decodeURIComponent(q.url.split('?')[0])); if (!p.startsWith(D) || !fs.existsSync(p) || fs.statSync(p).isDirectory()) { r.writeHead(404); return r.end('no'); } r.writeHead(200, { 'content-type': MIME[path.extname(p)] || 'application/octet-stream' }); r.end(fs.readFileSync(p)); });
const lum = c => { const m = c.match(/[\d.]+/g).map(Number).slice(0, 3).map(v => { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); }); return 0.2126 * m[0] + 0.7152 * m[1] + 0.0722 * m[2]; };
const ratio = (a, b) => { const x = lum(a), y = lum(b); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); };
const GOLD = /rgb\(2[0-9]{2}, 1[5-9][0-9], \d{1,2}\)|rgb\(24[0-9], 19[0-9], 4[0-9]\)/;
async function ctxFor(b, W, theme, lang, who) {
  const ctx = await b.newContext({ viewport: { width: W, height: 800 }, serviceWorkers: 'block', geolocation: { latitude: 7.0621, longitude: 38.4763 }, permissions: ['geolocation'] });
  await ctx.addInitScript(([lg, th, w]) => { localStorage.setItem('etel_lang', lg); localStorage.setItem('etel_token', 'tk'); localStorage.setItem('etel_driver_theme', th); localStorage.setItem('etel_theme', th); sessionStorage.clear(); window.__vib = 0; navigator.vibrate = function () { window.__vib++; return true; };
    localStorage.setItem('etel_user', JSON.stringify(w === 'driver' ? { id: 7, role: 'driver', roles: ['driver'], name: 'Tesfaye M', phone: '0911000218' } : { id: 9, role: 'customer', name: 'Rider R', phone: '0911000219' })); }, [lang, theme, who]);
  return ctx;
}
(async () => {
  await new Promise(r => srv.listen(0, r)); const HOST = 'http://127.0.0.1:' + srv.address().port; const b = await chromium.launch();
  const idxR = fs.readFileSync(path.join(D, 'delivery/ride/index.html'), 'utf8'), idxD = fs.readFileSync(path.join(D, 'delivery/driver/index.html'), 'utf8');
  t('ride/index.html loads the pop-up script, style and the rider part', /etel-offer-alert\.js/.test(idxR) && /etel-offer-alert\.css/.test(idxR) && /ride-offer-alert\.js/.test(idxR));
  t('driver/index.html loads the pop-up script, style and the driver part', /etel-offer-alert\.js/.test(idxD) && /etel-offer-alert\.css/.test(idxD) && /driver-offer-alert\.js/.test(idxD));
  const CARD = async (p) => p.evaluate(() => { const c = document.querySelector('#eoa .eoa-card'); if (!c) return null; const cs = e => getComputedStyle(e), v = c.querySelector('.eoa-view'), l = c.querySelector('.eoa-later'), pr = c.querySelector('.eoa-price'), tt = c.querySelector('.eoa-t');
    return { th: c.getAttribute('data-th'), role: c.getAttribute('role'), bg: cs(c).backgroundColor, bgImg: cs(c).backgroundImage, price: pr && pr.textContent, pfs: pr && cs(pr).fontSize, pFg: pr && cs(pr).color, title: tt.textContent.trim(), tfs: cs(tt).fontSize, tFg: cs(tt).color, lines: [...c.querySelectorAll('.eoa-d p')].map(x => x.textContent.trim()), dFg: cs(c.querySelector('.eoa-d p') || c).color,
      vH: Math.round(v.getBoundingClientRect().height), vBg: cs(v).backgroundColor, vFg: cs(v).color, vT: v.textContent.trim(), lH: Math.round(l.getBoundingClientRect().height), lT: l.textContent.trim(), more: (c.querySelector('.eoa-more') || {}).textContent || '', top: Math.round(c.getBoundingClientRect().top), w: Math.round(c.getBoundingClientRect().width), vw: innerWidth, small: [...c.querySelectorAll('*')].filter(e => [...e.childNodes].some(n => n.nodeType === 3 && n.textContent.trim()) && parseFloat(cs(e).fontSize) < 13).length, focus: document.activeElement === v, bar: !!c.querySelector('.eoa-bar i'), scrollX: document.documentElement.scrollWidth > innerWidth + 2 }; });
  // ---------------- RIDER ----------------
  for (const W of (process.env.ONE ? [390] : [360, 390, 430])) for (const theme of (process.env.ONE ? [process.env.TH || 'light'] : ['light', 'dark'])) for (const lang of (process.env.ONE ? ['en'] : ['en', 'am'])) {
    const tg = 'rider ' + W + '/' + theme + '/' + lang + ': '; const ctx = await ctxFor(b, W, theme, lang, 'rider'); const p = await ctx.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message)); const st = { n: 0, counters: [], status: 'searching' };
    await p.route(/fonts\.googleapis|fonts\.gstatic|maps\.googleapis|maps\.gstatic|google\.com\/maps/, r => r.abort());
    await p.route('**/api/boot.php**', async r => { let a = new URL(r.request().url()).searchParams.get('action'), body = {}; try { body = JSON.parse(r.request().postData() || '{}'); if (!a) a = body.action; } catch (e) {} const j = d => r.fulfill({ contentType: 'application/json', body: JSON.stringify({ success: true, data: d }) });
      if (a === 'ride_counter_list') { st.n++; return j({ ride_id: 88, status: st.status, rider_offer: 300, min: 210, max: 600, counters: st.counters }); }
      if (a === 'my_active_ride') return r.fulfill({ contentType: 'application/json', body: JSON.stringify({ success: true, data: null }) });
      j({}); });
    try {
      await p.goto(HOST + '/delivery/ride/index.html', { waitUntil: 'load' }); await p.waitForTimeout(2500);
      await p.evaluate(th => { document.documentElement.setAttribute('data-etel-theme', th); window.RIDE = window.RIDE || {}; RIDE.currentRideId = 88; window.__tabs = []; window.switchRideTab = function (x) { window.__tabs.push(x); }; }, theme);
      await p.waitForTimeout(5200); t(tg + 'nothing pops up while there are no offers', await p.evaluate(() => !document.querySelector('#eoa .eoa-card')));
      st.counters = [{ id: 11, price: 330, age_s: 2, ttl_s: 90, driver_name: 'Abebe K', driver_rating: 4.8, plate: '3-B 45218', km_away: 1.2 }]; await p.waitForTimeout(5200);
      const c = await CARD(p);
      t(tg + 'a driver offer opens a pop-up card at the top (alert dialog) with the price in 32px, ONE gold View button 52px and a Later button 52px', c && c.role === 'alertdialog' && c.top < 40 && c.pfs === '32px' && /ETB 330/.test(c.price) && c.vH >= 52 && c.lH >= 52 && GOLD.test(c.vBg) && ratio(c.vFg, c.vBg) >= 4.5, JSON.stringify(c));
      t(tg + 'it names the driver, stars, plate, distance and your own offer', c && c.lines.join('|').indexOf('Abebe K') >= 0 && /4\.8/.test(c.lines.join()) && /3-B 45218/.test(c.lines.join()) && /1\.2/.test(c.lines.join()) && /300/.test(c.lines.join()), JSON.stringify(c && c.lines));
      t(tg + 'readable (AA), flat, text 13px+, inside the screen, no sideways scroll, focus on View, countdown line, vibrated', c && c.bgImg === 'none' && ratio(c.pFg, c.bg) >= 3 && ratio(c.tFg, c.bg) >= 4.5 && ratio(c.dFg, c.bg) >= 4.5 && c.small === 0 && c.w <= c.vw && !c.scrollX && c.focus && c.bar && c.th === theme, JSON.stringify(c && [c.bgImg, c.small, c.w, c.vw, c.scrollX, c.focus, c.bar, c.th]));
      t(tg + 'language: ' + (lang === 'am' ? 'Amharic words' : 'English words'), lang === 'am' ? /[\u1200-\u137f]/.test(c.title + c.vT + c.lT) : (c.vT === 'View offers' && c.lT === 'Later' && c.title === 'A driver offered you a price'), JSON.stringify(c && [c.title, c.vT, c.lT]));
      t(tg + 'the phone vibrated', await p.evaluate(() => window.__vib) >= 1);
      const calls = st.n; await p.waitForTimeout(8500); t(tg + 'the same offer is NOT announced again', await p.evaluate(() => document.querySelectorAll('#eoa .eoa-card').length) === 1);
      st.counters = st.counters.concat([{ id: 12, price: 310, age_s: 1, ttl_s: 90, driver_name: 'Hana T', driver_rating: 4.9, plate: 'AA 2-88', km_away: 0.8 }]); await p.waitForTimeout(5200);
      const c2 = await CARD(p); t(tg + 'a second driver while the first pop-up is open: "+1 more" in the card', c2 && /\+1/.test(c2.more), JSON.stringify(c2 && c2.more));
      await p.click('#eoa .eoa-later'); await p.waitForTimeout(700);
      const c3 = await CARD(p); t(tg + 'Later closes it and the waiting offer shows next', c3 && /ETB 310/.test(c3.price) && c3.lines.join().indexOf('Hana T') >= 0, JSON.stringify(c3 && [c3.price, c3.lines]));
      await p.click('#eoa .eoa-view'); await p.waitForTimeout(1500);
      t(tg + 'View takes the rider to the offers (Active tab asked for)', (await p.evaluate(() => window.__tabs)).indexOf('active') >= 0);
      t(tg + 'the pop-up is gone after View', await p.evaluate(() => !document.querySelector('#eoa .eoa-card')));
      st.status = 'accepted'; await p.waitForTimeout(100);
      t(tg + 'no page errors (' + errs.slice(0, 2).join(' | ') + ')', errs.length === 0);
    } catch (e) { t(tg + 'run', false, String(e).slice(0, 260)); }
    await ctx.close();
  }
  // ---------------- DRIVER ----------------
  for (const W of (process.env.ONE ? [390] : [360, 390, 430])) for (const theme of (process.env.ONE ? [process.env.TH || 'light'] : ['light', 'dark'])) for (const lang of (process.env.ONE ? ['en'] : ['en', 'am'])) {
    const tg = 'driver ' + W + '/' + theme + '/' + lang + ': '; const ctx = await ctxFor(b, W, theme, lang, 'driver'); const p = await ctx.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message));
    await p.route(/fonts\.googleapis|fonts\.gstatic|maps\.googleapis|maps\.gstatic|google\.com\/maps/, r => r.abort());
    await p.route('**/api/boot.php**', async r => { let a = new URL(r.request().url()).searchParams.get('action'), body = {}; try { body = JSON.parse(r.request().postData() || '{}'); if (!a) a = body.action; } catch (e) {} const j = d => r.fulfill({ contentType: 'application/json', body: JSON.stringify({ success: true, data: d }) });
      if (a === 'get_patch_info') return j({ version: 'v27' }); if (a === 'driver_get_debt') return j({ owed: 0, limit: 500, blocked: false }); if (a === 'driver_get_profile') return j({ driver: { onboarded: 1, name: 'Tesfaye Mekonnen', vehicle_type: 'Bajaj' } }); j({}); });
    try {
      await p.goto(HOST + '/delivery/driver/index.html', { waitUntil: 'load' }); await p.waitForTimeout(3500);
      await p.evaluate(th => { document.body.classList.toggle('light-mode', th === 'light'); document.documentElement.setAttribute('data-etel-theme', th); window.__pages = []; window.switchPage = function (x) { window.__pages.push(x); }; }, theme);
      const stream = reqs => p.evaluate(rq => document.dispatchEvent(new CustomEvent('etel:stream', { detail: { kind: 'driver', data: { requests: rq } } })), reqs);
      await stream([{ id: 501, rider_offer: 0, pickup_address: 'Piassa', dropoff_address: 'Tabor' }]); await p.waitForTimeout(400);
      t(tg + 'a normal request (no rider offer) opens no offer pop-up', await p.evaluate(() => !document.querySelector('#eoa .eoa-card')));
      await stream([{ id: 502, rider_offer: 300, pickup_address: 'Central Hotel Hawassa', dropoff_address: 'Tabor Mountain', trip_km: 4.2, offer_max: 600 }]); await p.waitForTimeout(500);
      const c = await CARD(p);
      t(tg + 'a rider offer opens the pop-up: 32px price, route, distance, ONE gold View 52px, Later 52px', c && /ETB 300/.test(c.price) && c.pfs === '32px' && c.lines.join('|').indexOf('Central Hotel Hawassa') >= 0 && /4\.2/.test(c.lines.join()) && c.vH >= 52 && c.lH >= 52 && GOLD.test(c.vBg) && ratio(c.vFg, c.vBg) >= 4.5, JSON.stringify(c));
      t(tg + 'readable (AA), flat, 13px+, inside the screen, no sideways scroll, theme ' + theme, c && c.bgImg === 'none' && ratio(c.tFg, c.bg) >= 4.5 && ratio(c.dFg, c.bg) >= 4.5 && c.small === 0 && c.w <= c.vw && !c.scrollX && c.th === theme, JSON.stringify(c && [c.bgImg, c.small, c.w, c.vw, c.scrollX, c.th]));
      t(tg + 'words: ' + (lang === 'am' ? 'Amharic' : 'English'), lang === 'am' ? /[\u1200-\u137f]/.test(c.title + c.vT + c.lT) : (c.title === 'A rider offered a price' && c.vT === 'View offer' && c.lT === 'Later'), JSON.stringify(c && [c.title, c.vT, c.lT]));
      await stream([{ id: 502, rider_offer: 300, pickup_address: 'Central Hotel Hawassa', dropoff_address: 'Tabor Mountain', trip_km: 4.2 }]); await p.waitForTimeout(400);
      t(tg + 'the same offer in the next update is not announced again', await p.evaluate(() => document.querySelectorAll('#eoa .eoa-card').length) === 1);
      await p.click('#eoa .eoa-later'); await p.waitForTimeout(500);
      await stream([{ id: 502, rider_offer: 340, pickup_address: 'Central Hotel Hawassa', dropoff_address: 'Tabor Mountain', trip_km: 4.2 }]); await p.waitForTimeout(500);
      const c2 = await CARD(p); t(tg + 'the rider RAISED the offer: a new pop-up "The rider raised the offer" with ETB 340', c2 && /ETB 340/.test(c2.price) && (lang === 'am' ? /[\u1200-\u137f]/.test(c2.title) : c2.title === 'The rider raised the offer'), JSON.stringify(c2 && [c2.price, c2.title]));
      await stream([]); await p.waitForTimeout(600); t(tg + 'the request is gone: its pop-up closes by itself', await p.evaluate(() => !document.querySelector('#eoa .eoa-card')));
      await stream([{ id: 503, rider_offer: 280, pickup_address: 'A', dropoff_address: 'B', trip_km: 1 }]); await p.waitForTimeout(500); await p.click('#eoa .eoa-view'); await p.waitForTimeout(900);
      t(tg + 'View opens Home (switchPage requests)', (await p.evaluate(() => window.__pages)).indexOf('requests') >= 0);
      await stream([{ id: 504, rider_offer: 250, pickup_address: 'A', dropoff_address: 'B', trip_km: 1 }]); await p.waitForTimeout(400); await p.keyboard.press('Escape'); await p.waitForTimeout(500);
      t(tg + 'Escape closes the pop-up (like Later)', await p.evaluate(() => !document.querySelector('#eoa .eoa-card')));
      t(tg + 'no page errors (' + errs.slice(0, 2).join(' | ') + ')', errs.length === 0);
    } catch (e) { t(tg + 'run', false, String(e).slice(0, 260)); }
    await ctx.close();
  }
  await b.close(); srv.close();
  console.log('PASS ' + pass + ' / FAIL ' + fails.length); fails.forEach(f => console.log('FAIL: ' + f)); process.exit(fails.length ? 1 : 0);
})();
