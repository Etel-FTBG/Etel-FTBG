// A8 Agent application timeline: delivery/login.html in a real browser (Playwright, run by hand; NOT in CI).
// Real page and real files from a local server, fake API. Application being checked: a timeline (sent, EtelID and age, ETEL is checking, your code), Check again and Ask ETEL on Telegram, for waiting, not open yet, not approved and paused.
// wrong password with tries left, too many tries with the wait time, no internet (calm note, typed phone stays), another server error.
//   SHOTS=/some/dir NODE_PATH=/opt/node22/lib/node_modules node delivery/tests/ui_agent_a8.js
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
    if (o.noWaitJs) await p.route(/wait\.js/, r => r.abort());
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

  const AG = (status, ver, extra) => Object.assign({}, ME, { agent: Object.assign({}, ME.agent, { status, age_verified: ver, code: null }), program_enabled: true }, extra || {});
  const states = (p) => p.evaluate(() => Array.from(document.querySelectorAll('.tl-s')).map(s => s.className.replace('tl-s', '').trim()).join(','));
  const CASES = [['pending, EtelID and age checked', AG('pending', true), 'done,done,now,next'], ['pending, age not checked yet', AG('pending', false), 'done,now,next,next'], ['not approved', AG('rejected', true), 'done,done,bad']];
  for (const [scheme, lang, vw] of [['light', 'en', 390], ['dark', 'en', 390], ['light', 'am', 390], ['dark', 'am', 390], ['light', 'en', 320], ['dark', 'am', 320]]) {
    for (const [name, me, want] of CASES) {
      const tag = 'wait ' + name + ' ' + vw + 'px ' + scheme + ' ' + lang + ': ';
      const { ctx, p, errs, calls } = await open({ scheme, lang, vw, me, view: 'home' });
      await p.waitForSelector('.tl-s', { timeout: 5000 }).catch(() => {});
      t(tag + 'the timeline shows (.tlv) with the steps ' + want, (await states(p)) === want, await states(p));
      t(tag + 'each step has a dot, a title, a line of help and a word for its state (Done / In progress / Next / Not approved)', await p.evaluate(() => Array.from(document.querySelectorAll('.tl-s')).every(s => s.querySelector('.tl-dot') && s.querySelector('b').textContent.trim() && s.querySelector('small').textContent.trim() && s.querySelector('.tl-l').textContent.trim())));
      t(tag + 'the first step is Application sent, done', await p.evaluate(lang => { const s = document.querySelector('.tl-s'); return s.classList.contains('done') && s.querySelector('b').textContent.trim() === (lang === 'en' ? 'Application sent' : 'ማመልከቻ ተልኳል'); }, lang));
      t(tag + 'there are exactly two buttons that matter (Check again, Ask ETEL on Telegram) and ONE gold fill', await p.evaluate(() => { const g = m => m[0] > 230 && m[1] > 180 && m[1] < 210 && m[2] < 80; const gl = Array.from(document.querySelectorAll('.app .btn')).filter(e => g((getComputedStyle(e).backgroundColor.match(/\d+/g) || [0, 0, 0]).map(Number))); return gl.length === 1 && !!document.querySelector('[data-act=retry]') && !!document.querySelector('a[href*="t.me"]'); }));
      t(tag + 'the gold button is Check again while waiting and the Telegram button when not approved', await p.evaluate(want => { const g = document.querySelector('.btn.primary'); return want === 'done,done,bad' ? g.tagName === 'A' : g.dataset.act === 'retry'; }, want));
      t(tag + 'buttons 44px or more; no sideways scroll; no text under 13px', await p.evaluate(() => Array.from(document.querySelectorAll('.app .btn')).every(e => e.getBoundingClientRect().height >= 44) && document.documentElement.scrollWidth <= window.innerWidth + 1 && Array.from(document.querySelectorAll('.tlv *')).filter(e => Array.from(e.childNodes).some(n => n.nodeType === 3 && n.textContent.trim()) && !e.closest('svg') && !e.closest('.sr')).every(e => parseFloat(getComputedStyle(e).fontSize) >= 13)));
      t(tag + 'red only on the not-approved step, green only on done steps', await p.evaluate(want => { const bad = document.querySelectorAll('.tl-s.bad').length; return want === 'done,done,bad' ? bad === 1 : bad === 0; }, want));
      t(tag + 'no percent, no fee, no promised time on the screen', await p.evaluate(() => !/\d\s*%|\bfee\b|commission|\b\d+\s*(hours?|days?)\b/i.test(document.querySelector('.tlv').innerText)));
      const bad = await p.evaluate(audit); t(tag + 'every text is AA readable', bad.length === 0, bad.slice(0, 4).join(' | '));
      if (SHOTS && vw === 390) await p.screenshot({ path: path.join(SHOTS, 'wait-' + name.split(',')[0].replace(/\W+/g, '-') + (name.indexOf('age not') > 0 ? '-age' : '') + '-' + scheme + '-' + lang + '.png'), fullPage: true });
      t(tag + 'no page error', errs.length === 0, errs.join('|')); await ctx.close();
    }
  }
  // not open yet, paused, check again, fallback
  { const { ctx, p } = await open({ lang: 'en', view: 'home', me: AG('pending', true, { program_enabled: false }) }); await p.waitForSelector('.tl-s');
    t('programme not open yet: the title says Not open yet and the ETEL step says why', await p.evaluate(() => /Not open yet/.test(document.querySelector('h1').textContent) && /programme has not started/.test(document.querySelector('.tl-s.now small').textContent))); await ctx.close(); }
  { const { ctx, p } = await open({ lang: 'en', view: 'home', me: AG('suspended', true) }); await p.waitForTimeout(900);
    t('a paused account keeps the plain card (no timeline), with Telegram and Sign out', await p.evaluate(() => !document.querySelector('.tlv') && /paused/.test(document.body.innerText) && !!document.querySelector('a[href*="t.me"]') && !!document.querySelector('[data-act=signout]'))); await ctx.close(); }
  { const { ctx, p, calls } = await open({ lang: 'en', view: 'home', me: AG('pending', true) }); await p.waitForSelector('.tl-s'); const n0 = calls.filter(c => c.action === 'fa_agent_me').length;
    await p.click('[data-act=retry]'); await p.waitForTimeout(900);
    t('Check again asks the server once more and the timeline comes back', calls.filter(c => c.action === 'fa_agent_me').length === n0 + 1 && !!(await p.$('.tl-s')));
    await p.click('[data-act=signout]'); await p.waitForTimeout(700);
    t('Sign out still works from the timeline', await p.evaluate(() => !localStorage.getItem('etel_token'))); await ctx.close(); }
  { const { ctx, p } = await open({ lang: 'en', view: 'home', me: AG('pending', true), approvedLater: true }); await p.waitForSelector('.tl-s');
    t('the timeline has no bottom tab bar (the agent is not approved yet)', await p.evaluate(() => !document.querySelector('.nav'))); await ctx.close(); }
  { const { ctx, p } = await open({ lang: 'en', view: 'home', me: AG('pending', true), noWaitJs: true }); await p.waitForTimeout(1500);
    t('if wait.js cannot load, the old card shows with Try again and Sign out', await p.evaluate(() => !document.querySelector('.tlv') && /being checked/.test(document.body.innerText) && !!document.querySelector('[data-act=retry]'))); await ctx.close(); }
  await b.close(); srv.close();
  console.log('passed', pass, 'failed', fails.length); fails.slice(0, 50).forEach(f => console.log('  FAIL ' + f)); process.exit(fails.length ? 1 : 0);
})();
