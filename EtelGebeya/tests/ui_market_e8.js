/*
 * Browser test for E8 (run by hand, not in CI).
 *   BASE=http://127.0.0.1:8140 EG_EMAIL=... EG_PASS=... node EtelGebeya/tests/ui_market_e8.js
 * The signed-in user owns the verified shop "demo", has "demo-phone" saved
 * (cheaper now) and two products have running deals.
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
    await page.goto(BASE + '/product/demo-watch');
    for (const [name, path] of [['deals', '/deals'], ['saved', '/account/wishlist']]) {
      const t = `${tag} ${name}`;
      await page.goto(BASE + path);
      await page.waitForTimeout(700);
      ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), `${t}: no sideways scroll`);
      const bad = await page.evaluate(() => {
        const shown = e => e.getClientRects().length;
        const words = e => [...e.childNodes].some(n => n.nodeType === 3 && n.textContent.trim());
        return {
          small: [...document.querySelectorAll('.v-page *')].filter(e => shown(e) && words(e) && !e.closest('.h-sr') && parseFloat(getComputedStyle(e).fontSize) < 13).map(e => e.className || e.tagName),
          tiny: [...document.querySelectorAll('.v-page a, .v-page button')].filter(e => shown(e)).filter(e => { const r = e.getBoundingClientRect(); return r.height < 43.5 || r.width < 43.5; }).map(e => e.className || e.textContent.trim()),
        };
      });
      ok(bad.small.length === 0, `${t}: text under 13px: ${bad.small}`);
      ok(bad.tiny.length === 0, `${t}: targets under 44px: ${bad.tiny}`);
      if (process.env.SHOTS && width !== 360) await page.screenshot({ path: `${process.env.SHOTS}/${name}-${width}-${theme}-${lang}.png` });
    }
    ok(await page.locator('.v-drop').count() === 1 && await page.locator('.v-seen a').count() >= 1, `${tag}: price drop and recently viewed`);
    await page.goto(BASE + '/deals');
    const first = await page.textContent('.v-count');
    await page.waitForTimeout(1200);
    ok(/^\d\d:\d\d:\d\d$/.test(first) && await page.textContent('.v-count') !== first, `${tag}: the countdown runs`);
    await page.goto(BASE + '/vendor-panel/deals');
    ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth) && await page.locator('select[name=product_id]').count() === 1, `${tag}: seller Deals page`);
    if (process.env.SHOTS && width === 390) await page.screenshot({ path: `${process.env.SHOTS}/seller-${width}-${theme}-${lang}.png` });
    ok(errors.length === 0, `${tag}: script errors ${errors}`);
    await ctx.close();
  }
  await browser.close();
  console.log(`${passes} passed, ${fails} failed`);
  process.exit(fails ? 1 : 0);
})();
