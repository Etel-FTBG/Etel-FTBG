// Ride app: "Recently visited" places under Where to? (js/ride-recent-places.js, the real file). Needs Playwright (node). No server.
//   node delivery/tests/ui_ride_recent_places.js
const { chromium } = require('playwright'); const fs = require('fs'); const path = require('path');
let pass = 0; const fails = []; const t = (n, c, x) => { if (c) pass++; else fails.push(n + (x ? ' -> ' + x : '')); };
const SRC = fs.readFileSync(path.join(__dirname, '../js/ride-recent-places.js'), 'utf8');
const PAGE = '<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"></head><body style="background:#111;color:#000"><div style="padding:60px 20px"><input id="dropoff-input" placeholder="Where to?" style="width:100%;padding:12px"></div><button id="etel-help-fab" style="position:fixed;left:14px;bottom:16px">?</button><script>' +
  'window.RIDE={};window.__calls=[];window.setDropoff=function(lat,lng,a){RIDE.dropoffLatLng={lat:lat,lng:lng};document.getElementById("dropoff-input").value=a;window.__calls.push([lat,lng,a])};</scr' + 'ipt><script>' + SRC + '</scr' + 'ipt></body></html>';
(async () => {
  const b = await chromium.launch(); const ctx = await b.newContext({ viewport: { width: 390, height: 800 } }); const p = await ctx.newPage(); const errs = [];
  p.on('pageerror', e => errs.push(e.message));
  await p.route('http://etel.test/', r => r.fulfill({ contentType: 'text/html', body: PAGE }));
  await p.goto('http://etel.test/'); await p.waitForTimeout(1200);
  await p.evaluate(() => { setDropoff(9.03, 38.74, 'Megenagna Taxi Station, Addis Ababa'); }); await p.waitForTimeout(2800);
  await p.evaluate(() => { setDropoff(9.01, 38.7, '2RC2+5W7, Addis Ababa, Ethiopia'); }); await p.waitForTimeout(2800);
  await p.evaluate(() => { setDropoff(9.05, 38.8, 'Gotera'); }); await p.waitForTimeout(2800);
  let saved = await p.evaluate(() => JSON.parse(localStorage.getItem('etel_ride_recent') || '[]'));
  t('named places are kept, newest first', saved.length === 2 && saved[0].a === 'Gotera' && saved[1].a.indexOf('Megenagna') === 0, JSON.stringify(saved));
  t('a plus code only place is not kept', !saved.some(s => /2RC2/.test(s.a)));
  await p.evaluate(() => { document.getElementById('dropoff-input').value = ''; }); await p.click('#dropoff-input');
  await p.waitForSelector('#rrp', { timeout: 2000 });
  const txt = await p.innerText('#rrp');
  t('tapping the empty box shows Recently visited with both places', /Recently visited/i.test(txt) && /Gotera/.test(txt) && /Megenagna/.test(txt), txt);
  const col = await p.evaluate(() => getComputedStyle(document.querySelector('#rrp .rrp-i')).color);
  t('list text is light on the dark card', col === 'rgb(244, 235, 208)', col);
  await p.click('#rrp [data-i="1"]');
  const r = await p.evaluate(() => ({ c: window.__calls[window.__calls.length - 1], v: document.getElementById('dropoff-input').value, open: !!document.getElementById('rrp') }));
  t('tapping a place sets the drop-off and closes the list', r.c && r.c[2].indexOf('Megenagna') === 0 && r.v.indexOf('Megenagna') === 0 && !r.open, JSON.stringify(r));
  await p.evaluate(() => { document.getElementById('dropoff-input').value = ''; }); await p.click('#dropoff-input'); await p.waitForSelector('#rrp');
  await p.fill('#dropoff-input', 'me'); await p.waitForTimeout(200);
  t('typing hides the list', !(await p.locator('#rrp').count()));
  await p.fill('#dropoff-input', ''); await p.waitForSelector('#rrp'); await p.click('[data-rrp="clear"]');
  t('Clear empties the list', (await p.evaluate(() => JSON.parse(localStorage.getItem('etel_ride_recent') || '[]'))).length === 0 && !(await p.locator('#rrp').count()));
  const bot = await p.evaluate(() => parseFloat(getComputedStyle(document.getElementById('etel-help-fab')).bottom));
  t('the help button is lifted above the bottom menu', bot >= 70, String(bot));
  t('no page errors', errs.length === 0, errs.join('|'));
  t('no inline handlers', !/\son(click|change|input)=/.test(SRC));
  await p.screenshot({ path: (process.env.ETEL_SHOTS || '/tmp') + '/ride_recent.png' });
  await b.close();
  console.log(fails.length ? 'FAILED:\n' + fails.join('\n') : 'ok'); console.log('PASSED: ' + pass + ' FAILED: ' + fails.length); process.exit(fails.length ? 1 : 0);
})();
