// The shared "Etel apps" button. Real script, small stand-in page.
// NODE_PATH=/opt/node22/lib/node_modules node delivery/tests/ui_etel_apps.js
const { chromium } = require('playwright'); const http = require('http'); const fs = require('fs'); const path = require('path');
let pass = 0; const fails = []; const t = (n, c, x) => { if (c) pass++; else fails.push(n + (x ? ' -> ' + x : '')); };
const ROOT = path.join(__dirname, '..', '..');
const PAGE = (app, extra) => '<!doctype html><html data-theme="light"><head><style>html[data-theme="light"] h2{color:#3A2A00!important} html[data-theme="light"] span{color:#3A2A00!important} html[data-theme="light"] button{color:#3A2A00!important}</style></head><body style="margin:0"><nav style="position:fixed;left:0;right:0;bottom:0;height:60px;background:#222">menu</nav><p>page</p>' + (extra || '') + '<script src="/delivery/js/etel-apps.js" data-app="' + app + '" defer></script></body></html>';
const srv = http.createServer((q, r) => {
  const u = decodeURIComponent(q.url.split('?')[0]);
  if (u.indexOf('/page/') === 0) { r.setHeader('Content-Type', 'text/html'); return r.end(PAGE(u.split('/')[2], u.split('/')[3] === 'off' ? '<script>window.ETEL_NO_APPS=true</script>' : '')); }
  if (u === '/admin/x') { r.setHeader('Content-Type', 'text/html'); return r.end(PAGE('pay')); }
  const f = path.join(ROOT, u.replace(/\.\./g, '')); fs.readFile(f, (e, d) => { if (e) { r.statusCode = 404; return r.end('no'); } r.setHeader('Content-Type', u.endsWith('.js') ? 'application/javascript' : u.endsWith('.webp') ? 'image/webp' : 'text/plain'); r.end(d); });
});
(async () => {
  await new Promise(res => srv.listen(0, '127.0.0.1', res)); const HOST = 'http://127.0.0.1:' + srv.address().port; const b = await chromium.launch();
  async function open(url) { const ctx = await b.newContext({ viewport: { width: 390, height: 780 } }); const pg = await ctx.newPage(); const reqs = []; pg.on('request', r => reqs.push(r.method() + ' ' + r.url()));
    await pg.goto(HOST + url); await pg.waitForTimeout(500); return { pg, ctx, reqs }; }

  let o = await open('/page/pay');
  t('button is on the page', await o.pg.isVisible('#etel-apps-btn'));
  t('sheet is closed at first', !(await o.pg.isVisible('#etel-apps-sheet')));
  const bb = await o.pg.$eval('#etel-apps-btn', e => { const r = e.getBoundingClientRect(); return { top: r.top, bottom: r.bottom, w: r.width }; });
  t('button sits above the bottom menu (menu top = 720)', bb.bottom <= 720 - 4, JSON.stringify(bb));
  t('button is at least 44px wide (easy to tap)', bb.w >= 44);
  await o.pg.click('#etel-apps-btn');
  t('sheet opens', await o.pg.isVisible('#etel-apps-sheet'));
  const names = await o.pg.$$eval('#etel-apps-grid a span', els => els.map(e => e.textContent));
  t('shows the other five apps, not Pay itself', names.length === 5 && names.indexOf('EtelPay') < 0 && ['EtelGebeya', 'EtelMadeya', 'Etel Delivery', 'Etel Ride', 'Etel Driver'].every(n => names.indexOf(n) > -1), names.join(','));
  const hrefs = await o.pg.$$eval('#etel-apps-grid a', els => els.map(e => [e.getAttribute('href'), e.target, e.rel]));
  t('every link opens in a new tab with noopener', hrefs.every(h => h[1] === '_blank' && /noopener/.test(h[2])));
  t('on ethelmarket-style host the links are same-site paths', hrefs.every(h => h[0].charAt(0) === '/'), JSON.stringify(hrefs));
  const loaded = await o.pg.$$eval('#etel-apps-grid img', els => els.map(e => e.complete && e.naturalWidth > 0));
  t('every logo loads', loaded.length === 5 && loaded.every(Boolean), JSON.stringify(loaded));
  t('the sheet sends nothing but page and image requests (no POST)', o.reqs.filter(r => r.indexOf('POST') === 0).length === 0);
  const lum = c => { const m = c.match(/\d+/g).map(Number); return (0.2126 * m[0] + 0.7152 * m[1] + 0.0722 * m[2]); };
  const cols = await o.pg.evaluate(() => ({ h: getComputedStyle(document.querySelector('#etel-apps-sheet h2')).color, x: getComputedStyle(document.querySelector('#etel-apps-x')).color, s: getComputedStyle(document.querySelector('#etel-apps-grid a span')).color }));
  t('title, close and names stay light even when the page forces dark heading colours', lum(cols.h) > 150 && lum(cols.x) > 150 && lum(cols.s) > 150, JSON.stringify(cols));
  await o.pg.keyboard.press('Escape');
  t('Escape closes the sheet', !(await o.pg.isVisible('#etel-apps-sheet')));
  await o.pg.click('#etel-apps-btn'); await o.pg.mouse.click(10, 10);
  t('tapping outside closes the sheet', !(await o.pg.isVisible('#etel-apps-sheet')));
  await o.pg.click('#etel-apps-btn'); await o.pg.click('#etel-apps-x');
  t('the close button works', !(await o.pg.isVisible('#etel-apps-sheet')));
  await o.ctx.close();

  for (const app of ['gebeya', 'madeya', 'delivery', 'ride', 'driver']) {
    o = await open('/page/' + app); const n = await o.pg.$$eval('#etel-apps-grid a span', els => els.map(e => e.textContent));
    t(app + ': the app itself is left out, five others shown', n.length === 5 && n.indexOf({ gebeya: 'EtelGebeya', madeya: 'EtelMadeya', delivery: 'Etel Delivery', ride: 'Etel Ride', driver: 'Etel Driver' }[app]) < 0, n.join(','));
    await o.ctx.close();
  }
  o = await open('/page/pay/off'); t('opt-out works', (await o.pg.$('#etel-apps-btn')) === null); await o.ctx.close();
  o = await open('/admin/x'); t('admin pages do not get it', (await o.pg.$('#etel-apps-btn')) === null); await o.ctx.close();

  // short names: on an etel.et host the short addresses are used
  const ctx = await b.newContext({ viewport: { width: 390, height: 780 } }); const pg = await ctx.newPage();
  await pg.route('https://pay.etel.et/**', r => r.request().url().indexOf('/delivery/') > -1 ? r.fulfill({ status: 200, contentType: r.request().url().endsWith('.js') ? 'application/javascript' : 'image/webp', body: fs.readFileSync(path.join(ROOT, new URL(r.request().url()).pathname)) }) : r.fulfill({ contentType: 'text/html', body: PAGE('gebeya') }));
  await pg.goto('https://pay.etel.et/x'); await pg.waitForTimeout(500);
  const sh = await pg.$$eval('#etel-apps-grid a', els => els.map(e => e.getAttribute('href')));
  t('on an etel.et name the short addresses are used', sh.indexOf('https://pay.etel.et/') > -1 && sh.indexOf('https://gas.etel.et/') > -1 && sh.indexOf('https://ride.etel.et/') > -1, JSON.stringify(sh));
  await ctx.close();

  const js = fs.readFileSync(path.join(ROOT, 'delivery/js/etel-apps.js'), 'utf8');
  t('script is ASCII, small, never reads storage, tokens or passwords', !/[^\x00-\x7F]/.test(js) && js.length < 30000 && !/localStorage|sessionStorage|token|password|fetch\(|XMLHttpRequest|sendBeacon/i.test(js.replace(/\/\*[\s\S]*?\*\//g, '')));
  await b.close(); srv.close();
  console.log(pass + ' passed, ' + fails.length + ' failed'); fails.forEach(f => console.log('  FAIL ' + f)); process.exit(fails.length ? 1 : 0);
})();
