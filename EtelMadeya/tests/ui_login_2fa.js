// Etel Madeya admin and controller sign-in: when the server answers "requires_2fa" the page must show a box for the
// authenticator code, send it as totp_code on the next try, and sign in. Real pages and scripts, fake API.
//   NODE_PATH=/opt/node22/lib/node_modules node EtelMadeya/tests/ui_login_2fa.js
const { chromium } = require('playwright'); const http = require('http'); const fs = require('fs'); const path = require('path');
let pass = 0; const fails = []; const t = (n, c, x) => { if (c) pass++; else fails.push(n + (x ? ' -> ' + x : '')); };
const ROOT = path.join(__dirname, '..', '..');
const MIME = { '.html': 'text/html', '.php': 'text/html', '.js': 'application/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.webp': 'image/webp' };
const srv = http.createServer((q, r) => {
  const f = path.join(ROOT, decodeURIComponent(q.url.split('?')[0]).replace(/\.\./g, ''));
  fs.readFile(f, (e, d) => {
    if (e) { r.statusCode = 404; r.end(); return; }
    r.setHeader('Content-Type', (MIME[path.extname(f)] || 'application/octet-stream') + (f.endsWith('.php') ? '; charset=utf-8' : ''));
    r.end(f.endsWith('.php') ? d.toString('utf8').replace(/<\?php[\s\S]*?\?>/g, '') : d);
  });
});
const PAGES = [
  { name: 'admin', url: '/EtelMadeya/admin/index.php', action: 'admin_etelid_login', ok: { success: true, admin: { full_name: 'Test Admin' } } },
  { name: 'controller', url: '/EtelMadeya/controller.php', action: 'controller_etelid_login', ok: { success: true, controller: { full_name: 'Test Controller' } } }
];
(async () => {
  await new Promise(res => srv.listen(0, '127.0.0.1', res)); const HOST = 'http://127.0.0.1:' + srv.address().port; const b = await chromium.launch();
  for (const P of PAGES) {
    const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, serviceWorkers: 'block' }); const pg = await ctx.newPage();
    const calls = [];
    await pg.route('**/*', async r => {
      const u = r.request().url();
      if (u.indexOf(HOST) !== 0) return r.abort();
      if (/\/(api\.php|index\.php\?route=api)/.test(u) || /index\.php\?route=api/.test(u)) {
        const m = r.request().method(); let fields = {};
        if (m === 'POST') { const body = r.request().postData() || ''; body.split(/--[-\w]+/).forEach(part => { const mm = part.match(/name="([^"]+)"\r\n\r\n([\s\S]*?)\r\n$/); if (mm) fields[mm[1]] = mm[2]; }); }
        calls.push(fields);
        if (m !== 'POST') return r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ success: false, authenticated: false }) });
        let resp;
        if (fields.action === P.action) {
          if (!fields.totp_code) resp = { success: false, requires_2fa: true, message: 'Enter the 6-digit code from your authenticator app (or a backup code).' };
          else if (fields.totp_code === '123456') resp = P.ok;
          else resp = { success: false, requires_2fa: true, message: 'That code is not right.' };
        } else resp = { success: false };
        return r.fulfill({ status: resp.success ? 200 : 401, contentType: 'application/json', body: JSON.stringify(resp) });
      }
      return r.continue();
    });
    await pg.goto(HOST + P.url, { waitUntil: 'domcontentloaded' });
    await pg.waitForSelector('#etelidIdentifier', { state: 'visible' });
    const hidden0 = await pg.evaluate(() => { const r = document.getElementById('etelidCodeRow'); return !!r && getComputedStyle(r).display === 'none'; });
    t(P.name + ': the code box exists and starts hidden', hidden0);
    await pg.fill('#etelidIdentifier', '0924445206'); await pg.fill('#etelidPassword', 'a-password-1');
    await pg.click('#etelidLoginForm button[type=submit]');
    await pg.waitForFunction(() => { const r = document.getElementById('etelidCodeRow'); return r && getComputedStyle(r).display !== 'none'; }, null, { timeout: 4000 }).catch(() => {});
    const shown = await pg.evaluate(() => { const r = document.getElementById('etelidCodeRow'); return !!r && getComputedStyle(r).display !== 'none'; });
    t(P.name + ': the code box appears when the server asks for it', shown);
    t(P.name + ': the first try sends no code', calls.some(c => c.action === P.action && !c.totp_code));
    const focused = await pg.evaluate(() => document.activeElement && document.activeElement.id);
    t(P.name + ': the code box has the cursor', focused === 'etelidCode', focused);
    // wrong code keeps the box and shows the message
    await pg.fill('#etelidCode', '000000'); await pg.click('#etelidLoginForm button[type=submit]');
    await pg.waitForFunction(() => /not right/.test((document.getElementById('loginError') || {}).textContent || ''), null, { timeout: 4000 }).catch(() => {});
    t(P.name + ': a wrong code shows the error', /not right/.test(await pg.textContent('#loginError')));
    t(P.name + ': the box stays after a wrong code', await pg.evaluate(() => getComputedStyle(document.getElementById('etelidCodeRow')).display !== 'none'));
    // right code signs in
    await pg.fill('#etelidCode', '123456'); await pg.click('#etelidLoginForm button[type=submit]');
    await pg.waitForFunction(() => getComputedStyle(document.getElementById('loginScreen')).display === 'none', null, { timeout: 4000 }).catch(() => {});
    t(P.name + ': the right code is sent as totp_code', calls.some(c => c.action === P.action && c.totp_code === '123456'), JSON.stringify(calls.filter(c => c.action === P.action)));
    t(P.name + ': the right code signs in', await pg.evaluate(() => getComputedStyle(document.getElementById('loginScreen')).display === 'none'));
    await ctx.close();
  }
  await b.close(); srv.close();
  console.log(fails.length ? fails.join('\n') + '\n' + fails.length + ' FAILED' : 'ALL PASS\n' + pass + ' checks passed'); process.exit(fails.length ? 1 : 0);
})();
