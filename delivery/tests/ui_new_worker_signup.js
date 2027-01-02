// A new person (signed in, role customer) who opens Courier, Driver or Service Giver gets that job's registration, not the sign-in page.
// Real pages, mocked API. Needs Playwright.   node delivery/tests/ui_new_worker_signup.js   (ETEL_ROOT=/older/checkout: fails)
const { chromium } = require('playwright'); const http = require('http'), fs = require('fs'), path = require('path');
let pass = 0; const fails = []; const t = (n, c, x) => { if (c) pass++; else fails.push(n + (x !== undefined ? ' -> ' + JSON.stringify(x) : '')); };
const ROOT = process.env.ETEL_ROOT || path.join(__dirname, '..', '..'), WEB = path.join(ROOT, 'delivery');
const MIME = { '.html': 'text/html', '.js': 'application/javascript', '.css': 'text/css', '.json': 'application/json', '.png': 'image/png', '.svg': 'image/svg+xml', '.webp': 'image/webp' };
const srv = http.createServer((q, r) => { let p = path.join(ROOT, decodeURIComponent(q.url.split('?')[0]));
  if (/delivery\/courier\/?$/.test(p)) p = path.join(WEB, 'courier', 'courier-index.html'); else if (/\/$/.test(p)) p = path.join(p, 'index.html');
  if (!p.startsWith(ROOT) || !fs.existsSync(p) || fs.statSync(p).isDirectory()) { r.statusCode = 404; return r.end(); }
  r.setHeader('Content-Type', MIME[path.extname(p)] || 'application/octet-stream'); fs.createReadStream(p).pipe(r); });
async function open(b, url, user, o) {
  o = o || {}; const ctx = await b.newContext({ viewport: { width: o.w || 390, height: 780 }, serviceWorkers: 'block' });
  await ctx.addInitScript(([u, lg, th]) => { if (sessionStorage.getItem('seeded')) return; sessionStorage.setItem('seeded', '1'); localStorage.setItem('etel_lang', lg); localStorage.setItem('etel_theme', th);
    if (u) { localStorage.setItem('etel_token', 'tk'); localStorage.setItem('etel_user', JSON.stringify(u)); } }, [user, o.lang || 'en', o.theme || 'light']);
  const p = await ctx.newPage();
  await p.route(/^https?:\/\/(?!127\.0\.0\.1)/, r => r.abort());
  await p.route('**/api/boot.php**', r => { let a = new URL(r.request().url()).searchParams.get('action'); if (!a) { try { a = JSON.parse(r.request().postData() || '{}').action; } catch (e) {} }
    let data = {}; if (a === 'work_apply_status') data = { role: o.serverRole || 'customer', state: 'none' };
    if (a === 'login' || a === 'etelid_login' || a === 'sg_login') data = { token: 'tk', user: { id: 7, role: o.loginRole || 'customer', name: 'Selam' } };
    r.fulfill({ contentType: 'application/json', body: JSON.stringify({ success: true, data }) }); });
  await p.goto(HOST + '/delivery/' + url); await p.waitForTimeout(o.wait || 1800);
  return { p, ctx, at: () => p.url().split('/delivery/')[1] };
}
let HOST = '';
const NEW = { id: 7, role: 'customer', name: 'Selam' }; const token = p => p.evaluate(() => localStorage.getItem('etel_token'));
(async () => {
  await new Promise(r => srv.listen(0, r)); HOST = 'http://127.0.0.1:' + srv.address().port; const b = await chromium.launch(); let r;
  r = await open(b, 'courier/', NEW);
  t('new person opens Courier: the courier registration form', r.at() === 'apply.html?job=courier' && !!(await r.p.$('#wa-vt')), r.at()); t('...and stays signed in', await token(r.p) === 'tk'); await r.ctx.close();
  r = await open(b, 'servicegiver.html', NEW);
  t('new person opens Service Giver: the business form', r.at() === 'apply.html?job=business' && /business name/i.test(await r.p.innerText('#wa')), r.at()); t('...and stays signed in', await token(r.p) === 'tk'); await r.ctx.close();
  r = await open(b, 'apply.html?job=driver', NEW);
  t('Driver registration opens the Driver app form', r.at() === 'driver/', r.at()); await r.ctx.close();
  for (const [job, want] of [['driver', 'driver/'], ['courier', 'apply.html?job=courier'], ['service_giver', 'apply.html?job=business']]) {
    r = await open(b, 'login.html?role=' + job, null);
    const link = await r.p.getAttribute('#si-job', 'href').catch(() => null);
    t(job + ': the sign-in page has a register button', link === 'apply.html?job=' + (job === 'service_giver' ? 'business' : job), link);
    await r.p.fill('#inp-phone', '0911000000'); await r.p.fill('#inp-pw', 'password1'); await r.p.click('#del-etelid-btn'); await r.p.waitForTimeout(2800);
    t(job + ': a new person who signs in there goes to registration, not the customer app', r.at() === want, r.at()); await r.ctx.close();
  }
  for (const job of ['driver', 'courier']) {
    r = await open(b, 'login.html?role=' + job, NEW, { wait: 2600 });
    t(job + ': already signed in and new: the sign-in page passes them to registration', r.at() === (job === 'driver' ? 'driver/' : 'apply.html?job=courier'), r.at()); await r.ctx.close();
  }
  r = await open(b, 'courier/', { id: 7, role: 'courier', name: 'C' }); t('a courier still opens Courier', /^courier\//.test(r.at()), r.at()); await r.ctx.close();
  r = await open(b, 'courier/', null); t('signed out still goes to sign-in', /^login\.html\?role=courier/.test(r.at()), r.at()); await r.ctx.close();
  r = await open(b, 'apply.html?job=courier', NEW, { serverRole: 'courier' });
  t('approved since sign-in: the saved role is refreshed', await r.p.evaluate(() => JSON.parse(localStorage.getItem('etel_user')).role) === 'courier'); await r.ctx.close();
  if (process.env.SHOT) for (const [W, th, lg] of [[390, 'light', 'en'], [390, 'dark', 'en'], [360, 'light', 'am'], [360, 'dark', 'am']]) {
    for (const [n, u, usr] of [['form', 'courier/', NEW], ['signin', 'login.html?role=driver', null]]) { r = await open(b, u, usr, { w: W, theme: th, lang: lg }); await r.p.screenshot({ path: process.env.SHOT + '/' + n + '-' + W + '-' + th + '-' + lg + '.png' }); await r.ctx.close(); }
  }
  await b.close(); srv.close();
  console.log(fails.length ? 'FAILED:\n' + fails.join('\n') : 'ok'); console.log('PASSED: ' + pass + ' FAILED: ' + fails.length); process.exit(fails.length ? 1 : 0);
})();
