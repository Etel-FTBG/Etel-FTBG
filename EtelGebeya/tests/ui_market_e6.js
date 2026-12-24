/*
 * Browser test for E6 (run by hand, not in CI).
 *   BASE=http://127.0.0.1:8140 EG_EMAIL=... EG_PASS=... node EtelGebeya/tests/ui_market_e6.js
 * Needs a test database with products "demo-phone" and "demo-watch" (a supplier
 * product) and a sign-in. It places no order.
 */
const { chromium } = require('playwright');
const BASE = process.env.BASE || 'http://127.0.0.1:8140';
let fails = 0, passes = 0;
const ok = (c, label) => { if (c) passes++; else { fails++; console.log('  FAIL ' + label); } };

(async () => {
  const browser = await chromium.launch();
  for (const width of [360, 390, 1440]) for (const theme of ['light', 'dark']) for (const lang of ['en', 'am']) {
    const tag = `${width} ${theme} ${lang}`;
    const ctx = await browser.newContext({ viewport: { width, height: 844 }, serviceWorkers: 'block' });
    await ctx.addInitScript(([th, l]) => { localStorage.setItem('egebya_theme', th); localStorage.setItem('etel_lang', l); }, [theme, lang]);
    const page = await ctx.newPage();
    const errors = [];
    page.on('pageerror', e => errors.push(e.message));
    await page.goto(BASE + '/login');
    await page.click('.staff-toggle');
    await page.fill('#email', process.env.EG_EMAIL || '');
    await page.fill('#password', process.env.EG_PASS || '');
    await Promise.all([page.waitForNavigation(), page.click('.staff-submit')]);
    await page.goto(BASE + '/lang/' + lang);
    for (const slug of ['demo-phone', 'demo-watch']) {
      await page.goto(BASE + '/product/' + slug);
      await page.click('[data-p-add]');
      await page.waitForSelector('.p-said:not([hidden])');
    }
    for (const [name, path] of [['cart', '/cart'], ['checkout', '/checkout']]) {
      const t = `${tag} ${name}`;
      await page.goto(BASE + path);
      await page.waitForTimeout(900);
      ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), `${t}: no sideways scroll`);
      const bad = await page.evaluate(() => {
        const shown = e => e.getClientRects().length && !e.closest('#addr-map');
        const words = e => [...e.childNodes].some(n => n.nodeType === 3 && n.textContent.trim());
        return {
          small: [...document.querySelectorAll('.c-page *')].filter(e => shown(e) && words(e) && e.tagName !== 'OPTION' && parseFloat(getComputedStyle(e).fontSize) < 13).map(e => e.className || e.tagName),
          tiny: [...document.querySelectorAll('.c-page a, .c-page button, .c-page select, .c-page input[type=text], .c-page input[type=tel], .c-method')].filter(e => shown(e)).filter(e => { const r = e.getBoundingClientRect(); return r.height < 43.5 || r.width < 43.5; }).map(e => e.className || e.id || e.textContent.trim()),
        };
      });
      ok(bad.small.length === 0, `${t}: text under 13px: ${bad.small}`);
      ok(bad.tiny.length === 0, `${t}: targets under 44px: ${bad.tiny}`);
      if (process.env.SHOTS && width !== 360) {
        await page.screenshot({ path: `${process.env.SHOTS}/${name}-${width}-${theme}-${lang}.png` });
        await page.screenshot({ path: `${process.env.SHOTS}/full-${name}-${width}-${theme}-${lang}.png`, fullPage: true });
      }
    }
    ok(await page.isChecked('input[name=payment][value=cod]') && await page.isDisabled('#pay-etelpay'), `${tag}: Cash on Delivery chosen, ETEL Pay off`);
    ok((await page.textContent('#place-btn')).includes('ETB'), `${tag}: total on the button`);
    await page.goto(BASE + '/cart');
    const before = await page.textContent('#sum-total');
    await page.click('.c-row .c-qty button >> nth=1');
    await page.waitForTimeout(700);
    ok(await page.textContent('#sum-total') !== before, `${tag}: quantity changes the total`);
    await page.locator('.c-head .c-link').click();
    ok(await page.waitForSelector('.c-empty', { timeout: 6000 }).then(() => true, () => false), `${tag}: clear cart shows the empty page`);
    ok(errors.length === 0, `${tag}: script errors ${errors}`);
    await ctx.close();
  }
  await browser.close();
  console.log(`${passes} passed, ${fails} failed`);
  process.exit(fails ? 1 : 0);
})();
