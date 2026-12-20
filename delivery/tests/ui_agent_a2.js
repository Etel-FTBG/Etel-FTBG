// A2 Agent Home: delivery/login.html in a real browser (Playwright, run by hand; NOT in CI).
// Real page and real files from a local server, fake API. Agent Home: wallet card first, four actions, Today in one line, Bonus is close, no charts (they are under See numbers). Real page and files, fake API.
// wrong password with tries left, too many tries with the wait time, no internet (calm note, typed phone stays), another server error.
//   SHOTS=/some/dir NODE_PATH=/opt/node22/lib/node_modules node delivery/tests/ui_agent_a2.js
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
      let reply = { success: true, data: body.action === 'fa_agent_me' ? (o.me || ME) : body.action === 'fa_agent_dashboard' ? DASH : { referrals: [], payouts: [], rows: [] } };
      if (body.action === 'etelid_login' && o.login) reply = o.login(body);
      r.fulfill({ status: reply.success === false ? 401 : 200, contentType: 'application/json', body: JSON.stringify(reply) }); });
    await p.addInitScript(sd => { window.__seed = sd; }, o.seedMe ? JSON.stringify(o.seedMe) : '');
    await p.addInitScript(([signed, l, th]) => { try { localStorage.setItem('etel_agent_lang', l); localStorage.setItem('theme', th); if (window.__seed) localStorage.setItem('etel_agent_me', window.__seed); if (signed) { localStorage.setItem('etel_token', 'tok'); localStorage.setItem('etel_user', JSON.stringify({ id: 1, name: 'Hana', role: 'customer' })); } } catch (e) {} }, [!!o.view, o.lang || 'am', o.scheme || 'light']);
    await p.goto(HOST + '/delivery/agent/index.html' + (o.view ? '#/' + o.view : ''), { waitUntil: 'load' }); await p.waitForTimeout(1200);
    return { ctx, p, errs, calls };
  }
  const gold = c => { const m = c.match(/\d+/g).map(Number); return m[0] > 230 && m[1] > 180 && m[1] < 210 && m[2] < 80; };   // #F6C22B

  const hex = c => '#' + c.match(/\d+/g).slice(0, 3).map(n => (+n).toString(16).padStart(2, '0')).join('').toUpperCase();
  for (const [scheme, lang, vw] of [['light', 'en', 390], ['dark', 'en', 390], ['light', 'am', 390], ['dark', 'am', 390], ['light', 'en', 320], ['dark', 'am', 320]]) {
    const tag = 'home ' + vw + 'px ' + scheme + ' ' + lang + ': ';
    const { ctx, p, errs, calls } = await open({ scheme, lang, vw, view: 'home' });
    t(tag + 'the wallet card is shown and is navy in light and dark', await p.evaluate(() => { const e = document.querySelector('.hm-wallet'); return !!e && getComputedStyle(e).backgroundColor === 'rgb(6, 18, 48)'; }));
    t(tag + 'order: wallet, then actions, then Today, then Bonus is close', await p.evaluate(() => { const q = s => { const e = document.querySelector(s); return e ? e.getBoundingClientRect().top : 1e9; }; return q('.hm-wallet') < q('.hm-acts') && q('.hm-acts') < q('.hm-today') && q('.hm-today') < q('.hm-box'); }));
    t(tag + 'Ready to take is the first big number and it is 510 in gold', await p.evaluate(() => { const e = document.querySelector('.hm-wallet .count'); return !!e && e.style.getPropertyValue('--n') === '510' && getComputedStyle(e).color === 'rgb(246, 194, 43)' && parseFloat(getComputedStyle(e).fontSize) >= 40; }));
    t(tag + 'the label says Ready to take', lang === 'en' ? /Ready to take/.test(await p.textContent('.hm-wk')) : /[\u1200-\u137F]/.test(await p.textContent('.hm-wk')));
    t(tag + 'Waiting 300, Paid 450 and Total earned 1260 are under it', await p.evaluate(() => Array.from(document.querySelectorAll('.hm-w3 b')).map(b => b.textContent.trim()).join(',') === '300,450,1260'));
    t(tag + 'the payouts button is 44px and goes to Pay (no new money action)', await p.evaluate(() => { const a = document.querySelector('.hm-wbtn'); const r = a.getBoundingClientRect(); return a.getAttribute('href') === '#/pay' && r.height >= 44 && r.width >= 44; }));
    t(tag + 'the hold note is shown', await p.evaluate(() => /7/.test(document.querySelector('.hm-wn').textContent)));
    const hrefs = await p.$$eval('.hm-act', a => a.map(x => x.getAttribute('href')));
    t(tag + 'four actions: QR, Book a ride, Add partner, My badge', JSON.stringify(hrefs) === JSON.stringify(['#/code', '#/book', '#/partners', '#/badge']), JSON.stringify(hrefs));
    t(tag + 'ONE gold button on the page body: Show my QR', await p.evaluate(() => { const g = Array.from(document.querySelectorAll('.app a, .app button')).filter(e => { const m = getComputedStyle(e).backgroundColor.match(/\d+/g).map(Number); return m[0] === 246 && m[1] === 194 && m[2] === 43; }); return g.length === 1 && g[0].classList.contains('main') && g[0].getAttribute('href') === '#/code'; }));
    t(tag + 'each action is at least 44px high with 13px text', await p.evaluate(() => Array.from(document.querySelectorAll('.hm-act')).every(a => a.getBoundingClientRect().height >= 44 && parseFloat(getComputedStyle(a.querySelector('span')).fontSize) >= 13)));
    t(tag + 'Today shows 4 new riders, 3 bookings, 110 earned', await p.evaluate(() => ['hs-riders', 'hs-bookings', 'hs-earned'].map(i => document.getElementById(i).textContent.trim()).join(',') === '4,3,110'));
    t(tag + 'See numbers is a 44px link to #/numbers', await p.evaluate(() => { const a = document.querySelector('.hm-more[href="#/numbers"]'); return !!a && a.getBoundingClientRect().height >= 44; }));
    t(tag + 'Bonus is close shows the closest rider: 2 of 3 trips, days left, bar and +20', await p.evaluate(() => { const b = document.querySelector('.hm-bn'); if (!b) return false; const bar = b.querySelector('.hm-bar'); return /2/.test(b.querySelector('b').textContent) && /3/.test(b.querySelector('b').textContent) && /5/.test(b.querySelector('b').textContent) && bar.getAttribute('aria-valuenow') === '2' && /\+20/.test(b.querySelector('.hm-pill').textContent); }));
    t(tag + 'All riders goes to the Riders tab', await p.evaluate(() => !!document.querySelector('.hm-more[href="#/refs"]')));
    t(tag + 'NO charts and no dashboard on Home', await p.evaluate(() => !document.querySelector('svg.ds-svg, #dash, .ds-chart, .ds-bar')));
    t(tag + 'Home is short (under 1300px high at this width; it was about 1940px)', await p.evaluate(() => document.documentElement.scrollHeight <= 1300), String(await p.evaluate(() => document.documentElement.scrollHeight)));
    t(tag + 'Home asked for the numbers once, for 30 days', calls.filter(c => c.action === 'fa_agent_dashboard').length === 1 && calls.find(c => c.action === 'fa_agent_dashboard').days === 30, JSON.stringify(calls.map(c => c.action)));
    t(tag + 'no gradient, no emoji, all text 13px or more', await p.evaluate(() => { const all = Array.from(document.querySelectorAll('.app *')); return !all.some(e => /gradient/.test(getComputedStyle(e).backgroundImage)) && !/[\u{1F300}-\u{1FAFF}]/u.test(document.body.textContent) && all.filter(e => Array.from(e.childNodes).some(n => n.nodeType === 3 && n.textContent.trim()) && !e.closest('svg')).every(e => parseFloat(getComputedStyle(e).fontSize) >= 13); }));
    t(tag + 'no sideways scroll', await p.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1));
    const bad = await p.evaluate(audit); t(tag + 'every text is AA readable (' + bad.length + ' low)', bad.length === 0, bad.slice(0, 3).join(' | '));
    if (vw === 390 && (lang === 'am' || scheme === 'dark')) await p.screenshot({ path: path.join(SHOTS || '/tmp', 'a2-home-' + scheme + '-' + lang + '.png'), fullPage: true });
    t(tag + 'no page error', errs.length === 0, errs.join('|'));
    await ctx.close();
  }
  // See numbers opens the charts page; Back returns
  { const { ctx, p, errs } = await open({ lang: 'en', view: 'home' });
    await p.click('.hm-more[href="#/numbers"]'); await p.waitForTimeout(1500);
    t('See numbers opens the numbers page with the charts', await p.evaluate(() => location.hash === '#/numbers' && !!document.querySelector('#dash svg') && !!document.querySelector('.hm-back')));
    t('on the numbers page the Home tab stays marked', await p.evaluate(() => document.querySelector('.nav a[aria-current=page]').getAttribute('href') === '#/home'));
    await p.click('.hm-back'); await p.waitForTimeout(700);
    t('Back returns to Home', await p.evaluate(() => location.hash === '#/home' && !!document.querySelector('.hm-wallet')));
    t('numbers page has no page error', errs.length === 0, errs.join('|')); await ctx.close(); }
  // tapping an action goes where it says
  for (const [sel, hash] of [['.hm-act.main', '#/code'], ['.hm-act[href="#/book"]', '#/book'], ['.hm-act[href="#/badge"]', '#/badge'], ['.hm-wbtn', '#/pay']]) {
    const { ctx, p } = await open({ lang: 'en', view: 'home' }); await p.click(sel); await p.waitForTimeout(800);
    t('tapping ' + sel + ' opens ' + hash, await p.evaluate(h => location.hash === h, hash)); await ctx.close();
  }
  // only the partner role: one action, and it is the gold one
  { const me2 = JSON.parse(JSON.stringify(ME)); me2.agent.roles = ['courier'];
    const { ctx, p } = await open({ lang: 'en', view: 'home', me: me2 });
    const hrefs = await p.$$eval('.hm-act', a => a.map(x => x.getAttribute('href')));
    t('an agent with only a partner role gets one action (Add partner), gold, and no Bonus is close', JSON.stringify(hrefs) === '["#/partners"]' && await p.evaluate(() => document.querySelector('.hm-act').classList.contains('main') && !document.querySelector('.hm-box')), JSON.stringify(hrefs)); await ctx.close(); }
  // no role at all: the old note is still there
  { const me3 = JSON.parse(JSON.stringify(ME)); me3.agent.roles = [];
    const { ctx, p } = await open({ lang: 'en', view: 'home', me: me3 });
    t('an agent with no role sees the no-role note', await p.evaluate(() => /no job role/i.test(document.querySelector('.app').textContent) && !document.querySelector('.hm-acts'))); await ctx.close(); }
  // a cancelled trip: the owed line shows and the big number never goes below 0
  { const me4 = JSON.parse(JSON.stringify(ME)); me4.balances.available = -15;
    const { ctx, p } = await open({ lang: 'en', view: 'home', me: me4 });
    t('owed money: a note shows and Ready to take stays at 0', await p.evaluate(() => !!document.querySelector('.hm-owed') && /15/.test(document.querySelector('.hm-owed').textContent) && document.querySelector('.hm-wallet .count').style.getPropertyValue('--n') === '0')); await ctx.close(); }
  // no closest rider yet: a plain sentence instead of the bar
  { const me5 = JSON.parse(JSON.stringify(ME)); me5.progress = null;
    const { ctx, p } = await open({ lang: 'en', view: 'home', me: me5 });
    t('no rider close to a bonus: a plain sentence, no bar', await p.evaluate(() => !!document.querySelector('.hm-none') && !document.querySelector('.hm-bar') && /20/.test(document.querySelector('.hm-none').textContent))); await ctx.close(); }
  // the numbers call fails: Today shows dashes, nothing breaks
  { const { ctx, p, errs } = await open({ lang: 'en', view: 'home', dashFail: true });
    t('numbers call fails: Today shows dashes and there is no error', await p.evaluate(() => ['hs-riders', 'hs-bookings', 'hs-earned'].every(i => document.getElementById(i).textContent.trim() === '\u2013')) && errs.length === 0, errs.join('|')); await ctx.close(); }
  // no signal with a saved copy: Home still opens from the phone's copy, with a banner
  { const { ctx, p, errs } = await open({ lang: 'en', view: 'home', offline: true, seedMe: ME });
    t('no signal: Home opens from the saved copy (wallet shown, offline banner, no error)', !!(await p.$('.hm-wallet')) && !!(await p.$('.banner')) && errs.length === 0, errs.join('|')); await ctx.close(); }
  for (const scheme of ['light', 'dark']) {
    const { ctx, p } = await open({ lang: 'en', view: 'numbers', scheme });
    const bad = await p.evaluate(audit); t('numbers page AA readable ' + scheme + ' (' + bad.length + ' low)', bad.length === 0, bad.slice(0, 3).join(' | ')); await ctx.close();
  }
  await b.close(); srv.close();
  console.log('passed', pass, 'failed', fails.length); fails.slice(0, 50).forEach(f => console.log('  FAIL ' + f)); process.exit(fails.length ? 1 : 0);
})();
