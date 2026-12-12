// Audit I11: a staff member who must set up two-step sign-in is GUIDED: the panel explains it is required, shows Step 1/2/3 of 3,
// cannot be closed away (the dashboard would just show errors), has a Sign out way out, and reloads the page when done.
// Mocked API. Needs Playwright (node).   node delivery/tests/ui_2fa_required_guide.js
const { chromium } = require('playwright'); const http = require('http'); const fs = require('fs'); const path = require('path');
let pass = 0; const fails = []; const t = (n, c, x) => { if (c) pass++; else fails.push(n + (x ? ' -> ' + x : '')); };
const ROOT = path.join(__dirname, '..', '..');
const MIME = { '.html': 'text/html', '.js': 'application/javascript', '.css': 'text/css' };
const srv = http.createServer((q, r) => { let p = path.join(ROOT, decodeURIComponent(q.url.split('?')[0])); if (!p.startsWith(ROOT) || !fs.existsSync(p) || fs.statSync(p).isDirectory()) { r.writeHead(404); return r.end('no'); } r.writeHead(200, { 'Content-Type': MIME[path.extname(p)] || 'application/octet-stream' }); fs.createReadStream(p).pipe(r); });
(async () => {
  await new Promise(r => srv.listen(0, r)); const HOST = 'http://127.0.0.1:' + srv.address().port; const b = await chromium.launch();
  const ctx = await b.newContext({ viewport: { width: 420, height: 800 }, serviceWorkers: 'block' });
  await ctx.addInitScript(() => { try { if (sessionStorage.getItem('seeded')) return; sessionStorage.setItem('seeded', '1'); localStorage.setItem('etel_token', 't'); localStorage.setItem('etel_user', '{"id":1,"role":"admin"}'); } catch (e) {} });
  const p = await ctx.newPage(); const errs = []; let pageHits = 0, loginHits = 0, enabled = false;
  p.on('pageerror', e => errs.push(e.message));
  await p.route('**/delivery/page2fa.html', r => { pageHits++; r.fulfill({ contentType: 'text/html', body: '<!doctype html><html><body><button id="x" onclick="fetch(\'/delivery/api/boot.php\',{method:\'POST\',body:JSON.stringify({action:\'admin_get_stats\'})})">go</button><script src="js/etel-2fa-settings.js" defer></script></body></html>' }); });
  await p.route('**/delivery/admin-login.html', r => { loginHits++; r.fulfill({ contentType: 'text/html', body: '<html><body>login</body></html>' }); });
  await p.route('**/api/boot.php**', r => { let d = {}; try { d = JSON.parse(r.request().postData() || '{}'); } catch (e) {} const a = d.action;
    if (a === 'admin_get_stats') return r.fulfill({ status: 403, contentType: 'application/json', body: JSON.stringify({ success: false, code: '2fa_setup_required', message: 'Two-step sign-in is required' }) });
    let data = {};
    if (a === 'user_2fa_status') data = { enabled: enabled, backup_codes_left: 8 };
    else if (a === 'user_2fa_begin') data = { secret: 'ABCD EFGH', secret_raw: 'ABCDEFGH', otpauth: 'otpauth://totp/Etel:x?secret=ABCDEFGH' };
    else if (a === 'user_2fa_enable') { enabled = true; data = { backup_codes: ['aaaa-1111', 'bbbb-2222'] }; }
    r.fulfill({ contentType: 'application/json', body: JSON.stringify({ success: true, data }) }); });
  await p.goto(HOST + '/delivery/page2fa.html', { waitUntil: 'load' });
  await p.evaluate(() => document.getElementById('x').click()); await p.waitForTimeout(800);
  const panel = async () => (await p.innerText('[data-etel-2fa-host] >> .card').catch(() => ''));
  let txt = await panel();
  t('the panel opens by itself on 2fa_setup_required', /Two-step sign-in/.test(txt), txt.slice(0, 80));
  t('it says two-step is required for this account (not optional)', /required/i.test(txt), txt.slice(0, 200));
  t('it shows Step 1 of 3 (get an authenticator app)', /Step 1 of 3/.test(txt), txt.slice(0, 200));
  t('it names real authenticator apps', /Google Authenticator/.test(txt));
  t('there is NO close button while it is required', (await p.locator('[data-etel-2fa-host] >> .x').isVisible().catch(() => false)) === false);
  await p.keyboard.press('Escape'); await p.waitForTimeout(150);
  t('Escape does not close it', await p.locator('[data-etel-2fa-host] >> .card').isVisible());
  await p.mouse.click(5, 5); await p.waitForTimeout(150);
  t('tapping outside does not close it', await p.locator('[data-etel-2fa-host] >> .card').isVisible());
  t('a Sign out button is offered as the way out', await p.locator('[data-etel-2fa-host] >> #signout').count() === 1);
  if (!(await p.locator('[data-etel-2fa-host] >> .card').isVisible())) await p.evaluate(() => window.Etel2FASettings.open());   // the old panel closed itself above
  await p.locator('[data-etel-2fa-host] >> #go').click({ timeout: 3000 }).catch(() => {}); await p.waitForTimeout(500);
  txt = await panel();
  t('after Start: Step 2 of 3 shows the setup key', /Step 2 of 3/.test(txt) && /ABCD EFGH/.test(txt), txt.slice(0, 200));
  await p.locator('[data-etel-2fa-host] >> #code').fill('123456', { timeout: 3000 }).catch(() => {}); await p.locator('[data-etel-2fa-host] >> #ok').click({ timeout: 3000 }).catch(() => {}); await p.waitForTimeout(500);
  txt = await panel();
  t('after the code: Step 3 of 3 shows the backup codes', /Step 3 of 3/.test(txt) && /aaaa-1111/.test(txt), txt.slice(0, 200));
  const before = pageHits;
  await p.locator('[data-etel-2fa-host] >> #done').click({ timeout: 3000 }).catch(() => {}); await p.waitForTimeout(1200);
  t('"I saved them" reloads the page so the dashboard works at once', pageHits === before + 1, pageHits + ' vs ' + before);
  // a second visit: Sign out
  enabled = false; await p.evaluate(() => document.getElementById('x').click()); await p.waitForTimeout(800);
  await p.locator('[data-etel-2fa-host] >> #signout').click({ timeout: 3000 }).catch(() => {}); await p.waitForTimeout(800);
  t('Sign out clears the saved sign-in and goes to the Admin login page', loginHits >= 1 && (await p.evaluate(() => localStorage.getItem('etel_token'))) === null, 'loginHits=' + loginHits);
  // from the normal menu (not required): the old behaviour stays, it can be closed
  await p.goto(HOST + '/delivery/page2fa.html', { waitUntil: 'load' });
  await p.evaluate(() => { localStorage.setItem('etel_token', 't'); window.Etel2FASettings.open(); }); await p.waitForTimeout(500);
  t('opened from the menu it keeps its close button', await p.locator('[data-etel-2fa-host] >> .x').isVisible());
  t('no page errors', errs.length === 0, errs.join(' | '));
  await b.close(); srv.close();
  console.log(fails.length ? 'FAILED ' + fails.length + '\n  ' + fails.join('\n  ') : 'ok'); console.log('PASSED: ' + pass + ' FAILED: ' + fails.length); process.exit(fails.length ? 1 : 0);
})();
