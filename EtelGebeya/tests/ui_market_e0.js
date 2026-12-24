/*
 * Browser test for E0 (run by hand, not in CI).
 *   BASE=http://127.0.0.1:8140 node EtelGebeya/tests/ui_market_e0.js
 * The server needs a test database (see database/deploy_schema.sql) with one product.
 * Checks light and dark, English and Amharic, 390px and 1440px: no floating buttons,
 * the menu opens and works, the search box is usable, dark boxes have readable text.
 */
const { chromium } = require('playwright');
const BASE = process.env.BASE || 'http://127.0.0.1:8140';
let fails = 0, passes = 0;
const ok = (c, label) => { if (c) passes++; else { fails++; console.log('  FAIL ' + label); } };

/* WCAG contrast of an element against a given dark box colour. */
const contrast = (el, bg) => {
  const lum = c => { const v = c.map(x => { x /= 255; return x <= .03928 ? x / 12.92 : Math.pow((x + .055) / 1.055, 2.4); }); return .2126 * v[0] + .7152 * v[1] + .0722 * v[2]; };
  const fg = getComputedStyle(el).color.match(/\d+/g).slice(0, 3).map(Number);
  const a = lum(fg), b = lum(bg);
  return (Math.max(a, b) + .05) / (Math.min(a, b) + .05);
};

(async () => {
  const browser = await chromium.launch();
  for (const width of [390, 1440]) for (const theme of ['light', 'dark']) for (const lang of ['en', 'am']) {
    const tag = `${width} ${theme} ${lang}`;
    const ctx = await browser.newContext({ viewport: { width, height: 844 }, serviceWorkers: 'block' });
    // etel_lang is the key of the shared language picker: without it the page goes back to English.
    await ctx.addInitScript(([t, l]) => { localStorage.setItem('egebya_theme', t); localStorage.setItem('etel_lang', l); }, [theme, lang]);
    await ctx.route(/fonts\.g/, r => r.abort());
    const page = await ctx.newPage();
    await page.goto(BASE + '/lang/' + lang);
    await page.goto(BASE + '/');
    await page.waitForTimeout(900);
    ok(await page.evaluate(() => document.documentElement.lang) === lang, `${tag}: page is in ${lang}`);
    const floating = await page.evaluate(() => ['#etel-help-fab', '#etel-apps-btn', '#etelai-bubble'].filter(s => { const e = document.querySelector(s); return e && e.getClientRects().length; }));
    ok(floating.length === 0, `${tag}: floating buttons ${floating}`);
    ok(await page.evaluate(() => { const h = [...document.querySelectorAll('body *')].filter(e => e.shadowRoot); return !h.some(e => { const f = e.shadowRoot.querySelector('.fab'); return f && f.getClientRects().length; }); }), `${tag}: Aa button`);
    ok((await page.locator('.eg-search input').boundingBox()).width > 200, `${tag}: search box is wide enough`);
    ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), `${tag}: no sideways scroll`);
    await page.click('.eg-header [data-eg-more]');
    ok(await page.isVisible('#eg-more .eg-more-sheet'), `${tag}: menu opens`);
    await page.click('#eg-more [data-eg-apps]');
    ok(await page.isVisible('#etel-apps-bg'), `${tag}: ETEL apps opens from the menu`);
    await page.keyboard.press('Escape');
    await page.click('.eg-header [data-eg-more]');
    await page.click('#eg-more [data-eg-ai]');
    ok(await page.waitForSelector('#etelai-soon-card', { state: 'visible', timeout: 3000 }).then(() => true, () => false), `${tag}: ETEL AI card opens from the menu`);
    await page.click('.eg-header [data-eg-more]');
    await page.click('#eg-more [data-eg-lang]');
    ok(await page.waitForSelector('#etel-lang-sheet.open', { timeout: 3000 }).then(() => true, () => false), `${tag}: language list opens from the menu`);
    for (const [path, sel] of [['/search?q=phone', '.search-hero h2'], ['/cart', '.cart-empty h2'], ['/cart', '.cart-empty p'], ['/login', '.auth-card .auth-heading'], ['/login', '.auth-card .form-label']]) {
      await page.goto(BASE + path);
      const r = await page.locator(sel).first().evaluate(contrast, [22, 16, 8]);
      ok(r >= 4.5, `${tag}: ${sel} contrast ${r.toFixed(1)}`);
    }
    await ctx.close();
  }
  await browser.close();
  console.log(`${passes} passed, ${fails} failed`);
  process.exit(fails ? 1 : 0);
})();
