// Ride and Driver first open: no outside requests, small vehicle pictures (PNG only if the WebP fails), own fonts, a size limit. Needs Playwright (node). No server.
//   node delivery/tests/ui_speed_apps.js          ETEL_ROOT=/older/checkout node delivery/tests/ui_speed_apps.js   (fails on the old code)
const { chromium } = require('playwright'); const http = require('http'), fs = require('fs'), path = require('path');
let pass = 0; const fails = []; const t = (n, c, x) => { if (c) pass++; else fails.push(n + (x ? ' -> ' + x : '')); };
const ROOT = process.env.ETEL_ROOT || path.join(__dirname, '..', '..'); const D = fs.existsSync(path.join(ROOT, 'delivery')) ? ROOT : path.join(ROOT, '..');
const MIME = { '.html': 'text/html', '.js': 'application/javascript', '.css': 'text/css', '.json': 'application/json', '.png': 'image/png', '.svg': 'image/svg+xml', '.webp': 'image/webp', '.woff2': 'font/woff2' };
let got = {}, noWebp = false;
const srv = http.createServer((q, r) => { const u = q.url.split('?')[0]; const p = path.join(D, decodeURIComponent(u)); if ((noWebp && /vehicles\/app\//.test(u)) || !p.startsWith(D) || !fs.existsSync(p) || fs.statSync(p).isDirectory()) { r.statusCode = 404; return r.end(); } got[u] = fs.statSync(p).size; r.setHeader('Content-Type', MIME[path.extname(p)] || 'application/octet-stream'); fs.createReadStream(p).pipe(r); });
const LIMIT = { ride: 1750, driver: 1750 };   // KB of files, uncompressed, on first open. Before this change: Ride 2608, Driver 2954.

async function open(b, HOST, app, W, theme, lang) {
  got = {};
  const ctx = await b.newContext({ viewport: { width: W, height: 780 }, serviceWorkers: 'block', geolocation: { latitude: 7.0621, longitude: 38.4763 }, permissions: ['geolocation'] });
  await ctx.addInitScript(([a, lg, th]) => { localStorage.setItem('etel_lang', lg); localStorage.setItem('etel_theme', th); localStorage.setItem('etel_driver_theme', th); localStorage.setItem('etel_ride_welcome_v1', '1'); localStorage.setItem('etel_token', 'tk');
    localStorage.setItem('etel_user', JSON.stringify({ id: 1, role: a === 'ride' ? 'customer' : 'driver', roles: ['driver'], name: 'Sample', phone: '0900000000' })); }, [app, lang, theme]);
  const p = await ctx.newPage(); const errs = [], out = []; p.on('pageerror', e => errs.push(e.message)); p.on('request', q => { if (!q.url().startsWith(HOST) && !q.url().startsWith('data:') && !/maps\.g/.test(q.url())) out.push(q.url().slice(0, 80)); });
  await p.route(u => !u.href.startsWith(HOST), r => r.abort());
  await p.route('**/api/boot.php**', r => { let a = ''; try { a = JSON.parse(r.request().postData()).action; } catch (e) {} a = a || new URL(r.request().url()).searchParams.get('action');
    const data = a === 'get_patch_info' ? { version: app === 'ride' ? 'v16' : 'v27' } : a === 'get_service_areas' ? { enforced: true, areas: [{ id: 1, code: 'hawassa', name: 'Hawassa', lat: 7.06, lng: 38.47, radius_km: 50 }], current: { id: 1 } } : a === 'ride_get_vehicle_types' ? { vehicle_types: ['bajaj', 'qute', 'moto', 'car', 'ev_car', 'minibus'], base_fares: {} } : a === 'driver_get_profile' ? { driver: { vehicle_type: 'qute', onboarded: 1 }, active_ride: null } : {};
    r.fulfill({ contentType: 'application/json', body: JSON.stringify({ success: true, data }) }); });
  await p.goto(HOST + '/delivery/' + app + '/index.html', { waitUntil: 'load' }); await p.waitForTimeout(4500);
  return { p, ctx, errs, out };
}

(async () => {
  await new Promise(r => srv.listen(0, r)); const HOST = 'http://127.0.0.1:' + srv.address().port; const b = await chromium.launch();
  for (const app of ['ride', 'driver']) {
    let r = await open(b, HOST, app, 390, 'light', 'en'); let files = Object.entries(got), kb = Math.round(files.reduce((s, x) => s + x[1], 0) / 1024);
    console.log(app + ': ' + kb + ' KB in ' + files.length + ' files');
    t(app + ': under ' + LIMIT[app] + ' KB on first open', kb < LIMIT[app], kb);
    t(app + ': nothing from other sites', !r.out.length, r.out.join(' '));
    const pics = files.filter(x => /img\/vehicles\//.test(x[0])).map(x => x[0]);
    t(app + ': vehicle pictures are the small WebP ones', pics.length > 0 && pics.every(u => /vehicles\/app\/[a-z_]+\.webp$/.test(u)), pics.join(' '));
    t(app + ': the picture helper has them', await r.p.evaluate(() => !window.EtelVehicleArt || (EtelVehicleArt.ready('qute') && /app\/qute\.webp/.test(EtelVehicleArt.url('qute')))));
    await r.p.evaluate(() => { const d = document.createElement('div'); d.innerHTML = '<img id="x1" src="../img/vehicles/minibus.png">'; document.body.appendChild(d); const i = new Image(); i.id = 'x2'; document.body.appendChild(i); i.src = '../img/vehicles/car.png?v=2'; });
    await r.p.waitForTimeout(700);
    t(app + ': a picture written by the app is shown small too', await r.p.evaluate(() => ['x1', 'x2'].every(id => { const i = document.getElementById(id); return /app\/(minibus|car)\.webp/.test(i.src) && i.naturalWidth === 256; })));
    t(app + ': the fonts come from delivery/fonts', await r.p.evaluate(async () => { await document.fonts.load('700 16px Outfit'); await document.fonts.load('400 16px "Noto Sans Ethiopic"', 'ሀ'); return [...document.fonts].some(f => f.family.replace(/"/g, '') === 'Outfit' && f.status === 'loaded') && [...document.fonts].some(f => /Noto Sans Ethiopic/.test(f.family) && f.status === 'loaded'); }));
    t(app + ': no page errors', !r.errs.length, r.errs.join('|')); await r.ctx.close();
    noWebp = true; r = await open(b, HOST, app, 390, 'light', 'en');
    await r.p.evaluate(() => { const i = new Image(); i.id = 'x3'; document.body.appendChild(i); i.src = '../img/vehicles/bajaj.png'; }); await r.p.waitForTimeout(900);
    t(app + ': if the small picture cannot load, the PNG shows', await r.p.evaluate(() => { const i = document.getElementById('x3'); return /vehicles\/bajaj\.png/.test(i.src) && i.naturalWidth > 256; })); await r.ctx.close(); noWebp = false;
    for (const W of [360, 390]) for (const theme of ['light', 'dark']) for (const lang of ['en', 'am']) {
      r = await open(b, HOST, app, W, theme, lang);
      t(app + ' ' + W + '/' + theme + '/' + lang + ': nothing wider than the screen, no errors', await r.p.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1) && !r.errs.length, r.errs.join('|'));
      if (process.env.SHOTS && W === 390) await r.p.screenshot({ path: path.join(process.env.SHOTS, app + '-' + theme + '-' + lang + '.png') });
      await r.ctx.close();
    }
  }
  await b.close(); srv.close();
  console.log(pass + ' passed, ' + fails.length + ' failed'); fails.forEach(f => console.log('FAIL ' + f)); process.exit(fails.length ? 1 : 0);
})();
