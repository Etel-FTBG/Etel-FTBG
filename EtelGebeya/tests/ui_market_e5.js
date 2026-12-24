/*
 * Browser test for E5 (run by hand, not in CI).
 *   BASE=http://127.0.0.1:8140 EG_EMAIL=... EG_PASS=... node EtelGebeya/tests/ui_market_e5.js
 * Needs a test database with a shop "demo" and the sign-in of its owner.
 * It saves a logo, a cover, a phone, the map switch and hours as that owner.
 */
const { chromium } = require('playwright');
const zlib = require('zlib');
const BASE = process.env.BASE || 'http://127.0.0.1:8140';
let fails = 0, passes = 0;
const ok = (c, label) => { if (c) passes++; else { fails++; console.log('  FAIL ' + label); } };

/* A plain colour PNG, made here so no sample photo is kept in the repo. */
function png(w, h, rgb) {
  const crc = b => { let c, t = []; for (let n = 0; n < 256; n++) { c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; } c = 0xffffffff; for (const x of b) c = t[(c ^ x) & 255] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; };
  const chunk = (type, data) => { const len = Buffer.alloc(4), sum = Buffer.alloc(4), body = Buffer.concat([Buffer.from(type), data]); len.writeUInt32BE(data.length); sum.writeUInt32BE(crc(body)); return Buffer.concat([len, body, sum]); };
  const head = Buffer.alloc(13); head.writeUInt32BE(w, 0); head.writeUInt32BE(h, 4); head[8] = 8; head[9] = 2;
  const row = Buffer.concat([Buffer.from([0]), Buffer.from(Array(w).fill(rgb).flat())]);
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', head), chunk('IDAT', zlib.deflateSync(Buffer.concat(Array(h).fill(row)))), chunk('IEND', Buffer.alloc(0))]);
}

(async () => {
  const browser = await chromium.launch();
  const seller = await browser.newPage({ viewport: { width: 390, height: 844 } });
  await seller.goto(BASE + '/login');
  await seller.click('.staff-toggle');
  await seller.fill('#email', process.env.EG_EMAIL || '');
  await seller.fill('#password', process.env.EG_PASS || '');
  await Promise.all([seller.waitForLoadState('load'), seller.click('.staff-submit')]);
  await seller.goto(BASE + '/vendor-panel/settings');
  ok(await seller.locator('#shop-look').count() === 1, 'the shop owner sees the form');
  await seller.setInputFiles('#shop-look input[name=logo]', { name: 'logo.png', mimeType: 'image/png', buffer: png(300, 300, [6, 18, 48]) });
  await seller.setInputFiles('#shop-look input[name=cover]', { name: 'cover.png', mimeType: 'image/png', buffer: png(600, 200, [184, 134, 11]) });
  await seller.fill('#shop-look input[name=public_phone]', '0916 22 33 44');
  await seller.check('#shop-look input[name=show_map]');
  await seller.fill('#shop-look input[name=opens]', '00:00');
  await seller.fill('#shop-look input[name=closes]', '23:59');
  if (process.env.SHOTS) await seller.locator('#shop-look').screenshot({ path: `${process.env.SHOTS}/seller-form.png` });
  await Promise.all([seller.waitForNavigation(), seller.click('#shop-look button[type=submit]')]);
  await seller.close();

  for (const width of [360, 390, 1440]) for (const theme of ['light', 'dark']) for (const lang of ['en', 'am']) {
    const t = `${width} ${theme} ${lang}`;
    const ctx = await browser.newContext({ viewport: { width, height: 844 }, serviceWorkers: 'block' });
    await ctx.addInitScript(([th, l]) => { localStorage.setItem('egebya_theme', th); localStorage.setItem('etel_lang', l); }, [theme, lang]);
    const page = await ctx.newPage();
    const errors = [];
    page.on('pageerror', e => errors.push(e.message));
    await page.goto(BASE + '/lang/' + lang);
    await page.goto(BASE + '/vendor/demo');
    await page.waitForTimeout(800);
    ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), `${t}: no sideways scroll`);
    ok(await page.evaluate(() => [...document.querySelectorAll('.s-cover img, .s-logo img')].every(i => i.complete && i.naturalWidth > 0) && document.querySelectorAll('.s-cover img, .s-logo img').length === 2), `${t}: logo and cover load`);
    ok(await page.locator('a[href^="tel:"]').count() === 1 && await page.locator('.s-line .ok').count() === 1, `${t}: Call and open hours`);
    for (const tab of ['products', 'about', 'reviews']) {
      await page.click('#s-t-' + tab);
      ok(await page.isVisible('#s-' + tab), `${t}: tab ${tab}`);
      const bad = await page.evaluate(() => {
        const shown = e => e.getClientRects().length;
        const words = e => [...e.childNodes].some(n => n.nodeType === 3 && n.textContent.trim());
        return {
          small: [...document.querySelectorAll('.s-page *')].filter(e => shown(e) && words(e) && !e.closest('.h-sr') && parseFloat(getComputedStyle(e).fontSize) < 13).map(e => e.className || e.tagName),
          tiny: [...document.querySelectorAll('.s-page a, .s-page button')].filter(e => shown(e)).filter(e => { const r = e.getBoundingClientRect(); return r.height < 43.5 || r.width < 43.5; }).map(e => e.className || e.textContent.trim()),
        };
      });
      ok(bad.small.length === 0, `${t} ${tab}: text under 13px: ${bad.small}`);
      ok(bad.tiny.length === 0, `${t} ${tab}: targets under 44px: ${bad.tiny}`);
    }
    if (process.env.SHOTS && width !== 360) { await page.click('#s-t-products'); await page.screenshot({ path: `${process.env.SHOTS}/shop-${width}-${theme}-${lang}.png` }); }
    ok(errors.length === 0, `${t}: script errors ${errors}`);
    await ctx.close();
  }
  await browser.close();
  console.log(`${passes} passed, ${fails} failed`);
  process.exit(fails ? 1 : 0);
})();
