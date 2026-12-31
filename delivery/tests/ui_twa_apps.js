// Agent, Equb and Investor as installable apps (the pages a Trusted Web Activity opens): the manifest and icons load, the service worker takes over,
// and with the phone OFFLINE the app still opens its page (no browser error page). Real pages and files, mocked API. By hand, not in CI.
//   node delivery/tests/ui_twa_apps.js      (needs Playwright)
const { chromium } = require('playwright'); const http = require('http'); const fs = require('fs'); const path = require('path');
let pass = 0; const fails = []; const t = (c, n, x) => { if (c) pass++; else fails.push(n + (x ? ' -> ' + x : '')); };
const ROOT = process.env.ROOT_DIR || path.join(__dirname, '..', '..');
const MIME = { '.html': 'text/html', '.js': 'application/javascript', '.css': 'text/css', '.json': 'application/json', '.webmanifest': 'application/manifest+json', '.png': 'image/png', '.svg': 'image/svg+xml', '.webp': 'image/webp', '.woff2': 'font/woff2' };
const srv = http.createServer((q, r) => { let p = path.join(ROOT, decodeURIComponent(q.url.split('?')[0])); if (fs.existsSync(p) && fs.statSync(p).isDirectory()) p = path.join(p, 'index.html'); if (!p.startsWith(ROOT) || !fs.existsSync(p)) { r.statusCode = 404; return r.end(); } r.setHeader('Content-Type', MIME[path.extname(p)] || 'application/octet-stream'); r.setHeader('Service-Worker-Allowed', '/'); fs.createReadStream(p).pipe(r); });
(async () => {
  await new Promise(r => srv.listen(0, r)); const HOST = 'http://127.0.0.1:' + srv.address().port; const b = await chromium.launch();
  for (const [app, title] of [['agent', 'Agent'], ['equb', 'Equb'], ['investor', 'Investment']]) {
    const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, serviceWorkers: 'allow' });
    const p = await ctx.newPage(); const errs = []; p.on('pageerror', e => errs.push(String(e).slice(0, 100)));
    await p.route('**/api/boot.php**', r => r.fulfill({ contentType: 'application/json', body: JSON.stringify({ success: false, message: 'x' }) }));
    const bad = []; p.on('response', r => { const u = r.url(); if (r.status() >= 400 && u.indexOf(HOST) === 0 && !/boot\.php|favicon|tab-icon|EtelGroup/.test(u)) bad.push(r.status() + ' ' + u.replace(HOST, '')); });
    await p.goto(HOST + '/delivery/' + app + '/', { waitUntil: 'load' }); await p.waitForTimeout(1500);
    const mhref = await p.evaluate(() => { const l = document.querySelector('link[rel=manifest]'); return l ? l.href : ''; });
    t(/manifest\.webmanifest/.test(mhref), app + ': the page links its manifest');
    const man = mhref ? await (await ctx.request.get(mhref)).json().catch(() => null) : null;
    t(man && man.display === 'standalone' && man.start_url.indexOf('./') === 0 && man.scope === './', app + ': the manifest loads (standalone, relative start_url, scope ./)');
    let icons = 0; for (const ic of (man && man.icons) || []) { const r = await ctx.request.get(new URL(ic.src, mhref).href); if (r.ok() && /image\/png/.test(r.headers()['content-type'] || '')) icons++; }
    t(man && icons === man.icons.length && icons >= 5, app + ': all ' + icons + ' icons load as PNG');
    t(await p.evaluate(() => { const m = document.querySelector('meta[name=theme-color]'); return !!m && /^#[0-9a-f]{6}$/i.test(m.content); }), app + ': theme-color is set');
    await p.waitForFunction(() => navigator.serviceWorker && navigator.serviceWorker.controller || false, null, { timeout: 8000 }).catch(() => {});
    let reg = await p.evaluate(async () => { const r = await navigator.serviceWorker.getRegistration(); return r ? { scope: r.scope.replace(location.origin, ''), active: !!r.active } : null; });
    if (!reg || !reg.active) { await p.reload({ waitUntil: 'load' }); await p.waitForTimeout(1500); reg = await p.evaluate(async () => { const r = await navigator.serviceWorker.getRegistration(); return r ? { scope: r.scope.replace(location.origin, ''), active: !!r.active } : null; }); }
    t(reg && reg.active && reg.scope === '/delivery/' + app + '/', app + ': the service worker is active and its scope is only this app (' + JSON.stringify(reg) + ')');
    await p.waitForTimeout(1200);
    await ctx.setOffline(true);
    let offlineOk = false, offlineTitle = '';
    try { await p.goto(HOST + '/delivery/' + app + '/?source=pwa', { waitUntil: 'domcontentloaded', timeout: 15000 }); offlineTitle = await p.title(); offlineOk = !/ERR_|not available|No internet|offline/i.test(offlineTitle) && (await p.evaluate(() => document.body && document.body.innerText.length > 20)); } catch (e) { offlineTitle = String(e).slice(0, 80); }
    t(offlineOk, app + ': OFFLINE the app still opens its page, not a browser error (' + offlineTitle + ')');
    await ctx.setOffline(false); await p.goto(HOST + '/delivery/' + app + '/', { waitUntil: 'load' }).catch(() => {});
    const apiCached = await p.evaluate(async () => { if (typeof caches === 'undefined') return 0; const ks = await caches.keys(); let n = 0; for (const k of ks) { const c = await caches.open(k); for (const r of await c.keys()) if (/\/api\//.test(r.url)) n++; } return n; });
    t(apiCached === 0, app + ': no API answer is kept in the phone cache');
    t(bad.length === 0, app + ': nothing of the app itself returns 404 ' + JSON.stringify(bad.slice(0, 3)));
    t(errs.length === 0, app + ': no script error ' + JSON.stringify(errs.slice(0, 2)));
    await ctx.close();
  }
  await b.close(); srv.close();
  console.log(pass + ' ok, ' + fails.length + ' failed'); fails.forEach(f => console.log('FAIL ' + f)); process.exit(fails.length ? 1 : 0);
})();
