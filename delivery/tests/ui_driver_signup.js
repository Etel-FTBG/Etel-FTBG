// The short driver application (apply.html?job=driver, js/apply-driver.js) and the jump from the Driver app (js/driver-signup.js).
// Real pages, mocked API. Needs Playwright.   node delivery/tests/ui_driver_signup.js   (ETEL_ROOT=/older/checkout: fails)   ETEL_SHOTS=dir for pictures
const { chromium } = require('playwright'); const http = require('http'), fs = require('fs'), path = require('path');
let pass = 0; const fails = []; const t = (n, c, x) => { if (c) pass++; else fails.push(n + (x !== undefined ? ' -> ' + x : '')); };
const ROOT = process.env.ETEL_ROOT || path.join(__dirname, '..', '..'), SHOTS = process.env.ETEL_SHOTS;
const MIME = { '.html': 'text/html', '.js': 'application/javascript', '.css': 'text/css', '.png': 'image/png', '.webp': 'image/webp', '.svg': 'image/svg+xml', '.json': 'application/json' };
const srv = http.createServer((q, r) => { let p = path.join(ROOT, decodeURIComponent(q.url.split('?')[0])); if (/[\\/]$/.test(p)) p = path.join(p, 'index.html');
  if (!p.startsWith(ROOT) || !fs.existsSync(p) || fs.statSync(p).isDirectory()) { r.writeHead(404); return r.end(); } r.writeHead(200, { 'content-type': MIME[path.extname(p)] || 'application/octet-stream' }); fs.createReadStream(p).pipe(r); });
const PNG = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==', 'base64');
const maps = "(function(){var f=function(){return P};var P=new Proxy(f,{get:function(t,k){if(k===Symbol.toPrimitive)return function(){return 0};if(k==='then')return undefined;return P},construct:function(){return P},apply:function(){return P}});window.google={maps:P};var c=new URL(document.currentScript.src).searchParams.get('callback');if(c)setTimeout(function(){window[c]&&window[c]()},100)})();";
let HOST = '';
async function open(b, url, o) {
  o = o || {}; const ctx = await b.newContext({ viewport: { width: o.w || 390, height: 800 }, serviceWorkers: 'block' });
  await ctx.addInitScript(([lg, th]) => { localStorage.setItem('etel_lang', lg); localStorage.setItem('etel_theme', th); localStorage.setItem('etel_token', 'tk'); if (!localStorage.getItem('etel_user')) localStorage.setItem('etel_user', JSON.stringify({ id: 5, role: 'customer', name: 'Abel' })); }, [o.lang || 'en', o.theme || 'light']);
  const p = await ctx.newPage(), calls = [], errs = []; p.setDefaultTimeout(2500); p.setDefaultNavigationTimeout(30000); p.on('pageerror', e => errs.push(e.message));
  await p.route(/^https?:\/\/(?!127\.0\.0\.1)/, r => /maps\.googleapis\.com\/maps\/api\/js/.test(r.request().url()) ? r.fulfill({ contentType: 'application/javascript', body: maps }) : r.abort());
  const json = (r, data) => r.fulfill({ contentType: 'application/json', body: JSON.stringify({ success: true, data }) });
  await p.route('**/api/upload.php', r => { const type = /name="type"\r\n\r\n([a-z_]+)/.exec(r.request().postData() || ''); calls.push({ action: 'upload', type: type && type[1] }); json(r, { url: '/uploads/' + (type && type[1]) + '.png' }); });
  await p.route('**/api/boot.php**', r => { let d = {}; try { d = JSON.parse(r.request().postData() || '{}'); } catch (e) {} const a = new URL(r.request().url()).searchParams.get('action') || d.action; calls.push(Object.assign({ action: a }, d));
    json(r, a === 'work_apply_status' ? (o.status || { role: 'customer', state: 'none' })
      : a === 'work_apply_driver_info' ? Object.assign({ name: 'Abel Tesfaye', has_dob: true, has_photo: true, types: ['bajaj', 'moto', 'car', 'minibus', 'qute', 'ev_car'] }, o.info)
      : a === 'driver_get_profile' ? { driver: Object.assign({ onboarded: 0, name: 'Abel' }, o.driver), active_ride: null } : a === 'get_config' ? { google_maps_api_key: 'x' } : {}); });
  await p.goto(HOST + '/delivery/' + url); await p.waitForTimeout(o.wait || 1500);
  return { p, ctx, calls, errs, at: () => p.url().split('/delivery/')[1] };
}
const text = r => r.p.innerText('body');
const file = { name: 'a.png', mimeType: 'image/png', buffer: PNG };
(async () => {
  await new Promise(r => srv.listen(0, r)); HOST = 'http://127.0.0.1:' + srv.address().port; const b = await chromium.launch(); let r, s;
  r = await open(b, 'apply.html?job=driver'); s = await text(r);
  t('the driver form is on the registration page', r.at() === 'apply.html?job=driver' && !!(await r.p.$('#wa-plate')), r.at());
  t('the name comes from Etel-ID', /From your Etel-ID/.test(s) && /Abel Tesfaye/.test(s));
  t('name, date of birth, country and selfie are not asked', !(await r.p.$('#wa-dob')) && !(await r.p.$('#wa-selfie')) && !(await r.p.$('input[id*=name]')) && !/country|year/i.test(s));
  if (await r.p.$('#wa-send')) {
    await r.p.click('#wa-send'); t('it says what is missing', /Choose your vehicle\./.test(await text(r)));
    await r.p.click('[data-type="bajaj"]'); await r.p.fill('#wa-plate', '3-b 45218'); await r.p.fill('#wa-lic', 'L-77');
    await r.p.click('#wa-send'); t('the licence photo is needed', /Take a photo of your driving licence\./.test(await text(r)));
    t('nothing was sent yet', !r.calls.some(c => c.action === 'upload' || c.action === 'work_apply_driver'));
    await r.p.setInputFiles('#wa-lic-photo', file); t('both parts are ticked', /2 \/ 2/.test(await text(r)));
    await r.p.click('#wa-send'); await r.p.waitForTimeout(900);
    const sent = r.calls.find(c => c.action === 'work_apply_driver') || {};
    t('only vehicle and licence are sent', sent.vehicle_type === 'bajaj' && sent.vehicle_plate === '3-b 45218' && sent.license_number === 'L-77' && sent.license_photo_url === '/uploads/driver_license.png' && !sent.license_name && !sent.selfie_url, JSON.stringify(sent));
    t('then it says to wait for approval', /Waiting for approval/.test(await text(r)));
  }
  t('no page errors (form)', !r.errs.length, r.errs.join('|')); await r.ctx.close();
  // colour and make are tapped, not typed; every photo can come from the camera or from the phone's files
  r = await open(b, 'apply.html?job=driver', { info: { has_photo: false } });
  if (await r.p.$('#wa-plate')) {
    t('no typing box for colour or make at first', !(await r.p.isVisible('#wa-color')) && !(await r.p.isVisible('#wa-make')));
    t('colour is a row of choices', (await r.p.$$('[data-color]')).length >= 8);
    const makes = () => r.p.$$eval('[data-make]', n => n.map(x => x.getAttribute('data-make')));
    await r.p.click('[data-type="car"]'); t('car makes', (await makes()).includes('Toyota') && (await makes()).includes('other'), (await makes()).join());
    await r.p.click('[data-make="Toyota"]').catch(() => {});
    await r.p.click('[data-type="bajaj"]'); t('bajaj makes, and the car make is dropped', (await makes()).includes('TVS') && !(await makes()).includes('Toyota') && !(await r.p.$('[data-make][aria-pressed="true"]')), (await makes()).join());
    await r.p.click('[data-make="TVS"]').catch(() => {}); await r.p.click('[data-color="Blue"]').catch(() => {});
    for (const id of ['wa-lic-photo', 'wa-selfie']) {
      t(id + ': a camera button and a file button', !!(await r.p.$('#' + id + '[capture]')) && !!(await r.p.$('#' + id + '-file:not([capture])')));
    }
    await r.p.fill('#wa-plate', '00048'); await r.p.fill('#wa-lic', 'L-1');
    await r.p.setInputFiles('#wa-lic-photo-file', file).catch(() => {}); await r.p.setInputFiles('#wa-selfie-file', file).catch(() => {});
    t('photos from files count', /2 \/ 2/.test(await text(r)));
    await r.p.click('#wa-send'); await r.p.waitForTimeout(900);
    let sent = r.calls.find(c => c.action === 'work_apply_driver') || {};
    t('the tapped colour and make are sent', sent.vehicle_color === 'Blue' && sent.vehicle_make === 'TVS', JSON.stringify(sent));
  }
  await r.ctx.close();
  r = await open(b, 'apply.html?job=driver');
  if (await r.p.$('[data-color="other"]')) {
    await r.p.click('[data-type="car"]'); await r.p.click('[data-color="other"]'); await r.p.click('[data-make="other"]');
    await r.p.fill('#wa-color', 'Brown'); await r.p.fill('#wa-make', 'Peugeot'); await r.p.fill('#wa-plate', '1'); await r.p.fill('#wa-lic', '2');
    await r.p.setInputFiles('#wa-lic-photo', file); await r.p.click('#wa-send'); await r.p.waitForTimeout(900);
    const sent = r.calls.find(c => c.action === 'work_apply_driver') || {};
    t('Other lets them type it', sent.vehicle_color === 'Brown' && sent.vehicle_make === 'Peugeot', JSON.stringify(sent));
  } else t('Other lets them type it', false);
  await r.ctx.close();
  r = await open(b, 'apply.html?job=driver', { info: { has_dob: false, has_photo: false } });
  t('when Etel-ID has no date of birth or photo, they are asked', !!(await r.p.$('#wa-dob')) && !!(await r.p.$('#wa-selfie'))); await r.ctx.close();
  r = await open(b, 'apply.html', {}); await r.p.click('#wa-driver').catch(() => {}); await r.p.waitForTimeout(700);
  t('the Driver card on Work with ETEL opens the same form', !!(await r.p.$('#wa-plate'))); await r.ctx.close();
  r = await open(b, 'apply.html?job=driver', { status: { role: 'customer', state: 'pending', driver: true } });
  t('someone already waiting sees Waiting for approval, not the form', /Waiting for approval/.test(await text(r)) && !(await r.p.$('#wa-plate'))); await r.ctx.close();
  r = await open(b, 'driver/index.html', { wait: 4500 });
  t('a new person in the Driver app is taken to the short form', r.at() === 'apply.html?job=driver', r.at()); await r.ctx.close();
  r = await open(b, 'driver/index.html', { wait: 4500, driver: { license_photo_url: '/l.png', selfie_url: '/s.png', vehicle_plate: 'X' } });
  t('someone who already sent papers stays in the Driver app', r.at() === 'driver/index.html', r.at()); await r.ctx.close();
  for (const [w, theme, lang] of [[360, 'light', 'en'], [390, 'dark', 'en'], [360, 'dark', 'am'], [390, 'light', 'am']]) {
    r = await open(b, 'apply.html?job=driver', { w, theme, lang });
    await r.p.evaluate(th => document.body.classList.toggle('dark-theme', th === 'dark'), theme);
    t(w + ' ' + theme + ' ' + lang + ': no sideways scroll', await r.p.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
    if (lang === 'am') t('Amharic words', /ከEtel-IDዎ/.test(await text(r)) && /የታርጋ ቁጥር/.test(await text(r)));
    await r.p.click('[data-type="car"]').catch(() => {}); await r.p.click('[data-color="Blue"]').catch(() => {}); await r.p.click('[data-make="Toyota"]').catch(() => {});
    if (SHOTS) await r.p.screenshot({ path: SHOTS + '/driver_' + w + '_' + theme + '_' + lang + '.png', fullPage: true });
    await r.ctx.close();
  }
  await b.close(); srv.close();
  if (fails.length) { console.log(fails.length + ' FAILED (' + pass + ' passed):\n- ' + fails.join('\n- ')); process.exit(1); }
  console.log('ui_driver_signup: ' + pass + ' passed');
})();
