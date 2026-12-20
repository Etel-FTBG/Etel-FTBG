// Customer app C11 (Home dishes): cover + logo, one info line, Popular photo cards, menu rows with photos and category tabs, gold cart bar. Real page + fake API, 390px, light/dark, English/Amharic.
// NODE_PATH=/opt/node22/lib/node_modules node delivery/tests/ui_customer_c11.js [shots-folder]
const { chromium } = require('playwright'); const path = require('path'); const http = require('http'); const fs = require('fs');
let pass = 0; const fails = []; const t = (n, c, x) => { if (c) pass++; else fails.push(n + (x ? ' -> ' + x : '')); };
const ROOT = path.join(__dirname, '..'); const SHOTS = process.argv[2] || '';
const MIME = { '.html': 'text/html', '.js': 'application/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp', '.woff2': 'font/woff2' };
const SVG = '<svg xmlns="http://www.w3.org/2000/svg" width="40" height="40"><rect width="40" height="40" fill="#C9A66B"/></svg>';
const srv = http.createServer((q, r) => { if (q.url.indexOf('/__img/') === 0) { r.setHeader('content-type', 'image/svg+xml'); r.end(SVG); return; }
  const f = path.join(ROOT, decodeURIComponent(q.url.split('?')[0]).replace(/\.\./g, '')); fs.readFile(f, (e, d) => { if (e) { r.statusCode = 404; r.end(); } else { r.setHeader('content-type', MIME[path.extname(f)] || 'application/octet-stream'); r.end(d); } }); });
let IMG = '';
const dish = (id, sg, biz, name, price, o) => Object.assign({ id, name, description: name + ' text', price: String(price), category: 'food', service_giver_id: sg, business_name: biz, service_type: 'restaurant', zone: 'Tabor', is_available: 1, stock_quantity: 50, is_online: 1, rating: '4.5', preparation_time: 30, times_ordered: 0, image_url: IMG, cover_url: IMG, logo_url: IMG, extras: [] }, o || {});
const items = () => [
  dish(1, 14, 'Mesob Kitchen', 'Burger', 150, { times_ordered: 9, preparation_time: 15 }),
  dish(2, 14, 'Mesob Kitchen', 'Pizza', 320, { times_ordered: 7 }),
  dish(3, 14, 'Mesob Kitchen', 'Tibs', 210, { times_ordered: 3, original_price: '250', image_url: '' }),
  dish(4, 14, 'Mesob Kitchen', 'Shiro', 80, { times_ordered: 1, preparation_time: 12 }),
  dish(5, 14, 'Mesob Kitchen', 'Juice', 60, { times_ordered: 0, preparation_time: 5, extras: [{ id: 1, name: 'Ice', price: 0 }] }),
  dish(6, 14, 'Mesob Kitchen', 'SoldOutDish', 40, { is_available: 0, stock_quantity: 0, times_ordered: 20 }),
  dish(7, 15, 'Closed Cafe', 'ClosedCake', 30, { is_online: 0, times_ordered: 50 })];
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
    else if (act === 'customer_get_items' || act === 'get_items') data = { items: o.noItems ? [] : items(), count: 7 };
    else if (act === 'get_shop_reviews') data = { reviews: [], average: 0, total: 0 };
    else if (act === 'order_chat_inbox') data = { chats: [{ order_id: 7, unread: 2 }] };
    else if (act === 'customer_loyalty') data = { points: 340, value_etb: 34, min_redeem: 100, step: 10, orders: 4, saved_etb: 0, history: [] };
    else if (act === 'customer_get_orders') data = { orders: [] };
    else if (act === 'customer_get_promos') data = { free_delivery_min: null };
    else if (act === 'get_service_areas') data = { areas: [{ code: 'hwa', name: 'Hawassa' }], enforced: true };
    r.fulfill({ contentType: 'application/json', body: JSON.stringify({ success: true, data }) }); });
  await p.goto(PAGE); await p.waitForTimeout(2200);
  if (o.dark) await p.evaluate(() => { document.body.classList.add('dark-theme'); document.documentElement.setAttribute('data-theme', 'dark'); });
  await p.evaluate(() => { });
  await p.waitForTimeout(o.early || 1500); return p;
}


const ev = (p, f, a) => p.evaluate(f, a).catch(() => null);
(async () => {
  await new Promise(res => srv.listen(0, '127.0.0.1', res)); const PORT = srv.address().port; const PAGE = 'http://127.0.0.1:' + PORT + '/customer.html'; IMG = 'http://127.0.0.1:' + PORT + '/__img/x.svg';
  const b = await chromium.launch();
  for (const lang of ['en', 'am']) for (const dark of [false, true]) {
    const tag = lang + (dark ? '-dark' : '-light');
    const p = await open(b, PAGE, { lang, dark }); await p.waitForTimeout(800);
    await ev(p, () => { const e = document.getElementById('c11-dishes'); if (e) e.scrollIntoView(); }); await p.waitForTimeout(300);
    if (SHOTS) await p.screenshot({ path: path.join(SHOTS, 'c11-home-' + tag + '.png') });
    const rows = await ev(p, () => [].slice.call(document.querySelectorAll('#c11-dishes .c11-sec')).map(s => ({ k: s.getAttribute('data-k'), h: (s.querySelector('.c11-h') || {}).innerText, names: [].slice.call(s.querySelectorAll('.c11-card .c11-name')).map(n => n.innerText) })));
    t(tag + ' Home has three dish rows: Popular dishes, Best price, Ready in 20 min', rows && rows.length === 3 && rows.map(r => r.k).join() === 'pop,best,quick' && rows.every(r => r.h && r.names.length >= 2), JSON.stringify(rows));
    t(tag + ' Popular dishes: most ordered first (Burger, Pizza, Tibs)', rows && rows[0] && rows[0].names.slice(0, 3).join() === 'Burger,Pizza,Tibs', JSON.stringify(rows && rows[0]));
    t(tag + ' Best price: the discounted dish first, then the cheapest', rows && rows[1] && rows[1].names[0] === 'Tibs' && rows[1].names.indexOf('Juice') !== -1 && rows[1].names.indexOf('Juice') < rows[1].names.indexOf('Pizza'), JSON.stringify(rows && rows[1]));
    t(tag + ' Ready in 20 min: only dishes that take 20 minutes or less, quickest first', rows && rows[2] && rows[2].names.join() === 'Juice,Shiro,Burger', JSON.stringify(rows && rows[2]));
    const none = await ev(p, () => { const t = document.getElementById('c11-dishes').innerText; return !/SoldOutDish|ClosedCake/.test(t); });
    t(tag + ' sold-out dishes and dishes of a closed shop are not shown', none === true);
    const card = await ev(p, () => { const cs = [].slice.call(document.querySelectorAll('#c11-dishes .c11-card')); const c = cs[0], r = c.getBoundingClientRect(); const a = c.querySelector('[data-act]'); const ar = a && a.getBoundingClientRect(); const im = c.querySelector('img'); return { n: cs.length, w: r.width, add: ar ? [ar.width, ar.height] : null, lazy: cs.filter(x => x.querySelector('img')).every(x => { const i = x.querySelector('img'); return i.getAttribute('loading') === 'lazy' && i.getAttribute('width') && i.getAttribute('height'); }), ph: cs.some(x => !x.querySelector('img') && x.querySelector('.c11-ph')), shop: !!c.querySelector('.c11-shop'), price: /\d/.test(c.querySelector('.c11-price').innerText) }; });
    t(tag + ' cards: sized lazy photos, a fallback picture, shop name, price, a 44px + button', card && card.lazy && card.ph && card.shop && card.price && card.add && card.add[0] >= 44 && card.add[1] >= 44 && card.w >= 130, JSON.stringify(card));
    const save = await ev(p, () => { const t = document.querySelector('#c11-dishes [data-k="best"]').innerText; return { t, pct: /%/.test(document.getElementById('c11-dishes').innerText) }; });
    t(tag + ' a discounted dish says "Save" with an amount (ETB 40), and no percent anywhere', save && /40/.test(save.t) && !save.pct, JSON.stringify(save));
    // tapping + adds (no extras), + on a dish with extras opens the item, tapping the card opens the item
    await ev(p, () => { const c = [].slice.call(document.querySelectorAll('#c11-dishes [data-k="pop"] .c11-card')).find(x => /Burger/.test(x.innerText)); c.querySelector('[data-act]').click(); }); await p.waitForTimeout(400);
    const c1 = await ev(p, () => cart.map(c => c.item_id + ':' + c.quantity).join());
    t(tag + ' the + adds one Burger to the cart', c1 === '1:1', c1);
    await ev(p, () => { window.__o = 0; const o = window.openItemDetail; window.openItemDetail = function (id) { window.__o = id; }; });
    await ev(p, () => { const c = [].slice.call(document.querySelectorAll('#c11-dishes [data-k="best"] .c11-card')).find(x => /Juice/.test(x.innerText)); c.querySelector('[data-act]').click(); });
    t(tag + ' + on a dish with extras opens the item', (await ev(p, () => window.__o)) === 5);
    await ev(p, () => { window.__o = 0; const c = [].slice.call(document.querySelectorAll('#c11-dishes [data-k="pop"] .c11-card')).find(x => /Pizza/.test(x.innerText)); c.click(); });
    t(tag + ' tapping a card opens the item', (await ev(p, () => window.__o)) === 2);
    // searching hides the rows; clearing brings them back
    await ev(p, () => { const s = document.getElementById('search-input'); s.value = 'bur'; s.dispatchEvent(new Event('input', { bubbles: true })); }); await p.waitForTimeout(300);
    const hid = await ev(p, () => document.getElementById('c11-dishes').offsetHeight === 0 || getComputedStyle(document.getElementById('c11-dishes')).display === 'none');
    t(tag + ' while searching the dish rows are hidden', hid === true);
    await ev(p, () => { const s = document.getElementById('search-input'); s.value = ''; s.dispatchEvent(new Event('input', { bubbles: true })); }); await p.waitForTimeout(300);
    const rules = await ev(p, () => { const root = document.getElementById('c11-dishes'); const small = [], grad = []; const w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, null); let n; while ((n = w.nextNode())) { const s = (n.nodeValue || '').trim(); if (!s) continue; const e = n.parentElement, cs = getComputedStyle(e); if (cs.display === 'none') continue; if (parseFloat(cs.fontSize) < 12.99) small.push(s.slice(0, 20) + ':' + cs.fontSize); } root.querySelectorAll('*').forEach(e => { if (/gradient/.test(getComputedStyle(e).backgroundImage)) grad.push(e.className); }); return { small: small.slice(0, 4), grad: grad.slice(0, 3), over: document.documentElement.scrollWidth > innerWidth + 1, emoji: /[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/u.test(root.innerText), font: getComputedStyle(root.querySelector('.c11-h') || root).fontFamily }; });
    t(tag + ' nothing under 13px, no gradient, no emoji, no sideways scroll, Outfit font', rules && !rules.small.length && !rules.grad.length && !rules.over && !rules.emoji && /Outfit|Noto Sans Ethiopic/.test(rules.font), JSON.stringify(rules));
    t(tag + ' no script errors', p.__errs.length === 0, p.__errs.join(' | ').slice(0, 300));
    await p.context().close();
  }
  // no dishes at all: the block is hidden, no empty frame
  { const p = await open(b, PAGE, { lang: 'en', dark: false, noItems: true }); await p.waitForTimeout(900);
    t('no dishes: nothing shown (no empty frame)', await ev(p, () => { const e = document.getElementById('c11-dishes'); return !e || e.querySelectorAll('.c11-card').length === 0; }));
    await p.context().close(); }
  await b.close(); srv.close(); console.log(pass + ' passed, ' + fails.length + ' failed'); fails.forEach(f => console.log('FAIL ' + f)); process.exit(fails.length ? 1 : 0);
})();
