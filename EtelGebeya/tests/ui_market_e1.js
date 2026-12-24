/*
 * Browser test for E1 (run by hand, not in CI).
 *   BASE=http://127.0.0.1:8140 node EtelGebeya/tests/ui_market_e1.js
 * The server needs a test database (see database/deploy_schema.sql) with one product.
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
    const phone = width < 769;
    const ctx = await browser.newContext({ viewport: { width, height: 844 }, serviceWorkers: 'block' });
    await ctx.addInitScript(([t, l]) => { localStorage.setItem('egebya_theme', t); localStorage.setItem('etel_lang', l); }, [theme, lang]);
    const page = await ctx.newPage();
    const google = [];
    page.on('request', r => { if (/fonts\.(googleapis|gstatic)/.test(r.url())) google.push(r.url()); });
    await page.goto(BASE + '/lang/' + lang);
    for (const path of ['/', '/search?q=phone', '/cart']) {
      await page.goto(BASE + path);
      await page.waitForTimeout(700);
      const t = `${tag} ${path}`;
      ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), `${t}: no sideways scroll`);
      const small = await page.evaluate(() => [...document.querySelectorAll('.eg-header *, .eg-tabs *')]
        .filter(e => e.getClientRects().length && [...e.childNodes].some(n => n.nodeType === 3 && n.textContent.trim()) && parseFloat(getComputedStyle(e).fontSize) < 13)
        .map(e => e.className || e.tagName));
      ok(small.length === 0, `${t}: header/tab text under 13px: ${small}`);
      const tiny = await page.evaluate(() => [...document.querySelectorAll('.eg-header a, .eg-header button, .eg-tabs a')]
        .filter(e => e.getClientRects().length).filter(e => { const r = e.getBoundingClientRect(); return r.height < 43.5 && !e.matches('.eg-logo-name, .eg-deliver'); }).map(e => e.className));
      ok(tiny.length === 0, `${t}: targets under 44px: ${tiny}`);
      ok((await page.locator('.eg-search input').boundingBox()).width > 200, `${t}: search is wide`);
      ok(await page.locator('.eg-tabs').isVisible() === phone, `${t}: tabs only on phones`);
      const overlap = await page.evaluate(() => { const r = [...document.querySelectorAll('.eg-brand, .eg-header-actions')].map(e => e.getBoundingClientRect()); return r[0].right > r[1].left + 1 && r[0].top < r[1].bottom; });
      ok(!overlap, `${t}: brand and buttons do not overlap`);
    }
    ok(await page.evaluate(() => document.fonts.check('16px "EG Outfit"') && [...document.fonts].some(f => f.family.includes('EG Outfit') && f.status === 'loaded')), `${tag}: Outfit loaded`);
    ok(google.length === 0, `${tag}: Google Fonts requested`);
    if (phone) {
      await Promise.all([page.waitForURL('**/search**'), page.click('.eg-tabs [data-tab="categories"]')]);
      ok(await page.evaluate(() => document.querySelector('.eg-tabs [aria-current="page"]')?.dataset.tab) === 'categories', `${tag}: Categories tab`);
      await page.click('.eg-header [data-eg-more]');
      const before = await page.evaluate(() => document.documentElement.dataset.theme);
      await page.click('#eg-more [data-etel-theme-toggle]');
      ok(await page.evaluate(() => document.documentElement.dataset.theme) !== before, `${tag}: light/dark from the menu`);
      ok(await page.locator('#eg-more').isHidden(), `${tag}: menu closes`);
      await page.evaluate(t => localStorage.setItem('egebya_theme', t), theme);
      await page.goto(BASE + '/');
      await page.evaluate(() => scrollTo(0, document.body.scrollHeight));
      ok(await page.evaluate(() => { const f = document.querySelector('.eg-footer-bottom').getBoundingClientRect(), n = document.querySelector('.eg-tabs').getBoundingClientRect(); return f.bottom <= n.top + 1; }), `${tag}: tabs do not cover the end of the page`);
    }
    if (process.env.SHOTS && width !== 360) {
      for (const [name, path] of [['home', '/'], ['search', '/search?q=phone'], ['cart', '/cart'], ['login', '/login'], ['product', '/product/demo-phone']]) {
        await page.goto(BASE + path);
        await page.waitForTimeout(600);
        await page.screenshot({ path: `${process.env.SHOTS}/${name}-${width}-${theme}-${lang}.png` });
      }
    }
    await ctx.close();
  }
  await browser.close();
  console.log(`${passes} passed, ${fails} failed`);
  process.exit(fails ? 1 : 0);
})();
