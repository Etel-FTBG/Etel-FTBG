// Customer app C7 (Delivered + rate): cover + logo, one info line, Popular photo cards, menu rows with photos and category tabs, gold cart bar. Real page + fake API, 390px, light/dark, English/Amharic.
// NODE_PATH=/opt/node22/lib/node_modules node delivery/tests/ui_customer_c7.js [shots-folder]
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
    else if (act === 'rate_order') { p.__rate = body; p.__rateN = (p.__rateN || 0) + 1; }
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
const EMOJI = /[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}\u{2B50}\u{2B06}]/u;
const CONF = { order_code: 'ETD-7', courier_name: 'Abel Tadesse', fare_total: '345' };
const rules = (sel) => ev0(sel);
function ev0(sel) { return `(() => { const root = document.querySelector(${JSON.stringify(sel)}); if (!root) return null; const small = [], grad = []; const w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, null); let n; while ((n = w.nextNode())) { const s = (n.nodeValue || '').trim(); if (!s) continue; const e = n.parentElement, cs = getComputedStyle(e); if (cs.display === 'none' || (e.offsetParent === null && cs.position !== 'fixed')) continue; if (parseFloat(cs.fontSize) < 12.99) small.push(s.slice(0, 20) + ':' + cs.fontSize); } root.querySelectorAll('*').forEach(e => { if (/gradient/.test(getComputedStyle(e).backgroundImage)) grad.push(e.className || e.tagName); }); return { small: small.slice(0, 4), grad: grad.slice(0, 3), emoji: /[\\u{1F300}-\\u{1FAFF}\\u{2600}-\\u{27BF}]/u.test(root.innerText), over: document.documentElement.scrollWidth > innerWidth + 1 }; })()`; }
(async () => {
  await new Promise(res => srv.listen(0, '127.0.0.1', res)); const PORT = srv.address().port; const PAGE = 'http://127.0.0.1:' + PORT + '/customer.html'; IMG = 'http://127.0.0.1:' + PORT + '/__img/x.svg';
  const b = await chromium.launch();
  for (const lang of ['en', 'am']) for (const dark of [false, true]) {
    const tag = lang + (dark ? '-dark' : '-light');
    const p = await open(b, PAGE, { lang, dark });
    await ev(p, c => showOrderDeliveredScreen(7, c), CONF); await p.waitForTimeout(500);
    if (SHOTS) await p.screenshot({ path: path.join(SHOTS, 'c7-delivered-' + tag + '.png') });
    const d = await ev(p, () => { const v = document.getElementById('view-order-delivered'); if (!v || getComputedStyle(v).display === 'none') return null; const r = v.getBoundingClientRect(); const ck = v.querySelector('.c7-check'); const ckc = ck && getComputedStyle(ck); const ti = v.querySelector('.c7-title'); const cl = v.querySelector('[data-act="closeOrderDeliveredScreen"]'); const clr = cl && cl.getBoundingClientRect(); const rate = document.getElementById('order-delivered-rate-btn'), rr = rate.getBoundingClientRect(); const det = [].slice.call(v.querySelectorAll('button')).find(x => /switchCategory/.test(x.getAttribute('data-acts') || '')); const dr = det && det.getBoundingClientRect(); const gold = [].slice.call(v.querySelectorAll('*')).filter(e => e.getBoundingClientRect().width > 0 && getComputedStyle(e).backgroundColor === 'rgb(246, 194, 43)').length; return { w: r.width, h: r.height, check: !!ck && ckc.boxShadow === 'none' && !!ck.querySelector('svg'), title: ti ? ti.innerText : '', tf: ti ? parseFloat(getComputedStyle(ti).fontSize) : 0, close: clr ? [clr.width, clr.height] : null, rate: [rr.height, getComputedStyle(rate).backgroundColor], det: dr ? dr.height : 0, gold, rows: v.querySelectorAll('#order-delivered-summary .c7-row').length, sum: document.getElementById('order-delivered-summary').innerText }; });
    t(tag + ' Delivered is a full page with a flat green check (no glow), a 24px title and a 44px close button', d && d.w >= 388 && d.check && d.tf >= 24 && d.title && d.close && d.close[0] >= 44 && d.close[1] >= 44 && (lang === 'am' ? /[\u1200-\u137f]/.test(d.title) : /Delivered/i.test(d.title)), JSON.stringify(d));
    t(tag + ' summary rows: order, courier and total as amounts', d && d.rows === 3 && /ETD-7/.test(d.sum) && /Abel/.test(d.sum) && /345/.test(d.sum), d && d.sum);
    t(tag + ' exactly one gold button: Rate (52px); View order details is an outline button', d && d.gold === 1 && d.rate[0] >= 52 && d.rate[1] === 'rgb(246, 194, 43)' && d.det >= 48, JSON.stringify(d && { g: d.gold, r: d.rate, det: d.det }));
    const r1 = await ev(p, ev0('#view-order-delivered')); t(tag + ' Delivered: nothing under 13px, no gradient, no emoji, no sideways scroll', r1 && !r1.small.length && !r1.grad.length && !r1.emoji && !r1.over, JSON.stringify(r1));
    // Rate opens the rating sheet
    await ev(p, () => document.getElementById('order-delivered-rate-btn').click()); await p.waitForTimeout(400);
    t(tag + ' Rate closes the Delivered page and opens the rating sheet', await ev(p, () => getComputedStyle(document.getElementById('view-order-delivered')).display === 'none' && document.getElementById('modal').classList.contains('open')));
    if (SHOTS) await p.screenshot({ path: path.join(SHOTS, 'c7-rate-' + tag + '.png') });
    const sh = await ev(p, () => { const m = document.getElementById('modal'), bx = m.querySelector('.modal-box'); if (!bx) return null; const r = bx.getBoundingClientRect(); const rows = [].slice.call(m.querySelectorAll('.rate-stars')); const stars = rows.map(x => [].slice.call(x.querySelectorAll('[data-n]')).map(s => { const q = s.getBoundingClientRect(); return [Math.round(q.width), Math.round(q.height), !!s.querySelector('svg')]; })); const tg = [].slice.call(m.querySelectorAll('.rate-tag')).map(x => Math.round(x.getBoundingClientRect().height)); const ta = m.querySelector('#rating-comment'), tr = ta.getBoundingClientRect(); const sub = m.querySelector('[data-act="submitRating"]'), sr = sub.getBoundingClientRect(); const gold = [].slice.call(m.querySelectorAll('*')).filter(e => e.getBoundingClientRect().width > 0 && getComputedStyle(e).backgroundColor === 'rgb(246, 194, 43)').length; const x = m.querySelector('.modal-close'), xr = x && x.getBoundingClientRect(); const h = m.querySelector('h3, .c7-h'); return { w: r.width, bot: r.bottom, vh: innerHeight, stars, tg, ta: [tr.height, parseFloat(getComputedStyle(ta).fontSize)], sub: [sr.height, sr.bottom, getComputedStyle(sub).backgroundColor], gold, x: xr ? [xr.width, xr.height] : null, hf: h ? parseFloat(getComputedStyle(h).fontSize) : 0, ht: h ? h.innerText : '' }; });
    t(tag + ' rating is a bottom sheet, full width, with a 20px title without emoji', sh && sh.w >= 388 && sh.bot >= sh.vh - 2 && sh.hf >= 20 && !EMOJI.test(sh.ht), JSON.stringify(sh && { w: sh.w, bot: sh.bot, vh: sh.vh, hf: sh.hf, ht: sh.ht }));
    t(tag + ' three star rows, five 44px star icons each (not emoji text)', sh && sh.stars.length === 3 && sh.stars.every(r => r.length === 5 && r.every(s => s[0] >= 44 && s[1] >= 44 && s[2])), JSON.stringify(sh && sh.stars));
    t(tag + ' tag chips are 44px high; the comment box is 88px high and 14px text', sh && sh.tg.length >= 8 && sh.tg.every(h => h >= 44) && sh.ta[0] >= 88 && sh.ta[1] >= 14, JSON.stringify(sh && { tg: sh.tg, ta: sh.ta }));
    t(tag + ' ONE gold button (Submit, 52px) inside the screen and a 44px close button', sh && sh.gold === 1 && sh.sub[0] >= 52 && sh.sub[1] <= sh.vh && sh.sub[2] === 'rgb(246, 194, 43)' && sh.x && sh.x[0] >= 44 && sh.x[1] >= 44, JSON.stringify(sh && { g: sh.gold, s: sh.sub, x: sh.x }));
    const r2 = await ev(p, ev0('#modal')); t(tag + ' rating: nothing under 13px, no gradient, no emoji, no sideways scroll', r2 && !r2.small.length && !r2.grad.length && !r2.emoji && !r2.over, JSON.stringify(r2));
    // submit without an overall rating: a message and no call
    await ev(p, () => document.querySelector('#modal [data-act="submitRating"]').click()); await p.waitForTimeout(300);
    t(tag + ' Submit without stars shows the message and sends nothing', !(p.__rateN > 0) && await ev(p, () => /overall|አጠቃላይ/i.test(document.body.innerText)));
    // stars: 4 on overall; clicking the 4th again keeps it (required); optional row clears when tapped again
    await ev(p, () => { document.querySelectorAll('.rate-stars[data-row="overall"] [data-n]')[3].click(); document.querySelectorAll('.rate-stars[data-row="courier"] [data-n]')[4].click(); document.querySelectorAll('.rate-stars[data-row="courier"] [data-n]')[4].click(); });
    const st = await ev(p, () => ({ o: _rate.overall, c: _rate.courier, on: [].slice.call(document.querySelectorAll('.rate-stars[data-row="overall"] [data-n]')).filter(s => s.classList.contains('c7-on')).length }));
    t(tag + ' stars: overall 4 is kept and shown as 4 filled; an optional row clears when tapped again', st && st.o === 4 && st.c === 0 && st.on === 4, JSON.stringify(st));
    await ev(p, () => { document.querySelector('.rate-tag[data-tag="great_taste"]').click(); document.querySelector('#rating-comment').value = 'Very good'; });
    const tgOn = await ev(p, () => ({ on: document.querySelector('.rate-tag[data-tag="great_taste"]').classList.contains('c7-on'), tags: _rate.tags.join() }));
    t(tag + ' a tapped tag is marked selected (gold line) and kept', tgOn && tgOn.on && tgOn.tags === 'great_taste', JSON.stringify(tgOn));
    await ev(p, () => document.querySelector('#modal [data-act="submitRating"]').click()); await p.waitForTimeout(500);
    t(tag + ' Submit sends rate_order with 4 stars, the tag and the comment, then closes', p.__rateN === 1 && p.__rate && p.__rate.stars === 4 && (p.__rate.tags || []).join() === 'great_taste' && p.__rate.comment === 'Very good' && await ev(p, () => !document.getElementById('modal').classList.contains('open')), JSON.stringify(p.__rate));
    t(tag + ' no script errors', p.__errs.length === 0, p.__errs.join(' | ').slice(0, 300));
    await p.context().close();
  }
  await b.close(); srv.close(); console.log(pass + ' passed, ' + fails.length + ' failed'); fails.forEach(f => console.log('FAIL ' + f)); process.exit(fails.length ? 1 : 0);
})();
