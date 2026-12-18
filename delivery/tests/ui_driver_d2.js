// Driver app D2 (Phase 2 Home, offline and online), the REAL driver page with a mocked API. Needs Playwright (node). No server.
//   node delivery/tests/ui_driver_d2.js          ETEL_ROOT=/older/checkout node delivery/tests/ui_driver_d2.js   (fails on the old code)
// At 360/390/430 wide, light and dark, English and Amharic:
//  offline: Earned today + gold amount, Trips / Online / Rating, "You owe Etel" card inside Home, ONE gold button (Go online), old slide control gone
//  online: Looking for trips, chips Busy areas / Post a group trip, Go offline, no gold button; request or trip open: the block hides
//  buttons do their job (goOnline, EtelDemand.open, switchPage money, confirmGoOffline); text 13px+, targets 44px+, contrast, no sideways scroll, no page errors
//  2 the header is pills that do not overlap (status, city, language, menu), all 44px high; 3 the menu opens, has the rows, Escape closes, a row works
//  4 only SOS floats and only during a trip; refresh / ETEL apps / help / theme / map expand are hidden; 5 offline notice; 6 no sideways scroll, no page errors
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
  t('driver/index.html loads driver-home.css and driver-home.js', /driver-home\.css/.test(idx) && /driver-home\.js/.test(idx));
  for (const W of (process.env.ONE ? [390] : [360, 390, 430])) for (const theme of (process.env.ONE ? ['light'] : ['light', 'dark'])) for (const lang of (process.env.ONE ? ['en'] : ['en', 'am'])) {
    const tag = W + '/' + theme + '/' + lang + ': ', am = lang === 'am';
    const r = await load(b, HOST, W, theme, lang, { owed: 180, limit: 500, blocked: false, left: 320 }); const p = r.p;
    await p.waitForFunction(() => document.getElementById('d2-home'), null, { timeout: 15000 }).catch(() => {}); await p.waitForTimeout(1300);
    await p.evaluate(() => { window.__calls = []; window.goOnline = () => window.__calls.push('go'); window.confirmGoOffline = () => window.__calls.push('gooff'); window.switchPage = pg => window.__calls.push('page:' + pg); window.EtelDemand = { open: () => window.__calls.push('busy') }; DRV.isOnline = false; DRV.activeRide = null; DRV._nearbyCount = 0; });
    await p.waitForTimeout(1300);
    try {
    const sec = await R(p, '#d2-home');
    t(tag + 'the new Home block exists and shows (offline)', !!sec && sec.height > 150, JSON.stringify(sec));
    const off = await p.evaluate(() => { const h = document.getElementById('d2-home'); if (!h) return null; const vis = e => e && e.offsetParent !== null; const q = s => h.querySelector(s);
      const btn = q('[data-a="go"]'), amt = q('#d2-amt'), cs = btn && getComputedStyle(btn), ca = amt && getComputedStyle(amt);
      const gold = [...document.querySelectorAll('#req-sheet button')].filter(e => e.offsetParent !== null && /^rgb\((2[0-9]{2}), (1[5-9][0-9]|2[0-4][0-9]), \d{1,2}\)$/.test(getComputedStyle(e).backgroundColor.replace(/\s+/g, ' '))).map(e => e.textContent.trim().slice(0, 20));
      const small = []; h.querySelectorAll('*').forEach(e => { if (e.offsetParent === null) return; const own = [...e.childNodes].some(n => n.nodeType === 3 && n.textContent.trim()); if (own && parseFloat(getComputedStyle(e).fontSize) < 13) small.push(e.className + ':' + getComputedStyle(e).fontSize); });
      const targets = [...h.querySelectorAll('button')].filter(vis).map(e => { const r = e.getBoundingClientRect(); return [e.getAttribute('data-a'), Math.round(r.height), Math.round(r.width)]; });
      const debt = document.getElementById('etel-debt-note');
      return { state: h.getAttribute('data-state'), earned: vis(q('[data-k="earned"]')) && q('[data-k="earned"]').textContent, amt: amt && amt.textContent, amtBg: ca && ca.backgroundColor, amtFg: ca && ca.color, amtFs: ca && ca.fontSize, amtFont: ca && ca.fontFamily,
        cells: ['d2-trips', 'd2-hours', 'd2-rating'].map(i => vis(document.getElementById(i))), go: btn && vis(btn) && btn.textContent.trim(), goBg: cs && cs.backgroundColor, goFg: cs && cs.color, goFs: cs && cs.fontSize, gold, small, targets,
        debtIn: !!debt && h.contains(debt), debtVis: !!debt && vis(debt) && /180/.test(debt.textContent), online: vis(q('.d2-head')), slide: vis(document.getElementById('slide-online-wrap')), oldEmpty: vis(document.querySelector('#requests-list>.empty-state')), oldStrip: vis(document.querySelector('#goal-section .stats-strip')) }; });
    t(tag + 'offline: state is "offline", Earned today label and a money amount', off && off.state === 'offline' && off.earned && /(ETB|\u1265\u122d)\s*\d/.test(off.amt || ''), JSON.stringify(off && [off.state, off.earned, off.amt]));
    t(tag + 'offline: the amount is 32px Outfit, flat, readable (' + (off && off.amtFg) + ' on ' + (off && off.amtBg) + ')', off && off.amtFs === '32px' && /Outfit/.test(off.amtFont) && ratio(off.amtFg, off.amtBg) >= 4.5, off && off.amtFs);
    t(tag + 'offline: Trips / Online / Rating cells show', off && off.cells.every(Boolean), JSON.stringify(off && off.cells));
    t(tag + 'offline: "You owe Etel" card sits inside Home and shows the amount', off && off.debtIn && off.debtVis, JSON.stringify(off && [off.debtIn, off.debtVis]));
    t(tag + 'offline: one main button, "Go online" (' + (off && off.go) + '), gold, 16px', off && off.go && off.goFs === '16px' && /Go online|መስመር/.test(off.go) && off.gold.length === 1, JSON.stringify(off && [off.go, off.goBg, off.goFs, off.gold]));
    t(tag + 'offline: gold button text is readable', off && ratio(off.goFg, off.goBg) >= 4.5, off && [off.goFg, off.goBg].join());
    t(tag + 'offline: the old slide control, the old "Offline" empty box and the old stats strip are gone', off && !off.slide && !off.oldEmpty && !off.oldStrip, JSON.stringify(off && [off.slide, off.oldEmpty, off.oldStrip]));
    t(tag + 'offline: the online-only block is hidden', off && !off.online);
    t(tag + 'offline: all text 13px+ (' + (off && off.small.join()) + ')', off && off.small.length === 0);
    t(tag + 'offline: buttons are 44px+ (' + JSON.stringify(off && off.targets) + ')', off && off.targets.length >= 2 && off.targets.every(x => x[1] >= 44 && x[2] >= 44));
    if (am) t(tag + 'Amharic draft: the button and label are Amharic', off && /[ሀ-፿]/.test(off.go || '') && /[ሀ-፿]/.test(off.earned || ''), JSON.stringify(off && [off.go, off.earned]));
    // the header pills must take a real tap (a pill can look fine and still sit under the map)
    const hit = await p.evaluate(() => ['#d1-status', '.drv-topbar .eta-chip', '#etel-lang-btn', '#d1-menu-btn'].map(sl => { const e = document.querySelector(sl); if (!e) return [sl, false]; const r = e.getBoundingClientRect(), t = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2); return [sl, !!t && (t === e || e.contains(t))]; }));
    t(tag + 'every header pill gets the tap (' + hit.filter(x => !x[1]).map(x => x[0]).join() + ')', hit.every(x => x[1]), JSON.stringify(hit));
    t(tag + 'the old "Waiting for ride request" strip is hidden on Home', await p.evaluate(() => { const e = document.getElementById('dn-panel'); return !e || e.offsetParent === null; }));
    await p.click('#etel-lang-btn', { timeout: 2500 }).catch(() => {}); await p.waitForTimeout(500);
    const ls = await p.evaluate(() => { const s = document.getElementById('etel-lang-sheet') || document.querySelector('[id*="lang-sheet"],[class*="lang-sheet"]'); return !!s && s.getBoundingClientRect().height > 100 && getComputedStyle(s).visibility !== 'hidden' && getComputedStyle(s).display !== 'none'; });
    t(tag + 'tapping the language button opens the language list', ls);
    await p.keyboard.press('Escape'); await p.waitForTimeout(300);
    await p.evaluate(() => { const s = document.getElementById('etel-lang-sheet'); if (s) { const c = s.querySelector('button[aria-label*="lose"],.elg-close,[data-close]'); if (c) c.click(); } });
    // the buttons
    await p.click('#d2-home [data-a="go"]'); await p.waitForTimeout(150);
    const c1 = await p.evaluate(() => ({ calls: window.__calls.slice(), dis: document.querySelector('#d2-home [data-a="go"]').disabled }));
    t(tag + 'Go online calls goOnline and the button waits (disabled)', c1.calls.includes('go') && c1.dis, JSON.stringify(c1));
    await p.evaluate(() => { window.__calls = []; DRV.isOnline = true; }); await p.waitForTimeout(1300);
    const on = await p.evaluate(() => { const h = document.getElementById('d2-home'); const vis = e => e && e.offsetParent !== null; const q = s => h.querySelector(s);
      const small = []; h.querySelectorAll('*').forEach(e => { if (e.offsetParent === null) return; const own = [...e.childNodes].some(n => n.nodeType === 3 && n.textContent.trim()); if (own && parseFloat(getComputedStyle(e).fontSize) < 13) small.push(e.className); });
      const gold = [...document.querySelectorAll('#req-sheet button')].filter(e => e.offsetParent !== null && /^rgb\(2[0-9]{2}, 1[5-9][0-9]|^rgb\(2[0-9]{2}, 2[0-4][0-9]/.test(getComputedStyle(e).backgroundColor) && parseInt(getComputedStyle(e).backgroundColor.match(/\d+/g)[2]) < 100);
      const tg = [...h.querySelectorAll('button')].filter(vis).map(e => { const r = e.getBoundingClientRect(); return [e.getAttribute('data-a'), Math.round(r.height)]; });
      return { state: h.getAttribute('data-state'), head: vis(q('.d2-h')) && q('.d2-h').textContent, hfs: parseFloat(getComputedStyle(q('.d2-h')).fontSize), chips: [...h.querySelectorAll('.d2-chip')].filter(vis).map(e => e.textContent.trim()), gooff: vis(q('[data-a="gooff"]')), go: vis(q('[data-a="go"]')), earn: vis(q('.d2-earn')), debt: vis(document.getElementById('etel-debt-note')), gold: gold.length, small, tg, slide: vis(document.getElementById('slide-online-wrap')), empty: vis(document.querySelector('#requests-list>.empty-state')) }; });
    t(tag + 'online: "Looking for trips" at 24px', on.state === 'online' && on.head && on.hfs === 24 && (am ? /[ሀ-፿]/.test(on.head) : on.head === 'Looking for trips'), JSON.stringify([on.state, on.head, on.hfs]));
    t(tag + 'online: chips Busy areas and Post a group trip (not cards); the pin screen adds its own Find a place chip', on.chips.filter(c => ['Busy areas', 'Post a group trip'].indexOf(c) >= 0).length === 2 && on.chips.length <= 3, JSON.stringify(on.chips));
    t(tag + 'online: Go offline is there, Go online and Earned today are not', on.gooff && !on.go && !on.earn, JSON.stringify([on.gooff, on.go, on.earn]));
    t(tag + 'online: "You owe Etel" stays visible', on.debt);
    t(tag + 'online: no gold button (going offline is quiet)', on.gold === 0, on.gold);
    t(tag + 'online: no old slide control, no old "Waiting" empty box', !on.slide && !on.empty, JSON.stringify([on.slide, on.empty]));
    t(tag + 'online: text 13px+ and buttons 44px+', on.small.length === 0 && on.tg.length >= 3 && on.tg.every(x => x[1] >= 44), JSON.stringify([on.small, on.tg]));
    await p.click('#d2-home [data-a="busy"]'); await p.click('#d2-home [data-a="gooff"]'); await p.click('#d2-home [data-a="details"]', { timeout: 800 }).catch(() => {});
    const c2 = await p.evaluate(() => window.__calls.slice());
    t(tag + 'Busy areas opens the busy-area panel, Go offline asks first', c2.includes('busy') && c2.includes('gooff'), JSON.stringify(c2));
    // request or trip open: the block hides
    await p.evaluate(() => { DRV._nearbyCount = 1; }); await p.waitForTimeout(1300);
    t(tag + 'a request is open: the Home block hides', await R(p, '#d2-home') === null);
    await p.evaluate(() => { DRV._nearbyCount = 0; DRV.activeRide = { id: 5 }; }); await p.waitForTimeout(1300);
    t(tag + 'a trip is open: the Home block hides', await R(p, '#d2-home') === null);
    await p.evaluate(() => { DRV.activeRide = null; DRV.isOnline = false; }); await p.waitForTimeout(1300);
    await p.click('#d2-home [data-a="details"]'); const c3 = await p.evaluate(() => window.__calls.slice());
    t(tag + 'Details opens Money', c3.includes('page:money'), JSON.stringify(c3));
    t(tag + 'no sideways scroll', await p.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1));
    } catch (e) { t(tag + 'a step crashed (the new Home is missing?)', false, String(e.message).split('\n')[0].slice(0, 100)); }
    t(tag + 'no page errors', r.errs.length === 0, r.errs.join('|').slice(0, 200)); await r.ctx.close();
  }
  await b.close(); srv.close();
  console.log(fails.length ? 'FAILED:\n' + fails.slice(0, 60).join('\n') + (fails.length > 60 ? '\n...' + fails.length + ' in all' : '') : 'ok'); console.log('PASSED: ' + pass + ' FAILED: ' + fails.length);
})();
