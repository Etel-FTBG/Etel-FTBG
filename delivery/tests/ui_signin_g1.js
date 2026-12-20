// G1 sign-in card (L1, L2, L3): delivery/login.html in a real browser (Playwright, run by hand; NOT in CI).
// Real page and real files from a local server, fake API. Light and dark come ONLY from the phone setting (colorScheme), Amharic from the phone
// language. 390px phone and 320px. Checks what the person sees AND that the sign-in still sends the same thing.
//   SHOTS=/some/dir NODE_PATH=/opt/node22/lib/node_modules node delivery/tests/ui_signin_g1.js
const { chromium } = require('playwright'); const http = require('http'); const fs = require('fs'); const path = require('path');
let pass = 0; const fails = []; const t = (n, c, x) => { if (c) pass++; else fails.push(n + (x ? ' -> ' + x : '')); };
const ROOT = path.join(__dirname, '..', '..'); const SHOTS = process.env.SHOTS || ''; if (SHOTS) fs.mkdirSync(SHOTS, { recursive: true });
const MIME = { '.html': 'text/html', '.js': 'application/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp', '.woff2': 'font/woff2' };
const srv = http.createServer((q, r) => { const u = decodeURIComponent(q.url.split('?')[0]).replace(/\.\./g, ''); fs.readFile(path.join(ROOT, u), (e, d) => { if (e) { r.statusCode = 404; r.end(); } else { r.setHeader('Content-Type', MIME[path.extname(u)] || 'application/octet-stream'); r.end(d); } }); });

const contrast = (sel, bgSel) => {
  const parse = s => { const m = s.match(/[\d.]+/g) || []; return { r: +m[0] || 0, g: +m[1] || 0, b: +m[2] || 0, a: m.length > 3 ? +m[3] : 1 }; };
  const over = (top, bot) => ({ r: top.r * top.a + bot.r * (1 - top.a), g: top.g * top.a + bot.g * (1 - top.a), b: top.b * top.a + bot.b * (1 - top.a), a: 1 });
  const lum = c => { const f = v => { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); }; return 0.2126 * f(c.r) + 0.7152 * f(c.g) + 0.0722 * f(c.b); };
  const el = document.querySelector(sel); if (!el) return { missing: true };
  const layers = []; for (let e = el; e; e = e.parentElement) { const c = parse(getComputedStyle(e).backgroundColor); if (c.a > 0) layers.push(c); if (c.a >= 0.999) break; }
  let bg = { r: 255, g: 255, b: 255, a: 1 }; for (let i = layers.length - 1; i >= 0; i--) bg = over(layers[i], bg);
  const fg = over(parse(getComputedStyle(el).color), bg); const L1 = lum(fg), L2 = lum(bg);
  return { ratio: Math.round((Math.max(L1, L2) + 0.05) / (Math.min(L1, L2) + 0.05) * 10) / 10 };
};
const info = sel => { const e = document.querySelector(sel); if (!e) return { missing: true, vis: false, w: 0, h: 0, fs: 0, text: '', bg: '' }; const r = e.getBoundingClientRect(), cs = getComputedStyle(e); return { w: r.width, h: r.height, x: r.left, y: r.top, bg: cs.backgroundColor, color: cs.color, fs: parseFloat(cs.fontSize), disp: cs.display, vis: r.width > 0 && r.height > 0 && cs.visibility !== 'hidden' && cs.display !== 'none', text: (e.textContent || '').trim() }; };

(async () => {
  await new Promise(res => srv.listen(0, '127.0.0.1', res)); const HOST = 'http://127.0.0.1:' + srv.address().port; const b = await chromium.launch();
  async function open(qs, o) {
    o = o || {};
    const ctx = await b.newContext({ viewport: { width: o.vw || 390, height: 844 }, serviceWorkers: 'block', colorScheme: o.scheme || 'light', locale: o.locale || 'en-US' });
    if (o.store) await ctx.addInitScript(s => { try { for (const k in s) localStorage.setItem(k, s[k]); } catch (e) {} }, o.store);
    const p = await ctx.newPage(); const errs = []; const calls = []; p.on('pageerror', e => errs.push(e.message));
    await p.route(/maps\.googleapis|cdnjs|jsdelivr/, r => r.abort());
    await p.route(/\.php/, r => { let body = {}; try { body = JSON.parse(r.request().postData() || '{}'); } catch (e) {} if (body.action) calls.push(body); r.fulfill({ contentType: 'application/json', body: JSON.stringify(o.api ? o.api(body) : { success: true, data: {} }) }); });
    await p.goto(HOST + '/delivery/login.html' + (qs || ''), { waitUntil: 'load' }); await p.waitForTimeout(1200);
    return { ctx, p, errs, calls };
  }

  // ---- L1 / L2 / L3: the card, light + dark from the phone, English + Amharic from the phone language
  for (const vw of [390, 320]) for (const scheme of ['light', 'dark']) for (const lang of ['en', 'am']) {
    if (vw === 320 && lang === 'am' && scheme === 'dark') continue;
    const tag = 'L ' + vw + 'px ' + scheme + ' ' + (lang === 'am' ? 'Amharic phone' : 'English phone') + ': ';
    const { ctx, p, errs } = await open('', { vw, scheme, locale: lang === 'am' ? 'am-ET' : 'en-US' });
    const top = await p.evaluate(info, '.si-top'), sheet = await p.evaluate(info, '.si-sheet');
    t(tag + 'navy top (#061230)', top && top.bg === 'rgb(6, 18, 48)', JSON.stringify(top && top.bg));
    t(tag + (scheme === 'dark' ? 'card is carbon (#0D0F14) because the phone is dark' : 'card is white because the phone is light'), sheet && sheet.bg === (scheme === 'dark' ? 'rgb(13, 15, 20)' : 'rgb(255, 255, 255)'), JSON.stringify(sheet && sheet.bg));
    t(tag + 'body class follows the phone', await p.evaluate(s => document.body.classList.contains('dark-theme') === (s === 'dark'), scheme));
    const gold = await p.evaluate(() => Array.from(document.querySelectorAll('#del-card-title .si-gold')).map(e => ({ txt: e.textContent.trim(), color: getComputedStyle(e).color })));
    t(tag + 'the title has exactly ONE gold word (#F6C22B)', gold.length === 1 && gold[0].color === 'rgb(246, 194, 43)' && gold[0].txt.length > 0, JSON.stringify(gold));
    const title = await p.evaluate(() => document.getElementById('del-card-title').textContent.trim());
    t(tag + 'title is "Welcome back" (EN) or the Amharic words', lang === 'en' ? /^Welcome back$/.test(title) : /[\u1200-\u137F]/.test(title), title);
    const tc = await p.evaluate(contrast, '#del-card-title'), gc = await p.evaluate(contrast, '#del-card-title .si-gold'), sc = await p.evaluate(contrast, '#del-card-sub');
    t(tag + 'title, gold word and subtitle are readable on navy (AA)', tc.ratio >= 4.5 && gc.ratio >= 4.5 && sc.ratio >= 4.5, JSON.stringify([tc, gc, sc]));
    const prefix = await p.evaluate(info, '#si-prefix');
    t(tag + '+251 and the flag are already in the phone field', prefix && prefix.vis && /\+251/.test(prefix.text) && (await p.evaluate(() => !!document.querySelector('#si-prefix .si-flag'))), JSON.stringify(prefix));
    const flag = await p.evaluate(() => { const f = document.querySelector('#si-prefix .si-flag'); if (!f) return null; const cs = getComputedStyle(f); return { w: f.getBoundingClientRect().width, bgi: cs.backgroundImage, html: f.innerHTML.length }; });
    t(tag + 'the flag is drawn (no emoji, no gradient)', flag && flag.w >= 18 && !/gradient/.test(flag.bgi) && !/[\u{1F1E6}-\u{1F1FF}]/u.test(await p.evaluate(() => document.body.innerText)), JSON.stringify(flag));
    const btns = await p.evaluate(() => Array.from(document.querySelectorAll('button, a')).filter(e => { const r = e.getBoundingClientRect(), cs = getComputedStyle(e); return r.width > 0 && r.height > 0 && cs.display !== 'none' && cs.backgroundColor === 'rgb(246, 194, 43)'; }).map(e => e.id || e.className));
    t(tag + 'ONE gold button on the page', btns.length === 1 && btns[0] === 'del-etelid-btn', JSON.stringify(btns));
    const mb = await p.evaluate(info, '#del-etelid-btn');
    t(tag + 'main button: text "Sign in" / ግባ, 44px or more, 16px or more', mb && mb.h >= 47 && mb.fs >= 16 && (lang === 'en' ? mb.text === 'Sign in' : /[\u1200-\u137F]/.test(mb.text)), JSON.stringify(mb));
    const mc = await p.evaluate(contrast, '#del-etelid-btn'); t(tag + 'main button text AA', mc.ratio >= 4.5, JSON.stringify(mc));
    for (const [sel, name] of [['#inp-phone', 'phone field'], ['#inp-pw', 'password field'], ['.del-pw-toggle', 'eye button'], ['.del-forgot-link', 'Forgot password link'], ['#si-create', 'Create your EtelID link'], ['#del-help-link', 'Help link']]) {
      const i = await p.evaluate(info, sel); t(tag + name + ' is visible and at least 44px high', i && i.vis && i.h >= 43.5, JSON.stringify(i));
    }
    for (const sel of ['.del-forgot-link', '#si-create', '#del-help-link', '#si-secure span.si-secure-txt', '.del-af-label', '.si-new']) { const c = await p.evaluate(contrast, sel); t(tag + sel + ' text is AA', !c.missing && c.ratio >= 4.5, JSON.stringify(c)); }
    t(tag + 'trust row says Secure EtelID and has Help', await p.evaluate(() => { const s = document.getElementById('si-secure'); return !!s && !!s.querySelector('.si-secure-txt') && !!s.querySelector('#del-help-link') && !!s.querySelector('svg'); }));
    t(tag + 'role buttons are not shown by default', (await p.evaluate(() => Array.from(document.querySelectorAll('.del-rtab')).filter(e => e.getBoundingClientRect().height > 0).length)) === 0);
    t(tag + 'no fixed (floating) element, no sideways scroll', await p.evaluate(() => !Array.from(document.querySelectorAll('body *')).some(e => { const cs = getComputedStyle(e); return cs.position === 'fixed' && e.getBoundingClientRect().width > 0 && cs.display !== 'none'; }) && document.documentElement.scrollWidth <= window.innerWidth + 1));
    t(tag + 'language button is in the top bar (inside the navy top)', await p.evaluate(() => { const l = document.getElementById('etel-lang-btn'), tp = document.querySelector('.si-top'); if (!l || !tp) return false; const a = l.getBoundingClientRect(), c = tp.getBoundingClientRect(); return a.top >= c.top && a.bottom <= c.bottom && getComputedStyle(l).position !== 'fixed'; }));
    t(tag + 'sheet is not shorter than the phone (card fills to the bottom)', await p.evaluate(() => { const e = document.querySelector('.si-sheet'); return !!e && e.getBoundingClientRect().bottom >= window.innerHeight - 1; }));
    t(tag + 'no page errors', errs.length === 0, errs.join('|'));
    if (SHOTS && vw === 390) await p.screenshot({ path: path.join(SHOTS, 'L-' + scheme + '-' + lang + '.png'), fullPage: false });
    await ctx.close();
  }

  // ---- the +251 chip: shows for a local number, steps aside for an EtelID / Etel Code / a number with 0 or +; the typed value is sent as typed
  { const { ctx, p } = await open('', {});
    const vis = async () => (await p.evaluate(info, '#si-prefix')).vis;
    t('chip: shown when the field is empty', await vis());
    await p.fill('#inp-phone', '911 234 567'); await p.waitForTimeout(100); t('chip: shown for 911 234 567', await vis());
    await p.fill('#inp-phone', '0911234567'); await p.waitForTimeout(100); t('chip: hidden for 0911234567', !(await vis()));
    await p.fill('#inp-phone', '+251911234567'); await p.waitForTimeout(100); t('chip: hidden for +251...', !(await vis()));
    await p.fill('#inp-phone', 'E1616'); await p.waitForTimeout(100); t('chip: hidden for an Etel Code', !(await vis()));
    await p.fill('#inp-phone', 'EG-2026-00003'); await p.waitForTimeout(100); t('chip: hidden for an EtelID', !(await vis()));
    await p.fill('#inp-phone', '123456789012'); await p.waitForTimeout(100); t('chip: hidden for a 12 digit FIN', !(await vis()));
    await p.fill('#inp-phone', ''); await p.waitForTimeout(100); t('chip: back when the field is cleared', await vis());
    // the typed text must never be touched
    await p.fill('#inp-phone', '911234567'); t('the field keeps exactly what was typed', (await p.inputValue('#inp-phone')) === '911234567');
    // eye
    await p.fill('#inp-pw', 'abc12345'); t('password starts hidden', (await p.getAttribute('#inp-pw', 'type')) === 'password');
    await p.click('.del-pw-toggle', { timeout: 3000 }).catch(() => {}); t('the eye shows the password', (await p.getAttribute('#inp-pw', 'type')) === 'text');
    await p.click('.del-pw-toggle'); t('the eye hides it again', (await p.getAttribute('#inp-pw', 'type')) === 'password');
    await ctx.close(); }

  // ---- the sign-in sends exactly what it sent before (same action, same fields), for every app
  const CASES = [['', 'customer', 'auto', 'etelid_login'], ['?role=driver', 'driver', 'driver', 'etelid_login'], ['?role=courier', 'courier', 'courier', 'etelid_login'], ['?role=service_giver', 'service_giver', 'service_giver', 'etelid_login'], ['?redirect=ride/', 'customer', 'ride', 'etelid_login']];
  const looks = [];
  for (const [qs, role, app, action] of CASES) {
    const { ctx, p, calls } = await open(qs, { api: body => body.action === 'etelid_login' ? { success: false, message: 'Wrong password (test)' } : { success: true, data: {} } });
    await p.fill('#inp-phone', '911 000 001'); await p.fill('#inp-pw', 'secret-pw'); await p.click('#del-etelid-btn', { timeout: 3000 }).catch(() => {}); await p.waitForTimeout(800);
    const c = calls.find(x => x.action === action);
    t('sends ' + action + ' for ' + (qs || 'plain page') + ' with identifier "911000001" (spaces removed only), password, role ' + role + ', app ' + app, !!c && c.identifier === '911000001' && c.password === 'secret-pw' && c.role === role && c.app === app, JSON.stringify(c));
    t('error shows after a failed try for ' + (qs || 'plain page') + ' and the phone stays', await p.evaluate(() => { const a = document.getElementById('falert'); return a.className.indexOf('on') > -1 && /Wrong password/.test(a.textContent); }) && (await p.inputValue('#inp-phone')) === '911 000 001');
    t('the button goes back to "Sign in" after a failed try', (await p.evaluate(info, '#del-etelid-btn')).text === 'Sign in' && !(await p.$('#del-etelid-btn[disabled]')));
    looks.push(await p.evaluate(() => { const r = (s, h) => { const e = document.querySelector(s); if (!e) return 'missing'; const cs = getComputedStyle(e); return [cs.backgroundColor, cs.fontSize, h === false ? '-' : Math.round(e.getBoundingClientRect().height)].join('/'); }; return [r('.si-top', false), r('.si-sheet', false), r('#del-etelid-btn'), r('#inp-phone'), r('#del-card-title')].join(' | '); }));
    t('the page for ' + (qs || 'plain page') + ' has one gold word in the title', await p.evaluate(() => document.querySelectorAll('#del-card-title .si-gold').length === 1));
    if (qs === '?role=driver') { t('?role=driver still switches the manifest to manifest-driver.json', await p.evaluate(() => document.querySelector('link[rel="manifest"]').getAttribute('href') === 'manifest-driver.json')); }
    await ctx.close();
  }
  t('the sign-in looks the same for every app (same colours, sizes; the top is taller only when the subtitle wraps)', new Set(looks).size === 1, JSON.stringify(looks));

  // ---- where the person lands: from the server role; ?redirect= is whitelisted (open redirect guard)
  for (const [qs, role, expect] of [['', 'driver', '/delivery/driver/'], ['', 'courier', '/delivery/courier/'], ['', 'customer', '/delivery/customer.html'], ['?redirect=https://evil.example/x', 'customer', '/delivery/customer.html'], ['?redirect=//evil.example/x', 'customer', '/delivery/customer.html'], ['?redirect=ride/', 'customer', '/delivery/ride/']]) {
    const { ctx, p } = await open(qs, { api: body => body.action === 'etelid_login' ? { success: true, data: { token: 'tok', user: { id: 1, role: role, name: 'T' } } } : { success: true, data: {} } });
    await p.fill('#inp-phone', '911000001'); await p.fill('#inp-pw', 'pw-123456');
    const nav = p.waitForNavigation({ timeout: 4000 }).catch(() => null);
    await p.click('#del-etelid-btn'); await nav; await p.waitForTimeout(300);
    const u = new URL(p.url());
    t('after sign-in as ' + role + ' with ' + (qs || 'no query') + ' the person lands on ' + expect + ' (never on another site)', u.host === new URL(HOST).host && u.pathname.indexOf(expect) === 0, p.url());
    await ctx.close();
  }

  // ---- a saved choice wins over the phone; Choose app brings the roles back; the register view works
  { const { ctx, p } = await open('', { scheme: 'dark', store: { theme: 'light' } });
    t('a saved "light" choice wins over a dark phone', await p.evaluate(() => !document.body.classList.contains('dark-theme'))); await ctx.close(); }
  { const { ctx, p } = await open('', { scheme: 'light' });
    await p.click('#auto-switch button', { timeout: 3000 }).catch(() => {}); await p.waitForTimeout(300);
    const tabs = await p.evaluate(() => Array.from(document.querySelectorAll('.del-rtab')).filter(e => e.getBoundingClientRect().height > 0).map(e => Math.round(e.getBoundingClientRect().height)));
    t('"Choose app" still brings the five role buttons back (44px or more)', tabs.length === 5 && tabs.every(h => h >= 44), JSON.stringify(tabs));
    await p.evaluate(() => switchMode('register')); await p.waitForTimeout(200);
    t('"Create your EtelID" opens the register view', await p.evaluate(() => getComputedStyle(document.getElementById('fv-register')).display === 'block' && getComputedStyle(document.getElementById('fv-login')).display === 'none')); await ctx.close(); }
  { const { ctx, p } = await open('', { scheme: 'light' }); await p.click('#si-create', { timeout: 3000 }).catch(() => {}); await p.waitForTimeout(300);
    t('tapping "Create your EtelID" opens the register view', await p.evaluate(() => getComputedStyle(document.getElementById('fv-register')).display === 'block')); await ctx.close(); }

  await b.close(); srv.close(); console.log(pass + ' passed, ' + fails.length + ' failed'); fails.forEach(f => console.log(' FAIL ' + f)); process.exit(fails.length ? 1 : 0);
})();
