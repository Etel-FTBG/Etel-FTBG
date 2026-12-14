// Ride app R9 (Menu and account; approved picture 14). Needs Playwright (node).   node delivery/tests/ui_ride_r9.js
// ETEL_ROOT=/path/to/older/checkout node delivery/tests/ui_ride_r9.js   runs it against another copy (shows the test fails on old code).







const { chromium } = require('playwright'); const http = require('http'), fs = require('fs'), path = require('path');
let pass = 0; const fails = []; const t = (n, c, x) => { if (c) pass++; else fails.push(n + (x ? ' -> ' + x : '')); };
const ROOT = process.env.ETEL_ROOT || path.join(__dirname, '..', '..');
const MIME = { '.html': 'text/html', '.js': 'application/javascript', '.css': 'text/css', '.json': 'application/json', '.png': 'image/png', '.svg': 'image/svg+xml', '.webp': 'image/webp', '.woff2': 'font/woff2' };
const srv = http.createServer((q, r) => { const p = path.join(ROOT, decodeURIComponent(q.url.split('?')[0])); if (!p.startsWith(ROOT) || !fs.existsSync(p) || fs.statSync(p).isDirectory()) { r.statusCode = 404; return r.end(); } r.setHeader('Content-Type', MIME[path.extname(p)] || 'application/octet-stream'); r.end(fs.readFileSync(p)); });
const AREA = { id: 1, code: 'hawassa', name: 'Hawassa', name_am: 'ሀዋሳ', lat: 7.0621, lng: 38.4763, radius_km: 50 };
const J = d => ({ contentType: 'application/json', body: JSON.stringify({ success: true, data: d }) });
const ENV = d => ({ status: d.status, contentType: 'application/json', body: JSON.stringify(d.body) });
async function open(b0, W, H, theme, lang, M) {
  M = M || {}; M.reqs = []; M.active = M.active || null;
  const ctx = await b0.newContext({ viewport: { width: W, height: H }, serviceWorkers: 'block', geolocation: M.noGeo ? undefined : { latitude: 7.0621, longitude: 38.4763 }, permissions: M.noGeo ? [] : ['geolocation'] });
  await ctx.addInitScript(([lg, th, o]) => {
    localStorage.setItem('etel_lang', lg); localStorage.setItem('etel_ride_welcome_v1', '1'); localStorage.setItem('etel_token', 'tok'); localStorage.setItem('etel_theme', th);
    localStorage.setItem('etel_user', JSON.stringify({ id: 1, role: 'customer', name: 'Dawit K', phone: '+251911000218' }));
    window.__tabs = [];
    if (o.cam) {   // a fake camera: a real canvas stream whose tracks count stop(), and a fake QR reader
      const cv = document.createElement('canvas'); cv.width = 320; cv.height = 240; const cx = cv.getContext('2d'); setInterval(() => { cx.fillStyle = '#' + Math.floor(Math.random() * 0xffffff).toString(16).padStart(6, '0'); cx.fillRect(0, 0, 320, 240); }, 50);
      navigator.mediaDevices.getUserMedia = async () => { const s = cv.captureStream(15); s.getTracks().forEach(tr => { const st = tr.stop.bind(tr); tr.stop = () => { window.__stops++; st(); }; }); return s; };
      window.BarcodeDetector = class { constructor() {} async detect() { return window.__qr ? [{ rawValue: window.__qr }] : []; } };
    }
    if (o.camDenied) { navigator.mediaDevices.getUserMedia = () => Promise.reject(new DOMException('no', 'NotAllowedError')); }
    if (o.noCam) { try { Object.defineProperty(navigator, 'mediaDevices', { value: undefined, configurable: true }); } catch (e) { /* ok */ } }
  }, [lang, theme, M]);
  const p = await ctx.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.route(/fonts\.googleapis|fonts\.gstatic|maps\.googleapis|maps\.gstatic/, r => r.abort());
  await p.route('**/api/**', async r => {
    let body = {}; try { body = JSON.parse(r.request().postData() || '{}'); } catch (e) { /* get */ }
    const u = new URL(r.request().url()); const ga = u.searchParams.get('action') || body.action;
    if (ga === 'get_service_areas') return r.fulfill(J({ enforced: true, areas: [AREA], current: AREA }));
    if (ga === 'my_active_ride') return r.fulfill(J(M.active));
    if (ga === 'ride_status') return r.fulfill(J(null));
    if (ga === 'passenger_get_ride_history') return r.fulfill(J({ rides: [{ id: 1, status: 'completed', fare: 120 }, { id: 2, status: 'completed', fare: 80 }], stats: { total_rides: 12, total_spent: 1540, rating: 4.8 } }));
    return r.fulfill(J({}));
  });
  await p.goto('http://127.0.0.1:' + srv.address().port + '/delivery/ride/index.html' + (M.q || ''), { waitUntil: 'load' }); await p.waitForTimeout(3000);
  await p.evaluate((th) => { document.documentElement.setAttribute('data-etel-theme', th); }, theme);
  await p.evaluate(() => { const st = window.switchRideTab; window.switchRideTab = function (n) { window.__tabs.push(n); return st.apply(this, arguments); }; window.setManualKm = function (n) { window.__km.push(n); }; });
  await p.evaluate(() => { window.__clicks = []; document.addEventListener('click', e => { const r = e.target.closest && e.target.closest('.mp-row,.mp-logout'); if (r) window.__clicks.push(r.id || r.getAttribute('onclick') || r.className); }, true); window.closeMyProfile = (function (c) { return function () { window.__closed = (window.__closed || 0) + 1; return c.apply(this, arguments); }; })(window.closeMyProfile); });
  if (!M.noOpen) await p.evaluate(() => { openMyProfile(); });
  await p.waitForTimeout(1200);
  return { ctx, p, errs };
}
// helpers that run in the page
const PAGE = () => {
  window.__t = {
    rect(sel) { const e = typeof sel === 'string' ? document.querySelector(sel) : sel; if (!e) return null; const r = e.getBoundingClientRect(); const cs = getComputedStyle(e); if (cs.display === 'none' || cs.visibility === 'hidden' || !e.getClientRects().length) return null; return { left: r.left, right: r.right, top: r.top, bottom: r.bottom, width: r.width, height: r.height }; },
    parse(s) { const m = String(s).match(/rgba?\(([^)]+)\)/); if (!m) return { r: 255, g: 255, b: 255, a: 0 }; const a = m[1].split(/[ ,\/]+/).filter(Boolean).map(Number); return { r: a[0], g: a[1], b: a[2], a: a.length > 3 ? a[3] : 1 }; },
    bg(el) { const L = []; for (let e = el; e; e = e.parentElement) { const c = this.parse(getComputedStyle(e).backgroundColor); if (c.a > 0) { L.push(c); if (c.a >= 1) break; } } let base = { r: 255, g: 255, b: 255 }; for (let i = L.length - 1; i >= 0; i--) { const c = L[i]; base = { r: c.r * c.a + base.r * (1 - c.a), g: c.g * c.a + base.g * (1 - c.a), b: c.b * c.a + base.b * (1 - c.a) }; } return base; },
    fg(el) { const cs = getComputedStyle(el); const f = cs.webkitTextFillColor; const c = this.parse(f && f !== '' ? f : cs.color); const b = this.bg(el); return { r: c.r * c.a + b.r * (1 - c.a), g: c.g * c.a + b.g * (1 - c.a), b: c.b * c.a + b.b * (1 - c.a) }; },
    lum(c) { const f = v => { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); }; return 0.2126 * f(c.r) + 0.7152 * f(c.g) + 0.0722 * f(c.b); },
    contrast(el) { const a = this.lum(this.fg(el)), b = this.lum(this.bg(el)); return (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05); },
    txt(sel) { const e = document.querySelector(sel); return e ? e.textContent.replace(/\s+/g, ' ').trim() : null; },
    smallText(root) { const bad = []; root.querySelectorAll('*').forEach(e => { if (!e.getClientRects().length) return; const cs = getComputedStyle(e); if (cs.display === 'none' || cs.visibility === 'hidden') return; const own = [...e.childNodes].some(n => n.nodeType === 3 && n.textContent.trim()); if (own && parseFloat(cs.fontSize) < 12.99) bad.push(e.tagName + '.' + (e.className && e.className.baseVal === undefined ? e.className : '') + ':' + cs.fontSize + ':' + e.textContent.trim().slice(0, 20)); }); return bad; },
    smallTargets(root) { const bad = []; root.querySelectorAll('button,input,a[href],[role=radio],[role=button]').forEach(e => { const r = e.getBoundingClientRect(); const cs = getComputedStyle(e); if (!e.getClientRects().length || cs.display === 'none' || cs.visibility === 'hidden' || e.type === 'hidden') return; if (r.height < 43.5 || r.width < 43.5) bad.push((e.id || e.className || e.tagName) + ':' + Math.round(r.width) + 'x' + Math.round(r.height)); }); return bad; }
  };
};


(async () => {
  await new Promise(r => srv.listen(0, r)); const b0 = await chromium.launch();
  for (const [W, H] of [[360, 740], [390, 844], [430, 932]]) for (const theme of ['light', 'dark']) for (const lang of ['en', 'am']) {
    const tag = W + '/' + theme + '/' + lang + ': '; const am = lang === 'am';
    const mk = async (M) => { const c = await open(b0, W, H, theme, lang, M); await c.p.evaluate(PAGE); return c; };
    const TX = (p, sel) => p.evaluate(s => window.__t.txt(s), sel);
    const V = (p, sel) => p.evaluate(s => { const e = document.querySelector(s); return !!e && e.getClientRects().length > 0 && getComputedStyle(e).display !== 'none'; }, sel);
    const X = (en, a) => am ? a : en;
    { const { ctx, p, errs } = await mk({});
      t(tag + 'screen: html[data-r9] set and the new menu shows', (await p.evaluate(() => document.documentElement.getAttribute('data-r9'))) === '1' && await V(p, '#r9'));
      t(tag + 'screen: old cover, stats and rows are hidden', !(await V(p, '.mp-cover')) && !(await V(p, '.mp-stats')) && !(await V(p, '.mp-section')));
      t(tag + 'screen: title', (await TX(p, '.r9-h')) === X('Menu and account', 'ምናሌና መለያ'));
      t(tag + 'screen: avatar initials, name and masked phone', (await TX(p, '.r9-av')) === 'DK' && (await TX(p, '.r9-nm')) === 'Dawit K' && (await TX(p, '.r9-ph')) === '0911 ··· 218', await TX(p, '.r9-me'));
      t(tag + 'screen: ETEL Pay line with an Open wallet link, no invented balance', (await TX(p, '.r9-pl')) === X('ETEL Pay', 'ኢቴል ክፍያ') && (await TX(p, '.r9-wb')) === X('Open wallet', 'ቦርሳውን ክፈት') && !/ETB\s*\d/.test(await TX(p, '.r9-pay')));
      const ids = await p.evaluate(() => [...document.querySelectorAll('#r9 .r9-list:not(.r9-more) .r9-row')].map(e => e.getAttribute('data-r9')).join());
      t(tag + 'screen: rows Saved places, Safety, Invite, Settings, Help, More (Promo only when the app has built it)', /^places,safety,(promo,)?invite,settings,help,more$/.test(ids), ids);
      t(tag + 'screen: Saved places row label', (await p.evaluate(() => document.querySelector('[data-r9="places"] .r9-rl').textContent)) === X('Saved places', 'የተቀመጡ ቦታዎች'));
      t(tag + 'screen: the menu fills the screen above the tab bar', await p.evaluate(() => { const r = document.getElementById('my-profile-modal').getBoundingClientRect(), tb = document.querySelector('.ride-tabs').getBoundingClientRect(); return r.left <= 1 && r.width >= window.innerWidth - 2 && r.bottom <= tb.top + 2; }));
      const g = await p.evaluate(() => { const root = document.getElementById('r9'); return [window.__t.smallText(root), window.__t.smallTargets(root), document.documentElement.scrollWidth > window.innerWidth + 1, [...root.querySelectorAll('.r9-nm,.r9-ph,.r9-rl,.r9-rs,.r9-h,.r9-pl,.r9-ps')].filter(e => window.__t.contrast(e) < 4.5).map(e => e.className)]; });
      t(tag + 'sizes: no text under 13px', g[0].length === 0, JSON.stringify(g[0])); t(tag + 'sizes: buttons 44px+', g[1].length === 0, JSON.stringify(g[1]));
      t(tag + 'sizes: no sideways scroll', !g[2]); t(tag + 'colours: text contrast 4.5:1', g[3].length === 0, JSON.stringify(g[3]));
      t(tag + 'no emoji', !/[\u{1F300}-\u{1FAFF}☀-➿]/u.test(await p.evaluate(() => document.getElementById('r9').textContent)));
      if (process.env.SHOTS) await p.screenshot({ path: process.env.SHOTS + '/m_' + W + '_' + theme + '_' + lang + '.png' });
      // buttons press the OLD rows
      await p.click('[data-r9="places"]'); await p.waitForTimeout(200);
      t(tag + 'click: Saved places presses the old Saved addresses row', (await p.evaluate(() => window.__clicks.join('|'))).includes('openRideAddresses'));
      await p.evaluate(() => { openMyProfile(); }); await p.waitForTimeout(900);
      await p.evaluate(() => document.querySelector('[data-r9="settings"]').click()); await p.waitForTimeout(200);
      t(tag + 'click: Settings presses the old Settings row', (await p.evaluate(() => window.__clicks.join('|'))).includes('openRideSettings'));
      await p.evaluate(() => { openMyProfile(); }); await p.waitForTimeout(900);
      t(tag + 'click: Invite presses the old Referral row', await (async () => { await p.evaluate(() => document.querySelector('[data-r9="invite"]').click()); return (await p.evaluate(() => window.__clicks.join('|'))).includes('openRideReferral'); })());
      await p.evaluate(() => { openMyProfile(); }); await p.waitForTimeout(900);
      t(tag + 'more: starts closed', !(await V(p, '.r9-more')));
      await p.evaluate(() => document.querySelector('[data-r9="more"]').click()); await p.waitForTimeout(300);
      const more = await p.evaluate(() => [document.querySelector('[data-r9="more"]').getAttribute('aria-expanded'), [...document.querySelectorAll('.r9-more .r9-rl')].map(e => e.textContent)]);
      t(tag + 'more: opens, lists every other old row (History, Favorite routes, Messages, Display size, Become a driver ...)', more[0] === 'true' && more[1].length >= 8, JSON.stringify(more));
      await p.evaluate(() => { openMyProfile(); }); await p.waitForTimeout(900); await p.evaluate(() => { const m = document.querySelector('[data-r9="more"]'); if (m.getAttribute('aria-expanded') !== 'true') m.click(); }); await p.waitForTimeout(300);
      const o0 = await p.evaluate(() => document.querySelector('.r9-more .r9-row').getAttribute('data-r9'));
      await p.evaluate(() => document.querySelector('.r9-more .r9-row').click()); await p.waitForTimeout(200);
      t(tag + 'more: a More row presses its old row', (await p.evaluate(() => window.__clicks.length)) >= 4, o0);
      await p.evaluate(() => { openMyProfile(); }); await p.waitForTimeout(900);
      t(tag + 'logout: Log out presses the old Log out button', await (async () => { await p.evaluate(() => { window.doLogout = function () { window.__lo = 1; }; document.querySelector('.r9-out').click(); }); return !!(await p.evaluate(() => window.__lo)); })());
      t(tag + 'no page errors', errs.length === 0, errs.slice(0, 2).join(' | ')); await ctx.close(); }
    { const { ctx, p } = await mk({});
      await p.click('.r9-back'); await p.waitForTimeout(500);
      t(tag + 'close: the back button closes the menu and data-r9 goes away', !(await p.evaluate(() => document.documentElement.getAttribute('data-r9'))) && !(await V(p, '#r9')) && (await p.evaluate(() => window.__closed)) >= 1);
      await p.evaluate(() => openMyProfile()); await p.waitForTimeout(500);
      t(tag + 'reopen: it shows again', (await p.evaluate(() => document.documentElement.getAttribute('data-r9'))) === '1');
      await p.keyboard.press('Escape'); await p.waitForTimeout(400);
      t(tag + 'close: Escape closes it', !(await p.evaluate(() => document.documentElement.getAttribute('data-r9'))));
      await p.evaluate(() => openMyProfile()); await p.waitForTimeout(500);
      await p.evaluate(() => document.querySelectorAll('.ride-tab')[1].click()); await p.waitForTimeout(400);
      t(tag + 'close: a tab press closes the menu', !(await p.evaluate(() => document.documentElement.getAttribute('data-r9'))));
      await ctx.close(); }
    { const { ctx, p, errs } = await mk({ noOpen: true });
      t(tag + 'none: nothing of R9 shows while the menu is closed', !(await p.evaluate(() => document.documentElement.getAttribute('data-r9'))) && !(await V(p, '#r9')));
      await ctx.setOffline(true); await p.evaluate(() => openMyProfile()); await p.waitForTimeout(1000);
      t(tag + 'offline: a short note shows and the rows stay', (await V(p, '.r9-off')) && (await V(p, '[data-r9="places"]')));
      t(tag + 'none: no page errors', errs.length === 0, errs.slice(0, 2).join(' | ')); await ctx.close(); }
  }
  await b0.close(); srv.close();
  if (fails.length) { console.log('ui_ride_r9: ' + pass + ' checks passed, ' + fails.length + ' FAILED:'); fails.slice(0, 40).forEach(f => console.log('  ' + f.slice(0, 300))); process.exit(1); }
  console.log('ui_ride_r9: ' + pass + ' checks passed');
})();
