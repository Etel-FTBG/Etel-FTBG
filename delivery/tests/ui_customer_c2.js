// Customer app C2 (Home): hero card, round category row, Order again, Popular near you, free-delivery tag, grey loading shapes, dark mode.
// Real page + fake API, 390px, light/dark, English/Amharic.   NODE_PATH=/opt/node22/lib/node_modules node delivery/tests/ui_customer_c2.js [shots-folder]
const { chromium } = require('playwright'); const path = require('path'); const http = require('http'); const fs = require('fs');
let pass = 0; const fails = []; const t = (n, c, x) => { if (c) pass++; else fails.push(n + (x ? ' -> ' + x : '')); };
const ROOT = path.join(__dirname, '..'); const SHOTS = process.argv[2] || '';
const MIME = { '.html': 'text/html', '.js': 'application/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp', '.woff2': 'font/woff2' };
const SVG = '<svg xmlns="http://www.w3.org/2000/svg" width="40" height="40"><rect width="40" height="40" fill="#C9A66B"/></svg>';
const srv = http.createServer((q, r) => {
  if (q.url.indexOf('/__img/') === 0) { r.setHeader('content-type', 'image/svg+xml'); r.end(SVG); return; }
  const f = path.join(ROOT, decodeURIComponent(q.url.split('?')[0]).replace(/\.\./g, ''));
  fs.readFile(f, (e, d) => { if (e) { r.statusCode = 404; r.end(); } else { r.setHeader('content-type', MIME[path.extname(f)] || 'application/octet-stream'); r.end(d); } });
});
let IMG = '';
const mk = (id, sg, name, biz, cat, type, price, img, rating) => ({ id, name, price, category: cat, service_giver_id: sg, business_name: biz, service_type: type, zone: 'Tabor', is_available: 1, stock_quantity: 50, is_online: 1, rating, preparation_time: 20, image_url: img, cover_url: img && sg === 14 ? img : null, logo_url: sg === 14 ? img : null, extras: [] });
const items = () => {
  const out = []; let id = 1;
  [[14, 'Mesob Kitchen', 'food', 'restaurant', '4.6'], [15, 'Green Market', 'grocery', 'grocery', '4.2'], [16, 'Sun Pharmacy', 'pharmacy', 'pharmacy', '0']].forEach(s => {
    for (let k = 1; k <= 6; k++) out.push(mk(id++, s[0], 'Item ' + s[0] + '-' + k + (k === 1 ? ' Burger' : ''), s[1], s[2], s[3], String(50 * k), IMG, s[4]));
  }); return out;
};
const ORDERS = [{ id: 31, order_code: 'ETD-31', status: 'delivered', fare_total: 450, placed_at: '2026-12-18 12:00:00', order_kind: 'delivery' }, { id: 30, order_code: 'ETD-30', status: 'delivered', fare_total: 90, placed_at: '2026-12-17 12:00:00', order_kind: 'package' }];
async function open(b, PAGE, o) {
  const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, serviceWorkers: 'block' });
  await ctx.addInitScript(([lang]) => {
    localStorage.setItem('etel_token', 'T'); localStorage.setItem('etel_user', JSON.stringify({ id: 5, name: 'Cust', phone: '0911000001', role: 'customer' }));
    localStorage.setItem('etel_lang', lang); localStorage.setItem('etel_customer_onboarded_v1', '1');
    localStorage.setItem('etel_area_v1', JSON.stringify({ code: 'hwa', manual: true, t: Date.now() }));
    localStorage.setItem('etel_area_list_v1', JSON.stringify({ t: Date.now(), enforced: true, areas: [{ code: 'hwa', name: 'Hawassa', name_am: '\u1210\u12cb\u1233' }] }));
    window.open = () => null;
  }, [o.lang]);
  const p = await ctx.newPage(); p.__errs = []; p.__calls = []; p.on('pageerror', e => p.__errs.push(e.message));
  await p.route(/maps\.googleapis\.com|fonts\.(googleapis|gstatic)\.com/, r => r.abort());
  await p.route(/boot\.php/, async r => { const u = r.request().url(); let body = {}; try { body = JSON.parse(r.request().postData() || '{}'); } catch (e) {}
    const act = (u.match(/action=([a-z_]+)/) || [])[1] || body.action; p.__calls.push(act); let data = {};
    if (act === 'customer_get_items' || act === 'get_items') { if (o.slow) await new Promise(x => setTimeout(x, o.slow)); data = { items: o.noItems ? [] : items(), count: 18 }; }
    else if (act === 'customer_get_orders') data = { orders: o.orders ? ORDERS : [] };
    else if (act === 'customer_reorder_items') data = { items: /order_id=30/.test(u) ? [] : [{ item_id: 1, name: 'Item 14-1 Burger', quantity: 2, price: 50, service_giver_id: 14, business_name: 'Mesob Kitchen', is_online: true, orderable: true }] };
    else if (act === 'customer_get_promos') data = { free_delivery_min: o.promo ? 500 : null };
    else if (act === 'customer_get_addresses') data = { addresses: [] };
    else if (act === 'get_service_areas') data = { areas: [{ code: 'hwa', name: 'Hawassa' }], enforced: true };
    r.fulfill({ contentType: 'application/json', body: JSON.stringify({ success: true, data }) }); });
  await p.goto(PAGE); if (o.early) { await p.waitForTimeout(o.early); return p; }
  await p.waitForTimeout(2800);
  await p.evaluate(d => { document.body.classList.toggle('dark-theme', d); document.documentElement.setAttribute('data-theme', d ? 'dark' : 'light'); }, o.dark);
  await p.waitForTimeout(300); return p;
}
(async () => {
  await new Promise(res => srv.listen(0, '127.0.0.1', res)); const PORT = srv.address().port; const PAGE = 'http://127.0.0.1:' + PORT + '/customer.html';
  IMG = 'http://127.0.0.1:' + PORT + '/__img/x.svg';
  const b = await chromium.launch();
  for (const lang of ['en', 'am']) for (const dark of [false, true]) {
    const tag = lang + (dark ? '-dark' : '-light');
    const p = await open(b, PAGE, { lang, dark, orders: true, promo: true });
    if (SHOTS) await p.screenshot({ path: path.join(SHOTS, 'c2-home-' + tag + '.png') });
    if (SHOTS) await p.screenshot({ path: path.join(SHOTS, 'c2-home-full-' + tag + '.png'), fullPage: true });
    const home = await p.evaluate(() => { const v = document.getElementById('view-home'); return { h: v.scrollHeight, text: v.innerText, html: v.innerHTML, over: document.documentElement.scrollWidth > 391 }; });
    t(tag + ' home is short (no full item list)', home.h < 2300, 'height ' + home.h);
    t(tag + ' no sideways scroll at 390px', !home.over);
    t(tag + ' no raw translation keys on Home', !/\bc2_[a-z_]+/.test(home.text), (home.text.match(/\bc2_[a-z_]+/) || [''])[0]);
    t(tag + ' the hard-coded promo cards are gone (WEEKEND2X, promo-track)', !/WEEKEND2X|promo-track|PREMIUM50|FREEDEL/.test(home.html));
    // hero
    const hero = await p.evaluate(() => { const h = document.getElementById('c2-hero'); if (!h) return null; const s = [].slice.call(h.querySelectorAll('.c2-slide')); const im = h.querySelector('.c2-slide img');
      return { n: s.length, vis: h.getBoundingClientRect().height > 120, text: h.innerText, img: !!im, lazy: !!im && im.getAttribute('loading') === 'lazy', wh: !!im && !!im.getAttribute('width') && !!im.getAttribute('height'), btn: !!h.querySelector('.c2-slide [data-c2-shop]'), dots: h.querySelectorAll('.c2-dot').length }; });
    t(tag + ' hero card: real shop slides with photo (lazy, fixed size)', !!hero && hero.n >= 1 && hero.n <= 3 && hero.vis && hero.img && hero.lazy && hero.wh, JSON.stringify(hero));
    t(tag + ' hero card: shows a real shop name, not a made-up promo', !!hero && /Mesob Kitchen/.test(hero.text) && !/50%|2\u00d7|2x|WEEKEND/i.test(hero.text), hero && hero.text);
    t(tag + ' hero card: one tap target and dots match slides', !!hero && hero.btn && (hero.n < 2 || hero.dots === hero.n), JSON.stringify(hero));
    t(tag + ' hero card: no fasting card without fasting data', !!hero && !/\u132f\u121d|fasting/i.test(hero.text));
    t(tag + ' hero card: free delivery line uses the real promo (ETB 500)', !!hero && /500/.test(hero.text), hero && hero.text);
    // round categories
    const cats = await p.evaluate(() => [].map.call(document.querySelectorAll('#view-home .svc-tile'), e => { const i = e.querySelector('.svc-ico'); const r = i.getBoundingClientRect(); const er = e.getBoundingClientRect(); return { w: r.width, h: r.height, rad: getComputedStyle(i).borderTopLeftRadius, img: !!i.querySelector('img'), tw: er.width, th: er.height, label: e.innerText.trim() }; }));
    t(tag + ' categories: four round tiles in one row, 44px or more', cats.length === 4 && cats.every(c => c.w >= 56 && Math.abs(c.w - c.h) < 1 && parseFloat(c.rad) >= c.w / 2 - 1 && c.th >= 44), JSON.stringify(cats));
    t(tag + ' categories: Food, Groceries and Pharmacy show a real item photo', cats.length >= 3 && cats[0].img && cats[1].img && cats[2].img, JSON.stringify(cats.map(c => c.img)));
    // order again
    const ag = await p.evaluate(() => { const a = document.getElementById('c2-again'); if (!a) return null; const cs = [].slice.call(a.querySelectorAll('.c2-again-card')); return { vis: a.getBoundingClientRect().height > 40, n: cs.length, text: a.innerText, btn: cs.map(c => !!c.querySelector('[data-c2-again]')), img: !!a.querySelector('img') }; });
    t(tag + ' order again: shows the delivered shop order, hides the package order', !!ag && ag.vis && ag.n === 1 && /Mesob Kitchen/.test(ag.text), JSON.stringify(ag));
    t(tag + ' order again: has the Order again button', !!ag && ag.btn[0] === true && (lang === 'en' ? /Order again/i.test(ag.text) : /[\u1200-\u137f]/.test(ag.text)), ag && ag.text);
    // popular
    const pop = await p.evaluate(() => { const c = [].slice.call(document.querySelectorAll('#sg-scroll .restaurant-card')); const first = c[0]; const r = first && first.getBoundingClientRect(); const ti = [].map.call(document.querySelectorAll('#view-home .section-title'), e => e.innerText.trim());
      return { n: c.length, w: r && r.width, img: !!(first && first.querySelector('img.rc-cover')), facts: first ? first.querySelectorAll('.rc-fact').length : 0, rating: !!(first && first.querySelector('.rc-rating')), free: c.map(x => !!x.querySelector('.c2-free')), freeText: (first && first.querySelector('.c2-free') || {}).innerText || '', titles: ti }; });
    t(tag + ' popular: 3 big photo shop cards with rating, time and delivery price', pop.n === 3 && pop.w >= 250 && pop.img && pop.facts >= 2 && pop.rating, JSON.stringify(pop));
    t(tag + ' popular: free delivery tag on every card (real promo, ETB 500)', pop.free.every(x => x) && /500/.test(pop.freeText), JSON.stringify(pop.free) + pop.freeText);
    t(tag + ' popular: the section is named Popular near you', lang === 'en' ? pop.titles.some(x => /Popular near you/i.test(x)) : pop.titles.some(x => /\u1260\u12a0\u1245\u122b\u1262/.test(x)), pop.titles.join('|'));
    // items grid
    const grid = await p.evaluate(() => { const g = document.getElementById('items-grid'); return { shown: g.getBoundingClientRect().height > 0 && getComputedStyle(g).display !== 'none', n: g.querySelectorAll('.item-card, .menu-item-card, [data-act]').length }; });
    t(tag + ' the full item list is hidden on Home until someone searches', !grid.shown, JSON.stringify(grid));
    // search shows results, clearing hides them
    await p.fill('#search-input', 'burger'); await p.waitForTimeout(500);
    const g2 = await p.evaluate(() => { const g = document.getElementById('items-grid'); return { shown: g.getBoundingClientRect().height > 0 && getComputedStyle(g).display !== 'none', n: g.children.length }; });
    t(tag + ' search still shows matching items', g2.shown && g2.n >= 1, JSON.stringify(g2));
    await p.fill('#search-input', ''); await p.waitForTimeout(400);
    const g3 = await p.evaluate(() => getComputedStyle(document.getElementById('items-grid')).display);
    t(tag + ' clearing the search hides the item list again', g3 === 'none', g3);
    // rules from C0/C1 still hold on Home
    const rules = await p.evaluate(() => { let small = 0, grad = 0; document.querySelectorAll('#view-home *').forEach(e => { const cs = getComputedStyle(e); if (e.childNodes.length && [].some.call(e.childNodes, n => n.nodeType === 3 && n.textContent.trim()) && parseFloat(cs.fontSize) < 12.99) small++; if (/gradient/.test(cs.backgroundImage) && !e.classList.contains('rc-shade') && !e.classList.contains('c2-shade')) grad++; });
      const fonts = getComputedStyle(document.body).fontFamily; return { small, grad, fonts }; });
    t(tag + ' Home has no text under 13px', rules.small === 0, rules.small);
    t(tag + ' Home has no gradient (only the dark shade under text on a photo)', rules.grad === 0, rules.grad);
    if (dark) { const bg = await p.evaluate(() => getComputedStyle(document.body).backgroundColor); t(tag + ' dark mode: dark page', /^rgb\((\d+), (\d+), (\d+)\)/.test(bg) && +RegExp.$1 < 40 && +RegExp.$2 < 40, bg);
      const card = await p.evaluate(() => getComputedStyle(document.querySelector('#sg-scroll .restaurant-card')).backgroundColor); t(tag + ' dark mode: shop card is dark, not white', !/rgb\(2[0-9][0-9], 2[0-9][0-9], 2[0-9][0-9]\)/.test(card), card); }
    // Order again click runs the real reorder
    if (!dark) { const before = p.__calls.filter(c => c === 'customer_reorder_items').length; await p.click('#c2-again [data-c2-again]').catch(() => {}); await p.waitForTimeout(500);
      t(tag + ' order again: the button calls the real reorder action', p.__calls.filter(c => c === 'customer_reorder_items').length > before, p.__calls.join(',')); }
    t(tag + ' no script errors', p.__errs.length === 0, p.__errs.join(' | '));
    await p.context().close();
  }
  // no promo: no tag, no free-delivery line; no orders: Order again is hidden
  { const p = await open(b, PAGE, { lang: 'en', dark: false, orders: false, promo: false });
    const r = await p.evaluate(() => ({ tags: document.querySelectorAll('.c2-free').length, again: (document.getElementById('c2-again') || {}).offsetHeight || 0, hero: (document.getElementById('c2-hero') || {}).innerText || '' }));
    t('no real promo: no free-delivery tag and no free-delivery words', r.tags === 0 && !/free delivery/i.test(r.hero), JSON.stringify(r));
    t('no past orders: Order again is hidden', r.again === 0, r.again); await p.context().close(); }
  // no items at all: hero and again hidden, shops show an honest empty line
  { const p = await open(b, PAGE, { lang: 'en', dark: false, orders: true, promo: true, noItems: true });
    const r = await p.evaluate(() => ({ hero: (document.getElementById('c2-hero') || {}).offsetHeight || 0, text: document.getElementById('view-home').innerText })); t('no shops: hero card is hidden, not empty', r.hero === 0, r.hero); await p.context().close(); }
  // loading: grey shapes, never the words Loading
  { const p = await open(b, PAGE, { lang: 'en', dark: false, orders: true, promo: true, slow: 4000, early: 900 });
    const r = await p.evaluate(() => { const sk = [].slice.call(document.querySelectorAll('#view-home .c2-skel, #view-home .skeleton-shop, #view-home .skeleton-card')).filter(e => e.getBoundingClientRect().height > 40); const hero = document.getElementById('c2-hero'); return { n: sk.length, hero: !!hero && hero.getBoundingClientRect().height > 100, text: /loading/i.test(document.getElementById('view-home').innerText), bg: sk[0] ? getComputedStyle(sk[0]).backgroundColor : '' }; });
    t('loading: grey shapes for the hero and the shops, no Loading text', r.n >= 2 && r.hero && !r.text, JSON.stringify(r));
    if (SHOTS) await p.screenshot({ path: path.join(SHOTS, 'c2-loading.png') }); await p.context().close(); }
  await b.close(); srv.close();
  console.log(pass + ' passed, ' + fails.length + ' failed'); fails.forEach(f => console.log('FAIL ' + f)); process.exit(fails.length ? 1 : 0);
})();
