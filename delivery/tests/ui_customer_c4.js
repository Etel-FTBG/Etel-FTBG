// Customer app C4 (Item): cover + logo, one info line, Popular photo cards, menu rows with photos and category tabs, gold cart bar. Real page + fake API, 390px, light/dark, English/Amharic.
// NODE_PATH=/opt/node22/lib/node_modules node delivery/tests/ui_customer_c4.js [shots-folder]
const { chromium } = require('playwright'); const path = require('path'); const http = require('http'); const fs = require('fs');
let pass = 0; const fails = []; const t = (n, c, x) => { if (c) pass++; else fails.push(n + (x ? ' -> ' + x : '')); };
const ROOT = path.join(__dirname, '..'); const SHOTS = process.argv[2] || '';
const MIME = { '.html': 'text/html', '.js': 'application/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp', '.woff2': 'font/woff2' };
const SVG = '<svg xmlns="http://www.w3.org/2000/svg" width="40" height="40"><rect width="40" height="40" fill="#C9A66B"/></svg>';
const srv = http.createServer((q, r) => { if (q.url.indexOf('/__img/') === 0) { r.setHeader('content-type', 'image/svg+xml'); r.end(SVG); return; }
  const f = path.join(ROOT, decodeURIComponent(q.url.split('?')[0]).replace(/\.\./g, '')); fs.readFile(f, (e, d) => { if (e) { r.statusCode = 404; r.end(); } else { r.setHeader('content-type', MIME[path.extname(f)] || 'application/octet-stream'); r.end(d); } }); });
let IMG = '';
const items = () => [
  { id: 1, name: 'Burger', description: 'Beef, cheese, fries and our house sauce', price: '150', category: 'food', menu_section: 'Burgers', times_ordered: 9, service_giver_id: 14, business_name: 'Mesob Kitchen', service_type: 'restaurant', zone: 'Tabor', is_available: 1, stock_quantity: 50, rating: '4.6', preparation_time: 20, image_url: IMG, gallery: [IMG + '?2'], cover_url: IMG, logo_url: IMG, extras: [{ id: 11, name: 'Cheese', price: 20 }, { id: 12, name: 'Egg', price: 15 }] },
  { id: 2, name: 'Pizza', description: '', price: '320', category: 'food', menu_section: 'Burgers', times_ordered: 5, service_giver_id: 14, business_name: 'Mesob Kitchen', service_type: 'restaurant', zone: 'Tabor', is_available: 1, stock_quantity: 50, rating: '4.6', image_url: '', cover_url: IMG, logo_url: IMG, extras: [] },
  { id: 4, name: 'Tibs', description: 'Not today', price: '210', category: 'food', menu_section: 'Burgers', times_ordered: 0, service_giver_id: 14, business_name: 'Mesob Kitchen', service_type: 'restaurant', zone: 'Tabor', is_available: 0, stock_quantity: 0, rating: '4.6', image_url: IMG, cover_url: IMG, logo_url: IMG, extras: [] }];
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
  await p.evaluate(() => { openShopDetail(14); });
  await p.waitForTimeout(o.early || 1500); return p;
}

const ev = (p, f, a) => p.evaluate(f, a).catch(() => null);
const EMOJI = /[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}\u{2B50}\u{2B06}]/u;
const OPEN = (id) => (id0) => { const r = [].slice.call(document.querySelectorAll('#shop-detail-menu-panel .c3-row')).find(x => x.innerText.indexOf(id0) !== -1); if (r) r.click(); };
async function openItem(p, nm) { await ev(p, n => { const r = [].slice.call(document.querySelectorAll('#shop-detail-menu-panel .c3-row')).find(x => x.innerText.indexOf(n) !== -1); if (r) r.click(); }, nm); await p.waitForTimeout(400); }
const R = '#item-detail-overlay';
(async () => {
  await new Promise(res => srv.listen(0, '127.0.0.1', res)); const PORT = srv.address().port; const PAGE = 'http://127.0.0.1:' + PORT + '/customer.html'; IMG = 'http://127.0.0.1:' + PORT + '/__img/x.svg';
  const b = await chromium.launch();
  for (const lang of ['en', 'am']) for (const dark of [false, true]) {
    const tag = lang + (dark ? '-dark' : '-light');
    const p = await open(b, PAGE, { lang, dark });
    await openItem(p, 'Burger');
    if (SHOTS) await p.screenshot({ path: path.join(SHOTS, 'c4-item-' + tag + '.png') });
    const sh = await ev(p, () => { const m = document.querySelector('#item-detail-overlay'); if (!m || getComputedStyle(m).display === 'none') return null; const s = m.firstElementChild, r = s.getBoundingClientRect(); const ph = s.querySelector('.c4-photo'), pr = ph && ph.getBoundingClientRect(); const x = s.querySelector('.c4-close'), xr = x && x.getBoundingClientRect(); const im = ph && ph.querySelector('img'); return { w: r.width, bot: r.bottom, vh: innerHeight, ph: pr ? pr.height : 0, x: xr ? [xr.width, xr.height] : null, xl: x ? x.getAttribute('aria-label') : '', svg: !!(x && x.querySelector('svg')), imw: im ? im.getAttribute('width') : null, over: document.documentElement.scrollWidth > innerWidth + 1 }; });
    t(tag + ' the item opens as a sheet with a 240px+ photo and a 44px close button with an icon', sh && sh.w >= 388 && sh.ph >= 240 && sh.x && sh.x[0] >= 44 && sh.x[1] >= 44 && sh.svg && sh.xl && !sh.over, JSON.stringify(sh));
    t(tag + ' photos have a fixed width and height', sh && sh.imw, JSON.stringify(sh));
    const nm = await ev(p, () => { const n = document.querySelector('.c4-name'), pr = document.querySelector('.c4-price'); return n && pr ? { n: n.innerText, nf: parseFloat(getComputedStyle(n).fontSize), p: pr.innerText, pf: parseFloat(getComputedStyle(pr).fontSize), pc: getComputedStyle(pr).color, shop: (document.querySelector('.c4-shop') || {}).innerText } : null; });
    t(tag + ' name 24px, price 24px in navy/white (not gold text), shop line', nm && nm.nf >= 24 && nm.pf >= 24 && /Burger/.test(nm.n) && /150/.test(nm.p) && /Mesob/.test(nm.shop || '') && !/rgb\(2(12|46), (175|194), (55|43)\)/.test(nm.pc), JSON.stringify(nm));
    const ex = await ev(p, () => { const rows = [].slice.call(document.querySelectorAll('.c4-extra')); return { n: rows.length, ok: rows.every(r => { const bs = [].slice.call(r.querySelectorAll('[data-act="detailExtraChange"]')); return bs.length === 2 && bs.every(x => { const q = x.getBoundingClientRect(); return q.width >= 44 && q.height >= 44; }); }), txt: (document.querySelector('.c4-extras') || {}).innerText || '' }; });
    t(tag + ' extras: each has a 44px minus and plus, with price', ex && ex.n === 2 && ex.ok && /20/.test(ex.txt) && /15/.test(ex.txt), JSON.stringify(ex));
    const lab0 = await ev(p, () => document.querySelector('.c4-add') ? document.querySelector('.c4-add').innerText.replace(/\s+/g, ' ') : null);
    await ev(p, () => { const b = document.querySelector('[data-act="detailExtraChange"][data-args="[11,1]"]'); b.click(); document.querySelectorAll('[data-act="_detailQtyChange"]')[1].click(); }); await p.waitForTimeout(150);
    const lab1 = await ev(p, () => document.querySelector('.c4-add').innerText.replace(/\s+/g, ' '));
    t(tag + ' the Add button says Add and the total: 150 -> (150+20) x 2 = 340', /170|150/.test(lab0 || '') && /340/.test(lab1 || '') && (lang === 'en' ? /^Add\s*·\s*ETB\s*340/.test(lab1) : /\d/.test(lab1)), lab0 + ' | ' + lab1);
    const ft = await ev(p, () => { const a = document.querySelector('.c4-add'), q = a.getBoundingClientRect(); const st = document.querySelector('.c4-qty'); const sr = st && st.getBoundingClientRect(); const btns = st ? [].slice.call(st.querySelectorAll('[data-act="_detailQtyChange"]')).map(x => { const r = x.getBoundingClientRect(); return [r.width, r.height]; }) : []; return { h: q.height, bot: q.bottom, vh: innerHeight, bg: getComputedStyle(a).backgroundColor, w: q.width, qty: btns, same: sr ? Math.abs(sr.top - q.top) < 40 : false }; });
    t(tag + ' sticky footer: stepper beside a 52px gold Add button inside the screen', ft && ft.h >= 52 && ft.bot <= ft.vh && ft.bg === 'rgb(246, 194, 43)' && ft.qty.length === 2 && ft.qty.every(x => x[0] >= 44 && x[1] >= 44) && ft.same, JSON.stringify(ft));
    const gold = await ev(p, () => [].slice.call(document.querySelectorAll('#item-detail-overlay *')).filter(e => { const r = e.getBoundingClientRect(); return r.width > 0 && getComputedStyle(e).backgroundColor === 'rgb(246, 194, 43)'; }).length);
    t(tag + ' exactly one gold-filled thing (the Add button)', gold === 1, String(gold));
    const car = await ev(p, () => { const c = document.getElementById('detail-carousel'), ar = [].slice.call(document.querySelectorAll('[data-act="detailCarouselGo"]')).map(x => { const r = x.getBoundingClientRect(); return [r.width, r.height]; }); return { c: !!c, ar: ar, dots: document.querySelectorAll('#detail-dots span').length }; });
    t(tag + ' two photos: carousel with 44px arrows and dots', car && car.c && car.ar.length === 2 && car.ar.every(x => x[0] >= 44 && x[1] >= 44) && car.dots === 2, JSON.stringify(car));
    const rules = await ev(p, () => { const root = document.querySelector('#item-detail-overlay'); const small = [], grad = []; const w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, null); let n; while ((n = w.nextNode())) { const s = (n.nodeValue || '').trim(); if (!s) continue; const e = n.parentElement, cs = getComputedStyle(e); if (cs.display === 'none') continue; if (parseFloat(cs.fontSize) < 12.99) small.push(s.slice(0, 20) + ':' + cs.fontSize); } root.querySelectorAll('*').forEach(e => { if (/gradient/.test(getComputedStyle(e).backgroundImage)) grad.push(e.className || e.tagName); }); return { small: small.slice(0, 4), grad: grad.slice(0, 4), emoji: /[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}\u{2B50}]/u.test(root.innerText), font: getComputedStyle(document.querySelector('.c4-name') || root).fontFamily, often: /often ordered/i.test(root.innerText) }; });
    t(tag + ' nothing under 13px, no gradient, no emoji, Outfit font, no empty "Often ordered with" row', rules && !rules.small.length && !rules.grad.length && !rules.emoji && /Outfit|Noto Sans Ethiopic/.test(rules.font) && !rules.often, JSON.stringify(rules));
    await ev(p, () => document.querySelector('.c4-add').click()); await p.waitForTimeout(300);
    const cartNow = await ev(p, () => ({ lines: cart.map(c => ({ id: c.item_id, q: c.quantity, price: c.price, x: (c.extras || []).map(e => e.id) })), shown: getComputedStyle(document.getElementById('item-detail-overlay')).display }));
    t(tag + ' Add puts 2 x Burger + Cheese in the cart (unit price 170) and closes the sheet', cartNow && cartNow.shown === 'none' && cartNow.lines.length === 1 && cartNow.lines[0].q === 2 && cartNow.lines[0].price === 170 && cartNow.lines[0].x.join() === '11', JSON.stringify(cartNow));
    // item without photo or extras: clean fallback, no extras block, Add button works
    await ev(p, () => { cart.length = 0; updateCartCount(); }); await openItem(p, 'Pizza');
    const pz = await ev(p, () => ({ ph: !!document.querySelector('.c4-photo .ph-brand, .c4-photo .c3-ph, .c4-photo svg'), broken: [].slice.call(document.querySelectorAll('.c4-photo img')).filter(i => i.complete && i.naturalWidth === 0 && getComputedStyle(i).display !== 'none').length, ex: !!document.querySelector('.c4-extras'), add: !!document.querySelector('.c4-add') }));
    t(tag + ' item without photo or extras: clean fallback picture, no extras block, Add shown', pz && pz.ph && !pz.ex && pz.add && pz.broken === 0, JSON.stringify(pz));
    await ev(p, () => closeItemDetail());
    // sold out: no Add, quiet words (not red)
    await openItem(p, 'Tibs');
    const so = await ev(p, () => { const m = document.querySelector('#item-detail-overlay'); return { add: !!m.querySelector('[data-act="detailAddToCart"]'), txt: /sold|unavail|አልቋል|የለም|አይገኝም/i.test(m.innerText), red: [].slice.call(m.querySelectorAll('*')).some(e => /rgb\(2[0-9]{2}, [0-9]{1,2}, [0-9]{1,2}\)/.test(getComputedStyle(e).color) && e.children.length === 0 && e.innerText) }; });
    t(tag + ' sold-out item: no Add button, a quiet sold-out line', so && !so.add && so.txt && !so.red, JSON.stringify(so));
    await ev(p, () => document.querySelector('.c4-close').click()); await p.waitForTimeout(150);
    t(tag + ' the close button closes the sheet', await ev(p, () => getComputedStyle(document.getElementById('item-detail-overlay')).display === 'none'));
    t(tag + ' no script errors', p.__errs.length === 0, p.__errs.join(' | ').slice(0, 300));
    await p.context().close();
  }
  await b.close(); srv.close(); console.log(pass + ' passed, ' + fails.length + ' failed'); fails.forEach(f => console.log('FAIL ' + f)); process.exit(fails.length ? 1 : 0);
})();
