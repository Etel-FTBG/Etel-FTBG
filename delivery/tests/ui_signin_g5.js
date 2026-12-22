// G5 Staff sign-in and the 6-box code screen: delivery/login.html in a real browser (Playwright, run by hand; NOT in CI).
// Real page and real files from a local server, fake API. Staff sign-in (admin-login.html) in the new look, and the ONE 6-box code screen (js/etel-2fa.js). Real page and files, fake API.
// wrong password with tries left, too many tries with the wait time, no internet (calm note, typed phone stays), another server error.
//   SHOTS=/some/dir NODE_PATH=/opt/node22/lib/node_modules node delivery/tests/ui_signin_g5.js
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


(async () => {
  await new Promise(res => srv.listen(0, '127.0.0.1', res)); const HOST = 'http://127.0.0.1:' + srv.address().port; const b = await chromium.launch();
  async function open(o) {
    const ctx = await b.newContext({ viewport: { width: o.vw || 390, height: o.vh || 900 }, serviceWorkers: 'block', colorScheme: o.scheme || 'light', locale: o.lang === 'am' ? 'am-ET' : 'en-US' });
    ctx.setDefaultTimeout(4000); const p = await ctx.newPage(); const errs = []; const calls = []; const moves = []; p.on('pageerror', e => errs.push(e.message));
    await p.route(/maps\.googleapis|cdnjs|jsdelivr|fonts\.g/, r => r.abort());
    await p.route(/\.php/, r => { let body = {}; try { body = JSON.parse(r.request().postData() || '{}'); } catch (e) {} if (body.action) calls.push(body);
      const fn = (o.api || {})[body.action]; const reply = fn ? fn(body) : { success: false, message: 'x' };
      r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(reply) }); });
    await p.route(/\/delivery\/admin\.html/, r => { moves.push(r.request().url().replace(/^https?:\/\/[^/]+/, '')); r.fulfill({ contentType: 'text/html', body: '<html><body>admin</body></html>' }); });
    await p.goto(HOST + (o.url || '/delivery/admin-login.html'), { waitUntil: 'load' }); await p.waitForTimeout(900);
    return { ctx, p, errs, calls, moves };
  }
  const vis = (p, sel) => p.evaluate(s => { const e = document.querySelector(s); if (!e) return false; const r = e.getBoundingClientRect(); return r.width > 0 && r.height > 0 && getComputedStyle(e).display !== 'none'; }, sel);
  const ADMIN = (extra) => ({ success: true, data: { token: 'tok-a', user: Object.assign({ id: 1, role: 'admin', name: 'Staff' }, extra || {}) } });

  // ======== the page ========
  for (const [scheme, lang, vw] of [['light', 'en', 390], ['dark', 'en', 390], ['light', 'am', 390], ['dark', 'am', 320], ['light', 'en', 320]]) {
    const tag = 'staff page ' + vw + 'px ' + scheme + ' ' + lang + ': ';
    const { ctx, p, errs } = await open({ scheme, lang, vw });
    t(tag + 'the body is the sign-in look (si-login si-staff)', await p.evaluate(() => document.body.classList.contains('si-login') && document.body.classList.contains('si-staff')));
    t(tag + 'the five role buttons and the landing caption are gone', await p.evaluate(() => !document.querySelector('.del-staff-tab, #staff-role-tabs, #staff-landing-caption') && !/Dispatcher|Traffic|Finance/.test(document.body.innerText)));
    t(tag + 'the old side panel with the feature list is gone', await p.evaluate(() => !document.querySelector('.del-auth-left, .del-auth-feats')));
    t(tag + 'the top is navy and the title ends with ONE gold word', await p.evaluate(() => { const g = document.querySelector('.del-auth-title .si-gold'); return getComputedStyle(document.querySelector('.si-top')).backgroundColor === 'rgb(6, 18, 48)' && !!g && getComputedStyle(g).color === 'rgb(246, 194, 43)'; }));
    t(tag + 'a Staff - Admin badge is shown', /Staff\s*\u00b7\s*Admin/.test(await p.textContent('.si-badge')));
    t(tag + 'the +251 chip is in the phone field', await vis(p, '#si-prefix'));
    t(tag + '"No account? Ask the Super Admin to add you." is there and there is NO sign-up link', await p.evaluate(() => /Ask the Super Admin to add you/.test(document.body.innerText) && !/Create|Register|Sign up/i.test(document.body.innerText) && !document.querySelector('[onclick*=register]')));
    t(tag + 'the trust row says Secure EtelID and Two-step sign-in for staff', await p.evaluate(() => { const s = document.getElementById('si-secure').innerText; return /Secure EtelID/.test(s) && /Two-step/.test(s); }));
    t(tag + '"or" and the quiet EtelID button are under the main button', await p.evaluate(() => { const m = document.getElementById('del-etelid-btn').getBoundingClientRect(), o = document.querySelector('.si-or').getBoundingClientRect(), x = document.getElementById('del-sso-btn').getBoundingClientRect(); return m.bottom <= o.top + 1 && o.bottom <= x.top + 1 && x.height >= 43.5; }));
    t(tag + 'the EtelID button is outlined (not gold, not filled)', await p.evaluate(() => { const c = getComputedStyle(document.getElementById('del-sso-btn')); const m = c.backgroundColor.match(/\d+/g).map(Number); return !(m[0] === 246 && m[1] === 194) && parseFloat(c.borderTopWidth) >= 1; }));
    t(tag + 'exactly ONE gold button: Sign in, 52px', await p.evaluate(() => { const g = Array.from(document.querySelectorAll('.si-sheet button, .si-sheet a')).filter(e => { const m = getComputedStyle(e).backgroundColor.match(/\d+/g).map(Number); return m[0] === 246 && m[1] === 194 && m[2] === 43; }); return g.length === 1 && g[0].id === 'del-etelid-btn' && g[0].getBoundingClientRect().height >= 51; }));
    t(tag + 'every button, link and field is at least 44px high', await p.evaluate(() => Array.from(document.querySelectorAll('.si-sheet button, .si-sheet a, .si-sheet input')).filter(e => e.getBoundingClientRect().height > 0).every(e => e.getBoundingClientRect().height >= 43.5)));
    t(tag + 'all text 13px or more; no gradient; no emoji', await p.evaluate(() => { const all = Array.from(document.querySelectorAll('body *')).filter(e => e.getBoundingClientRect().width > 0); return all.filter(e => Array.from(e.childNodes).some(n => n.nodeType === 3 && n.textContent.trim()) && !e.closest('svg, script, style')).every(e => parseFloat(getComputedStyle(e).fontSize) >= 13) && !all.some(e => /gradient/.test(getComputedStyle(e).backgroundImage)) && !/[\u{1F300}-\u{1FAFF}]/u.test(document.body.textContent); }));
    t(tag + 'no floating button and no sideways scroll', await p.evaluate(() => !Array.from(document.querySelectorAll('body *')).some(e => getComputedStyle(e).position === 'fixed' && e.getBoundingClientRect().width > 0 && e.id !== 'etel-2fa-overlay') && document.documentElement.scrollWidth <= window.innerWidth + 1));
    for (const [sel, name] of [['.del-auth-subtitle', 'subtitle'], ['.si-badge', 'badge'], ['.del-af-label', 'label'], ['.del-forgot-link', 'forgot link'], ['.si-or', 'or line'], ['#del-sso-btn', 'EtelID button'], ['.si-new', 'no-account line'], ['#si-secure span', 'trust text'], ['#inp-phone', 'typed text']]) {
      const c = await p.evaluate(contrast, sel); t(tag + name + ' is AA readable (' + c.ratio + ')', c.ratio >= 4.5, sel);
    }
    if (vw === 390 && lang === 'en') await p.screenshot({ path: path.join(SHOTS || '/tmp', 'g5-staff-' + scheme + '.png'), fullPage: true });
    t(tag + 'no page error', errs.length === 0, errs.join('|')); await ctx.close();
  }
  { const { ctx, p } = await open({ vw: 1280, vh: 800 });
    t('staff page at 1280px: one centred column, no side panel', await p.evaluate(() => { const r = document.querySelector('.del-auth-card').getBoundingClientRect(); return !document.querySelector('.del-auth-left') && Math.abs((r.left + r.width / 2) - window.innerWidth / 2) < 12; })); await ctx.close(); }

  // ======== sign-in logic is unchanged ========
  { const { ctx, p, calls } = await open({ api: { admin_etelid_login: () => ({ success: false, message: 'Invalid credentials' }) } });
    await p.fill('#inp-phone', '911 000 001'); await p.fill('#inp-pw', 'wrong-pass'); await p.click('#del-etelid-btn'); await p.waitForTimeout(700);
    const c = calls.find(x => x.action === 'admin_etelid_login');
    t('the call is admin_etelid_login, role admin, number without spaces', !!c && c.identifier === '911000001' && c.role === 'admin' && c.password === 'wrong-pass', JSON.stringify(c));
    t('a wrong password shows a red alert and the button works again', await p.evaluate(() => { const a = document.getElementById('falert'); return a.classList.contains('on') && /Invalid/.test(a.textContent) && !document.getElementById('del-etelid-btn').disabled && /Sign in/.test(document.getElementById('del-etelid-btn').textContent); })); await ctx.close(); }
  { const { ctx, p, calls } = await open({ api: { admin_etelid_login: () => ({ success: false, message: 'No EtelID account found for this phone' }), login: () => ADMIN({ staff_role: 'dispatcher' }) } });
    await p.fill('#inp-phone', '0911000001'); await p.fill('#inp-pw', 'right-pass'); await p.click('#del-etelid-btn'); await p.waitForTimeout(1500);
    t('staff without an EtelID: falls back to the plain phone + password sign-in', calls.map(c => c.action).join(',') === 'admin_etelid_login,login', calls.map(c => c.action).join(',')); await ctx.close(); }
  for (const [role, landing] of [['dispatcher', 'rides'], ['finance', 'pricing'], ['traffic officer', 'rides'], ['manager', 'dashboard'], [null, null]]) {
    const { ctx, p, moves } = await open({ api: { admin_etelid_login: () => ADMIN(role ? { staff_role: role } : {}) } });
    await p.fill('#inp-phone', '911000001'); await p.fill('#inp-pw', 'right-pass'); await p.click('#del-etelid-btn'); await p.waitForTimeout(1700);
    const m = moves[0] || '';
    t('staff role ' + role + ': lands on ' + (landing ? 'admin.html?landing=' + landing : 'admin.html (no landing: the account decides)'), landing ? m.indexOf('landing=' + landing) > -1 : (m.indexOf('/delivery/admin.html') === 0 && m.indexOf('landing') === -1), m); await ctx.close();
  }
  { const { ctx, p, moves } = await open({ api: { admin_etelid_login: () => ({ success: true, data: { token: 't', user: { id: 2, role: 'customer' } } }) } });
    await p.fill('#inp-phone', '911000001'); await p.fill('#inp-pw', 'right-pass'); await p.click('#del-etelid-btn'); await p.waitForTimeout(1200);
    t('a non-admin account is refused here', moves.length === 0 && /administrators only/.test(await p.textContent('#falert'))); await ctx.close(); }

  // ======== the ONE 6-box code screen ========
  async function codeScreen(o) {
    const r = await open(Object.assign({ api: { admin_etelid_login: body => body.totp_code ? ADMIN() : { success: false, requires_2fa: true, message: 'Enter the 6-digit code from your authenticator app (or a backup code).' } } }, o));
    await r.p.fill('#inp-phone', '911000001'); await r.p.fill('#inp-pw', 'right-pass'); await r.p.click('#del-etelid-btn'); await r.p.waitForTimeout(700); return r;
  }
  for (const [scheme, vw] of [['light', 390], ['dark', 390], ['light', 320]]) {
    const tag = 'code screen ' + vw + 'px ' + scheme + ': ';
    const { ctx, p, calls, errs } = await codeScreen({ scheme, vw });
    t(tag + 'the code screen opens when the server asks', await vis(p, '#etel-2fa-overlay'));
    t(tag + 'six boxes, the first can take the phone autofill (one-time-code)', await p.evaluate(() => document.querySelectorAll('.e2-b').length === 6 && document.querySelector('.e2-b').getAttribute('autocomplete') === 'one-time-code'));
    t(tag + 'the title is "Enter the code" with ONE gold word and the server message shows under it', await p.evaluate(() => /Enter the/.test(document.getElementById('etel-2fa-title').textContent) && getComputedStyle(document.querySelector('.e2-gold')).color === 'rgb(246, 194, 43)' && /6-digit code/.test(document.getElementById('etel-2fa-msg').textContent)));
    t(tag + 'the sheet is white in light and carbon in dark', await p.evaluate(() => { const bg = getComputedStyle(document.querySelector('.e2-sheet')).backgroundColor; return document.getElementById('etel-2fa-overlay').classList.contains('dark') ? bg === 'rgb(13, 15, 20)' : bg === 'rgb(255, 255, 255)'; }));
    t(tag + 'Verify is the ONE gold button and starts disabled', await p.evaluate(() => { const g = document.getElementById('e2-go'); return g.disabled; }));
    t(tag + 'the first box has the cursor', await p.evaluate(() => document.activeElement === document.querySelector('.e2-b')));
    await p.keyboard.type('48'); t(tag + 'typing moves from box to box', await p.evaluate(() => Array.from(document.querySelectorAll('.e2-b')).map(b => b.value).join('') === '48' && document.activeElement === document.querySelectorAll('.e2-b')[2]));
    await p.keyboard.press('Backspace');
    t(tag + 'Backspace on an empty box goes back one box and clears it', await p.evaluate(() => Array.from(document.querySelectorAll('.e2-b')).map(b => b.value).join('') === '4' && document.activeElement === document.querySelectorAll('.e2-b')[1]));
    await p.keyboard.press('Backspace');
    t(tag + 'and again back to the first box', await p.evaluate(() => Array.from(document.querySelectorAll('.e2-b')).map(b => b.value).join('') === '' && document.activeElement === document.querySelector('.e2-b')));
    // paste a whole code (also spaces and a dash)
    await p.evaluate(() => { const b = document.querySelector('.e2-b'); b.focus(); const dt = new DataTransfer(); dt.setData('text', '482 917'); b.dispatchEvent(new ClipboardEvent('paste', { clipboardData: dt, bubbles: true, cancelable: true })); });
    t(tag + 'pasting "482 917" fills all six boxes', await p.evaluate(() => Array.from(document.querySelectorAll('.e2-b')).map(b => b.value).join('') === '482917'));
    t(tag + 'Verify is enabled with six digits', await p.evaluate(() => !document.getElementById('e2-go').disabled));
    t(tag + 'boxes are at least 44px high, 13px+ text, no gradient, no emoji', await p.evaluate(() => { const all = Array.from(document.querySelectorAll('#etel-2fa-overlay *')).filter(e => e.getBoundingClientRect().width > 0); return all.filter(e => e.classList.contains('e2-b') || e.tagName === 'BUTTON' || e.classList.contains('e2-backup')).every(e => e.getBoundingClientRect().height >= 43.5) && all.filter(e => Array.from(e.childNodes).some(n => n.nodeType === 3 && n.textContent.trim()) && !e.closest('svg')).every(e => parseFloat(getComputedStyle(e).fontSize) >= 13) && !all.some(e => /gradient/.test(getComputedStyle(e).backgroundImage)) && !/[\u{1F300}-\u{1FAFF}]/u.test(document.getElementById('etel-2fa-overlay').textContent); }));
    for (const [sel, name] of [['.e2-top p', 'message'], ['.e2-back', 'back button'], ['.e2-link', 'backup link'], ['.e2-note span', 'note'], ['.e2-b', 'digit'], ['#e2-go', 'Verify']]) { const c = await p.evaluate(contrast, sel); t(tag + name + ' is AA readable (' + c.ratio + ')', c.ratio >= 4.5, sel); }
    t(tag + 'no sideways scroll', await p.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1));
    if (vw === 390) await p.screenshot({ path: path.join(SHOTS || '/tmp', 'g5-code-' + scheme + '.png') });
    await p.click('#e2-go'); await p.waitForTimeout(1500);
    const sent = calls.filter(c => c.action === 'admin_etelid_login');
    t(tag + 'the second call carries totp_code 482917 and the same password', sent.length === 2 && sent[1].totp_code === '482917' && sent[1].password === 'right-pass', JSON.stringify(sent));
    t(tag + 'the screen is gone after a good code', !(await vis(p, '#etel-2fa-overlay')));
    t(tag + 'no page error', errs.length === 0, errs.join('|')); await ctx.close();
  }
  // back, Escape, backup code
  { const { ctx, p, calls } = await codeScreen({});
    await p.click('#etel-2fa-cancel'); await p.waitForTimeout(500);
    t('Back closes the code screen and the sign-in button works again', !(await vis(p, '#etel-2fa-overlay')) && await p.evaluate(() => !document.getElementById('del-etelid-btn').disabled && /Sign in/.test(document.getElementById('del-etelid-btn').textContent)));
    t('going back sends nothing more', calls.filter(c => c.action === 'admin_etelid_login').length === 1); await ctx.close(); }
  { const { ctx, p } = await codeScreen({});
    await p.keyboard.press('Escape'); await p.waitForTimeout(400); t('Escape closes the code screen', !(await vis(p, '#etel-2fa-overlay'))); await ctx.close(); }
  { const { ctx, p, calls } = await codeScreen({});
    await p.click('#e2-mode'); await p.waitForTimeout(200);
    t('"Use a backup code instead" shows one plain field and hides the boxes', await vis(p, '#etel-2fa-code') && !(await vis(p, '#e2-boxes')) && /6-digit code instead/.test(await p.textContent('#e2-mode')));
    t('Verify needs at least 4 characters in backup mode', await p.evaluate(() => document.getElementById('e2-go').disabled));
    await p.fill('#etel-2fa-code', 'ab12-cd34'); t('a backup code enables Verify', await p.evaluate(() => !document.getElementById('e2-go').disabled));
    await p.click('#e2-go'); await p.waitForTimeout(1300);
    const sent = calls.filter(c => c.action === 'admin_etelid_login');
    t('the backup code is sent as typed', sent.length === 2 && sent[1].totp_code === 'ab12-cd34', JSON.stringify(sent)); await ctx.close(); }
  // a wrong code: the server asks again and the screen comes back with the new message
  { let n = 0; const { ctx, p, calls } = await codeScreen({ api: { admin_etelid_login: body => { if (!body.totp_code) return { success: false, requires_2fa: true, message: 'Enter the code' }; n++; return n === 1 ? { success: false, requires_2fa: true, message: 'That code is not right. Try again.' } : ADMIN(); } } });
    await p.keyboard.type('111111'); await p.click('#e2-go'); await p.waitForTimeout(900);
    t('a wrong code: the screen comes back with the new message, boxes empty', await vis(p, '#etel-2fa-overlay') && /not right/.test(await p.textContent('#etel-2fa-msg')) && await p.evaluate(() => Array.from(document.querySelectorAll('.e2-b')).every(b => b.value === '')));
    await p.keyboard.type('222222'); await p.click('#e2-go'); await p.waitForTimeout(1200);
    t('then a good code signs in', calls.filter(c => c.action === 'admin_etelid_login').length === 3 && !(await vis(p, '#etel-2fa-overlay'))); await ctx.close(); }
  // the main sign-in page uses the same code screen
  { const { ctx, p } = await open({ url: '/delivery/login.html', api: { etelid_login: body => body.totp_code ? { success: true, data: { token: 't', user: { id: 1, role: 'customer' } } } : { success: false, requires_2fa: true, message: 'Enter the code' } } });
    await p.fill('#inp-phone', '911000001'); await p.fill('#inp-pw', 'right-pass'); await p.click('#del-etelid-btn'); await p.waitForTimeout(900);
    t('login.html shows the same 6-box code screen', await vis(p, '#etel-2fa-overlay') && (await p.$$eval('.e2-b', a => a.length)) === 6); await ctx.close(); }
  await b.close(); srv.close();
  console.log('passed', pass, 'failed', fails.length); fails.slice(0, 50).forEach(f => console.log('  FAIL ' + f)); process.exit(fails.length ? 1 : 0);
})();
