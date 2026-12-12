// Rider notice about the fare (js/ride-quote-notice.js, the real file): a quoted trip over its estimate, and (audit I3) an OPEN trip
// (no estimate) whose meter reached the owner's alert level. Needs Playwright (node). No server.
//   node delivery/tests/ui_ride_quote_notice.js
const { chromium } = require('playwright'); const fs = require('fs'); const path = require('path');
let pass = 0; const fails = []; const t = (n, c, x) => { if (c) pass++; else fails.push(n + (x ? ' -> ' + x : '')); };
const SRC = fs.readFileSync(path.join(__dirname, '../js/ride-quote-notice.js'), 'utf8');
const PAGE = '<!doctype html><html><head><meta charset="utf-8"></head><body style="background:#111"><script>' +
  'window.__next=null;window.fetch=function(){return Promise.resolve(new Response(JSON.stringify({success:true,data:window.__next}),{headers:{"Content-Type":"application/json"}}))};' +
  '</scr' + 'ipt><script>' + SRC + '</scr' + 'ipt></body></html>';
async function poll(p, data) { await p.evaluate(d => { window.__next = d; return fetch('/api/boot.php?action=ride_status'); }, data); await p.waitForTimeout(250); }
const note = p => p.locator('#etel-quote-note');
(async () => {
  const b = await chromium.launch(); const ctx = await b.newContext({ viewport: { width: 390, height: 800 } }); const p = await ctx.newPage(); const errs = [];
  p.on('pageerror', e => errs.push(e.message));
  await p.route('http://etel.test/', r => r.fulfill({ contentType: 'text/html', body: PAGE }));
  await p.goto('http://etel.test/');

  // quoted trip (unchanged behaviour)
  await poll(p, { id: 1, status: 'in_progress', quote_estimate: 200, quote_over: 1, quote_cap: 250 });
  t('quoted trip over its estimate: the warning shows with the most they can pay', await note(p).count() === 1 && /Your estimate was/.test(await note(p).innerText()) && /ETB 250/.test(await note(p).innerText()));

  // open trip, below the level: nothing
  await p.evaluate(() => { const n = document.getElementById('etel-quote-note'); if (n) n.remove(); });
  await poll(p, { id: 2, status: 'in_progress', open_alert_level: 500, open_alert_over: 0, meter_fare: 320 });
  t('open trip below the alert level: no notice', await note(p).count() === 0);

  // open trip, level reached
  await poll(p, { id: 2, status: 'in_progress', open_alert_level: 500, open_alert_over: 1, meter_fare: 540 });
  const tx = await note(p).count() ? await note(p).innerText() : '';
  t('open trip at the alert level: the notice shows', /no fixed price/.test(tx) && /ETB 540/.test(tx) && /ETB 500/.test(tx) && /ask your driver to stop/.test(tx), tx);
  await p.evaluate(() => document.getElementById('etel-quote-note').remove());
  await poll(p, { id: 2, status: 'in_progress', open_alert_level: 500, open_alert_over: 1, meter_fare: 560 });
  t('the same trip does not show it again on the next poll', await note(p).count() === 0);
  await poll(p, { id: 3, status: 'in_progress', open_alert_level: 500, open_alert_over: 1, meter_fare: 510 });
  t('a different open trip shows it', await note(p).count() === 1);

  // not on other states
  await p.evaluate(() => document.getElementById('etel-quote-note').remove());
  await poll(p, { id: 4, status: 'accepted', open_alert_level: 500, open_alert_over: 1, meter_fare: 900 });
  t('only while the trip is running', await note(p).count() === 0);
  // without a meter value the notice still shows, without a number for the meter
  await poll(p, { id: 5, status: 'in_progress', open_alert_level: 500, open_alert_over: 1 });
  t('without a meter value it still shows (no wrong number)', await note(p).count() === 1 && !/about/.test(await note(p).innerText()));
  t('no page errors', errs.length === 0, errs.join('|'));
  await b.close();
  console.log(fails.length ? 'FAILED:\n' + fails.join('\n') : 'ok'); console.log('PASSED: ' + pass + ' FAILED: ' + fails.length); process.exit(fails.length ? 1 : 0);
})();
