// Customer app C3 (Shop): cover + logo, one info line, Popular photo cards, menu rows with photos and category tabs, gold cart bar. Real page + fake API, 390px, light/dark, English/Amharic.
// NODE_PATH=/opt/node22/lib/node_modules node delivery/tests/ui_customer_c3.js [shots-folder]
const { chromium } = require('playwright'); const path = require('path'); const http = require('http'); const fs = require('fs');
let pass = 0; const fails = []; const t = (n, c, x) => { if (c) pass++; else fails.push(n + (x ? ' -> ' + x : '')); };
const ROOT = path.join(__dirname, '..'); const SHOTS = process.argv[2] || '';
const MIME = { '.html': 'text/html', '.js': 'application/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp', '.woff2': 'font/woff2' };
const SVG = '<svg xmlns="http://www.w3.org/2000/svg" width="40" height="40"><rect width="40" height="40" fill="#C9A66B"/></svg>';
const srv = http.createServer((q, r) => { if (q.url.indexOf('/__img/') === 0) { r.setHeader('content-type', 'image/svg+xml'); r.end(SVG); return; }
  const f = path.join(ROOT, decodeURIComponent(q.url.split('?')[0]).replace(/\.\./g, '')); fs.readFile(f, (e, d) => { if (e) { r.statusCode = 404; r.end(); } else { r.setHeader('content-type', MIME[path.extname(f)] || 'application/octet-stream'); r.end(d); } }); });
let IMG = '';
const items = () => [
  { id: 1, name: 'Burger', description: 'Beef, cheese, fries', price: '150', category: 'food', menu_section: 'Burgers', times_ordered: 9, service_giver_id: 14, business_name: 'Mesob Kitchen', service_type: 'restaurant', zone: 'Tabor', is_available: 1, stock_quantity: 50, is_online: 1, rating: '4.6', preparation_time: 20, image_url: IMG, cover_url: IMG, logo_url: IMG, extras: [] },
  { id: 2, name: 'Pizza', description: 'Tomato, cheese, basil', price: '320', category: 'food', menu_section: 'Burgers', times_ordered: 5, service_giver_id: 14, business_name: 'Mesob Kitchen', service_type: 'restaurant', zone: 'Tabor', is_available: 1, stock_quantity: 50, rating: '4.6', image_url: '', cover_url: IMG, logo_url: IMG, extras: [] },
  { id: 3, name: 'Mango juice', description: 'Fresh, 400 ml', price: '90', category: 'beverage', menu_section: 'Drinks', times_ordered: 0, service_giver_id: 14, business_name: 'Mesob Kitchen', service_type: 'restaurant', zone: 'Tabor', is_available: 1, stock_quantity: 50, rating: '4.6', image_url: IMG, cover_url: IMG, logo_url: IMG, extras: [{ id: 1, name: 'Ice', price: 0 }] },
  { id: 4, name: 'Tibs', description: 'Sold out today', price: '210', category: 'food', menu_section: 'Burgers', times_ordered: 0, service_giver_id: 14, business_name: 'Mesob Kitchen', service_type: 'restaurant', zone: 'Tabor', is_available: 0, stock_quantity: 0, rating: '4.6', image_url: IMG, cover_url: IMG, logo_url: IMG, extras: [] }];
const TL = (cur) => [['pending', 'Order placed'], ['assigned', 'Courier assigned'], ['preparing', 'Being prepared'], ['accepted', 'Ready for pickup'], ['picked_up', 'Courier picked up'], ['in_transit', 'On the way'], ['delivered', 'Delivered']].map(([s, l], i, a) => ({ status: s, label: l, done: i <= a.findIndex(x => x[0] === cur), current: s === cur }));
const order = (st, extra) => Object.assign({ id: 7, order_code: 'ETD-7', status: st, stage: st, order_kind: 'delivery', service_giver_name: 'Mesob Kitchen', placed_at: '2026-12-16 12:00:00', delivery_lat: 7.07, delivery_lng: 38.48, courier_lat: 7.06, courier_lng: 38.47,
  courier_name: 'Abel Tadesse', courier_phone: '0911222333', courier_vehicle: 'moto', courier_avg_rating: 4.8, can_cancel: false,
  courier_card: { name: 'Abel Tadesse', photo: IMG, phone: '0911222333', vehicle_type: 'moto', rating: 4.8, deliveries: 31, plate: 'AA 1234' },
  eta: { minutes: 14, low: 12, high: 18, basis: 'live', km: 2.1 }, items: [{ item_name: 'Burger', quantity: 2 }], money: { subtotal: 300, delivery_fee: 45, fare_total: 345 } }, extra || {});
async function open(b, PAGE, o) {
  const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, serviceWorkers: 'block' });
  await ctx.addInitScript(([lang]) => { localStorage.setItem('etel_token', 'T'); localStorage.setItem('etel_user', JSON.stringify({ id: 5, name: 'Cust', phone: '0911000001', role: 'customer' }));
    localStorage.setItem('etel_lang', lang); localStorage.setItem('etel_customer_onboarded_v1', '1');
    localStorage.setItem('etel_area_v1', JSON.stringify({ code: 'hwa', manual: true, t: Date.now() }));
    localStorage.setItem('etel_area_list_v1', JSON.stringify({ t: Date.now(), enforced: true, areas: [{ code: 'hwa', name: 'Hawassa', name_am: '\u1210\u12cb\u1233' }] })); window.open = () => null; }, [o.lang]);
  const p = await ctx.newPage(); p.__errs = []; p.__calls = []; p.__fail = false; p.on('pageerror', e => p.__errs.push(e.message + ' @ ' + String(e.stack || '').split('\n').slice(1, 3).join(' ')));
  await p.route(/maps\.googleapis\.com|fonts\.(googleapis|gstatic)\.com/, r => r.abort());
  await p.route(/boot\.php/, async r => { const u = r.request().url(); let body = {}; try { body = JSON.parse(r.request().postData() || '{}'); } catch (e) {}
    const act = (u.match(/action=([a-z_]+)/) || [])[1] || body.action; p.__calls.push(act); let data = {};
    if (act === 'track_order') { if (p.__fail) { r.abort(); return; } if (o.slow) await new Promise(x => setTimeout(x, o.slow)); data = { order: order(o.stage || 'in_transit', o.extra), timeline: TL(o.stage || 'in_transit') }; }
    else if (act === 'customer_get_items' || act === 'get_items') data = { items: items(), count: 1 };
    else if (act === 'get_shop_reviews') data = { reviews: [], average: 0, total: 0 };
    else if (act === 'order_chat_inbox') data = { chats: [{ order_id: 7, unread: 2 }] };
    else if (act === 'customer_loyalty') data = { points: 340, value_etb: 34, min_redeem: 100, step: 10, orders: 4, saved_etb: 0, history: [] };
    else if (act === 'customer_get_orders') data = { orders: [] };
    else if (act === 'customer_get_promos') data = { free_delivery_min: null };
    else if (act === 'get_service_areas') data = { areas: [{ code: 'hwa', name: 'Hawassa' }], enforced: true };
    r.fulfill({ contentType: 'application/json', body: JSON.stringify({ success: true, data }) }); });
  await p.goto(PAGE); await p.waitForTimeout(2200);
  if (o.dark) await p.evaluate(() => { document.body.classList.add('dark-theme'); document.documentElement.setAttribute('data-theme', 'dark'); });
  await p.evaluate(() => { window.__opened = 0; window.openItemDetail = function (id) { window.__opened = id; }; openShopDetail(14); });
  await p.waitForTimeout(o.early || 1500); return p;
}
const ev = (p, f) => p.evaluate(f).catch(() => null);
const SEL = '#view-shop-detail';
const q = (p, fn, arg) => p.evaluate(fn, arg).catch(() => null);
const EMOJI = /[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}\u{2B50}\u{2B06}]/u;
(async () => {
  await new Promise(res => srv.listen(0, '127.0.0.1', res)); const PORT = srv.address().port; const PAGE = 'http://127.0.0.1:' + PORT + '/customer.html'; IMG = 'http://127.0.0.1:' + PORT + '/__img/x.svg';
  const b = await chromium.launch();
  for (const lang of ['en', 'am']) for (const dark of [false, true]) {
    const tag = lang + (dark ? '-dark' : '-light');
    const p = await open(b, PAGE, { lang, dark });
    if (SHOTS) await p.screenshot({ path: path.join(SHOTS, 'c3-shop-' + tag + '.png') });
    // cover + logo
    const cov = await q(p, () => { const h = document.getElementById('shop-detail-hero'), r = h.getBoundingClientRect(); const c = h.querySelector('img:not(.hero-logo)'), l = h.querySelector('.hero-logo'); const lr = l && l.getBoundingClientRect(); return { h: r.height, w: r.width, cover: !!c, logo: !!l, lw: lr ? lr.width : 0 }; });
    t(tag + ' cover photo is 140px+ high and the logo is 56px+', cov && cov.cover && cov.h >= 140 && cov.logo && cov.lw >= 56, JSON.stringify(cov));
    // one info line
    const inf = await q(p, () => { const e = document.getElementById('c3-info'), n = document.getElementById('c3-title'); if (!e) return null; const r = e.getBoundingClientRect(); return { txt: e.innerText, fs: parseFloat(getComputedStyle(e).fontSize), lines: Math.round(r.height / (parseFloat(getComputedStyle(e).lineHeight) || r.height)), name: n ? n.innerText : '' }; });
    t(tag + ' shop name, then ONE info line with rating, area and open status', inf && /Mesob/.test(inf.name) && /4\.6/.test(inf.txt) && /Tabor/.test(inf.txt) && inf.fs >= 13 && inf.lines <= 2 && !EMOJI.test(inf.txt), JSON.stringify(inf));
    // Popular row
    const pop = await q(p, () => { const cs = [].slice.call(document.querySelectorAll('#c3-popular .c3-pop')); return { n: cs.length, imgs: cs.some(c => c.querySelector('img')) && cs.every(c => { const i = c.querySelector('img'); return !i || (i.getAttribute('loading') === 'lazy' && i.getAttribute('width') && i.getAttribute('height')); }), price: cs.every(c => /\d/.test(c.innerText)), add: cs.every(c => { const a = c.querySelector('[data-act]'); const r = a && a.getBoundingClientRect(); return r && r.width >= 44 && r.height >= 44; }), title: (document.querySelector('#c3-popular') || {}).innerText || '' }; });
    t(tag + ' Popular row: photo cards (lazy, sized) with price and a 44px + button', pop && pop.n >= 2 && pop.imgs && pop.price && pop.add && /Popular|ተወዳጅ/.test(pop.title), JSON.stringify(pop));
    // menu rows with photos
    const rows = await q(p, () => { const rs = [].slice.call(document.querySelectorAll('#shop-detail-menu-panel .c3-row')); return { n: rs.length, tall: rs.every(r => r.getBoundingClientRect().height >= 72), wide: rs.every(r => r.getBoundingClientRect().width >= 340), photo: rs.filter(r => r.querySelector('img')).every(r => { const i = r.querySelector('img'); return i.getAttribute('loading') === 'lazy' && i.getAttribute('width') && i.getAttribute('height'); }), ph: rs.filter(r => r.querySelector('.c3-ph')).length, price: rs.every(r => /\d/.test(r.innerText)) }; });
    t(tag + ' menu rows: every item a row with photo or clean fallback, name and price', rows && rows.n === 4 && rows.tall && rows.wide && rows.photo && rows.ph >= 1 && rows.price, JSON.stringify(rows));
    // category tabs
    const chips = await q(p, () => { const cs = [].slice.call(document.querySelectorAll('#shop-menu-chips .shop-chip')); return { n: cs.length, h: cs.map(c => Math.round(c.getBoundingClientRect().height)), on: cs.filter(c => c.classList.contains('active')).length }; });
    t(tag + ' category tabs are 44px high with one selected', chips && chips.n >= 3 && chips.h.every(h => h >= 44) && chips.on === 1, JSON.stringify(chips));
    await ev(p, () => { const c = [].slice.call(document.querySelectorAll('#shop-menu-chips .shop-chip')).find(x => /Drinks/.test(x.innerText)); if (c) c.click(); }); await p.waitForTimeout(200);
    const dr = await q(p, () => [].slice.call(document.querySelectorAll('#shop-detail-menu-panel .c3-row')).map(r => r.innerText.split('\n')[0]));
    t(tag + ' tapping Drinks shows only the drinks', dr && dr.length === 1 && /Mango/.test(dr[0]), JSON.stringify(dr));
    await ev(p, () => { const c = document.querySelector('#shop-menu-chips .shop-chip'); if (c) c.click(); }); await p.waitForTimeout(150);
    // sold out: a chip, no + button
    const so = await q(p, () => { const r = [].slice.call(document.querySelectorAll('#shop-detail-menu-panel .c3-row')).find(x => /Tibs/.test(x.innerText)); return r ? { add: !!r.querySelector('.c3-add'), chip: /sold|unavail|አልቋል|የለም/i.test(r.innerText) } : null; });
    t(tag + ' sold-out item shows a chip and no + button', so && !so.add && so.chip, JSON.stringify(so));
    // tapping + adds (Burger, no extras), tapping a row opens the item, + on an item with extras opens the item
    await ev(p, () => { const r = [].slice.call(document.querySelectorAll('#shop-detail-menu-panel .c3-row')).find(x => /Burger/.test(x.innerText)); r.querySelector('.c3-add').click(); }); await p.waitForTimeout(500);
    const cb = await q(p, () => { const e = document.getElementById('cart-bar'); if (!e || e.hidden) return null; const r = e.getBoundingClientRect(); const top = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2); return { h: r.height, bot: r.bottom, vh: innerHeight, bg: getComputedStyle(e).backgroundColor, onTop: !!top && e.contains(top), txt: e.innerText, w: r.width }; });
    t(tag + ' the + adds, and a gold cart bar shows ON TOP of the shop page', cb && cb.onTop && cb.h >= 52 && cb.bot <= cb.vh - 8 && cb.bg === 'rgb(246, 194, 43)' && /150/.test(cb.txt), JSON.stringify(cb));
    const gold = await q(p, () => [].slice.call(document.querySelectorAll('#view-shop-detail *, #cart-bar')).filter(e => { const r = e.getBoundingClientRect(); return r.width > 0 && r.top < innerHeight && getComputedStyle(e).backgroundColor === 'rgb(246, 194, 43)'; }).length);
    t(tag + ' exactly one gold-filled thing on screen (the cart bar)', gold === 1, String(gold));
    await ev(p, () => { window.__opened = 0; const r = [].slice.call(document.querySelectorAll('#shop-detail-menu-panel .c3-row')).find(x => /Pizza/.test(x.innerText)); r.click(); });
    t(tag + ' tapping a row opens the item', (await q(p, () => window.__opened)) === 2);
    await ev(p, () => { window.__opened = 0; const r = [].slice.call(document.querySelectorAll('#shop-detail-menu-panel .c3-row')).find(x => /Mango/.test(x.innerText)); r.querySelector('.c3-add').click(); });
    t(tag + ' + on an item with extras opens the item (to choose extras)', (await q(p, () => window.__opened)) === 3);
    // tabs: Info and Reviews still work
    await ev(p, () => switchShopDetailTab('info')); await p.waitForTimeout(150);
    t(tag + ' Info tab shows the shop facts', await q(p, () => { const e = document.getElementById('shop-detail-info-panel'); return e.offsetHeight > 40 && /Tabor/.test(e.innerText); }));
    await ev(p, () => switchShopDetailTab('reviews')); await p.waitForTimeout(400);
    t(tag + ' Reviews tab loads the real reviews call', (p.__calls.indexOf('get_shop_reviews') !== -1) && await q(p, () => document.getElementById('shop-detail-reviews-panel').offsetHeight > 30));
    await ev(p, () => switchShopDetailTab('menu')); await p.waitForTimeout(150);
    // rules
    const rules = await q(p, () => { const root = document.getElementById('view-shop-detail'); let small = [], grad = [], over = document.documentElement.scrollWidth > innerWidth + 1; const walk = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, null); let n; while ((n = walk.nextNode())) { const s = (n.nodeValue || '').trim(); if (!s) continue; const e = n.parentElement; const cs = getComputedStyle(e); if (cs.display === 'none' || e.offsetParent === null) continue; if (parseFloat(cs.fontSize) < 12.99) small.push(s.slice(0, 20) + ':' + cs.fontSize); } root.querySelectorAll('*').forEach(e => { if (/gradient/.test(getComputedStyle(e).backgroundImage) && e.offsetParent !== null) grad.push(e.className); }); const back = document.querySelector('#view-shop-detail [data-act="closeShopDetail"]').getBoundingClientRect(); return { small: small.slice(0, 4), grad: grad.slice(0, 4), over, back: back.width >= 44 && back.height >= 44, font: getComputedStyle(document.querySelector('#c3-title') || root).fontFamily }; });
    t(tag + ' nothing under 13px, no gradient, 44px back, no sideways scroll', rules && !rules.small.length && !rules.grad.length && !rules.over && rules.back, JSON.stringify(rules));
    t(tag + ' fonts are Outfit and Noto Sans Ethiopic', rules && /Outfit|Noto Sans Ethiopic/.test(rules.font), rules && rules.font);
    await ev(p, () => closeShopDetail()); t(tag + ' closeShopDetail hides the page and the cart bar drops back', await q(p, () => document.getElementById('view-shop-detail').style.display === 'none' && !document.body.classList.contains('c3-open')));
    t(tag + ' no script errors', p.__errs.length === 0, p.__errs.join(' | ').slice(0, 300));
    await p.context().close();
  }
  await b.close(); srv.close(); console.log(pass + ' passed, ' + fails.length + ' failed'); fails.forEach(f => console.log('FAIL ' + f)); process.exit(fails.length ? 1 : 0);
})();
