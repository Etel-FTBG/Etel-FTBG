// Admin > Branding > Colours (colours C2), the real admin.html against the real API and database.
// Needs: php -S 127.0.0.1:8765 -t delivery (with the test database, demo admin 0900000000 / admin1234, two-step rule off)   node delivery/tests/ui_admin_colours.js
const { chromium } = require('playwright');
let pass = 0; const fails = []; const t = (n, c, x) => { if (c) pass++; else fails.push(n + (x ? ' -> ' + x : '')); };
const B = 'http://127.0.0.1:8765';
async function local(p, hook) {
  await p.route('**/api/boot.php**', r => { if (hook) { const h = hook(r); if (h) return h; } r.continue({ url: B + '/api/boot.php' }); });
}
async function api(a, body, tok) { const r = await fetch(B + '/api/boot.php', { method: 'POST', headers: { 'Content-Type': 'application/json', ...(tok ? { Authorization: 'Bearer ' + tok } : {}) }, body: JSON.stringify({ action: a, ...body }) }); return r.json(); }
(async () => {
  const lg = await api('login', { phone: '0900000000', password: 'admin1234' });
  const tok = lg.data.token, user = lg.data.user;
  await api('admin_brand_colors_reset', {}, tok);
  const b = await chromium.launch();
  for (const w of [360, 390, 430, 1280]) {
    for (const scheme of ['light', 'dark']) {
      const ctx = await b.newContext({ viewport: { width: w, height: 900 }, serviceWorkers: 'block', colorScheme: scheme });
      const p = await ctx.newPage();
      await p.route(/^https?:\/\/(?!127\.0\.0\.1)/, r => r.abort());
      await local(p);
      await p.addInitScript(([tk, u]) => { try { localStorage.setItem('etel_token', tk); localStorage.setItem('etel_admin_token', tk); localStorage.setItem('etel_user', JSON.stringify(u)); } catch (e) { /* no storage */ } }, [tok, user]);
      await p.goto(B + '/admin.html', { waitUntil: 'domcontentloaded' });
      await p.waitForTimeout(2500);
      const tag = ' [' + w + ' ' + scheme + ']';
      await p.evaluate(() => { document.querySelector('.nav-item[data-page="branding"]').click(); });
      await p.waitForSelector('#brand-colours [data-pick="primary:l"]', { timeout: 8000 }).catch(() => {});
      t('Colours block is above the images' + tag, await p.evaluate(() => { const c = document.getElementById('brand-colours'), i = document.getElementById('brand-pro'); return !!c && !!i && (c.compareDocumentPosition(i) & 4) === 4; }));
      t('four colours, each with light and dark picker + code' + tag, (await p.$$('#brand-colours [data-pick]')).length === 8 && (await p.$$('#brand-colours [data-hex]')).length === 8);
      t('starts at the ETEL colours, Save is off' + tag, (await p.inputValue('[data-hex="primary:l"]')) === '#F6C22B' && (await p.inputValue('[data-hex="accent:l"]')) === '#1F7BFF' && await p.$eval('[data-save]', e => e.disabled));
      const pv = await p.evaluate(() => { const b = document.querySelector('[data-pv="light"] .bc-pv-btn'); return b ? getComputedStyle(b).backgroundColor : ''; });
      t('preview button is gold at the start' + tag, pv === 'rgb(246, 194, 43)', pv);
      // touch targets 44px
      const small = await p.evaluate(() => [...document.querySelectorAll('#brand-colours input, #brand-colours button.ak-btn')].filter(e => e.getBoundingClientRect().height < 43.5).length);
      t('every input and button is 44px tall' + tag, small === 0, String(small));
      const over = await p.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 1);
      t('no sideways scroll' + tag, !over);
      if (w === 390 && scheme === 'light') {
        // a good change: live preview follows, Save turns on
        await p.fill('[data-hex="accent:l"]', '#0A6B5C'); await p.waitForTimeout(900);
        t('good colour: no warning, Save on' + tag, (await p.$('.bc-errs')) === null && !(await p.$eval('[data-save]', e => e.disabled)));
        const acc = await p.evaluate(() => getComputedStyle(document.querySelector('[data-pv="light"] .bc-pv-tab.on')).borderBottomColor);
        t('preview tab follows the new Ride colour' + tag, acc === 'rgb(10, 107, 92)', acc);
        // picker syncs the code box
        await p.$eval('[data-pick="good:l"]', (e) => { e.value = '#0a7a52'; e.dispatchEvent(new Event('input', { bubbles: true })); }); await p.waitForTimeout(900);
        t('colour picker fills the code' + tag, (await p.inputValue('[data-hex="good:l"]')) === '#0A7A52');
        // a bad change: plain sentence, Save off
        await p.fill('[data-hex="primary:l"]', '#7A7A7A'); await p.waitForTimeout(900);
        const msg = await p.$eval('.bc-errs', e => e.textContent).catch(() => '');
        t('unreadable colour: plain warning and Save off' + tag, /hard to read/.test(msg) && await p.$eval('[data-save]', e => e.disabled), msg);
        await p.fill('[data-hex="primary:l"]', 'nope'); await p.waitForTimeout(400);
        t('not a colour: warning and the box is marked' + tag, /#RRGGBB/.test(await p.$eval('.bc-errs', e => e.textContent).catch(() => '')) && await p.$eval('[data-hex="primary:l"]', e => e.classList.contains('bad')));
        await p.fill('[data-hex="primary:l"]', '#F6C22B'); await p.waitForTimeout(900);
        // save
        await p.click('[data-save]'); await p.waitForTimeout(1200);
        const pub = await api('get_brand_colors', {});
        t('Save writes to the server' + tag, pub.data.slots.accent.light === '#0A6B5C' && pub.data.slots.good.light === '#0A7A52' && pub.data.custom === true, JSON.stringify(pub.data.slots.accent));
        t('toast says saved' + tag, /saved/i.test(await p.evaluate(() => (document.querySelector('.ak-toast') || {}).textContent || '')));
        // reload: the saved colours are shown
        await p.reload({ waitUntil: 'domcontentloaded' }); await p.waitForTimeout(2500);
        await p.evaluate(() => { document.querySelector('.nav-item[data-page="branding"]').click(); }); await p.waitForSelector('[data-hex="accent:l"]', { timeout: 8000 }).catch(() => {});
        t('after reload the saved colour is shown' + tag, (await p.inputValue('[data-hex="accent:l"]')) === '#0A6B5C');
        // reset
        await p.click('[data-reset]'); await p.waitForTimeout(400);
        t('reset asks first' + tag, !!(await p.$('.ak-modal')));
        await p.click('.ak-modal [data-no]'); await p.waitForTimeout(300);
        t('Cancel keeps the colours' + tag, (await p.inputValue('[data-hex="accent:l"]')) === '#0A6B5C');
        await p.click('[data-reset]'); await p.waitForTimeout(300); await p.click('.ak-modal [data-yes]'); await p.waitForTimeout(1500);
        const pub2 = await api('get_brand_colors', {});
        t('reset puts the ETEL colours back' + tag, pub2.data.custom === false && (await p.inputValue('[data-hex="accent:l"]')) === '#1F7BFF', JSON.stringify(pub2.data.custom));
      }
      await ctx.close();
    }
  }
  // error + Try again
  const ctx = await b.newContext({ viewport: { width: 390, height: 900 }, serviceWorkers: 'block' });
  const p = await ctx.newPage();
  await p.route(/^https?:\/\/(?!127\.0\.0\.1)/, r => r.abort());
  let fail = true;
  await local(p, r => { let a = ''; try { a = JSON.parse(r.request().postData() || '{}').action; } catch (e) { /* x */ } if (a === 'get_brand_colors' && fail) return r.fulfill({ status: 500, contentType: 'application/json', body: JSON.stringify({ success: false, message: 'Could not load the colours' }) }); return null; });
  await p.addInitScript(([tk, u]) => { try { localStorage.setItem('etel_token', tk); localStorage.setItem('etel_admin_token', tk); localStorage.setItem('etel_user', JSON.stringify(u)); } catch (e) { /* no storage */ } }, [tok, user]);
  await p.goto(B + '/admin.html', { waitUntil: 'domcontentloaded' }); await p.waitForTimeout(2500);
  await p.evaluate(() => { document.querySelector('.nav-item[data-page="branding"]').click(); }); await p.waitForSelector('[data-retry]', { timeout: 8000 }).catch(() => {});
  t('load error shows a message and Try again', !!(await p.$('.bc-fail [data-retry]')));
  fail = false; await p.click('[data-retry]'); await p.waitForTimeout(1200);
  t('Try again loads the colours', !!(await p.$('[data-hex="primary:l"]')));
  await ctx.close();
  await api('admin_brand_colors_reset', {}, tok);
  console.log(fails.length ? fails.map(f => ' FAIL ' + f).join('\n') + '\n' : '', pass + ' passed, ' + fails.length + ' failed'); await b.close();
  if (fails.length) process.exitCode = 1;
})();
