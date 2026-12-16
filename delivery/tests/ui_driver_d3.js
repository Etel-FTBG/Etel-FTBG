// Driver app D3 (Phase 2 New ride request), the REAL driver page with a mocked API. Needs Playwright (node). No server.
//   node delivery/tests/ui_driver_d3.js          ETEL_ROOT=/older/checkout node delivery/tests/ui_driver_d3.js   (fails on the old code)
// At 360/390/430 wide, light and dark, English and Amharic, a request card (the bundle's own renderNearbyRequests) shows:
//  the 15 second ring, the gold fare + "You keep", To pickup / Trip / Time, the route, the rider, Decline + ONE gold Accept (44px+, 13px+ text, contrast),
//  the old slide control and old pieces hidden, Accept / Decline call the real functions, the counter-offer bar still sits inside the card, the Home block hides, no sideways scroll, no page errors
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
(async () => {
  await new Promise(r => srv.listen(0, r)); const HOST = 'http://127.0.0.1:' + srv.address().port; const b = await chromium.launch();
  const idx = fs.readFileSync(path.join(D, 'delivery/driver/index.html'), 'utf8');
  t('driver/index.html loads driver-request.css and driver-request.js', /driver-request\.css/.test(idx) && /driver-request\.js/.test(idx));
  for (const W of (process.env.ONE ? [390] : [360, 390, 430])) for (const theme of (process.env.ONE ? ['light'] : ['light', 'dark'])) for (const lang of (process.env.ONE ? ['en'] : ['en', 'am'])) {
    const tag = W + '/' + theme + '/' + lang + ': ', am = lang === 'am';
    const r = await load(b, HOST, W, theme, lang, { owed: 180, limit: 500, blocked: false, left: 320 }); const p = r.p;
    await p.waitForFunction(() => document.getElementById('d2-home') && typeof window.renderNearbyRequests === 'function', null, { timeout: 15000 }).catch(() => {}); await p.waitForTimeout(800);
    try {
    await p.evaluate(() => { window.__calls = []; window.acceptRide = id => window.__calls.push('accept:' + id); window.declineRequest = id => window.__calls.push('decline:' + id);
      window.google = { maps: { Marker: function () { this.setMap = () => {}; }, SymbolPath: { CIRCLE: 0 }, event: { trigger() {} } } }; DRV.rideMarkers = []; DRV.isOnline = true; DRV.activeRide = null; DRV.currentReqTab = 'requests';
      window.renderNearbyRequests([{ id: 41, fare_final: 305, distance_from_driver_km: 0.8, distance_km: 4.1, passenger_name: 'Selam Bekele', pickup_address: 'Near Tecno Campus gate', dropoff_address: 'Haile Resort', expires_at: new Date(Date.now() + 12000).toISOString().replace('Z', '+00:00') }]); });
    await p.waitForFunction(() => document.querySelector('#requests-list .req-card.d3-ok'), null, { timeout: 4000 }).catch(() => {}); await p.waitForTimeout(1500);
    const c = await p.evaluate(() => { const card = document.querySelector('#requests-list .req-card'); if (!card) return null; const vis = e => !!e && e.offsetParent !== null && getComputedStyle(e).display !== 'none'; const q = s => card.querySelector(s);
      const cs = e => getComputedStyle(e), small = [];
      card.querySelectorAll('*').forEach(e => { if (!vis(e)) return; const own = [...e.childNodes].some(n => n.nodeType === 3 && n.textContent.trim()); if (own && parseFloat(cs(e).fontSize) < 13) small.push(e.className + ':' + cs(e).fontSize); });
      const btns = [...card.querySelectorAll('button')].filter(vis).map(e => { const r = e.getBoundingClientRect(); return [e.className, Math.round(r.height), Math.round(r.width)]; });
      const gold = [...card.querySelectorAll('button')].filter(e => vis(e) && (m => m && +m[0] > 200 && +m[1] > 150 && +m[2] < 100)(cs(e).backgroundColor.match(/\d+/g))).map(e => e.className);
      const acc = q('.d3-acc'), amt = q('.d3-amt'); const cr = card.getBoundingClientRect();
      return { ok: card.classList.contains('d3-ok'), sec: (q('.d3-sec') || {}).textContent, off: parseFloat((q('.d3-rp') || { getAttribute: () => 'x' }).getAttribute('stroke-dashoffset')), amt: amt && amt.textContent, amtFs: amt && cs(amt).fontSize, amtFg: amt && cs(amt).color, amtBg: amt && cs(amt).backgroundColor, keep: vis(q('.d3-keep')) && q('.d3-keep').textContent,
        tiles: [...card.querySelectorAll('.d3-tile b')].map(e => e.textContent), stops: [...card.querySelectorAll('.d3-stop')].map(e => e.textContent.trim()), name: (q('.d3-nm') || {}).textContent, av: (q('.d3-av') || {}).textContent, btns, gold, small,
        accTxt: acc && acc.textContent.trim(), accFg: acc && cs(acc).color, accBg: acc && cs(acc).backgroundColor, oldSlide: vis(q('.slide-accept-wrap')), oldTop: vis(q('.req-top')), oldRoute: vis(q('.req-route')), home: vis(document.getElementById('d2-home')), right: cr.right, left: cr.left, w: window.innerWidth }; });
    t(tag + 'the request card got the new face', c && c.ok, JSON.stringify(c && c.ok));
    t(tag + 'ring: seconds left shown (about 12) and the ring is drawn', c && /^(9|1[0-2])$/.test(c.sec) && c.off > 0 && c.off < 119.4, JSON.stringify(c && [c.sec, c.off]));
    t(tag + 'fare ETB 305, 32px, readable', c && /305/.test(c.amt || '') && c.amtFs === '32px' && ratio(c.amtFg, c.amtBg) >= 4.5, JSON.stringify(c && [c.amt, c.amtFs]));
    t(tag + '"You keep ETB 290" (no percent anywhere)', c && /290/.test(c.keep || '') && !/%/.test(c.keep || ''), JSON.stringify(c && c.keep));
    t(tag + 'tiles: To pickup 0.8 km, Trip 4.1 km, Time ~12 min', c && c.tiles.join('|') === '0.8 km|4.1 km|~12 min', JSON.stringify(c && c.tiles));
    t(tag + 'route: pickup and drop-off', c && c.stops.length === 2 && /Tecno/.test(c.stops[0]) && /Haile/.test(c.stops[1]), JSON.stringify(c && c.stops));
    t(tag + 'rider: name and initials', c && /Selam/.test(c.name || '') && c.av === 'SB', JSON.stringify(c && [c.name, c.av]));
    t(tag + 'ONE gold button (Accept), Decline beside it, both 44px+ high', c && c.gold.length === 1 && /d3-acc/.test(c.gold[0]) && c.btns.length >= 2 && c.btns.every(x => x[1] >= 44), JSON.stringify(c && [c.gold, c.btns]));
    await p.evaluate(() => { const m = document.getElementById('drv-main'); if (m) m.scrollTop = 0; });
    const vp = await p.evaluate(() => { const a = document.querySelector('#requests-list .d3-actions').getBoundingClientRect(), n = document.querySelector('.driver-bottom-nav').getBoundingClientRect(); return { top: a.top, bottom: a.bottom, nav: n.top, h: window.innerHeight }; });
    t(tag + 'Accept and Decline are on screen without scrolling, above the tab bar', vp.top >= 0 && vp.bottom <= vp.nav + 1, JSON.stringify(vp));
    t(tag + 'the old "Waiting for ride request" strip is hidden while a request is open', await p.evaluate(() => { const e = document.getElementById('dn-panel'); return !e || e.offsetParent === null; }));
    t(tag + 'Accept text is readable on gold', c && ratio(c.accFg, c.accBg) >= 4.5, JSON.stringify(c && [c.accFg, c.accBg]));
    t(tag + 'all text 13px+ (' + (c && c.small.join()) + ')', c && c.small.length === 0);
    t(tag + 'old slide control, old top row and old route are hidden', c && !c.oldSlide && !c.oldTop && !c.oldRoute, JSON.stringify(c && [c.oldSlide, c.oldTop, c.oldRoute]));
    t(tag + 'the Home block hides while a request is open', c && !c.home);
    t(tag + 'the card stays inside the screen', c && c.left >= 0 && c.right <= c.w + 0.5, JSON.stringify(c && [c.left, c.right, c.w]));
    if (am) t(tag + 'Amharic draft: Accept is Amharic', c && /[ሀ-፿]/.test(c.accTxt || ''), JSON.stringify(c && c.accTxt));
    // the ring moves
    await p.waitForTimeout(2200); const off2 = await p.evaluate(() => parseFloat(document.querySelector('#requests-list .req-card .d3-rp').getAttribute('stroke-dashoffset')));
    t(tag + 'the ring fills as time passes', c && off2 > c.off, JSON.stringify([c && c.off, off2]));
    // counter-offer bar of driver-counter.js keeps its place inside the card
    const cb = await p.evaluate(() => { const card = document.querySelector('#requests-list .req-card'); const bar = document.createElement('div'); bar.className = 'drc-bar'; bar.innerHTML = '<span class="drc-tag">Rider\'s offer</span><button type="button" class="drc-btn" data-id="41">Counter-offer</button>'; const w = card.querySelector('.slide-accept-wrap'); card.insertBefore(bar, w); const br = bar.getBoundingClientRect(), ar = card.querySelector('.d3-actions').getBoundingClientRect(), mr = card.querySelector('.d3-main').getBoundingClientRect(), bb = bar.querySelector('.drc-btn').getBoundingClientRect(); const ord = e => parseInt(getComputedStyle(e).order, 10); return { vis: br.height > 20, between: br.top >= mr.bottom - 1 && ord(card.querySelector('.d3-main')) < ord(bar) && ord(bar) < ord(card.querySelector('.d3-actions')), h: Math.round(bb.height), color: getComputedStyle(bar.querySelector('.drc-btn')).color }; });
    t(tag + 'the counter-offer bar shows between the rider and the buttons, link 44px high', cb.vis && cb.between && cb.h >= 44, JSON.stringify(cb));
    await p.click('#requests-list .d3-acc'); await p.waitForTimeout(150);
    const a1 = await p.evaluate(() => ({ calls: window.__calls.slice(), dis: document.querySelector('#requests-list .d3-acc').disabled, txt: document.querySelector('#requests-list .d3-acc').textContent.trim() }));
    t(tag + 'Accept calls acceptRide(41) once and waits', a1.calls.join() === 'accept:41' && a1.dis, JSON.stringify(a1));
    await p.click('#requests-list .d3-dec'); await p.waitForTimeout(150);
    t(tag + 'Decline calls declineRequest(41)', (await p.evaluate(() => window.__calls.slice())).includes('decline:41'));
    t(tag + 'no sideways scroll', await p.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1));
    } catch (e) { t(tag + 'a step crashed (the new card is missing?)', false, String(e.message).split('\n')[0].slice(0, 100)); }
    t(tag + 'no page errors', r.errs.length === 0, r.errs.join('|').slice(0, 200)); await r.ctx.close();
  }
  await b.close(); srv.close();
  console.log(fails.length ? 'FAILED:\n' + fails.slice(0, 60).join('\n') + (fails.length > 60 ? '\n...' + fails.length + ' in all' : '') : 'ok'); console.log('PASSED: ' + pass + ' FAILED: ' + fails.length);
})();
