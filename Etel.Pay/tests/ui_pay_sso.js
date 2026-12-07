// Continue with EtelID on the Etel Pay sign-in page. Real page, fake API and fake EtelID.
// NODE_PATH=/opt/node22/lib/node_modules node Etel.Pay/tests/ui_pay_sso.js
const { chromium } = require('playwright'); const http = require('http'); const fs = require('fs'); const path = require('path');
let pass = 0; const fails = []; const t = (n, c, x) => { if (c) pass++; else fails.push(n + (x ? ' -> ' + x : '')); };
const ROOT = path.join(__dirname, '..', '..');
const MIME = { '.html': 'text/html', '.js': 'application/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png' };
const srv = http.createServer((q, r) => { const f = path.join(ROOT, decodeURIComponent(q.url.split('?')[0]).replace(/\.\./g, '')); fs.readFile(f, (e, d) => { if (e) { r.statusCode = 404; return r.end('no'); } r.setHeader('Content-Type', MIME[path.extname(f)] || 'application/octet-stream'); r.end(d); }); });
const CODE = 'b'.repeat(64), ST = 'abcdefghijklmnopqrstuvwxyz012345';
(async () => {
  await new Promise(res => srv.listen(0, '127.0.0.1', res)); const HOST = 'http://127.0.0.1:' + srv.address().port; const b = await chromium.launch();
  async function open(hash, seed, fake) {
    const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, serviceWorkers: 'block' }); const pg = await ctx.newPage();
    const nav = [];
    await pg.route('**/*', r => { const u = r.request().url(); if (u.indexOf(HOST) === 0) return r.continue(); if (u.indexOf('https://id.etel.et/') === 0) { nav.push(u); return r.fulfill({ contentType: 'text/html', body: 'id' }); } return r.abort(); });
    if (seed) await pg.addInitScript((s) => { if (!sessionStorage.getItem('seeded')) { sessionStorage.setItem('seeded', '1'); sessionStorage.setItem('etel_sso_state', s); } }, seed);
    const calls = [];
    await pg.route(/v2_verify\.php/, async (r) => {
      if (r.request().method() !== 'POST') return r.fulfill({ contentType: 'application/json', body: '{"nonce":"n"}' });
      let body = {}; try { body = JSON.parse(r.request().postData() || '{}'); } catch (e) {}
      calls.push([body.ep_action, body]);
      return r.fulfill({ contentType: 'application/json', body: JSON.stringify((fake || {})[body.ep_action] || { success: false, data: { message: 'unexpected' } }) });
    });
    await pg.goto(HOST + '/Etel.Pay/wallet/login.html' + hash, { waitUntil: 'domcontentloaded' });
    await pg.waitForTimeout(900);
    pg.calls = calls;
    return { pg, ctx, nav };
  }
  const good = { ep_login_etelid_sso: { success: true, data: { token: 'tk123', phone: '+251911000001' } } };

  // 1) button -> EtelID with app, exact return address, random state
  let o = await open('', '', {});
  t('button is on the sign-in page', await o.pg.isVisible('#ep-sso-btn'));
  t('the password sign-in is still there', await o.pg.isVisible('#etelid-btn-hero'));
  await o.pg.click('#ep-sso-btn'); await o.pg.waitForTimeout(500);
  t('goes to EtelID', o.nav.length === 1, JSON.stringify(o.nav));
  if (o.nav[0]) {
    const u = new URL(o.nav[0]);
    t('start address', u.origin + u.pathname === 'https://id.etel.et/wp-json/etelid/v1/sso/start');
    t('app name is etelpay', u.searchParams.get('app') === 'etelpay');
    t('return is this page exactly', u.searchParams.get('return') === HOST + '/Etel.Pay/wallet/login.html', u.searchParams.get('return'));
    t('state is 32 random URL-safe characters', /^[A-Za-z0-9_-]{32}$/.test(u.searchParams.get('state') || ''));
    t('nothing secret in the address', !/password|token|pin/i.test(u.search));
  }
  await o.ctx.close();

  // 2) back with a good code + matching state: signed in, fragment wiped, only code+state sent
  o = await open('#etelid_code=' + CODE + '&etelid_state=' + ST, ST, good);
  const c = o.pg.calls.filter(x => x[0] === 'ep_login_etelid_sso');
  t('server asked once with code and state only', c.length === 1 && c[0][1].code === CODE && c[0][1].state === ST && !('pin' in c[0][1]) && !('phone' in c[0][1]));
  t('session token saved', (await o.pg.evaluate(() => localStorage.getItem('ep_token'))) === 'tk123');
  t('state used once', await o.pg.evaluate(() => sessionStorage.getItem('etel_sso_state')) === null);
  t('goes on to the wallet', /wallet\.html/.test(o.pg.url()) || o.pg.url().indexOf('login.html') < 0, o.pg.url());
  await o.ctx.close();

  // 3) fragment wiped (page stays on login when the server says no)
  o = await open('#etelid_code=' + CODE + '&etelid_state=' + ST, ST, { ep_login_etelid_sso: { success: false, data: { message: 'Your Etel-ID is limited to Ride.' } } });
  t('fragment wiped', await o.pg.evaluate(() => location.hash) === '');
  t('the server message is shown', (await o.pg.content()).indexOf('limited to Ride') > -1);
  t('no session saved when refused', !(await o.pg.evaluate(() => localStorage.getItem('ep_token'))));
  await o.ctx.close();

  // 4) wrong state / no state / rubbish code: never reaches the server
  for (const [name, hash, seed] of [['wrong state', '#etelid_code=' + CODE + '&etelid_state=' + ST, 'ZZZZZZZZZZZZZZZZZZZZZZZZZZZZZZZZ'], ['no saved state', '#etelid_code=' + CODE + '&etelid_state=' + ST, ''], ['rubbish code', '#etelid_code=zzz&etelid_state=' + ST, ST]]) {
    o = await open(hash, seed, good);
    t(name + ': server not asked', o.pg.calls.filter(x => x[0] === 'ep_login_etelid_sso').length === 0);
    t(name + ': no session', !(await o.pg.evaluate(() => localStorage.getItem('ep_token'))));
    await o.ctx.close();
  }

  // 5) the page code never touches a password or PIN box
  const js = fs.readFileSync(path.join(ROOT, 'Etel.Pay/wallet/js/pay-sso.js'), 'utf8');
  t('pay-sso.js never reads the form boxes', !/l-pin|l-phone|\.value|password\s*:|eval\(|document\.write|innerHTML/.test(js));
  t('pay-sso.js is ASCII and small', !/[^\x00-\x7F]/.test(js) && js.length < 30000);

  await b.close(); srv.close();
  console.log(pass + ' passed, ' + fails.length + ' failed'); fails.forEach(f => console.log('  FAIL ' + f)); process.exit(fails.length ? 1 : 0);
})();
