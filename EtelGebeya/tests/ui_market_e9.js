/*
 * Browser test for E9 (run by hand, not in CI).
 *   BASE=http://127.0.0.1:8140 node EtelGebeya/tests/ui_market_e9.js
 * It opens the sign-up page signed out and sends nothing.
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
    await page.goto(BASE + '/sell');
    await page.waitForTimeout(700);
    ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), `${t}: no sideways scroll`);
    const bad = await page.evaluate(() => {
      const shown = e => e.getClientRects().length;
      const words = e => [...e.childNodes].some(n => n.nodeType === 3 && n.textContent.trim());
      const lum = c => { const v = c.map(x => { x /= 255; return x <= .03928 ? x / 12.92 : Math.pow((x + .055) / 1.055, 2.4); }); return .2126 * v[0] + .7152 * v[1] + .0722 * v[2]; };
      const rgb = s => s.match(/[\d.]+/g).map(Number);
      const bgOf = e => { for (; e; e = e.parentElement) { const c = rgb(getComputedStyle(e).backgroundColor); if (c.length < 4 || c[3] > .9) return c.slice(0, 3); } return [255, 255, 255]; };
      const texts = [...document.querySelectorAll('.w-page *')].filter(e => shown(e) && words(e));
      return {
        small: texts.filter(e => parseFloat(getComputedStyle(e).fontSize) < 13).map(e => e.className || e.tagName),
        low: texts.map(e => { const a = lum(rgb(getComputedStyle(e).color).slice(0, 3)), b = lum(bgOf(e)); return [(Math.max(a, b) + .05) / (Math.min(a, b) + .05), e.className || e.tagName]; }).filter(x => x[0] < 4.5).map(x => x[1] + ' ' + x[0].toFixed(1)),
        tiny: [...document.querySelectorAll('.w-page a, .w-page button, .w-page input:not([type=hidden]):not([type=checkbox])')].filter(e => shown(e)).filter(e => { const r = e.getBoundingClientRect(); return r.height < 43.5 || r.width < 43.5; }).map(e => e.className || e.textContent.trim()),
      };
    });
    ok(bad.small.length === 0, `${t}: text under 13px: ${bad.small}`);
    ok(bad.low.length === 0, `${t}: low contrast: ${bad.low}`);
    ok(bad.tiny.length === 0, `${t}: targets under 44px: ${bad.tiny}`);
    if (process.env.SHOTS && width !== 360) {
      await page.screenshot({ path: `${process.env.SHOTS}/sell-${width}-${theme}-${lang}.png` });
      await page.screenshot({ path: `${process.env.SHOTS}/full-sell-${width}-${theme}-${lang}.png`, fullPage: true });
    }
    await page.click('.w-open');
    ok(await page.evaluate(() => { const r = document.getElementById('open-shop').getBoundingClientRect(); return r.top < innerHeight && r.top > -5; }), `${t}: "Open my shop" goes to the form`);
    ok(errors.length === 0, `${t}: script errors ${errors}`);
    await ctx.close();
  }
  await browser.close();
  console.log(`${passes} passed, ${fails} failed`);
  process.exit(fails ? 1 : 0);
})();
