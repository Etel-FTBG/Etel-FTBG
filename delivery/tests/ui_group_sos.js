// Group trip SOS button (js/group-sos.js): rider side (#rgr) and driver side (#dgp), stand-in page, fake API.
// NODE_PATH=/opt/node22/lib/node_modules node delivery/tests/ui_group_sos.js
const { chromium } = require('playwright'); const http = require('http'); const fs = require('fs'); const path = require('path');
let pass = 0; const fails = []; const t = (n, c, x) => { if (c) pass++; else fails.push(n + (x ? ' -> ' + x : '')); };
const ROOT = path.join(__dirname, '..', '..');
const page = id => '<!doctype html><html><body><div id="' + id + '">group box</div><script>localStorage.setItem("etel_token","tk");</script><script src="/delivery/js/group-sos.js"></script></body></html>';
const srv = http.createServer((q, r) => { const u = decodeURIComponent(q.url.split('?')[0]);
  if (u === '/rider') { r.setHeader('Content-Type', 'text/html'); return r.end(page('rgr')); }
  if (u === '/driver') { r.setHeader('Content-Type', 'text/html'); return r.end(page('dgp')); }
  fs.readFile(path.join(ROOT, u.replace(/\.\./g, '')), (e, d) => { if (e) { r.statusCode = 404; return r.end('no'); } r.setHeader('Content-Type', 'application/javascript'); r.end(d); }); });
(async () => {
  await new Promise(res => srv.listen(0, '127.0.0.1', res)); const HOST = 'http://127.0.0.1:' + srv.address().port; const b = await chromium.launch();
  for (const side of [{ n: 'rider', url: '/rider', act: 'ride_group_mine' }, { n: 'driver', url: '/driver', act: 'driver_group_mine' }]) {
    for (const state of ['open', 'on_trip']) {
      const ctx = await b.newContext({ viewport: { width: 390, height: 780 }, serviceWorkers: 'block', permissions: ['geolocation'], geolocation: { latitude: 7.05, longitude: 38.49 } }); const pg = await ctx.newPage(); const errs = []; pg.on('pageerror', e => errs.push(e.message));
      let sent = null, asked = [];
      await pg.route('**/api/boot.php**', r => { const body = JSON.parse(r.request().postData() || '{}'); asked.push(body.action); let out = { success: true, data: {} };
        if (body.action === side.act) out = { success: true, data: { group: { id: 9, state } } };
        if (body.action === 'ride_group_sos') { sent = body; out = { success: true, data: { sent: true } }; }
        r.fulfill({ contentType: 'application/json', body: JSON.stringify(out) }); });
      await pg.goto(HOST + side.url); await pg.waitForTimeout(3500);
      const vis = await pg.isVisible('#gsos-b').catch(() => false);
      if (state === 'open') { t(side.n + ': no SOS button while the group is only waiting for riders', !vis); await ctx.close(); continue; }
      t(side.n + ': the SOS button shows while the trip is on the way', vis);
      t(side.n + ': it sits inside the group box', await pg.evaluate(() => !!document.querySelector('#rgr #gsos-b, #dgp #gsos-b')));
      await pg.click('#gsos-b'); await pg.waitForTimeout(300);
      t(side.n + ': one tap only asks first, nothing is sent yet', (await pg.isVisible('#gsos-m')) && !sent);
      await pg.click('[data-gsos="no"]'); await pg.waitForTimeout(200);
      t(side.n + ': Cancel sends nothing', !(await pg.isVisible('#gsos-m').catch(() => false)) && !sent);
      await pg.click('#gsos-b'); await pg.click('[data-gsos="send"]'); await pg.waitForTimeout(1200);
      t(side.n + ': Send tells the server the group id and the place', sent && sent.group_id === 9 && Math.abs(sent.lat - 7.05) < 0.01 && Math.abs(sent.lng - 38.49) < 0.01, JSON.stringify(sent));
      t(side.n + ': the person is told ETEL and the group were told', /were told/.test(await pg.innerText('#gsos-m')));
      t(side.n + ': no script errors', errs.length === 0, errs.join('|'));
      await ctx.close();
    }
  }
  await b.close(); srv.close();
  console.log(pass + ' passed, ' + fails.length + ' failed'); fails.forEach(f => console.log('  FAIL ' + f)); process.exit(fails.length ? 1 : 0);
})();
