// Customer app C1 (frame): header (Deliver to + cart + menu), five tabs, menu with the old floating buttons and footer, live order strip.
// Real page + fake API, 390px, light/dark, English/Amharic.   NODE_PATH=/opt/node22/lib/node_modules node delivery/tests/ui_customer_c1.js [shots-folder]
const { chromium } = require('playwright'); const path = require('path'); const http = require('http'); const fs = require('fs');
let pass = 0; const fails = []; const t = (n, c, x) => { if (c) pass++; else fails.push(n + (x ? ' -> ' + x : '')); };
const ROOT = path.join(__dirname, '..'); const SHOTS = process.argv[2] || '';
const MIME = { '.html': 'text/html', '.js': 'application/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp', '.woff2': 'font/woff2' };
const srv = http.createServer((q, r) => { const f = path.join(ROOT, decodeURIComponent(q.url.split('?')[0]).replace(/\.\./g, '')); fs.readFile(f, (e, d) => { if (e) { r.statusCode = 404; r.end(); } else { r.setHeader('content-type', MIME[path.extname(f)] || 'application/octet-stream'); r.end(d); } }); });
const ITEMS = [{ id: 1, name: 'Burger', price: '500.00', category: 'food', service_giver_id: 14, business_name: 'Shop', zone: 'Z', is_available: 1, stock_quantity: 50, is_online: 1, extras: [] }];
const ACTIVE = [{ id: 7, order_code: 'ETD-7', status: 'picked_up', fare_total: 600 }];
async function open(b, PAGE, o) {
  const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, serviceWorkers: 'block' });
  await ctx.addInitScript(([lang, dark]) => {
    localStorage.setItem('etel_token', 'T'); localStorage.setItem('etel_user', JSON.stringify({ id: 5, name: 'Cust', phone: '0911000001', role: 'customer' }));
    localStorage.setItem('etel_lang', lang); localStorage.setItem('etel_customer_onboarded_v1', '1');
    localStorage.setItem('etel_area_v1', JSON.stringify({ code: 'hwa', manual: true, t: Date.now() }));
    localStorage.setItem('etel_area_list_v1', JSON.stringify({ t: Date.now(), enforced: true, areas: [{ code: 'hwa', name: 'Hawassa', name_am: '\u1210\u12cb\u1233' }] }));
    window.open = () => null;
  }, [o.lang, o.dark]);
  const p = await ctx.newPage(); p.__errs = []; p.on('pageerror', e => p.__errs.push(e.message));
  await p.route(/maps\.googleapis\.com|fonts\.(googleapis|gstatic)\.com/, r => r.abort());
  await p.route(/boot\.php/, r => { const u = r.request().url(); let body = {}; try { body = JSON.parse(r.request().postData() || '{}'); } catch (e) {}
    const act = (u.match(/action=([a-z_]+)/) || [])[1] || body.action; let data = {};
    if (act === 'customer_get_items' || act === 'get_items') data = { items: ITEMS, count: 1 };
    else if (act === 'customer_get_orders') data = { orders: o.active ? ACTIVE : [] };
    else if (act === 'customer_get_addresses') data = { addresses: o.addr ? [{ id: 3, label: 'Home', address_line: 'Piassa, Mehal Ketema', is_default: 1 }] : [] };
    else if (act === 'get_service_areas') data = { areas: [{ code: 'hwa', name: 'Hawassa' }], enforced: true };
    r.fulfill({ contentType: 'application/json', body: JSON.stringify({ success: true, data }) }); });
  await p.goto(PAGE); await p.waitForTimeout(2600);
  await p.evaluate(d => { document.body.classList.toggle('dark-theme', d); document.documentElement.setAttribute('data-theme', d ? 'dark' : 'light'); }, o.dark);
  await p.waitForTimeout(300); return p;
}
const rect = (p, sel) => p.evaluate(s => { const e = document.querySelector(s); if (!e) return null; const r = e.getBoundingClientRect(); const cs = getComputedStyle(e); return { x: r.left, y: r.top, w: r.width, h: r.height, vis: cs.display !== 'none' && cs.visibility !== 'hidden' && r.width > 0 }; }, sel);
(async () => {
  await new Promise(res => srv.listen(0, '127.0.0.1', res)); const PAGE = 'http://127.0.0.1:' + srv.address().port + '/customer.html';
  const b = await chromium.launch();
  for (const lang of ['en', 'am']) for (const dark of [false, true]) {
    const tag = lang + (dark ? '-dark' : '-light');
    const p = await open(b, PAGE, { lang, dark, active: true, addr: true });
    if (SHOTS) await p.screenshot({ path: path.join(SHOTS, 'home-' + tag + '.png') });
    // header
    const hd = await p.evaluate(() => { const h = document.querySelector('.app-header'); if (!h) return null; const vis = [].filter.call(h.querySelectorAll('button,a'), e => e.getBoundingClientRect().width > 0);
      return { n: vis.length, small: vis.filter(e => { const r = e.getBoundingClientRect(); return r.height < 43.5 || r.width < 43.5; }).map(e => e.className), text: h.innerText.replace(/\s+/g, ' ').trim(), cart: !!h.querySelector('#cart-count'), menu: !!h.querySelector('[data-c1="menu"]') }; });
    t(tag + ' header: Deliver to + address, cart with count, menu', !!hd && hd.cart && hd.menu && hd.n === 3, JSON.stringify(hd));
    t(tag + ' header: every button is at least 44px', !!hd && hd.small.length === 0, hd && hd.small.join(','));
    t(tag + ' header: the address shows the saved default address', /Piassa, Mehal Ketema/.test(hd.text), hd.text);
    t(tag + ' header: no language button or brand name in the header', !/EN|\u12a0\u121b|ETEL Delivery/.test(hd.text.replace(/Deliver to/, '')), hd.text);
    // tabs
    const tabs = await p.evaluate(() => [].map.call(document.querySelectorAll('.bottom-nav .nav-item'), e => ({ t: e.innerText.trim(), h: e.getBoundingClientRect().height, w: e.getBoundingClientRect().width, a: e.classList.contains('active') })));
    t(tag + ' tabs: five equal tabs, 44px or more', tabs.length === 5 && tabs.every(x => x.h >= 44 && Math.abs(x.w - tabs[0].w) < 1), JSON.stringify(tabs));
    t(tag + ' tabs: Home is active at start', tabs[0] && tabs[0].a && tabs.filter(x => x.a).length === 1);
    const order = await p.evaluate(() => [].map.call(document.querySelectorAll('.bottom-nav .nav-item'), e => (e.getAttribute('data-args') || e.getAttribute('data-act'))));
    t(tag + ' tabs: Home, Orders, Favorites, Messages, Profile', JSON.stringify(order) === JSON.stringify(['["home"]', '["orders"]', '["favorites"]', '["messages"]', 'toggleProfile']), JSON.stringify(order));
    // floating buttons and footer are gone
    const hid = await p.evaluate(() => ['#etel-refresh-btn', '#etel-help-fab', '#etel-apps-btn', '.app-footer'].map(s => { const e = document.querySelector(s); return !e || getComputedStyle(e).display === 'none'; }));
    t(tag + ' frame: refresh, help, apps buttons and the footer are not on the page', hid.every(Boolean), JSON.stringify(hid));
    const fixed = await p.evaluate(() => [].filter.call(document.querySelectorAll('body *'), e => { const cs = getComputedStyle(e); if (cs.position !== 'fixed' || cs.display === 'none' || cs.visibility === 'hidden') return false; const r = e.getBoundingClientRect(); return r.width > 0 && r.height > 0; })
      .map(e => (e.id || e.className || e.tagName).toString().slice(0, 30)).filter(n => !/bottom-nav|cart-bar|c1-menu|eta-chip|apk|etel-master-splash|bg-ambient/.test(n)));
    t(tag + ' frame: nothing else floats over the page', fixed.length === 0, fixed.join(','));
    // live order strip: on top of Home, above the search bar, with the order code and a Track button
    const strip = await rect(p, '#home-order-tracker'), srch = await rect(p, '.search-container');
    t(tag + ' strip: shown above the search bar when an order is active', !!strip && strip.vis && strip.y < srch.y, JSON.stringify([strip, srch && srch.y]));
    const st = await p.evaluate(() => ((document.getElementById('home-order-tracker') || {}).innerText || '') + (document.querySelector('#home-order-tracker .trk-btn') ? ' [btn]' : ''));
    t(tag + ' strip: shows the order code and a Track button', /ETD-7/.test(st) && /\[btn\]/.test(st), st.replace(/\s+/g, ' '));
    const trkH = await p.evaluate(() => { const e = document.querySelector('#home-order-tracker .trk-btn'); return e ? e.getBoundingClientRect().height : 0; });
    t(tag + ' strip: the Track button is 44px or more', trkH >= 43.5, trkH);
    // tabs switch views and the strip hides off Home
    await p.evaluate(() => (document.querySelector('.bottom-nav .nav-item:nth-child(2)') || { click() {} }).click()); await p.waitForTimeout(500);
    const o2 = await p.evaluate(() => ({ view: getComputedStyle(document.getElementById('view-orders')).display, act: document.querySelector('.bottom-nav .nav-item.active').innerText.trim(), strip: getComputedStyle(document.getElementById('home-order-tracker')).display }));
    t(tag + ' tabs: Orders opens Orders and is highlighted', o2.view !== 'none' && o2.act === (await p.evaluate(() => document.querySelector('.bottom-nav .nav-item:nth-child(2)').innerText.trim())), JSON.stringify(o2));
    t(tag + ' strip: hidden on the Orders tab', o2.strip === 'none', o2.strip);
    await p.evaluate(() => (document.querySelector('.bottom-nav .nav-item:nth-child(1)') || { click() {} }).click()); await p.waitForTimeout(400);
    // the menu
    await p.evaluate(() => (document.querySelector('[data-c1="menu"]') || { click() {} }).click()); await p.waitForTimeout(500);
    if (SHOTS) await p.screenshot({ path: path.join(SHOTS, 'menu-' + tag + '.png') });
    const mn = await p.evaluate(() => { const m = document.getElementById('c1-menu') || document.createElement('div'); const vis = !!document.getElementById('c1-menu') && !m.hidden && getComputedStyle(m).display !== 'none';
      const rows = [].map.call(m.querySelectorAll('.c1-row'), e => e.getBoundingClientRect().height);
      return { vis, rows: rows.length, small: rows.filter(h => h < 43.5).length, links: m.querySelectorAll('#c1-menu-links a').length, city: !!m.querySelector('#c1-menu-city .eta-chip'), lang: !!m.querySelector('#etel-lang-btn'),
        ts: [].filter.call(m.querySelectorAll('*'), e => parseFloat(getComputedStyle(e).fontSize) < 12.99).map(e => e.tagName + '.' + (e.id || (e.className && e.className.baseVal !== undefined ? e.className.baseVal : e.className)) + ':' + getComputedStyle(e).fontSize) }; });
    t(tag + ' menu: opens', mn.vis, JSON.stringify(mn));
    t(tag + ' menu: rows are 44px or more', mn.rows >= 8 && mn.small === 0, JSON.stringify(mn));
    t(tag + ' menu: all footer links are here (partner, courier, contact, privacy, terms, delete account)', mn.links === 6, mn.links);
    t(tag + ' menu: the city chip and the language picker are here', mn.city && mn.lang, JSON.stringify(mn));
    t(tag + ' menu: no text under 13px', mn.ts.length === 0, mn.ts.join(' | '));
    // rows press the REAL old buttons
    // the real refresh button reloads the page, so the spy writes to sessionStorage
    await p.evaluate(() => { sessionStorage.removeItem('__r'); const r = document.getElementById('etel-refresh-btn'); if (r) r.addEventListener('click', () => sessionStorage.setItem('__r', '1'), true); });
    await p.evaluate(() => (document.querySelector('[data-c1="refresh"]') || { click() {} }).click());
    t(tag + ' menu: the menu closed after Refresh', await p.evaluate(() => { const m = document.getElementById('c1-menu'); return !!m && m.hidden; }));
    await p.waitForTimeout(2800);
    t(tag + ' menu: Refresh pressed the real refresh button', await p.evaluate(() => sessionStorage.getItem('__r') === '1'));
    await p.evaluate(d => { document.body.classList.toggle('dark-theme', d); document.documentElement.setAttribute('data-theme', d ? 'dark' : 'light'); }, dark);
    await p.evaluate(() => (document.querySelector('[data-c1="menu"]') || { click() {} }).click()); await p.waitForTimeout(300);
    await p.evaluate(() => (document.querySelector('[data-c1="apps"]') || { click() {} }).click()); await p.waitForTimeout(500);
    t(tag + ' menu: Apps opens the real apps sheet', await p.evaluate(() => { const e = document.getElementById('etel-apps-bg'); return !!e && getComputedStyle(e).display !== 'none'; }));
    await p.evaluate(() => { const x = document.getElementById('etel-apps-x'); if (x) x.click(); });
    t(tag + ' menu: Help is the real help link', await p.evaluate(() => { const a = document.querySelector('[data-c1="help"]'); const h = document.getElementById('etel-help-fab'); return !!a && !!h && !!h.getAttribute('href'); }));
    await p.evaluate(() => (document.querySelector('[data-c1="menu"]') || { click() {} }).click()); await p.waitForTimeout(300);
    await p.evaluate(() => (document.querySelector('#c1-menu [data-act="customerToggleTheme"]') || { click() {} }).click()); await p.waitForTimeout(200);
    t(tag + ' menu: the light / dark row works', await p.evaluate(d => document.body.classList.contains('dark-theme') !== d, dark));
    await p.evaluate(() => (document.querySelector('#c1-menu [data-c1="close"]') || { click() {} }).click());
    t(tag + ' menu: it closes', await p.evaluate(() => { const m = document.getElementById('c1-menu'); return !!m && m.hidden; }));
    // cart still opens from the header
    await p.evaluate(() => { try { cart.push({ id: 1, item_id: 1, name: 'Burger', price: 500, quantity: 1, extras: [], xkey: '' }); } catch (e) {} (document.querySelector('.app-header [data-act="toggleCart"]') || { click() {} }).click(); }); await p.waitForTimeout(800);
    t(tag + ' header: the cart button opens the cart', await p.evaluate(() => getComputedStyle(document.getElementById('cart-overlay')).display !== 'none'));
    t(tag + ': no page errors', p.__errs.length === 0, p.__errs.join('|')); await p.context().close();
  }
  { // no order, no saved address: no strip, the address line falls back to the city
    const p = await open(b, PAGE, { lang: 'en', dark: false, active: false, addr: false });
    const s = await rect(p, '#home-order-tracker'); t('no active order: no strip is shown', !s || !s.vis, JSON.stringify(s));
    const a = await p.evaluate(() => (document.getElementById('c1-addr') || {}).textContent || ''); t('no saved address: the line shows the city', /Hawassa/.test(a), a);
    await p.context().close(); }
  await b.close(); srv.close();
  console.log(fails.length ? 'FAILED:\n' + fails.join('\n') : 'ok'); console.log('PASSED: ' + pass + ' FAILED: ' + fails.length); process.exit(fails.length ? 1 : 0);
})();
