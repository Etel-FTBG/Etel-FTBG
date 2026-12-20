// Customer app C12 (Messages, Payments, Addresses, Referrals, Settings, Notifications): cover + logo, one info line, Popular photo cards, menu rows with photos and category tabs, gold cart bar. Real page + fake API, 390px, light/dark, English/Amharic.
// NODE_PATH=/opt/node22/lib/node_modules node delivery/tests/ui_customer_c12.js [shots-folder]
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
const SCRIPT = (sel) => `(() => { const root = document.querySelector(${JSON.stringify(sel)}); if (!root) return null; const small = [], grad = []; const w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, null); let n; while ((n = w.nextNode())) { const s = (n.nodeValue || '').trim(); if (!s) continue; const e = n.parentElement, cs = getComputedStyle(e); if (cs.display === 'none' || (e.offsetParent === null && cs.position !== 'fixed')) continue; if (parseFloat(cs.fontSize) < 12.99) small.push(s.slice(0, 20) + ':' + cs.fontSize); } root.querySelectorAll('*').forEach(e => { if (/gradient/.test(getComputedStyle(e).backgroundImage) && e.offsetParent !== null) grad.push(e.className || e.tagName); }); const gold = [].slice.call(root.querySelectorAll('*')).filter(e => e.getBoundingClientRect().width > 0 && getComputedStyle(e).backgroundColor === 'rgb(246, 194, 43)').length; const tiny = [].slice.call(root.querySelectorAll('button, a[href], input:not([type=hidden]), textarea, select')).filter(e => { const r = e.getBoundingClientRect(); return r.width > 0 && r.height > 0 && getComputedStyle(e).visibility !== 'hidden' && (r.height < 43.5 || r.width < 43.5) && e.type !== 'checkbox'; }).map(e => (e.className || e.tagName) + ':' + Math.round(e.getBoundingClientRect().width) + 'x' + Math.round(e.getBoundingClientRect().height)).slice(0, 4); return { small: small.slice(0, 4), grad: grad.slice(0, 3), gold, tiny, emoji: /[\\u{1F300}-\\u{1FAFF}\\u{2600}-\\u{27BF}]/u.test(root.innerText), over: document.documentElement.scrollWidth > innerWidth + 1, font: getComputedStyle(root).fontFamily }; })()`;
async function go(p, cat) { await ev(p, c => switchCategory(c), cat); await p.waitForTimeout(900); }
const OK = (r) => r && !r.small.length && !r.grad.length && !r.tiny.length && !r.emoji && !r.over && /Outfit|Noto Sans Ethiopic/.test(r.font);
(async () => {
  await new Promise(res => srv.listen(0, '127.0.0.1', res)); const PORT = srv.address().port; const PAGE = 'http://127.0.0.1:' + PORT + '/customer.html'; IMG = 'http://127.0.0.1:' + PORT + '/__img/x.svg';
  const b = await chromium.launch();
  for (const lang of ['en', 'am']) for (const dark of [false, true]) {
    const tag = lang + (dark ? '-dark' : '-light');
    const p = await open(b, PAGE, { lang, dark }); await p.waitForTimeout(500);
    // ---- Messages
    await go(p, 'messages'); if (SHOTS) await p.screenshot({ path: path.join(SHOTS, 'c12-messages-' + tag + '.png') });
    const m = await ev(p, () => [].slice.call(document.querySelectorAll('#messages-list .c12-msg')).map(c => ({ h: c.getBoundingClientRect().height, svg: !!c.querySelector('svg'), t: parseFloat(getComputedStyle(c.querySelector('.c12-mt')).fontSize), txt: c.innerText })));
    t(tag + ' Messages: two cards (72px+) with a picture icon, a 16px subject, body and date', m && m.length === 2 && m.every(c => c.h >= 72 && c.svg && c.t >= 16) && /Welcome/.test(m[0].txt) && /Hello/.test(m[0].txt), JSON.stringify(m));
    const mb = await ev(p, () => { const b = document.querySelector('#view-messages [data-act="openContactSupport"]'), r = b && b.getBoundingClientRect(); return r ? [r.width, r.height, /[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/u.test(b.innerText)] : null; });
    t(tag + ' Contact Support is a 44px+ button without emoji', mb && mb[0] >= 44 && mb[1] >= 44 && !mb[2], JSON.stringify(mb));
    t(tag + ' Messages: tap targets 44px, nothing under 13px, no gradient, no emoji, Outfit font', OK(await ev(p, SCRIPT('#view-messages'))), JSON.stringify(await ev(p, SCRIPT('#view-messages'))));
    await ev(p, () => document.querySelector('#view-messages [data-act="openContactSupport"]').click()); await p.waitForTimeout(500);
    if (SHOTS) await p.screenshot({ path: path.join(SHOTS, 'c12-support-' + tag + '.png') });
    const sp = await ev(p, () => { const bg = document.getElementById('cust-modal-bg'); if (!bg) return null; const bx = bg.firstElementChild, r = bx.getBoundingClientRect(); const ins = [].slice.call(bx.querySelectorAll('input, textarea')).map(i => [Math.round(i.getBoundingClientRect().height), parseFloat(getComputedStyle(i).fontSize)]); const sb = bx.querySelector('[data-act="submitSupportMessage"]'), sr = sb.getBoundingClientRect(); const x = bx.querySelector('[data-act="custCloseModal"]'), xr = x.getBoundingClientRect(); return { w: r.width, bot: r.bottom, vh: innerHeight, ins, sub: [sr.height, sr.bottom, getComputedStyle(sb).backgroundColor], x: [xr.width, xr.height, !!x.querySelector('svg')], gold: [].slice.call(bx.querySelectorAll('*')).filter(e => e.getBoundingClientRect().width > 0 && getComputedStyle(e).backgroundColor === 'rgb(246, 194, 43)').length }; });
    t(tag + ' Contact Support sheet: bottom sheet, inputs 48px+ at 16px, ONE gold Send (52px), 44px close with an icon', sp && sp.w >= 388 && sp.bot >= sp.vh - 2 && sp.ins.length === 2 && sp.ins.every(i => i[0] >= 48 && i[1] >= 16) && sp.sub[0] >= 52 && sp.gold === 1 && sp.x[0] >= 44 && sp.x[1] >= 44 && sp.x[2], JSON.stringify(sp));
    t(tag + ' support sheet: nothing under 13px, no gradient, no emoji', (r => r && !r.small.length && !r.grad.length && !r.emoji)(await ev(p, SCRIPT('#cust-modal-bg'))));
    await ev(p, () => { document.getElementById('support-subject').value = 'Hi'; document.getElementById('support-body').value = 'Need help'; document.querySelector('[data-act="submitSupportMessage"]').click(); }); await p.waitForTimeout(500);
    t(tag + ' Send puts the real message through and closes the sheet', p.__msg && p.__msg.body === 'Need help' && await ev(p, () => !document.getElementById('cust-modal-bg')), JSON.stringify(p.__msg));
    // ---- Addresses
    await go(p, 'addresses'); if (SHOTS) await p.screenshot({ path: path.join(SHOTS, 'c12-addresses-' + tag + '.png') });
    const a = await ev(p, () => ({ cards: [].slice.call(document.querySelectorAll('#addresses-list .c12-addr')).map(c => ({ h: c.getBoundingClientRect().height, btn: [].slice.call(c.querySelectorAll('button')).map(b => Math.round(b.getBoundingClientRect().height)), txt: c.innerText, svg: !!c.querySelector('svg') })), add: (() => { const b = document.querySelector('#view-addresses .c12-addbtn'); const r = b && b.getBoundingClientRect(); return r ? [r.height, getComputedStyle(b).backgroundColor] : null; })() }));
    t(tag + ' Addresses: two cards with an icon, label, line and 44px Edit and Delete buttons; the default is marked', a && a.cards.length === 2 && a.cards.every(c => c.svg && c.btn.length === 2 && c.btn.every(h => h >= 44)) && (lang === 'am' || /Home/.test(a.cards[0].txt)) && /Tabor/.test(a.cards[0].txt), JSON.stringify(a));
    t(tag + ' Addresses: ONE gold "Add address" button (52px)', a && a.add && a.add[0] >= 52 && a.add[1] === 'rgb(246, 194, 43)', JSON.stringify(a && a.add));
    t(tag + ' Addresses: tap targets 44px, nothing under 13px, no gradient, no emoji, one gold', (r => OK(r) && r.gold === 1)(await ev(p, SCRIPT('#view-addresses'))), JSON.stringify(await ev(p, SCRIPT('#view-addresses'))));
    await ev(p, () => document.querySelector('#view-addresses .c12-addbtn').click()); await p.waitForTimeout(500);
    const af = await ev(p, () => { const bg = document.getElementById('cust-modal-bg'); if (!bg) return null; const bx = bg.firstElementChild; const ins = [].slice.call(bx.querySelectorAll('input:not([type=hidden]):not([type=checkbox]), textarea')).map(i => [Math.round(i.getBoundingClientRect().height), parseFloat(getComputedStyle(i).fontSize)]); const ck = bx.querySelector('#addr-default'); const ckr = ck.closest('label').getBoundingClientRect(); const sb = bx.querySelector('[data-act="submitAddressForm"]'); return { ins, ck: Math.round(ckr.height), sub: [sb.getBoundingClientRect().height, getComputedStyle(sb).backgroundColor], bot: bx.getBoundingClientRect().bottom, vh: innerHeight }; });
    t(tag + ' Add address sheet: inputs 48px+ at 16px, a 44px+ default row, ONE gold Save (52px)', af && af.ins.length === 3 && af.ins.every(i => i[0] >= 48 && i[1] >= 16) && af.ck >= 44 && af.sub[0] >= 52 && af.sub[1] === 'rgb(246, 194, 43)' && af.bot >= af.vh - 2, JSON.stringify(af));
    await ev(p, () => { document.getElementById('addr-label').value = 'Shop'; document.getElementById('addr-line').value = 'Main road 5'; document.querySelector('[data-act="submitAddressForm"]').click(); }); await p.waitForTimeout(500);
    t(tag + ' Save sends the real address and closes the sheet', p.__addr && p.__addr.label === 'Shop' && p.__addr.address_line === 'Main road 5' && await ev(p, () => !document.getElementById('cust-modal-bg')), JSON.stringify(p.__addr));
    await ev(p, () => { window.confirm = () => true; document.querySelectorAll('#addresses-list .c12-addr')[1].querySelector('[data-act="deleteAddress"]').click(); }); await p.waitForTimeout(400);
    t(tag + ' Delete (after the confirm) sends the real call for that address', p.__del && p.__del.id === 2, JSON.stringify(p.__del));
    // ---- Referrals
    await go(p, 'referrals'); if (SHOTS) await p.screenshot({ path: path.join(SHOTS, 'c12-referrals-' + tag + '.png') });
    const rf = await ev(p, () => { const c = document.querySelector('#referrals-content .c12-code'); const bt = document.querySelector('#referrals-content [data-act="copyReferralLink"]'), r = bt && bt.getBoundingClientRect(); const ts = [].slice.call(document.querySelectorAll('#referrals-content .c12-tile')).map(x => x.innerText.replace(/\s+/g, ' ')); return { code: c ? [c.innerText, parseFloat(getComputedStyle(c).fontSize)] : null, btn: r ? [r.height, getComputedStyle(bt).backgroundColor] : null, ts, txt: document.getElementById('referrals-content').innerText }; });
    t(tag + ' Referral: the code in 32px, ONE gold Copy button (52px), two tiles (friends 3, ETB 150), plain explainer with ETB 50', rf && rf.code && /ETEL-AB12/.test(rf.code[0]) && rf.code[1] >= 32 && rf.btn && rf.btn[0] >= 52 && rf.btn[1] === 'rgb(246, 194, 43)' && rf.ts.length === 2 && /3/.test(rf.ts[0]) && /150/.test(rf.ts[1]) && /50/.test(rf.txt), JSON.stringify(rf));
    t(tag + ' Referral: tap targets, no tiny text, no gradient, no emoji, one gold', (r => OK(r) && r.gold === 1)(await ev(p, SCRIPT('#view-referrals'))), JSON.stringify(await ev(p, SCRIPT('#view-referrals'))));
    // ---- Settings (+ account deletion)
    await go(p, 'settings'); if (SHOTS) await p.screenshot({ path: path.join(SHOTS, 'c12-settings-' + tag + '.png') });
    const st = await ev(p, () => { const cards = document.querySelectorAll('#settings-content .c12-card').length; const sw = [].slice.call(document.querySelectorAll('#settings-content input[type=checkbox]')).map(i => { const r = i.closest('label').getBoundingClientRect(); const ir = i.getBoundingClientRect(); return [Math.round(r.height), Math.round(ir.width), Math.round(ir.height), i.checked]; }); const pw = [].slice.call(document.querySelectorAll('#settings-content input[type=password]')).map(i => [Math.round(i.getBoundingClientRect().height), parseFloat(getComputedStyle(i).fontSize)]); const up = document.querySelector('#settings-content [data-act="submitCustomerPasswordChange"]'); const rq = document.querySelector('#settings-content [data-act="requestPrivacyAction"][data-args*="export"]'), dl = document.querySelector('#settings-content [data-act="requestPrivacyAction"][data-args*="delete"]'); const rr = x => { const r = x.getBoundingClientRect(); return [Math.round(r.width), Math.round(r.height), getComputedStyle(x).backgroundColor]; }; return { cards, sw, pw, up: rr(up), rq: rr(rq), dl: rr(dl) }; });
    t(tag + ' Settings: three cards; two switch rows (52px high, switch 44x28+) keeping the saved values; password inputs 48px at 16px', st && st.cards === 3 && st.sw.length === 2 && st.sw.every(s => s[0] >= 52 && s[1] >= 44 && s[2] >= 28) && st.sw[0][3] === true && st.sw[1][3] === false && st.pw.length === 2 && st.pw.every(i => i[0] >= 48 && i[1] >= 16), JSON.stringify(st));
    t(tag + ' Settings: Update password is the ONE gold button; Request my data and Delete my account are 48px outline buttons (no red fill)', st && st.up[1] >= 52 && st.up[2] === 'rgb(246, 194, 43)' && st.rq[1] >= 48 && st.dl[1] >= 48 && st.rq[2] !== 'rgb(246, 194, 43)' && !/rgba?\(2[0-9]{2}, [0-9]{1,2}, [0-9]{1,2}/.test(st.dl[2]), JSON.stringify(st));
    t(tag + ' Settings: tap targets, no tiny text, no gradient, no emoji, one gold', (r => OK(r) && r.gold === 1)(await ev(p, SCRIPT('#view-settings'))), JSON.stringify(await ev(p, SCRIPT('#view-settings'))));
    await ev(p, () => document.querySelector('#set-notif-promos').click()); await p.waitForTimeout(300);
    t(tag + ' a switch still saves the setting (real call)', p.__set && p.__set.notif_promotions === true, JSON.stringify(p.__set));
    await ev(p, () => { window.confirm = () => true; document.querySelector('#settings-content [data-act="requestPrivacyAction"][data-args*="delete"]').click(); }); await p.waitForTimeout(400);
    t(tag + ' Delete my account still sends the deletion request (after the confirm)', p.__msg && /delet/i.test(p.__msg.subject || ''), JSON.stringify(p.__msg));
    // ---- Notifications
    await go(p, 'notifications'); if (SHOTS) await p.screenshot({ path: path.join(SHOTS, 'c12-notes-' + tag + '.png') });
    const nt = await ev(p, () => [].slice.call(document.querySelectorAll('#notifications-list .c12-note')).map(c => ({ h: c.getBoundingClientRect().height, svg: !!c.querySelector('svg'), txt: c.innerText })));
    t(tag + ' Notifications: a card with a picture icon, title, text and date', nt && nt.length === 1 && nt[0].h >= 72 && nt[0].svg && /delivered/i.test(nt[0].txt), JSON.stringify(nt));
    t(tag + ' Notifications: tap targets, no tiny text, no gradient, no emoji', OK(await ev(p, SCRIPT('#view-notifications'))), JSON.stringify(await ev(p, SCRIPT('#view-notifications'))));
    // ---- Payments (soon state)
    await go(p, 'payments'); if (SHOTS) await p.screenshot({ path: path.join(SHOTS, 'c12-pay-' + tag + '.png') });
    const py = await ev(p, () => { const c = document.querySelector('#view-payments .c12-soon'); return c ? { svg: !!c.querySelector('svg'), t: parseFloat(getComputedStyle(c.querySelector('.c12-st')).fontSize), txt: c.innerText } : null; });
    t(tag + ' Payments (soon): a wallet picture, a 20px title and a plain line', py && py.svg && py.t >= 20 && py.txt.length > 10, JSON.stringify(py));
    t(tag + ' Payments: nothing under 13px, no gradient, no emoji', (r => r && !r.small.length && !r.grad.length && !r.emoji && !r.over)(await ev(p, SCRIPT('#view-payments'))));
    t(tag + ' no script errors', p.__errs.length === 0, p.__errs.join(' | ').slice(0, 300));
    await p.context().close();
  }
  // wallet live
  { const p = await open(b, PAGE, { lang: 'en', dark: false, live: true }); await p.waitForTimeout(500); await go(p, 'payments');
    const w = await ev(p, () => { const bt = document.querySelector('#view-payments .c12-walletbtn'), r = bt && bt.getBoundingClientRect(); const rows = document.querySelectorAll('#view-payments .c12-pay'); return { btn: r ? [r.height, getComputedStyle(bt).backgroundColor] : null, rows: rows.length, txt: document.getElementById('view-payments').innerText }; });
    t('Payments (live): ONE gold "Open ETEL Pay Wallet" button (52px) and the paid orders as rows with amounts', w && w.btn && w.btn[0] >= 52 && w.btn[1] === 'rgb(246, 194, 43)' && w.rows === 1 && /450/.test(w.txt), JSON.stringify(w));
    t('Payments (live): no tiny text, no gradient, no emoji', (r => r && !r.small.length && !r.grad.length && !r.emoji && !r.over)(await ev(p, SCRIPT('#view-payments'))), JSON.stringify(await ev(p, SCRIPT('#view-payments'))));
    await p.context().close(); }
  // states: empty + error + loading for the lists
  const stateCases = [['messages', 'messages-list', 'noMsgs', 'customer_get_messages', /No messages/i], ['addresses', 'addresses-list', 'noAddr', 'customer_get_addresses', /No saved addresses/i], ['notifications', 'notifications-list', 'noNotes', 'get_my_notifications', /No notifications/i]];
  for (const [cat, id, flag, act, re] of stateCases) {
    { const o = { lang: 'en', dark: false }; o[flag] = true; const p = await open(b, PAGE, o); await go(p, cat);
      const e = await ev(p, i => { const l = document.getElementById(i); return { svg: !!l.querySelector('svg'), txt: l.innerText }; }, id);
      t('empty ' + cat + ': a picture and plain words', e && e.svg && re.test(e.txt), JSON.stringify(e)); await p.context().close(); }
    { const p = await open(b, PAGE, { lang: 'en', dark: false, fail: [act] }); await go(p, cat);
      const e = await ev(p, i => { const l = document.getElementById(i); const bt = l.querySelector('button'); const r = bt && bt.getBoundingClientRect(); return { txt: l.innerText, h: r ? r.height : 0 }; }, id);
      t('error ' + cat + ': plain words and a 44px Try again button', e && /could not/i.test(e.txt) && e.h >= 44, JSON.stringify(e)); await p.context().close(); }
  }
  await b.close(); srv.close(); console.log(pass + ' passed, ' + fails.length + ' failed'); fails.forEach(f => console.log('FAIL ' + f)); process.exit(fails.length ? 1 : 0);
})();
