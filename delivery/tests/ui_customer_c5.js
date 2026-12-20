// Customer app C5 (Checkout): one page - where, who, how to pay, promo and points, the total, ONE gold "Place order · ETB N".
// Real page + fake API, 390px, light/dark, English/Amharic. Nothing about money logic changes: the test checks the shown lines add up.
// NODE_PATH=/opt/node22/lib/node_modules node delivery/tests/ui_customer_c5.js [shots-folder]
const { chromium } = require('playwright'); const path = require('path'); const http = require('http'); const fs = require('fs');
let pass = 0; const fails = []; const t = (n, c, x) => { if (c) pass++; else fails.push(n + (x ? ' -> ' + x : '')); };
const ROOT = path.join(__dirname, '..'); const SHOTS = process.argv[2] || '';
const MIME = { '.html': 'text/html', '.js': 'application/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp', '.woff2': 'font/woff2' };
const srv = http.createServer((q, r) => { const f = path.join(ROOT, decodeURIComponent(q.url.split('?')[0]).replace(/\.\./g, '')); fs.readFile(f, (e, d) => { if (e) { r.statusCode = 404; r.end(); } else { r.setHeader('content-type', MIME[path.extname(f)] || 'application/octet-stream'); r.end(d); } }); });
const ITEMS = [{ id: 1, name: 'Burger', price: '150', category: 'food', service_giver_id: 14, business_name: 'Mesob Kitchen', service_type: 'restaurant', zone: 'Tabor', is_available: 1, stock_quantity: 50, is_online: 1, rating: '4.6', preparation_time: 20, extras: [] }];
async function open(b, PAGE, o) {
  const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, serviceWorkers: 'block' });
  await ctx.addInitScript(([lang]) => { localStorage.setItem('etel_token', 'T'); localStorage.setItem('etel_user', JSON.stringify({ id: 5, name: 'Cust', phone: '0911000001', role: 'customer' }));
    localStorage.setItem('etel_lang', lang); localStorage.setItem('etel_customer_onboarded_v1', '1');
    localStorage.setItem('etel_area_v1', JSON.stringify({ code: 'hwa', manual: true, t: Date.now() }));
    localStorage.setItem('etel_area_list_v1', JSON.stringify({ t: Date.now(), enforced: true, areas: [{ code: 'hwa', name: 'Hawassa', name_am: '\u1210\u12cb\u1233' }] })); window.open = () => null; }, [o.lang]);
  const p = await ctx.newPage(); p.__errs = []; p.__calls = []; p.on('pageerror', e => p.__errs.push(e.message + ' @ ' + String(e.stack || '').split('\n').slice(1, 3).join(' ')));
  await p.route(/maps\.googleapis\.com|fonts\.(googleapis|gstatic)\.com/, r => r.abort());
  await p.route(/boot\.php/, async r => { const u = r.request().url(); let body = {}; try { body = JSON.parse(r.request().postData() || '{}'); } catch (e) {}
    const act = (u.match(/action=([a-z_]+)/) || [])[1] || body.action; p.__calls.push(act); let data = {};
    if (act === 'customer_get_items' || act === 'get_items') data = { items: ITEMS, count: 1 };
    else if (act === 'get_delivery_tiers') data = { fees: { service_pct: 5, distance_on: false }, tiers: [] };
    else if (act === 'get_bank_accounts') data = { accounts: [{ bank_key: 'cbe', display_name: 'CBE', account_name: 'ETEL', account_number: '1000123' }] };
    else if (act === 'customer_loyalty') data = { points: 340, value_etb: 34, min_redeem: 100, step: 10, orders: 4, saved_etb: 0, history: [] };
    else if (act === 'customer_validate_promo') data = { code: 'PREMIUM50', discount: 50, type: 'percent', description: '' };
    else if (act === 'customer_get_addresses') data = { addresses: [] };
    else if (act === 'customer_get_orders') data = { orders: [] };
    else if (act === 'get_service_areas') data = { areas: [{ code: 'hwa', name: 'Hawassa' }], enforced: true };
    r.fulfill({ contentType: 'application/json', body: JSON.stringify({ success: true, data }) }); });
  await p.goto(PAGE); await p.waitForTimeout(2200);
  if (o.dark) await p.evaluate(() => { document.body.classList.add('dark-theme'); document.documentElement.setAttribute('data-theme', 'dark'); });
  await p.evaluate(() => { addToCart(1, 'Burger', 150, 14, 'Mesob Kitchen'); toggleCart(); });
  await p.waitForTimeout(1500); return p;
}
const num = s => parseFloat(String(s).replace(/[^\d.]/g, '')) || 0;
(async () => {
  await new Promise(res => srv.listen(0, '127.0.0.1', res)); const PAGE = 'http://127.0.0.1:' + srv.address().port + '/customer.html';
  const b = await chromium.launch();
  for (const lang of ['en', 'am']) for (const dark of [false, true]) {
    const tag = lang + (dark ? '-dark' : '-light');
    const p = await open(b, PAGE, { lang, dark });
    if (SHOTS) await p.screenshot({ path: path.join(SHOTS, 'c5-checkout-' + tag + '.png') });
    const W = '#cart-overlay .cart-drawer';
    const page = await p.evaluate(s => { const d = document.querySelector(s); const r = d.getBoundingClientRect(); const bk = d.querySelector('.cart-close'); const br = bk.getBoundingClientRect(); return { w: r.width, h: r.height, title: d.querySelector('.cart-title').innerText.trim(), back: br.width >= 44 && br.height >= 44, over: document.documentElement.scrollWidth > 391 }; }, W);
    t(tag + ' checkout is one full page at 390px', page.w >= 388 && page.h >= 840 && !page.over, JSON.stringify(page));
    t(tag + ' header says Checkout with a 44px back button', page.back && (lang === 'en' ? /Checkout/i.test(page.title) : /[\u1200-\u137f]/.test(page.title)), page.title);
    const ys = await p.evaluate(() => { const y = s => { const e = document.querySelector(s); return e ? e.getBoundingClientRect().top + window.scrollY * 0 + (document.querySelector('#cart-overlay .cart-drawer').scrollTop) : -1; };
      const top = e => { if (!e) return -1; let t = 0; while (e && e.id !== 'cart-overlay') { t += e.offsetTop || 0; e = e.offsetParent; } return t; };
      const g = s => top(document.querySelector(s));
      return { addr: g('#co-address'), who: g('#co-name'), pay: g('[data-pay="cash"]'), promo: g('.co-promo, #co-promo-input'), total: g('#c5-totals, #cart-total .c5-total'), btn: (() => { const b = document.querySelector('#checkout-btn'), f = b && b.closest('.c5-foot'), tt = document.querySelector('#c5-totals'); return f && tt && +getComputedStyle(f).order > +getComputedStyle(tt).order ? 99999 : -1; })() }; });
    t(tag + ' order of the page: address, who, pay, promo, total, place order', ys.addr > 0 && ys.addr < ys.who && ys.who < ys.pay && ys.pay < ys.promo && ys.promo < ys.total && ys.total < ys.btn, JSON.stringify(ys));
    const pay = await p.evaluate(() => [].map.call(document.querySelectorAll('#cart-checkout [data-pay]'), e => { const r = e.getBoundingClientRect(); return { k: e.getAttribute('data-pay'), h: r.height, w: r.width, dis: e.disabled }; }));
    t(tag + ' pay with: a list of 44px+ full-width rows (cash, telebirr, chapa, banks, ETEL Pay soon)', pay.length >= 5 && pay.every(x => x.h >= 44 && x.w >= 300), JSON.stringify(pay));
    await p.click('[data-pay="chapa"]'); await p.waitForTimeout(150);
    t(tag + ' pay with: tapping a row selects it (radio mark)', await p.evaluate(() => { const e = document.querySelector('[data-pay="chapa"]'); const m = e.querySelector('.c5-radio'); return !!m && e.classList.contains('c5-on') && !document.querySelector('[data-pay="cash"]').classList.contains('c5-on'); }));
    // ONE gold button
    const gold = await p.evaluate(() => [].filter.call(document.querySelectorAll('#cart-overlay button, #cart-overlay label'), e => { const r = e.getBoundingClientRect(); return r.width > 0 && /rgb\(246, 194, 43\)/.test(getComputedStyle(e).backgroundColor); }).map(e => e.id || e.className || e.textContent.slice(0, 12)));
    t(tag + ' ONE gold button on the page: Place order', gold.length === 1 && gold[0] === 'checkout-btn', JSON.stringify(gold));
    const btn = await p.evaluate(() => { const e = document.getElementById('checkout-btn'); const r = e.getBoundingClientRect(); return { txt: e.innerText.trim(), y: r.top, h: r.height, bot: r.bottom }; });
    const totalRow = await p.evaluate(() => { const rows = [].slice.call(document.querySelectorAll('#cart-total .c5-row')); return rows.map(r => r.innerText.replace(/\s+/g, ' ').trim()); });
    t(tag + ' Place order shows the total: "Place order · ETB N" and sticks to the bottom', /(ETB|\u1265\u122d)\s*\d/.test(btn.txt) && btn.h >= 48 && btn.bot <= 845 && btn.bot >= 780, JSON.stringify(btn));
    t(tag + ' totals: every line is an amount, never a percent', totalRow.length >= 3 && !/%/.test(totalRow.join(' ')) && totalRow.every(x => /\d/.test(x)), totalRow.join(' | '));
    const sum = await p.evaluate(() => { const rows = [].slice.call(document.querySelectorAll('#cart-total .c5-row')).map(r => ({ k: r.getAttribute('data-k'), v: parseFloat((r.lastElementChild.innerText.replace(/[^\d.\-\u2212]/g, '').replace('\u2212', '-')) || 0) })); return rows; });
    const plus = sum.filter(r => r.k !== 'total').reduce((a, r) => a + r.v, 0), tot = (sum.filter(r => r.k === 'total')[0] || {}).v;
    t(tag + ' totals add up (the lines shown equal the total shown)', Math.abs(plus - tot) < 0.02 && tot > 0, JSON.stringify(sum));
    t(tag + ' Place order label carries the same total', num(btn.txt.split('\u00b7').pop()) === Math.round(tot) || Math.abs(num(btn.txt.split('\u00b7').pop()) - tot) < 0.02, btn.txt + ' / ' + tot);
    // keep every feature
    const ids = await p.evaluate(() => ['co-address', 'co-name', 'co-phone', 'co-notes', 'co-schedule-toggle', 'co-photo-file', 'co-promo-input', 'tb-phone', 'bank-ref', 'co-msg', 'checkout-btn', 'wallet-info', 'chapa-info', 'telebirr-form', 'bank-form'].filter(i => !document.getElementById(i)));
    t(tag + ' every existing control is still there', ids.length === 0, ids.join(','));
    const hasPts = await p.evaluate(() => !!document.querySelector('.co-points input[type=checkbox]'));
    t(tag + ' points switch (340 points) is still there', hasPts);
    // promo changes the total by exactly the discount
    await p.fill('#co-promo-input', 'PREMIUM50'); await p.evaluate(() => applyPromo()); await p.waitForTimeout(500);
    const after = await p.evaluate(() => { const rows = [].slice.call(document.querySelectorAll('#cart-total .c5-row')).map(r => ({ k: r.getAttribute('data-k'), v: parseFloat((r.lastElementChild.innerText.replace(/[^\d.\-\u2212]/g, '').replace('\u2212', '-')) || 0) })); return rows; });
    const t2 = (after.filter(r => r.k === 'total')[0] || {}).v, d2 = (after.filter(r => r.k === 'discount')[0] || {}).v;
    t(tag + ' promo: a discount line of -50 and the total drops by exactly 50', d2 === -50 && Math.abs((tot - t2) - 50) < 0.02, JSON.stringify(after));
    // empty form: the button still validates and places no order
    const before = p.__calls.filter(c => c === 'customer_create_order').length;
    await p.evaluate(() => { document.querySelector('#cart-overlay .cart-drawer').scrollTop = 99999; document.getElementById('checkout-btn').click(); }); await p.waitForTimeout(400);
    const msg = await p.evaluate(() => { const e = document.getElementById('co-msg'); return e ? { vis: getComputedStyle(e).display !== 'none', txt: e.innerText } : null; });
    const seen = await p.evaluate(() => { const e = document.getElementById('c5-msg'), a = document.getElementById('co-address'); const inV = x => { if (!x) return false; const r = x.getBoundingClientRect(); return r.height > 0 && r.top >= 0 && r.bottom <= innerHeight; }; return { msg: inV(e) && /address/i.test(e.innerText), field: inV(a), alert: !!e && e.getAttribute('role') === 'alert' }; });
    t(tag + ' empty form: the message is seen at the button and the missing field is brought into view', seen.msg && seen.field && seen.alert, JSON.stringify(seen));
    t(tag + ' Place order with an empty form still shows the message and orders nothing', !!msg && msg.vis && p.__calls.filter(c => c === 'customer_create_order').length === before, JSON.stringify(msg));
    const rules = await p.evaluate(s => { let small = 0, grad = 0; document.querySelectorAll(s + ' *').forEach(e => { const cs = getComputedStyle(e); if (e.getBoundingClientRect().width > 0 && [].some.call(e.childNodes, n => n.nodeType === 3 && n.textContent.trim()) && parseFloat(cs.fontSize) < 12.99) small++; if (/gradient/.test(cs.backgroundImage)) grad++; }); return { small, grad, font: getComputedStyle(document.querySelector(s + ' .cart-title')).fontFamily }; }, W);
    t(tag + ' no text under 13px, no gradient', rules.small === 0 && rules.grad === 0, JSON.stringify(rules));
    t(tag + ' Outfit / Noto Ethiopic only', /Outfit|Noto Sans Ethiopic/.test(rules.font) && !/Syne|Cormorant/.test(rules.font), rules.font);
    await p.evaluate(() => closeCart()); await p.waitForTimeout(100);
    t(tag + ' back button closes checkout', await p.evaluate(() => getComputedStyle(document.getElementById('cart-overlay')).display === 'none'));
    t(tag + ' no script errors', p.__errs.length === 0, p.__errs.join('|'));
    await p.context().close();
  }
  await b.close(); srv.close(); console.log(pass + ' passed, ' + fails.length + ' failed'); fails.forEach(f => console.log('FAIL ' + f)); process.exit(fails.length ? 1 : 0);
})();
