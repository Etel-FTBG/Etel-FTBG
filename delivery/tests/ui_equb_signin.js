// Equb sign-in: delivery/login.html in a real browser (Playwright, run by hand; NOT in CI).
// Real page and real files from a local server, fake API. Equb has its own sign-in (real page and files, fake API).
// wrong password with tries left, too many tries with the wait time, no internet (calm note, typed phone stays), another server error.
//   SHOTS=/some/dir NODE_PATH=/opt/node22/lib/node_modules node delivery/tests/ui_equb_signin.js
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
    const ctx = await b.newContext({ viewport: { width: o.vw || 390, height: 844 }, serviceWorkers: 'block', colorScheme: o.scheme || 'light', locale: 'en-US' });
    ctx.setDefaultTimeout(4000); const p = await ctx.newPage(); const errs = []; const calls = []; p.on('pageerror', e => errs.push(e.message));
    await p.route(/maps\.googleapis|cdnjs|jsdelivr|fonts\.g/, r => r.abort());
    await p.route(/\.php/, r => { let body = {}; try { body = JSON.parse(r.request().postData() || '{}'); } catch (e) {} const auth = r.request().headers()['authorization'] || ''; if (body.action) calls.push(Object.assign({ _auth: auth }, body));
      const fn = (o.api || {})[body.action]; const reply = fn ? fn(body, auth) : { success: true, data: {} };
      r.fulfill({ status: reply.__status || 200, contentType: 'application/json', body: JSON.stringify(reply) }); });
    if (o.lang) await p.addInitScript(l => { try { if (!localStorage.getItem('etel_lang')) localStorage.setItem('etel_lang', l); } catch (e) {} }, o.lang);
    if (o.token) await p.addInitScript(tk => { try { localStorage.setItem('etel_token', tk); } catch (e) {} }, o.token);
    await p.goto(HOST + '/delivery/equb/index.html', { waitUntil: 'load' }); await p.waitForTimeout(900);
    return { ctx, p, errs, calls };
  }
  const OK = { equb_am_i_permitted: () => ({ success: true, data: { is_permitted: true } }), equb_list_packages: () => ({ success: true, data: { packages: [] } }), equb_get_my_groups: () => ({ success: true, data: { groups: [] } }), equb_list_open_groups: () => ({ success: true, data: { groups: [] } }) };
  const LOGIN_OK = Object.assign({ etelid_login: () => ({ success: true, data: { token: 'tok-new', user: { id: 5, role: 'customer', name: 'Hana' } } }) }, OK);
  const vis = (p, sel) => p.evaluate(s => { const e = document.querySelector(s); if (!e) return false; const r = e.getBoundingClientRect(); return r.width > 0 && r.height > 0 && getComputedStyle(e).display !== 'none'; }, sel);

  for (const [scheme, vw] of [['light', 390], ['dark', 390], ['light', 320]]) {
    const tag = 'signed out ' + vw + 'px ' + scheme + ': ';
    const { ctx, p, errs, calls } = await open({ scheme, vw, api: { etelid_login: () => ({ success: false, message: 'Invalid credentials' }) } });
    t(tag + 'the Equb sign-in is shown (not the old "log into an Etel app" line)', await vis(p, '.esl-sheet') && !/logged into an Etel app/.test(await p.evaluate(() => document.body.innerText)));
    t(tag + 'the old top bar and page are hidden behind it', !(await vis(p, '.topbar')) && !(await vis(p, '.wrap')));
    t(tag + 'no call was made without a sign-in', calls.length === 0, JSON.stringify(calls.map(c => c.action)));
    t(tag + 'the authenticator code field is hidden until the server asks for it', !(await vis(p, '#esl-code')));
    t(tag + 'the labels are normal text (not capital letters)', await p.evaluate(() => getComputedStyle(document.querySelector('.esl-f > span')).textTransform === 'none'));
    t(tag + 'the Aa display button is not floating over the sign-in', await p.evaluate(() => { const h = document.getElementById('etel-display-host'); return !h || getComputedStyle(h).display === 'none'; }));
    t(tag + 'the typed-text fields are transparent inside their box (the page rule that forces white is beaten)', await p.evaluate(() => Array.from(document.querySelectorAll('#esl input')).every(i => getComputedStyle(i).backgroundColor === 'rgba(0, 0, 0, 0)' && getComputedStyle(i).borderTopWidth === '0px')));
    t(tag + 'the top is navy and the title ends with ONE gold word (Equb)', await p.evaluate(() => getComputedStyle(document.querySelector('.esl')).backgroundColor === 'rgb(6, 18, 48)' && getComputedStyle(document.querySelector('.esl-h1 .esl-gold')).color === 'rgb(246, 194, 43)' && /Equb/.test(document.querySelector('.esl-h1 .esl-gold').textContent)));
    t(tag + 'an Equb badge is shown', /Equb/.test(await p.textContent('.esl-badge')));
    t(tag + '+251 and the flag are in the phone field; an EtelID hides the chip', await p.evaluate(() => { const e = document.getElementById('esl-pre'); return !e.hidden && /\+251/.test(e.textContent) && e.querySelectorAll('.esl-flag i').length === 3; }));
    await p.fill('#esl-id', 'EG-123456'); t(tag + 'typing an EtelID hides the +251 chip', await p.evaluate(() => document.getElementById('esl-pre').hidden));
    await p.fill('#esl-id', '911 000 001'); t(tag + 'digits show it again', await p.evaluate(() => !document.getElementById('esl-pre').hidden));
    await p.fill('#esl-pw', 'wrong-pass'); await p.click('.esl-eye'); t(tag + 'the eye shows the password', (await p.getAttribute('#esl-pw', 'type')) === 'text'); await p.click('.esl-eye');
    t(tag + 'exactly ONE gold button, 52px high', await p.evaluate(() => { const g = Array.from(document.querySelectorAll('#esl button, #esl a')).filter(e => { const m = getComputedStyle(e).backgroundColor.match(/\d+/g).map(Number); return m[0] === 246 && m[1] === 194 && m[2] === 43; }); return g.length === 1 && g[0].id === 'esl-go' && g[0].getBoundingClientRect().height >= 52; }));
    t(tag + 'every button, link and field is at least 44px high', await p.evaluate(() => Array.from(document.querySelectorAll('#esl button, #esl a, #esl input')).filter(e => e.getBoundingClientRect().height > 0).every(e => e.getBoundingClientRect().height >= 43.5)));
    t(tag + 'all text 13px or more; no gradient; no emoji; Outfit font', await p.evaluate(() => { const all = Array.from(document.querySelectorAll('#esl *')); return all.filter(e => Array.from(e.childNodes).some(n => n.nodeType === 3 && n.textContent.trim()) && !e.closest('svg')).every(e => parseFloat(getComputedStyle(e).fontSize) >= 13 && /^"?Outfit/.test(getComputedStyle(e).fontFamily)) && !all.some(e => /gradient/.test(getComputedStyle(e).backgroundImage)) && !/[\u{1F300}-\u{1FAFF}]/u.test(document.getElementById('esl').textContent); }));
    t(tag + 'no floating button over the page', await p.evaluate(() => !Array.from(document.querySelectorAll('#esl *')).some(e => getComputedStyle(e).position === 'fixed')));
    t(tag + 'no sideways scroll', await p.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1));
    for (const [sel, name] of [['.esl-tag', 'subtitle'], ['.esl-brand small', 'brand line'], ['.esl-badge', 'badge'], ['.esl-f > span', 'label'], ['.esl-link', 'link'], ['.esl-trust li span', 'trust text'], ['.esl-i', 'typed text']]) {
      const c = await p.evaluate(contrast, sel); t(tag + name + ' is AA readable (' + c.ratio + ')', c.ratio >= 4.5, sel);
    }
    await p.click('#esl-go'); await p.waitForTimeout(700);
    const call = calls.find(c => c.action === 'etelid_login');
    t(tag + 'the call is etelid_login with the number without spaces', !!call && call.identifier === '911000001' && call.password === 'wrong-pass', JSON.stringify(call));
    t(tag + 'a wrong password shows a red alert line and keeps what was typed', await p.evaluate(() => { const e = document.getElementById('esl-err'); return !e.hidden && e.getAttribute('role') === 'alert' && /Invalid/.test(e.textContent) && document.getElementById('esl-id').value === '911 000 001' && document.getElementById('esl-pw').value === 'wrong-pass'; }));
    t(tag + 'the alert is AA readable', (await p.evaluate(contrast, '#esl-err')).ratio >= 4.5, JSON.stringify(await p.evaluate(contrast, '#esl-err')));
    if (vw === 390) await p.screenshot({ path: path.join(SHOTS || '/tmp', 'equb-signin-' + scheme + '.png'), fullPage: true });
    t(tag + 'no page error', errs.length === 0, errs.join('|'));
    await ctx.close();
  }
  // two-step code: the field appears, nothing typed is lost, the cursor goes to the code
  { let n = 0; const { ctx, p, calls } = await open({ api: Object.assign({}, LOGIN_OK, { etelid_login: b => (b.totp_code ? { success: true, data: { token: 'tok-2fa', user: { id: 5 } } } : { success: false, requires_2fa: true, message: 'Enter the 6-digit code from your authenticator app (or a backup code).' }) }) });
    await p.fill('#esl-id', '911000001'); await p.fill('#esl-pw', 'right-pass'); await p.click('#esl-go'); await p.waitForTimeout(700);
    t('two-step: the code field appears', await vis(p, '#esl-code'));
    t('two-step: the phone and password are still there', await p.evaluate(() => document.getElementById('esl-id').value === '911000001' && document.getElementById('esl-pw').value === 'right-pass'));
    t('two-step: the cursor is in the code field', await p.evaluate(() => document.activeElement && document.activeElement.id === 'esl-code'));
    await p.fill('#esl-code', '123456'); await p.click('#esl-go'); await p.waitForTimeout(1200);
    const c2 = calls.filter(c => c.action === 'etelid_login');
    t('two-step: the second call carries the code', c2.length === 2 && c2[1].totp_code === '123456' && c2[1].password === 'right-pass', JSON.stringify(c2));
    t('two-step: signed in, Equb opens', await p.evaluate(() => localStorage.getItem('etel_token') === 'tok-2fa') && await vis(p, '#app')); await ctx.close(); }
  // a good sign-in: the token is saved, Equb opens, the old calls carry the new token
  { const { ctx, p, calls } = await open({ api: LOGIN_OK });
    await p.fill('#esl-id', '911000001'); await p.fill('#esl-pw', 'right-pass'); await p.click('#esl-go'); await p.waitForTimeout(1300);
    t('sign-in: the token and user are saved under the same keys as the other apps', await p.evaluate(() => localStorage.getItem('etel_token') === 'tok-new' && JSON.parse(localStorage.getItem('etel_user')).id === 5));
    t('sign-in: the sign-in page is gone and Equb is shown with its top bar', !(await vis(p, '.esl-sheet')) && await vis(p, '.topbar') && await vis(p, '#app'));
    const perm = calls.find(c => c.action === 'equb_am_i_permitted');
    t('sign-in: Equb then asks for access with the new token', !!perm && perm._auth === 'Bearer tok-new', JSON.stringify(perm));
    t('sign-in: the password is not kept in the page', await p.evaluate(() => !document.getElementById('esl').innerHTML.includes('right-pass')));
    t('sign-in: a Sign out button is shown', await vis(p, '#signout-btn'));
    // sign out
    await p.click('#signout-btn'); await p.waitForTimeout(600);
    t('sign out: the token is removed and the sign-in comes back with an empty password', await p.evaluate(() => !localStorage.getItem('etel_token') && !!document.querySelector('.esl-sheet') && document.getElementById('esl-pw').value === '') && await vis(p, '.esl-sheet'));
    await ctx.close(); }
  // already signed in (a saved token): no sign-in page at all
  { const { ctx, p } = await open({ token: 'tok-old', api: OK });
    t('a saved sign-in opens Equb at once, no sign-in page', await vis(p, '#app') && !(await vis(p, '.esl-sheet')) && await vis(p, '#signout-btn')); await ctx.close(); }
  // a saved but old token: the server says Unauthorized, the sign-in is shown with the reason
  { const { ctx, p } = await open({ token: 'tok-old', api: { equb_am_i_permitted: () => ({ success: false, message: 'Unauthorized  please login again', __status: 401 }) } });
    t('an old token: the sign-in is shown with the server message and the token is cleared', await vis(p, '.esl-sheet') && /login again|Unauthorized/i.test(await p.textContent('#esl-err')) && await p.evaluate(() => !localStorage.getItem('etel_token'))); await ctx.close(); }
  // signed in but not approved for Equb: the old message, no sign-in loop
  { const { ctx, p } = await open({ token: 'tok-x', api: { equb_am_i_permitted: () => ({ success: true, data: { is_permitted: false } }) } });
    t('not approved for Equb: the old "need admin approval" message, not the sign-in', /admin approval/i.test(await p.evaluate(() => document.getElementById('error').textContent)) && !(await vis(p, '.esl-sheet'))); await ctx.close(); }
  // network down at sign-in: a plain message, the typed values stay
  { const { ctx, p } = await open({});
    await p.route(/\.php/, r => r.abort('internetdisconnected'));
    await p.fill('#esl-id', '911000001'); await p.fill('#esl-pw', 'right-pass'); await p.click('#esl-go'); await p.waitForTimeout(800);
    t('no internet: a plain message, the button works again, nothing typed is lost', await p.evaluate(() => /Cannot reach/.test(document.getElementById('esl-err').textContent) && !document.getElementById('esl-go').disabled && document.getElementById('esl-pw').value === 'right-pass')); await ctx.close(); }
  // Amharic: the whole sign-in, the Sign out button, and a switch while the page is open keeps what was typed
  for (const scheme of ['light', 'dark']) {
    const tag = 'Amharic ' + scheme + ': ';
    const { ctx, p, errs } = await open({ lang: 'am', scheme, api: { etelid_login: () => ({ success: false, message: 'x' }) } });
    const eth = s => /[\u1200-\u137F]/.test(s);
    t(tag + 'title, subtitle, badge, labels, link, button and trust line are in Amharic', await p.evaluate(() => { const e = s => /[\u1200-\u137F]/.test(document.querySelector(s).textContent); return ['.esl-h1', '.esl-tag', '.esl-badge', '.esl-brand small', '.esl-f > span', '.esl-link', '.esl-go', '.esl-trust li span'].every(e); }));
    t(tag + 'the gold word is Equb in Amharic', await p.evaluate(() => document.querySelector('.esl-h1 .esl-gold').textContent.trim() === '\u12a5\u1241\u1265'));
    t(tag + 'the placeholders are in Amharic', await p.evaluate(() => /[\u1200-\u137F]/.test(document.getElementById('esl-id').placeholder) && /[\u1200-\u137F]/.test(document.getElementById('esl-pw').placeholder)));
    t(tag + 'the eye label is Amharic', await p.evaluate(() => /[\u1200-\u137F]/.test(document.querySelector('.esl-eye').getAttribute('aria-label'))));
    const nf = await p.evaluate(() => { const all = Array.from(document.querySelectorAll('#esl *')).filter(e => Array.from(e.childNodes).some(n => n.nodeType === 3 && n.textContent.trim()) && !e.closest('svg')); return all.every(e => parseFloat(getComputedStyle(e).fontSize) >= 13); });
    t(tag + 'text is 13px or more', nf);
    for (const [sel, name] of [['.esl-tag', 'subtitle'], ['.esl-f > span', 'label'], ['.esl-link', 'link'], ['.esl-trust li span', 'trust text']]) { const c = await p.evaluate(contrast, sel); t(tag + name + ' is AA readable (' + c.ratio + ')', c.ratio >= 4.5, sel); }
    t(tag + 'no sideways scroll', await p.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1));
    if (scheme === 'light') await p.screenshot({ path: path.join(SHOTS || '/tmp', 'equb-signin-am-' + scheme + '.png'), fullPage: true });
    // the page's own language switch (it reloads the page): after it the sign-in is in English
    await p.click('#etel-lang-btn'); await p.waitForTimeout(400); await p.click('#etel-lang-sheet button:has-text("English")'); await p.waitForTimeout(1800);
    t(tag + 'choosing English in the page switch gives the English sign-in', await p.evaluate(() => localStorage.getItem('etel_lang') === 'en' && /Welcome to Equb/.test(document.querySelector('.esl-h1').textContent) && /Sign in/.test(document.querySelector('.esl-go').textContent)));
    t(tag + 'no page error', errs.length === 0, errs.join('|')); await ctx.close(); }
  { const { ctx, p } = await open({ lang: 'am', api: LOGIN_OK });
    await p.fill('#esl-id', '911000001'); await p.fill('#esl-pw', 'right-pass'); await p.click('#esl-go'); await p.waitForTimeout(1200);
    t('Amharic: after sign-in the Sign out button is in Amharic', await p.evaluate(() => document.getElementById('signout-btn').textContent.trim() === '\u12cd\u1323')); await ctx.close(); }
  { const { ctx, p } = await open({ lang: 'am', token: 'tok-old', api: OK });
    t('Amharic: with a saved sign-in the Sign out button is in Amharic from the start', await p.evaluate(() => document.getElementById('signout-btn').textContent.trim() === '\u12cd\u1323')); await ctx.close(); }
  { const { ctx, p } = await open({ lang: 'om' });
    t('another language (Oromo): the sign-in shows readable text (the page walker may translate Equb), not broken text', await p.evaluate(() => /Welcome to (Equb|Iqqubaa)/.test(document.querySelector('.esl-h1').textContent) && /Sign in/.test(document.querySelector('.esl-go').textContent))); await ctx.close(); }
  await b.close(); srv.close();
  console.log('passed', pass, 'failed', fails.length); fails.slice(0, 50).forEach(f => console.log('  FAIL ' + f)); process.exit(fails.length ? 1 : 0);
})();
