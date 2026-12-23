// The Service page links its OWN manifest (not the Delivery one that core.js adds when a page has none). Real page, mocked API. Needs Playwright (node).
//   node delivery/tests/ui_service_manifest.js        ETEL_ROOT=/older/checkout node delivery/tests/ui_service_manifest.js   (fails on the old code)
const { chromium } = require('playwright'); const http = require('http'), fs = require('fs'), path = require('path');
let pass = 0; const fails = []; const t = (n, c, x) => { if (c) pass++; else fails.push(n + (x ? ' -> ' + x : '')); };
const ROOT = process.env.ETEL_ROOT || path.join(__dirname, '..', '..'); const D = fs.existsSync(path.join(ROOT, 'delivery')) ? ROOT : path.join(ROOT, '..');
const MIME = { '.html': 'text/html', '.js': 'application/javascript', '.css': 'text/css', '.json': 'application/json', '.png': 'image/png', '.svg': 'image/svg+xml', '.webp': 'image/webp' };
const srv = http.createServer((q, r) => { const u = q.url.split('?')[0]; let p = path.join(D, decodeURIComponent(u)); if (u === '/delivery/manifest.php') p = path.join(D, 'delivery/manifest.json'); if (!p.startsWith(D) || !fs.existsSync(p) || fs.statSync(p).isDirectory()) { r.writeHead(404); return r.end('no'); } r.writeHead(200, { 'content-type': MIME[path.extname(p)] || 'application/octet-stream' }); r.end(fs.readFileSync(p)); });
(async () => {
  await new Promise(r => srv.listen(0, r)); const HOST = 'http://127.0.0.1:' + srv.address().port; const b = await chromium.launch();
  const ctx = await b.newContext({ viewport: { width: 390, height: 800 }, serviceWorkers: 'block' });
  await ctx.addInitScript(() => { localStorage.setItem('etel_token', 'tk'); localStorage.setItem('etel_user', JSON.stringify({ id: 9, role: 'service_giver', roles: ['service_giver'], name: 'Shop Owner', phone: '0911000001' })); });
  const p = await ctx.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.route(/fonts\.googleapis|fonts\.gstatic|maps\.googleapis|maps\.gstatic/, r => r.abort());
  await p.route('**/api/boot.php**', r => r.fulfill({ contentType: 'application/json', body: JSON.stringify({ success: true, data: {} }) }));
  await p.goto(HOST + '/delivery/servicegiver.html', { waitUntil: 'load' }); await p.waitForTimeout(2500);
  const v = await p.evaluate(() => { const l = [...document.querySelectorAll('link[rel="manifest"]')]; return { n: l.length, href: l[0] && l[0].getAttribute('href'), abs: l[0] && l[0].href, url: location.pathname }; });
  t('the Service page has exactly one manifest link', v.n === 1, JSON.stringify(v));
  t('it is manifest-service.json, not manifest.php', /manifest-service\.json/.test(v.href || '') && !/manifest\.php/.test(v.href || ''), JSON.stringify(v));
  if (/manifest-service\.json/.test(v.abs || '')) {
    const m = await p.evaluate(u => fetch(u).then(r => r.json()), v.abs);
    t('that manifest is ETEL Service with its own start page and logo', /Service/.test(m.name) && /servicegiver\.html/.test(m.start_url) && m.icons.some(i => /service-icon-512\.png$/.test(i.src)), JSON.stringify([m.name, m.start_url]));
    const icon = m.icons.filter(i => /service-icon-512\.png$/.test(i.src))[0]; const code = icon ? await p.evaluate(u => fetch(u).then(r => r.status), new URL(icon.src, v.abs).href) : 0;
    t('the 512 logo of the manifest loads', code === 200, String(code));
  } else { t('that manifest is ETEL Service with its own start page and logo', false, 'no service manifest link'); t('the 512 logo of the manifest loads', false, 'no service manifest link'); }
  t('no page error about the manifest (other errors come from the empty mocked data and are not part of this test)', !errs.some(e => /manifest/i.test(e)), errs.join(' | '));
  await ctx.close(); await b.close(); srv.close();
  console.log('PASS ' + pass + ' / FAIL ' + fails.length); fails.forEach(f => console.log('FAIL: ' + f)); process.exit(fails.length ? 1 : 0);
})();
