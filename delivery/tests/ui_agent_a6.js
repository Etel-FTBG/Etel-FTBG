// A6 Agent Pay: delivery/login.html in a real browser (Playwright, run by hand; NOT in CI).
// Real page and real files from a local server, fake API. Pay: navy Ready-to-take card, Telebirr number with Change, next bonus ready, rules line, payout history with Soon / Sent, loading / empty / error states. No withdraw button.
// wrong password with tries left, too many tries with the wait time, no internet (calm note, typed phone stays), another server error.
//   SHOTS=/some/dir NODE_PATH=/opt/node22/lib/node_modules node delivery/tests/ui_agent_a6.js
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
    if (o.noPayJs) await p.route(/pay\.js/, r => r.abort());
    await p.route(/\.php/, r => { let body = {}; try { body = JSON.parse(r.request().postData() || '{}'); } catch (e) {} if (body.action) calls.push(body);
      if (o.offline) return r.abort('internetdisconnected');
      if (body.action === 'fa_agent_referrals') return r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ success: true, data: { referrals: o.refs || [] } }) });
      if (body.action === 'fa_agent_payouts') { if (o.paysFail) return r.fulfill({ status: 500, contentType: 'application/json', body: '{"success":false}' }); if (o.paysSlow) return new Promise(res => setTimeout(() => { r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ success: true, data: { payouts: o.pays || [] } }) }); res(); }, 2500)); return r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ success: true, data: { payouts: o.pays || [] } }) }); }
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

  const PAYS = [{ id: 3, amount: 300, status: 'paid', tx_ref: 'TB123456', paid_at: '2026-12-20 10:00:00', created_at: '2026-12-19 10:00:00' }, { id: 4, amount: 150, status: 'exported', tx_ref: '', paid_at: null, created_at: '2026-12-23 09:00:00' }];
  const REFS = [{ id: 1, rider: '09** *** *21', claimed_at: '2026-12-18 10:00:00', status: 'active', reason: '', earnings: [{ kind: 'first', amount: 30, status: 'pending', reason: '', payable_at: '2026-12-27' }, { kind: 'repeat3', amount: 20, status: 'pending', reason: '', payable_at: '2027-01-05' }], progress: null },
    { id: 2, rider: '09** *** *47', claimed_at: '2026-12-19 10:00:00', status: 'active', reason: '', earnings: [{ kind: 'first', amount: 30, status: 'pending', reason: '', payable_at: '2026-12-27' }], progress: null }];
  const MEB = (bal, extra) => Object.assign({}, ME, { balances: bal, agent: Object.assign({}, ME.agent, { payout_phone: '0911000001' }), rules: Object.assign({}, ME.rules, { min_payout: 50, hold_days: 7 }) }, extra || {});
  const BAL = { total: 1260, pending: 300, available: 510, paid: 450 };

  for (const [scheme, lang, vw] of [['light', 'en', 390], ['dark', 'en', 390], ['light', 'am', 390], ['dark', 'am', 390], ['light', 'en', 320], ['dark', 'am', 320]]) {
    const tag = 'pay ' + vw + 'px ' + scheme + ' ' + lang + ': ';
    const { ctx, p, errs } = await open({ scheme, lang, vw, view: 'pay', pays: PAYS, refs: REFS, me: MEB(BAL) });
    await p.waitForSelector('.pv-it', { timeout: 5000 }).catch(() => {});
    t(tag + 'the screen uses the new look (.pv-card)', !!(await p.$('.pv-card')));
    t(tag + 'order: Ready to take card, Telebirr row, next bonus, rules line, history', await p.evaluate(() => { const q = s => { const e = document.querySelector(s); return e ? e.getBoundingClientRect().top + window.scrollY : 1e9; }; const rows = document.querySelectorAll('.pv-row'); const r0 = rows[0].getBoundingClientRect().top + window.scrollY, r1 = rows[1].getBoundingClientRect().top + window.scrollY; return q('.pv-card') < r0 && r0 < r1 && r1 < q('.pv-note') && q('.pv-note') < q('.pv-h') && q('.pv-h') < q('.pv-it'); }));
    t(tag + 'the card is navy and the money number is gold', await p.evaluate(() => { const c = getComputedStyle(document.querySelector('.pv-card')).backgroundColor; const n = getComputedStyle(document.querySelector('.pv-card .count')).color; return c === 'rgb(6, 18, 48)' && n === 'rgb(246, 194, 43)'; }));
    t(tag + 'Ready to take says 510 and Waiting 300 / Paid 450', await p.evaluate(() => { const x = document.querySelector('.pv-card').innerText.replace(/\s+/g, ' '); return /510/.test(document.querySelector('.pv-card .sr').textContent) && /300/.test(x) && /450/.test(x); }));
    t(tag + 'ready money at or above the minimum says where ETEL sends it', await p.evaluate(lang => document.querySelector('.pv-card .hm-wn').textContent.indexOf('0911000001') > 0, lang));
    t(tag + 'the Telebirr number is shown with a Change link to #/me', await p.evaluate(() => { const r = document.querySelector('.pv-row'); return r.querySelector('b').textContent.trim() === '0911000001' && r.querySelector('a.pv-link').getAttribute('href') === '#/me' && r.querySelector('a.pv-link').getBoundingClientRect().height >= 44; }));
    t(tag + 'the next bonus ready is the earliest waiting date with the amount that day (27 Dec, ETB 60)', await p.evaluate(() => { const r = document.querySelectorAll('.pv-row')[1]; const x = r.textContent.replace(/\s+/g, ' '); return /27/.test(x) && /60/.test(x); }));
    t(tag + 'the rules line has the waiting days and the minimum from the rules (7 days, ETB 50)', await p.evaluate(lang => { const x = document.querySelector('.pv-note').textContent; return /7/.test(x) && /50/.test(x); }, lang));
    t(tag + 'history: two payouts, one Sent (green chip) and one Soon (plain chip)', await p.evaluate(lang => { const it = document.querySelectorAll('.pv-it'); const c = Array.from(it).map(i => i.querySelector('.chip')); return it.length === 2 && c[0].classList.contains('ok') && !c[1].classList.contains('ok') && c[0].textContent.trim() === (lang === 'en' ? 'Sent' : 'ተልኳል') && c[1].textContent.trim() === (lang === 'en' ? 'Soon' : 'በቅርቡ'); }, lang));
    t(tag + 'a sent payout shows its reference', await p.evaluate(() => /TB123456/.test(document.querySelector('.pv-it').textContent)));
    t(tag + 'NO withdraw or "take my money" button, and no new action on the page', await p.evaluate(() => !document.querySelector('.pv-card button, .pv-rows button, [data-act=withdraw], [data-act=payout]') && !/withdraw|take my money/i.test(document.body.innerText)));
    t(tag + 'no percent and no fee wording', await p.evaluate(() => !/\d\s*%|\bfee\b|commission/i.test(document.querySelector('.app').innerText)));
    t(tag + 'one gold FILL only: none on this page (money is gold text on navy)', await p.evaluate(() => { const bad = []; for (const e of document.querySelectorAll('.app *')) { if (e.closest('nav, .nav, .top')) continue; const m = (getComputedStyle(e).backgroundColor.match(/\d+/g) || []).map(Number); if (m[0] > 230 && m[1] > 180 && m[1] < 210 && m[2] < 80 && (m.length < 4 || m[3] > 0.5)) bad.push(e.className); } return bad.length === 0 || bad.join(','); }) === true);
    t(tag + 'no gradient and no glow', await p.evaluate(() => Array.from(document.querySelectorAll('.pv-card, .pv-card *, .pv-row, .pv-it')).every(e => !/gradient/.test(getComputedStyle(e).backgroundImage) && getComputedStyle(e).boxShadow === 'none')));
    t(tag + 'rows and list items are at least 44px; no sideways scroll; no text under 13px', await p.evaluate(() => Array.from(document.querySelectorAll('.pv-row, .pv-it')).every(e => e.getBoundingClientRect().height >= 44) && document.documentElement.scrollWidth <= window.innerWidth + 1 && Array.from(document.querySelectorAll('.app *')).filter(e => Array.from(e.childNodes).some(n => n.nodeType === 3 && n.textContent.trim()) && !e.closest('svg') && !e.closest('.sr') && !e.closest('.nav, nav')).every(e => parseFloat(getComputedStyle(e).fontSize) >= 13)));
    const bad = await p.evaluate(audit); t(tag + 'every text is AA readable', bad.length === 0, bad.slice(0, 4).join(' | '));
    if (SHOTS && vw === 390) await p.screenshot({ path: path.join(SHOTS, 'pay-' + scheme + '-' + lang + '.png'), fullPage: true });
    t(tag + 'no page error', errs.length === 0, errs.join('|')); await ctx.close();
  }

  // the three money states of the card
  { const { ctx, p } = await open({ lang: 'en', view: 'pay', pays: [], refs: [], me: MEB({ total: 30, pending: 0, available: 30, paid: 0 }) }); await p.waitForTimeout(900);
    t('below the minimum: "ETB 20 more to reach ETB 50"', await p.evaluate(() => /20 more to reach ETB 50/.test(document.querySelector('.pv-card .hm-wn').textContent)));
    t('no refs: the Next bonus ready row is simply not shown (nothing guessed)', await p.evaluate(() => document.querySelectorAll('.pv-row').length === 1)); await ctx.close(); }
  { const { ctx, p } = await open({ lang: 'en', view: 'pay', pays: [], refs: [], me: MEB({ total: 0, pending: 0, available: 0, paid: 0 }) }); await p.waitForTimeout(900);
    t('nothing yet: a calm line and the empty history note', await p.evaluate(() => /appear here after the waiting days/.test(document.querySelector('.pv-card .hm-wn').textContent) && /No payouts yet/.test(document.body.innerText))); await ctx.close(); }
  { const { ctx, p } = await open({ lang: 'en', view: 'pay', pays: [], refs: [], me: MEB({ total: -20, pending: 0, available: -20, paid: 0 }) }); await p.waitForTimeout(900);
    t('money owed back: the existing red note, and the number shows 0, never a minus', await p.evaluate(() => /20 from a cancelled trip/.test(document.querySelector('.pv-card .hm-owed').textContent) && !/-/.test(document.querySelector('.pv-card .sr').textContent))); await ctx.close(); }
  // states of the history
  { const { ctx, p } = await open({ lang: 'en', view: 'pay', paysFail: true, refs: [], me: MEB(BAL) }); await p.waitForTimeout(900);
    t('history error: a clear message and Try again; the card above still shows', await p.evaluate(() => !!document.querySelector('.pv-h ~ .err[role=alert]') && !!document.querySelector('[data-act=retry]') && !!document.querySelector('.pv-card'))); await ctx.close(); }
  { const { ctx, p } = await open({ lang: 'en', view: 'pay', paysSlow: true, refs: [], me: MEB(BAL) }); await p.waitForTimeout(400);
    t('history loading: skeleton blocks, the card is already there', await p.evaluate(() => document.querySelectorAll('.pv-h ~ .stack .skel').length >= 1 && !!document.querySelector('.pv-card') && document.querySelectorAll('.pv-it').length === 0)); await ctx.close(); }
  { const { ctx, p } = await open({ lang: 'en', view: 'pay', pays: PAYS, refs: [], me: MEB(BAL), noPayJs: true }); await p.waitForTimeout(1500);
    t('if pay.js cannot load, the old list still shows both payouts', await p.evaluate(() => document.querySelectorAll('.list .li').length === 2 && !document.querySelector('.pv-card'))); await ctx.close(); }
  { const { ctx, p } = await open({ lang: 'en', view: 'pay', pays: PAYS, refs: REFS, me: MEB(BAL) }); await p.waitForSelector('.pv-it');
    await p.click('.pv-link'); await p.waitForTimeout(600);
    t('Change opens Me where the Telebirr number is edited', await p.evaluate(() => location.hash === '#/me' && !!document.querySelector('input[name=payout]')));
    await p.click('.nav a[href="#/pay"]'); await p.waitForTimeout(600);
    t('and back on Pay the screen works again', await p.evaluate(() => !!document.querySelector('.pv-card') && document.querySelectorAll('.pv-it').length === 2));
    t('Home still opens the Pay tab from "My payouts"', await (async () => { await p.click('.nav a[href="#/home"]'); await p.waitForTimeout(500); await p.click('.hm-wbtn'); await p.waitForTimeout(500); return p.evaluate(() => location.hash === '#/pay' && !!document.querySelector('.pv-card')); })()); await ctx.close(); }
  await b.close(); srv.close();
  console.log('passed', pass, 'failed', fails.length); fails.slice(0, 50).forEach(f => console.log('  FAIL ' + f)); process.exit(fails.length ? 1 : 0);
})();
