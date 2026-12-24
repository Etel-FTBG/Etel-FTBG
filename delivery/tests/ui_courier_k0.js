// Courier app K0 (Phase 2 live bugs), the REAL courier pages with a mocked API. Needs Playwright (node). No PHP.
//   node delivery/tests/ui_courier_k0.js       ETEL_ROOT=/older/checkout node delivery/tests/ui_courier_k0.js   (fails on the old code)
// courier/index.html AND courier/courier-index.html, 360/390/430 wide, light and dark, English and Amharic, on Jobs, Active and History:
//  1 no emoji; 2 only Outfit / Noto Sans Ethiopic (and no Sora, Syne, JetBrains, Cormorant requested); 3 no visible text under 13px; 4 no gradients;
//  5 Accept (the real button) opens NO browser confirm box and sends courier_accept_order; other questions (logout) still ask; 6 no page errors
const { chromium } = require('playwright'); const http = require('http'), fs = require('fs'), path = require('path');
let pass = 0; const fails = []; const t = (n, c, x) => { if (c) pass++; else fails.push(n + (x ? ' -> ' + x : '')); };
const ROOT = process.env.ETEL_ROOT || path.join(__dirname, '..', '..'); const D = fs.existsSync(path.join(ROOT, 'delivery')) ? ROOT : path.join(ROOT, '..');
const MIME = { '.html': 'text/html', '.js': 'application/javascript', '.css': 'text/css', '.json': 'application/json', '.png': 'image/png', '.svg': 'image/svg+xml', '.webp': 'image/webp' };
const srv = http.createServer((q, r) => { const p = path.join(D, decodeURIComponent(q.url.split('?')[0])); if (!p.startsWith(D) || !fs.existsSync(p) || fs.statSync(p).isDirectory()) { r.statusCode = 404; return r.end(); } r.setHeader('Content-Type', MIME[path.extname(p)] || 'application/octet-stream'); fs.createReadStream(p).pipe(r); });
const job = { id: 7, order_code: 'ETD-AAA111', status: 'pending', assignment_status: 'accepted', from_zone: 'Mehal Ketema', to_zone: 'University', recipient_name: 'Emu', recipient_phone: '09****', fare_total: 100, delivery_fee: 105, package_type: 'food', placed_at: '2026-11-24 10:00:00', payment_method: 'cash' };
const act = { id: 21, order_code: 'ETD-ACT001', status: 'assigned', from_zone: 'Mehal Ketema', to_zone: 'Addis Ketema', sg_business_name: 'Admin test shop', sg_lat: '7.05', sg_lng: '38.48', delivery_lat: '7.06', delivery_lng: '38.49', recipient_name: 'Emu', recipient_phone: '0936533606', recipient_address: 'Piassa, Hawassa', fare_total: 100, delivery_fee: 66, payment_method: 'cash' };
async function load(b, HOST, page, W, theme, lang) {
  const ctx = await b.newContext({ viewport: { width: W, height: 800 }, serviceWorkers: 'block', geolocation: { latitude: 7.04, longitude: 38.47 }, permissions: ['geolocation'] });
  await ctx.addInitScript(([lg, th]) => { localStorage.setItem('etel_lang', lg); localStorage.setItem('etel_token', 'T'); localStorage.setItem('etel_theme', th);
    localStorage.setItem('etel_user', JSON.stringify({ id: 9, name: 'Cou', phone: '0911000001', role: 'courier' })); }, [lang, theme]);
  const p = await ctx.newPage(); const errs = [], fonts = [], calls = [], dialogs = [];
  p.on('pageerror', e => errs.push(e.message)); p.on('dialog', d => { dialogs.push(d.message()); d.dismiss(); });
  p.on('request', r => { if (/fonts\.googleapis/.test(r.url())) fonts.push(decodeURIComponent(r.url())); });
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
  await p.goto(HOST + '/delivery/courier/' + page, { waitUntil: 'load' }); await p.waitForTimeout(4000);
  await p.evaluate(th => { document.body.classList.toggle('light-mode', th === 'light'); document.body.classList.toggle('etel-light', th === 'light'); }, theme);
  return { p, ctx, errs, fonts, calls, dialogs };
}
const SCAN = () => { const out = { emoji: [], small: [], grad: [], fam: [] }; const EM = /\p{Extended_Pictographic}/u;
  const vis = e => { const r = e.getBoundingClientRect(); const s = getComputedStyle(e); return r.width > 0 && r.height > 0 && s.visibility !== 'hidden' && s.display !== 'none' && s.opacity !== '0'; };
  document.querySelectorAll('body *').forEach(e => { if (['SCRIPT', 'STYLE', 'NOSCRIPT', 'svg', 'path', 'use'].includes(e.nodeName) || e.closest('svg')) return; if (!vis(e)) return; const s = getComputedStyle(e);
    const own = [...e.childNodes].filter(n => n.nodeType === 3 && n.nodeValue.trim()).map(n => n.nodeValue.trim()).join(' ');
    if (own) { if (EM.test(own)) out.emoji.push(own.slice(0, 30)); if (parseFloat(s.fontSize) > 0 && parseFloat(s.fontSize) < 13) out.small.push(own.slice(0, 24) + ' ' + s.fontSize);
      if (!/Outfit/.test(s.fontFamily) || /Sora|Syne|JetBrains|Cormorant/i.test(s.fontFamily)) out.fam.push(own.slice(0, 20) + ' ' + s.fontFamily.slice(0, 40)); }
    if (/gradient/.test(s.backgroundImage)) out.grad.push((e.className || e.nodeName).toString().slice(0, 30)); });
  return out; };
(async () => {
  await new Promise(r => srv.listen(0, r)); const HOST = 'http://127.0.0.1:' + srv.address().port; const b = await chromium.launch();
  for (const page of ['index.html', 'courier-index.html']) {
    const src = fs.readFileSync(path.join(D, 'delivery/courier', page), 'utf8');
    t(page + ' loads courier-k0.css and courier-k0.js', /courier-k0\.css/.test(src) && /courier-k0\.js/.test(src));
    t(page + ' does not ask for Syne / Cormorant / Sora', !/family=(Sora|Syne|JetBrains|Cormorant)/.test(src));
    for (const W of [360, 390, 430]) for (const theme of ['light', 'dark']) for (const lang of ['en', 'am']) {
      const tag = page + ' ' + W + '/' + theme + '/' + lang + ': ';
      const r = await load(b, HOST, page, W, theme, lang); const p = r.p;
      t(tag + 'no Sora / Syne / JetBrains / Cormorant font requested', !r.fonts.some(u => /Sora|Syne|JetBrains|Cormorant/.test(u)), r.fonts.join(' ').slice(0, 120));
      for (const tab of [0, 1, 2]) {
        await p.evaluate(i => { const x = document.querySelectorAll('.tab-btn')[i]; if (x) x.click(); }, tab); await p.waitForTimeout(900);
        const s = await p.evaluate(SCAN), n = tag + 'tab' + (tab + 1) + ': ';
        t(n + 'no emoji (' + s.emoji.slice(0, 3).join('|') + ')', s.emoji.length === 0); t(n + 'Outfit only (' + s.fam.slice(0, 3).join('|') + ')', s.fam.length === 0);
        const badIc = await p.evaluate(() => [...document.querySelectorAll('svg.k0-ic use')].filter(u => !/img\/etel-icons\.svg#i-/.test(u.getAttribute('href') || '')).length);
        t(n + 'every icon points at img/etel-icons.svg (' + badIc + ' do not)', badIc === 0);
        t(n + 'no text under 13px (' + s.small.slice(0, 4).join('|') + ')', s.small.length === 0); t(n + 'no gradients (' + s.grad.slice(0, 3).join('|') + ')', s.grad.length === 0);
      }
      if (W === 390 && theme === 'light' && lang === 'en') {
        await p.evaluate(() => document.querySelectorAll('.tab-btn')[0].click()); await p.waitForTimeout(800);
        const btn = p.locator('#jobs-content button', { hasText: /Accept/i }).first();
        t(tag + 'the real Accept button is on the job card', (await btn.count()) > 0);
        if (await btn.count()) { await btn.evaluate(e => e.click()); await p.waitForTimeout(800); }   // K2 keeps the old card folded under its row, so press the real button directly
        t(tag + 'Accept opens NO browser box (' + r.dialogs.join('|').slice(0, 60) + ')', r.dialogs.length === 0);
        t(tag + 'Accept sends courier_accept_order', r.calls.includes('courier_accept_order'), r.calls.join(',').slice(0, 200));
        const q = await p.evaluate(() => { var n = 0; var o = window.confirm; return { logout: typeof window.confirm }; });
        await p.evaluate(() => window.confirm('Logout?')); await p.waitForTimeout(200);
        t(tag + 'other questions still ask (Logout?)', r.dialogs.some(m => /Logout/.test(m)), r.dialogs.join('|'));
      }
      t(tag + 'no page errors', r.errs.length === 0, r.errs.join('|').slice(0, 200)); await r.ctx.close();
    }
  }
  await b.close(); srv.close();
  console.log(fails.length ? 'FAILED:\n' + fails.slice(0, 60).join('\n') + (fails.length > 60 ? '\n...' + fails.length + ' in all' : '') : 'ok'); console.log('PASSED: ' + pass + ' FAILED: ' + fails.length); process.exit(fails.length ? 1 : 0);
})();
