// Customer app C9 (Send a package): cover + logo, one info line, Popular photo cards, menu rows with photos and category tabs, gold cart bar. Real page + fake API, 390px, light/dark, English/Amharic.
// NODE_PATH=/opt/node22/lib/node_modules node delivery/tests/ui_customer_c9.js [shots-folder]
const { chromium } = require('playwright'); const path = require('path'); const http = require('http'); const fs = require('fs');
let pass = 0; const fails = []; const t = (n, c, x) => { if (c) pass++; else fails.push(n + (x ? ' -> ' + x : '')); };
const ROOT = path.join(__dirname, '..'); const SHOTS = process.argv[2] || '';
const MIME = { '.html': 'text/html', '.js': 'application/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp', '.woff2': 'font/woff2' };
const SVG = '<svg xmlns="http://www.w3.org/2000/svg" width="40" height="40"><rect width="40" height="40" fill="#C9A66B"/></svg>';
const srv = http.createServer((q, r) => { if (q.url.indexOf('/__img/') === 0) { r.setHeader('content-type', 'image/svg+xml'); r.end(SVG); return; }
  const f = path.join(ROOT, decodeURIComponent(q.url.split('?')[0]).replace(/\.\./g, '')); fs.readFile(f, (e, d) => { if (e) { r.statusCode = 404; r.end(); } else { r.setHeader('content-type', MIME[path.extname(f)] || 'application/octet-stream'); r.end(d); } }); });
let IMG = '';
let CLOSED_MODE = false;
const dish = (id, sg, biz, name, price, o) => Object.assign({ id, name, description: name + ' text', price: String(price), category: 'food', service_giver_id: sg, business_name: biz, service_type: 'restaurant', zone: 'Tabor', is_available: 1, stock_quantity: 50, is_online: CLOSED_MODE ? 0 : 1, rating: '4.5', preparation_time: 20, times_ordered: 3, image_url: IMG, cover_url: IMG, logo_url: IMG, extras: [] }, CLOSED_MODE ? Object.assign({ closed_reason: 'hours', opens_at: '08:00' }, o || {}) : (o || {}));
const items = () => [dish(1, 14, 'Mesob Kitchen', 'Burger', 150), dish(2, 14, 'Mesob Kitchen', 'Pizza', 320), dish(3, 15, 'Green Cafe', 'Juice', 60)];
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
  CLOSED_MODE = !!o.closed;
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
    else if (act === 'customer_get_messages') { if (o.fail && o.fail.indexOf(act) !== -1) {} data = { messages: o.noMsgs ? [] : [{ sender: 'support', subject: 'Welcome to ETEL', body: 'Hello! Ask us anything.', created_at: '2026-12-18 10:00:00' }, { sender: 'system', subject: 'Order delivered', body: 'ETD-2 was delivered.', created_at: '2026-12-19 12:00:00' }] }; }
    else if (act === 'customer_send_message') { p.__msg = body; }
    else if (act === 'customer_get_addresses') data = { addresses: o.noAddr ? [] : [{ id: 1, label: 'Home', address_line: 'Tabor, near the church', zone: 'Tabor', is_default: 1 }, { id: 2, label: 'Work', address_line: 'Piassa 12', zone: 'Piassa', is_default: 0 }] };
    else if (act === 'customer_add_address' || act === 'customer_update_address') { p.__addr = body; }
    else if (act === 'customer_delete_address') { p.__del = body; }
    else if (act === 'customer_get_referral_info') data = { referral_code: 'ETEL-AB12', referred_count: 3, total_reward_etb: 150, reward_per_referral_etb: 50 };
    else if (act === 'get_my_notifications') data = { unread: 1, notifications: o.noNotes ? [] : [{ type: 'order_delivered', title: 'Order delivered', body: 'ETD-2 arrived.', created_at: '2026-12-19 12:00:00' }] };
    else if (act === 'customer_get_settings') data = { notif_order_updates: true, notif_promotions: false, language: 'en' };
    else if (act === 'customer_update_settings') { p.__set = body; }
    else if (act === 'change_password') { p.__pw = body; }
    else if (act === 'get_feature_flags') data = { etelpay_live: !!o.live };
    else if (act === 'customer_wallet_history') data = { orders: [{ order_code: 'ETD-2', fare_total: '450', placed_at: '2026-12-19 12:00:00' }] };
    else if (act === 'customer_package_options') data = { sizes: [{ size: 'document' }, { size: 'small' }, { size: 'medium' }, { size: 'large' }] };
    else if (act === 'customer_package_quote') data = { distance_km: 3.2, eta_min: 25, options: [{ vehicle_class: 'bicycle', label: 'Bicycle', icon: 'x', price: '85', max_weight_kg: 5, rank: 1, express_price: '120', express_extra: '35' }, { vehicle_class: 'moto', label: 'Motorbike', icon: 'x', price: '110', max_weight_kg: 20, rank: 2, express_price: '150', express_extra: '40' }], unavailable: [{ vehicle_class: 'van', label: 'Van', icon: 'x', rank: 4, reason: 'size', max_weight_kg: 800 }], express: { on: true, eta_min: 15 } };
    else if (act === 'customer_package_create') { p.__create = body; data = { order_id: 77, order_code: 'PKG-77', total: '110', track_token: 'tok', pickup_pin: '1234', delivery_pin: '5678' }; }
    else if (act === 'customer_package_contacts') data = { contacts: [{ id: 1, name: 'Sara', phone: '0911223344' }] };
    else if (act === 'customer_package_recent') data = { packages: o.noHist ? [] : [{ id: 5, order_code: 'PKG-5', status: 'delivered', recipient_name: 'Sara', recipient_phone: '0922334455', sender_name: 'Abel', sender_phone: '0911223344', pickup: { address: 'Tabor road 1', zone: 'Tabor', lat: null, lng: null }, drop: { address: 'Piassa 5', zone: 'Stadium', lat: null, lng: null }, size: 'document', weight_kg: 2, description: 'Books', vehicle_class: 'bicycle', total: 85, created_at: '2026-12-18 12:00:00' }] };
    else if (act === 'get_bank_accounts') data = { accounts: [{ bank_key: 'cbe', display_name: 'CBE', account_number: '1000123456', account_name: 'Etel Group' }] };
    else if (act === 'order_chat_inbox') data = { chats: [{ order_id: 7, unread: 2 }] };
    else if (act === 'customer_loyalty') data = { points: 340, value_etb: 34, min_redeem: 100, step: 10, orders: 4, saved_etb: 0, history: [{ kind: 'earn', points: 30, created_at: '2026-12-18 12:00:00' }] };
    else if (act === 'customer_get_promos') data = { free_delivery_min: null };
    else if (act === 'get_service_areas') data = { areas: [{ code: 'hwa', name: 'Hawassa' }], enforced: true };
    r.fulfill({ contentType: 'application/json', body: JSON.stringify({ success: !(o.fail && o.fail.indexOf(act) !== -1), message: 'Could not load', data }) }); });
  await p.goto(PAGE); await p.waitForTimeout(2200);
  if (o.dark) await p.evaluate(() => { document.body.classList.add('dark-theme'); document.documentElement.setAttribute('data-theme', 'dark'); });
  await p.evaluate(() => { });
  await p.waitForTimeout(o.early || 1500); return p;
}






const ev = (p, f, a) => p.evaluate(f, a).catch(() => null);
const AUDIT = `(() => { const root = document.getElementById('view-package'); const small = [], grad = [], tiny = [], gold = []; const w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, null); let n; while ((n = w.nextNode())) { const s = (n.nodeValue || '').trim(); if (!s) continue; const e = n.parentElement, cs = getComputedStyle(e); if (cs.display === 'none' || cs.visibility === 'hidden') continue; const r = e.getBoundingClientRect(); if (!r.width) continue; if (parseFloat(cs.fontSize) < 12.99) small.push(s.slice(0, 18) + ':' + cs.fontSize); } root.querySelectorAll('*').forEach(e => { const cs = getComputedStyle(e), r = e.getBoundingClientRect(); if (!r.width || !r.height) return; if (/gradient/.test(cs.backgroundImage)) grad.push(String(e.className).slice(0, 24)); const m = (cs.backgroundColor || '').match(/rgba?\\((\\d+), (\\d+), (\\d+)(?:, ([\\d.]+))?/); if (m && +m[1] >= 200 && +m[2] >= 160 && +m[3] <= 90 && (m[4] === undefined || +m[4] > 0.6)) gold.push(String(e.className).slice(0, 24)); }); root.querySelectorAll('button, a[href], input:not([type=hidden]):not([type=checkbox]), select, textarea, summary').forEach(e => { const r = e.getBoundingClientRect(), cs = getComputedStyle(e); if (!r.width || !r.height || cs.visibility === 'hidden' || cs.display === 'none') return; if (r.height < 43.5 || r.width < 43.5) tiny.push(String(e.className || e.tagName).slice(0, 26) + ':' + Math.round(r.width) + 'x' + Math.round(r.height)); }); return { small: small.slice(0, 5), grad: grad.slice(0, 4), tiny: tiny.slice(0, 6), gold: gold, emoji: /[\\u{1F300}-\\u{1FAFF}\\u{2600}-\\u{27BF}\\u{2B50}]/u.test(root.innerText), over: root.scrollWidth > root.clientWidth + 1 || document.documentElement.scrollWidth > innerWidth + 1, font: getComputedStyle(root).fontFamily }; })()`;
const CLEAN = (r) => r && !r.small.length && !r.grad.length && !r.tiny.length && !r.emoji && !r.over && /Outfit|Noto Sans Ethiopic/.test(r.font);
const fill = () => { const set = (id, v) => { const e = document.getElementById(id); e.value = v; e.dispatchEvent(new Event('input', { bubbles: true })); e.dispatchEvent(new Event('change', { bubbles: true })); }; set('pkg-pickup-addr', 'Tabor road 1'); set('pkg-pickup-zone', 'Tabor'); set('pkg-drop-addr', 'Piassa 5'); set('pkg-drop-zone', 'Stadium'); set('pkg-f-sender_name', 'Abel'); set('pkg-f-sender_phone', '0911223344'); set('pkg-f-recipient_name', 'Sara'); set('pkg-f-recipient_phone', '0922334455'); };
const click = (sel) => ev0(sel);
const ev0 = (sel) => `(() => { const e = document.querySelector(${JSON.stringify(sel)}); if (e) e.click(); return !!e; })()`;
(async () => {
  await new Promise(res => srv.listen(0, '127.0.0.1', res)); const PORT = srv.address().port; const PAGE = 'http://127.0.0.1:' + PORT + '/customer.html'; IMG = 'http://127.0.0.1:' + PORT + '/__img/x.svg';
  const b = await chromium.launch();
  for (const lang of ['en', 'am']) for (const dark of [false, true]) {
    const tag = lang + (dark ? '-dark' : '-light');
    const p = await open(b, PAGE, { lang, dark, noHist: false }); await p.waitForTimeout(500);
    await ev(p, () => pkgOpen()); await p.waitForTimeout(1000);
    const shot = async n => { if (SHOTS) await p.screenshot({ path: path.join(SHOTS, 'c9-' + n + '-' + tag + '.png') }); };
    // ---- step 1: where (with the "send again" strip and the address-book buttons)
    await shot('1');
    const s1 = await ev(p, AUDIT); const pr1 = await ev(p, () => { const b = document.querySelector('.pkg-primary'), r = b.getBoundingClientRect(); return { h: r.height, bg: getComputedStyle(b).backgroundColor, col: getComputedStyle(b).color, bot: r.bottom, vh: innerHeight, again: !!document.querySelector('.pkgh-chip'), contacts: document.querySelectorAll('[data-act^="pkgContact"], .pkgc-btn, .pkg-contacts button').length, inp: [].slice.call(document.querySelectorAll('.pkg-input:not(select)')).filter(e => e.getBoundingClientRect().width).map(e => [Math.round(e.getBoundingClientRect().height), parseFloat(getComputedStyle(e).fontSize)]) }; });
    t(tag + ' Where: tap targets 44px, nothing under 13px, no gradient, no emoji, no sideways scroll, Outfit font', CLEAN(s1), JSON.stringify(s1));
    t(tag + ' Where: ONE gold-filled thing, the Continue button (52px, #F6C22B, navy text) inside the screen', s1 && s1.gold.length === 1 && pr1 && pr1.h >= 52 && pr1.bg === 'rgb(246, 194, 43)' && /rgb\(6, 18, 48\)/.test(pr1.col) && pr1.bot <= pr1.vh, JSON.stringify({ g: s1 && s1.gold, pr1 }));
    t(tag + ' Where: inputs 48px high at 16px; "send again" chips and address-book buttons are still there', pr1 && pr1.inp.length >= 4 && pr1.inp.every(i => i[0] >= 48 && i[1] >= 16) && pr1.again && pr1.contacts >= 1, JSON.stringify(pr1));
    // validation error: the message is visible and the field is marked
    await ev(p, ev0('[data-act="pkgNext"]')); await p.waitForTimeout(300);
    const er = await ev(p, () => { const e = document.getElementById('pkg-err'); if (!e) return null; const r = e.getBoundingClientRect(); return { t: e.innerText, vis: r.height > 0 && r.top >= 0 && r.bottom <= innerHeight, role: e.getAttribute('role'), f: parseFloat(getComputedStyle(e).fontSize), bad: document.querySelectorAll('.pkg-bad').length }; });
    t(tag + ' Where: Continue with empty fields shows a clear message inside the screen (alert, 14px+) and marks the field', er && er.t.length > 5 && er.vis && er.role === 'alert' && er.f >= 14 && er.bad >= 1, JSON.stringify(er));
    await ev(p, fill); await ev(p, ev0('[data-act="pkgNext"]')); await p.waitForTimeout(500); await shot('2');
    // ---- step 2: package
    const s2 = await ev(p, AUDIT); const z2 = await ev(p, () => ({ sizes: [].slice.call(document.querySelectorAll('.pkg-size')).map(e => Math.round(e.getBoundingClientRect().height)), pm: [].slice.call(document.querySelectorAll('.pkg-pm')).map(e => [Math.round(e.getBoundingClientRect().width), Math.round(e.getBoundingClientRect().height)]), ack: Math.round(document.getElementById('pkg-ackbox').getBoundingClientRect().height), step: (document.querySelector('.pkg-step.on, .pkg-steps .on') || {}).innerText }));
    t(tag + ' Package: clean (44px targets, 13px text, flat, no emoji)', CLEAN(s2), JSON.stringify(s2));
    t(tag + ' Package: ONE gold thing; size cards 72px+; weight buttons 48px; the confirm row 56px+', s2 && s2.gold.length === 1 && z2 && z2.sizes.length === 4 && z2.sizes.every(h => h >= 72) && z2.pm.length === 2 && z2.pm.every(x => x[0] >= 48 && x[1] >= 48) && z2.ack >= 56, JSON.stringify({ g: s2 && s2.gold, z2 }));
    await ev(p, ev0('[data-act="pkgNext"]')); await p.waitForTimeout(300);
    t(tag + ' Package: Continue before choosing a size shows the message', await ev(p, () => !!document.getElementById('pkg-err') && document.getElementById('pkg-err').innerText.length > 3));
    await ev(p, () => { document.querySelector('[data-act="pkgSize"]').click(); }); await p.waitForTimeout(150);
    await ev(p, () => { const e = document.getElementById('pkg-f-weight'); e.value = '2'; e.dispatchEvent(new Event('input', { bubbles: true })); const d = document.getElementById('pkg-f-desc'); d.value = 'Books'; d.dispatchEvent(new Event('input', { bubbles: true })); const k = document.getElementById('pkg-f-ack'); k.checked = true; k.dispatchEvent(new Event('change', { bubbles: true })); });
    await ev(p, ev0('[data-act="pkgNext"]')); await p.waitForTimeout(1000);
    // ---- step 3: vehicle (loading finished)
    await ev(p, () => document.querySelector('[data-act="pkgVehicle"]').click()); await p.waitForTimeout(300); await shot('3');
    const s3 = await ev(p, AUDIT); const v3 = await ev(p, () => ({ rows: [].slice.call(document.querySelectorAll('.pkg-veh')).map(e => Math.round(e.getBoundingClientRect().height)), on: document.querySelectorAll('.pkg-veh.on').length, speed: [].slice.call(document.querySelectorAll('.pkg-spd')).map(e => Math.round(e.getBoundingClientRect().height)), price: [].slice.call(document.querySelectorAll('.pkg-veh-price')).map(e => parseFloat(getComputedStyle(e).fontSize)) }));
    t(tag + ' Vehicle: clean', CLEAN(s3), JSON.stringify(s3));
    t(tag + ' Vehicle: ONE gold thing; vehicle rows 72px+ with 16px prices; one chosen; speed options 64px+; the unavailable van is shown quietly', s3 && s3.gold.length === 1 && v3 && v3.rows.length === 3 && v3.rows.every(h => h >= 72) && v3.on === 1 && v3.speed.length === 2 && v3.speed.every(h => h >= 64) && v3.price.every(f => f >= 16), JSON.stringify({ g: s3 && s3.gold, v3 }));
    await ev(p, ev0('[data-act="pkgNext"]')); await p.waitForTimeout(500); await shot('4');
    // ---- step 4: pay
    const s4 = await ev(p, AUDIT); const y4 = await ev(p, () => ({ opts: [].slice.call(document.querySelectorAll('.pkg-pay')).map(e => Math.round(e.getBoundingClientRect().height)), on: document.querySelectorAll('.pkg-pay.on').length, primary: document.querySelector('.pkg-primary').innerText }));
    t(tag + ' Pay: clean', CLEAN(s4), JSON.stringify(s4));
    t(tag + ' Pay: ONE gold thing; payment rows 64px+; Cash chosen; the button carries the total', s4 && s4.gold.length === 1 && y4 && y4.opts.length >= 5 && y4.opts.every(h => h >= 64) && y4.on === 1 && /85/.test(y4.primary), JSON.stringify({ g: s4 && s4.gold, y4 }));
    await ev(p, () => { const x = [].slice.call(document.querySelectorAll('[data-act="pkgPay"]')).find(e => /cbe/.test(e.getAttribute('data-args'))); if (x) x.click(); }); await p.waitForTimeout(500); await shot('4b');
    const s4b = await ev(p, AUDIT); t(tag + ' Pay (bank transfer form): clean, inputs 48px at 16px', CLEAN(s4b) && await ev(p, () => [].slice.call(document.querySelectorAll('.pkg-payx .pkg-input')).every(e => e.getBoundingClientRect().height >= 48 && parseFloat(getComputedStyle(e).fontSize) >= 16)), JSON.stringify(s4b));
    await ev(p, () => { const x = [].slice.call(document.querySelectorAll('[data-act="pkgPay"]')).find(e => /cash/.test(e.getAttribute('data-args'))); if (x) x.click(); }); await p.waitForTimeout(300);
    // ---- book
    await ev(p, ev0('[data-act="pkgSubmit"]')); await p.waitForTimeout(1200); await shot('5');
    t(tag + ' Book sends the real booking (addresses, size, weight, vehicle, cash, the prohibited-items confirmation, names and phones)', p.__create && p.__create.pickup.address === 'Tabor road 1' && p.__create.drop.address === 'Piassa 5' && p.__create.size === 'document' && p.__create.weight_kg === 2 && p.__create.vehicle_class === 'bicycle' && p.__create.payment_method === 'cash' && p.__create.ack_prohibited === true && p.__create.recipient_name === 'Sara' && p.__create.sender_phone === '0911223344', JSON.stringify(p.__create));
    // ---- done: waybill
    const s5 = await ev(p, AUDIT); const d5 = await ev(p, () => { const v = document.getElementById('view-package'); const bs = [].slice.call(v.querySelectorAll('.pkg-foot button, .pkg-foot a')).map(b => { const r = b.getBoundingClientRect(); return [Math.round(r.height), getComputedStyle(b).backgroundColor]; }); return { bs, txt: v.innerText, wb: !!v.querySelector('.pkgw-card, .pkgw, [class*="waybill"]'), acts: [].slice.call(v.querySelectorAll('.pkgw-b')).map(b => Math.round(b.getBoundingClientRect().height)) }; });
    t(tag + ' Done: clean (the waybill included)', CLEAN(s5), JSON.stringify(s5));
    t(tag + ' Done: ONE gold button (Track, 52px) and an outline Done; the waybill with its QR/PKG-77, Share, Copy, Receipt and Report a problem are all there', s5 && s5.gold.length === 1 && d5 && d5.bs.length === 2 && d5.bs.every(x => x[0] >= 52) && /PKG-77/.test(d5.txt) && d5.acts.length === 4 && d5.acts.every(h => h >= 44), JSON.stringify({ g: s5 && s5.gold, d5: d5 && { bs: d5.bs, acts: d5.acts } }));
    await ev(p, () => { window.__t = 0; window.openTrackOrder = function (id) { window.__t = id; }; document.querySelector('[data-act="pkgTrack"]').click(); }); await p.waitForTimeout(200);
    t(tag + ' Track package closes the booking and opens tracking for the new order', (await ev(p, () => window.__t)) === 77 && await ev(p, () => getComputedStyle(document.getElementById('view-package')).display === 'none'));
    t(tag + ' no script errors', p.__errs.length === 0, p.__errs.join(' | ').slice(0, 300));
    await p.context().close();
  }
  // tracking a package: the journey card and the two PINs
  for (const dark of [false, true]) {
    const tag = 'trk-' + (dark ? 'dark' : 'light');
    const p = await open(b, PAGE, { lang: 'en', dark, stage: 'assigned', extra: { order_kind: 'package', pickup_pin: '1234', delivery_pin: '5678', pickup_address: 'Tabor road 1', recipient_address: 'Piassa 5', recipient_name: 'Sara', pkg_size: 'document', pkg_weight_kg: '2', pkg_desc: 'Books', vehicle_class: 'bicycle' } }); await p.waitForTimeout(400);
    await ev(p, () => openTrackOrder(7)); await p.waitForTimeout(1800);
    if (SHOTS) await p.screenshot({ path: path.join(SHOTS, 'c9-track-' + tag + '.png'), fullPage: false });
    const tr = await ev(p, () => { const box = document.getElementById('track-package-card'); if (!box) return null; const small = [], grad = []; const w = document.createTreeWalker(box, NodeFilter.SHOW_TEXT, null); let n; while ((n = w.nextNode())) { const s = (n.nodeValue || '').trim(); if (!s) continue; const e = n.parentElement, cs = getComputedStyle(e); if (cs.display === 'none') continue; if (parseFloat(cs.fontSize) < 12.99) small.push(s.slice(0, 18) + ':' + cs.fontSize); } box.querySelectorAll('*').forEach(e => { if (/gradient/.test(getComputedStyle(e).backgroundImage) && e.getBoundingClientRect().width) grad.push(String(e.className).slice(0, 20)); }); const pins = [].slice.call(box.querySelectorAll('.pkg-pin-d')).map(d => [d.innerText, Math.round(d.getBoundingClientRect().width), Math.round(d.getBoundingClientRect().height), parseFloat(getComputedStyle(d).fontSize)]); const tiny = [].slice.call(box.querySelectorAll('button, a[href]')).filter(e => e.getBoundingClientRect().width && (e.getBoundingClientRect().height < 43.5)).map(e => String(e.className || e.tagName).slice(0, 20)); return { small: small.slice(0, 4), grad: grad.slice(0, 3), tiny, pins, emoji: /[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/u.test(box.innerText), txt: box.innerText.replace(/\s+/g, ' ').slice(0, 200) }; });
    t(tag + ' Tracking a package: the journey card and details are flat, 13px+, no emoji, 44px buttons', tr && !tr.small.length && !tr.grad.length && !tr.tiny.length && !tr.emoji, JSON.stringify(tr));
    t(tag + ' Tracking a package: both PINs shown as big digits (1234 and 5678, 48px boxes or more)', tr && tr.pins.length === 8 && tr.pins.map(x => x[0]).join('') === '12345678' && tr.pins.every(x => x[1] >= 44 && x[2] >= 52 && x[3] >= 24), JSON.stringify(tr && tr.pins));
    await p.context().close();
  }
  // states: load failure of the options + no signal over the booking page
  { const p = await open(b, PAGE, { lang: 'en', dark: false, fail: ['customer_package_options'] }); await p.waitForTimeout(400); await ev(p, () => pkgOpen()); await p.waitForTimeout(1000);
    const f = await ev(p, () => { const b = document.querySelector('[data-act="pkgRetry"]'); const r = b && b.getBoundingClientRect(); return { txt: document.getElementById('view-package').innerText, h: r ? r.height : 0 }; });
    t('options fail to load: plain words and a 44px+ Try again button', f && /could not load|check your connection/i.test(f.txt) && f.h >= 44, JSON.stringify(f));
    await p.context().close(); }
  { const p = await open(b, PAGE, { lang: 'en', dark: false }); await p.waitForTimeout(400); await ev(p, () => pkgOpen()); await p.waitForTimeout(800);
    await p.context().setOffline(true); await p.waitForTimeout(500);
    const o = await ev(p, () => { const bar = document.getElementById('c10-offline'); if (!bar) return null; const r = bar.getBoundingClientRect(); const top = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2); return { h: r.height, onTop: !!top && bar.contains(top) }; });
    t('no signal: the No connection bar shows ON TOP of the booking page', o && o.h >= 44 && o.onTop, JSON.stringify(o));
    await p.context().setOffline(false); await p.context().close(); }
  { const p = await open(b, PAGE, { lang: 'en', dark: false, noHist: true }); await p.waitForTimeout(400); await ev(p, () => pkgOpen()); await p.waitForTimeout(900);
    t('no earlier packages: no "send again" strip, nothing empty shown', await ev(p, () => !document.querySelector('.pkgh-strip')));
    await p.context().close(); }
  await b.close(); srv.close(); console.log(pass + ' passed, ' + fails.length + ' failed'); fails.forEach(f => console.log('FAIL ' + f)); process.exit(fails.length ? 1 : 0);
})();
