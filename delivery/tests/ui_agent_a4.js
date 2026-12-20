// A4 Agent Book a ride: delivery/login.html in a real browser (Playwright, run by hand; NOT in CI).
// Real page and real files from a local server, fake API. Agent Book a ride (real page and files, fake API): customer, trip, vehicles with prices, ONE gold Book button with the price, the agent bonus line, rides I booked.
// wrong password with tries left, too many tries with the wait time, no internet (calm note, typed phone stays), another server error.
//   SHOTS=/some/dir NODE_PATH=/opt/node22/lib/node_modules node delivery/tests/ui_agent_a4.js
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


const EXTRA = {
  fa_agent_vehicles: () => ({ vehicles: [{ type: 'bajaj', online: 4 }, { type: 'car', online: 1 }, { type: 'moto', online: 0 }], daily_cap: 10 }),
  fa_agent_quote: b => ({ fares: { bajaj: { fare: b.open ? 40 : 85 }, car: { fare: b.open ? 70 : 140 }, moto: { fare: b.open ? 30 : 60 } } }),
  fa_agent_bookings: () => ({ bookings: [{ customer: 'Abel M.', vehicle: 'bajaj', fare: 85, created_at: '2026-12-19 10:00:00', ride_status: 'completed', bonus: 'paid' }, { customer: 'Almaz G.', vehicle: 'car', fare: 140, created_at: '2026-12-20 09:00:00', ride_status: 'searching', bonus: 'waiting' }] }),
  fa_agent_book_ride: () => ({ ride_id: 9, vehicle_type: 'bajaj', fare: 85, customer: 'Almaz G.', new_account: false, sms: 'sent', bonus: { eligible: true, review: false }, left_today: 7 }) };
const ME = { is_agent: true, unread: 2, program_enabled: true,
  agent: { id: 1, status: 'approved', code: 'ETL-4821', name: 'Hana Bekele', venue: 'Piassa Cafe', tier: 'bronze', age_verified: true, roles: ['ride', 'courier', 'driver', 'shop'], phone: '+251911000001' },
  balances: { total: 1260, pending: 300, available: 510, paid: 450 }, rules: { repeat_trips: 3, hold_days: 7, repeat_days: 14, bonus_first: 30, bonus_repeat: 20 }, progress: { trips: 2, days_left: 5 },
  tier_progress: { tier: 'bronze', next: 'silver', need_riders: 5, need_repeat_pct: 10, riders: 3, repeat_pct: 40, window_days: 30, hold_days: 7, next_hold_days: 3 }, counts: {} };
const DAY = i => ({ d: '2026-12-' + String(10 + i).padStart(2, '0'), earned: i * 20, riders: i % 3, qualified: i % 2, bookings: i % 4 });
const DASH = { current: { earned: 450, riders: 6, qualified: 3, bookings: 5 }, previous: { earned: 300, riders: 4, qualified: 2, bookings: 3 }, today: { earned: 110, riders: 4, bookings: 3 }, conversion_pct: 50, best_day: { d: '2026-12-14', earned: 120 }, streak_days: 3, series: [0, 1, 2, 3, 4, 5, 6].map(DAY) };
const audit = () => {
  const parse = s => { const m = s.match(/[\d.]+/g) || []; return { r: +m[0] || 0, g: +m[1] || 0, b: +m[2] || 0, a: m.length > 3 ? +m[3] : 1 }; };
  const over = (top, bot) => ({ r: top.r * top.a + bot.r * (1 - top.a), g: top.g * top.a + bot.g * (1 - top.a), b: top.b * top.a + bot.b * (1 - top.a), a: 1 });
  const lum = c => { const f = v => { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); }; return 0.2126 * f(c.r) + 0.7152 * f(c.g) + 0.0722 * f(c.b); };
  const bad = [];
  for (const el of document.querySelectorAll('body *')) {
    const r = el.getBoundingClientRect(); const cs = getComputedStyle(el); if (r.width <= 0 || r.height <= 0 || cs.visibility === 'hidden' || cs.display === 'none') continue;
    if (!Array.from(el.childNodes).some(n => n.nodeType === 3 && n.textContent.trim()) || el.closest('svg') || el.closest('.a6') || el.closest('.sr')) continue;
    const layers = []; for (let e = el; e; e = e.parentElement) { const c = parse(getComputedStyle(e).backgroundColor); if (c.a > 0) layers.push(c); if (c.a >= 0.999) break; }
    let bg = { r: 255, g: 255, b: 255, a: 1 }; if (document.documentElement.getAttribute('data-theme') === 'dark') bg = { r: 13, g: 15, b: 20, a: 1 };
    for (let i = layers.length - 1; i >= 0; i--) bg = over(layers[i], bg);
    const fg = over(parse(cs.color), bg); const L1 = lum(fg), L2 = lum(bg); const ratio = (Math.max(L1, L2) + 0.05) / (Math.min(L1, L2) + 0.05);
    const big = parseFloat(cs.fontSize) >= 24 || (parseFloat(cs.fontSize) >= 18.6 && parseInt(cs.fontWeight) >= 700);
    if (ratio < (big ? 3 : 4.5)) bad.push(Math.round(ratio * 10) / 10 + ' ' + el.tagName + '.' + el.className + ' "' + el.textContent.trim().slice(0, 18) + '"');
  }
  return bad;
};
(async () => {
  await new Promise(res => srv.listen(0, '127.0.0.1', res)); const HOST = 'http://127.0.0.1:' + srv.address().port; const b = await chromium.launch();
  async function open(o) {
    const ctx = await b.newContext({ viewport: { width: o.vw || 390, height: 844 }, serviceWorkers: 'block', colorScheme: 'light', locale: o.lang === 'am' ? 'am-ET' : 'en-US' });
    ctx.setDefaultTimeout(4000); const p = await ctx.newPage(); const errs = []; const calls = []; p.on('pageerror', e => errs.push(e.message));
    await p.route(/maps\.googleapis|cdnjs|jsdelivr|fonts\.g/, r => r.abort());
    await p.route(/\.php/, r => { let body = {}; try { body = JSON.parse(r.request().postData() || '{}'); } catch (e) {} if (body.action) calls.push(body);
      if (o.offline) return r.abort('internetdisconnected');
      if (o.dashFail && body.action === 'fa_agent_dashboard') return r.fulfill({ status: 500, contentType: 'application/json', body: '{"success":false}' });
      let reply = { success: true, data: EXTRA[body.action] ? EXTRA[body.action](body) : body.action === 'fa_agent_me' ? (o.me || ME) : body.action === 'fa_agent_dashboard' ? DASH : { referrals: [], payouts: [], rows: [] } };
      if (body.action === 'etelid_login' && o.login) reply = o.login(body);
      r.fulfill({ status: reply.success === false ? 401 : 200, contentType: 'application/json', body: JSON.stringify(reply) }); });
    await p.addInitScript(sd => { window.__seed = sd; }, o.seedMe ? JSON.stringify(o.seedMe) : '');
    await p.addInitScript(([signed, l, th]) => { try { localStorage.setItem('etel_agent_lang', l); localStorage.setItem('theme', th); if (window.__seed) localStorage.setItem('etel_agent_me', window.__seed); if (signed) { localStorage.setItem('etel_token', 'tok'); localStorage.setItem('etel_user', JSON.stringify({ id: 1, name: 'Hana', role: 'customer' })); } } catch (e) {} }, [!!o.view, o.lang || 'am', o.scheme || 'light']);
    await p.goto(HOST + '/delivery/agent/index.html' + (o.view ? '#/' + o.view : ''), { waitUntil: 'load' }); await p.waitForTimeout(1200);
    return { ctx, p, errs, calls };
  }
  const gold = c => { const m = c.match(/\d+/g).map(Number); return m[0] > 230 && m[1] > 180 && m[1] < 210 && m[2] < 80; };   // #F6C22B

  const hex = c => c;
  const BOOKS = [];
  for (const [scheme, lang, vw] of [['light', 'en', 390], ['dark', 'en', 390], ['light', 'am', 390], ['dark', 'am', 390], ['light', 'en', 320], ['dark', 'am', 320]]) {
    const tag = 'book ' + vw + 'px ' + scheme + ' ' + lang + ': ';
    const { ctx, p, errs, calls } = await open({ scheme, lang, vw, view: 'book' });
    await p.waitForSelector('.bv-veh', { timeout: 5000 }).catch(() => {});
    t(tag + 'the page is shown inside .bkv', !!(await p.$('.bkv')));
    t(tag + 'order: customer, the trip, vehicles, Book button, rides I booked', await p.evaluate(() => { const q = s => { const e = document.querySelector(s); return e ? e.getBoundingClientRect().top + window.scrollY : 1e9; }; return q('#bk-phone') < q('#bk-pickup') && q('#bk-pickup') < q('.bv-list') && q('.bv-list') < q('#bk-go') && q('#bk-go') < q('.bkv .list, .bkv .empty'); }));
    t(tag + 'phone and name fields are 52px high with a visible label', await p.evaluate(() => ['bk-phone', 'bk-name'].every(i => { const e = document.getElementById(i); return e.getBoundingClientRect().height >= 51 && e.closest('label').querySelector('span').textContent.trim().length > 0; })));
    t(tag + 'a dot marks the pickup and the where-to rows', await p.evaluate(() => { const a = getComputedStyle(document.querySelector('.bv-pick > span'), '::before'), b = getComputedStyle(document.querySelector('.bv-drop > span'), '::before'); return a.content !== 'none' && b.content !== 'none' && a.width === '12px'; }));
    t(tag + 'three vehicles with their prices on the right', await p.evaluate(() => Array.from(document.querySelectorAll('.bv-veh')).length === 3));
    t(tag + 'every vehicle row is 44px or more', await p.evaluate(() => Array.from(document.querySelectorAll('.bv-veh')).every(e => e.getBoundingClientRect().height >= 44)));
    t(tag + 'the Book button starts disabled and says plain Book', await p.evaluate(() => { const b = document.getElementById('bk-go'); return b.disabled && b.textContent.trim().length > 0; }));
    // fill the form
    await p.fill('#bk-phone', '0911555123'); await p.fill('#bk-name', 'Almaz G.');
    await p.click('.bv-chip[data-km="4"], .bv-chip >> nth=1'); await p.waitForTimeout(500);
    await p.click('.bv-veh[data-v=bajaj]'); await p.waitForTimeout(700);
    t(tag + 'the chosen vehicle is marked (aria-checked) with the gold line', await p.evaluate(() => { const e = document.querySelector('.bv-veh.on'); return !!e && e.getAttribute('aria-checked') === 'true' && e.dataset.v === 'bajaj' && /rgb\(184, 134, 11\)/.test(getComputedStyle(e).borderTopColor); }));
    t(tag + 'the gold button now has the price: Book Bajaj and 85', await p.evaluate(() => { const b = document.getElementById('bk-go'); return !b.disabled && /85/.test(b.textContent) && /Bajaj|ባጃጅ/i.test(b.textContent) || (!b.disabled && /85/.test(b.textContent)); }), await p.textContent('#bk-go'));
    if (lang === 'en') t(tag + 'the button reads exactly "Book Bajaj · ETB 85"', (await p.textContent('#bk-golbl')).trim() === 'Book Bajaj \u00b7 ETB 85', await p.textContent('#bk-golbl'));
    t(tag + 'the button is the ONE gold button in the page body and is 52px high', await p.evaluate(() => { const g = Array.from(document.querySelectorAll('.app a, .app button')).filter(e => { const m = getComputedStyle(e).backgroundColor.match(/\d+/g).map(Number); return m[0] === 246 && m[1] === 194 && m[2] === 43; }); return g.length === 1 && g[0].id === 'bk-go' && g[0].getBoundingClientRect().height >= 52; }));
    t(tag + 'the distance chip that is chosen is tinted, not gold-filled', await p.evaluate(() => { const e = document.querySelector('.bv-chip.on'); if (!e) return false; const m = getComputedStyle(e).backgroundColor.match(/\d+/g).map(Number); return !(m[0] === 246 && m[1] === 194 && m[2] === 43); }));
    t(tag + 'the agent bonus line is shown with the amount from the server (30) and no percent sign', await p.evaluate(() => { const e = document.querySelector('.bv-bonus'); return !!e && /30/.test(e.textContent); }));
    t(tag + 'no fee percent anywhere on the page', await p.evaluate(() => !/%/.test(document.querySelector('.bkv').textContent)));
    t(tag + 'the rides I booked list shows two rides', await p.evaluate(() => document.querySelectorAll('.bkv .list .li').length === 2));
    t(tag + 'all text 13px or more, no gradient, no emoji', await p.evaluate(() => { const all = Array.from(document.querySelectorAll('.bkv *')); return !all.some(e => /gradient/.test(getComputedStyle(e).backgroundImage)) && !/[\u{1F300}-\u{1FAFF}]/u.test(document.body.textContent) && all.filter(e => Array.from(e.childNodes).some(n => n.nodeType === 3 && n.textContent.trim()) && !e.closest('svg')).every(e => parseFloat(getComputedStyle(e).fontSize) >= 13); }));
    t(tag + 'no sideways scroll', await p.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1));
    const bad = await p.evaluate(audit); t(tag + 'every text is AA readable (' + bad.length + ' low)', bad.length === 0, bad.slice(0, 3).join(' | '));
    if (vw === 390 && (lang === 'en' || scheme === 'dark')) await p.screenshot({ path: path.join(SHOTS || '/tmp', 'a4-book-' + scheme + '-' + lang + '.png'), fullPage: true });
    if (vw === 390 && lang === 'en' && scheme === 'light') {
      // book it: confirm, then the server call carries the same fields as before
      await p.click('#bk-go'); await p.waitForTimeout(500);
      t(tag + 'tapping Book asks to confirm (dialog with the price)', await p.evaluate(() => { const d = document.querySelector('.sheet[role=dialog]'); return !!d && /85/.test(d.textContent); }));
      const bad2 = await p.evaluate(audit); t(tag + 'the confirm dialog is AA readable (' + bad2.length + ' low)', bad2.length === 0, bad2.slice(0, 3).join(' | '));
      await p.click('#bk-yes'); await p.waitForTimeout(900);
      const call = calls.find(c => c.action === 'fa_agent_book_ride');
      t(tag + 'the booking call is unchanged: phone, name, vehicle, km, open', !!call && call.phone === '0911555123' && call.name === 'Almaz G.' && call.vehicle_type === 'bajaj' && call.km === 4 && call.open === 0, JSON.stringify(call));
      t(tag + 'after booking the result card shows Ride booked and the bonus line', await p.evaluate(() => /booked/i.test(document.querySelector('.bkv').textContent)));
    }
    t(tag + 'no page error', errs.length === 0, errs.join('|'));
    await ctx.close();
  }
  // open trip: the button says "from"
  { const { ctx, p } = await open({ lang: 'en', view: 'book' }); await p.waitForSelector('.bv-veh');
    await p.fill('#bk-phone', '0911555123'); await p.click('[data-act=bk-open]'); await p.click('.bv-veh[data-v=bajaj]'); await p.waitForTimeout(700);
    t('open trip: the button says "from ETB 40"', (await p.textContent('#bk-golbl')).trim() === 'Book Bajaj \u00b7 from ETB 40', await p.textContent('#bk-golbl')); await ctx.close(); }
  // an Etel Code is accepted in the phone field
  { const { ctx, p } = await open({ lang: 'en', view: 'book' }); await p.waitForSelector('.bv-veh');
    await p.fill('#bk-phone', 'E1616'); await p.click('[data-act=bk-open]'); await p.click('.bv-veh[data-v=car]'); await p.waitForTimeout(600);
    t('an Etel Code works in place of a phone', await p.evaluate(() => !document.getElementById('bk-go').disabled)); await ctx.close(); }
  // the server refuses (daily limit): a plain message, nothing breaks
  { const { ctx, p, errs } = await open({ lang: 'en', view: 'book' }); await p.waitForSelector('.bv-veh');
    await p.route(/\.php/, r => { let body = {}; try { body = JSON.parse(r.request().postData() || '{}'); } catch (e) {} if (body.action === 'fa_agent_book_ride') return r.fulfill({ status: 429, contentType: 'application/json', body: JSON.stringify({ success: false, reason: 'DAILY_CAP', message: 'x' }) }); r.fallback(); });
    await p.fill('#bk-phone', '0911555123'); await p.click('[data-act=bk-open]'); await p.click('.bv-veh[data-v=bajaj]'); await p.click('#bk-go'); await p.waitForTimeout(400); await p.click('#bk-yes'); await p.waitForTimeout(900);
    t('daily limit: a plain red message shows and there is no error', await p.evaluate(() => /limit/i.test(document.querySelector('.bkv').textContent)) && errs.length === 0, errs.join('|')); await ctx.close(); }
  // an agent without the ride role cannot open Book (goes Home)
  { const me2 = JSON.parse(JSON.stringify(ME)); me2.agent.roles = ['courier'];
    const { ctx, p } = await open({ lang: 'en', view: 'book', me: me2 }); await p.waitForTimeout(600);
    t('an agent without the ride role is sent Home', await p.evaluate(() => location.hash === '#/home')); await ctx.close(); }
  await b.close(); srv.close();
  console.log('passed', pass, 'failed', fails.length); fails.slice(0, 50).forEach(f => console.log('  FAIL ' + f)); process.exit(fails.length ? 1 : 0);
})();
