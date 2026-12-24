/*
 * Browser test for E2 (run by hand, not in CI).
 *   BASE=http://127.0.0.1:8140 node EtelGebeya/tests/ui_market_e2.js
 * The server needs a test database with a verified Hawassa shop and a few products.
 * Set SHOTS=/some/folder to save screenshots.
 */
const { chromium } = require('playwright');
const BASE = process.env.BASE || 'http://127.0.0.1:8140';
let fails = 0, passes = 0;
const ok = (c, label) => { if (c) passes++; else { fails++; console.log('  FAIL ' + label); } };

(async () => {
  const browser = await chromium.launch();
  for (const width of [360, 390, 1440]) for (const theme of ['light', 'dark']) for (const lang of ['en', 'am']) {
    const t = `${width} ${theme} ${lang}`;
    const ctx = await browser.newContext({ viewport: { width, height: 844 }, serviceWorkers: 'block' });
    await ctx.addInitScript(([th, l]) => { localStorage.setItem('egebya_theme', th); localStorage.setItem('etel_lang', l); }, [theme, lang]);
    const page = await ctx.newPage();
    const errors = [];
    page.on('pageerror', e => errors.push(e.message));
    await page.goto(BASE + '/lang/' + lang);
    await page.goto(BASE + '/');
    await page.waitForTimeout(900);
    ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), `${t}: no sideways scroll`);
    ok(await page.isVisible('.h-hero h1') && await page.isVisible('.h-cta'), `${t}: hero`);
    ok(await page.locator('.h-cat').count() > 3, `${t}: category circles`);
    ok(await page.locator('.h-shop').count() >= 1, `${t}: trusted shop`);
    const cards = await page.locator('.h-grid .pc').count();
    ok(cards >= 2, `${t}: product cards (${cards})`);
    const small = await page.evaluate(() => [...document.querySelectorAll('.h-page *')]
      .filter(e => e.getClientRects().length && [...e.childNodes].some(n => n.nodeType === 3 && n.textContent.trim()) && parseFloat(getComputedStyle(e).fontSize) < 13)
      .map(e => e.className || e.tagName));
    ok(small.length === 0, `${t}: text under 13px: ${small}`);
    const tiny = await page.evaluate(() => [...document.querySelectorAll('.h-page a, .h-page button')]
      .filter(e => e.getClientRects().length).filter(e => { const r = e.getBoundingClientRect(); return r.height < 43.5 || r.width < 43.5; }).map(e => e.className || e.textContent.trim()));
    ok(tiny.length === 0, `${t}: targets under 44px: ${tiny}`);
    /* Text on the page's own boxes reads 4.5:1 or more. */
    const low = await page.evaluate(() => {
      const lum = c => { const v = c.map(x => { x /= 255; return x <= .03928 ? x / 12.92 : Math.pow((x + .055) / 1.055, 2.4); }); return .2126 * v[0] + .7152 * v[1] + .0722 * v[2]; };
      const rgb = s => s.match(/[\d.]+/g).map(Number);
      const bgOf = e => { for (; e; e = e.parentElement) { const c = rgb(getComputedStyle(e).backgroundColor); if (c.length < 4 || c[3] > .9) return c.slice(0, 3); } return [255, 255, 255]; };
      return [...document.querySelectorAll('.h-page *')].filter(e => e.getClientRects().length && !e.closest('.h-sr') && [...e.childNodes].some(n => n.nodeType === 3 && n.textContent.trim()))
        .map(e => { const a = lum(rgb(getComputedStyle(e).color).slice(0, 3)), b = lum(bgOf(e)); return [(Math.max(a, b) + .05) / (Math.min(a, b) + .05), e.className || e.tagName]; })
        .filter(x => x[0] < 4.5).map(x => x[1] + ' ' + x[0].toFixed(1));
    });
    ok(low.length === 0, `${t}: low contrast: ${low}`);
    ok(errors.length === 0, `${t}: script errors ${errors}`);
    if (process.env.SHOTS && width !== 360) {
      await page.screenshot({ path: `${process.env.SHOTS}/home-${width}-${theme}-${lang}.png` });
      await page.screenshot({ path: `${process.env.SHOTS}/full-${width}-${theme}-${lang}.png`, fullPage: true });
    }
    await page.click('.h-cta');
    await page.waitForURL('**/search**');
    ok(true, `${t}: Shop now`);
    await ctx.close();
  }
  await browser.close();
  console.log(`${passes} passed, ${fails} failed`);
  process.exit(fails ? 1 : 0);
})();
