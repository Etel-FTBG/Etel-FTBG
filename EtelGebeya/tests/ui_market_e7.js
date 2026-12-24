/*
 * Browser test for E7 (run by hand, not in CI).
 *   BASE=http://127.0.0.1:8140 EG_EMAIL=... EG_PASS=... node EtelGebeya/tests/ui_market_e7.js
 * The signed-in buyer needs orders EG-ONWAY (cash, out for delivery), EG-DONE
 * (delivered today) and EG-SUP (supplier item). It sends no report.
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
    for (const [name, path] of [['orders', '/account/orders'], ['track', '/account/orders/EG-ONWAY'], ['supplier', '/account/orders/EG-SUP'], ['return', '/account/orders/EG-DONE/return']]) {
      const t = `${tag} ${name}`;
      await page.goto(BASE + path);
      await page.waitForTimeout(600);
      ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), `${t}: no sideways scroll`);
      ok(await page.locator('.o-page').count() === 1, `${t}: opens`);
      const bad = await page.evaluate(() => {
        const shown = e => e.getClientRects().length;
        const words = e => [...e.childNodes].some(n => n.nodeType === 3 && n.textContent.trim());
        return {
          small: [...document.querySelectorAll('.o-page *')].filter(e => shown(e) && words(e) && parseFloat(getComputedStyle(e).fontSize) < 13).map(e => e.className || e.tagName),
          tiny: [...document.querySelectorAll('.o-page a, .o-page button, .o-page input[type=text], .o-page textarea, .o-opt')].filter(e => shown(e)).filter(e => { const r = e.getBoundingClientRect(); return r.height < 43.5 || r.width < 43.5; }).map(e => e.className || e.textContent.trim()),
        };
      });
      ok(bad.small.length === 0, `${t}: text under 13px: ${bad.small}`);
      ok(bad.tiny.length === 0, `${t}: targets under 44px: ${bad.tiny}`);
      if (process.env.SHOTS && width !== 360) await page.screenshot({ path: `${process.env.SHOTS}/${name}-${width}-${theme}-${lang}.png`, fullPage: false });
    }
    await page.goto(BASE + '/account/orders');
    await Promise.all([page.waitForURL('**show=delivered'), page.click('.o-chips a >> nth=2')]);
    ok(await page.locator('.o-card').count() === 1, `${tag}: Delivered filter`);
    ok(errors.length === 0, `${tag}: script errors ${errors}`);
    await ctx.close();
  }
  await browser.close();
  console.log(`${passes} passed, ${fails} failed`);
  process.exit(fails ? 1 : 0);
})();
