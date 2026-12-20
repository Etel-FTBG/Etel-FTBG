// Customer app C8 (Orders + Favorites): cover + logo, one info line, Popular photo cards, menu rows with photos and category tabs, gold cart bar. Real page + fake API, 390px, light/dark, English/Amharic.
// NODE_PATH=/opt/node22/lib/node_modules node delivery/tests/ui_customer_c8.js [shots-folder]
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
const ORD = [
  { id: 1, order_code: 'ETD-1', status: 'pending', order_kind: 'delivery', to_zone: 'Tabor', recipient_name: 'Abel', placed_at: '2026-12-20 12:00:00', fare_total: '300', payment_method: 'cash' },
  { id: 2, order_code: 'ETD-2', status: 'delivered', order_kind: 'delivery', to_zone: 'Tabor', recipient_name: 'Abel', placed_at: '2026-12-19 12:00:00', fare_total: '450', payment_method: 'telebirr', my_rating: null },
  { id: 3, order_code: 'ETD-3', status: 'delivered', order_kind: 'delivery', to_zone: 'Piassa', recipient_name: 'Sara', placed_at: '2026-12-18 12:00:00', fare_total: '120.5', payment_method: 'cash', my_rating: 5 },
  { id: 4, order_code: 'ETD-4', status: 'cancelled', order_kind: 'delivery', to_zone: 'Tabor', recipient_name: 'Abel', placed_at: '2026-12-17 12:00:00', fare_total: '90', payment_method: 'cash' },
  { id: 5, order_code: 'ETD-5', status: 'in_transit', order_kind: 'delivery', to_zone: 'Mehal Ketema', recipient_name: 'Abel', placed_at: '2026-12-20 11:00:00', fare_total: '210', payment_method: 'cash' }];
const FAV = [{ service_giver_id: 14, business_name: 'Mesob Kitchen', service_type: 'restaurant', zone: 'Tabor', average_rating: '4.6' }, { service_giver_id: 99, business_name: 'Zed Bakery', service_type: 'bakery', zone: 'Piassa', average_rating: '0' }];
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
    else if (act === 'rate_order') { p.__rate = body; p.__rateN = (p.__rateN || 0) + 1; }
    else if (act === 'customer_get_orders') { if (o.slow) await new Promise(x => setTimeout(x, o.slow)); data = { orders: o.noOrders ? [] : ORD }; }
    else if (act === 'customer_get_favorites') data = { favorites: o.noFavs ? [] : FAV };
    else if (act === 'customer_toggle_favorite') { p.__fav = body; data = { favorited: false }; }
    else if (act === 'customer_pending_confirmations') data = { confirmations: [] };
    else if (act === 'get_scheduled_orders') data = { scheduled: [] };
    else if (act === 'order_chat_inbox') data = { chats: [{ order_id: 7, unread: 2 }] };
    else if (act === 'customer_loyalty') data = { points: 340, value_etb: 34, min_redeem: 100, step: 10, orders: 4, saved_etb: 0, history: [] };
    else if (act === 'customer_get_promos') data = { free_delivery_min: null };
    else if (act === 'get_service_areas') data = { areas: [{ code: 'hwa', name: 'Hawassa' }], enforced: true };
    r.fulfill({ contentType: 'application/json', body: JSON.stringify({ success: !(o.fail && o.fail.indexOf(act) !== -1), message: 'Could not load', data }) }); });
  await p.goto(PAGE); await p.waitForTimeout(2200);
  if (o.dark) await p.evaluate(() => { document.body.classList.add('dark-theme'); document.documentElement.setAttribute('data-theme', 'dark'); });
  await p.evaluate(() => { });
  await p.waitForTimeout(o.early || 1500); return p;
}



const ev = (p, f, a) => p.evaluate(f, a).catch(() => null);
const SCRIPT = (sel) => `(() => { const root = document.querySelector(${JSON.stringify(sel)}); if (!root) return null; const small = [], grad = []; const w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, null); let n; while ((n = w.nextNode())) { const s = (n.nodeValue || '').trim(); if (!s) continue; const e = n.parentElement, cs = getComputedStyle(e); if (cs.display === 'none' || (e.offsetParent === null && cs.position !== 'fixed')) continue; if (parseFloat(cs.fontSize) < 12.99) small.push(s.slice(0, 20) + ':' + cs.fontSize); } root.querySelectorAll('*').forEach(e => { if (/gradient/.test(getComputedStyle(e).backgroundImage) && e.offsetParent !== null) grad.push(e.className || e.tagName); }); return { small: small.slice(0, 4), grad: grad.slice(0, 3), emoji: /[\\u{1F300}-\\u{1FAFF}\\u{2600}-\\u{27BF}]/u.test(root.innerText), over: document.documentElement.scrollWidth > innerWidth + 1, font: getComputedStyle(root).fontFamily }; })()`;
async function goOrders(p) { await ev(p, () => switchCategory('orders')); await p.waitForTimeout(900); }
(async () => {
  await new Promise(res => srv.listen(0, '127.0.0.1', res)); const PORT = srv.address().port; const PAGE = 'http://127.0.0.1:' + PORT + '/customer.html'; IMG = 'http://127.0.0.1:' + PORT + '/__img/x.svg';
  const b = await chromium.launch();
  for (const lang of ['en', 'am']) for (const dark of [false, true]) {
    const tag = lang + (dark ? '-dark' : '-light');
    const p = await open(b, PAGE, { lang, dark }); await goOrders(p);
    if (SHOTS) await p.screenshot({ path: path.join(SHOTS, 'c8-orders-' + tag + '.png') });
    const cards = await ev(p, () => [].slice.call(document.querySelectorAll('#orders-list .c8-card')).map(c => { const vis = [].slice.call(c.querySelectorAll('button')).filter(b => b.getBoundingClientRect().width > 0 && b.offsetParent !== null); const main = c.querySelector('.c8-main'), mr = main && main.getBoundingClientRect(), more = c.querySelector('.c8-more'), xr = more && more.getBoundingClientRect(); const pill = c.querySelector('.c8-pill'); return { code: (c.innerText.match(/ETD-\d/) || [''])[0], vis: vis.length, main: main ? [mr.width, mr.height, main.getAttribute('data-act')] : null, more: more ? [xr.width, xr.height, more.getAttribute('aria-label')] : null, h: c.getBoundingClientRect().height, pill: pill ? pill.innerText : '', up: pill ? getComputedStyle(pill).textTransform : '', total: /(ETB|\u1265\u122d)\s*\d/.test(c.innerText) }; }));
    t(tag + ' five order cards', cards && cards.length === 5 && cards.every(c => c.h >= 110 && c.total), JSON.stringify(cards));
    const want = { 'ETD-1': 'openTrackOrder', 'ETD-2': 'openRating', 'ETD-3': 'reorderOrder', 'ETD-4': 'reorderOrder', 'ETD-5': 'openTrackOrder' };
    t(tag + ' ONE main button per order (48px, wide) and it is the right one: Track / Rate / Reorder', cards && cards.every(c => c.main && c.main[1] >= 48 && c.main[0] >= 200 && c.main[2] === want[c.code]), JSON.stringify(cards && cards.map(c => [c.code, c.main])));
    t(tag + ' only the main button and a 44px "..." button show on a card; cancelled has no "..."', cards && cards.every(c => (c.code === 'ETD-4' ? !c.more && c.vis === 1 : c.more && c.more[0] >= 44 && c.more[1] >= 44 && c.more[2] && c.vis === 2)), JSON.stringify(cards && cards.map(c => [c.code, c.vis, c.more])));
    t(tag + ' status words are not all capitals', cards && cards.every(c => c.pill && c.up === 'none' && c.pill !== c.pill.toUpperCase() || (lang === 'am' && c.pill)), JSON.stringify(cards && cards.map(c => [c.pill, c.up])));
    if (lang === 'am') t(tag + ' status words are in Amharic', cards && cards.every(c => /[\u1200-\u137f]/.test(c.pill)), JSON.stringify(cards && cards.map(c => c.pill)));
    const gold = await ev(p, () => [].slice.call(document.querySelectorAll('#view-orders *')).filter(e => e.getBoundingClientRect().width > 0 && getComputedStyle(e).backgroundColor === 'rgb(246, 194, 43)').length);
    t(tag + ' exactly one gold-filled button on the Orders page (Track of the newest live order)', gold === 1, String(gold));
    // the "..." menu
    await ev(p, () => document.querySelector('#orders-list .c8-card .c8-more').click()); await p.waitForTimeout(250);
    const mn = await ev(p, () => { const c = document.querySelector('#orders-list .c8-card'), m = c.querySelector('.c8-menu'); if (!m) return null; const r = m.getBoundingClientRect(); const its = [].slice.call(m.querySelectorAll('button')).map(x => { const q = x.getBoundingClientRect(); return [Math.round(q.height), x.getAttribute('data-act'), x.innerText.trim()]; }); return { vis: r.width > 0 && r.height > 0 && getComputedStyle(m).display !== 'none', its, bot: r.bottom, vh: innerHeight, exp: c.querySelector('.c8-more').getAttribute('aria-expanded') }; });
    t(tag + ' tapping "..." opens a menu whose rows are 48px high and include Report an issue', mn && mn.vis && mn.its.length >= 1 && mn.its.every(i => i[0] >= 48 && i[2]) && mn.its.some(i => i[1] === 'openOrderIssue') && mn.exp === 'true', JSON.stringify(mn));
    if (SHOTS) await p.screenshot({ path: path.join(SHOTS, 'c8-menu-' + tag + '.png') });
    await ev(p, () => document.querySelector('#orders-list .c8-card .c8-menu [data-act="openOrderIssue"]').click()); await p.waitForTimeout(400);
    t(tag + ' a menu row does the real action (Report an issue opens) and the menu closes', await ev(p, () => document.getElementById('modal').classList.contains('open') && (document.querySelector('#orders-list .c8-menu') ? getComputedStyle(document.querySelector('#orders-list .c8-menu')).display === 'none' : true)));
    await ev(p, () => closeModal());
    await ev(p, () => document.querySelector('#orders-list .c8-card .c8-more').click()); await p.waitForTimeout(150);
    await ev(p, () => document.querySelector('#view-orders .section-title').click()); await p.waitForTimeout(150);
    t(tag + ' tapping elsewhere closes the menu', await ev(p, () => document.querySelector('#orders-list .c8-card .c8-more').getAttribute('aria-expanded') !== 'true'));
    const r1 = await ev(p, SCRIPT('#view-orders'));
    t(tag + ' Orders: nothing under 13px, no gradient, no emoji, no sideways scroll, Outfit font', r1 && !r1.small.length && !r1.grad.length && !r1.emoji && !r1.over && /Outfit|Noto Sans Ethiopic/.test(r1.font), JSON.stringify(r1));
    // Favorites
    await ev(p, () => switchCategory('favorites')); await p.waitForTimeout(900);
    if (SHOTS) await p.screenshot({ path: path.join(SHOTS, 'c8-fav-' + tag + '.png') });
    const fv = await ev(p, () => [].slice.call(document.querySelectorAll('#favorites-list .c8-fav')).map(r => { const s = r.querySelector('[data-act="toggleFavorite"]'), q = s && s.getBoundingClientRect(); return { h: r.getBoundingClientRect().height, txt: r.innerText, star: q ? [q.width, q.height, s.getAttribute('aria-label')] : null, av: !!r.querySelector('.c8-av') }; }));
    t(tag + ' Favorites: two rows (72px+) with an avatar, name, area and a 44px star button with a label', fv && fv.length === 2 && fv.every(r => r.h >= 72 && r.av && r.star && r.star[0] >= 44 && r.star[1] >= 44 && r.star[2]) && /Mesob/.test(fv[0].txt) && /Tabor/.test(fv[0].txt), JSON.stringify(fv));
    await ev(p, () => { window.__sg = 0; window.openShopDetail = function (id) { window.__sg = id; }; document.querySelector('#favorites-list .c8-fav').click(); }); await p.waitForTimeout(300);
    t(tag + ' tapping a favourite opens the shop', (await ev(p, () => window.__sg)) === 14);
    await ev(p, () => switchCategory('favorites')); await p.waitForTimeout(700);
    await ev(p, () => document.querySelector('#favorites-list .c8-fav [data-act="toggleFavorite"]').click()); await p.waitForTimeout(400);
    t(tag + ' the star removes the favourite (real call with the shop id)', p.__fav && p.__fav.service_giver_id === 14, JSON.stringify(p.__fav));
    const r2 = await ev(p, SCRIPT('#view-favorites'));
    t(tag + ' Favorites: nothing under 13px, no gradient, no emoji, no sideways scroll', r2 && !r2.small.length && !r2.grad.length && !r2.emoji && !r2.over, JSON.stringify(r2));
    t(tag + ' no script errors', p.__errs.length === 0, p.__errs.join(' | ').slice(0, 300));
    await p.context().close();
  }
  // states
  { const p = await open(b, PAGE, { lang: 'en', dark: false, noOrders: true }); await goOrders(p);
    const e = await ev(p, () => { const l = document.getElementById('orders-list'), bt = l.querySelector('[data-act="switchCategory"]'); const q = bt && bt.getBoundingClientRect(); return { svg: !!l.querySelector('svg'), txt: l.innerText, btn: q ? [q.width, q.height] : null }; });
    t('empty Orders: a picture, plain words and a 48px Browse button', e && e.svg && /No orders/i.test(e.txt) && e.btn && e.btn[1] >= 48, JSON.stringify(e));
    await ev(p, () => document.querySelector('#orders-list [data-act="switchCategory"]').click()); await p.waitForTimeout(300);
    t('the Browse button goes Home', await ev(p, () => document.getElementById('view-home') && getComputedStyle(document.getElementById('view-home')).display !== 'none'));
    await p.context().close(); }
  { const p = await open(b, PAGE, { lang: 'en', dark: false, fail: ['customer_get_orders'] }); await goOrders(p);
    const e = await ev(p, () => { const l = document.getElementById('orders-list'), bt = l.querySelector('[data-act="loadOrders"]'); const q = bt && bt.getBoundingClientRect(); return { txt: l.innerText, btn: q ? [q.width, q.height] : null }; });
    t('error Orders: plain words and a 44px Try again button', e && /could not|failed/i.test(e.txt) && e.btn && e.btn[1] >= 44, JSON.stringify(e));
    await p.context().close(); }
  { const p = await open(b, PAGE, { lang: 'en', dark: false, slow: 4000 }); await ev(p, () => switchCategory('orders')); await p.waitForTimeout(700);
    const e = await ev(p, () => { const l = document.getElementById('orders-list'); return { skel: l.querySelectorAll('.c8-skel').length, words: /loading/i.test(l.innerText) }; });
    t('loading Orders: grey shapes, no Loading words', e && e.skel >= 2 && !e.words, JSON.stringify(e));
    await p.context().close(); }
  { const p = await open(b, PAGE, { lang: 'en', dark: false, noFavs: true }); await ev(p, () => switchCategory('favorites')); await p.waitForTimeout(800);
    const e = await ev(p, () => { const l = document.getElementById('favorites-list'), bt = l.querySelector('[data-act="switchCategory"]'); const q = bt && bt.getBoundingClientRect(); return { svg: !!l.querySelector('svg'), txt: l.innerText, btn: q ? q.height : 0 }; });
    t('empty Favorites: a picture, plain words and a 48px Browse button', e && e.svg && /No favou?rites/i.test(e.txt) && e.btn >= 48, JSON.stringify(e));
    await p.context().close(); }
  { const p = await open(b, PAGE, { lang: 'en', dark: false, fail: ['customer_get_favorites'] }); await ev(p, () => switchCategory('favorites')); await p.waitForTimeout(800);
    const e = await ev(p, () => { const l = document.getElementById('favorites-list'), bt = l.querySelector('[data-act="loadFavorites"]'); const q = bt && bt.getBoundingClientRect(); return { txt: l.innerText, btn: q ? q.height : 0 }; });
    t('error Favorites: plain words and a 44px Try again button', e && /could not/i.test(e.txt) && e.btn >= 44, JSON.stringify(e));
    await p.context().close(); }
  await b.close(); srv.close(); console.log(pass + ' passed, ' + fails.length + ' failed'); fails.forEach(f => console.log('FAIL ' + f)); process.exit(fails.length ? 1 : 0);
})();
