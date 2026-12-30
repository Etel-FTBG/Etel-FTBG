// Admin > Settings > Owner tools > "Etel-ID roles" (js/admin-role-sync.js). Real admin.html, mocked API. By hand, not in CI.   node delivery/tests/ui_role_sync.js
const { chromium } = require('playwright'); const http = require('http'); const fs = require('fs'); const path = require('path');
let pass = 0; const fails = []; const t = (n, c, x) => { if (c) pass++; else fails.push(n + (x ? ' -> ' + x : '')); };
const ROOT = path.join(__dirname, '..', '..');
const MIME = { '.html': 'text/html', '.js': 'application/javascript', '.css': 'text/css', '.json': 'application/json', '.png': 'image/png', '.svg': 'image/svg+xml', '.webp': 'image/webp' };
const srv = http.createServer((q, r) => { let p = path.join(ROOT, decodeURIComponent(q.url.split('?')[0])); if (!p.startsWith(ROOT) || !fs.existsSync(p) || fs.statSync(p).isDirectory()) { r.statusCode = 404; return r.end(); } r.setHeader('Content-Type', MIME[path.extname(p)] || 'application/octet-stream'); fs.createReadStream(p).pipe(r); });
(async () => {
  await new Promise(r => srv.listen(0, r)); const HOST = 'http://127.0.0.1:' + srv.address().port; const b = await chromium.launch();
  for (const mode of [{ n: 'desktop', w: 1300, h: 900, th: 'dark' }, { n: 'phone', w: 390, h: 844, th: 'light' }]) {
    const n = mode.n; let RUN = { people: 4, sent: 3, failed: 0, nomember: 1, why: '', stopped: false, granted: 3, revoked: 0 }; const calls = [];
    const ctx = await b.newContext({ viewport: { width: mode.w, height: mode.h }, serviceWorkers: 'block', colorScheme: mode.th });
    await ctx.addInitScript(() => { window.ETEL_CAPS = ['*']; try { localStorage.setItem('etel_token', 't'); localStorage.setItem('etel_user', JSON.stringify({ id: 1, name: 'Owner', role: 'admin' })); } catch (e) {} });
    const p = await ctx.newPage(); const errs = []; p.on('pageerror', e => { if (!/admin-home\.js/.test(e.stack || '')) errs.push(e.message); });
    await p.route('**/api/boot.php**', r => { let d = {}; try { d = JSON.parse(r.request().postData() || '{}'); } catch (e) {} const a = d.action; let data = {}, ok = true, msg = '';
      if (a === 'admin_get_my_capabilities') data = { capabilities: ['*'], role: 'admin' };
      else if (a === 'admin_get_role_sync') data = { granted: 2, revoked: 1, nomember: 1, apps: { courier: 'Courier' } };
      else if (a === 'admin_run_role_sync') { calls.push(d); data = RUN; }
      else if (a === 'admin_live_ops') data = { now: {}, speed: {} };
      r.fulfill({ contentType: 'application/json', body: JSON.stringify(ok ? { success: true, data } : { success: false, message: msg }) }); });
    await p.goto(HOST + '/delivery/admin.html', { waitUntil: 'load' }); await p.waitForTimeout(2300);
    await p.evaluate(() => { const nv = document.querySelector('.nav-item[data-page="settings"]'); switchPage('settings', nv); }); await p.waitForTimeout(600);
    await p.evaluate(() => { const b = document.querySelector('[data-seg="sxtab"][data-val="owner"]'); if (b) b.click(); }); await p.waitForTimeout(900);
    t(n + ': the box is inside Settings > Owner tools and shows', await p.evaluate(() => { const g = document.querySelector('#role-sync-box'); if (!g || !g.closest('[data-grp="owner"]')) return false; const r = g.getBoundingClientRect(); return r.width > 0 && r.height > 0; }));
    await p.locator('#role-sync-box').scrollIntoViewIfNeeded(); await p.waitForTimeout(600);
    const T = await p.innerText('#role-sync-box');
    t(n + ': it explains the sync and says no staff or admin role can be given', /Courier, Service Giver, Agent and Equb/.test(T) && /cannot give anyone a staff or admin role/.test(T) && /sync_app_role/.test(T));
    t(n + ': it shows how many roles Etel-ID has', /In Etel-ID now: 2 roles given, 1 with no Etel-ID account yet/.test(await p.innerText('#rsync-msg')));
    await p.click('#rsync-run'); await p.waitForTimeout(500);
    t(n + ': the button runs the sync and says what happened', calls.length === 1 && /Checked 4 people\. Sent 3 changes\./.test(await p.innerText('#rsync-msg')) && /In Etel-ID now: 3 roles given/.test(await p.innerText('#rsync-msg')) && !(await p.evaluate(() => document.getElementById('rsync-run').disabled)));
    RUN = { people: 5, sent: 0, failed: 5, nomember: 0, why: 'Etel-ID refused the key. Give the Delivery key the scope sync_app_role (or use the master key) in Etel-ID wp-config.php.', stopped: true, granted: 0, revoked: 0 };
    await p.click('#rsync-run'); await p.waitForTimeout(500);
    const m = await p.innerText('#rsync-msg');
    t(n + ': a refused key is shown in words, in red, with "Stopped early"', /5 could not be sent/.test(m) && /scope sync_app_role/.test(m) && /Stopped early/.test(m) && await p.evaluate(() => document.getElementById('rsync-msg').style.color !== ''));
    const small = await p.evaluate(() => { const r = document.getElementById('rsync-run').getBoundingClientRect(); return Math.round(r.height); });
    if (process.env.SHOTS) await p.locator('#role-sync-box').screenshot({ path: path.join(process.env.SHOTS, 'rolesync-' + n + '.png') }).catch(() => {});
    t(n + ': the button is big enough to tap (' + small + 'px)', small >= 36);
    t(n + ': no sideways scroll, no script error', await p.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth + 1) && errs.length === 0, JSON.stringify(errs));
    await ctx.close();
  }
  await b.close(); srv.close();
  console.log(pass + ' ok, ' + fails.length + ' failed'); fails.forEach(f => console.log('FAIL ' + f)); process.exit(fails.length ? 1 : 0);
})();
