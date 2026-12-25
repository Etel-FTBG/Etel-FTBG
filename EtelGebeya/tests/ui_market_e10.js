/*
 * Browser test for E10 (run by hand, not in CI).
 *   BASE=http://127.0.0.1:8140 EG_EMAIL=... EG_PASS=... node EtelGebeya/tests/ui_market_e10.js
 * The signed-in user owns a shop with at least one new order and a product
 * "demo-headphones" (id in EG_PRODUCT). Nothing is saved or deleted.
 */
const { chromium } = require('playwright');
const BASE = process.env.BASE || 'http://127.0.0.1:8140';
const PID = process.env.EG_PRODUCT || '2';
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
    for (const [name, path, scope] of [['today', '/vendor-panel', '.t-page'], ['orders', '/vendor-panel/orders', '.k-page'], ['product', `/vendor-panel/products/${PID}/edit`, '#pf']]) {
      const t = `${tag} ${name}`;
      await page.goto(BASE + path);
      await page.waitForTimeout(800);
      ok(await page.locator(scope).count() === 1, `${t}: opens`);
      ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), `${t}: no sideways scroll`);
      if (name === 'product' && width < 900) ok(await page.evaluate(() => [...document.querySelectorAll('.pf-section, .pub-card')].every(e => e.getBoundingClientRect().right <= innerWidth + 1)), `${t}: form boxes fit the screen`);
      if (theme === 'dark') ok(await page.evaluate(() => getComputedStyle(document.body).backgroundColor === 'rgb(13, 15, 20)' && getComputedStyle(document.body).backgroundImage === 'none'), `${t}: carbon background`);
      if (name !== 'product') {
        const bad = await page.evaluate((scope) => {
          const shown = e => e.getClientRects().length;
          const words = e => [...e.childNodes].some(n => n.nodeType === 3 && n.textContent.trim());
          return {
            small: [...document.querySelectorAll(scope + ' *, .v-tabs *')].filter(e => shown(e) && words(e) && parseFloat(getComputedStyle(e).fontSize) < 13).map(e => e.className || e.tagName),
            tiny: [...document.querySelectorAll(scope + ' a, ' + scope + ' button, ' + scope + ' input:not([type=hidden]), .v-tab')].filter(e => shown(e)).filter(e => { const r = e.getBoundingClientRect(); return r.height < 43.5 || r.width < 43.5; }).map(e => e.className || e.textContent.trim()),
          };
        }, scope);
        /* Text reads 4.5:1 or more on its own box (see-through boxes are laid over what is behind them). */
        const low = await page.evaluate((scope) => {
          const lum = c => { const v = c.map(x => { x /= 255; return x <= .03928 ? x / 12.92 : Math.pow((x + .055) / 1.055, 2.4); }); return .2126 * v[0] + .7152 * v[1] + .0722 * v[2]; };
          const parse = s => { const n = s.match(/[\d.]+/g).map(Number); return [n[0], n[1], n[2], n.length > 3 ? n[3] : 1]; };
          const bgOf = el => { const chain = []; for (let e = el; e; e = e.parentElement) chain.push(e); let bg = [255, 255, 255];
            for (let i = chain.length - 1; i >= 0; i--) { const c = parse(getComputedStyle(chain[i]).backgroundColor); if (c[3] > 0) bg = [0, 1, 2].map(k => c[k] * c[3] + bg[k] * (1 - c[3])); } return bg; };
          return [...document.querySelectorAll(scope + ' *, .v-tabs *, .vd-banner *')].filter(e => e.getClientRects().length && [...e.childNodes].some(n => n.nodeType === 3 && n.textContent.trim()))
            .map(e => { const bg = bgOf(e), f = parse(getComputedStyle(e).color); const fg = [0, 1, 2].map(k => f[k] * f[3] + bg[k] * (1 - f[3])); const a = lum(fg), b = lum(bg); return [(Math.max(a, b) + .05) / (Math.min(a, b) + .05), e.className || e.tagName]; })
            .filter(x => x[0] < 4.5).map(x => x[1] + ' ' + x[0].toFixed(1));
        }, scope);
        ok(low.length === 0, `${t}: low contrast: ${low}`);
        ok(bad.small.length === 0, `${t}: text under 13px: ${bad.small}`);
        ok(bad.tiny.length === 0, `${t}: targets under 44px: ${bad.tiny}`);
      }
      const phone = width <= 768;
      ok(await page.locator('.v-tabs').isVisible() === phone && await page.locator('.dash-sidebar').isVisible() !== phone, `${t}: tabs on phones, side menu on computers`);
      if (process.env.SHOTS && width !== 360) await page.screenshot({ path: `${process.env.SHOTS}/${name}-${width}-${theme}-${lang}.png` });
    }
    /* Delete belongs to its own form: saying "no" changes nothing. */
    let asked = '';
    page.once('dialog', d => { asked = d.message(); d.dismiss(); });
    const url = page.url();
    await page.click('button[form="pf-delete"]');
    await page.waitForTimeout(300);
    ok(asked !== '' && page.url() === url, `${tag}: Delete asks first`);
    await page.goto(BASE + '/vendor-panel');
    if (width <= 768) {
      await page.click('.v-tabs .eg-more-btn');
      ok(await page.isVisible('#eg-more a[href*="vendor-panel/settings"]') && await page.isVisible('#eg-more form button'), `${tag}: More has settings and logout`);
    }
    ok(errors.length === 0, `${tag}: script errors ${errors}`);
    await ctx.close();
  }
  await browser.close();
  console.log(`${passes} passed, ${fails} failed`);
  process.exit(fails ? 1 : 0);
})();
