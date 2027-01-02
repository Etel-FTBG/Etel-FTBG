/* "Sell on ETEL": the page, the language switch, and the way from it to the business form (signed out, then signed in). */
const { chromium } = require('playwright');
const http = require('http'), fs = require('fs'), path = require('path');
const ROOT = path.join(__dirname, '..');
const TYPES = { html: 'text/html; charset=utf-8', js: 'text/javascript', css: 'text/css', webp: 'image/webp', png: 'image/png', svg: 'image/svg+xml' };
let fail = 0;
const t = (ok, name) => { console.log((ok ? 'ok   ' : 'FAIL ') + name); if (!ok) fail++; };
(async () => {
  const srv = http.createServer((q, s) => {
    const url = q.url.split('?')[0];
    if (url.indexOf('boot.php') >= 0) { s.setHeader('content-type', 'application/json'); return s.end(JSON.stringify({ success: true, data: { role: 'customer', state: 'none' } })); }
    let f = path.join(ROOT, url === '/' ? 'sell.html' : url);
    if (!fs.existsSync(f) && fs.existsSync(f + '.html')) f += '.html';
    if (!f.startsWith(ROOT) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { s.statusCode = 404; return s.end('no'); }
    s.setHeader('content-type', TYPES[f.split('.').pop()] || 'application/octet-stream'); s.end(fs.readFileSync(f));
  }).listen(0);
  const base = 'http://127.0.0.1:' + srv.address().port + '/';
  const b = await chromium.launch();
  const pg = await b.newPage({ viewport: { width: 360, height: 760 }, serviceWorkers: 'block' });
  const errors = []; pg.on('pageerror', (e) => errors.push(e.message));
  await pg.goto(base);
  t(await pg.isVisible('text=Sell your food and goods on ETEL'), 'the page shows');
  t(await pg.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth), 'no sideways scroll on a 360 px phone');
  if (process.env.SHOT) await pg.screenshot({ path: process.env.SHOT });
  await pg.click('#lang');
  t((await pg.textContent('h1')).indexOf('በETEL') > 0, 'Amharic');
  await pg.click('#lang');
  t((await pg.textContent('h1')) === 'Sell your food and goods on ETEL', 'English again');
  await pg.click('.hero >> text=Register your business');
  await pg.waitForSelector('#wa-signin');
  t(true, 'signed out: asks to sign in');
  /* after the sign-in the customer page returns to apply.html WITHOUT ?job=business */
  await pg.evaluate(() => { localStorage.setItem('etel_token', 'x'); localStorage.setItem('etel_user', JSON.stringify({ id: 1, role: 'customer' })); });
  await pg.goto(base + 'apply.html');
  await pg.waitForSelector('#wa-biz', { timeout: 5000 }).catch(() => {});
  t(await pg.isVisible('#wa-biz'), 'signed in: the business form opens');
  await pg.goto(base + 'apply.html');
  await pg.waitForSelector('#wa-courier');
  t(!(await pg.isVisible('#wa-biz')), 'a later plain visit shows the choice again');
  t(errors.length === 0, 'no page errors ' + errors.join(' | '));
  await b.close(); srv.close();
  process.exit(fail ? 1 : 0);
})();
