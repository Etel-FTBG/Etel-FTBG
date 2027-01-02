// Coming Soon is ON: a new driver, courier or shop can still register from the Coming Soon screen to "Application sent"; other pages stay covered.
// Real pages; the API is mocked and refuses everything that lib/soon_signup.php does not open. Needs Playwright and php.
//   node delivery/tests/ui_soon_signup.js   (ETEL_ROOT=/older/checkout: fails)
const { chromium } = require('playwright'); const http = require('http'), fs = require('fs'), path = require('path'), cp = require('child_process');
let pass = 0; const fails = []; const t = (n, c, x) => { if (c) pass++; else fails.push(n + (x !== undefined ? ' -> ' + JSON.stringify(x) : '')); };
const ROOT = process.env.ETEL_ROOT || path.join(__dirname, '..', '..');
const LIB = path.join(ROOT, 'delivery/api/lib/soon_signup.php');
const OPEN = fs.existsSync(LIB) ? JSON.parse(cp.execFileSync('php', ['-r', 'require ' + JSON.stringify(LIB) + '; echo json_encode(etel_soon_signup_actions());']).toString()) : [];
const MIME = { '.html': 'text/html', '.js': 'application/javascript', '.css': 'text/css', '.json': 'application/json', '.png': 'image/png', '.svg': 'image/svg+xml', '.webp': 'image/webp' };
const srv = http.createServer((q, r) => { let p = path.join(ROOT, decodeURIComponent(q.url.split('?')[0])); if (/\/$/.test(p)) p = path.join(p, 'index.html');
  if (!p.startsWith(ROOT) || !fs.existsSync(p) || fs.statSync(p).isDirectory()) { r.statusCode = 404; return r.end(); }
  r.setHeader('Content-Type', MIME[path.extname(p)] || 'application/octet-stream'); fs.createReadStream(p).pipe(r); });
let HOST = '';
async function start(b, { user, on = true } = {}) {
  const ctx = await b.newContext({ viewport: { width: 390, height: 780 }, serviceWorkers: 'block', reducedMotion: 'reduce' });
  await ctx.addInitScript(u => { if (sessionStorage.getItem('seeded')) return; sessionStorage.setItem('seeded', '1'); if (u) { localStorage.setItem('etel_token', 'tk'); localStorage.setItem('etel_user', JSON.stringify(u)); } }, user || null);
  const p = await ctx.newPage(); const refused = [], errs = []; let sent = null;
  p.on('pageerror', e => errs.push(e.message));
  await p.route(/^https?:\/\/(?!127\.0\.0\.1)/, r => r.abort());
  await p.route('**/EtelGroup/api/soon_status.php', r => r.fulfill({ contentType: 'application/json', body: JSON.stringify(on ? { on: true, allowed: false, message_en: 'Soon', message_am: '' } : { on: false, allowed: true }) }));
  await p.route('**/api/upload.php', r => r.fulfill({ contentType: 'application/json', body: JSON.stringify({ success: true, data: { url: '/uploads/x.png' } }) }));
  await p.route('**/api/boot.php**', r => { let a = new URL(r.request().url()).searchParams.get('action'), body = {}; try { body = JSON.parse(r.request().postData() || '{}'); } catch (e) {} a = a || body.action;
    if (on && !OPEN.includes(a)) { refused.push(a); return r.fulfill({ status: 503, contentType: 'application/json', body: JSON.stringify({ success: false, coming_soon: true, code: 'coming_soon', message: 'Soon' }) }); }
    let data = {}; if (a === 'work_apply_status') data = { role: (user && user.role) || 'customer', state: 'none' };
    if (a === 'work_apply_driver_info') data = { name: 'Abel', has_dob: true, has_photo: true, types: ['bajaj', 'moto'] };
    if (a === 'work_apply_driver') sent = body;
    if (a === 'etelid_login' || a === 'work_apply_sso') data = { token: 'tk', user: { id: 7, role: 'customer', name: 'Selam' } };
    if (/^work_apply_(courier|business)$/.test(a)) sent = body;
    r.fulfill({ contentType: 'application/json', body: JSON.stringify({ success: true, data }) }); });
  const covered = () => p.evaluate(() => !!document.getElementById('etel-soon'));
  const go = async (u) => { await p.goto(HOST + u); await p.waitForTimeout(1500); };
  return { p, ctx, go, covered, refused, errs, sent: () => sent, at: () => p.url().replace(HOST, '') };
}
(async () => {
  await new Promise(r => srv.listen(0, r)); HOST = 'http://127.0.0.1:' + srv.address().port; const b = await chromium.launch(); let s;

  s = await start(b);
  await s.go('/delivery/login.html');
  t('the plain sign-in page is still covered', await s.covered());
  const reg = await s.p.$('#etel-soon a[href="/delivery/apply.html"]');
  t('the Coming Soon screen has a Register button', !!reg);
  if (reg) {
    await reg.click(); await s.p.waitForTimeout(1500);
    t('Register opens the form page, not covered', s.at() === '/delivery/apply.html' && !(await s.covered()), s.at());
    const link = await s.p.getAttribute('#wa-signin', 'href').catch(() => null);
    t('signed out: sign in for registration', link === 'login.html?apply=1', link);
    const make = await s.p.getAttribute('#wa-create', 'href').catch(() => '') || '';
    t('Etel-ID first: "Create my Etel-ID" goes to Etel-ID (never closed) and knows where to come back', /^\/EtelId\/apply\/\?next=delivery&state=[A-Za-z0-9_-]{32}&return=/.test(make) && decodeURIComponent(make.split('&return=')[1]) === HOST + '/delivery/apply.html', make);
    t('the first screen says Etel-ID comes first, before any Driver/Courier/Business choice', /First: your Etel-ID/.test(await s.p.innerText('#wa')) && !(await s.p.$('#wa-courier, #wa-driver, #wa-business')));
    await s.p.click('#wa-signin'); await s.p.waitForTimeout(1500);
    t('that sign-in page is not covered', s.at() === '/delivery/login.html?apply=1' && !(await s.covered()), s.at());
    await s.p.fill('#inp-phone', '0911000000'); await s.p.fill('#inp-pw', 'password1'); await s.p.click('#del-etelid-btn'); await s.p.waitForTimeout(2500);
    t('after sign-in: back on the form', s.at() === '/delivery/apply.html' && !!(await s.p.$('#wa-courier')), s.at());
    if (await s.p.$('#wa-courier')) {
      await s.p.click('#wa-courier'); await s.p.selectOption('#wa-vt', 'bicycle'); await s.p.click('#wa-send'); await s.p.waitForTimeout(1200);
      const text = await s.p.innerText('#wa');
      t('courier application is sent', !!s.sent() && s.sent().vehicle_type === 'bicycle');
      t('then "Application sent", and no button into a closed app', s.at() === '/delivery/apply.html' && /Application sent/.test(text) && /not open yet/.test(text) && !(await s.p.$('#wa a.gold')), text);
    }
  }
  t('no page errors', s.errs.length === 0, s.errs); await s.ctx.close();

  /* back from a brand new Etel-ID: signed in by the one-time code, straight to the choice */
  const back = async (frag, want) => {
    const s = await start(b); if (want) await s.ctx.addInitScript(w => { if (!sessionStorage.getItem('put')) { sessionStorage.setItem('put', '1'); sessionStorage.setItem('etel_join_state', w); } }, want);
    await s.go('/delivery/apply.html' + frag); return s;
  };
  const code = 'a'.repeat(64), state = 'S'.repeat(32);
  s = await back('#etelid_code=' + code + '&etelid_state=' + state, state);
  t('new Etel-ID: lands signed in on Driver / Courier / Business', !!(await s.p.$('#wa-courier')) && !!(await s.p.$('#wa-driver')) && !!(await s.p.$('#wa-business')) && s.at() === '/delivery/apply.html', await s.p.innerText('#wa'));
  t('...nothing refused while Coming Soon is on', !s.refused.includes('work_apply_sso'), s.refused); await s.ctx.close();
  s = await back('#etelid_code=' + code + '&etelid_state=' + 'X'.repeat(32), state);
  t('a code with someone else\'s state is not used', !(await s.p.$('#wa-courier')) && !!(await s.p.$('#wa-signin')) && await s.p.evaluate(() => !localStorage.getItem('etel_token'))); await s.ctx.close();
  s = await back('#etelid_error=phone_unverified&etelid_state=' + state, state);
  t('phone not verified: said in plain words, with a way to Etel-ID', /Verify your phone number/.test(await s.p.innerText('#wa')) && !!(await s.p.$('a[href="/EtelId/portal/"]'))); await s.ctx.close();

  for (const role of ['driver', 'courier', 'service_giver']) {
    s = await start(b); await s.go('/delivery/login.html?role=' + role);
    t('?role=' + role + ': the sign-in page with its register link is usable', !(await s.covered()) && !!(await s.p.$('#si-job'))); await s.ctx.close();
  }
  s = await start(b, { user: { id: 7, role: 'customer', name: 'Selam' } });   // the ETEL app: already signed in, opens a "Become ..." card
  await s.go('/delivery/apply.html?job=driver&source=app');
  t('app card Become a Driver: the driver form loads', !(await s.covered()) && /Drive with ETEL/.test(await s.p.innerText('#wa')), await s.p.innerText('#wa'));
  t('...with nothing it needs refused', !s.refused.some(a => /^work_apply|^etelid/.test(a || '')), s.refused);
  if (await s.p.$('#wa-plate')) {
    await s.p.click('[data-type="bajaj"]'); await s.p.fill('#wa-plate', '3-1'); await s.p.fill('#wa-lic', 'L-1');
    await s.p.setInputFiles('#wa-lic-photo', { name: 'a.png', mimeType: 'image/png', buffer: Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==', 'base64') });
    await s.p.click('#wa-send'); await s.p.waitForTimeout(1500);
    const text = await s.p.innerText('#wa');
    t('driver application is sent, then "Application sent" without a button into a closed app', !!s.sent() && /Application sent/.test(text) && !(await s.p.$('#wa a.gold')), text);
  } else t('driver application is sent', false);
  await s.ctx.close();
  s = await start(b, { user: { id: 7, role: 'customer', name: 'Selam' } });
  await s.go('/delivery/apply.html?job=business&source=app');
  t('app card Become a Service giver: the shop form loads', !(await s.covered()) && !!(await s.p.$('#wa-biz'))); await s.ctx.close();
  s = await start(b, { user: { id: 7, role: 'customer', name: 'Selam' } }); await s.go('/delivery/customer.html');
  t('the customer app stays covered', await s.covered()); await s.ctx.close();
  s = await start(b, { user: { id: 7, role: 'courier', name: 'C' } }); await s.go('/delivery/apply.html');
  t('an existing courier sees no button into the closed app', !(await s.p.$('#wa a.gold')) && /not open yet/.test(await s.p.innerText('#wa'))); await s.ctx.close();
  s = await start(b, { user: { id: 7, role: 'courier', name: 'C' }, on: false }); await s.go('/delivery/apply.html');
  t('gate OFF: the Open button is there as before', !!(await s.p.$('#wa a.gold'))); await s.ctx.close();

  await b.close(); srv.close();
  console.log(fails.length ? 'FAILED:\n' + fails.join('\n') : 'ok'); console.log('PASSED: ' + pass + ' FAILED: ' + fails.length); process.exit(fails.length ? 1 : 0);
})();
