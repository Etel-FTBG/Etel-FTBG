// Continue with EtelID on the Delivery admin sign-in page. Real page, fake API and fake EtelID.
// NODE_PATH=/opt/node22/lib/node_modules node delivery/tests/ui_admin_sso.js
const { chromium } = require('playwright'); const http = require('http'); const fs = require('fs'); const path = require('path');
let pass = 0; const fails = []; const t = (n, c, x) => { if (c) pass++; else fails.push(n + (x ? ' -> ' + x : '')); };
const ROOT = path.join(__dirname, '..', '..');
const MIME = { '.html': 'text/html', '.js': 'application/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.webp': 'image/webp' };
const srv = http.createServer((q, r) => { const f = path.join(ROOT, decodeURIComponent(q.url.split('?')[0]).replace(/\.\./g, '')); fs.readFile(f, (e, d) => { if (e) { r.statusCode = 404; r.end(); } else { r.setHeader('Content-Type', MIME[path.extname(f)] || 'application/octet-stream'); r.end(d); } }); });
const CODE = 'b'.repeat(64), ST = 'abcdefghijklmnopqrstuvwxyz012345';
(async () => {
  await new Promise(res => srv.listen(0, '127.0.0.1', res)); const HOST = 'http://127.0.0.1:' + srv.address().port; const b = await chromium.launch();
  async function open(hash, seed, fake) {
    const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, serviceWorkers: 'block' }); const pg = await ctx.newPage();
    const nav = [];
    await pg.route('**/*', r => { const u = r.request().url(); if (u.indexOf(HOST) === 0) return r.continue(); if (u.indexOf('https://id.etel.et/') === 0) { nav.push(u); return r.fulfill({ contentType: 'text/html', body: 'EtelID' }); } return r.abort(); });
    if (seed) await pg.addInitScript((s) => { if (!sessionStorage.getItem('seeded')) { sessionStorage.setItem('seeded', '1'); sessionStorage.setItem('etel_sso_state', s); } }, seed);
    const calls = [];
    await pg.route(/\/api\/boot\.php|\/api\/api\.php/, async (r) => {
      let body = {}; try { body = JSON.parse(r.request().postData() || '{}'); } catch (e) {}
      calls.push([body.action, body]); return r.fulfill({ contentType: 'application/json', body: JSON.stringify((fake || {})[body.action] || { success: false, message: 'x' }) });
    });
    await pg.addInitScript(() => { window.__shown = []; });
    await pg.goto(HOST + '/delivery/admin-login.html' + hash, { waitUntil: 'domcontentloaded' });
    await pg.waitForFunction(() => typeof Auth !== 'undefined' && typeof showAlert === 'function');
    await pg.waitForTimeout(700);
    pg.calls = calls;
    return { pg, ctx, nav };
  }
  const good = { admin_etelid_sso: { success: true, data: { token: 'tk', user: { id: 1, role: 'admin', staff_role: 'Dispatcher' } } } };

  // 1) button -> EtelID with app, exact return address, random state
  let o = await open('', '', {});
  t('button is on the sign-in page', await o.pg.isVisible('#del-sso-btn'));
  await o.pg.click('#del-sso-btn'); await o.pg.waitForTimeout(500);
  t('goes to EtelID', o.nav.length === 1, JSON.stringify(o.nav));
  if (o.nav[0]) {
    const u = new URL(o.nav[0]);
    t('start address', u.origin + u.pathname === 'https://id.etel.et/wp-json/etelid/v1/sso/start');
    t('app name is delivery-admin (not ride)', u.searchParams.get('app') === 'delivery-admin');
    t('return is this page exactly', u.searchParams.get('return') === HOST + '/delivery/admin-login.html', u.searchParams.get('return'));
    t('state is 32 random URL-safe characters', /^[A-Za-z0-9_-]{32}$/.test(u.searchParams.get('state') || ''));
    t('nothing secret in the address', !/password|token/i.test(u.search));
  }
  await o.ctx.close();

  // 2) back with a good code + matching state: signed in, fragment wiped, only code+state sent
  o = await open('#etelid_code=' + CODE + '&etelid_state=' + ST, ST, good);
  t('fragment wiped', await o.pg.evaluate(() => location.hash) === '');
  const c = o.pg.calls.filter(x => x[0] === 'admin_etelid_sso');
  t('server asked once with code and state only', c.length === 1 && c[0][1].code === CODE && c[0][1].state === ST && Object.keys(c[0][1]).filter(k => k !== 'action').length === 2, JSON.stringify(c));
  t('session saved', await o.pg.evaluate(() => localStorage.getItem('etel_token')) === 'tk');
  t('state used once', await o.pg.evaluate(() => sessionStorage.getItem('etel_sso_state')) === null);
  await o.ctx.close();

  // 3) wrong state / no state / rubbish code: never reaches the server
  for (const [name, hash, seed] of [['wrong state', '#etelid_code=' + CODE + '&etelid_state=' + ST, 'ZZZZZZZZZZZZZZZZZZZZZZZZZZZZZZZZ'], ['no saved state', '#etelid_code=' + CODE + '&etelid_state=' + ST, ''], ['rubbish code', '#etelid_code=abc&etelid_state=' + ST, ST]]) {
    o = await open(hash, seed, good);
    t(name + ': server not asked', o.pg.calls.filter(x => x[0] === 'admin_etelid_sso').length === 0);
    t(name + ': no session', !(await o.pg.evaluate(() => localStorage.getItem('etel_token'))));
    await o.ctx.close();
  }

  // 4) server says no: message shown, nothing saved
  o = await open('#etelid_code=' + CODE + '&etelid_state=' + ST, ST, { admin_etelid_sso: { success: false, message: 'No admin account found for this EtelID. Ask a super admin to add you first.' } });
  t('server refusal shown', /No admin account/.test(await o.pg.evaluate(() => document.body.innerText)));
  t('no session after a refusal', !(await o.pg.evaluate(() => localStorage.getItem('etel_token'))));
  await o.ctx.close();

  // 5) a non-admin answer is refused by the page
  o = await open('#etelid_code=' + CODE + '&etelid_state=' + ST, ST, { admin_etelid_sso: { success: true, data: { token: 'tk', user: { id: 2, role: 'customer' } } } });
  t('non-admin refused', /administrators only/.test(await o.pg.evaluate(() => document.body.innerText)));
  await o.ctx.close();
  await b.close(); srv.close();
  console.log('passed ' + pass + ', failed ' + fails.length); fails.forEach(f => console.log('FAIL: ' + f)); process.exit(fails.length ? 1 : 0);
})();
