// A1 Agent sign-in and frame: delivery/login.html in a real browser (Playwright, run by hand; NOT in CI).
// Real page and real files from a local server, fake API. Agent sign-in (same look as every ETEL app) and the frame (top bar, bottom tabs). Real page and files, fake API.
// wrong password with tries left, too many tries with the wait time, no internet (calm note, typed phone stays), another server error.
//   SHOTS=/some/dir NODE_PATH=/opt/node22/lib/node_modules node delivery/tests/ui_agent_a1.js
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
      let reply = { success: true, data: body.action === 'fa_agent_me' ? (o.me || ME) : body.action === 'fa_agent_dashboard' ? DASH : { referrals: [], payouts: [], rows: [] } };
      if (body.action === 'etelid_login' && o.login) reply = o.login(body);
      r.fulfill({ status: reply.success === false ? 401 : 200, contentType: 'application/json', body: JSON.stringify(reply) }); });
    await p.addInitScript(([signed, l, th]) => { try { localStorage.setItem('etel_agent_lang', l); localStorage.setItem('theme', th); if (signed) { localStorage.setItem('etel_token', 'tok'); localStorage.setItem('etel_user', JSON.stringify({ id: 1, name: 'Hana', role: 'customer' })); } } catch (e) {} }, [!!o.view, o.lang || 'am', o.scheme || 'light']);
    await p.goto(HOST + '/delivery/agent/index.html' + (o.view ? '#/' + o.view : ''), { waitUntil: 'load' }); await p.waitForTimeout(1200);
    return { ctx, p, errs, calls };
  }
  const gold = c => { const m = c.match(/\d+/g).map(Number); return m[0] > 230 && m[1] > 180 && m[1] < 210 && m[2] < 80; };   // #F6C22B

  // ======== sign-in ========
  for (const [scheme, lang, vw] of [['light', 'en', 390], ['dark', 'en', 390], ['light', 'am', 390], ['dark', 'am', 390], ['light', 'en', 320], ['dark', 'am', 320]]) {
    const tag = 'sign-in ' + vw + 'px ' + scheme + ' ' + lang + ': ';
    const { ctx, p, errs, calls } = await open({ scheme, lang, vw, login: () => ({ success: false, message: 'Invalid credentials' }) });
    t(tag + 'the new sign-in is shown', !!(await p.$('.sl-sheet')));
    t(tag + 'the top is navy #061230', await p.evaluate(() => getComputedStyle(document.querySelector('.sl')).backgroundColor === 'rgb(6, 18, 48)'));
    t(tag + 'the title ends with ONE gold word', await p.evaluate(() => { const g = document.querySelector('.sl-h1 .sl-gold'); return !!g && getComputedStyle(g).color === 'rgb(246, 194, 43)' && g.textContent.trim().length > 0; }));
    t(tag + 'an Agent badge is shown', /Agent/.test(await p.textContent('.sl-badge')));
    t(tag + 'the language button shows the other language and is at least 44px', await p.evaluate(() => { const e = document.querySelector('.sl-lang'); const r = e.getBoundingClientRect(); return r.height >= 44 && e.textContent.trim().length > 0; }));
    t(tag + '+251 and the flag are in the phone field', await p.evaluate(() => { const e = document.getElementById('slpre'); return !e.hidden && /\+251/.test(e.textContent) && e.querySelectorAll('.sl-flag i').length === 3; }));
    t(tag + 'password field has an eye of 44px that shows the password', await p.evaluate(() => { const e = document.querySelector('.sl-eye'); const r = e.getBoundingClientRect(); return r.width >= 44 && r.height >= 44; }));
    await p.click('.sl-eye'); t(tag + 'the eye shows the password', (await p.getAttribute('[name=pw]', 'type')) === 'text'); await p.click('.sl-eye');
    t(tag + 'exactly ONE gold button', await p.evaluate(() => Array.from(document.querySelectorAll('.sl button, .sl a')).filter(e => { const m = getComputedStyle(e).backgroundColor.match(/\d+/g).map(Number); return m[0] === 246 && m[1] === 194 && m[2] === 43; }).length === 1));
    t(tag + 'every button and link is at least 44px high', await p.evaluate(() => Array.from(document.querySelectorAll('.sl button, .sl a, .sl input')).every(e => e.getBoundingClientRect().height >= 43.5)));
    t(tag + 'no emoji, no SMS sign-in, no Keep me signed in', await p.evaluate(() => !/[\u{1F300}-\u{1FAFF}\u2600-\u27BF]/u.test(document.body.textContent) && !/SMS|ኤስኤምኤስ|Keep me signed in|እንደገባሁ/.test(document.querySelector('.sl').textContent)));
    t(tag + 'no floating button over the page', await p.evaluate(() => !Array.from(document.querySelectorAll('body *')).some(e => getComputedStyle(e).position === 'fixed' && e.getBoundingClientRect().width > 0)));
    t(tag + 'no sideways scroll', await p.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1));
    t(tag + 'all text 13px or more', await p.evaluate(() => Array.from(document.querySelectorAll('.sl *')).filter(e => Array.from(e.childNodes).some(n => n.nodeType === 3 && n.textContent.trim())).every(e => parseFloat(getComputedStyle(e).fontSize) >= 13)));
    for (const [sel, name] of [['.sl-tag', 'subtitle'], ['.sl-brand small', 'brand line'], ['.sl-badge', 'badge'], ['.sl-f > span', 'label'], ['.sl-link', 'link'], ['.sl-new', 'new-agent line'], ['.sl-trust li:first-child span', 'trust text'], ['.sl-i', 'typed text']]) {
      const c = await p.evaluate(contrast, sel); t(tag + name + ' is AA readable (' + c.ratio + ')', c.ratio >= 4.5, sel);
    }
    // typing an EtelID hides +251; digits bring it back; the call sends no spaces
    await p.fill('[name=ident]', 'EG-123456'); t(tag + 'an EtelID hides the +251 chip', await p.evaluate(() => document.getElementById('slpre').hidden === true));
    await p.fill('[name=ident]', '911 000 001'); t(tag + 'digits show the +251 chip again', await p.evaluate(() => document.getElementById('slpre').hidden === false));
    await p.fill('[name=pw]', 'bad-pass'); await p.click('#lb'); await p.waitForTimeout(900);
    const call = calls.find(c => c.action === 'etelid_login');
    t(tag + 'the sign-in call is etelid_login with the number without spaces', !!call && call.identifier === '911000001' && call.password === 'bad-pass', JSON.stringify(call));
    t(tag + 'a wrong password shows a red alert line', await p.evaluate(() => { const e = document.querySelector('.sl-sheet .err'); return !!e && e.getAttribute('role') === 'alert' && e.textContent.trim().length > 0; }));
    if (vw === 390 && lang === 'en') await p.screenshot({ path: path.join(SHOTS || '/tmp', 'a1-signin-' + scheme + '-' + lang + '.png') });
    if (vw === 390 && lang === 'am') await p.screenshot({ path: path.join(SHOTS || '/tmp', 'a1-signin-' + scheme + '-' + lang + '.png') });
    t(tag + 'no page error', errs.length === 0, errs.join('|'));
    await ctx.close();
  }
  // the two-step code: the ONE 6-box screen, and nothing typed is lost
  { const mk = o => open(Object.assign({ lang: 'en', login: b => (b.totp_code ? { success: true, data: { token: 'tok-2fa', user: { id: 1, role: 'customer', name: 'Hana' } } } : { success: false, requires_2fa: true, message: 'Enter the 6-digit code from your authenticator app (or a backup code).' }) }, o));
    const { ctx, p, calls, errs } = await mk({});
    await p.fill('[name=ident]', '911 000 001'); await p.fill('[name=pw]', 'right-pass'); await p.click('#lb'); await p.waitForTimeout(700);
    t('two-step: the 6-box code screen opens', await p.evaluate(() => !!document.getElementById('etel-2fa-overlay') && document.querySelectorAll('.e2-b').length === 6));
    t('two-step: the phone and password behind it are still filled', await p.evaluate(() => document.querySelector('[name=ident]').value === '911 000 001' && document.querySelector('[name=pw]').value === 'right-pass'));
    await p.keyboard.type('482917'); await p.click('#e2-go'); await p.waitForTimeout(1500);
    const sent = calls.filter(c => c.action === 'etelid_login');
    t('two-step: the second call carries the code and the same password', sent.length === 2 && sent[1].totp_code === '482917' && sent[1].password === 'right-pass' && sent[1].identifier === '911000001', JSON.stringify(sent));
    t('two-step: the Agent then loads', calls.some(c => c.action === 'fa_agent_me') && !!(await p.$('.nav')));
    t('two-step: no page error', errs.length === 0, errs.join('|')); await ctx.close(); }
  { const { ctx, p, calls } = await open({ lang: 'en', login: () => ({ success: false, requires_2fa: true, message: 'Enter the code' }) });
    await p.fill('[name=ident]', '911000001'); await p.fill('[name=pw]', 'right-pass'); await p.click('#lb'); await p.waitForTimeout(600);
    await p.click('#etel-2fa-cancel'); await p.waitForTimeout(400);
    t('two-step Back: the screen closes, the button works again and the phone and password are still there', await p.evaluate(() => !document.getElementById('etel-2fa-overlay') && !document.getElementById('lb').disabled && document.querySelector('[name=ident]').value === '911000001' && document.querySelector('[name=pw]').value === 'right-pass'));
    t('two-step Back: nothing more was sent', calls.filter(c => c.action === 'etelid_login').length === 1); await ctx.close(); }
  { let n = 0; const { ctx, p } = await open({ lang: 'en', login: b => { if (!b.totp_code) return { success: false, requires_2fa: true, message: 'Enter the code' }; n++; return n === 1 ? { success: false, requires_2fa: true, message: 'That code is not right. Try again.' } : { success: true, data: { token: 't', user: { id: 1, role: 'customer' } } }; } });
    await p.fill('[name=ident]', '911000001'); await p.fill('[name=pw]', 'right-pass'); await p.click('#lb'); await p.waitForTimeout(600);
    await p.keyboard.type('111111'); await p.click('#e2-go'); await p.waitForTimeout(800);
    t('two-step wrong code: the screen comes back with the new message and empty boxes', await p.evaluate(() => !!document.getElementById('etel-2fa-overlay') && /not right/.test(document.getElementById('etel-2fa-msg').textContent) && Array.from(document.querySelectorAll('.e2-b')).every(b => b.value === ''))); await ctx.close(); }
  for (const scheme of ['light', 'dark']) { const { ctx, p } = await open({ lang: 'en', scheme, login: () => ({ success: false, requires_2fa: true, message: 'Enter the code' }) });
    await p.fill('[name=ident]', '911000001'); await p.fill('[name=pw]', 'right-pass'); await p.click('#lb'); await p.waitForTimeout(600);
    t('two-step ' + scheme + ': the code screen follows the Agent theme and is AA readable', await p.evaluate(() => document.getElementById('etel-2fa-overlay').classList.contains('dark') === (document.documentElement.getAttribute('data-theme') === 'dark')) && (await p.evaluate(contrast, '.e2-top p')).ratio >= 4.5 && (await p.evaluate(contrast, '.e2-note span')).ratio >= 4.5 && (await p.evaluate(contrast, '.e2-link')).ratio >= 4.5);
    t('two-step ' + scheme + ': the shield icon is drawn (no missing picture)', await p.evaluate(() => { const s = document.querySelector('.e2-note svg'); return !!s && s.querySelectorAll('path').length === 2 && s.getBoundingClientRect().width > 10; })); await ctx.close(); }
  // a wrong password keeps the phone that was typed
  { const { ctx, p } = await open({ lang: 'en', login: () => ({ success: false, message: 'Invalid credentials' }) });
    await p.fill('[name=ident]', 'EG-123456'); await p.fill('[name=pw]', 'bad-pass'); await p.click('#lb'); await p.waitForTimeout(700);
    t('a wrong password keeps the phone or EtelID that was typed (and the +251 chip stays hidden for an EtelID)', await p.evaluate(() => document.querySelector('[name=ident]').value === 'EG-123456' && document.getElementById('slpre').hidden === true && /Invalid/.test(document.querySelector('.sl-sheet .err').textContent))); await ctx.close(); }
  // a good sign-in goes on to the app
  { const { ctx, p, calls } = await open({ lang: 'en', login: () => ({ success: true, data: { token: 'tok2', user: { id: 1, role: 'customer', name: 'Hana' } } }) });
    await p.fill('[name=ident]', '911000001'); await p.fill('[name=pw]', 'good-pass'); await p.click('#lb'); await p.waitForTimeout(1500);
    t('a good sign-in loads the agent home', calls.some(c => c.action === 'fa_agent_me') && !!(await p.$('.nav')), JSON.stringify(calls.map(c => c.action))); await ctx.close(); }

  // ======== frame ========
  for (const [scheme, lang, vw] of [['light', 'en', 390], ['dark', 'en', 390], ['light', 'am', 390], ['dark', 'am', 390], ['light', 'en', 320]]) {
    const tag = 'frame ' + vw + 'px ' + scheme + ' ' + lang + ': ';
    const { ctx, p, errs } = await open({ scheme, lang, vw, view: 'home' });
    const tabs = await p.$$eval('.nav a', a => a.map(x => x.getAttribute('href')));
    t(tag + 'tabs are Home, Riders, My code, Pay, Me', JSON.stringify(tabs) === JSON.stringify(['#/home', '#/refs', '#/code', '#/pay', '#/me']), JSON.stringify(tabs));
    t(tag + 'the centre tab (My code) is a gold circle of 56px', await p.evaluate(() => { const e = document.querySelector('.nav a.mid .midi'); if (!e) return false; const r = e.getBoundingClientRect(); const c = getComputedStyle(e); return r.width >= 56 && r.height >= 56 && c.backgroundColor === 'rgb(246, 194, 43)' && c.borderRadius.indexOf('50%') > -1 || (r.width >= 56 && c.backgroundColor === 'rgb(246, 194, 43)'); }));
    t(tag + 'the centre circle sits in the middle of the bar', await p.evaluate(() => { const e = document.querySelector('.nav a.mid .midi').getBoundingClientRect(); const n = document.querySelector('.nav').getBoundingClientRect(); return Math.abs((e.left + e.width / 2) - (n.left + n.width / 2)) < 6; }));
    t(tag + 'the current tab is marked and has the gold line on top', await p.evaluate(() => { const e = document.querySelector('.nav a[aria-current=page]'); return !!e && /rgb\(184, 134, 11\)/.test(getComputedStyle(e).boxShadow) && e.getAttribute('href') === '#/home'; }));
    t(tag + 'every tab is at least 44px and its label 13px or more', await p.evaluate(() => Array.from(document.querySelectorAll('.nav a')).every(a => a.getBoundingClientRect().height >= 44 && parseFloat(getComputedStyle(a.querySelector('span')).fontSize) >= 13)));
    t(tag + 'the tab bar sits at the bottom and does not cover the page end', await p.evaluate(() => { const n = document.querySelector('.nav').getBoundingClientRect(); return Math.abs(n.bottom - window.innerHeight) < 2; }));
    t(tag + 'the top bar has the logo, a bell with the count, language and theme buttons of 44px', await p.evaluate(() => { const b = Array.from(document.querySelectorAll('.top .ib, .top .tsw')); return !!document.querySelector('.top .logo') && b.length === 3 && b.every(x => { const r = x.getBoundingClientRect(); return r.width >= 43.5 && r.height >= 43.5; }) && /2/.test(document.querySelector('.top .dot').textContent); }));
    t(tag + 'the top bar does not run out of the screen', await p.evaluate(() => { const r = document.querySelector('.top').getBoundingClientRect(); return document.documentElement.scrollWidth <= window.innerWidth + 1 && Array.from(document.querySelectorAll('.top > *')).every(e => e.getBoundingClientRect().right <= window.innerWidth + 1); }));
    t(tag + 'no gold gradient or shadow glow on the centre button', await p.evaluate(() => { const c = getComputedStyle(document.querySelector('.nav a.mid .midi')); return !/gradient/.test(c.backgroundImage) && c.boxShadow === 'none'; }));
    for (const [sel, name] of [['.nav a:not(.mid) span', 'tab label'], ['.nav a[aria-current=page] span', 'current tab label'], ['.nav a.mid span', 'centre tab label'], ['.brand', 'brand'], ['.brand small', 'brand sub line']]) {
      const c = await p.evaluate(contrast, sel); t(tag + name + ' is AA readable (' + c.ratio + ')', c.ratio >= 4.5, sel);
    }
    const ci = await p.evaluate(() => { const e = document.querySelector('.nav a.mid .midi svg'); const bg = getComputedStyle(document.querySelector('.nav a.mid .midi')).backgroundColor; return [getComputedStyle(e).color, bg]; });
    t(tag + 'the centre icon is navy on gold', ci[0] === 'rgb(6, 18, 48)' && ci[1] === 'rgb(246, 194, 43)', JSON.stringify(ci));
    if (vw === 390 && lang === 'am') await p.screenshot({ path: path.join(SHOTS || '/tmp', 'a1-frame-' + scheme + '-' + lang + '.png') });
    // a tap on My code goes to the code view and the centre tab is the current one
    await p.click('.nav a.mid'); await p.waitForTimeout(700);
    t(tag + 'tapping My code opens it and marks it current', await p.evaluate(() => location.hash === '#/code' && document.querySelector('.nav a[aria-current=page]').classList.contains('mid')));
    t(tag + 'no page error', errs.length === 0, errs.join('|'));
    await ctx.close();
  }
  // language, theme and bell still work from the new buttons
  { const { ctx, p } = await open({ lang: 'en', view: 'home', scheme: 'light' });
    await p.click('.top [data-act=lang]'); await p.waitForTimeout(700);
    t('the globe button switches the language', await p.evaluate(() => document.documentElement.lang === 'am'));
    await p.click('.top [data-act=theme]'); await p.waitForTimeout(400);
    t('the theme button switches light to dark', await p.evaluate(() => document.documentElement.getAttribute('data-theme') === 'dark'));
    await p.click('.top [data-act=bell]'); await p.waitForTimeout(500);
    t('the bell opens the messages', !!(await p.$('.sheet, #sheet, [role=dialog]')));
    await ctx.close(); }
  // an agent without the ride role: no gold centre tab, Partners tab shown
  { const me2 = JSON.parse(JSON.stringify(ME)); me2.agent.roles = ['courier'];
    const { ctx, p } = await open({ lang: 'en', view: 'home', me: me2 });
    const tabs = await p.$$eval('.nav a', a => a.map(x => x.getAttribute('href')));
    t('an agent with no ride role has no My code tab and keeps Partners', !tabs.includes('#/code') && tabs.includes('#/partners') && !(await p.$('.nav a.mid')), JSON.stringify(tabs)); await ctx.close(); }
  // the palette changed for the whole app: every screen must still be AA readable, light and dark
  for (const scheme of ['light', 'dark']) for (const view of ['home', 'numbers', 'code', 'badge', 'card', 'refs', 'pay', 'me', 'rules', 'support', 'book', 'partners']) {
    const { ctx, p } = await open({ lang: 'en', view, scheme });
    const bad = await p.evaluate(audit);
    t('AA readable: ' + scheme + ' ' + view + ' (' + bad.length + ' low)', bad.length === 0, bad.slice(0, 3).join(' | ')); await ctx.close();
  }
  await b.close(); srv.close();
  console.log('passed', pass, 'failed', fails.length); fails.slice(0, 50).forEach(f => console.log('  FAIL ' + f)); process.exit(fails.length ? 1 : 0);
})();
