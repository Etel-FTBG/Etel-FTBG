// Customer app C6 (Track): map first with a big arrival time, status in words with the shop photo, steps, courier photo + call + chat,
// points line, scan courier QR, help, grey loading shapes, no-signal bar. Real page + fake API, 390px, light/dark, English/Amharic.
// NODE_PATH=/opt/node22/lib/node_modules node delivery/tests/ui_customer_c6.js [shots-folder]
const { chromium } = require('playwright'); const path = require('path'); const http = require('http'); const fs = require('fs');
let pass = 0; const fails = []; const t = (n, c, x) => { if (c) pass++; else fails.push(n + (x ? ' -> ' + x : '')); };
const ROOT = path.join(__dirname, '..'); const SHOTS = process.argv[2] || '';
const MIME = { '.html': 'text/html', '.js': 'application/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp', '.woff2': 'font/woff2' };
const SVG = '<svg xmlns="http://www.w3.org/2000/svg" width="40" height="40"><rect width="40" height="40" fill="#C9A66B"/></svg>';
const srv = http.createServer((q, r) => { if (q.url.indexOf('/__img/') === 0) { r.setHeader('content-type', 'image/svg+xml'); r.end(SVG); return; }
  const f = path.join(ROOT, decodeURIComponent(q.url.split('?')[0]).replace(/\.\./g, '')); fs.readFile(f, (e, d) => { if (e) { r.statusCode = 404; r.end(); } else { r.setHeader('content-type', MIME[path.extname(f)] || 'application/octet-stream'); r.end(d); } }); });
let IMG = '';
const items = () => [{ id: 1, name: 'Burger', price: '150', category: 'food', service_giver_id: 14, business_name: 'Mesob Kitchen', service_type: 'restaurant', zone: 'Tabor', is_available: 1, stock_quantity: 50, is_online: 1, rating: '4.6', preparation_time: 20, image_url: IMG, cover_url: IMG, logo_url: IMG, extras: [] }];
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
    else if (act === 'order_chat_inbox') data = { chats: [{ order_id: 7, unread: 2 }] };
    else if (act === 'customer_loyalty') data = { points: 340, value_etb: 34, min_redeem: 100, step: 10, orders: 4, saved_etb: 0, history: [] };
    else if (act === 'customer_get_orders') data = { orders: [] };
    else if (act === 'customer_get_promos') data = { free_delivery_min: null };
    else if (act === 'get_service_areas') data = { areas: [{ code: 'hwa', name: 'Hawassa' }], enforced: true };
    r.fulfill({ contentType: 'application/json', body: JSON.stringify({ success: true, data }) }); });
  await p.goto(PAGE); await p.waitForTimeout(2200);
  if (o.dark) await p.evaluate(() => { document.body.classList.add('dark-theme'); document.documentElement.setAttribute('data-theme', 'dark'); });
  await p.evaluate(() => { window.__qr = 0; window.openCourierQRScanner = function () { window.__qr++; }; openTrackOrder(7); });
  await p.waitForTimeout(o.early || 1500); return p;
}
const box = (p, sel) => p.evaluate(s => { const e = document.querySelector(s); if (!e) return null; const r = e.getBoundingClientRect(); return { x: r.left, y: r.top, w: r.width, h: r.height, vis: getComputedStyle(e).display !== 'none' && r.width > 0 }; }, sel);
(async () => {
  await new Promise(res => srv.listen(0, '127.0.0.1', res)); const PORT = srv.address().port; const PAGE = 'http://127.0.0.1:' + PORT + '/customer.html'; IMG = 'http://127.0.0.1:' + PORT + '/__img/x.svg';
  const b = await chromium.launch();
  for (const lang of ['en', 'am']) for (const dark of [false, true]) {
    const tag = lang + (dark ? '-dark' : '-light');
    const p = await open(b, PAGE, { lang, dark });
    if (SHOTS) await p.screenshot({ path: path.join(SHOTS, 'c6-track-' + tag + '.png') });
    const V = '#view-track-order';
    const map = await box(p, V + ' #track-map'), eta = await box(p, V + ' #track-eta'), st = await box(p, V + ' #c6-status'), tl = await box(p, V + ' #track-timeline');
    t(tag + ' map comes first, 200px or taller', !!map && map.vis && map.h >= 200 && map.y < 200, JSON.stringify(map));
    t(tag + ' arrival time sits on the map and is big (20px+)', !!eta && !!map && eta.y >= map.y && eta.y + eta.h <= map.y + map.h + 2 && /\d/.test(await p.evaluate(s => (document.querySelector(s) || {}).innerText || '', V + ' #track-eta')) && await p.evaluate(s => parseFloat(getComputedStyle(document.querySelector(s)).fontSize) >= 20, V + ' .trk-eta-main'), JSON.stringify([eta, map]));
    t(tag + ' status card below the map: words, shop name, shop photo', !!st && st.y > map.y + map.h - 2, JSON.stringify(st));
    const sc = await p.evaluate(s => { const e = document.querySelector(s); return e ? { text: e.innerText, img: !!e.querySelector('img'), big: parseFloat(getComputedStyle(e.querySelector('.c6-word') || e).fontSize) } : null; }, V + ' #c6-status');
    t(tag + ' status says the step in words (not a code)', !!sc && sc.big >= 20 && (lang === 'en' ? /On the way/i.test(sc.text) : /[\u1200-\u137f]/.test(sc.text)), sc && sc.text);
    t(tag + ' status shows the shop name and photo', !!sc && /Mesob Kitchen/.test(sc.text) && sc.img, JSON.stringify(sc));
    const steps = await p.evaluate(s => { const rows = [].slice.call(document.querySelectorAll(s + ' #track-timeline > div > div')); return { n: rows.length, txt: rows.map(r => r.innerText.trim()), glow: rows.some(r => { const n = (getComputedStyle(r.firstElementChild).boxShadow.replace(/rgba?\([^)]*\)/g, '').match(/-?\d+(\.\d+)?px/g) || []).map(parseFloat); return n.length >= 3 && n[2] > 0; }) }; }, V);
    t(tag + ' steps: all 7 shown, no glow', steps.n === 7 && !steps.glow, JSON.stringify(steps));
    if (lang === 'am') t(tag + ' steps are in Amharic', steps.txt.every(x => /[\u1200-\u137f]/.test(x)), steps.txt.join('|'));
    const cc = await p.evaluate(s => { const c = document.querySelector(s + ' #track-courier-card'); const call = c.querySelector('a[href^="tel:"]'); const chat = document.querySelector(s + ' #track-chat-row button'); const r = e => e ? e.getBoundingClientRect() : { width: 0, height: 0 };
      return { photo: !!c.querySelector('img'), call: r(call).width >= 44 && r(call).height >= 44, name: /Abel/.test(c.innerText), chat: !!chat }; }, V);
    t(tag + ' courier: photo, name, call button 44px', cc.photo && cc.name && cc.call, JSON.stringify(cc));
    const act = await p.evaluate(s => { const q = document.querySelector(s + ' [data-c6="qr"]'), h = document.querySelector(s + ' [data-c6="help"]'); const r = e => e ? e.getBoundingClientRect() : { width: 0, height: 0 };
      return { qr: r(q).height >= 44, help: r(h).height >= 44 }; }, V);
    t(tag + ' actions: scan courier QR and help are 44px buttons', act.qr && act.help, JSON.stringify(act));
    const pts = await p.evaluate(s => (document.querySelector(s + ' #c6-points') || {}).innerText || '', V);
    t(tag + ' points: "you will earn about 30" (ETB 300 items, weekday) and the balance', /30/.test(pts) && /340/.test(pts), pts);
    if (!dark) {
      await p.click(V + ' [data-c6="qr"]', { timeout: 1500 }).catch(() => {}); await p.waitForTimeout(200); t(tag + ' scan QR runs the real scanner action', await p.evaluate(() => window.__qr) === 1);
      await p.click(V + ' [data-c6="help"]', { timeout: 1500 }).catch(() => {}); await p.waitForTimeout(300); t(tag + ' help opens the report-an-issue sheet for this order', await p.evaluate(() => /ETD-7/.test(document.body.innerText) && !!document.getElementById('oi-category')));
    }
    const rules = await p.evaluate(s => { let small = 0, grad = 0; document.querySelectorAll(s + ' *').forEach(e => { const cs = getComputedStyle(e); if ([].some.call(e.childNodes, n => n.nodeType === 3 && n.textContent.trim()) && parseFloat(cs.fontSize) < 12.99) small++; if (/gradient/.test(cs.backgroundImage)) grad++; }); return { small, grad, over: document.documentElement.scrollWidth > 391, font: getComputedStyle(document.querySelector(s + ' #c6-status') || document.body).fontFamily }; }, V);
    t(tag + ' no text under 13px, no gradient, no sideways scroll', rules.small === 0 && rules.grad === 0 && !rules.over, JSON.stringify(rules));
    t(tag + ' Outfit / Noto Ethiopic only', /Outfit|Noto Sans Ethiopic/.test(rules.font) && !/Syne|Cormorant|Arial/.test(rules.font), rules.font);
    t(tag + ' no script errors', p.__errs.length === 0, p.__errs.join('|'));
    await p.context().close();
  }
  // no points once delivered, QR hidden when the courier has not picked up; cancel stays reachable
  { const p = await open(b, PAGE, { lang: 'en', dark: false, stage: 'delivered' });
    const r = await p.evaluate(() => ({ pts: !!document.querySelector('#c6-points') && document.querySelector('#c6-points').offsetHeight > 0, qr: !!document.querySelector('[data-c6="qr"]') && document.querySelector('[data-c6="qr"]').offsetHeight > 0 }));
    t('delivered: no points promise, no QR button', !r.pts && !r.qr, JSON.stringify(r)); await p.context().close(); }
  { const p = await open(b, PAGE, { lang: 'en', dark: false, stage: 'pending', extra: { courier_name: null, courier_card: null, courier_phone: null, eta: null, can_cancel: true, cancel_reasons: { changed_mind: 1 } } });
    const r = await p.evaluate(() => ({ cancel: !!document.querySelector('#track-cancel-row .trk-cancel'), qr: !!document.querySelector('[data-c6="qr"]') && document.querySelector('[data-c6="qr"]').offsetHeight > 0, status: (document.querySelector('#c6-status') || {}).innerText || '' }));
    t('placed: cancel button still reachable, no QR before pickup, status in words', r.cancel && !r.qr && /placed|waiting/i.test(r.status), JSON.stringify(r)); await p.context().close(); }
  // loading: grey shapes, never the words Loading
  { const p = await open(b, PAGE, { lang: 'en', dark: false, slow: 5000, early: 700 });
    const r = await p.evaluate(() => { const v = document.getElementById('view-track-order'); const m = document.getElementById('track-map'); return { txt: /loading/i.test(v.innerText), wait: v.classList.contains('c6-wait'), bg: getComputedStyle(m).backgroundColor, h: m.getBoundingClientRect().height }; });
    t('loading: grey map shape and no Loading words', !r.txt && r.wait && r.h >= 200, JSON.stringify(r)); if (SHOTS) await p.screenshot({ path: path.join(SHOTS, 'c6-loading.png') }); await p.context().close(); }
  // no signal: the bar appears when the answers stop, and goes when they come back
  { const p = await open(b, PAGE, { lang: 'en', dark: false });
    const ok0 = await p.evaluate(() => { const e = document.querySelector('.c6-offline'); return !e || e.offsetHeight === 0; }); p.__fail = true; await p.waitForTimeout(12500);
    const off = await p.evaluate(() => { const e = document.querySelector('.c6-offline'); return e ? { h: e.offsetHeight, txt: e.innerText } : null; });
    t('no signal: bar hidden while answers arrive, shown when they stop', ok0 && !!off && off.h >= 40 && /connection|signal/i.test(off.txt), JSON.stringify(off));
    p.__fail = false; await p.waitForTimeout(6500); t('no signal: the bar goes away when the answers come back', await p.evaluate(() => { const e = document.querySelector('.c6-offline'); return !e || e.offsetHeight === 0; })); await p.context().close(); }
  await b.close(); srv.close(); console.log(pass + ' passed, ' + fails.length + ' failed'); fails.forEach(f => console.log('FAIL ' + f)); process.exit(fails.length ? 1 : 0);
})();
