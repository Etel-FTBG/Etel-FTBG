/* "Sell on ETEL": the page, the language switch, and the way from it to the business form (signed out, then signed in). */
const { chromium } = require('playwright');
const http = require('http'), fs = require('fs'), path = require('path');
const ROOT = path.join(__dirname, '..');
const TYPES = { html: 'text/html; charset=utf-8', js: 'text/javascript', css: 'text/css', webp: 'image/webp', png: 'image/png', svg: 'image/svg+xml' };
let fail = 0, role = 'customer';
const t = (ok, name) => { console.log((ok ? 'ok   ' : 'FAIL ') + name); if (!ok) fail++; };
(async () => {
  const srv = http.createServer((q, s) => {
    const url = q.url.split('?')[0];
    if (url.indexOf('boot.php') >= 0) {
      let got = ''; q.on('data', (d) => { got += d; });
      return q.on('end', () => {
        s.setHeader('content-type', 'application/json');
        const reg = (got + q.url).indexOf('sg_self_register') >= 0;
        if ((got + q.url).indexOf('etelid_login') >= 0) { s.statusCode = 401; return s.end(JSON.stringify({ success: false, message: 'Incorrect EtelID or password' })); }
        if ((got + q.url).indexOf('sg_login') >= 0) return s.end(JSON.stringify({ success: true, data: { token: 'shop-token', user: { id: 9, phone: '+251911000111', role: 'service_giver' } } }));
        if ((got + q.url).indexOf('get_config') >= 0) return s.end(JSON.stringify({ success: true, data: { google_maps_api_key: 'test' } }));
        s.end(JSON.stringify({ success: true, data: reg ? { token: 'new-token', user: { id: 9, phone: '+251911000111', role: 'service_giver' } } : { role: role, state: 'none' } }));
      });
    }
    let f = path.join(ROOT, url === '/' ? 'sell.html' : url);
    if (!fs.existsSync(f) && fs.existsSync(f + '.html')) f += '.html';
    if (!f.startsWith(ROOT) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { s.statusCode = 404; return s.end('no'); }
    s.setHeader('content-type', TYPES[f.split('.').pop()] || 'application/octet-stream'); s.end(fs.readFileSync(f));
  }).listen(0);
  const base = 'http://127.0.0.1:' + srv.address().port + '/';
  const b = await chromium.launch();
  const pg = await b.newPage({ viewport: { width: 360, height: 760 }, serviceWorkers: 'block' });
  await pg.route('https://maps.googleapis.com/**', (r) => r.fulfill({ contentType: 'text/javascript', body: `
    window.google = { maps: {
      Map: function (box) { const h = {}; box.style.background = '#dde6d5'; this.getCenter = () => ({ lat: () => 7.0512, lng: () => 38.485 }); this.addListener = (n, f) => { h[n] = f; }; this.setZoom = this.panTo = this.setCenter = this.setOptions = this.setMapTypeId = () => {}; },
      Marker: function () { this.setPosition = () => {}; }, ControlPosition: {},
      Geocoder: function () { this.geocode = (q, cb) => cb([{ types: [], formatted_address: '2FWR+W8J, Tabor Road, Hawassa' }], 'OK'); } } };
    window.__waMaps();` }));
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
  await pg.waitForSelector('#wa-pw2');
  t(await pg.isVisible('#wa-name') && await pg.isVisible('#wa-biz'), 'signed out: the self-register form opens');
  await pg.click('#wa-send');
  t((await pg.textContent('.err')) === 'Enter your name.', 'an empty form says what is missing');
  await pg.fill('#wa-name', 'Abebe'); await pg.fill('#wa-phone', '0911000111'); await pg.fill('#wa-pw', 'longpassword'); await pg.fill('#wa-pw2', 'longpassword');
  await pg.fill('#wa-biz', 'Abebe Cafe'); await pg.click('.types [data-type=cafe]');
  await pg.click('#wa-send');
  t((await pg.textContent('.err')) === 'Drop a pin on the map.', 'no pin: it asks for one');
  t(await pg.locator('select').count() === 0, 'no area list');
  t((await pg.textContent('#wa-count')) === '2 / 3', 'the progress shows two of three');
  await pg.click('#wa-map');
  await pg.waitForSelector('#epp-ok:not([disabled])');
  await pg.click('#epp-ok');
  t((await pg.textContent('#wa-where')) === 'Tabor Road, Hawassa' && (await pg.textContent('#wa-count')) === '3 / 3', 'the map pin fills the location');
  if (process.env.SHOT_FORM) await pg.screenshot({ path: process.env.SHOT_FORM, fullPage: true });
  await pg.click('#wa-send');
  await pg.waitForSelector('text=Waiting for approval');
  t(await pg.evaluate(() => localStorage.getItem('etel_token') === 'new-token'), 'registered: signed in and waiting for approval');
  /* an admin who is signed in can register a shop and stays signed in as admin */
  await pg.evaluate(() => { localStorage.setItem('etel_token', 'admin-token'); localStorage.setItem('etel_user', JSON.stringify({ id: 2, role: 'admin' })); });
  role = 'admin';
  await pg.goto(base + 'apply.html?job=business');
  await pg.waitForSelector('#wa-pw2');
  t(true, 'signed in as admin: the self-register form, not "can not apply"');
  role = 'customer';
  /* after the sign-in the customer page returns to apply.html WITHOUT ?job=business */
  /* a person with an Etel-ID: the form offers the sign-in, and brings them back to the shop form */
  await pg.evaluate(() => { localStorage.removeItem('etel_token'); localStorage.removeItem('etel_user'); });
  await pg.goto(base + 'apply.html?job=business');
  await pg.click('#wa-etelid');
  await pg.waitForURL('**/login.html');
  await pg.evaluate(() => { localStorage.setItem('etel_token', 'x'); localStorage.setItem('etel_user', JSON.stringify({ id: 1, role: 'customer' })); });
  await pg.goto(base + 'apply.html');
  await pg.waitForSelector('#wa-biz', { timeout: 5000 }).catch(() => {});
  t(await pg.isVisible('#wa-biz'), 'signed in: the business form opens');
  await pg.goto(base + 'apply.html');
  await pg.waitForSelector('#wa-courier');
  t(!(await pg.isVisible('#wa-biz')), 'a later plain visit shows the choice again');
  /* the sign-in page: Etel-ID says no, the shop's phone and password are tried next */
  await pg.evaluate(() => localStorage.clear());
  await pg.goto(base + 'login.html?role=service_giver');
  await pg.fill('#inp-phone', '0911000111'); await pg.fill('#inp-pw', 'longpassword');
  await pg.click('#del-etelid-btn');
  await pg.waitForURL('**/servicegiver.html', { timeout: 8000 }).catch(() => {});
  t(/servicegiver/.test(pg.url()) || await pg.evaluate(() => localStorage.getItem('etel_token') === 'shop-token'), 'a self-registered shop signs in on the sign-in page');
  /* keep this test last: the business app may move the page on */
  t(errors.length === 0, 'no page errors ' + errors.join(' | '));
  await b.close(); srv.close();
  process.exit(fail ? 1 : 0);
})();
