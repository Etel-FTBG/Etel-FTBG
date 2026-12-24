// Links to the new names. Real etel-apps.js in a stand-in page (browser) + the real Hub list (php). Run by hand:
//   NODE_PATH=/opt/node22/lib/node_modules node delivery/tests/ui_new_name_links.js
const { chromium } = require('playwright'); const http = require('http'); const fs = require('fs'); const path = require('path'); const { execFileSync } = require('child_process');
let pass = 0; const fails = []; const t = (n, c, x) => { if (c) pass++; else fails.push(n + (x ? ' -> ' + x : '')); };
const ROOT = path.join(__dirname, '..', '..');
const srv = http.createServer((q, r) => { const u = decodeURIComponent(q.url.split('?')[0]);
  if (u.indexOf('/page/') === 0) { r.setHeader('Content-Type', 'text/html'); return r.end('<!doctype html><html data-theme="light"><body><script src="/delivery/js/etel-apps.js" data-app="' + u.split('/')[2] + '"></script></body></html>'); }
  fs.readFile(path.join(ROOT, u.replace(/\.\./g, '')), (e, d) => { if (e) { r.statusCode = 404; return r.end('no'); } r.setHeader('Content-Type', u.endsWith('.js') ? 'application/javascript' : 'text/plain'); r.end(d); }); });
(async () => {
  // the Hub list (php, the real file)
  const out = JSON.parse(execFileSync('php', ['-r', 'function ok(){} require "' + ROOT + '/delivery/api/lib/hub_apps.php"; $o = array(); foreach (hub_apps_catalogue() as $k => $v) $o[$k] = $v[3]; echo json_encode($o);']).toString());
  t('Hub: driver is https://driver.etel.et/', out.driver === 'https://driver.etel.et/', out.driver);
  t('Hub: Equb is https://equb.etel.et/', out.equb === 'https://equb.etel.et/', out.equb);
  t('Hub: Agent is https://agent.etel.et/', out.agent === 'https://agent.etel.et/', out.agent);
  t('Hub: Ride, courier, customer and the rest are not changed', out.ride === 'https://ride.etel.et/' && out.courier === '/delivery/courier/' && out.customer === '/delivery/customer.html' && out.id === '/EtelId/');
  await new Promise(res => srv.listen(0, '127.0.0.1', res)); const H = 'http://127.0.0.1:' + srv.address().port; const b = await chromium.launch();
  for (const app of ['ride', 'pay', 'gebeya']) {
    const ctx = await b.newContext({ viewport: { width: 390, height: 800 }, serviceWorkers: 'block' }); const p = await ctx.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message));
    await p.goto(H + '/page/' + app); await p.waitForTimeout(500); await p.click('#etel-apps-btn'); await p.waitForTimeout(300);
    const links = await p.evaluate(() => Array.from(document.querySelectorAll('#etel-apps-sheet a')).map(a => a.getAttribute('href')));
    t(app + ': the Etel Driver menu link is https://driver.etel.et/', links.indexOf('https://driver.etel.et/') >= 0, JSON.stringify(links));
    t(app + ': no menu link points to ride.etel.et/driver/', !links.some(l => /ride\.etel\.et\/driver/.test(l)));
    t(app + ': no page error', errs.length === 0, errs.join('|')); await ctx.close(); }
  await b.close(); srv.close();
  console.log('passed', pass, 'failed', fails.length); fails.forEach(f => console.log('  FAIL ' + f)); process.exit(fails.length ? 1 : 0);
})();
