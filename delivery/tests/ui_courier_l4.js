// Courier app L4 (the Problem button + sheet), the REAL courier pages with a mocked API. Needs Playwright (node). No PHP.
//   node delivery/tests/ui_courier_l4.js       ETEL_ROOT=/older/checkout node delivery/tests/ui_courier_l4.js   (fails on the old code)
// both pages, 360/390/430, light and dark, English and Amharic: a Problem button on the accepted card, the sheet with four reasons, Send report (gold, disabled until one is chosen),
// the report call (order id + kind), the 'You keep your order' note, failure message, Escape, contrast, 13px, 44px, no gradients, hidden on desktop, no page errors.
//
const { chromium } = require('playwright'); const http = require('http'), fs = require('fs'), path = require('path');
const REPORTS = []; let pass = 0; const fails = []; const t = (n, c, x) => { if (c) pass++; else fails.push(n + (x ? ' -> ' + x : '')); };
const ROOT = process.env.ETEL_ROOT || path.join(__dirname, '..', '..'); const D = fs.existsSync(path.join(ROOT, 'delivery')) ? ROOT : path.join(ROOT, '..');
const MIME = { '.html': 'text/html', '.js': 'application/javascript', '.css': 'text/css', '.json': 'application/json', '.png': 'image/png', '.svg': 'image/svg+xml', '.webp': 'image/webp' };
const srv = http.createServer((q, r) => { const p = path.join(D, decodeURIComponent(q.url.split('?')[0])); if (!p.startsWith(D) || !fs.existsSync(p) || fs.statSync(p).isDirectory()) { r.statusCode = 404; return r.end(); } r.setHeader('Content-Type', MIME[path.extname(p)] || 'application/octet-stream'); fs.createReadStream(p).pipe(r); });

const ACT = { id: 21, order_code: 'LP-2041', status: 'assigned', from_zone: 'Piassa', to_zone: 'Tabor', sg_business_name: 'Lewi Pizza', sg_address: 'Piassa, near the market', sg_phone: '0911222333', sg_lat: '7.05', sg_lng: '38.48', delivery_lat: '7.06', delivery_lng: '38.49', recipient_name: 'Hana T.', recipient_phone: '0936533606', recipient_address: 'Tabor, near the church', fare_total: 250, delivery_fee: 85, payment_method: 'cash' };
async function load(b, HOST, page, W, theme, lang, mode) {
  const ctx = await b.newContext({ viewport: { width: W, height: 800 }, serviceWorkers: 'block', geolocation: { latitude: 7.04, longitude: 38.47 }, permissions: ['geolocation'] });
  await ctx.addInitScript(([lg, th]) => { localStorage.setItem('etel_lang', lg); localStorage.setItem('etel_token', 'T'); localStorage.setItem('etel_theme', th); localStorage.removeItem('etel_k2_home'); localStorage.removeItem('etel_courier_daily_goal');
    localStorage.setItem('etel_user', JSON.stringify({ id: 9, name: 'Cou', phone: '0911000001', role: 'courier' })); }, [lang, theme]);
  const p = await ctx.newPage(); const errs = [], calls = []; let dialog = 0;
  const oe = p.evaluate.bind(p); p.evaluate = (...a) => oe(...a).catch(() => null);
  const oc = p.click.bind(p); p.click = (s, o) => oc(s, Object.assign({ timeout: 2500 }, o)).catch(() => {});
  p.on('pageerror', e => { if (!/order-chat|reading 'length'/.test(e.message + (e.stack || ''))) errs.push(e.message); }); p.on('dialog', d => { dialog++; if (mode === 'accept') d.accept(); else d.dismiss(); });
  await p.route(/cdnjs\.cloudflare\.com|cdn\.jsdelivr\.net|maps\.googleapis\.com|maps\.gstatic|fonts\.(googleapis|gstatic)\.com/, r => r.abort());
  await p.route(/boot\.php/, r => {
    let d = {}; try { d = JSON.parse(r.request().postData() || '{}'); } catch (e) {}
    const a = d.action || ((r.request().url().match(/action=([a-z_]+)/) || [])[1]); calls.push(a); let data = {}; if (a === 'courier_report_problem') { REPORTS.push(d); if (mode === 'fail') return r.fulfill({ contentType: 'application/json', body: '{"success":false,"message":"x"}' }); }
    if (mode === 'error' && (a === 'courier_earnings_summary')) return r.fulfill({ status: 500, contentType: 'application/json', body: '{"success":false}' });
    if (a === 'get_service_areas') data = { areas: [], enforced: false };
    else if (a === 'order_chat_inbox') data = { chats: [], unread_total: 0 };
    else if (a === 'courier_get_available_orders') data = { orders: [] };
    else if (a === 'courier_get_profile') data = { courier: { id: 22, status: 'online', vehicle_type: 'moto', approval_status: 'approved', active: 1 }, profile: { id: 22, status: 'online', vehicle_type: 'moto', approval_status: 'approved', active: 1 } };
    else if (a === 'courier_get_my_orders') data = { orders: [ACT] };
    else if (a === 'courier_earnings_summary') data = { today: { earned: 420, deliveries: 5 }, week: { earned: 900 }, streak_days: 4 };
    else if (a === 'courier_get_kpi_summary') data = { online_hours: 3.33 };
    else if (a === 'courier_report_problem') data = { id: 5, message: 'ok' };
    else if (a === 'get_patch_info') data = { version: 'v15' };
    r.fulfill({ contentType: 'application/json', body: JSON.stringify({ success: true, data }) }); });
  await p.goto(HOST + '/delivery/courier/' + page, { waitUntil: 'load' }); await p.waitForTimeout(4500); await p.click('#k1-tabs [data-k1t="active"]'); await p.waitForTimeout(1500);
  await p.evaluate(th => { document.body.classList.toggle('etel-light', th === 'light'); document.body.classList.toggle('light-mode', th === 'light'); }, theme); await p.waitForTimeout(300);
  return { p, ctx, errs, calls, dialogs: () => dialog };
}
const RECT = s => document.querySelector(s) && (() => { const e = document.querySelector(s), r = e.getBoundingClientRect(), cs = getComputedStyle(e); return { x: r.left, y: r.top, w: r.width, h: r.height, r: r.right, b: r.bottom, vis: r.width > 0 && r.height > 0 && cs.display !== 'none' && cs.visibility !== 'hidden' }; })();
const CONTRAST = (sels) => { const P = s => { const m = String(s).match(/rgba?\(([^)]+)\)/); const a = m[1].split(/[ ,\/]+/).filter(Boolean).map(Number); return { r: a[0], g: a[1], b: a[2], a: a.length > 3 ? a[3] : 1 }; };
  const L = c => { const f = v => { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); }; return 0.2126 * f(c.r) + 0.7152 * f(c.g) + 0.0722 * f(c.b); };
  const bgOf = el => { const st = []; for (let e = el; e; e = e.parentElement) { const c = P(getComputedStyle(e).backgroundColor); if (c.a > 0) { st.push(c); if (c.a >= 1) break; } } let base = { r: 255, g: 255, b: 255 }; for (let i = st.length - 1; i >= 0; i--) { const c = st[i]; base = { r: c.r * c.a + base.r * (1 - c.a), g: c.g * c.a + base.g * (1 - c.a), b: c.b * c.a + base.b * (1 - c.a) }; } return base; };
  return sels.map(s => { const e = document.querySelector(s); if (!e) return [s, 99]; const cs = getComputedStyle(e); const f = P(cs.webkitTextFillColor && cs.webkitTextFillColor.indexOf('rgb') === 0 ? cs.webkitTextFillColor : cs.color), g = bgOf(e); const x = L(f), y = L(g); return [s, (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05)]; }); };
(async () => {
  await new Promise(r => srv.listen(0, r)); const HOST = 'http://127.0.0.1:' + srv.address().port; const b = await chromium.launch();
  const F = (process.env.ONLY || '').split(':');
  const vis = (p, s) => p.evaluate(`(function(){const e=document.querySelector(${JSON.stringify(s)});if(!e)return false;const r=e.getBoundingClientRect(),c=getComputedStyle(e);return r.width>0&&r.height>0&&c.display!=='none'&&c.visibility!=='hidden';})()`);
  for (const page of ['index.html', 'courier-index.html']) {
    if (F[0] && F[0] !== page) continue;
    const src = fs.readFileSync(path.join(D, 'delivery/courier', page), 'utf8');
    t(page + ' loads courier-l4.css and courier-l4.js', /courier-l4\.css/.test(src) && /courier-l4\.js/.test(src));
    for (const W of [360, 390, 430]) for (const theme of ['light', 'dark']) for (const lang of ['en', 'am']) {
      if ((F[1] && +F[1] !== W) || (F[2] && F[2] !== theme) || (F[3] && F[3] !== lang)) continue;
      const tag = page + ' ' + W + '/' + theme + '/' + lang + ': ', am = lang === 'am';
      REPORTS.length = 0;
      const r = await load(b, HOST, page, W, theme, lang); const p = r.p;
      t(tag + 'L4 is on (html[data-l4])', !!(await p.evaluate(() => document.documentElement.getAttribute('data-l4'))));
      const pb = await p.evaluate(`(${RECT.toString()})('#active-content .job-card.accepted .l4-btn')`);
      t(tag + 'a Problem button is on the accepted order card, 44px+, inside the screen', !!(pb && pb.vis && pb.h >= 43.5 && pb.r <= W + 0.5 && pb.x >= -0.5), JSON.stringify(pb));
      const pt = await p.evaluate(() => { const e = document.querySelector('#active-content .l4-btn'); return e ? [e.innerText.replace(/\s+/g, ' '), parseFloat(getComputedStyle(e.querySelector('span')).fontSize)] : null; });
      t(tag + 'the button says Problem (Amharic draft word) at 13px or more', !!pt && (am ? /[\u1200-\u137f]/.test(pt[0]) : /Problem/.test(pt[0])) && pt[1] >= 13, JSON.stringify(pt));
      const c1 = await p.evaluate(`(${CONTRAST.toString()})(['#active-content .l4-btn span'])`) || [];
      t(tag + 'Problem button text contrast 4.5:1', c1.length && c1.every(x => x[1] >= 4.5), JSON.stringify(c1));
      const gold = await vis(p, '#active-content .k4-gold');
      t(tag + 'the shop screen still has its ONE gold button (the order is untouched)', gold === true);
      await p.click('#active-content .l4-btn'); await p.waitForTimeout(500);
      t(tag + 'the sheet opens (dialog)', await vis(p, '#l4-sheet') && await p.evaluate(() => document.getElementById('l4-sheet').getAttribute('role') === 'dialog'));
      const sh = await p.evaluate(() => { const s = document.getElementById('l4-sheet'); if (!s) return null; const o = [...s.querySelectorAll('.l4-opt')].map(e => { const r = e.getBoundingClientRect(); return [r.height, r.right, parseFloat(getComputedStyle(e).fontSize), e.innerText.replace(/\s+/g, ' ')]; }); const g = s.querySelector('#l4-send'), gr = g.getBoundingClientRect(); return { n: o.length, o, gh: gr.height, gr: gr.right, gd: g.disabled, title: s.querySelector('h2').innerText, hint: s.querySelector('.l4-hint').innerText, x: s.querySelector('#l4-x').getBoundingClientRect().height }; });
      t(tag + 'four reasons, each 52px+ high, 16px, inside the screen', !!sh && sh.n === 4 && sh.o.every(x => x[0] >= 51.5 && x[1] <= W + 0.5 && x[2] >= 16), JSON.stringify(sh && sh.o));
      t(tag + 'reasons text (shop closed / customer not answering / wrong address / accident)', !!sh && (am ? sh.o.every(x => /[\u1200-\u137f]/.test(x[3])) : /closed/.test(sh.o[0][3]) && /not answering/.test(sh.o[1][3]) && /Wrong address/.test(sh.o[2][3]) && /accident/.test(sh.o[3][3])), JSON.stringify(sh && sh.o.map(x => x[3])));
      t(tag + 'Send report is gold-height 52px+ and DISABLED until a reason is chosen; close button 44px+', !!sh && sh.gh >= 51.5 && sh.gd === true && sh.x >= 43.5, JSON.stringify(sh && [sh.gh, sh.gd, sh.x]));
      t(tag + 'the hint says only the team sees it and you keep the order', !!sh && (am ? /[\u1200-\u137f]/.test(sh.hint) : /Only the team sees this\. You keep your order\./.test(sh.hint)), sh && sh.hint);
      const c2 = await p.evaluate(`(${CONTRAST.toString()})(['#l4-sheet h2', '#l4-sheet .l4-opt span', '#l4-sheet .l4-hint', '#l4-sheet .l4-cancel'])`) || [];
      t(tag + 'sheet text contrast 4.5:1', c2.length === 4 && c2.every(x => x[1] >= 4.5), JSON.stringify(c2));
      const flat = await p.evaluate(() => [...document.querySelectorAll('#l4-sheet, #l4-sheet *, .l4-btn')].every(e => getComputedStyle(e).backgroundImage === 'none' && !/gradient/.test(getComputedStyle(e).backgroundImage)));
      t(tag + 'flat colours, no gradients', flat === true);
      await p.click('#l4-sheet .l4-opt[data-k="wrong_address"]'); await p.waitForTimeout(250);
      const sel = await p.evaluate(() => ({ pressed: [...document.querySelectorAll('#l4-sheet .l4-opt')].filter(e => e.getAttribute('aria-pressed') === 'true').map(e => e.getAttribute('data-k')), dis: document.getElementById('l4-send').disabled }));
      t(tag + 'choosing a reason marks only that one and enables Send report', sel && sel.pressed.length === 1 && sel.pressed[0] === 'wrong_address' && sel.dis === false, JSON.stringify(sel));
      const c3 = await p.evaluate(`(${CONTRAST.toString()})(['#l4-sheet #l4-send span'])`) || [];
      t(tag + 'Send report text contrast 4.5:1 (dark on gold)', c3.length && c3.every(x => x[1] >= 4.5), JSON.stringify(c3));
      await p.evaluate(() => { const n = document.getElementById('l4-note'); n.value = 'Gate locked'; });
      await p.click('#l4-send'); await p.waitForTimeout(900);
      t(tag + 'one report call: this order (id 21), kind wrong_address, the note', REPORTS.length === 1 && REPORTS[0].order_id === 21 && REPORTS[0].kind === 'wrong_address' && REPORTS[0].note === 'Gate locked', JSON.stringify(REPORTS));
      const ok = await p.evaluate(() => { const o = document.querySelector('#l4-sheet .l4-ok'); return o ? o.innerText.replace(/\s+/g, ' ') : ''; });
      t(tag + 'the sheet confirms: report sent, you keep your order', am ? /[\u1200-\u137f]/.test(ok) : /Report sent\. The team will follow up\. You keep your order\./.test(ok), ok);
      await p.click('#l4-done'); await p.waitForTimeout(400);
      t(tag + 'Close hides the sheet and the card button now says Reported', !(await vis(p, '#l4-sheet')) && await p.evaluate(() => /\u00b7/.test(document.querySelector('#active-content .l4-btn').innerText)));
      t(tag + 'the order card still has its gold button after the report (courier keeps the order)', (await vis(p, '#active-content .k4-gold')) === true);
      await p.click('#active-content .l4-btn'); await p.waitForTimeout(400); await p.keyboard.press('Escape'); await p.waitForTimeout(300);
      t(tag + 'Escape closes the sheet', !(await vis(p, '#l4-sheet')));
      t(tag + 'no page errors and no popups', r.errs.length === 0 && r.dialogs() === 0, r.errs.join(' | '));
      await r.ctx.close();
    }
  }
  // failure: the server says no -> a plain message, the sheet stays, nothing marked
  for (const page of ['index.html', 'courier-index.html']) {
    if (F[0] && F[0] !== page) continue;
    const tag = page + ' fail: '; REPORTS.length = 0;
    const r = await load(b, HOST, page, 390, 'dark', 'en', 'fail'); const p = r.p;
    await p.click('#active-content .l4-btn'); await p.waitForTimeout(400); await p.click('#l4-sheet .l4-opt[data-k="accident"]'); await p.click('#l4-send'); await p.waitForTimeout(900);
    const st = (await p.evaluate(() => { const m = document.getElementById('l4-msg'); return { msg: m && !m.hidden ? m.innerText : '', open: !document.getElementById('l4-sheet').hidden, dis: document.getElementById('l4-send').disabled, btn: document.querySelector('#active-content .l4-btn').innerText }; })) || { msg: '', open: false, dis: true, btn: '' };
    t(tag + 'a plain message, the sheet stays open and Send report works again', /Could not send/.test(st.msg) && st.open && st.dis === false, JSON.stringify(st));
    t(tag + 'nothing is marked Reported', !/\u00b7/.test(st.btn), st.btn);
    await r.ctx.close();
  }
  // desktop: the phone-only button is hidden
  { const r = await load(b, HOST, 'index.html', 1000, 'dark', 'en'); const h = await r.p.evaluate(() => { const e = document.querySelector('#active-content .l4-btn'); return !e || getComputedStyle(e.parentElement).display === 'none' || e.getBoundingClientRect().height === 0; }); t('desktop 1000: the Problem button is hidden (phones only)', h === true); await r.ctx.close(); }
  await b.close(); srv.close();
  console.log(pass + ' pass, ' + fails.length + ' fail'); fails.slice(0, 30).forEach(f => console.log('FAIL ' + f)); process.exit(fails.length ? 1 : 0);
})();
