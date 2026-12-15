// Driver app D1 (Phase 2 frame), the REAL driver page with a mocked API. Needs Playwright (node). No server.
//   node delivery/tests/ui_driver_d1.js          ETEL_ROOT=/older/checkout node delivery/tests/ui_driver_d1.js   (fails on the old code)
// At 360/390/430 wide, light and dark, English and Amharic:
//  1 tabs Home / Offers / Money / Chats / Profile (no "Pull"), fixed at the bottom, 44px+, text 13px+, the active tab is blue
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
(async () => {
  await new Promise(r => srv.listen(0, r)); const HOST = 'http://127.0.0.1:' + srv.address().port; const b = await chromium.launch();
  const idx = fs.readFileSync(path.join(D, 'delivery/driver/index.html'), 'utf8');
  t('driver/index.html loads driver-frame.css and driver-frame.js', /driver-frame\.css/.test(idx) && /driver-frame\.js/.test(idx));
  for (const W of (process.env.ONE ? [390] : [360, 390, 430])) for (const theme of (process.env.ONE ? ['light'] : ['light', 'dark'])) for (const lang of (process.env.ONE ? ['en'] : ['en', 'am'])) {
    const tag = W + '/' + theme + '/' + lang + ': ', am = lang === 'am';
    const r = await load(b, HOST, W, theme, lang, { owed: 180, limit: 500, blocked: false, left: 320 }); const p = r.p;
    await p.waitForFunction(() => document.querySelectorAll('.driver-bottom-nav .nav-tab').length >= 5, null, { timeout: 15000 }).catch(() => {}); await p.waitForTimeout(800);
    // 1 tabs
    const tabs = await p.evaluate(() => [...document.querySelectorAll('.driver-bottom-nav .nav-tab')].map(e => { const r = e.getBoundingClientRect(), cs = getComputedStyle(e), l = e.querySelector('.nl'); return { page: e.dataset.page, text: (l ? l.textContent : e.textContent).trim(), h: r.height, w: r.width, top: r.top, fs: l ? parseFloat(getComputedStyle(l).fontSize) : 0, lcolor: l ? getComputedStyle(l).color : '', svg: !!e.querySelector('svg use'), active: e.classList.contains('active'), color: cs.color }; }));
    t(tag + 'five tabs in the order Home / Offers / Money / Chats / Profile', tabs.map(x => x.page).join() === 'requests,pull,money,chats,profile', tabs.map(x => x.page).join());
    if (!am) t(tag + 'tab names (no "Pull")', tabs.map(x => x.text).join() === 'Home,Offers,Money,Chats,Profile', tabs.map(x => x.text).join());
    else t(tag + 'Amharic tab names (draft) are not English', tabs.every(x => /[\u1200-\u137f]/.test(x.text)), tabs.map(x => x.text).join());
    t(tag + 'tabs: 44px+ high, 13px+ text, line icons', tabs.every(x => x.h >= 44 && x.fs >= 13 && x.svg), JSON.stringify(tabs.map(x => [x.h, x.fs, x.svg])));
    const nav = await R(p, '.driver-bottom-nav');
    t(tag + 'tab bar is fixed to the bottom of the screen', nav && Math.abs(nav.bottom - 800) < 1, JSON.stringify(nav));
    const act = tabs.find(x => x.active); const m = act && act.lcolor.match(/\d+/g).map(Number);
    t(tag + 'the active tab is blue, not gold (' + (act && act.lcolor) + ')', m && m[2] > m[0] + 40, act && act.lcolor);
    // 2 header pills
    const pills = { status: await R(p, '#d1-status'), city: await R(p, '.drv-topbar .eta-chip'), lang: await R(p, '.drv-topbar #etel-lang-btn'), menu: await R(p, '#d1-menu-btn') };
    t(tag + 'header pills exist (status, language, menu)', !!(pills.status && pills.lang && pills.menu), Object.keys(pills).filter(k => !pills[k]).join());
    const names = Object.keys(pills).filter(k => pills[k]); let ov = [];
    for (let i = 0; i < names.length; i++) for (let j = i + 1; j < names.length; j++) if (inter(pills[names[i]], pills[names[j]])) ov.push(names[i] + '/' + names[j]);
    t(tag + 'header pills do not overlap (' + ov.join() + ')', ov.length === 0);
    t(tag + 'header pills are 44px high', names.every(k => Math.abs(pills[k].height - 44) < 1.5), JSON.stringify(names.map(k => [k, pills[k].height])));
    t(tag + 'header pills stay inside the screen', names.every(k => pills[k].left >= 0 && pills[k].right <= W + 0.5), JSON.stringify(names.map(k => [k, pills[k].left, pills[k].right])));
    const st = await p.evaluate(() => { const e = document.getElementById('status-text'); const l = [...document.querySelectorAll('.drv-topbar #etel-lang-btn, .drv-topbar #drv-lang-btn')].filter(b => b.getBoundingClientRect().width > 0).length; return { w: e ? e.scrollWidth : 0, c: e ? e.clientWidth : 0, text: e ? e.textContent.trim() : '', langs: l }; });
    t(tag + 'the status word is not cut ("' + st.text + '" ' + st.w + '/' + st.c + ')', st.text.length > 2 && st.w <= st.c + 1, JSON.stringify(st));
    t(tag + 'one language button, not two', st.langs === 1, st.langs);
    // 4 floating things
    const fl = await p.evaluate(() => [...document.querySelectorAll('body *')].filter(e => { const s = getComputedStyle(e), r = e.getBoundingClientRect(); return (s.position === 'fixed') && s.display !== 'none' && s.visibility !== 'hidden' && r.width > 0 && r.height > 0 && r.width < 200 && !e.closest('.drv-topbar') && !e.closest('.driver-bottom-nav') && !e.closest('#d1-menu') && !/scrim|toast|offline|d1-/.test(e.id + e.className); }).map(e => e.id || e.className.toString().slice(0, 30)));
    t(tag + 'nothing floats over the map when idle (found: ' + fl.join(',') + ')', fl.length === 0, fl.join());
    for (const id of ['etel-refresh-btn', 'etel-apps-btn', 'etel-help-fab', 'drv-map-expand-btn', 'theme-toggle-btn']) t(tag + id + ' is hidden', await R(p, '#' + id) === null);
    t(tag + 'SOS is hidden when there is no trip', await R(p, '#sos-fab') === null);
    try {
    // 3 menu
    await p.click('#d1-menu-btn'); await p.waitForTimeout(250);
    const mn = await p.evaluate(() => { const m = document.getElementById('d1-menu'); if (!m) return null; const rows = [...m.querySelectorAll('.d1-row')].filter(b => b.offsetParent !== null); return { open: m.classList.contains('open'), rows: rows.map(b => b.textContent.trim()), minH: Math.min(...rows.map(b => b.getBoundingClientRect().height)), fs: Math.min(...rows.map(b => parseFloat(getComputedStyle(b).fontSize))), dialog: m.getAttribute('role'), focus: document.activeElement && document.activeElement.id }; });
    t(tag + 'the menu opens as a dialog with the rows (refresh, apps, theme, map, help, exit)', mn && mn.open && mn.dialog === 'dialog' && mn.rows.length >= 6, JSON.stringify(mn));
    t(tag + 'menu rows are 44px+ and 16px', mn && mn.minH >= 44 && mn.fs >= 16, JSON.stringify(mn));
    t(tag + 'focus moves into the menu', mn && /^d1-/.test(mn.focus || ''), mn && mn.focus);
    await p.keyboard.press('Escape'); await p.waitForTimeout(200);
    t(tag + 'Escape closes the menu and focus returns to the menu button', await p.evaluate(() => !document.getElementById('d1-menu').classList.contains('open') && document.activeElement && document.activeElement.id === 'd1-menu-btn'));
    const light0 = await p.evaluate(() => document.body.classList.contains('light-mode'));
    await p.click('#d1-menu-btn'); await p.waitForTimeout(150); await p.click('#d1-theme'); await p.waitForTimeout(400);
    t(tag + 'the "Dark or light" row switches the screen', await p.evaluate(() => document.body.classList.contains('light-mode')) !== light0);
    t(tag + 'the menu closes after a row', await p.evaluate(() => !document.getElementById('d1-menu').classList.contains('open')));
    await p.evaluate(l => document.body.classList.toggle('light-mode', l), light0);
    } catch (e) { t(tag + 'menu steps ran (' + e.message.split('\n')[0].slice(0, 80) + ')', false); }
    // SOS during a trip
    await p.evaluate(() => { window.DRV = window.DRV || {}; DRV.activeRide = { id: 5 }; }); await p.waitForTimeout(1300);
    const sos = await R(p, '#sos-fab');
    t(tag + 'SOS shows during a trip, 44px high, below the header', sos && sos.height >= 44 && sos.top >= (pills.status ? pills.status.bottom : 50), JSON.stringify(sos));
    t(tag + 'SOS does not cover a header pill', sos && names.every(k => !inter(sos, pills[k])));
    await p.evaluate(() => { DRV.activeRide = null; }); await p.waitForTimeout(1300);
    t(tag + 'SOS hides again when the trip ends', await R(p, '#sos-fab') === null);
    // 5 offline notice
    await r.ctx.setOffline(true); await p.evaluate(() => window.dispatchEvent(new Event('offline'))); await p.waitForTimeout(200);
    const off = await p.evaluate(() => { const e = document.getElementById('d1-offline'); return e && { show: getComputedStyle(e).display !== 'none', role: e.getAttribute('role'), fs: parseFloat(getComputedStyle(e).fontSize), text: e.textContent }; });
    t(tag + 'offline: a notice (role=status, 13px+) shows', off && off.show && off.role === 'status' && off.fs >= 13 && off.text.length > 10, JSON.stringify(off));
    await r.ctx.setOffline(false); await p.evaluate(() => window.dispatchEvent(new Event('online'))); await p.waitForTimeout(200);
    t(tag + 'online again: the notice goes', await p.evaluate(() => { const e = document.getElementById('d1-offline'); return !!e && getComputedStyle(e).display === 'none'; }));
    // 6 scroll, errors, slide button not under the tab bar
    t(tag + 'no sideways scroll', await p.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1));
    const sl = await R(p, '#slide-online-wrap');
    t(tag + 'the "slide to go online" control is above the tab bar', !sl || sl.bottom <= nav.top + 1, JSON.stringify([sl, nav && nav.top]));
    t(tag + 'no page errors', r.errs.length === 0, r.errs.join('|').slice(0, 200)); await r.ctx.close();
  }
  await b.close(); srv.close();
  console.log(fails.length ? 'FAILED:\n' + fails.slice(0, 60).join('\n') + (fails.length > 60 ? '\n...' + fails.length + ' in all' : '') : 'ok'); console.log('PASSED: ' + pass + ' FAILED: ' + fails.length); process.exit(fails.length ? 1 : 0);
})();
