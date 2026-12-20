// Customer app C0 (live bugs), real page + fake API, 390px phone, light + dark, English + Amharic.
//   NODE_PATH=/opt/node22/lib/node_modules node delivery/tests/ui_customer_c0.js [shots-folder]
// Checks: only Outfit / Noto Sans Ethiopic, no gradients (except a plain dark photo shade), no emoji, no text under 13px,
// the city chip sits inside the header and covers nothing, the setup popup shows once and never over a sheet, ETEL Pay says only "Coming soon".
const { chromium } = require('playwright'); const path = require('path'); const http = require('http'); const fs = require('fs');
let pass = 0; const fails = []; const t = (n, c, x) => { if (c) pass++; else fails.push(n + (x ? ' -> ' + x : '')); };
const ROOT = path.join(__dirname, '..'); const SHOTS = process.argv[2] || '';
const MIME = { '.html': 'text/html', '.js': 'application/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp', '.woff2': 'font/woff2' };
const srv = http.createServer((q, r) => { const f = path.join(ROOT, decodeURIComponent(q.url.split('?')[0]).replace(/\.\./g, '')); fs.readFile(f, (e, d) => { if (e) { r.statusCode = 404; r.end(); } else { r.setHeader('content-type', MIME[path.extname(f)] || 'application/octet-stream'); r.end(d); } }); });
const ITEMS = [{ id: 1, name: 'Burger', price: '500.00', category: 'food', service_giver_id: 14, business_name: 'Shop', zone: 'Z', is_available: 1, stock_quantity: 50, is_online: 1, extras: [] }];
async function open(b, PAGE, { lang, dark, onboarded, query }) {
  const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, serviceWorkers: 'block' });
  await ctx.addInitScript(([lang, dark, onboarded]) => {
    localStorage.setItem('etel_token', 'T'); localStorage.setItem('etel_user', JSON.stringify({ id: 5, name: 'Cust', phone: '0911000001', role: 'customer' }));
    localStorage.setItem('etel_lang', lang); if (onboarded) localStorage.setItem('etel_customer_onboarded_v1', '1');
    if (dark) localStorage.setItem('etel_theme', 'dark');
    // the city is already known (picked by hand), so the city chooser does not open by itself
    localStorage.setItem('etel_area_v1', JSON.stringify({ code: 'hwa', manual: true, t: Date.now() }));
    localStorage.setItem('etel_area_list_v1', JSON.stringify({ t: Date.now(), enforced: true, areas: [{ code: 'hwa', name: 'Hawassa', name_am: '\u1210\u12cb\u1233' }] }));
  }, [lang, dark, onboarded]);
  const p = await ctx.newPage(); p.__errs = []; p.on('pageerror', e => p.__errs.push(e.message));
  await p.route(/maps\.googleapis\.com|fonts\.(googleapis|gstatic)\.com/, r => r.abort());
  await p.route(/boot\.php/, r => { const u = r.request().url(); let body = {}; try { body = JSON.parse(r.request().postData() || '{}'); } catch (e) {}
    const act = (u.match(/action=([a-z_]+)/) || [])[1] || body.action; let data = {};
    if (act === 'customer_get_items' || act === 'get_items') data = { items: ITEMS, count: 1 };
    else if (act === 'get_service_areas') data = { areas: [{ code: 'hwa', name: 'Hawassa', name_am: '\u1210\u12cb\u1233' }], enforced: true, current: { code: 'hwa', name: 'Hawassa', name_am: '\u1210\u12cb\u1233' } };
    r.fulfill({ contentType: 'application/json', body: JSON.stringify({ success: true, data }) }); });
  await p.goto(PAGE + (query || '')); await p.waitForTimeout(2600);
  if (dark) await p.evaluate(() => { document.body.classList.add('dark-theme'); document.documentElement.setAttribute('data-theme', 'dark'); });
  else await p.evaluate(() => { document.body.classList.remove('dark-theme'); document.documentElement.setAttribute('data-theme', 'light'); });
  await p.waitForTimeout(400); return p;
}
// one audit, run in the page
const AUDIT = () => {
  const out = { badFont: [], grad: [], small: [], emoji: [], n: 0 };
  const emo = /[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}\u{2B50}\u{2B06}\u{2B07}\u{FE0F}]/u; const OK = new Set(['outfit', 'noto sans ethiopic', 'sans-serif']);
  const shade = g => !/(rgb\((?!0, 0, 0\))|rgba\((?!0, 0, 0,))/.test(g.replace(/linear-gradient\([^,]*,/, ''));   // only black / transparent stops = a photo shade
  document.querySelectorAll('body *').forEach(el => {
    const cs = getComputedStyle(el); if (cs.display === 'none' || cs.visibility === 'hidden' || /^(SCRIPT|STYLE|SVG|PATH|USE|DEFS|SYMBOL)$/i.test(el.tagName)) return;
    const r = el.getBoundingClientRect(); if (!r.width && !r.height) return; out.n++;
    const own = [].filter.call(el.childNodes, n => n.nodeType === 3).map(n => n.textContent).join('').trim();
    if (own) {
      const fam = cs.fontFamily.split(',').map(x => x.replace(/["']/g, '').trim().toLowerCase());
      if (fam.some(f => !OK.has(f))) out.badFont.push((el.id || el.className || el.tagName) + ':' + cs.fontFamily.slice(0, 40));
      if (parseFloat(cs.fontSize) < 12.99) out.small.push((el.id || el.className || el.tagName) + ':' + cs.fontSize + ':' + own.slice(0, 14));
      if (emo.test(own)) out.emoji.push(own.slice(0, 20));
    }
    ['', '::before', '::after'].forEach(ps => { const g = getComputedStyle(el, ps).backgroundImage; if (/gradient/.test(g) && !shade(g)) out.grad.push((el.id || el.className || el.tagName) + ps); });
  });
  return out;
};
(async () => {
  await new Promise(res => srv.listen(0, '127.0.0.1', res)); const PAGE = 'http://127.0.0.1:' + srv.address().port + '/customer.html';
  const b = await chromium.launch();
  for (const lang of ['en', 'am']) for (const dark of [false, true]) {
    const tag = lang + (dark ? '-dark' : '-light');
    const p = await open(b, PAGE, { lang, dark, onboarded: true });
    if (SHOTS) await p.screenshot({ path: path.join(SHOTS, 'home-' + tag + '.png') });
    const a = await p.evaluate(AUDIT);
    t(tag + ': only Outfit / Noto Sans Ethiopic', a.badFont.length === 0, a.badFont.slice(0, 5).join(' | '));
    t(tag + ': no gradients (a plain dark photo shade is fine)', a.grad.length === 0, a.grad.slice(0, 6).join(' | '));
    t(tag + ': no emoji in the text', a.emoji.length === 0, a.emoji.slice(0, 6).join(' | '));
    t(tag + ': no text under 13px', a.small.length === 0, a.small.slice(0, 6).join(' | '));
    // the city chip: inside the header, not floating, covers nothing
    const chip = await p.evaluate(() => { const c = document.querySelector('.eta-chip'); if (!c) return { none: true };
      const cr = c.getBoundingClientRect(), pos = getComputedStyle(c).position, inHeader = !!c.closest('.app-header, #c1-menu');
      const hit = ['.brand-name', '[data-act="toggleCustomerLanguage"]', '.cart-btn', '.avatar-btn', '.brand-logo'].map(s => { const e = document.querySelector(s); if (!e) return null; const r = e.getBoundingClientRect();
        return (cr.left < r.right && cr.right > r.left && cr.top < r.bottom && cr.bottom > r.top) ? s : null; }).filter(Boolean);
      return { pos, inHeader, hit, w: Math.round(cr.width), h: Math.round(cr.height) }; });
    t(tag + ': the city chip exists', !chip.none);
    if (!chip.none) { t(tag + ': the city chip is not floating', chip.pos !== 'fixed', chip.pos); t(tag + ': the city chip sits in the header or the menu (C1 moved it into the menu)', chip.inHeader);
      t(tag + ': the city chip covers no title or button', chip.hit.length === 0, chip.hit.join(',')); }
    // sheets: shop detail and the cart, no emoji / gradient / small text there either, and nothing floats over them
    await p.evaluate(() => { try { cart.push({ id: 1, item_id: 1, name: 'Burger', price: 500, quantity: 1, extras: [], xkey: '' }); toggleCart(); } catch (e) {} }); await p.waitForTimeout(1100);
    if (SHOTS) await p.screenshot({ path: path.join(SHOTS, 'cart-' + tag + '.png') });
    const a2 = await p.evaluate(AUDIT);
    t(tag + ' cart: fonts', a2.badFont.length === 0, a2.badFont.slice(0, 4).join(' | ')); t(tag + ' cart: gradients', a2.grad.length === 0, a2.grad.slice(0, 5).join(' | '));
    t(tag + ' cart: emoji', a2.emoji.length === 0, a2.emoji.slice(0, 5).join(' | ')); t(tag + ' cart: text under 13px', a2.small.length === 0, a2.small.slice(0, 5).join(' | '));
    const cartTxt = await p.evaluate(() => document.getElementById('cart-overlay').innerText);
    t(tag + ' cart: no government text', !/government|approval|\u12a2E/i.test(cartTxt), cartTxt.slice(0, 80));
    const top = await p.evaluate(() => { const c = document.querySelector('.eta-chip'); if (!c) return 'none'; const r = c.getBoundingClientRect(); const e = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2); return e && c.contains(e) ? 'chip-on-top' : 'ok'; });
    t(tag + ' cart: the city chip is not on top of the cart', top !== 'chip-on-top', top);
    // ETEL Pay card
    await p.evaluate(() => { try { closeCart && closeCart(); } catch (e) {} const o = document.getElementById('cart-overlay'); if (o) o.style.display = 'none'; });
    await p.evaluate(() => { document.querySelectorAll('.view-section').forEach(v => v.style.display = 'none'); const v = document.getElementById('view-payments'); v.style.display = 'block'; return loadPayments(); }); await p.waitForTimeout(600);
    const pay = await p.evaluate(() => document.getElementById('view-payments').innerText.replace(/\s+/g, ' '));
    const COMING = lang === 'am' ? '\u1260\u1245\u122d\u1261' : 'Coming soon', CASH = lang === 'am' ? '\u1325\u122c \u1308\u1295\u12d8\u1265' : 'Cash, telebirr and bank transfer work now';
    t(tag + ' pay: says ETEL Pay - Coming soon', pay.indexOf('ETEL Pay') >= 0 && pay.indexOf(COMING) >= 0, pay);
    t(tag + ' pay: says cash, telebirr and bank transfer work now', pay.indexOf(CASH) >= 0, pay);
    t(tag + ' pay: no government text and no broken name', !/government|approval|\u12a2E/i.test(pay), pay);
    if (SHOTS) await p.screenshot({ path: path.join(SHOTS, 'pay-' + tag + '.png') });
    t(tag + ': no page errors', p.__errs.length === 0, p.__errs.join('|')); await p.context().close();
  }
  // the setup popup
  { const p = await open(b, PAGE, { lang: 'en', dark: false, onboarded: false });
    const shown = await p.evaluate(() => !!document.getElementById('perm-onboard-bg')); t('popup: shows on first open', shown);
    if (shown) { if (SHOTS) await p.screenshot({ path: path.join(SHOTS, 'popup-light.png') });
      const pa = await p.evaluate(() => { const bg = document.getElementById('perm-onboard-bg'); const all = [bg].concat([].slice.call(bg.querySelectorAll('*')));
        let g = 0, sm = 0, em = 0; all.forEach(e => { const cs = getComputedStyle(e); if (/gradient/.test(cs.backgroundImage)) g++; const own = [].filter.call(e.childNodes, n => n.nodeType === 3).map(n => n.textContent).join('').trim(); if (own && parseFloat(cs.fontSize) < 12.99) sm++; if (/[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/u.test(own)) em++; });
        return { g, sm, em, n: document.querySelectorAll('#perm-onboard-bg').length }; });
      t('popup: no gradient, no small text, no emoji', pa.g === 0 && pa.sm === 0 && pa.em === 0, JSON.stringify(pa)); t('popup: only one', pa.n === 1); }
    t('popup: remembered as soon as it is shown', await p.evaluate(() => localStorage.getItem('etel_customer_onboarded_v1') === '1'));
    await p.reload(); await p.waitForTimeout(2600);
    t('popup: does not come back after a reload (never tapped)', !(await p.evaluate(() => !!document.getElementById('perm-onboard-bg'))));
    await p.context().close(); }
  { const p = await open(b, PAGE, { lang: 'en', dark: false, onboarded: false, query: '?order=7' }); await p.waitForTimeout(1500);
    t('popup: not over the order sheet opened by a notification', !(await p.evaluate(() => !!document.getElementById('perm-onboard-bg'))));
    t('popup: no flag set when it was skipped', await p.evaluate(() => localStorage.getItem('etel_customer_onboarded_v1') === null)); await p.context().close(); }
  await b.close(); srv.close();
  console.log(fails.length ? 'FAILED:\n' + fails.join('\n') : 'ok'); console.log('PASSED: ' + pass + ' FAILED: ' + fails.length); process.exit(fails.length ? 1 : 0);
})();
