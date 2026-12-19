// Driver app at DESKTOP width (1366 and 1100), light and dark: the new Home and Money blocks must be styled (cards, 16px+ text, gold amount),
//   node delivery/tests/ui_driver_desktop.js        ETEL_ROOT=/older/checkout node delivery/tests/ui_driver_desktop.js   (fails on the old code)
const { chromium } = require('playwright'); const http = require('http'), fs = require('fs'), path = require('path');
let pass = 0; const fails = []; const t = (n, c, x) => { if (c) pass++; else fails.push(n + (x ? ' -> ' + x : '')); };
const ROOT = process.env.ETEL_ROOT || path.join(__dirname, '..', '..'); const D = fs.existsSync(path.join(ROOT, 'delivery')) ? ROOT : path.join(ROOT, '..');
const MIME = { '.html': 'text/html', '.js': 'application/javascript', '.css': 'text/css', '.json': 'application/json', '.png': 'image/png', '.svg': 'image/svg+xml', '.webp': 'image/webp' };
const srv = http.createServer((q, r) => { const p = path.join(D, decodeURIComponent(q.url.split('?')[0])); if (!p.startsWith(D) || !fs.existsSync(p) || fs.statSync(p).isDirectory()) { r.writeHead(404); return r.end('no'); } r.writeHead(200, { 'content-type': MIME[path.extname(p)] || 'application/octet-stream' }); r.end(fs.readFileSync(p)); });
(async () => {
  await new Promise(r => srv.listen(0, r)); const HOST = 'http://127.0.0.1:' + srv.address().port; const b = await chromium.launch();
  for (const W of (process.env.ONE ? [1366] : [1366, 1100])) for (const th of (process.env.ONE ? ['light'] : ['light', 'dark'])) {
    const tag = W + '/' + th + ': ';
    const ctx = await b.newContext({ viewport: { width: W, height: 760 }, serviceWorkers: 'block' });
    await ctx.addInitScript(() => { localStorage.setItem('etel_lang', 'en'); localStorage.setItem('etel_token', 'tk'); localStorage.setItem('etel_user', JSON.stringify({ id: 7, role: 'driver', roles: ['driver'], name: 'Tesfaye M', phone: '0911000218' })); });
    const p = await ctx.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message));
    await p.route(/fonts\.googleapis|fonts\.gstatic|maps\.googleapis|maps\.gstatic|google\.com\/maps/, r => r.abort());
    await p.route('**/api/boot.php**', async r => { const u = new URL(r.request().url()); let a = u.searchParams.get('action'); if (!a) { try { a = JSON.parse(r.request().postData() || '{}').action; } catch (e) {} }
      if (a === 'get_patch_info') return r.fulfill({ contentType: 'application/json', body: JSON.stringify({ success: true, data: { version: 'v27' } }) });
      r.fulfill({ contentType: 'application/json', body: JSON.stringify({ success: true, data: {} }) }); });
    await p.goto(HOST + '/delivery/driver/index.html', { waitUntil: 'load' }); await p.waitForTimeout(3500);
    await p.evaluate(x => { document.body.classList.toggle('light-mode', x === 'light'); }, th);
    await p.waitForFunction(() => document.getElementById('d2-home'), null, { timeout: 15000 }).catch(() => {}); await p.waitForTimeout(1200);
    const h = await p.evaluate(() => { const e = document.getElementById('d2-home'); if (!e) return null; const cs = getComputedStyle(e), amt = document.getElementById('d2-amt'), ca = amt && getComputedStyle(amt), tr = document.getElementById('d2-trips'), cells = tr && tr.parentElement;
      const r = e.getBoundingClientRect(); return { disp: cs.display, w: Math.round(r.width), left: Math.round(r.left), amtFs: ca && ca.fontSize, amtBg: ca && ca.backgroundColor, font: cs.fontFamily, cellBorder: cells && getComputedStyle(cells).borderTopWidth, scrollX: document.documentElement.scrollWidth > innerWidth + 2 }; });
    t(tag + 'Home block exists and is a flex column', h && h.disp === 'flex', JSON.stringify(h));
    t(tag + 'Home amount is 32px with a flat background (styled)', h && h.amtFs === '32px' && h.amtBg !== 'rgba(0, 0, 0, 0)', JSON.stringify(h));
    t(tag + 'Home block is not wider than 640px and Outfit', h && h.w <= 640 && /Outfit/.test(h.font), JSON.stringify(h));
    await p.evaluate(() => window.switchPage && switchPage('money')); await p.waitForFunction(() => document.getElementById('d6-money'), null, { timeout: 8000 }).catch(() => {}); await p.waitForTimeout(800);
    const m = await p.evaluate(() => { const e = document.getElementById('d6-money'); if (!e) return null; const cs = getComputedStyle(e), r = e.getBoundingClientRect(), a = document.getElementById('d6-amt'), ca = a && getComputedStyle(a), rows = [...e.querySelectorAll('[data-row]')].filter(x => x.offsetParent !== null).length;
      return { disp: cs.display, w: Math.round(r.width), amtFs: ca && ca.fontSize, rows }; });
    t(tag + 'Money block is styled (flex, 32px amount, 5 rows, max 640px)', m && m.disp === 'flex' && m.amtFs === '32px' && m.rows === 5 && m.w <= 640, JSON.stringify(m));
    await ctx.close();
  }
  await b.close(); srv.close();
  console.log('PASS ' + pass + ' / FAIL ' + fails.length); fails.forEach(f => console.log('FAIL: ' + f)); process.exit(fails.length ? 1 : 0);
})();
