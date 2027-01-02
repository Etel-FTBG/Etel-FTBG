// The sender's screen while a Telebirr / bank package waits for its money (js/customer-package-hold.js).
const { chromium } = require('playwright');
const path = require('path');
const fs = require('fs');
(async () => {
  let pass = 0, fail = 0;
  const t = (n, c, d) => { c ? pass++ : fail++; console.log((c ? '  PASS  ' : '  FAIL  ') + n + (c ? '' : '  ' + (d || ''))); };
  const src = f => fs.readFileSync(path.join(__dirname, '..', f), 'utf8');
  const b = await chromium.launch();
  const p = await b.newPage();
  await p.setContent('<div id="track-package-card"></div>');
  await p.addScriptTag({ content: `var ETEL_I18N = { d: {}, register: function (n, x) { Object.assign(this.d, x.en); }, t: function (k) { return this.d[k] || k; } };
    window.toasts = []; function showToast(m, k) { toasts.push([m, k]); }
    window.renderTrackPackage = function (o) { document.getElementById('track-package-card').innerHTML = '<div><div class="pkg-j-k">Finding a courier</div></div>'; };` });
  await p.addScriptTag({ content: src('js/customer-package-hold.js') });
  const draw = o => p.evaluate(x => { renderTrackPackage(x); return document.getElementById('track-package-card').textContent; }, o);
  t('a package waiting for money says so', /Waiting for your payment/.test(await draw({ awaiting_payment: true })));
  t('any other package is unchanged', (await draw({ awaiting_payment: false })) === 'Finding a courier');
  const msgs = await p.evaluate(() => { showToast('Package booked, but we could not record the Telebirr payment. Pay the courier in cash or tell support.', 'err'); showToast('Saved', 'ok'); return toasts; });
  t('a payment that was not recorded no longer says to pay cash', !/cash/i.test(msgs[0][0]) && /support/.test(msgs[0][0]) && msgs[0][1] === 'err', msgs[0][0]);
  t('other messages are untouched', msgs[1][0] === 'Saved');
  const html = src('customer.html');
  t('customer.html loads it after the booking wizard', html.indexOf('js/customer-package-hold.js') > html.indexOf('js/customer-package.js?v='));
  await b.close();
  console.log('PASSED: ' + pass + ' FAILED: ' + fail);
  process.exit(fail ? 1 : 0);
})();
