// Staff and demo accounts have no EtelID: the admin sign-in page must fall back to the plain phone + password sign-in.
// Real page, fake API.   NODE_PATH=/opt/node22/lib/node_modules node delivery/tests/ui_admin_login_staff.js
const { chromium } = require('playwright'); const http = require('http'); const fs = require('fs'); const path = require('path');
let pass = 0; const fails = []; const t = (n, c, x) => { if (c) pass++; else fails.push(n + (x ? ' -> ' + x : '')); };
const ROOT = path.join(__dirname, '..', '..');
const MIME = { '.html': 'text/html', '.js': 'application/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.webp': 'image/webp' };
const srv = http.createServer((q, r) => { const f = path.join(ROOT, decodeURIComponent(q.url.split('?')[0]).replace(/\.\./g, '')); fs.readFile(f, (e, d) => { if (e) { r.statusCode = 404; r.end(); } else { r.setHeader('Content-Type', MIME[path.extname(f)] || 'application/octet-stream'); r.end(d); } }); });
(async () => {
  await new Promise(res => srv.listen(0, '127.0.0.1', res)); const HOST = 'http://127.0.0.1:' + srv.address().port; const b = await chromium.launch();
  async function run(fake) {
    const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, serviceWorkers: 'block' }); const pg = await ctx.newPage();
    await pg.route('**/*', r => { const u = r.request().url(); if (u.indexOf(HOST) === 0) return r.continue(); return r.abort(); });
    await pg.goto(HOST + '/delivery/admin-login.html', { waitUntil: 'domcontentloaded' });
    await pg.waitForFunction(() => typeof doEtelIdLogin === 'function' && typeof api === 'function');
    const out = await pg.evaluate(async (fake) => {
      window.__calls = []; window.__saved = null; window.__shown = [];
      window.api = async (a, body) => { window.__calls.push([a, JSON.stringify(body)]); return fake[a] || { success: false, message: 'x' }; };
      Auth.save = function (d) { window.__saved = d; };
      Auth.getUser = function () { return window.__saved && window.__saved.user; };
      window.showAlert = function (m) { window.__shown.push(m); };
      document.getElementById('inp-phone').value = '0900100001'; document.getElementById('inp-pw').value = 'pw-test-1234';
      await doEtelIdLogin();
      return { calls: window.__calls, saved: window.__saved, shown: window.__shown };
    }, fake);
    await ctx.close(); return out;
  }
  const noEid = { success: false, message: 'No EtelID account found for that identifier.' };
  // 1 demo staff account: no EtelID, plain login works
  let o = await run({ admin_etelid_login: noEid, login: ({ success: true, data: { token: 'tk', user: { id: 1, role: 'admin', staff_role: 'General Manager' } } }) });
  t('tries EtelID first', o.calls[0] && o.calls[0][0] === 'admin_etelid_login');
  t('falls back to the plain login', o.calls[1] && o.calls[1][0] === 'login', JSON.stringify(o.calls));
  t('plain login sends phone and password', o.calls[1] && /"phone":"0900100001"/.test(o.calls[1][1]) && /"password":"pw-test-1234"/.test(o.calls[1][1]));
  t('the session is saved', !!(o.saved && o.saved.token === 'tk'));
  // 2 wrong password: shows the plain login error, nothing saved
  o = await run({ admin_etelid_login: noEid, login: ({ success: false, message: 'Incorrect phone number or password' }) });
  t('wrong password shows the plain error', o.shown.indexOf('Incorrect phone number or password') >= 0, JSON.stringify(o.shown));
  t('wrong password saves nothing', !o.saved);
  // 3 a non-admin account is refused by the page
  o = await run({ admin_etelid_login: noEid, login: ({ success: true, data: { token: 'tk', user: { id: 2, role: 'customer' } } }) });
  t('non-admin is refused', o.shown.indexOf('This sign-in is for administrators only.') >= 0, JSON.stringify(o.shown));
  // 4 a real EtelID admin never reaches the plain login
  o = await run({ admin_etelid_login: ({ success: true, data: { token: 'tk', user: { id: 3, role: 'admin' } } }), login: { success: false } });
  t('EtelID admin does not use the fallback', o.calls.length === 1 && o.calls[0][0] === 'admin_etelid_login', JSON.stringify(o.calls));
  // 5 another EtelID error (wrong password) does not fall back
  o = await run({ admin_etelid_login: ({ success: false, message: 'Incorrect password' }), login: { success: true, data: { token: 'x', user: { role: 'admin' } } } });
  t('other EtelID errors do not fall back', o.calls.length === 1 && !o.saved, JSON.stringify(o.calls));
  await b.close(); srv.close();
  console.log(fails.length ? fails.join('\n') + '\n' + fails.length + ' FAILED' : 'ALL PASS\n' + pass + ' checks passed'); process.exit(fails.length ? 1 : 0);
})();
