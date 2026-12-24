// A7 Agent Partners: delivery/login.html in a real browser (Playwright, run by hand; NOT in CI).
// Real page and real files from a local server, fake API. Register a partner (the hub): what you earn per kind, the three counts, the partner list with status chips; the wizard still opens.
// wrong password with tries left, too many tries with the wait time, no internet (calm note, typed phone stays), another server error.
//   SHOTS=/some/dir NODE_PATH=/opt/node22/lib/node_modules node delivery/tests/ui_agent_a7.js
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
      if (body.action === 'fa_partner_list') { if (o.ptFail) return r.fulfill({ status: 500, contentType: 'application/json', body: '{"success":false}' }); return r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ success: true, data: { partners: o.partners || [], counts: o.counts || {}, fees: { courier: 100, driver: 150, shop: 200 }, shop_min_items: 5, pay_days: 7, earned: o.earned || 0, allowed_kinds: o.allowed || ['courier', 'driver', 'shop'] } }) }); }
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

  const PL = [{ id: 1, kind: 'courier', name: 'Abel Tesfaye', phone: '0911000011', status: 'approved', fee_amount: 100, vehicle: 'motorcycle', item_count: 0, updated_at: '2026-12-20 10:00:00' },
    { id: 2, kind: 'shop', name: 'Hana Cafe', phone: '0911000012', status: 'submitted', fee_amount: 0, vehicle: '', item_count: 6, updated_at: '2026-12-22 10:00:00' },
    { id: 3, kind: 'driver', name: 'Dawit K', phone: '0911000013', status: 'changes', decision_note: 'The licence photo is blurry.', vehicle: 'bajaj', item_count: 0, updated_at: '2026-12-21 10:00:00' },
    { id: 4, kind: 'courier', name: 'Sara M', phone: '0911000014', status: 'draft', vehicle: 'car', item_count: 0, updated_at: '2026-12-23 08:00:00' },
    { id: 5, kind: 'driver', name: 'Mulu B', phone: '0911000015', status: 'rejected', decision_note: 'Not eligible.', vehicle: 'car', item_count: 0, updated_at: '2026-12-15 08:00:00' }];
  const COUNTS = { submitted: 1, changes: 1, approved: 1 };
  for (const [scheme, lang, vw] of [['light', 'en', 390], ['dark', 'en', 390], ['light', 'am', 390], ['dark', 'am', 390], ['light', 'en', 320], ['dark', 'am', 320]]) {
    const tag = 'partners ' + vw + 'px ' + scheme + ' ' + lang + ': ';
    const { ctx, p, errs } = await open({ scheme, lang, vw, view: 'partners', partners: PL, counts: COUNTS, earned: 100 });
    await p.waitForSelector('.pt-it', { timeout: 6000 }).catch(() => {});
    t(tag + 'the hub is inside .ptv and the three kinds are shown (courier, driver, shop)', await p.evaluate(() => !!document.querySelector('.ptv') && Array.from(document.querySelectorAll('.pt-kind')).length === 3));
    t(tag + 'each kind shows what you earn, from the server (100, 150, 200) in gold text', await p.evaluate(() => { const v = Array.from(document.querySelectorAll('.pt-fee b')).map(b => b.textContent.replace(/\D/g, '')).join(','); const c = getComputedStyle(document.querySelector('.pt-fee b')).color; return v === '100,150,200' && (c === 'rgb(138, 97, 0)' || c === 'rgb(246, 194, 43)'); }));
    t(tag + 'the Start buttons are plain with a gold line, NOT gold fills (three equal choices)', await p.evaluate(() => Array.from(document.querySelectorAll('.pt-go')).every(b => { const m = getComputedStyle(b).backgroundColor.match(/\d+/g).map(Number); return !(m[0] > 230 && m[1] > 180 && m[1] < 210 && m[2] < 80 && (m.length < 4 || m[3] > 0.5)) && /184, 134, 11/.test(getComputedStyle(b).borderTopColor) && b.getBoundingClientRect().height >= 44; })));
    t(tag + 'the old hooks stay (data-act pt-new with data-k, .pt-kt b, pictures)', await p.evaluate(() => document.querySelectorAll('[data-act=pt-new][data-k]').length === 3 && document.querySelectorAll('.pt-kt b').length === 3 && document.querySelectorAll('.pt-ki').length === 3));
    t(tag + 'the three counts: Waiting 2, Approved 1, Earned 100', await p.evaluate(() => Array.from(document.querySelectorAll('.bk b')).map(b => b.textContent.trim()).join(',') === '2,1,100'));
    t(tag + 'five partners are listed with a status chip each', await p.evaluate(() => document.querySelectorAll('.pt-it').length === 5 && Array.from(document.querySelectorAll('.pt-it')).every(i => i.querySelector('.chip'))));
    t(tag + 'status colours: approved green, with ETEL amber, changes needed amber (a to-do, not an error), refused red, draft plain', await p.evaluate(() => { const c = Array.from(document.querySelectorAll('.pt-it')).map(i => i.querySelector('.chip').className.replace('chip', '').trim()); return c.join(',') === 'ok,warn,warn,,bad'; }));
    t(tag + 'the note from ETEL shows under a partner that needs changes', await p.evaluate(() => /licence photo is blurry/.test(document.body.innerText)));
    t(tag + 'a draft has a Continue button and a partner needing changes has Fix and resend (44px)', await p.evaluate(() => { const b = Array.from(document.querySelectorAll('.pt-it [data-act=pt-open]')); return b.length === 2 && b.every(x => x.getBoundingClientRect().height >= 44); }));
    t(tag + 'no gold line on top of the kind cards (the old card accent is off)', await p.evaluate(() => Array.from(document.querySelectorAll('.pt-kind')).every(c => getComputedStyle(c, '::before').display === 'none' || getComputedStyle(c, '::before').content === 'none')));
    t(tag + 'every partner row keeps a readable name column (at least 140px wide, the name on one or two lines) and the buttons never squeeze it', await p.evaluate(() => Array.from(document.querySelectorAll('.pt-it .m')).every(m => m.getBoundingClientRect().width >= 140 && m.querySelector('b').getBoundingClientRect().height < 50)));
    t(tag + 'no percent and no fee wording', await p.evaluate(() => !/\d\s*%|\bfee\b|commission/i.test(document.querySelector('.ptv').innerText)));
    t(tag + 'no gold fill (except the small Earned money dot), gradient or glow inside the hub', await p.evaluate(() => { const bad = []; for (const e of document.querySelectorAll('.ptv, .ptv *')) { if (e.matches('.bk i')) continue; const cs = getComputedStyle(e);   // the small Earned dot is money, so it may be gold
      if (/gradient/.test(cs.backgroundImage)) bad.push('grad'); if (cs.boxShadow !== 'none') bad.push('shadow ' + e.className); const m = (cs.backgroundColor.match(/\d+/g) || []).map(Number); if (m[0] > 230 && m[1] > 180 && m[1] < 210 && m[2] < 80 && (m.length < 4 || m[3] > 0.5)) bad.push('gold ' + e.className); } return bad.length === 0 || bad.join(','); }) === true);
    t(tag + 'no sideways scroll; no text under 13px', await p.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1 && Array.from(document.querySelectorAll('.ptv *')).filter(e => Array.from(e.childNodes).some(n => n.nodeType === 3 && n.textContent.trim()) && !e.closest('svg') && !e.closest('.sr')).every(e => parseFloat(getComputedStyle(e).fontSize) >= 13)));
    const bad = await p.evaluate(audit); t(tag + 'every text is AA readable', bad.length === 0, bad.slice(0, 4).join(' | '));
    if (SHOTS && vw === 390) await p.screenshot({ path: path.join(SHOTS, 'partners-' + scheme + '-' + lang + '.png'), fullPage: true });
    t(tag + 'no page error', errs.length === 0, errs.join('|')); await ctx.close();
  }
  // the wizard still opens and goes back
  { const { ctx, p, errs } = await open({ lang: 'en', view: 'partners', partners: [], counts: {} }); await p.waitForSelector('.pt-kind');
    t('no partners yet: the calm note shows and the three kinds still show', await p.evaluate(() => /Nobody yet/.test(document.body.innerText) && document.querySelectorAll('.pt-kind').length === 3));
    await p.click('[data-act=pt-new][data-k=courier]'); await p.waitForSelector('#pt-name', { timeout: 4000 }).catch(() => {});
    t('Start opens the registration form (name field, step bar) and it is NOT inside .ptv', await p.evaluate(() => !!document.getElementById('pt-name') && !!document.querySelector('.pt-bar') && !document.querySelector('.ptv')));
    t('no page error', errs.length === 0, errs.join('|')); await ctx.close(); }
  { const { ctx, p } = await open({ lang: 'en', view: 'partners', ptFail: true }); await p.waitForTimeout(1200);
    t('server error: a clear message and a Try again button', await p.evaluate(() => !!document.querySelector('.err[role=alert]') && !!document.querySelector('[data-act=pt-reload]'))); await ctx.close(); }
  { const { ctx, p } = await open({ lang: 'en', view: 'partners', partners: PL, counts: COUNTS, allowed: ['driver'] }); await p.waitForSelector('.pt-kind');
    t('an agent allowed one kind only sees that kind', await p.evaluate(() => document.querySelectorAll('.pt-kind').length === 1 && document.querySelector('.pt-go').dataset.k === 'driver')); await ctx.close(); }
  await b.close(); srv.close();
  console.log('passed', pass, 'failed', fails.length); fails.slice(0, 50).forEach(f => console.log('  FAIL ' + f)); process.exit(fails.length ? 1 : 0);
})();
