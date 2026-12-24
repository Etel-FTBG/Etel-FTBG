/*
 * Browser test for E4 (run by hand, not in CI).
 *   BASE=http://127.0.0.1:8140 node EtelGebeya/tests/ui_market_e4.js
 * Needs a test database with products "demo-phone" (one review, one answered
 * question) and "demo-watch" (a supplier product with delivery days).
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
    for (const [name, path] of [['product', '/product/demo-phone'], ['supplier', '/product/demo-watch']]) {
      const t = `${tag} ${name}`;
      await page.goto(BASE + path);
      await page.waitForTimeout(800);
      ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), `${t}: no sideways scroll`);
      const bad = await page.evaluate(() => {
        const shown = e => e.getClientRects().length;
        const words = e => [...e.childNodes].some(n => n.nodeType === 3 && n.textContent.trim());
        return {
          small: [...document.querySelectorAll('.p-page *')].filter(e => shown(e) && words(e) && !e.closest('.h-sr') && parseFloat(getComputedStyle(e).fontSize) < 13).map(e => e.className || e.tagName),
          tiny: [...document.querySelectorAll('.p-page a, .p-page button, .p-page select, .p-page summary')].filter(e => shown(e)).filter(e => { const r = e.getBoundingClientRect(); return r.height < 43.5 || r.width < 43.5; }).map(e => e.className || e.textContent.trim() || e.tagName),
        };
      });
      ok(bad.small.length === 0, `${t}: text under 13px: ${bad.small}`);
      ok(bad.tiny.length === 0, `${t}: targets under 44px: ${bad.tiny}`);
      const bar = await page.evaluate(() => { const b = document.querySelector('.p-buy').getBoundingClientRect(), n = document.querySelector('.eg-tabs'); const top = n && n.getClientRects().length ? n.getBoundingClientRect().top : Infinity; return b.width > 110 && b.bottom <= top + 1; });
      ok(width > 768 || bar, `${t}: Buy now is above the tabs and wide enough`);
      if (process.env.SHOTS && width !== 360) {
        await page.screenshot({ path: `${process.env.SHOTS}/${name}-${width}-${theme}-${lang}.png` });
        await page.screenshot({ path: `${process.env.SHOTS}/full-${name}-${width}-${theme}-${lang}.png`, fullPage: true });
      }
    }
    await page.goto(BASE + '/product/demo-phone');
    await page.click('#tabbtn-reviews');
    ok(await page.isVisible('.p-summary') && await page.isVisible('.p-review'), `${tag}: reviews tab`);
    await page.click('[data-p-filter="photo"]');
    ok(await page.locator('.p-review').first().isHidden(), `${tag}: "With photos" filter`);
    await page.click('[data-p-filter="photo"]');
    if (process.env.SHOTS && width === 390) await page.screenshot({ path: `${process.env.SHOTS}/reviews-${width}-${theme}-${lang}.png`, fullPage: true });
    await page.click('[data-p-add]');
    ok(await page.waitForSelector('.p-said:not([hidden])', { timeout: 4000 }).then(() => true, () => false), `${tag}: add to cart answers`);
    ok((await page.textContent('.eg-hcart .eg-cart-badge').catch(() => '')) !== '', `${tag}: cart count`);
    await Promise.all([page.waitForURL(u => /checkout|login/.test(u.pathname)), page.click('[data-p-buy]')]);
    ok(true, `${tag}: Buy now goes to checkout`);
    ok(errors.length === 0, `${tag}: script errors ${errors}`);
    await ctx.close();
  }
  await browser.close();
  console.log(`${passes} passed, ${fails} failed`);
  process.exit(fails ? 1 : 0);
})();
