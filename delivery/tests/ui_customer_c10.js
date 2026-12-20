// Customer app C10 (Profile, Points, no signal, nothing open): cover + logo, one info line, Popular photo cards, menu rows with photos and category tabs, gold cart bar. Real page + fake API, 390px, light/dark, English/Amharic.
// NODE_PATH=/opt/node22/lib/node_modules node delivery/tests/ui_customer_c10.js [shots-folder]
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
const SCRIPT = (sel) => `(() => { const root = document.querySelector(${JSON.stringify(sel)}); if (!root) return null; const small = [], grad = []; const w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, null); let n; while ((n = w.nextNode())) { const s = (n.nodeValue || '').trim(); if (!s) continue; const e = n.parentElement, cs = getComputedStyle(e); if (cs.display === 'none' || (e.offsetParent === null && cs.position !== 'fixed')) continue; if (parseFloat(cs.fontSize) < 12.99) small.push(s.slice(0, 20) + ':' + cs.fontSize); } root.querySelectorAll('*').forEach(e => { const cs = getComputedStyle(e); if (/gradient/.test(cs.backgroundImage) && e.offsetParent !== null) grad.push(e.className || e.tagName); }); const glow = [].slice.call(root.querySelectorAll('*')).filter(e => { const b = getComputedStyle(e).boxShadow; return b && b !== 'none' && /rgba?\\((255, 2\\d\\d|212, 175)/.test(b); }).length; return { small: small.slice(0, 4), grad: grad.slice(0, 3), glow, emoji: /[\\u{1F300}-\\u{1FAFF}\\u{2600}-\\u{27BF}]/u.test(root.innerText), over: document.documentElement.scrollWidth > innerWidth + 1, font: getComputedStyle(root).fontFamily }; })()`;
(async () => {
  await new Promise(res => srv.listen(0, '127.0.0.1', res)); const PORT = srv.address().port; const PAGE = 'http://127.0.0.1:' + PORT + '/customer.html'; IMG = 'http://127.0.0.1:' + PORT + '/__img/x.svg';
  const b = await chromium.launch();
  for (const lang of ['en', 'am']) for (const dark of [false, true]) {
    const tag = lang + (dark ? '-dark' : '-light');
    const p = await open(b, PAGE, { lang, dark }); await p.waitForTimeout(600);
    await ev(p, () => toggleProfile()); await p.waitForTimeout(700);
    if (SHOTS) await p.screenshot({ path: path.join(SHOTS, 'c10-profile-' + tag + '.png') });
    const d = await ev(p, () => { const dr = document.querySelector('.profile-panel-drawer'); if (!dr || dr.getBoundingClientRect().width === 0) return null; const r = dr.getBoundingClientRect(); const x = dr.querySelector('.profile-close-btn'), xr = x && x.getBoundingClientRect(); const av = dr.querySelector('.c10-av'), ar = av && av.getBoundingClientRect(); const nm = dr.querySelector('.c10-name'), ph = dr.querySelector('.c10-phone'); const tiles = [].slice.call(dr.querySelectorAll('.c10-stat')).map(t => { const q = t.getBoundingClientRect(); const v = t.querySelector('.c10-sv'), l = t.querySelector('.c10-sl'); return [Math.round(q.height), v ? parseFloat(getComputedStyle(v).fontSize) : 0, l ? parseFloat(getComputedStyle(l).fontSize) : 0]; }); const rows = [].slice.call(dr.querySelectorAll('.c10-list:not(.c10-extra) .c10-row')).map(q => { const b = q.getBoundingClientRect(); return { h: Math.round(b.height), svg: !!q.querySelector('svg'), acts: q.getAttribute('data-acts') || '', t: parseFloat(getComputedStyle(q.querySelector('.c10-rt')).fontSize), s: q.querySelector('.c10-rs') ? parseFloat(getComputedStyle(q.querySelector('.c10-rs')).fontSize) : 14 }; }); const so = dr.querySelector('[data-act="doLogout"]'), sr = so && so.getBoundingClientRect(); return { w: r.width, h: r.height, vh: innerHeight, x: xr ? [xr.width, xr.height, !!x.querySelector('svg')] : null, av: ar ? [ar.width, ar.height] : null, nm: nm ? [nm.innerText, parseFloat(getComputedStyle(nm).fontSize)] : null, ph: ph ? parseFloat(getComputedStyle(ph).fontSize) : 0, tiles, rows, groups: dr.querySelectorAll('.c10-group').length, so: sr ? [sr.width, sr.height, getComputedStyle(so).backgroundColor] : null, premium: /PREMIUM|ፕሪሚየም/i.test(dr.innerText) }; });
    t(tag + ' the profile is a full-height drawer, 330px+ wide, with a 44px close button with an icon', d && d.w >= 330 && d.h >= d.vh - 2 && d.x && d.x[0] >= 44 && d.x[1] >= 44 && d.x[2], JSON.stringify(d && { w: d.w, h: d.h, x: d.x }));
    t(tag + ' hero: round 64px initials, name 20px, phone 14px, no "Premium member" badge', d && d.av && d.av[0] >= 64 && Math.abs(d.av[0] - d.av[1]) < 1 && d.nm && d.nm[1] >= 20 && /Cust/.test(d.nm[0]) && d.ph >= 14 && !d.premium, JSON.stringify(d && { av: d.av, nm: d.nm, ph: d.ph, pr: d.premium }));
    t(tag + ' three stat tiles (Orders, Points, Saved): numbers 20px+, labels 13px+', d && d.tiles.length === 3 && d.tiles.every(x => x[0] >= 64 && x[1] >= 20 && x[2] >= 13), JSON.stringify(d && d.tiles));
    t(tag + ' menu: 11 rows, each 56px high with a picture icon, 16px title and 14px line, in 3 groups', d && d.rows.length === 11 && d.rows.every(r => r.h >= 56 && r.svg && r.t >= 16 && r.s >= 14) && d.groups === 3, JSON.stringify(d && { n: d.rows.length, g: d.groups, h: d.rows.map(r => r.h) }));
    const all = d ? d.rows.map(r => r.acts).join(' ') : '';
    const need = ['"orders"', '"payments"', '"favorites"', '"addresses"', '"notifications"', '"referrals"', '"settings"', 'EtelDisplay.open', 'Etel2FASettings.open', 'customerToggleTheme', 'refreshCurrentView'];
    t(tag + ' every old row is still there (orders, wallet, favourites, addresses, notifications, referrals, settings, display, 2-step, theme, refresh)', d && need.every(n => all.indexOf(n) !== -1), JSON.stringify(need.filter(n => all.indexOf(n) === -1)));
    t(tag + ' Sign out is a 48px outline button, not a red box', d && d.so && d.so[1] >= 48 && !/rgba?\(2[0-9]{2}, [0-9]{1,2}, [0-9]{1,2}/.test(d.so[2]) , JSON.stringify(d && d.so));
    const r1 = await ev(p, SCRIPT('.profile-panel-drawer'));
    t(tag + ' profile: nothing under 13px, no gradient, no glow, no emoji, Outfit font', r1 && !r1.small.length && !r1.grad.length && !r1.glow && !r1.emoji && /Outfit|Noto Sans Ethiopic/.test(r1.font), JSON.stringify(r1));
    // points tile opens the points sheet
    await ev(p, () => document.querySelector('.c10-stat[data-acts*="openPointsSheet"]').click()); await p.waitForTimeout(700);
    if (SHOTS) await p.screenshot({ path: path.join(SHOTS, 'c10-points-' + tag + '.png') });
    const ps = await ev(p, () => { const bg = document.getElementById('cust-modal-bg'); if (!bg) return null; const bx = bg.firstElementChild, r = bx.getBoundingClientRect(); const x = bx.querySelector('button[data-act="custCloseModal"]'), xr = x && x.getBoundingClientRect(); return { drawerClosed: getComputedStyle(document.getElementById('profile-drop')).display === 'none', w: r.width, bot: r.bottom, vh: innerHeight, h: parseFloat(getComputedStyle(bx.querySelector('.c10-pt')).fontSize), big: bx.querySelector('.c10-pn') ? parseFloat(getComputedStyle(bx.querySelector('.c10-pn')).fontSize) : 0, txt: bx.innerText, x: xr ? [xr.width, xr.height, !!x.querySelector('svg')] : null, rows: bx.querySelectorAll('.c10-hist').length }; });
    t(tag + ' Points tile closes the profile and opens the points sheet as a bottom sheet', ps && ps.drawerClosed && ps.w >= 388 && ps.bot >= ps.vh - 2, JSON.stringify(ps && { w: ps.w, bot: ps.bot, d: ps.drawerClosed }));
    t(tag + ' points sheet: 20px title, 32px balance 340, the value as an amount, 44px close with an icon', ps && ps.h >= 20 && ps.big >= 32 && /340/.test(ps.txt) && /34/.test(ps.txt) && ps.x && ps.x[0] >= 44 && ps.x[1] >= 44 && ps.x[2] && ps.rows >= 1, JSON.stringify(ps && { h: ps.h, big: ps.big, x: ps.x, rows: ps.rows }));
    const r2 = await ev(p, SCRIPT('#cust-modal-bg'));
    t(tag + ' points sheet: nothing under 13px, no gradient, no glow, no emoji', r2 && !r2.small.length && !r2.grad.length && !r2.glow && !r2.emoji, JSON.stringify(r2));
    await ev(p, () => custCloseModal());
    // a menu row does the real thing: Orders
    await ev(p, () => toggleProfile()); await p.waitForTimeout(400);
    await ev(p, () => document.querySelector('.c10-row[data-acts*="orders"]').click()); await p.waitForTimeout(500);
    t(tag + ' tapping Orders closes the drawer and opens Orders', await ev(p, () => getComputedStyle(document.getElementById('profile-drop')).display === 'none' && getComputedStyle(document.getElementById('view-orders')).display !== 'none'));
    // no signal
    await p.context().setOffline(true); await p.waitForTimeout(500);
    const off = await ev(p, () => { const e = document.getElementById('c10-offline'); if (!e) return null; const r = e.getBoundingClientRect(); return { h: r.height, top: r.top, w: r.width, txt: e.innerText, role: e.getAttribute('role'), f: parseFloat(getComputedStyle(e).fontSize) }; });
    t(tag + ' no signal: a 44px bar at the top with plain words (role status)', off && off.h >= 44 && off.top <= 4 && off.w >= 388 && off.role === 'status' && off.f >= 14 && (lang === 'am' ? /[\u1200-\u137f]/.test(off.txt) : /connection/i.test(off.txt)), JSON.stringify(off));
    if (SHOTS) await p.screenshot({ path: path.join(SHOTS, 'c10-offline-' + tag + '.png') });
    await p.context().setOffline(false); await p.waitForTimeout(500);
    t(tag + ' signal back: the bar goes away', await ev(p, () => { const e = document.getElementById('c10-offline'); return !e || e.getBoundingClientRect().height === 0 || getComputedStyle(e).display === 'none'; }));
    t(tag + ' no script errors', p.__errs.length === 0, p.__errs.join(' | ').slice(0, 300));
    await p.context().close();
  }
  // nothing open: every shop closed
  for (const lang of ['en', 'am']) {
    const p = await open(b, PAGE, { lang, dark: false, closed: true }); await p.waitForTimeout(1200);
    const c = await ev(p, () => { const e = document.getElementById('c10-closed'); if (!e) return null; const r = e.getBoundingClientRect(); const bt = e.querySelector('[data-act]'), br = bt && bt.getBoundingClientRect(); return { h: r.height, w: r.width, txt: e.innerText, btn: br ? [br.width, br.height] : null, f: parseFloat(getComputedStyle(e.querySelector('.c10-ct') || e).fontSize) }; });
    if (SHOTS) await p.screenshot({ path: path.join(SHOTS, 'c10-closed-' + lang + '.png') });
    t(lang + ' nothing open: a calm card says no shop is open, when the first one opens (08:00), and has a 48px Browse button', c && c.h >= 80 && c.w >= 340 && /08:00/.test(c.txt) && c.btn && c.btn[1] >= 48 && c.f >= 16 && (lang === 'am' ? /[\u1200-\u137f]/.test(c.txt) : /open/i.test(c.txt)), JSON.stringify(c));
    await p.context().close();
  }
  { const p = await open(b, PAGE, { lang: 'en', dark: false }); await p.waitForTimeout(1200);
    t('some shop open: the "nothing open" card is not shown', await ev(p, () => { const e = document.getElementById('c10-closed'); return !e || e.getBoundingClientRect().height === 0 || getComputedStyle(e).display === 'none'; }));
    await p.context().close(); }
  await b.close(); srv.close(); console.log(pass + ' passed, ' + fails.length + ' failed'); fails.forEach(f => console.log('FAIL ' + f)); process.exit(fails.length ? 1 : 0);
})();
