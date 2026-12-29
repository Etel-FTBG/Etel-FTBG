// ETEL Pay: with an old sign-in every page goes to Sign in; a wrong password does not sign out.
// NODE_PATH=/opt/node22/lib/node_modules node Etel.Pay/tests/ui_pay_session.js     ROOT=<other copy> proves it fails on old code.
const { chromium } = require('playwright'); const http = require('http'); const fs = require('fs'); const path = require('path');
const ROOT = process.env.ROOT || path.join(__dirname, '..', '..');
let pass = 0; const fails = []; const t = (n, c) => { if (c) pass++; else fails.push(n); };
const MIME = { '.html': 'text/html', '.js': 'application/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.webp': 'image/webp', '.woff2': 'font/woff2' };
const srv = http.createServer((q, r) => { let p = decodeURIComponent(q.url.split('?')[0]).replace(/\.\./g, ''); if (/\/wallet\/[a-z-]+$/.test(p)) p += '.html'; fs.readFile(path.join(ROOT, p), (e, d) => { if (e) { r.statusCode = 404; return r.end('no'); } r.setHeader('Content-Type', MIME[path.extname(p)] || 'application/octet-stream'); r.end(d); }); });
(async () => {
  await new Promise(res => srv.listen(0, '127.0.0.1', res)); const W = 'http://127.0.0.1:' + srv.address().port + '/Etel.Pay/wallet/';
  const b = await chromium.launch();
  async function open(page, message, token) {
    const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, serviceWorkers: 'block' });
    await ctx.addInitScript(tok => { if (sessionStorage.getItem('seeded')) return; sessionStorage.setItem('seeded', '1'); if (tok) { localStorage.setItem('ep_token', 'old'); localStorage.setItem('ep_phone', '+251911223344'); } }, token !== false);
    await ctx.route(/v2_verify\.php/, r => {
      if (r.request().method() !== 'POST') return r.fulfill({ contentType: 'application/json', body: '{"nonce":"n"}' });
      let body = {}; try { body = JSON.parse(r.request().postData() || '{}'); } catch (e) {}
      if (body.ep_action === 'ep_paylink_info') return r.fulfill({ contentType: 'application/json', body: JSON.stringify({ success: true, data: { code: 'aaaa1111', label: 'x', amount: '5', recipient: { name: 'A', phone: '+251911000002' } } }) });
      r.fulfill({ status: 401, contentType: 'application/json', body: JSON.stringify({ success: false, data: { message } }) });
    });
    const pg = await ctx.newPage(); await pg.goto(W + page, { waitUntil: 'load' }).catch(() => {}); await pg.waitForTimeout(2200);
    return { pg, ctx };
  }
  const tok = pg => pg.evaluate(() => localStorage.getItem('ep_token'));
  for (const page of ['wallet.html', 'send.html', 'topup.html', 'qr.html', 'pay-links.html', 'profile.html', 'history.html']) {
    const o = await open(page, 'Session expired or invalid');
    t(page + ': old sign-in goes to Sign in and is forgotten', /\/login/.test(o.pg.url()) && !(await tok(o.pg)));
    if (page === 'wallet.html') t('Sign in says to sign in again', /sign in again/i.test(await o.pg.textContent('body')));
    await o.ctx.close();
  }
  let o = await open('wallet.html', 'Session expired due to inactivity - please log in again');
  t('idle too long: Sign in', /\/login/.test(o.pg.url())); await o.ctx.close();
  o = await open('pay.html?code=aaaa1111', 'Session expired or invalid');
  t('a payment link: Sign in, and the link is remembered', /\/login/.test(o.pg.url()) && (await o.pg.evaluate(() => sessionStorage.getItem('ep_return'))) === 'pay.html?code=aaaa1111'); await o.ctx.close();
  o = await open('wallet.html', 'Your Etel-ID password is wrong');
  t('another 401 does not sign the person out', /wallet/.test(o.pg.url()) && !/\/login/.test(o.pg.url()) && (await tok(o.pg)) === 'old'); await o.ctx.close();
  o = await open('login.html', 'Session expired or invalid', false);
  t('signed out: Sign in stays, with no loop', /\/login/.test(o.pg.url()) && await o.pg.isVisible('#ep-sso-btn')); await o.ctx.close();
  await b.close(); srv.close();
  console.log(pass + ' passed, ' + fails.length + ' failed'); fails.forEach(f => console.log('  FAIL ' + f)); process.exit(fails.length ? 1 : 0);
})();
