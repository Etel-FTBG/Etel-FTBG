// G1b: sign-in card on a WIDE screen (laptop, tablet): delivery/login.html in a real browser (Playwright, run by hand; NOT in CI).
// Found on the live site: at 821px and wider the card stuck to the left and the right side was empty. It must stay in the middle.
//   NODE_PATH=/opt/node22/lib/node_modules SHOTS=/some/dir node delivery/tests/ui_signin_g1b.js
const { chromium } = require('playwright'); const http = require('http'); const fs = require('fs'); const path = require('path');
let pass = 0; const fails = []; const t = (n, c, x) => { if (c) pass++; else fails.push(n + (x ? ' -> ' + x : '')); };
const ROOT = path.join(__dirname, '..', '..'); const SHOTS = process.env.SHOTS || ''; if (SHOTS) fs.mkdirSync(SHOTS, { recursive: true });
const MIME = { '.html': 'text/html', '.js': 'application/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.webp': 'image/webp', '.woff2': 'font/woff2' };
const srv = http.createServer((q, r) => { const u = decodeURIComponent(q.url.split('?')[0]).replace(/\.\./g, ''); fs.readFile(path.join(ROOT, u), (e, d) => { if (e) { r.statusCode = 404; r.end(); } else { r.setHeader('Content-Type', MIME[path.extname(u)] || 'application/octet-stream'); r.end(d); } }); });
(async () => {
  await new Promise(res => srv.listen(0, '127.0.0.1', res)); const HOST = 'http://127.0.0.1:' + srv.address().port; const b = await chromium.launch();
  for (const [vw, vh] of [[820, 1000], [821, 800], [1024, 768], [1366, 650], [1920, 1080]]) for (const scheme of ['light', 'dark']) {
    const tag = vw + 'x' + vh + ' ' + scheme + ': ';
    const ctx = await b.newContext({ viewport: { width: vw, height: vh }, serviceWorkers: 'block', colorScheme: scheme }); ctx.setDefaultTimeout(4000);
    const p = await ctx.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message));
    await p.route(/maps\.googleapis|cdnjs|jsdelivr/, r => r.abort()); await p.route(/\.php/, r => r.fulfill({ contentType: 'application/json', body: '{"success":true,"data":{}}' }));
    await p.goto(HOST + '/delivery/login.html', { waitUntil: 'load' }); await p.waitForTimeout(900);
    const g = await p.evaluate(() => { const rect = s => { const e = document.querySelector(s); if (!e) return null; const r = e.getBoundingClientRect(); return { l: r.left, r: r.right, w: r.width, t: r.top, b: r.bottom }; }; return { top: rect('.si-top'), sheet: rect('.si-sheet'), btn: rect('#del-etelid-btn'), vw: window.innerWidth, sw: document.documentElement.scrollWidth }; });
    const midGap = g.top ? Math.abs(g.top.l - (g.vw - g.top.r)) : 999;
    t(tag + 'the navy top is in the middle (left gap = right gap)', g.top && midGap <= 2, JSON.stringify(g.top));
    t(tag + 'the card is in the middle too', g.sheet && Math.abs(g.sheet.l - (g.vw - g.sheet.r)) <= 2, JSON.stringify(g.sheet));
    t(tag + 'the card is at most 480px wide and the same width as the top', g.sheet && g.sheet.w <= 481 && g.top && Math.abs(g.sheet.w - g.top.w) <= 1, JSON.stringify([g.sheet && g.sheet.w, g.top && g.top.w]));
    t(tag + 'the main button is inside the card', g.btn && g.sheet && g.btn.l >= g.sheet.l && g.btn.r <= g.sheet.r);
    t(tag + 'no sideways scroll', g.sw <= g.vw + 1);
    t(tag + 'the page background is navy on both sides', await p.evaluate(() => { const c = e => getComputedStyle(e).backgroundColor; return c(document.querySelector('.del-auth-page')) === 'rgb(6, 18, 48)' && c(document.body) === 'rgb(6, 18, 48)'; }));
    t(tag + 'the main button is still gold and the only gold button', await p.evaluate(() => Array.from(document.querySelectorAll('button, a')).filter(e => { const r = e.getBoundingClientRect(); return r.width > 0 && r.height > 0 && getComputedStyle(e).backgroundColor === 'rgb(246, 194, 43)'; }).map(e => e.id).join() === 'del-etelid-btn'));
    t(tag + 'the page scrolls to the Help link (it can be reached)', await p.evaluate(() => { const h = document.getElementById('del-help-link'); h.scrollIntoView(); const r = h.getBoundingClientRect(); return r.top >= 0 && r.bottom <= window.innerHeight; }));
    t(tag + 'no page errors', errs.length === 0, errs.join('|'));
    if (SHOTS && vw === 1366) await p.screenshot({ path: path.join(SHOTS, 'wide-' + scheme + '.png') });
    await ctx.close();
  }
  // the staff sign-in page keeps its own desktop layout (side panel + card): G1b must not touch it
  { const ctx = await b.newContext({ viewport: { width: 1280, height: 800 }, serviceWorkers: 'block' }); const p = await ctx.newPage();
    await p.route(/maps\.googleapis|cdnjs|jsdelivr/, r => r.abort()); await p.route(/\.php/, r => r.fulfill({ contentType: 'application/json', body: '{"success":true,"data":{}}' }));
    await p.goto(HOST + '/delivery/admin-login.html', { waitUntil: 'load' }); await p.waitForTimeout(900);
    t('admin-login at 1280px still has its side panel on the left and the card on the right', await p.evaluate(() => { const l = document.querySelector('.del-auth-left'), r = document.querySelector('.del-auth-right'); if (!l || !r) return false; const a = l.getBoundingClientRect(), c = r.getBoundingClientRect(); return a.width > 200 && a.right <= c.left + 2 && getComputedStyle(document.querySelector('.del-auth-page')).flexDirection === 'row'; }));
    await ctx.close(); }
  await b.close(); srv.close(); console.log(pass + ' passed, ' + fails.length + ' failed'); fails.forEach(f => console.log(' FAIL ' + f)); process.exit(fails.length ? 1 : 0);
})();
