// ride.etel.et address fix + nearby cars (js/etel-ride-home.js, js/ride-nearby-cars.js, the real files). Needs Playwright (node). No server.
//   node delivery/tests/ui_ride_home.js
const { chromium } = require('playwright'); const fs = require('fs'); const path = require('path');
let pass = 0; const fails = []; const t = (n, c, x) => { if (c) pass++; else fails.push(n + (x ? ' -> ' + x : '')); };
const H = fs.readFileSync(path.join(__dirname, '../js/etel-ride-home.js'), 'utf8'), C = fs.readFileSync(path.join(__dirname, '../js/ride-nearby-cars.js'), 'utf8');
const PAGE = '<!doctype html><html><body><a id="a1" href="ride/">Ride</a><a id="a2" href="customer.html">Customer</a><a id="a3" href="../driver/">D</a><a id="a4" href="driver/?x=1">D2</a><a id="a5" href="/delivery/ride/">R2</a><script>' + H + '</scr' + 'ipt></body></html>';
const CARS = '<!doctype html><html><body><script>window.RIDE={map:{},driverMapFilterMode:"selected"};window.__t=0;window.toggleDriverMapFilter=function(){window.__t++;RIDE.driverMapFilterMode=RIDE.driverMapFilterMode==="all"?"selected":"all"};</scr' + 'ipt><script>' + C + '</scr' + 'ipt></body></html>';
(async () => {
  const b = await chromium.launch(); const errs = [];
  for (const host of ['ride.etel.et', 'delivery.etel.et', 'ethelmarket.com']) {
    const p = await (await b.newContext()).newPage(); p.on('pageerror', e => errs.push(e.message));
    await p.route('http://' + host + '/**', r => r.fulfill({ contentType: 'text/html', body: PAGE }));
    await p.goto('http://' + host + '/login');
    const r = await p.evaluate(() => { var g = function (i) { return document.getElementById(i).getAttribute('href'); }; return { r: etelRideHome('ride/'), d: etelRideHome('../driver/'), dq: etelRideHome('/delivery/driver/?source=pwa'), c: etelRideHome('customer.html'), x: etelRideHome('courier/'), a1: g('a1'), a2: g('a2'), a3: g('a3'), a4: g('a4'), a5: g('a5') }; });
    t(host + ': rider links go to https://ride.etel.et/', r.r === 'https://ride.etel.et/' && r.a1 === 'https://ride.etel.et/' && r.a5 === 'https://ride.etel.et/', JSON.stringify(r));
    t(host + ': driver links go to https://ride.etel.et/driver/ (query kept)', r.d === 'https://ride.etel.et/driver/' && r.a3 === 'https://ride.etel.et/driver/' && r.a4 === 'https://ride.etel.et/driver/?x=1' && r.dq === 'https://ride.etel.et/driver/?source=pwa', JSON.stringify(r));
    t(host + ': other targets and links are unchanged', r.c === 'customer.html' && r.x === 'courier/' && r.a2 === 'customer.html');
    await p.close();
  }
  const q = await (await b.newContext()).newPage();
  await q.route('http://localhost:9/**', r => r.fulfill({ contentType: 'text/html', body: PAGE })); await q.goto('http://localhost:9/x');
  t('local test hosts are not touched', await q.evaluate(() => etelRideHome('ride/') === 'ride/' && etelRideHome('driver/') === 'driver/'));
  await q.close();
  const p = await (await b.newContext()).newPage(); p.on('pageerror', e => errs.push(e.message));
  await p.route('http://etel.test/', r => r.fulfill({ contentType: 'text/html', body: CARS })); await p.goto('http://etel.test/'); await p.waitForTimeout(1300);
  const c = await p.evaluate(() => ({ f: typeof window.hideNearbyCarMarkers, mode: RIDE.driverMapFilterMode, n: window.__t, call: (function () { try { hideNearbyCarMarkers(); return true; } catch (e) { return false; } })() }));
  t('hideNearbyCarMarkers exists and can be called', c.f === 'function' && c.call);
  t('the map starts with all cars, switched once', c.mode === 'all' && c.n === 1, JSON.stringify(c));
  t('no page errors', errs.length === 0, errs.join('|'));
  t('no inline handlers', !/\son(click|change|input)=/.test(H + C));
  await b.close();
  console.log(fails.length ? 'FAILED:\n' + fails.join('\n') : 'ok'); console.log('PASSED: ' + pass + ' FAILED: ' + fails.length); process.exit(fails.length ? 1 : 0);
})();
