// "Who rides?" row (js/ride-for-other.js, the real file). Needs Playwright (node). No server.
//   node delivery/tests/ui_ride_for_other.js
const { chromium } = require('playwright'); const fs = require('fs'); const path = require('path');
let pass = 0; const fails = []; const t = (n, c, x) => { if (c) pass++; else fails.push(n + (x ? ' -> ' + x : '')); };
const J = fs.readFileSync(path.join(__dirname, '../js/ride-for-other.js'), 'utf8');
const SHEET = fs.readFileSync(path.join(__dirname, '../js/ride-sheet.js'), 'utf8');
const PAGE = '<!doctype html><html><head></head><body><div><div id="fare-card">fare</div></div><script>window.__sent=[];window.fetch=function(u,i){window.__sent.push(JSON.parse(i.body));return Promise.resolve(new Response(JSON.stringify({success:true,data:{}}),{headers:{"Content-Type":"application/json"}}))};</scr' + 'ipt><script>' + SHEET + '</scr' + 'ipt><script>' + J + '</scr' + 'ipt></body></html>';
(async () => {
  const b = await chromium.launch(); const errs = [];
  const p = await (await b.newContext()).newPage(); p.on('pageerror', e => errs.push(e.message));
  await p.route('http://etel.test/', r => r.fulfill({ contentType: 'text/html', body: PAGE })); await p.goto('http://etel.test/'); await p.waitForTimeout(300);
  const book = () => p.evaluate(() => fetch('/api', { method: 'POST', body: JSON.stringify({ action: 'book_ride', fare: 100 }) }).then(r => r.json()));
  t('the switch shows next to the fare card', await p.evaluate(() => { var f = document.getElementById('fare-card'); return !!f.nextSibling && f.nextSibling.id === 'rfo-box'; }));
  t('Myself is chosen at first and no name box is open', await p.evaluate(() => document.querySelector('.rfo-chip[data-w=me]').classList.contains('on') && !document.getElementById('rfo-name')));
  await book(); let s = await p.evaluate(() => window.__sent);
  t('Myself: the booking is sent as it is', s.length === 1 && !('for_name' in s[0]), JSON.stringify(s));
  await p.click('.rfo-chip[data-w=other]'); await p.waitForTimeout(300);
  t('Someone else opens the name and phone boxes', await p.isVisible('#rfo-name') && await p.isVisible('#rfo-phone'));
  await p.click('#rfo-ok');
  t('an empty name is refused in the sheet', await p.isVisible('#rfo-err') && /name/i.test(await p.textContent('#rfo-err')));
  await p.fill('#rfo-name', '  Sample   Rider '); await p.fill('#rfo-phone', '123'); await p.click('#rfo-ok');
  t('a phone that is too short is refused', await p.isVisible('#rfo-err') && /phone/i.test(await p.textContent('#rfo-err')));
  await p.fill('#rfo-phone', '0900000000'); await p.click('#rfo-ok'); await p.waitForTimeout(500);
  t('the switch then says who rides', /For Sample Rider/.test(await p.textContent('.rfo-chip[data-w=other]')));
  const r2 = await book(); s = await p.evaluate(() => window.__sent);
  t('name and phone are sent with the booking', r2.success === true && s.length === 2 && s[1].for_name === 'Sample Rider' && s[1].for_phone === '0900000000', JSON.stringify(s));
  await p.waitForTimeout(200);
  t('after the booking the switch goes back to Myself', await p.evaluate(() => document.querySelector('.rfo-chip[data-w=me]').classList.contains('on')));
  await book(); s = await p.evaluate(() => window.__sent);
  t('the next booking has no name', s.length === 3 && !('for_name' in s[2]));
  t('no page errors', errs.length === 0, errs.join('|'));
  t('no inline handlers', !/\son(click|change|input)=/.test(J));
  await b.close();
  console.log(fails.length ? 'FAILED:\n' + fails.join('\n') : 'ok'); console.log('PASSED: ' + pass + ' FAILED: ' + fails.length); process.exit(fails.length ? 1 : 0);
})();
