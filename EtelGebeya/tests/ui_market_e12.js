/*
 * Browser test for E12 (run by hand, not in CI): the admin pages.
 *   BASE=http://127.0.0.1:8140 EG_EMAIL=... EG_PASS=... node EtelGebeya/tests/ui_market_e12.js
 * The signed-in user is an admin of a test database with a few orders, a
 * report, a request and a catalog item. Nothing is saved or deleted.
 */
const { chromium } = require('playwright');
const BASE = process.env.BASE || 'http://127.0.0.1:8140';
let fails = 0, passes = 0;
const ok = (c, label) => { if (c) passes++; else { fails++; console.log('  FAIL ' + label); } };
const PAGES = [['dashboard', '/admin'], ['shops', '/admin/vendors'], ['products', '/admin/products'], ['orders', '/admin/orders'],
  ['payments', '/admin/payments'], ['users', '/admin/users'], ['categories', '/admin/categories'], ['catalog', '/admin/catalog'],
  ['settings', '/admin/settings'], ['deals', '/admin/deals'], ['disputes', '/admin/disputes'], ['requests', '/admin/requests']];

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
    for (const [name, path] of PAGES) {
      const t = `${tag} ${name}`;
      await page.goto(BASE + path);
      await page.waitForTimeout(600);
      const bad = await page.evaluate(() => {
        const root = document.querySelector('.dash-content');
        const shown = e => e.getClientRects().length && getComputedStyle(e).visibility !== 'hidden' && !e.closest('.ap-map, .sr-only, #eg-more');
        const words = e => [...e.childNodes].some(n => n.nodeType === 3 && n.textContent.trim());
        const lum = c => { const v = c.map(x => { x /= 255; return x <= .03928 ? x / 12.92 : Math.pow((x + .055) / 1.055, 2.4); }); return .2126 * v[0] + .7152 * v[1] + .0722 * v[2]; };
        const parse = s => { const n = s.match(/[\d.]+/g).map(Number); return [n[0], n[1], n[2], n.length > 3 ? n[3] : 1]; };
        const bgOf = el => { const chain = []; for (let e = el; e; e = e.parentElement) chain.push(e); let bg = [255, 255, 255];
          for (let i = chain.length - 1; i >= 0; i--) { const c = parse(getComputedStyle(chain[i]).backgroundColor); if (c[3] > 0) bg = [0, 1, 2].map(k => c[k] * c[3] + bg[k] * (1 - c[3])); } return bg; };
        const all = [...root.querySelectorAll('*')].filter(shown);
        const texts = all.filter(e => words(e) && !['OPTION', 'SCRIPT', 'STYLE'].includes(e.tagName));
        const name = e => (e.getAttribute('class') || e.tagName) + ':' + e.textContent.trim().slice(0, 18);
        const scrolls = e => { for (e = e.parentElement; e && e !== root; e = e.parentElement) if (/(auto|scroll)/.test(getComputedStyle(e).overflowX)) return true; return false; };
        return {
          wide: all.filter(e => !scrolls(e) && e.getBoundingClientRect().right > innerWidth + 1).map(name),
          small: texts.filter(e => parseFloat(getComputedStyle(e).fontSize) < 13).map(name),
          low: texts.map(e => { const bg = bgOf(e), f = parse(getComputedStyle(e).color); const fg = [0, 1, 2].map(k => f[k] * f[3] + bg[k] * (1 - f[3])); const a = lum(fg), b = lum(bg); return [(Math.max(a, b) + .05) / (Math.min(a, b) + .05), name(e)]; }).filter(x => x[0] < 4.5).map(x => x[1] + ' ' + x[0].toFixed(1)),
          tiny: [...root.querySelectorAll('a, button, select, textarea, input:not([type=hidden]):not([type=checkbox]):not([type=radio]):not([type=file])')].filter(shown)
            .filter(e => !(e.tagName === 'A' && e.closest('p, .hint, .eg-help'))).filter(e => { const r = e.getBoundingClientRect(); return r.height < 43.5 || r.width < 43.5; }).map(name),
          gradient: all.filter(e => !e.classList.contains("eg-ring") && /gradient/.test(getComputedStyle(e).backgroundImage)).map(name),   /* the ring is a progress arc, not decoration */
        };
      });
      ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), `${t}: no sideways scroll`);
      for (const [k, list] of Object.entries(bad)) ok(list.length === 0, `${t}: ${k} (${list.length}) ${list.slice(0, 5).join(' | ')}`);
      if (process.env.SHOTS && width !== 360) await page.screenshot({ path: `${process.env.SHOTS}/${name}-${width}-${theme}-${lang}.png` });
    }
    await page.goto(BASE + '/admin');
    const phone = width <= 768;
    ok(await page.locator('.v-tabs').isVisible() === phone && await page.locator('.dash-sidebar').isVisible() !== phone, `${tag}: tabs on phones, side menu on computers`);
    if (phone) {
      await page.click('.v-tabs .eg-more-btn');
      ok(await page.isVisible('#eg-more a[href$="/admin/disputes"]') && await page.isVisible('#eg-more a[href$="/admin/settings"]') && await page.isVisible('#eg-more form button'), `${tag}: Menu has the other pages and logout`);
    }
    ok(errors.length === 0, `${tag}: script errors ${errors}`);
    await ctx.close();
  }
  await browser.close();
  console.log(`${passes} passed, ${fails} failed`);
  process.exit(fails ? 1 : 0);
})();
