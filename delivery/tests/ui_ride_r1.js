// Ride app R1 (frame). Needs Playwright (node).   node delivery/tests/ui_ride_r1.js
// At 360x740, 390x844, 430x932, light and dark, English and Amharic:
//  1 header = logo + city + language + menu (all 44px, no overlap, inside the screen, no bar background)
//  2 bottom tabs Book / Street Hail / Active / History: fixed to the bottom, 44px+, 13px+, line icons from the sprite,
//    active tab is BLUE (not gold), AA contrast; every tab can be clicked
//  3 only SOS floats on the map (red pill, right side, 44px); no expand button
//  4 bigger map: the sheet never takes more than 60% of the screen and never covers the tab bar
//  5 no gradient and no gold on the frame; Outfit / Noto Sans Ethiopic only; nothing under 13px in the frame
//  6 offline: the offline notice shows
const { chromium } = require('playwright'); const http = require('http'), fs = require('fs'), path = require('path');
let pass = 0; const fails = []; const t = (n, c, x) => { if (c) pass++; else fails.push(n + (x ? ' -> ' + x : '')); };
const ROOT = path.join(__dirname, '..', '..');
const MIME = { '.html': 'text/html', '.js': 'application/javascript', '.css': 'text/css', '.json': 'application/json', '.png': 'image/png', '.svg': 'image/svg+xml', '.webp': 'image/webp' };
const srv = http.createServer((q, r) => { const p = path.join(ROOT, decodeURIComponent(q.url.split('?')[0])); if (!p.startsWith(ROOT) || !fs.existsSync(p) || fs.statSync(p).isDirectory()) { r.statusCode = 404; return r.end('nf'); } r.setHeader('content-type', MIME[path.extname(p)] || 'application/octet-stream'); r.end(fs.readFileSync(p)); });
const AREAS = [{ id: 1, code: 'hawassa', name: 'Hawassa', name_am: 'ሀዋሳ', lat: 7.0621, lng: 38.4763, radius_km: 50 }];
function rgb(s) { const m = (s || '').match(/[\d.]+/g); return m ? m.slice(0, 3).map(Number) : [0, 0, 0]; }
function lum(c) { const a = c.map(v => { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); }); return 0.2126 * a[0] + 0.7152 * a[1] + 0.0722 * a[2]; }
function ratio(a, b) { const x = lum(a), y = lum(b); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); }
const inter = (a, b) => a && b && !(a.right <= b.left + 0.5 || b.right <= a.left + 0.5 || a.bottom <= b.top + 0.5 || b.bottom <= a.top + 0.5);
(async () => {
  await new Promise(r => srv.listen(0, r)); const HOST = 'http://127.0.0.1:' + srv.address().port; const b0 = await chromium.launch();
  for (const [W, H] of [[360, 740], [390, 844], [430, 932]]) for (const theme of ['light', 'dark']) for (const lang of ['en', 'am']) {
    const tag = W + '/' + theme + '/' + lang + ': ';
    const ctx = await b0.newContext({ viewport: { width: W, height: H }, serviceWorkers: 'block', geolocation: { latitude: 7.0621, longitude: 38.4763 }, permissions: ['geolocation'] });
    await ctx.addInitScript(([lg, th, AR]) => {
      localStorage.setItem('etel_lang', lg); localStorage.setItem('etel_ride_welcome_v1', '1'); localStorage.setItem('etel_token', 'tk');
      localStorage.setItem('etel_user', JSON.stringify({ id: 1, role: 'customer', name: 'Dawit K', phone: '0911000218' }));
      localStorage.setItem('etel_theme', th); localStorage.setItem('ride_theme', th);
      localStorage.setItem('etel_area_list_v1', JSON.stringify({ t: Date.now(), enforced: true, areas: AR }));
    }, [lang, theme, AREAS]);
    const p = await ctx.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message));
    await p.route(/fonts\.googleapis|fonts\.gstatic|maps\.googleapis|maps\.gstatic/, r => r.abort());
    await p.route('**/api/**', r => { const u = new URL(r.request().url()); if (u.searchParams.get('action') === 'get_service_areas') { return r.fulfill({ contentType: 'application/json', body: JSON.stringify({ success: true, data: { enforced: true, areas: AREAS, current: AREAS[0], nearest: null, outside: false } }) }); } r.fulfill({ contentType: 'application/json', body: JSON.stringify({ success: true, data: {} }) }); });
    await p.goto(HOST + '/delivery/ride/index.html', { waitUntil: 'load' }); await p.waitForTimeout(3500);
    await p.evaluate((th) => { document.documentElement.setAttribute('data-etel-theme', th); }, theme); await p.waitForTimeout(300);
    await p.evaluate(() => { if (typeof switchRideTab === 'function') switchRideTab('book'); }); await p.waitForTimeout(500);   // test setup: the mock has no Google Maps key, so the bundle does not open the Book view by itself
    if (process.env.SHOT) await p.screenshot({ path: process.env.SHOT + '/r1-' + W + '-' + theme + '-' + lang + '.png' });
    const R = sel => p.evaluate(s => { const e = document.querySelector(s); if (!e) return null; const r = e.getBoundingClientRect(); const cs = getComputedStyle(e); return cs.display === 'none' || cs.visibility === 'hidden' || r.width === 0 ? null : { left: r.left, right: r.right, top: r.top, bottom: r.bottom, width: r.width, height: r.height }; }, sel);
    // 1 header
    const logo = await R('.ride-header .ride-logo-wrap'), chip = await R('.ride-header .eta-chip'), lbtn = await R('.ride-header #etel-lang-btn'), menu = await R('.ride-header #r0-menu-btn');
    t(tag + 'header: logo, city, language, menu all present', !!(logo && chip && lbtn && menu), JSON.stringify([!!logo, !!chip, !!lbtn, !!menu]));
    for (const [n, r] of [['logo', logo], ['city', chip], ['language', lbtn], ['menu', menu]]) { if (r) { t(tag + 'header ' + n + ' is 44px high', r.height >= 43.5, String(r.height)); t(tag + 'header ' + n + ' is inside the screen', r.left >= 0 && r.right <= W, JSON.stringify(r)); } }
    t(tag + 'header: no overlaps', !inter(logo, chip) && !inter(chip, lbtn) && !inter(lbtn, menu) && !inter(logo, lbtn) && !inter(logo, menu), JSON.stringify([logo, chip, lbtn, menu]));
    t(tag + 'header: order is logo, city, language, menu', !!(logo && chip && lbtn && menu) && logo.right <= chip.left + 1 && chip.right <= lbtn.left + 1 && lbtn.right <= menu.left + 1);
    const hb = await p.evaluate(() => { const h = document.querySelector('.ride-header'); const c = getComputedStyle(h); return { img: c.backgroundImage, bg: c.backgroundColor, pe: c.pointerEvents }; });
    t(tag + 'header bar has no gradient and no colour (the map shows)', hb.img === 'none' && /rgba?\(0, 0, 0, 0\)|transparent/.test(hb.bg), JSON.stringify(hb));
    // 2 tabs
    const tabs = await p.evaluate(() => { const bar = document.querySelector('.ride-tabs'); if (!bar) return null; const cs = getComputedStyle(bar); const r = bar.getBoundingClientRect();
      return { parentBody: bar.parentElement === document.body, pos: cs.position, bottom: Math.round(window.innerHeight - r.bottom), top: r.top, h: r.height, bg: cs.backgroundColor, img: cs.backgroundImage,
        items: [...bar.querySelectorAll('.ride-tab')].map(b => { const r2 = b.getBoundingClientRect(); const lab = b.querySelector('.ei-label') || b; const ls = getComputedStyle(lab); return { tab: b.getAttribute('data-tab'), h: r2.height, w: r2.width, text: lab.textContent.trim(), fs: parseFloat(ls.fontSize), col: ls.color, ff: ls.fontFamily, use: (b.querySelector('svg use') || { getAttribute: () => '' }).getAttribute('href') || '', ei: !!b.querySelector('.ei:not(:has(svg use))') && !b.querySelector('svg use'), active: b.classList.contains('active') }; }) }; });
    t(tag + 'tab bar exists', !!tabs);
    if (tabs) {
      t(tag + 'tab bar is a direct child of body and fixed at the bottom', tabs.parentBody && tabs.pos === 'fixed' && tabs.bottom <= 1, JSON.stringify([tabs.parentBody, tabs.pos, tabs.bottom]));
      t(tag + 'tabs: Book, Street Hail, Active, History in order', tabs.items.map(i => i.tab).join() === 'book,hail,active,history', tabs.items.map(i => i.tab).join());
      t(tag + 'tab bar has no gradient', tabs.img === 'none', tabs.img);
      const barBg = rgb(tabs.bg);
      for (const i of tabs.items) {
        t(tag + 'tab ' + i.tab + ' is 44px+ high and wide', i.h >= 44 && i.w >= 44, i.h + 'x' + i.w);
        t(tag + 'tab ' + i.tab + ' text 13px+', i.fs >= 13, String(i.fs));
        t(tag + 'tab ' + i.tab + ' font is Outfit / Noto Sans Ethiopic', /Outfit|Noto Sans Ethiopic/.test(i.ff) && !/Sora|Syne|Cormorant|JetBrains/.test(i.ff), i.ff);
        t(tag + 'tab ' + i.tab + ' icon is a sprite line icon', /etel-icons\.svg#i-/.test(i.use), i.use);
        t(tag + 'tab ' + i.tab + ' text contrast >= 4.5 (' + ratio(rgb(i.col), barBg).toFixed(2) + ')', ratio(rgb(i.col), barBg) >= 4.5);
        if (i.active) { const c = rgb(i.col); t(tag + 'active tab is blue, not gold', c[2] > c[0] + 40 && c[2] > c[1], i.col); }
      }
      t(tag + 'one active tab (Book)', tabs.items.filter(i => i.active).map(i => i.tab).join() === 'book', tabs.items.filter(i => i.active).map(i => i.tab).join());
    }
    // 3 only SOS floats
    const fl = await p.evaluate(() => [...document.querySelectorAll('body *')].filter(e => { const s = getComputedStyle(e); const r = e.getBoundingClientRect(); return s.position === 'fixed' && s.display !== 'none' && s.visibility !== 'hidden' && r.width > 0 && r.width < 160 && r.height < 120 && !e.closest('.ride-header,.ride-tabs,.ride-sheet,[role=dialog],.eta-ov,#ride-toasts,#sos-overlay'); }).map(e => e.id || e.className));
    t(tag + 'only SOS floats (found: ' + fl.join(',') + ')', fl.length === 1 && /sos/i.test(fl[0]), fl.join(','));
    const sos = await p.evaluate(() => { const e = document.getElementById('sos-fab'); if (!e) return null; const r = e.getBoundingClientRect(); const c = getComputedStyle(e); return { r: { left: r.left, right: r.right, top: r.top, bottom: r.bottom, height: r.height, width: r.width }, bg: c.backgroundColor, col: c.color, fs: parseFloat(c.fontSize), text: e.textContent.trim() }; });
    t(tag + 'SOS exists', !!sos);
    if (sos) {
      t(tag + 'SOS is a 44px red pill on the right', sos.r.height >= 43.5 && sos.r.width >= 44 && W - sos.r.right <= 20 && sos.r.left > W / 2, JSON.stringify(sos.r));
      t(tag + 'SOS is red with white text, AA (' + ratio(rgb(sos.col), rgb(sos.bg)).toFixed(2) + ')', rgb(sos.bg)[0] > 150 && rgb(sos.bg)[1] < 70 && ratio(rgb(sos.col), rgb(sos.bg)) >= 4.5, sos.bg);
      t(tag + 'SOS text 13px+', sos.fs >= 13, String(sos.fs));
      t(tag + 'SOS does not cover the header or the tabs', !inter(sos.r, menu) && !inter(sos.r, lbtn) && !inter(sos.r, chip) && (!tabs || sos.r.bottom <= tabs.top));
    }
    t(tag + 'no map expand button', !(await R('#ride-map-expand-btn')));
    // 4 bigger map
    const sh = await p.evaluate(() => { const e = document.querySelector('.ride-sheet'); const r = e.getBoundingClientRect(); const bar = document.querySelector('.ride-tabs').getBoundingClientRect(); return { top: r.top, bottom: r.bottom, barTop: bar.top, h: r.height }; });
    t(tag + 'sheet takes at most 60% of the screen (' + Math.round(sh.h / H * 100) + '%)', sh.h <= H * 0.6 + 1, JSON.stringify(sh));
    t(tag + 'sheet does not cover the tab bar', sh.bottom <= sh.barTop + 1, JSON.stringify(sh));
    // 5 frame colours
    const flat = await p.evaluate(() => { const o = {}; for (const [n, s] of [['sheet', '.ride-sheet'], ['pill', '.ride-header .ride-logo-wrap'], ['chip', '.ride-header .eta-chip'], ['lang', '.ride-header #etel-lang-btn'], ['menu', '.ride-header #r0-menu-btn']]) { const e = document.querySelector(s); if (e) { const c = getComputedStyle(e); o[n] = c.backgroundImage; } } return o; });
    for (const k in flat) t(tag + k + ' has no gradient', flat[k] === 'none', flat[k]);
    const small = await p.evaluate(() => [...document.querySelectorAll('.ride-header *, .ride-tabs *, #sos-fab')].filter(e => { if (!e.getClientRects().length) return false; const own = [...e.childNodes].some(n => n.nodeType === 3 && n.textContent.trim()); return own && parseFloat(getComputedStyle(e).fontSize) < 13; }).map(e => e.tagName + '.' + e.className + ' ' + getComputedStyle(e).fontSize));
    t(tag + 'nothing under 13px in the frame', small.length === 0, small.join(' | '));
    t(tag + 'no page error', errs.length === 0, errs.join(' | '));
    // 3b click every tab
    if (tabs && W === 390 && theme === 'light') {
      for (const n of ['hail', 'active', 'history', 'book']) {
        await p.click('.ride-tab[data-tab="' + n + '"]'); await p.waitForTimeout(250);
        const act = await p.evaluate(() => [...document.querySelectorAll('.ride-tab.active')].map(b => b.getAttribute('data-tab')).join());
        const vis = await p.evaluate((n) => { const v = document.getElementById('view-' + n); return !!v && getComputedStyle(v).display !== 'none'; }, n);
        t(tag + 'click ' + n + ': it becomes the active tab', act === n, act);
        t(tag + 'click ' + n + ': its view shows', vis);
        const bar = await R('.ride-tabs'); t(tag + 'click ' + n + ': tab bar stays at the bottom', !!bar && bar.bottom >= H - 1, JSON.stringify(bar));
      }
      // sheet fold button keeps working and never hides the tabs
      await p.click('#sheet-toggle-btn'); await p.waitForTimeout(500);
      const bar2 = await R('.ride-tabs'); t(tag + 'folding the sheet keeps the tab bar', !!bar2 && bar2.bottom >= H - 1);
      await p.click('#sheet-toggle-btn'); await p.waitForTimeout(500);
      // 6 offline
      await ctx.setOffline(true); await p.evaluate(() => window.dispatchEvent(new Event('offline'))); await p.waitForTimeout(500);
      const off = await p.evaluate(() => { const e = document.getElementById('r1-offline'); if (!e) return null; const r = e.getBoundingClientRect(); return { show: getComputedStyle(e).display !== 'none' && r.height > 0, text: e.textContent.trim(), fs: parseFloat(getComputedStyle(e).fontSize), role: e.getAttribute('role') }; });
      t(tag + 'offline: notice shows', !!off && off.show && off.text.length > 5 && off.fs >= 13 && off.role === 'status', JSON.stringify(off));
      await ctx.setOffline(false); await p.evaluate(() => window.dispatchEvent(new Event('online'))); await p.waitForTimeout(500);
      t(tag + 'back online: notice goes away', await p.evaluate(() => { const e = document.getElementById('r1-offline'); return !e || getComputedStyle(e).display === 'none'; }));
    }
    await ctx.close();
  }
  await b0.close(); srv.close();
  console.log(fails.length ? 'FAILED:\n' + fails.join('\n') : 'ok'); console.log('PASSED: ' + pass + ' FAILED: ' + fails.length); process.exit(fails.length ? 1 : 0);
})();
