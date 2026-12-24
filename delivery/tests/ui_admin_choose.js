// Which admin?: delivery/login.html in a real browser (Playwright, run by hand; NOT in CI).
// Real page and real files from a local server, fake API. Which admin? (admin-choose.html, js/admin-choose.js) and the ?sso=auto start in the other admin systems. Real pages and files, fake API.
// wrong password with tries left, too many tries with the wait time, no internet (calm note, typed phone stays), another server error.
//   SHOTS=/some/dir NODE_PATH=/opt/node22/lib/node_modules node delivery/tests/ui_admin_choose.js
const { chromium } = require('playwright'); const http = require('http'); const fs = require('fs'); const path = require('path');
let pass = 0; const fails = []; const t = (n, c, x) => { if (c) pass++; else fails.push(n + (x ? ' -> ' + x : '')); };
const ROOT = path.join(__dirname, '..', '..'); const SHOTS = process.env.SHOTS || ''; if (SHOTS) fs.mkdirSync(SHOTS, { recursive: true });
const MIME = { '.html': 'text/html', '.js': 'application/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp', '.woff2': 'font/woff2' };
const srv = http.createServer((q, r) => { const u = decodeURIComponent(q.url.split('?')[0]).replace(/\.\./g, ''); fs.readFile(path.join(ROOT, u), (e, d) => { if (e) { r.statusCode = 404; r.end(); } else { r.setHeader('Content-Type', MIME[path.extname(u)] || 'application/octet-stream'); r.end(d); } }); });

const contrast = sel => {
  const parse = s => { const m = s.match(/[\d.]+/g) || []; return { r: +m[0] || 0, g: +m[1] || 0, b: +m[2] || 0, a: m.length > 3 ? +m[3] : 1 }; };
  const over = (top, bot) => ({ r: top.r * top.a + bot.r * (1 - top.a), g: top.g * top.a + bot.g * (1 - top.a), b: top.b * top.a + bot.b * (1 - top.a), a: 1 });
  const lum = c => { const f = v => { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); }; return 0.2126 * f(c.r) + 0.7152 * f(c.g) + 0.0722 * f(c.b); };
  const el = document.querySelector(sel); if (!el) return { missing: true, ratio: 0 };
  const layers = []; for (let e = el; e; e = e.parentElement) { const c = parse(getComputedStyle(e).backgroundColor); if (c.a > 0) layers.push(c); if (c.a >= 0.999) break; }
  let bg = { r: 255, g: 255, b: 255, a: 1 }; for (let i = layers.length - 1; i >= 0; i--) bg = over(layers[i], bg);
  const fg = over(parse(getComputedStyle(el).color), bg); const L1 = lum(fg), L2 = lum(bg);
  return { ratio: Math.round((Math.max(L1, L2) + 0.05) / (Math.min(L1, L2) + 0.05) * 10) / 10 };
};
const info = sel => { const e = document.querySelector(sel); if (!e) return { missing: true, vis: false, h: 0, w: 0, fs: 0, text: '', bg: '', color: '', border: '' }; const r = e.getBoundingClientRect(), cs = getComputedStyle(e); return { w: r.width, h: r.height, y: r.top, fs: parseFloat(cs.fontSize), vis: r.width > 0 && r.height > 0 && cs.visibility !== 'hidden' && cs.display !== 'none', text: (e.textContent || '').replace(/\s+/g, ' ').trim(), bg: cs.backgroundColor, color: cs.color, border: cs.borderTopColor, hasSvg: !!e.querySelector('svg') }; };


(async () => {
  await new Promise(res => srv.listen(0, '127.0.0.1', res)); const HOST = 'http://127.0.0.1:' + srv.address().port; const b = await chromium.launch();
  const USER = (extra) => Object.assign({ id: 7, role: 'admin', name: 'Owner' }, extra || {});
  async function open(o) {
    const ctx = await b.newContext({ viewport: { width: o.vw || 390, height: 900 }, serviceWorkers: 'block', colorScheme: o.scheme || 'light', locale: 'en-US' });
    ctx.setDefaultTimeout(4000); const p = await ctx.newPage(); const errs = []; const hops = []; p.on('pageerror', e => errs.push(e.message));
    await p.route(/maps\.googleapis|cdnjs|jsdelivr|fonts\.g/, r => r.abort());
    await p.route(/\.php/, r => { let body = {}; try { body = JSON.parse(r.request().postData() || '{}'); } catch (e) {} const fn = (o.api || {})[body.action]; r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(fn ? fn(body) : { success: false, message: 'x' }) }); });
    // every move away from the page is caught here (the other admins are other sites)
    await p.route(/^https?:\/\/(?!127\.0\.0\.1)/, r => { hops.push(r.request().url()); r.fulfill({ contentType: 'text/html', body: '<html><body>other</body></html>' }); });
    await p.route(/\/delivery\/admin\.html/, r => { hops.push(r.request().url().replace(/^https?:\/\/[^/]+/, '')); r.fulfill({ contentType: 'text/html', body: '<html><body>admin</body></html>' }); });
    await p.addInitScript(([user, tok, ls]) => { try { if (sessionStorage.getItem('seeded')) return; sessionStorage.setItem('seeded', '1'); if (user) { localStorage.setItem('etel_token', tok || 'tok'); localStorage.setItem('etel_user', JSON.stringify(user)); } Object.keys(ls || {}).forEach(k => localStorage.setItem(k, ls[k])); } catch (e) {} }, [o.user === undefined ? USER() : o.user, 'tok', o.ls || {}]);
    await p.goto(HOST + (o.url || '/delivery/admin-choose.html'), { waitUntil: 'load' }); await p.waitForTimeout(900);
    return { ctx, p, errs, hops };
  }
  const vis = (p, sel) => p.evaluate(s => { const e = document.querySelector(s); if (!e) return false; const r = e.getBoundingClientRect(); return r.width > 0 && r.height > 0 && getComputedStyle(e).display !== 'none'; }, sel);
  const path_ = p => p.evaluate(() => location.pathname.replace(/^.*\/delivery\//, '') + location.search);

  // ======== the screen ========
  for (const [scheme, vw] of [['light', 390], ['dark', 390], ['light', 320]]) {
    const tag = 'which admin ' + vw + 'px ' + scheme + ': ';
    const { ctx, p, errs } = await open({ scheme, vw });
    t(tag + 'the screen is shown for a full admin', await vis(p, '#si-apps-list'));
    t(tag + 'the title ends with ONE gold word', await p.evaluate(() => { const g = document.querySelector('.del-auth-title .si-gold'); return !!g && getComputedStyle(g).color === 'rgb(246, 194, 43)' && /Which/.test(document.getElementById('del-card-title').textContent); }));
    const keys = await p.$$eval('.si-app', a => a.map(x => x.dataset.key)); t(tag + 'four admins: Delivery and Ride, Market, Gas, Etel Pay', JSON.stringify(keys) === JSON.stringify(['delivery', 'market', 'gas', 'pay']), JSON.stringify(keys));
    t(tag + 'Delivery is ticked first and the button says Open Delivery and Ride admin', await p.evaluate(() => document.querySelector('.si-app.on').dataset.key === 'delivery' && /Open Delivery and Ride admin/.test(document.getElementById('si-apps-go').textContent)));
    t(tag + 'the EtelID note is hidden for Delivery (already signed in)', !(await vis(p, '#si-handoff-note')));
    await p.click('.si-app[data-key=market]');
    t(tag + 'tapping Market moves the tick, changes the button and shows the EtelID note', await p.evaluate(() => document.querySelector('.si-app.on').dataset.key === 'market' && document.querySelectorAll('.si-app.on').length === 1 && /Open Market admin/.test(document.getElementById('si-apps-go').textContent) && !document.getElementById('si-handoff-note').hidden));
    t(tag + 'every row is at least 44px, text 13px or more, ONE gold button, no gradient, no floating button', await p.evaluate(() => { const g = Array.from(document.querySelectorAll('.si-sheet button, .si-sheet a')).filter(e => { const m = getComputedStyle(e).backgroundColor.match(/\d+/g).map(Number); return m[0] === 246 && m[1] === 194 && m[2] === 43; }); const all = Array.from(document.querySelectorAll('body *')).filter(e => e.getBoundingClientRect().width > 0); return Array.from(document.querySelectorAll('.si-app')).every(e => e.getBoundingClientRect().height >= 44) && g.length === 1 && g[0].id === 'si-apps-go' && all.filter(e => Array.from(e.childNodes).some(n => n.nodeType === 3 && n.textContent.trim()) && !e.closest('svg, script')).every(e => parseFloat(getComputedStyle(e).fontSize) >= 13) && !all.some(e => /gradient/.test(getComputedStyle(e).backgroundImage) || getComputedStyle(e).position === 'fixed'); }));
    t(tag + 'no sideways scroll', await p.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1));
    for (const [sel, name] of [['.del-auth-subtitle', 'subtitle'], ['.si-app-tx b', 'admin name'], ['.si-app-tx span', 'admin note'], ['.si-remember span', 'remember line'], ['#si-handoff-note', 'EtelID note'], ['#si-signout', 'sign out link'], ['#si-secure span', 'trust text']]) { const c = await p.evaluate(contrast, sel); t(tag + name + ' is AA readable (' + c.ratio + ')', c.ratio >= 4.5, sel); }
    if (vw === 390) await p.screenshot({ path: path.join(SHOTS || '/tmp', 'which-admin-' + scheme + '.png'), fullPage: true });
    t(tag + 'no page error', errs.length === 0, errs.join('|')); await ctx.close();
  }

  // ======== going on ========
  { const { ctx, p, hops } = await open({});
    await p.click('#si-apps-go'); await p.waitForTimeout(900);
    t('Open Delivery admin: it goes to admin.html with the rides landing (a full admin with no staff role)', hops.some(h => /\/delivery\/admin\.html\?landing=rides/.test(h)), JSON.stringify(hops));
    t('Remember is off by default: nothing is saved', await p.evaluate(() => !localStorage.getItem('etel_admin_choice'))); await ctx.close(); }
  for (const [key, url] of [['market', 'https://shop.etel.et/admin.html?sso=auto'], ['gas', 'https://gas.etel.et/admin/?sso=auto'], ['pay', 'https://pay.etel.et/wallet/login.html?sso=auto']]) {
    const { ctx, p, hops } = await open({});
    await p.click('.si-app[data-key=' + key + ']'); await p.check('#si-remember'); await p.click('#si-apps-go'); await p.waitForTimeout(900);
    t(key + ': Open goes to the fixed address ' + url, hops.length === 1 && hops[0] === url, JSON.stringify(hops));
    const st = await ctx.storageState(); const ent = ((st.origins.find(o => o.origin === HOST) || {}).localStorage || []).find(x => x.name === 'etel_admin_choice'); const c = ent ? JSON.parse(ent.value) : null;
    t(key + ': Remember my choice is saved for this account', !!c && c.key === key && String(c.uid) === '7', JSON.stringify(c)); await ctx.close(); }
  // remembered: the sign-in goes straight there; ?choose=1 asks again; another account's choice is ignored; a made-up key is ignored
  { const { ctx, p } = await open({ url: '/delivery/admin-login.html?which=1', user: null, ls: { etel_admin_choice: JSON.stringify({ uid: 7, key: 'gas' }) }, api: { admin_etelid_login: () => ({ success: true, data: { token: 't', user: USER() } }) } });
    const r = await p.evaluate(() => [EtelAdminChoose.next({ id: 7, role: 'admin' }), EtelAdminChoose.next({ id: 8, role: 'admin' }), EtelAdminChoose.next({ id: 7, role: 'admin', staff_role: 'finance' })]);
    t('remembered Gas: next() goes straight to Gas for this account', r[0] === 'https://gas.etel.et/admin/?sso=auto', r[0]);
    t('another account sees the screen', r[1] === 'admin-choose.html', r[1]);
    t('a staff role never sees the screen: its own panel', r[2] === 'admin.html?landing=pricing', r[2]);
    const r2 = await p.evaluate(() => [EtelAdminChoose.next({ id: 1, role: 'admin', staff_role: 'admin' }), EtelAdminChoose.next({ id: 1, role: 'admin', staff_role: 'Admin' }), EtelAdminChoose.next({ id: 5, role: 'admin', staff_role: 'General Manager' })]);
    t('the owner account (staff role "admin") is a FULL admin: it remembers Gas like any full admin', r2[0] === 'admin-choose.html' || r2[0].indexOf('gas.etel.et') > 0, r2[0]);
    t('the role "Admin" in any letter case is a full admin too', r2[1] === r2[0], r2[1]);
    t('a real staff role such as General Manager still skips the screen', r2[2].indexOf('admin.html?landing=') === 0, r2[2]); await ctx.close(); }
  { const { ctx, p } = await open({ url: '/delivery/admin-login.html?which=1&choose=1', user: null, ls: { etel_admin_choice: JSON.stringify({ uid: 7, key: 'gas' }) } });
    t('?choose=1 asks again even when remembered', await p.evaluate(() => EtelAdminChoose.next({ id: 7, role: 'admin' }) === 'admin-choose.html')); await ctx.close(); }
  { const { ctx, p } = await open({ url: '/delivery/admin-login.html?which=1', user: null, ls: { etel_admin_choice: JSON.stringify({ uid: 7, key: 'https://evil.example/' }) } });
    t('a made-up remembered address is ignored (only the four fixed keys count)', await p.evaluate(() => EtelAdminChoose.next({ id: 7, role: 'admin' }) === 'admin-choose.html')); await ctx.close(); }
  { const { ctx, p } = await open({ user: null }); t('not signed in: the screen sends you to the admin sign-in', (await path_(p)).indexOf('admin-login.html') === 0, await path_(p)); await ctx.close(); }
  { const { ctx, p } = await open({ user: { id: 3, role: 'customer' } }); t('a non-admin account is sent to the admin sign-in', (await path_(p)).indexOf('admin-login.html') === 0, await path_(p)); await ctx.close(); }
  { const { ctx, p, hops } = await open({ user: USER({ staff_role: 'manager' }) }); await p.waitForTimeout(600);
    t('a staff role opening the screen goes straight to its own panel', hops.some(h => /admin\.html\?landing=dashboard/.test(h)), JSON.stringify(hops)); await ctx.close(); }
  { const { ctx, p } = await open({}); await p.click('#si-signout'); await p.waitForTimeout(600);
    t('Not you? Sign out clears the sign-in and opens the admin sign-in', (await path_(p)).indexOf('admin-login.html') === 0 && await p.evaluate(() => !localStorage.getItem('etel_token'))); await ctx.close(); }

  // ======== the sign-in page sends a full admin here (on admin.etel.et, or with ?which=1) ========
  const LOGIN = { admin_etelid_login: () => ({ success: true, data: { token: 't', user: USER() } }) };
  { const { ctx, p } = await open({ url: '/delivery/admin-login.html?which=1', user: null, api: LOGIN });
    await p.fill('#inp-phone', '911000001'); await p.fill('#inp-pw', 'right-pass'); await p.click('#del-etelid-btn'); await p.waitForTimeout(1500);
    t('admin sign-in with ?which=1: a full admin lands on Which admin?', (await path_(p)).indexOf('admin-choose.html') === 0, await path_(p)); await ctx.close(); }
  { const { ctx, p, hops } = await open({ url: '/delivery/admin-login.html', user: null, api: LOGIN });
    await p.fill('#inp-phone', '911000001'); await p.fill('#inp-pw', 'right-pass'); await p.click('#del-etelid-btn'); await p.waitForTimeout(1500);
    t('the same sign-in on another name (no ?which=1): straight into Delivery Admin, rides landing, as before', hops.some(h => /admin\.html\?landing=rides/.test(h)), JSON.stringify(hops)); await ctx.close(); }
  { const { ctx, p, hops } = await open({ url: '/delivery/admin-login.html?which=1', user: null, api: { admin_etelid_login: () => ({ success: true, data: { token: 't', user: USER({ staff_role: 'finance' }) } }) } });
    await p.fill('#inp-phone', '911000001'); await p.fill('#inp-pw', 'right-pass'); await p.click('#del-etelid-btn'); await p.waitForTimeout(1500);
    t('a finance staff sign-in with ?which=1 still goes straight to pricing', hops.some(h => /admin\.html\?landing=pricing/.test(h)), JSON.stringify(hops)); await ctx.close(); }
  { const { ctx, p } = await open({ url: '/delivery/admin-login.html?which=1', user: USER() }); await p.waitForTimeout(500);
    t('already signed in on the sign-in page with ?which=1: goes to Which admin?', (await path_(p)).indexOf('admin-choose.html') === 0, await path_(p)); await ctx.close(); }

  // ======== ?sso=auto in the other three admin systems ========
  const SSO = [['EtelGebeya/admin-sso.js', 'etelid-btn', 'app=gebeya', 'https://shop.etel.et/admin.html'], ['EtelMadeya/assets/js/admin-sso.js', 'etelidLoginForm', 'app=madeya-admin', 'https://gas.etel.et/admin/'], ['Etel.Pay/wallet/js/pay-sso.js', 'etelid-btn-hero', 'app=etelpay', 'https://pay.etel.et/wallet/login.html']];
  for (const [file, hook, app] of SSO) {
    const tag = file + ': ';
    for (const [q, expect] of [['?sso=auto', true], ['', false]]) {
      const ctx = await b.newContext({ serviceWorkers: 'block' }); const p = await ctx.newPage(); const hops = []; const errs = []; p.on('pageerror', e => errs.push(e.message));
      await p.route(/^https:\/\/id\.etel\.et/, r => { hops.push(r.request().url()); r.fulfill({ contentType: 'text/html', body: '<html><body>etelid</body></html>' }); });
      await p.route('**/sso-test.html**', r => r.fulfill({ contentType: 'text/html', body: '<html><body><div id="login-screen"></div><div id="app"></div><form id="etelidLoginForm"></form><button id="etelid-btn"></button><button id="etelid-btn-hero"></button><script>var API="/x";function loginErr(){}</script><script src="/' + (file.indexOf('Etel.Pay') === 0 ? file : file) + '"></script></body></html>' }));
      await p.goto(HOST + '/sso-test.html' + q, { waitUntil: 'load' }); await p.waitForTimeout(700);
      const u = hops[0] ? new URL(hops[0]) : null;
      if (expect) {
        t(tag + 'with ?sso=auto it starts the EtelID hand-off by itself', !!u && u.searchParams.get('app') === app.split('=')[1], JSON.stringify(hops));
        t(tag + 'the state is a random 16-64 character value and the return address is this page without the query', !!u && /^[A-Za-z0-9_-]{16,64}$/.test(u.searchParams.get('state') || '') && u.searchParams.get('return') === HOST + '/sso-test.html', hops[0]);
        await p.goto(HOST + '/sso-test.html?sso=auto', { waitUntil: 'load' }); await p.waitForTimeout(500);
        t(tag + 'a second visit within a minute does not start again (no loop if EtelID refuses)', hops.length === 1, JSON.stringify(hops));
      } else t(tag + 'without ?sso=auto nothing starts by itself', hops.length === 0, JSON.stringify(hops));
      t(tag + 'no page error', errs.length === 0, errs.join('|')); await ctx.close();
    }
  }
  await b.close(); srv.close();
  console.log('passed', pass, 'failed', fails.length); fails.slice(0, 50).forEach(f => console.log('  FAIL ' + f)); process.exit(fails.length ? 1 : 0);
})();
