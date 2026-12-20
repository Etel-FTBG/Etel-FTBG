// Courier app K1 (the frame), the REAL courier pages with a mocked API. Needs Playwright (node). No PHP.
//   node delivery/tests/ui_courier_k1.js       ETEL_ROOT=/older/checkout node delivery/tests/ui_courier_k1.js   (fails on the old code)
// courier/index.html AND courier/courier-index.html, 360/390/430 wide, light and dark, English and Amharic (phone), plus 1200 wide:
//  1 header pills (status, city, language, menu) are inside the screen, do not overlap, 44px tall; 2 five tabs Jobs/Active/Money/History/Profile, 44px+, words follow the language
//  3 the only things that float are the header pills, the tab bar, the sheet, the menu and the offline strip (no refresh / help / chat / headset buttons, no footer)
//  4 each tab shows the right sheet; Profile opens the profile panel; 5 the menu opens, traps focus, Escape closes, and every row presses the real old button
//  6 offline strip; 7 Offline -> Online in the status pill; 8 tab and menu text contrast 4.5:1; 9 wide screens keep the old layout (no tab bar); 10 no page errors
const { chromium } = require('playwright'); const http = require('http'), fs = require('fs'), path = require('path');
let pass = 0; const fails = []; const t = (n, c, x) => { if (c) pass++; else fails.push(n + (x ? ' -> ' + x : '')); };
const ROOT = process.env.ETEL_ROOT || path.join(__dirname, '..', '..'); const D = fs.existsSync(path.join(ROOT, 'delivery')) ? ROOT : path.join(ROOT, '..');
const MIME = { '.html': 'text/html', '.js': 'application/javascript', '.css': 'text/css', '.json': 'application/json', '.png': 'image/png', '.svg': 'image/svg+xml', '.webp': 'image/webp' };
const srv = http.createServer((q, r) => { const p = path.join(D, decodeURIComponent(q.url.split('?')[0])); if (!p.startsWith(D) || !fs.existsSync(p) || fs.statSync(p).isDirectory()) { r.statusCode = 404; return r.end(); } r.setHeader('Content-Type', MIME[path.extname(p)] || 'application/octet-stream'); fs.createReadStream(p).pipe(r); });
const job = { id: 7, order_code: 'ETD-AAA111', status: 'pending', assignment_status: 'accepted', from_zone: 'Mehal Ketema', to_zone: 'University', recipient_name: 'Emu', recipient_phone: '09****', fare_total: 100, delivery_fee: 105, package_type: 'food', placed_at: '2026-11-24 10:00:00', payment_method: 'cash' };
const act = { id: 21, order_code: 'ETD-ACT001', status: 'assigned', from_zone: 'Mehal Ketema', to_zone: 'Addis Ketema', sg_business_name: 'Admin test shop', sg_lat: '7.05', sg_lng: '38.48', delivery_lat: '7.06', delivery_lng: '38.49', recipient_name: 'Emu', recipient_phone: '0936533606', recipient_address: 'Piassa, Hawassa', fare_total: 100, delivery_fee: 66, payment_method: 'cash' };
async function load(b, HOST, page, W, theme, lang) {
  const ctx = await b.newContext({ viewport: { width: W, height: 800 }, serviceWorkers: 'block', geolocation: { latitude: 7.04, longitude: 38.47 }, permissions: ['geolocation'] });
  await ctx.addInitScript(([lg, th]) => { localStorage.setItem('etel_lang', lg); localStorage.setItem('etel_token', 'T'); localStorage.setItem('etel_theme', th); localStorage.removeItem('etel_courier_map_hidden');
    localStorage.setItem('etel_user', JSON.stringify({ id: 9, name: 'Cou', phone: '0911000001', role: 'courier' })); }, [lang, theme]);
  const p = await ctx.newPage(); const errs = [], calls = [];
  const oe = p.evaluate.bind(p); p.evaluate = (...a) => oe(...a).catch(() => null);
  const oc = p.click.bind(p); p.click = (s, o) => oc(s, Object.assign({ timeout: 2500 }, o)).catch(() => {});   // a missing control is a failed check, not a crash
  p.on('pageerror', e => errs.push(e.message)); p.on('dialog', d => d.dismiss());
  await p.route(/cdnjs\.cloudflare\.com|cdn\.jsdelivr\.net|maps\.googleapis\.com|maps\.gstatic|fonts\.(googleapis|gstatic)\.com/, r => r.abort());
  await p.route(/boot\.php/, r => {
    let d = {}; try { d = JSON.parse(r.request().postData() || '{}'); } catch (e) {}
    const a = d.action || ((r.request().url().match(/action=([a-z_]+)/) || [])[1]); calls.push(a); let data = {};
    if (a === 'get_service_areas') data = { areas: [], enforced: false };
    else if (a === 'order_chat_inbox') data = { chats: [], unread_total: 0 };
    else if (a === 'courier_get_available_orders') data = { orders: [job] };
    else if (a === 'courier_get_profile') data = { courier: { id: 22, status: 'online', vehicle_type: 'moto', approval_status: 'approved', active: 1 }, profile: { id: 22, status: 'online', vehicle_type: 'moto', approval_status: 'approved', active: 1 } };
    else if (a === 'courier_get_my_orders') data = { orders: [act] };
    else if (a === 'courier_earnings_summary') data = { today: { earned: 420, deliveries: 5, goal: 1000 }, week: { earned: 900 }, streak_days: 4, goal: 1000 };
    else if (a === 'get_patch_info') data = { version: 'v15' };
    r.fulfill({ contentType: 'application/json', body: JSON.stringify({ success: true, data }) }); });
  await p.goto(HOST + '/delivery/courier/' + page, { waitUntil: 'load' }); await p.waitForTimeout(3800);
  await p.evaluate(th => { document.body.classList.toggle('etel-light', th === 'light'); document.body.classList.toggle('light-mode', th === 'light'); }, theme); await p.waitForTimeout(300);
  return { p, ctx, errs, calls };
}
const RECT = s => document.querySelector(s) && (() => { const e = document.querySelector(s), r = e.getBoundingClientRect(), cs = getComputedStyle(e); return { x: r.left, y: r.top, w: r.width, h: r.height, r: r.right, b: r.bottom, vis: r.width > 0 && r.height > 0 && cs.display !== 'none' && cs.visibility !== 'hidden' }; })();
const CONTRAST = (sels) => { const P = s => { const m = String(s).match(/rgba?\(([^)]+)\)/); const a = m[1].split(/[ ,\/]+/).filter(Boolean).map(Number); return { r: a[0], g: a[1], b: a[2], a: a.length > 3 ? a[3] : 1 }; };
  const L = c => { const f = v => { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); }; return 0.2126 * f(c.r) + 0.7152 * f(c.g) + 0.0722 * f(c.b); };
  const bgOf = el => { const st = []; for (let e = el; e; e = e.parentElement) { const c = P(getComputedStyle(e).backgroundColor); if (c.a > 0) { st.push(c); if (c.a >= 1) break; } } let base = { r: 255, g: 255, b: 255 }; for (let i = st.length - 1; i >= 0; i--) { const c = st[i]; base = { r: c.r * c.a + base.r * (1 - c.a), g: c.g * c.a + base.g * (1 - c.a), b: c.b * c.a + base.b * (1 - c.a) }; } return base; };
  return sels.map(s => { const e = document.querySelector(s); if (!e) return [s, 99]; const cs = getComputedStyle(e); const f = P(cs.webkitTextFillColor && cs.webkitTextFillColor.indexOf('rgb') === 0 ? cs.webkitTextFillColor : cs.color), g = bgOf(e); const x = L(f), y = L(g); return [s, (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05)]; }); };
(async () => {
  await new Promise(r => srv.listen(0, r)); const HOST = 'http://127.0.0.1:' + srv.address().port; const b = await chromium.launch();
  const F = (process.env.ONLY || '').split(':'); // ONLY=page:width:theme:lang to run one combination
  for (const page of ['index.html', 'courier-index.html']) {
    if (F[0] && F[0] !== page) continue;
    const src = fs.readFileSync(path.join(D, 'delivery/courier', page), 'utf8');
    t(page + ' loads courier-frame.css and courier-frame.js', /courier-frame\.css/.test(src) && /courier-frame\.js/.test(src));
    for (const W of [360, 390, 430]) for (const theme of ['light', 'dark']) for (const lang of ['en', 'am']) {
      if ((F[1] && +F[1] !== W) || (F[2] && F[2] !== theme) || (F[3] && F[3] !== lang)) continue;
      const tag = page + ' ' + W + '/' + theme + '/' + lang + ': ', am = lang === 'am';
      const r = await load(b, HOST, page, W, theme, lang); const p = r.p;
      t(tag + 'the frame is on (html[data-k1])', !!(await p.evaluate(() => document.documentElement.getAttribute('data-k1'))));
      // 1 header pills
      const pill = await p.evaluate(`(${RECT.toString()})('#k1-status')`) ; const chip = await p.evaluate(`(${RECT.toString()})('.header .eta-chip')`), lg = await p.evaluate(`(${RECT.toString()})('#etel-lang-btn')`), mn = await p.evaluate(`(${RECT.toString()})('#k1-menu-btn')`);
      t(tag + 'header: status, city, language and menu are all there', pill && pill.vis && chip && chip.vis && lg && lg.vis && mn && mn.vis, JSON.stringify([pill, chip, lg, mn]));
      if (pill && chip && lg && mn) {
        t(tag + 'header: all inside the screen and 44px tall', [pill, chip, lg, mn].every(x => x.x >= 0 && x.r <= W && x.h >= 43.5 && x.y >= 0), JSON.stringify([pill, chip, lg, mn].map(x => [Math.round(x.x), Math.round(x.r), Math.round(x.h)])));
        t(tag + 'header: no two pills overlap', pill.r <= chip.x + 1 && chip.r <= lg.x + 1 && lg.r <= mn.x + 1, JSON.stringify([pill.r, chip.x, chip.r, lg.x, lg.r, mn.x]));
      }
      t(tag + 'status pill says ' + (am ? 'the Amharic word for Offline' : 'Offline'), await p.evaluate(a => { const e = document.querySelector('#k1-status .k1-st'); return e && (a ? /[\u1200-\u137f]/.test(e.textContent) : /^Offline$/.test(e.textContent.trim())); }, am));
      // 2 tabs
      const tabs = (await p.evaluate(() => [...document.querySelectorAll('#k1-tabs button')].map(e => { const r = e.getBoundingClientRect(); return { t: e.textContent.trim(), h: r.height, w: r.width, cur: e.getAttribute('aria-current') }; }))) || [];
      t(tag + 'five tabs, each 44px or more high', tabs.length === 5 && tabs.every(x => x.h >= 44 && x.w >= 44), JSON.stringify(tabs));
      t(tag + 'tab words follow the language', am ? tabs.every(x => /[\u1200-\u137f]/.test(x.t)) : tabs.map(x => x.t).join() === 'Jobs,Active,Money,History,Profile', tabs.map(x => x.t).join());
      t(tag + 'Jobs is the current tab', tabs[0] && tabs[0].cur === 'page');
      const ct = (await p.evaluate(CONTRAST, ['#k1-tabs button[aria-current="page"] span', '#k1-tabs button:nth-child(2) span', '#k1-status .k1-st', '.header .eta-chip span', '#etel-lang-btn'])) || [];
      t(tag + 'contrast 4.5:1 on tabs and pills (' + ct.map(c => c[1].toFixed(1)).join(',') + ')', ct.every(c => c[1] >= 4.5), JSON.stringify(ct));
      // 3 nothing floats
      const fl = (await p.evaluate(() => [...document.querySelectorAll('body *')].filter(e => { const cs = getComputedStyle(e), r = e.getBoundingClientRect(); return cs.position === 'fixed' && cs.display !== 'none' && cs.visibility !== 'hidden' && r.width > 0 && r.height > 0 && !e.closest('svg'); }).map(e => (e.id || e.className || e.tagName).toString().slice(0, 30)))) || [];
      const ok = /^(k1-|etel-lang-btn|courier-map-container|map$|etel-master|profile-drop|order-qr|update-banner|header|k1-status)/;
      const bad = fl.filter(x => !ok.test(x) && !/^(header|sidebar|container)/.test(x));
      t(tag + 'nothing else floats (' + bad.join('|') + ')', bad.length === 0, bad.join('|'));
      const gone = (await p.evaluate(() => ['#etel-refresh-btn', '#etel-help-fab', '#eoc-fab', '#cf-footer', '.cmt-bar', '#ect-bar'].filter(s => { const e = document.querySelector(s); return e && getComputedStyle(e).display !== 'none'; }))) || ['?'];
      t(tag + 'refresh, help, chat, footer, map and earnings bars are hidden (' + gone.join('|') + ')', gone.length === 0);
      // 4 tabs
      const show = async n => { await p.click('#k1-tabs [data-k1t="' + n + '"]'); await p.waitForTimeout(500); return (await p.evaluate(() => { const v = s => { const e = document.querySelector(s); return !!e && e.getBoundingClientRect().height > 0 && getComputedStyle(e).display !== 'none'; }; return { jobs: v('#jobs'), active: v('#active'), history: v('#history'), earn: v('.sidebar .earn-card'), stmt: v('#cst-card'), cur: (document.querySelector('#k1-tabs [aria-current]') || { dataset: {} }).dataset.k1t }; })) || {}; };
      let s = await show('active'); t(tag + 'Active shows the active list only', s.active && !s.jobs && !s.history && !s.earn && s.cur === 'active', JSON.stringify(s));
      s = await show('history'); t(tag + 'History shows the history list only', s.history && !s.jobs && !s.active && !s.earn && s.cur === 'history', JSON.stringify(s));
      s = await show('money'); t(tag + 'Money shows earnings + weekly statement, no job list', s.earn && s.stmt && !s.jobs && !s.active && !s.history && s.cur === 'money', JSON.stringify(s));
      s = await show('jobs'); const hm = await p.evaluate(() => { const e = document.getElementById('k2-home'); return !!e && e.getBoundingClientRect().height > 0; }); t(tag + 'Jobs shows the job list (K2: or Home when offline)', (s.jobs || hm) && !s.stmt && s.cur === 'jobs', JSON.stringify(s));
      await p.click('#k1-tabs [data-k1t="profile"]'); await p.waitForTimeout(600);
      t(tag + 'Profile opens the profile panel', await p.evaluate(() => { const e = document.getElementById('profile-drop'); return !!e && e.getBoundingClientRect().height > 0 && getComputedStyle(e).display !== 'none'; }));
      await p.evaluate(() => { const x = document.querySelector('#profile-drop button'); if (x) x.click(); }); await p.waitForTimeout(300);
      // 5 menu
      await p.click('#k1-menu-btn'); await p.waitForTimeout(250);
      const mrows = (await p.evaluate(() => [...document.querySelectorAll('#k1-menu .k1-row')].filter(e => !e.hidden).map(e => ({ id: e.id, t: e.textContent.trim(), h: e.getBoundingClientRect().height })))) || [];
      t(tag + 'menu opens with rows 44px or more', mrows.length >= 8 && mrows.every(x => x.h >= 44), JSON.stringify(mrows.map(x => x.t + ':' + Math.round(x.h))));
      const need = ['k1-r-jobs', 'k1-r-earn', 'k1-r-sound', 'k1-r-map', 'k1-r-full', 'k1-r-theme', 'k1-r-help', 'k1-r-app', 'k1-r-exit'];
      t(tag + 'menu has Refresh jobs, Earnings, Job sound, map, Full map, Dark or light, Help, Refresh the app, Log out', need.every(id => mrows.some(x => x.id === id)), mrows.map(x => x.id).join());
      if (am) t(tag + 'menu words are Amharic', mrows.every(x => /[\u1200-\u137f]/.test(x.t)), mrows.map(x => x.t).join('|'));
      const mct = (await p.evaluate(CONTRAST, ['#k1-menu h2', '#k1-menu .k1-row span', '#k1-menu .k1-exit span'])) || []; t(tag + 'menu contrast 4.5:1 (' + mct.map(c => c[1].toFixed(1)).join(',') + ')', mct.every(c => c[1] >= 4.5), JSON.stringify(mct));
      t(tag + 'focus is inside the menu', await p.evaluate(() => !!document.activeElement.closest('#k1-menu')));
      await p.keyboard.press('Escape'); await p.waitForTimeout(250);
      t(tag + 'Escape closes the menu and focus returns to the menu button', await p.evaluate(() => !document.getElementById('k1-menu').classList.contains('open') && document.activeElement.id === 'k1-menu-btn'));
      if (W === 390 && theme === 'light' && lang === 'en') {
        const row = async id => { await p.click('#k1-menu-btn'); await p.waitForTimeout(200); await p.click('#' + id); await p.waitForTimeout(500); };
        const n0 = r.calls.filter(a => a === 'courier_get_available_orders').length; await row('k1-r-jobs');
        t(tag + 'row Refresh jobs presses the real button (jobs are asked for again)', r.calls.filter(a => a === 'courier_get_available_orders').length > n0);
        await row('k1-r-map'); t(tag + 'row Hide map presses the real map button (body.cmt-hide)', await p.evaluate(() => document.body.classList.contains('cmt-hide')));
        await p.click('#k1-menu-btn'); await p.waitForTimeout(200); t(tag + 'the row now says Show map', await p.evaluate(() => /Show map/.test(document.getElementById('k1-r-map').textContent))); await p.keyboard.press('Escape');
        await row('k1-r-map'); t(tag + 'row Show map brings it back', await p.evaluate(() => !document.body.classList.contains('cmt-hide')));
        const was = await p.evaluate(() => document.body.classList.contains('etel-light')); await row('k1-r-theme');
        t(tag + 'row Dark or light changes the screen', await p.evaluate(w => document.body.classList.contains('etel-light') !== w, was));
        await row('k1-r-earn'); t(tag + 'row Earnings opens Money', (await p.evaluate(() => document.documentElement.getAttribute('data-k1'))) === 'money');
        // 7 online
        await p.evaluate(() => { try { COURIER_IS_ONLINE = true; } catch (e) { window.COURIER_IS_ONLINE = true; } }); await p.waitForTimeout(1300);
        t(tag + 'status pill turns Online (green dot)', await p.evaluate(() => /Online/.test(document.querySelector('#k1-status .k1-st').textContent) && document.documentElement.getAttribute('data-k1-online') === '1'));
        // 6 offline
        await r.ctx.setOffline(true); await p.evaluate(() => window.dispatchEvent(new Event('offline'))); await p.waitForTimeout(300);
        t(tag + 'offline strip shows when there is no internet', await p.evaluate(() => { const e = document.getElementById('k1-offline'); return e && e.getBoundingClientRect().height > 0 && /No internet/.test(e.textContent); }));
        await r.ctx.setOffline(false); await p.evaluate(() => window.dispatchEvent(new Event('online'))); await p.waitForTimeout(300);
        t(tag + 'offline strip goes away again', await p.evaluate(() => getComputedStyle(document.getElementById('k1-offline')).display === 'none'));
        // programmatic tab switch (after Accept the bundle opens Active by itself)
        await p.evaluate(() => document.querySelectorAll('.tabs .tab-btn')[1].click()); await p.waitForTimeout(500);
        const fol = await p.waitForFunction(() => { const e = document.querySelector('#k1-tabs [aria-current]'); return !!e && e.dataset.k1t === 'active'; }, null, { timeout: 3000 }).then(() => true).catch(() => false);
        t(tag + 'when the bundle opens Active by itself the tab bar follows', fol, await p.evaluate(() => document.documentElement.getAttribute('data-k1') + ' / ' + [...document.querySelectorAll('.tabs .tab-btn')].map(e => e.className).join('|') + ' / ' + [...document.querySelectorAll('#k1-tabs button')].map(e => e.getAttribute('aria-current')).join()));
      }
      t(tag + 'no page errors', r.errs.length === 0, r.errs.join('|').slice(0, 200)); await r.ctx.close();
    }
    // 9 wide screens keep the old layout
    const r = await load(b, HOST, page, 1200, 'light', 'en');
    const w = (await r.p.evaluate(() => ({ tabs: getComputedStyle(document.getElementById('k1-tabs') || document.body).display, menu: (document.getElementById('k1-menu-btn') ? getComputedStyle(document.getElementById('k1-menu-btn')).display : 'none'), footer: getComputedStyle(document.getElementById('cf-footer')).display, slideIn: !!document.querySelector('.sidebar #c-slide-online-wrap') }))) || {};
    t(page + ' 1200 wide: no tab bar, no menu button, the old footer stays, the slide stays outside the sidebar', w.tabs === 'none' && w.menu === 'none' && w.footer !== 'none' && !w.slideIn, JSON.stringify(w));
    t(page + ' 1200 wide: no page errors', r.errs.length === 0, r.errs.join('|')); await r.ctx.close();
  }
  await b.close(); srv.close();
  console.log(fails.length ? 'FAILED:\n' + fails.slice(0, +(process.env.SHOW || 60)).join('\n') + (fails.length > +(process.env.SHOW || 60) ? '\n...' + fails.length + ' in all' : '') : 'ok'); console.log('PASSED: ' + pass + ' FAILED: ' + fails.length); process.exit(fails.length ? 1 : 0);
})();
