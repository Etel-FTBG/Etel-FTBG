// A5 Agent My riders: delivery/login.html in a real browser (Playwright, run by hand; NOT in CI).
// Real page and real files from a local server, fake API. My riders: search, filters All / Bonus close / Paid, a card per rider with progress bar, days left and bonus, loading / empty / error / no-match states.
// wrong password with tries left, too many tries with the wait time, no internet (calm note, typed phone stays), another server error.
//   SHOTS=/some/dir NODE_PATH=/opt/node22/lib/node_modules node delivery/tests/ui_agent_a5.js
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
    if (o.noRidersJs) await p.route(/riders\.js/, r => r.abort());
    await p.route(/\.php/, r => { let body = {}; try { body = JSON.parse(r.request().postData() || '{}'); } catch (e) {} if (body.action) calls.push(body);
      if (o.offline) return r.abort('internetdisconnected');
      if (body.action === 'fa_agent_referrals') { if (o.refsFail) return r.fulfill({ status: 500, contentType: 'application/json', body: '{"success":false}' }); if (o.refsSlow) return new Promise(res => setTimeout(() => { r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ success: true, data: { referrals: o.refs || [] } }) }); res(); }, 2500)); return r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ success: true, data: { referrals: o.refs || [] } }) }); }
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

  const REFS = [
    { id: 1, rider: '09** *** *21', claimed_at: '2026-12-18 10:00:00', status: 'active', reason: '', earnings: [{ kind: 'first', amount: 30, status: 'paid', reason: '', payable_at: null }], progress: { trips: 2, need: 3, days_left: 5 } },
    { id: 2, rider: '09** *** *47', claimed_at: '2026-12-19 10:00:00', status: 'active', reason: '', earnings: [{ kind: 'first', amount: 30, status: 'pending', reason: '', payable_at: '2026-12-26' }], progress: { trips: 1, need: 3, days_left: 20 } },
    { id: 3, rider: '09** *** *90', claimed_at: '2026-12-10 10:00:00', status: 'active', reason: '', earnings: [{ kind: 'first', amount: 30, status: 'paid', reason: '', payable_at: null }, { kind: 'repeat3', amount: 20, status: 'paid', reason: '', payable_at: null }], progress: null },
    { id: 4, rider: '09** *** *05', claimed_at: '2026-12-22 10:00:00', status: 'waiting', reason: '', earnings: [], progress: null },
    { id: 5, rider: '09** *** *33', claimed_at: '2026-11-01 10:00:00', status: 'expired', reason: '', earnings: [], progress: null },
    { id: 6, rider: '09** *** *68', claimed_at: '2026-12-20 10:00:00', status: 'active', reason: '', earnings: [{ kind: 'first', amount: 30, status: 'paid', reason: '', payable_at: null }], progress: { trips: 3, need: 3, days_left: 0 } }];

  for (const [scheme, lang, vw] of [['light', 'en', 390], ['dark', 'en', 390], ['light', 'am', 390], ['dark', 'am', 390], ['light', 'en', 320], ['dark', 'am', 320]]) {
    const tag = 'riders ' + vw + 'px ' + scheme + ' ' + lang + ': ';
    const { ctx, p, errs } = await open({ scheme, lang, vw, view: 'refs', refs: REFS });
    await p.waitForSelector('.rd-row', { timeout: 5000 }).catch(() => {});
    t(tag + 'the screen is shown inside .rdv', !!(await p.$('.rdv')));
    t(tag + 'order: title, count, search, filters, riders', await p.evaluate(() => { const q = s => { const e = document.querySelector(s); return e ? e.getBoundingClientRect().top + window.scrollY : 1e9; }; return q('h1') < q('#rd-count') && q('#rd-count') < q('#rd-q') && q('#rd-q') < q('#rd-chips') && q('#rd-chips') < q('.rd-row'); }));
    t(tag + 'six riders are listed', (await p.$$('.rd-row')).length === 6);
    t(tag + 'three filters, each with its count (All 6, Bonus close 2, Paid 3)', await p.evaluate(() => Array.from(document.querySelectorAll('.rd-chip')).map(c => c.querySelector('b').textContent).join(',') === '6,2,3'));
    t(tag + 'All is pressed first; the pressed chip uses the gold line and tint, not a gold fill', await p.evaluate(() => { const c = document.querySelector('.rd-chip[data-act=rd-f-all]'); const m = getComputedStyle(c).backgroundColor.match(/\d+/g).map(Number); return c.getAttribute('aria-pressed') === 'true' && !(m[0] > 230 && m[1] > 180 && m[1] < 210 && m[2] < 80) && /184, 134, 11/.test(getComputedStyle(c).borderTopColor); }));
    t(tag + 'the search field is 52px high, 16px text, with a label for screen readers', await p.evaluate(() => { const i = document.getElementById('rd-q'); return i.getBoundingClientRect().height >= 51 && parseFloat(getComputedStyle(i).fontSize) >= 16 && !!i.closest('label').querySelector('.sr').textContent.trim(); }));
    t(tag + 'the first rider shows "2 of 3 trips", the days left and the bonus from the rules', await p.evaluate(lang => { const x = document.querySelector('.rd-row').textContent; return lang === 'en' ? /2 of 3 trips/.test(x) && /5 days left/.test(x) && /Bonus ETB 20/.test(x) : /2 ከ 3 ጉዞዎች/.test(x) && /5 ቀን ቀርቷል/.test(x) && /ቦነስ ብር 20/.test(x); }, lang));
    t(tag + 'the bar is a progressbar with the right numbers and a 67% fill', await p.evaluate(() => { const b = document.querySelector('.rd-bar'); return b.getAttribute('role') === 'progressbar' && b.getAttribute('aria-valuenow') === '2' && b.getAttribute('aria-valuemax') === '3' && Math.abs(b.querySelector('i').getBoundingClientRect().width / b.getBoundingClientRect().width - 0.67) < 0.05; }));
    t(tag + 'a rider on the last day says Last day', await p.evaluate(lang => document.body.innerText.indexOf(lang === 'en' ? 'Last day' : 'የመጨረሻ ቀን') > 0, lang));
    t(tag + 'every rider shows a status or progress, and the phone stays masked', await p.evaluate(() => Array.from(document.querySelectorAll('.rd-row')).every(r => r.querySelector('.rd-bar, .chip')) && Array.from(document.querySelectorAll('.rd-row .rd-m > b')).every(b => /\*/.test(b.textContent))));
    t(tag + 'no percent and no fee wording anywhere on the screen', await p.evaluate(() => !/\d\s*%|fee|commission/i.test(document.querySelector('.rdv').innerText)));
    t(tag + 'chips and search are at least 44px high', await p.evaluate(() => Array.from(document.querySelectorAll('.rd-chip, #rd-q')).every(e => e.getBoundingClientRect().height >= 44)));
    t(tag + 'no gradient, no glow and no gold fill inside the screen', await p.evaluate(() => { const bad = []; for (const e of document.querySelectorAll('.rdv, .rdv *')) { const cs = getComputedStyle(e); if (/gradient/.test(cs.backgroundImage)) bad.push('grad'); if (cs.boxShadow !== 'none') bad.push('shadow ' + e.className); const m = (cs.backgroundColor.match(/\d+/g) || []).map(Number); if (m[0] > 230 && m[1] > 180 && m[1] < 210 && m[2] < 80 && (m.length < 4 || m[3] > 0.5)) bad.push('gold ' + e.className); } return bad.length === 0 || bad.join(','); }) === true);
    t(tag + 'no sideways scroll', await p.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1));
    t(tag + 'no text under 13px', await p.evaluate(() => Array.from(document.querySelectorAll('.rdv *')).filter(e => Array.from(e.childNodes).some(n => n.nodeType === 3 && n.textContent.trim()) && !e.closest('svg') && !e.closest('.sr')).every(e => parseFloat(getComputedStyle(e).fontSize) >= 13)));
    const bad = await p.evaluate(audit); t(tag + 'every text is AA readable', bad.length === 0, bad.slice(0, 4).join(' | '));
    if (SHOTS && vw === 390) await p.screenshot({ path: path.join(SHOTS, 'riders-' + scheme + '-' + lang + '.png'), fullPage: true });
    t(tag + 'no page error', errs.length === 0, errs.join('|')); await ctx.close();
  }

  // filters and search (in place: the page is not redrawn)
  { const { ctx, p, errs } = await open({ lang: 'en', view: 'refs', refs: REFS }); await p.waitForSelector('.rd-row');
    const ids = () => p.evaluate(() => Array.from(document.querySelectorAll('.rd-row .rd-m > b')).map(b => b.textContent.replace(/\D/g, '')).join(','));
    await p.click('[data-act=rd-f-close]'); await p.waitForTimeout(150);
    t('Bonus close shows the riders with one more trip or all trips done (2 of 3 and 3 of 3)', (await ids()) === '0921,0968', await ids());
    t('the pressed chip follows the filter', await p.evaluate(() => document.querySelector('[data-act=rd-f-close]').getAttribute('aria-pressed') === 'true' && document.querySelector('[data-act=rd-f-all]').getAttribute('aria-pressed') === 'false'));
    await p.click('[data-act=rd-f-paid]'); await p.waitForTimeout(150);
    t('Paid shows the riders with a paid bonus (#1, #3, #6)', (await ids()) === '0921,0990,0968', await ids());
    await p.click('[data-act=rd-f-all]'); await p.fill('#rd-q', '47'); await p.waitForTimeout(150);
    t('search by the visible digits keeps one rider', (await ids()) === '0947', await ids());
    t('typing does not lose the focus or the text', await p.evaluate(() => document.activeElement.id === 'rd-q' && document.getElementById('rd-q').value === '47'));
    await p.fill('#rd-q', '0921'); await p.waitForTimeout(150);
    t('search with the leading digits and the last two works', (await ids()) === '0921', await ids());
    await p.fill('#rd-q', '99999'); await p.waitForTimeout(150);
    t('no match: a calm note and no rows', await p.evaluate(() => /No riders match/.test(document.body.innerText) && document.querySelectorAll('.rd-row').length === 0));
    await p.fill('#rd-q', ''); await p.click('[data-act=rd-f-close]'); await p.fill('#rd-q', '47'); await p.waitForTimeout(150);
    t('filter and search work together (47 is not bonus close)', await p.evaluate(() => /No riders match/.test(document.body.innerText)));
    t('no page error', errs.length === 0, errs.join('|')); await ctx.close(); }

  // states
  { const { ctx, p } = await open({ lang: 'en', view: 'refs', refs: [] }); await p.waitForTimeout(600);
    t('no riders yet: the existing note shows, no search box', await p.evaluate(() => /No riders yet/.test(document.body.innerText) && !document.getElementById('rd-q'))); await ctx.close(); }
  { const { ctx, p } = await open({ lang: 'en', view: 'refs', refsFail: true }); await p.waitForTimeout(900);
    t('server error: a clear message and a Try again button', await p.evaluate(() => !!document.querySelector('.err[role=alert]') && !!document.querySelector('[data-act=retry]'))); await ctx.close(); }
  { const { ctx, p } = await open({ lang: 'en', view: 'refs', refs: REFS, refsSlow: true }); await p.waitForTimeout(300);
    t('while loading: skeleton blocks, no rider yet', await p.evaluate(() => document.querySelectorAll('.skel, [aria-busy=true] .av').length >= 1 && document.querySelectorAll('.rd-row').length === 0)); await ctx.close(); }
  { const { ctx, p } = await open({ lang: 'en', view: 'refs', refs: REFS, noRidersJs: true }); await p.waitForTimeout(1500);
    t('if riders.js cannot load, the old plain list still shows all riders', await p.evaluate(() => document.querySelectorAll('.list .li').length === 6)); await ctx.close(); }
  { const { ctx, p } = await open({ lang: 'en', view: 'refs', refs: REFS }); await p.waitForSelector('.rd-row'); await p.click('.nav a[href="#/home"]'); await p.waitForTimeout(500); await p.click('.nav a[href="#/refs"]'); await p.waitForTimeout(500);
    t('going away and back keeps the screen working', await p.evaluate(() => document.querySelectorAll('.rd-row').length === 6 && !!document.getElementById('rd-q'))); await ctx.close(); }
  await b.close(); srv.close();
  console.log('passed', pass, 'failed', fails.length); fails.slice(0, 50).forEach(f => console.log('  FAIL ' + f)); process.exit(fails.length ? 1 : 0);
})();
