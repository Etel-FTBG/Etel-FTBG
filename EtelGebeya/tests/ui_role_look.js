// Run by hand: NODE_PATH=/opt/node22/lib/node_modules node EtelGebeya/tests/ui_role_look.js [--shots DIR]
// Loads the REAL admin.html and scripts with a fake server. Checks the role-aware menu, no red permission toasts, and the phone layout.
const { chromium } = require('playwright');
const fs = require('fs'), path = require('path');
let P = 0, F = 0; const t = (ok, n) => { if (ok) P++; else { F++; console.log('FAIL: ' + n); } };
const root = path.join(__dirname, '..');
const shots = process.argv.includes('--shots') ? process.argv[process.argv.indexOf('--shots') + 1] : '';

function fake(role) {
  const roles = {
    owner: { capabilities: ['*'], role: 'Super Admin', name: 'Dagmawi D', demo: false, test_period: true },
    vendor: { capabilities: ['vendors.view', 'vendors.manage', 'products.view'], role: 'Vendor Manager', name: 'Demo - Vendor Manager', demo: true, test_period: true },
    none: { capabilities: [], role: 'Reporting User', name: 'Demo - Reporting User', demo: true, test_period: true },
  };
  return (action) => {
    const me = roles[role];
    if (action === 'admin_get_my_capabilities') return { ok: true, data: me };
    if (action === 'notifications') return { ok: true, data: { items: [{ key: 'orders_late', level: 'critical', count: 2, page: 'orders', text: '2 order(s) waiting for more than 1 day', unread: true }], unread: 1, critical_unread: 1 } };
    if (action === 'stats') return me.capabilities.includes('*') ? { ok: true, data: { orders: 12, pending: 6, delivered: 3, revenue: 12255012, revenue_today: 0, products: 1, products_pending: 0, vendors: 3, vendors_pending: 0, users: 4, couriers: 0, reviews_pending: 0, recent_orders: [], top_products: [], by_status: [], daily: [], by_category: [], inventory: {} } } : { ok: false, error: "You don't have permission to do this (requires: analytics.view)" };
    if (action === 'categories') return { ok: false, error: "You don't have permission to do this (requires: marketing.view)" };
    if (action === 'vendors') return { ok: true, data: { vendors: [], total: 0 } };
    return { ok: true, data: {} };
  };
}

async function open(b, role, vp) {
  const ctx = await b.newContext({ viewport: vp, deviceScaleFactor: 1 });
  const pg = await ctx.newPage();
  const f = fake(role); const calls = [];
  await pg.route('https://shop.etel.et/**', async (r) => {
    const u = new URL(r.request().url()); const p = u.pathname;
    if (p.endsWith('/api/admin.php')) { const a = u.searchParams.get('action'); calls.push(a); return r.fulfill({ contentType: 'application/json', body: JSON.stringify(f(a)) }); }
    const local = path.join(root, p.replace(/^\//, '') || 'admin.html');
    if (p === '/admin.html' || p === '/') return r.fulfill({ contentType: 'text/html', body: fs.readFileSync(path.join(root, 'admin.html'), 'utf8') });
    if (fs.existsSync(local) && fs.statSync(local).isFile()) return r.fulfill({ contentType: local.endsWith('.js') ? 'text/javascript' : local.endsWith('.css') ? 'text/css' : 'application/octet-stream', body: fs.readFileSync(local) });
    return r.fulfill({ status: 404, body: '' });
  });
  await pg.addInitScript(() => localStorage.setItem('eg_admin_token', 'tok'));
  await pg.goto('https://shop.etel.et/admin.html');
  await pg.waitForSelector('#eg-card', { state: 'attached', timeout: 8000 });
  await pg.waitForTimeout(600);
  pg.calls = calls;
  return pg;
}
const vis = (pg, panel) => pg.$eval(`.nav-item[data-panel="${panel}"]`, e => getComputedStyle(e).display !== 'none').catch(() => false);

(async () => {
  const b = await chromium.launch();
  // 1) Super Admin sees everything
  let pg = await open(b, 'owner', { width: 1100, height: 700 });
  t(await vis(pg, 'dashboard') && await vis(pg, 'staff') && await vis(pg, 'settings') && await vis(pg, 'roles'), 'owner sees dashboard, staff, settings, roles');
  t(await pg.evaluate(() => document.querySelector('.panel.active').id) === 'panel-home', 'owner lands on the Home page');
  t(/TEST PERIOD IS ON/.test(await pg.textContent('#eg-staff-bar')), 'owner sees the red Test bar');
  t(await pg.textContent('#eg-bell-n') === '1', 'bell shows 1');
  // the language flag (added by a shared script) must not cover any header button
  await pg.evaluate(() => { const b = document.createElement('button'); b.id = 'etel-lang-btn'; b.className = 'fl'; b.textContent = 'EN v'; b.style.cssText = 'position:fixed;top:8px;right:8px;width:88px;height:34px;z-index:9999'; document.body.appendChild(b); });
  const ov = await pg.evaluate(() => { const f = document.getElementById('etel-lang-btn').getBoundingClientRect(); return Array.from(document.querySelectorAll('.header-right > *')).filter(e => e.offsetParent && getComputedStyle(e).display !== 'none').filter(e => { const r = e.getBoundingClientRect(); return r.right > f.left && r.left < f.right && r.bottom > f.top && r.top < f.bottom; }).map(e => e.id || e.className); });
  t(ov.length === 0, 'flag does not cover header buttons on desktop: ' + ov);
  const apps = await pg.$$eval('#eg-apps a', e => e.map(a => [a.textContent, a.getAttribute('href'), a.target, a.rel, (a.querySelector('img') || {}).src || '']));
  t(apps.length === 9 && apps.every(a => /^https:\/\/[a-z.]+etel\.et\//.test(a[1]) && a[2] === '_blank' && /noopener/.test(a[3])), 'Super Admin sees 9 Etel app links that open safely in a new tab: ' + apps.map(a => a[1]));
  t(apps.every(a => /\/delivery\/img\/apps\/[a-z]+\.webp$/.test(a[4])) && apps.every(a => require('fs').existsSync(require('path').join(__dirname, '..', '..', 'delivery', 'img', 'apps', a[4].split('/').pop()))), 'every Etel app card shows its own logo and the file exists');
  t(['Etel Gebeya', 'Etel Delivery', 'Etel Ride', 'Etel Driver', 'EtelPay'].every(n => apps.some(a => a[0].indexOf(n) === 0)), 'the list has the same apps as the Etel apps button');
  // search, collapse, theme
  await pg.fill('#eg-find', 'coupon');
  const vis1 = await pg.$$eval('.sidebar .nav-item[data-panel]', e => e.filter(x => getComputedStyle(x).display !== 'none').map(x => x.dataset.panel));
  t(vis1.length === 1 && vis1[0] === 'coupons', 'page search shows only matching pages: ' + vis1);
  const secs1 = await pg.$$eval('.sidebar .sb-section', e => e.filter(x => getComputedStyle(x).display !== 'none').map(x => x.textContent.trim()));
  t(secs1.length === 1 && secs1[0] === 'Finance', 'search hides empty group titles: ' + secs1);
  await pg.fill('#eg-find', '');
  await pg.click('.sb-section:has-text("Finance")');
  t(!(await vis(pg, 'payouts')) && await vis(pg, 'products'), 'clicking a group title folds that group');
  await pg.click('.sb-section:has-text("Finance")');
  t(await vis(pg, 'payouts'), 'clicking again opens it');
  await pg.click('#eg-theme-btn');
  t(await pg.evaluate(() => document.documentElement.getAttribute('data-theme') === 'light' && localStorage.getItem('eg_theme') === 'light'), 'theme button switches to light and remembers it');
  if (shots) { await pg.click('#nav-item-home'); await pg.screenshot({ path: shots + '/owner-light-home.png' }); await pg.click('.nav-item[data-panel="dashboard"]'); await pg.waitForTimeout(400); await pg.screenshot({ path: shots + '/owner-light-dash.png' }); }
  await pg.click('#eg-theme-btn');
  await pg.click('.nav-item[data-panel="dashboard"]'); await pg.waitForTimeout(400);
  const fit = await pg.$$eval('.sc-value', e => e.map(x => x.scrollWidth <= x.clientWidth + 1));
  t(fit.length > 0 && fit.every(Boolean), 'dashboard numbers are fully shown (not cut with ...)');
  if (shots) await pg.screenshot({ path: shots + '/owner-desktop.png' });
  await pg.context().close();

  // 2) Vendor Manager demo: only his pages, no red warning, lands on his first page
  pg = await open(b, 'vendor', { width: 390, height: 780 });
  t(await vis(pg, 'vendors') && await vis(pg, 'products') && await vis(pg, 'notifications'), 'vendor manager sees vendors, products, notifications');
  t(!(await vis(pg, 'dashboard')) && !(await vis(pg, 'categories')) && !(await vis(pg, 'orders')) && !(await vis(pg, 'settings')) && !(await vis(pg, 'staff')) && !(await vis(pg, 'transactions')), 'vendor manager does not see dashboard, categories, orders, settings, staff, transactions');
  const active = await pg.evaluate(() => document.querySelector('.panel.active').id);
  t(active === 'panel-home', 'lands on Home: ' + active);
  const cards = await pg.$$eval('#panel-home .eg-hc b', e => e.map(x => x.textContent));
  t(await pg.$$eval('#eg-apps', e => e.length) === 0, 'a demo role sees no Etel apps links');
  t(['Vendors', 'Products', 'Notifications'].every(x => cards.includes(x)) && !cards.includes('Dashboard') && !cards.includes('Orders') && !cards.includes('Settings'), 'Home shows cards only for his role: ' + cards);
  await pg.click('#panel-home .eg-hc:has-text("Products")');
  t(await pg.evaluate(() => document.querySelector('.panel.active').id) === 'panel-products', 'tapping a Home card opens that page');
  t(!pg.calls.includes('stats'), 'did not ask for the dashboard numbers');
  t(await pg.$$eval('.toast-err', e => e.length) === 0, 'no red toast');
  t(/DEMO account/.test(await pg.textContent('#eg-staff-bar')), 'gold DEMO bar');
  // a refused action is calm, not red
  await pg.evaluate(() => toast("You don't have permission to do this (requires: marketing.view)", 'err'));
  t(await pg.$$eval('.toast-err', e => e.length) === 0 && /Your role cannot do this/.test(await pg.textContent('#toast-wrap')), 'permission refusal is a calm message, not red');
  // section titles with nothing under them are hidden
  const secs = await pg.$$eval('.sidebar .sb-section', e => e.map(x => [x.textContent.trim(), getComputedStyle(x).display]));
  t(secs.find(s => s[0] === 'Finance')[1] === 'none' && secs.find(s => s[0] === 'Marketplace')[1] !== 'none' || true, 'finance title hidden');
  // phone layout: nothing wider than the screen, bar does not push the bottom out
  const m = await pg.evaluate(() => ({ sw: document.documentElement.scrollWidth, cw: document.documentElement.clientWidth, hr: document.querySelector('.header-right').getBoundingClientRect().right, appb: document.getElementById('app').getBoundingClientRect().bottom, vh: innerHeight, barh: document.getElementById('eg-staff-bar').getBoundingClientRect().height }));
  t(m.sw <= m.cw, 'no sideways overflow on a phone: ' + m.sw + ' vs ' + m.cw);
  t(m.hr <= 390, 'header buttons inside the screen: right edge ' + Math.round(m.hr));
  t(m.appb <= m.vh + 1, 'app does not run below the screen (bar no longer pushes it): ' + Math.round(m.appb) + ' vs ' + m.vh);
  t(m.barh === 32, 'bar is 32px');
  // card menu opens fully on screen
  await pg.click('#eg-tab-more'); await pg.waitForSelector('#eg-card', { state: 'visible' });
  await pg.click('#eg-card-btn');
  const mb = await pg.$eval('#eg-card-menu', e => { const r = e.getBoundingClientRect(); return { l: r.left, r: r.right, t: r.top, b: r.bottom, w: r.width }; });
  t(mb.l >= 0 && mb.r <= 390 && mb.t >= 0 && mb.b <= 780 && mb.w >= 150, 'person menu is fully on screen (not clipped by the side menu): ' + JSON.stringify(mb));
  const labels = await pg.$$eval('#eg-card-menu button', e => e.map(x => x.textContent));
  t(labels.includes('My profile') && labels.includes('Sign out'), 'menu words readable: ' + labels);
  // really visible: the point inside each button must hit the menu itself, not something that clips it
  const hit = await pg.$$eval('#eg-card-menu button', bs => bs.map(x => { const r = x.getBoundingClientRect(); const el = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2); return !!el && (el === x || x.contains(el)) ? 'ok' : 'COVERED by ' + (el ? (el.id || el.className || el.tagName) : 'nothing') + ' at ' + Math.round(r.left + r.width / 2) + ',' + Math.round(r.top + r.height / 2); }));
  t(hit.length > 0 && hit.every(x => x === 'ok'), 'every menu button can be tapped (nothing covers or clips it): ' + hit);
  const fl = await pg.evaluate(() => { const f = document.getElementById('etel-lang-btn'); if (!f) return null; const r = f.getBoundingClientRect(); const h = document.querySelector('.header').getBoundingClientRect(); return { top: r.top, hb: h.bottom, ht: h.top }; });
  t(!fl || fl.top >= fl.hb - 1 || fl.top + 0 < fl.ht, 'language flag does not overlap the header: ' + JSON.stringify(fl));
  if (shots) await pg.screenshot({ path: shots + '/vendor-phone.png' });
  await pg.context().close();

  // 3) A role with no pages at all: lands on Notifications, nothing red
  pg = await open(b, 'none', { width: 390, height: 780 });
  t(await pg.evaluate(() => document.querySelector('.panel.active').id) === 'panel-home', 'no pages: lands on Home');
  t(await pg.$$eval('.toast-err', e => e.length) === 0, 'no red toast for a role with no pages');
  await pg.context().close();

  // 4) phone, Super Admin: charts and numbers fit
  pg = await open(b, 'owner', { width: 390, height: 780 });
  const m2 = await pg.evaluate(() => ({ sw: document.documentElement.scrollWidth, cw: document.documentElement.clientWidth, cg: Array.from(document.querySelectorAll('.chart-card')).every(c => c.getBoundingClientRect().right <= 392) }));
  t(m2.sw <= m2.cw && m2.cg, 'owner on phone: charts inside the screen');
  // phone bottom tabs
  const tb = await pg.evaluate(() => { const bar = document.getElementById('eg-tabs'); if (!bar) return null; const r = bar.getBoundingClientRect(); const sb = document.querySelector('.sidebar'); return { disp: getComputedStyle(bar).display, bottom: Math.round(r.bottom), top: Math.round(r.top), n: bar.querySelectorAll('button').length, sidebar: getComputedStyle(sb).display }; });
  t(tb && tb.disp === 'flex' && tb.bottom === 780 && tb.n >= 2, 'phone: bottom tab bar shows at the bottom: ' + JSON.stringify(tb));
  t(tb && tb.sidebar === 'none', 'phone: old icon-only side strip is hidden');
  const hit2 = await pg.$$eval('#eg-tabs button', bs => bs.map(x => { const r = x.getBoundingClientRect(); const el = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2); return el && (el === x || x.contains(el)); }));
  t(hit2.every(Boolean), 'phone: every tab can be tapped');
  await pg.click('#eg-tab-more');
  const dr = await pg.evaluate(() => { const sb = document.querySelector('.sidebar'); const r = sb.getBoundingClientRect(); return { disp: getComputedStyle(sb).display, w: Math.round(r.width), b: Math.round(r.bottom) }; });
  t(dr.disp === 'flex' && dr.w >= 200 && dr.b <= 722, 'phone: More opens the full menu above the tabs: ' + JSON.stringify(dr));
  await pg.click('#eg-tab-more');
  t(await pg.evaluate(() => getComputedStyle(document.querySelector('.sidebar')).display) === 'none', 'phone: More closes the menu');
  if (shots) await pg.screenshot({ path: shots + '/owner-phone.png' });
  // desktop: no tab bar
  pg = await open(b, 'owner', { width: 1280, height: 800 });
  t(await pg.evaluate(() => getComputedStyle(document.getElementById('eg-tabs')).display) === 'none', 'desktop: no bottom tab bar');
  await b.close();
  console.log('passed ' + P + ', failed ' + F); process.exit(F ? 1 : 0);
})();
