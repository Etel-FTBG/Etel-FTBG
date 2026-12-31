// Driver app: the small screen fixes of 31 Dec 2026, on the REAL driver page with a mocked API and a pretend map. Needs Playwright (node). No server.
//   node delivery/tests/ui_driver_app_fit.js       ETEL_ROOT=/older/checkout node delivery/tests/ui_driver_app_fit.js  (fails on the old code)
//  1 online: the city, language and menu are readable and do not overlap; the word is "Online"; "Go offline" is in the menu
//  2 the driver's vehicle on the map is never turned; it faces left when it goes west and does not flip while it stands still
//  3 inside the ETEL app the header does not add the room for the phone's top edge a second time (in a normal browser it still does)
const { chromium } = require('playwright'); const http = require('http'), fs = require('fs'), path = require('path');
let pass = 0; const fails = []; const t = (n, c, x) => { if (c) pass++; else fails.push(n + (x !== undefined ? ' -> ' + x : '')); };
const D = process.env.ETEL_ROOT || path.join(__dirname, '..', '..'); const SHOTS = process.env.ETEL_SHOTS || '';
const MIME = { '.html': 'text/html', '.js': 'application/javascript', '.css': 'text/css', '.json': 'application/json', '.png': 'image/png', '.svg': 'image/svg+xml', '.webp': 'image/webp', '.woff2': 'font/woff2' };
const srv = http.createServer((q, r) => { const p = path.join(D, decodeURIComponent(q.url.split('?')[0])); if (!p.startsWith(D) || !fs.existsSync(p) || fs.statSync(p).isDirectory()) { r.statusCode = 404; return r.end(); } r.setHeader('Content-Type', MIME[path.extname(p)] || 'application/octet-stream'); fs.createReadStream(p).pipe(r); });
const AREAS = { areas: [{ id: 1, key: 'hawassa', name: 'Hawassa', name_am: '\u1200\u12cb\u1233', center_lat: 7.0621, center_lng: 38.4763, radius_km: 25 }] };
const box = (p, s) => p.evaluate(q => { const e = document.querySelector(q); if (!e) return null; const r = e.getBoundingClientRect(); return r.width && getComputedStyle(e).display !== 'none' ? { l: r.left, r: r.right, t: r.top, h: r.height, w: r.width, sw: e.scrollWidth, cw: e.clientWidth } : null; }, s);
(async () => {
  await new Promise(r => srv.listen(0, r)); const HOST = 'http://127.0.0.1:' + srv.address().port; const b = await chromium.launch();
  await Promise.all([[360, 'light', 'en'], [360, 'dark', 'am'], [390, 'dark', 'en'], [390, 'light', 'am']].map(async ([W, theme, lang]) => {
    const tag = W + '/' + theme + '/' + lang + ': ';
    const ctx = await b.newContext({ viewport: { width: W, height: 780 }, deviceScaleFactor: 2, serviceWorkers: 'block', geolocation: { latitude: 7.0621, longitude: 38.4763 }, permissions: ['geolocation'] });
    await ctx.addInitScript(([lg, th]) => { localStorage.setItem('etel_lang', lg); localStorage.setItem('etel_token', 'tk'); localStorage.setItem('etel_driver_theme', th); localStorage.setItem('etel_theme', th);
      localStorage.setItem('etel_user', JSON.stringify({ id: 7, role: 'driver', roles: ['driver'], name: 'Sample Driver', phone: '0900000000' })); }, [lang, theme]);
    const p = await ctx.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message));
    await p.route(/fonts\.googleapis|fonts\.gstatic|maps\.googleapis|maps\.gstatic|google\.com\/maps/, r => r.abort());
    await p.route('**/api/boot.php**', r => { const u = new URL(r.request().url()); let a = u.searchParams.get('action'); if (!a) { try { a = JSON.parse(r.request().postData() || '{}').action; } catch (e) {} }
      const data = a === 'get_patch_info' ? { version: 'v27' } : /area/.test(a || '') ? AREAS : {};
      r.fulfill({ contentType: 'application/json', body: JSON.stringify({ success: true, data }) }); });
    const cdp = await ctx.newCDPSession(p); await cdp.send('Emulation.setSafeAreaInsetsOverride', { insets: { top: 36, topMax: 36, bottom: 24, bottomMax: 24 } });
    await p.goto(HOST + '/delivery/driver/index.html', { waitUntil: 'load' });
    await p.waitForFunction(() => document.getElementById('d1-menu-btn') && document.querySelector('.drv-topbar .eta-chip') && window.DriverPremium && window.DRV, null, { timeout: 15000 }).catch(() => {});
    await p.evaluate(th => { document.body.classList.toggle('light-mode', th === 'light'); document.documentElement.setAttribute('data-etel-theme', th); }, theme);
    // the city as the page writes it, and an online driver of a car on a pretend map (1 degree = 100000 px)
    await p.evaluate(am => {
      const c = document.querySelector('.drv-topbar .eta-chip span'); if (c) c.textContent = am ? '\u1200\u12cb\u1233' : 'Hawassa';
      const pane = document.createElement('div'); pane.id = 'fake-pane'; pane.style.cssText = 'position:fixed;left:' + innerWidth / 2 + 'px;top:260px;z-index:30'; document.body.appendChild(pane);
      function OV() {} OV.prototype = { setMap(m) { if (m) setTimeout(() => { this.onAdd(); this.draw(); }, 0); else this.onRemove(); }, getPanes: () => ({ floatPane: pane }), getProjection: () => ({ fromLatLngToDivPixel: () => ({ x: 0, y: 0 }) }) };
      window.google = { maps: { OverlayView: OV, LatLng: function (a, o) { this.lat = () => a; this.lng = () => o; }, event: { addListener() {}, trigger() {} } } };
      window.__pos = [7.0621, 38.4763]; DRV.driverProfile = Object.assign(DRV.driverProfile || {}, { vehicle_type: 'car' });
      DRV.selfMarker = { getPosition: () => ({ lat: () => __pos[0], lng: () => __pos[1] }), setMap() {}, setPosition() {}, setIcon() {} };
      DRV.map = { panTo() {}, setCenter() {}, addListener() {}, setZoom() {}, getZoom: () => 15, setOptions(o) { window.__mapOpt = Object.assign(window.__mapOpt || {}, o); } };
      DRV.isOnline = true; DRV.activeRide = null; const pw = document.getElementById('poweroff-btn'); if (pw) pw.style.display = 'flex'; _updateTopbarStatus();
    }, lang === 'am');
    await p.waitForFunction(() => document.querySelector('.m3d-car .car-img'), null, { timeout: 8000 }).catch(() => {});
    await p.waitForTimeout(1300);
    // 1 header
    const n = { status: await box(p, '#d1-status'), city: await box(p, '.drv-topbar .eta-chip'), word: await box(p, '.drv-topbar .eta-chip span'), lang: await box(p, '#etel-lang-btn'), menu: await box(p, '#d1-menu-btn') };
    t(tag + 'the city is written in full', n.word && n.word.w > 20 && n.word.sw <= n.word.cw + 1, JSON.stringify(n.word));
    const row = [n.status, n.city, n.lang, n.menu]; t(tag + 'header buttons inside the screen, no overlap', row.every((x, i) => x && x.l >= 0 && x.r <= W && x.h >= 43 && (!i || x.l >= row[i - 1].r)), JSON.stringify(row));
    const st = await p.evaluate(() => { const e = document.getElementById('status-text'); return [e.textContent, e.scrollWidth <= e.clientWidth + 1]; });
    t(tag + 'the status word is short and whole', (lang === 'am' ? /[\u1200-\u137f]/ : /^Online$/).test(st[0]) && st[1], JSON.stringify(st));
    const bar = await p.evaluate(() => { const c = getComputedStyle(document.querySelector('.drv-topbar')); return c.backgroundColor + ' ' + c.backgroundImage; });
    t(tag + 'no coloured band behind the header', bar === 'rgba(0, 0, 0, 0) none', bar);
    t(tag + 'the map has no "Keyboard shortcuts" line', await p.evaluate(() => window.__mapOpt && window.__mapOpt.keyboardShortcuts === false));
    if (SHOTS) await p.screenshot({ path: path.join(SHOTS, `fit-${W}-${theme}-${lang}.png`), clip: { x: 0, y: 0, width: W, height: 360 } });
    await p.click('#d1-menu-btn'); t(tag + 'the menu has "Go offline" while online', !!(await box(p, '#d1-offline-go'))); 
    await p.evaluate(() => { window.__off = 0; window.confirmGoOffline = () => window.__off++; const e = document.getElementById('d1-offline-go'); if (e) e.click(); DRV.isOnline = false; });
    t(tag + 'and it asks to go offline', await p.evaluate(() => window.__off) === 1); await p.click('#d1-menu-btn').catch(() => {}); t(tag + 'offline: the menu has no "Go offline"', !(await box(p, '#d1-offline-go'))); await p.keyboard.press('Escape');
    // 2 the vehicle
    const car = () => p.evaluate(() => { const r = document.querySelector('.m3d-car .m3d-rot'), i = document.querySelector('.m3d-car .car-img'); return r && i ? { tf: getComputedStyle(r).transform, src: i.src.split('/').pop().replace('webp', 'png') } : null; });
    const go = async (dLat, dLng, ms) => { await p.evaluate(([a, o]) => { __pos = [__pos[0] + a, __pos[1] + o]; }, [dLat, dLng]); await p.waitForTimeout(ms || 1300); };
    await go(0, 0.0005); let c = await car(); t(tag + 'east: upright, looks right', c && c.tf === 'none' && c.src === 'car.png', JSON.stringify(c));
    await go(-0.0009, 0); c = await car(); t(tag + 'south: still upright', c && c.tf === 'none' && c.src === 'car.png', JSON.stringify(c));
    await go(0, -0.0005); c = await car(); t(tag + 'west: upright, the left picture', c && c.tf === 'none' && c.src === 'car_left.png', JSON.stringify(c));
    if (SHOTS) await p.screenshot({ path: path.join(SHOTS, `west-${W}-${theme}-${lang}.png`), clip: { x: 0, y: 0, width: W, height: 360 } });
    for (let i = 0; i < 4; i++) await go(0, i % 2 ? -0.00005 : 0.00005, 550); c = await car(); t(tag + 'standing still: it does not flip', c && c.src === 'car_left.png', JSON.stringify(c));
    // 3 the phone's edges
    const top1 = (await box(p, '.drv-topbar')).t; t(tag + 'browser: the header keeps clear of the phone\'s top edge', Math.abs(top1 - 44) < 1, top1);
    await p.evaluate(() => document.documentElement.classList.add('etel-in-app')); await p.waitForTimeout(100);
    const top2 = (await box(p, '.drv-topbar')).t, nav = await box(p, '.driver-bottom-nav'); t(tag + 'in the ETEL app: the header starts 8 px under the app\'s bar', Math.abs(top2 - 8) < 1, top2); t(tag + 'in the ETEL app: no empty strip under the tabs', nav && nav.h <= 66, JSON.stringify(nav));
    // a trip: long words, no city
    await p.evaluate(() => { DRV.isOnline = true; DRV.activeRide = { id: 5, status: 'driver_assigned' }; _updateTopbarStatus(); }); await p.waitForTimeout(1300);
    const tr = await p.evaluate(() => { const e = document.getElementById('status-text'); return [e.textContent, e.scrollWidth <= e.clientWidth + 1]; }); const m2 = await box(p, '#d1-menu-btn');
    t(tag + 'on a trip: the status is whole and the city makes room', tr[1] && !(await box(p, '.drv-topbar .eta-chip')) && m2 && m2.r <= W, JSON.stringify([tr, m2]));
    t(tag + 'no page errors', errs.length === 0, errs.slice(0, 3).join(' | ')); await ctx.close();
  }));
  await b.close(); srv.close(); console.log(pass + ' passed, ' + fails.length + ' failed'); fails.forEach(f => console.log('FAIL ' + f)); process.exit(fails.length ? 1 : 0);
})();
