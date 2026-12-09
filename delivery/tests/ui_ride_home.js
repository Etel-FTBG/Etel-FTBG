// ride.etel.et address fix + nearby cars (js/etel-ride-home.js, js/ride-nearby-cars.js, the real files). Needs Playwright (node). No server.
//   node delivery/tests/ui_ride_home.js
const { chromium } = require('playwright'); const fs = require('fs'); const path = require('path');
let pass = 0; const fails = []; const t = (n, c, x) => { if (c) pass++; else fails.push(n + (x ? ' -> ' + x : '')); };
const H = fs.readFileSync(path.join(__dirname, '../js/etel-ride-home.js'), 'utf8'), C = fs.readFileSync(path.join(__dirname, '../js/ride-nearby-cars.js'), 'utf8');
const PAGE = '<!doctype html><html><body><a id="a1" href="ride/">Ride</a><a id="a2" href="customer.html">Customer</a><script>' + H + '</scr' + 'ipt></body></html>';
const CARS = '<!doctype html><html><body><script>window.RIDE={map:{},driverMapFilterMode:"selected"};window.__t=0;window.toggleDriverMapFilter=function(){window.__t++;RIDE.driverMapFilterMode=RIDE.driverMapFilterMode==="all"?"selected":"all"};</scr' + 'ipt><script>' + C + '</scr' + 'ipt></body></html>';
(async () => {
  const b = await chromium.launch(); const errs = [];
  for (const [host, short] of [['ride.etel.et', true], ['delivery.etel.et', false], ['ethelmarket.com', false]]) {
    const p = await (await b.newContext()).newPage(); p.on('pageerror', e => errs.push(e.message));
    await p.route('http://' + host + '/**', r => r.fulfill({ contentType: 'text/html', body: PAGE }));
    await p.goto('http://' + host + '/login');
    const r = await p.evaluate(() => ({ h: etelRideHome('ride/'), o: etelRideHome('driver/'), c: etelRideHome('customer.html'), a1: document.getElementById('a1').getAttribute('href'), a2: document.getElementById('a2').getAttribute('href') }));
    t(host + ': ride/ ' + (short ? 'becomes /' : 'is unchanged'), r.h === (short ? '/' : 'ride/') && r.a1 === (short ? '/' : 'ride/'), JSON.stringify(r));
    t(host + ': other targets and links are unchanged', r.o === 'driver/' && r.c === 'customer.html' && r.a2 === 'customer.html');
    await p.close();
  }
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
