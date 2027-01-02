// Web Courier: the Online / Offline label follows the server, and the map's buttons sit below the top bar. Real courier pages, mocked API. Needs Playwright.
//   node delivery/tests/ui_courier_status_top.js      ETEL_ROOT=/older/checkout node ...   (fails on the old code)
const { chromium } = require('playwright'); const http = require('http'), fs = require('fs'), path = require('path');
let pass = 0; const fails = []; const t = (n, c, x) => { if (c) pass++; else fails.push(n + (x ? ' -> ' + x : '')); };
const ROOT = process.env.ETEL_ROOT || path.join(__dirname, '..', '..');
const MIME = { '.html': 'text/html', '.js': 'application/javascript', '.css': 'text/css', '.json': 'application/json', '.png': 'image/png', '.svg': 'image/svg+xml', '.webp': 'image/webp' };
const srv = http.createServer((q, r) => { const p = path.join(ROOT, decodeURIComponent(q.url.split('?')[0])); if (!p.startsWith(ROOT) || !fs.existsSync(p) || fs.statSync(p).isDirectory()) { r.statusCode = 404; return r.end(); } r.setHeader('Content-Type', MIME[path.extname(p)] || 'application/octet-stream'); fs.createReadStream(p).pipe(r); });
async function load(b, HOST, page, W, theme, server) {
  const ctx = await b.newContext({ viewport: { width: W, height: 780 }, serviceWorkers: 'block' });
  await ctx.addInitScript((th) => { localStorage.setItem('etel_token', 'T'); localStorage.setItem('etel_theme', th); localStorage.setItem('etel_user', JSON.stringify({ id: 9, name: 'Cou', role: 'courier' })); }, theme);
  const p = await ctx.newPage();
  await p.route(/cdnjs|jsdelivr|maps\.google|gstatic|googleapis/, (r) => r.abort());
  await p.route(/boot\.php/, (r) => {
    let d = {}; try { d = JSON.parse(r.request().postData() || '{}'); } catch (e) {}
    const a = d.action || (r.request().url().match(/action=([a-z_]+)/) || [])[1]; let data = {};
    if (a === 'courier_get_profile') { if (server.fail > 0) { server.fail--; return r.abort(); } data = { status: server.status, vehicle_type: 'car' }; }
    else if (a === 'get_service_areas') data = { areas: [], enforced: false };
    else if (a === 'courier_get_available_orders' || a === 'courier_get_my_orders') data = { orders: [] };
    r.fulfill({ contentType: 'application/json', body: JSON.stringify({ success: true, data }) });
  });
  await p.goto(HOST + '/delivery/courier/' + page); await p.waitForTimeout(3000);
  return { p, ctx };
}
const label = (p) => p.evaluate(() => { const e = document.querySelector('#k1-status .k1-st'); return e ? e.textContent.trim() : ''; });
(async () => {
  await new Promise((r) => srv.listen(0, r)); const HOST = 'http://127.0.0.1:' + srv.address().port; const b = await chromium.launch();
  for (const page of ['index.html', 'courier-index.html']) {
    let server = { status: 'online', fail: 3 }; let r = await load(b, HOST, page, 390, 'light', server); await r.p.waitForTimeout(10000);
    t(page + ': the first reads fail, the label still ends up Online', await label(r.p) === 'Online', await label(r.p)); await r.ctx.close();
    server = { status: 'busy', fail: 0 }; r = await load(b, HOST, page, 390, 'light', server);
    t(page + ': a courier on a delivery (busy) is shown Online', await label(r.p) === 'Online', await label(r.p));
    server.status = 'offline'; await r.p.evaluate(() => document.dispatchEvent(new Event('visibilitychange'))); await r.p.waitForTimeout(1500);
    t(page + ': coming back to the screen reads the state again', await label(r.p) === 'Offline', await label(r.p)); await r.ctx.close();
    for (const W of [360, 390]) for (const theme of ['light', 'dark']) {
      const tag = page + ' ' + W + '/' + theme + ': ';
      r = await load(b, HOST, page, W, theme, { status: 'online', fail: 0 });
      const m = await r.p.evaluate(() => {
        const map = document.getElementById('map');
        map.insertAdjacentHTML('beforeend', '<button id="t-me" style="position:absolute;top:10px;left:10px">Me</button><div class="gm-style"><div class="gm-style-mtc"><button id="t-mtc" style="-webkit-text-fill-color:#F5F0DC">Map</button></div></div>');
        const s = document.createElement('style'); s.textContent = '.header{backdrop-filter:blur(8px)}'; document.head.appendChild(s);
        return { me: document.getElementById('t-me').getBoundingClientRect().top, bar: document.getElementById('k1-menu-btn').getBoundingClientRect().bottom,
          blur: getComputedStyle(document.querySelector('.header')).backdropFilter, text: getComputedStyle(document.getElementById('t-mtc')).webkitTextFillColor };
      });
      t(tag + 'the map buttons start below the top bar', m.me >= m.bar, JSON.stringify(m));
      t(tag + 'the top bar has no blur, so the language button stays in its row', m.blur === 'none', m.blur);
      t(tag + 'Hybrid / Map text is dark on its white button', m.text === 'rgb(27, 27, 36)', m.text);
      await r.ctx.close();
    }
  }
  await b.close(); srv.close();
  console.log('PASSED: ' + pass + ' FAILED: ' + fails.length); fails.forEach((f) => console.log(' - ' + f)); process.exit(fails.length ? 1 : 0);
})();
