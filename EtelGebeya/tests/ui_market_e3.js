/*
 * Browser test for E3 (run by hand, not in CI).
 *   BASE=http://127.0.0.1:8140 node EtelGebeya/tests/ui_market_e3.js
 * The server needs a test database with a few products whose names include "phone".
 * Set SHOTS=/some/folder to save screenshots.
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
    await page.goto(BASE + '/lang/' + lang);
    for (const [name, path] of [['list', '/search?q=phone'], ['category', '/category/electronics'], ['empty', '/search?q=air+fryer']]) {
      const t = `${tag} ${name}`;
      await page.goto(BASE + path);
      await page.waitForTimeout(700);
      ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), `${t}: no sideways scroll`);
      const bad = await page.evaluate(() => {
        const shown = e => e.getClientRects().length;
        const words = e => [...e.childNodes].some(n => n.nodeType === 3 && n.textContent.trim());
        return {
          small: [...document.querySelectorAll('.l-page *')].filter(e => shown(e) && words(e) && !e.closest('.h-sr') && parseFloat(getComputedStyle(e).fontSize) < 13).map(e => e.className || e.tagName),
          tiny: [...document.querySelectorAll('.l-page a, .l-page button, .l-page select')].filter(e => shown(e)).filter(e => { const r = e.getBoundingClientRect(); return r.height < 43.5 || r.width < 43.5; }).map(e => e.className || e.tagName),
        };
      });
      ok(bad.small.length === 0, `${t}: text under 13px: ${bad.small}`);
      ok(bad.tiny.length === 0, `${t}: targets under 44px: ${bad.tiny}`);
      if (process.env.SHOTS && width !== 360) await page.screenshot({ path: `${process.env.SHOTS}/${name}-${width}-${theme}-${lang}.png` });
    }
    /* Suggestions and recent searches. */
    await page.goto(BASE + '/');
    await page.fill('.eg-header .eg-search input', 'pho');
    ok(await page.waitForSelector('.eg-suggest a[href*="/product/"]', { state: 'visible', timeout: 4000 }).then(() => true, () => false), `${tag}: product suggestions`);
    if (process.env.SHOTS && width === 390) await page.screenshot({ path: `${process.env.SHOTS}/suggest-${width}-${theme}-${lang}.png` });
    await page.press('.eg-header .eg-search input', 'Enter');
    await page.waitForURL('**/search?q=pho**');
    await page.goto(BASE + '/');
    await page.click('.eg-header .eg-search input');
    ok(await page.waitForSelector('.eg-suggest a', { state: 'visible', timeout: 4000 }).then(() => true, () => false)
      && (await page.textContent('.eg-suggest')).includes('pho'), `${tag}: recent search is offered`);
    await page.click('.eg-suggest button');
    ok(await page.locator('.eg-suggest').isHidden(), `${tag}: recent searches can be cleared`);
    /* Filters and sort. */
    await page.goto(BASE + '/search?q=phone');
    await page.click('.l-filters .l-chip >> nth=0');
    ok(page.url().includes('today=1') && await page.locator('.l-chip.on').count() === 1, `${tag}: Today chip`);
    await Promise.all([page.waitForURL('**sort=price_desc**'), page.selectOption('.l-sort select', 'price_desc')]);
    ok(page.url().includes('today=1'), `${tag}: sort keeps the filter`);
    ok(errors.length === 0, `${tag}: script errors ${errors}`);
    await ctx.close();
  }
  await browser.close();
  console.log(`${passes} passed, ${fails} failed`);
  process.exit(fails ? 1 : 0);
})();
