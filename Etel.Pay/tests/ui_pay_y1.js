// ETEL Pay Y1: the new Sign in page in a real browser (fake API, fake EtelID).
// NODE_PATH=/opt/node22/lib/node_modules node Etel.Pay/tests/ui_pay_y1.js [shots-folder]     ROOT=<other copy> proves it fails on old code.
const { chromium } = require('playwright'); const http = require('http'); const fs = require('fs'); const path = require('path');
const ROOT = process.env.ROOT || path.join(__dirname, '..', '..'); const SHOTS = process.argv[2];
let pass = 0; const fails = []; const t = (n, c) => { if (c) pass++; else if (!fails.includes(n)) fails.push(n); };
const MIME = { '.html': 'text/html', '.js': 'application/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.webp': 'image/webp', '.woff2': 'font/woff2' };
const srv = http.createServer((q, r) => { const f = path.join(ROOT, decodeURIComponent(q.url.split('?')[0]).replace(/\.\./g, '')); fs.readFile(f, (e, d) => { if (e) { r.statusCode = 404; return r.end('no'); } r.setHeader('Content-Type', MIME[path.extname(f)] || 'application/octet-stream'); r.end(d); }); });

(async () => {
  await new Promise(res => srv.listen(0, '127.0.0.1', res)); const HOST = 'http://127.0.0.1:' + srv.address().port;
  const b = await chromium.launch();
  async function open(o) {
    const ctx = await b.newContext({ viewport: { width: o.w, height: o.w < 500 ? 844 : 900 }, serviceWorkers: 'block' });
    await ctx.addInitScript(([theme, lang]) => { if (sessionStorage.getItem('seeded')) return; sessionStorage.setItem('seeded', '1');
      localStorage.setItem('etelpay_theme', theme); localStorage.setItem('ep_lang', lang); localStorage.setItem('etel_lang', lang); }, [o.theme, o.lang]);
    const calls = [], nav = [], bad = [];
    await ctx.route('**/*', r => { const u = r.request().url(); if (u.startsWith(HOST)) return r.continue(); if (u.startsWith('https://id.etel.et/')) { nav.push(u); return r.fulfill({ contentType: 'text/html', body: 'id' }); } bad.push(u); return r.abort(); });
    await ctx.route(/v2_verify\.php/, r => {
      if (r.request().method() !== 'POST') return r.fulfill({ contentType: 'application/json', body: '{"nonce":"n"}' });
      let body = {}; try { body = JSON.parse(r.request().postData() || '{}'); } catch (e) {}
      calls.push(body);
      r.fulfill({ contentType: 'application/json', body: JSON.stringify(o.reply || { success: false, data: { message: 'Wrong phone or password' } }) });
    });
    const pg = await ctx.newPage(); const errors = []; pg.on('pageerror', e => errors.push(e.message));
    await pg.goto(HOST + '/Etel.Pay/wallet/login.html', { waitUntil: 'load' }); await pg.waitForTimeout(1200);
    return { pg, ctx, calls, nav, bad, errors };
  }
  const box = (pg, s) => pg.evaluate(sel => { const e = document.querySelector(sel); if (!e || getComputedStyle(e).display === 'none') return null; const r = e.getBoundingClientRect(); return r.width ? { l: r.left, r: r.right, t: r.top, b: r.bottom, w: r.width, h: r.height } : null; }, s);

  for (const w of [390, 1440]) for (const theme of ['light', 'dark']) for (const lang of ['en', 'am']) {
    const id = ` [${w} ${theme} ${lang}]`; const o = await open({ w, theme, lang }); const pg = o.pg;
    const sso = await box(pg, '#ep-sso-btn'), pw = await box(pg, '#etelid-btn-hero'), phone = await box(pg, '#l-phone'), coin = await box(pg, '.si-coin');
    t('no script error' + id, o.errors.length === 0);
    t('nothing is loaded from another site' + id, o.bad.length === 0);
    t('one coin' + id, !!coin && (await pg.locator('.si-coin').count()) === 1);
    t('Continue with Etel-ID is first and gold' + id, !!sso && !!phone && sso.t < phone.t && (await pg.evaluate(() => getComputedStyle(document.querySelector('#ep-sso-btn')).backgroundColor)) === 'rgb(246, 194, 43)');
    t('the password Sign in button is not gold' + id, !!pw && (await pg.evaluate(() => getComputedStyle(document.querySelector('#etelid-btn-hero')).backgroundColor)) !== 'rgb(246, 194, 43)');
    t('Outfit is loaded from the wallet' + id, await pg.evaluate(() => document.fonts.check('700 16px Outfit') && Array.from(document.fonts).some(f => f.family.replace(/"/g, '') === 'Outfit' && f.status === 'loaded')));
    t('no sideways scroll' + id, await pg.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1));
    t('buttons and boxes are 44px or more' + id, await pg.evaluate(() => ['#ep-sso-btn', '#etelid-btn-hero', '#l-eye', '#create-btn', '#l-phone'].every(s => { const e = document.querySelector(s); if (!e) return false; const box = e.closest('.si-field') || e; return box.getBoundingClientRect().height >= 43.5; })));
    // the shared ETEL language button (etel-langs.js) has its own sizes: not ours
    t('the name stays ETEL Pay in every language' + id, (await pg.textContent('.si h1')) === 'ETEL Pay');
    t('the main buttons are bold' + id, await pg.evaluate(() => ['#ep-sso-btn', '#etelid-btn-hero'].every(s => +getComputedStyle(document.querySelector(s)).fontWeight >= 700)));
    t('nothing is under 13px' + id, await pg.evaluate(() => Array.from(document.querySelectorAll('.si *')).filter(e => e.childElementCount === 0 && e.textContent.trim() && e.getBoundingClientRect().width && !e.closest('#etel-lang-btn')).every(e => parseFloat(getComputedStyle(e).fontSize) >= 13)));
    t('no floating round buttons' + id, !(await box(pg, '#etel-help-fab')) && !(await box(pg, '#etelai-bubble')));
    const apps = await box(pg, '.si-top #etel-apps-btn');
    t('the ETEL apps button is in the top bar, not over the page' + id, !!apps && !!sso && apps.b < sso.t && (await pg.evaluate(() => getComputedStyle(document.querySelector('#etel-apps-btn')).position)) === 'static');
    if (w > 1000) t('computer: the coin is beside the form' + id, !!coin && !!sso && coin.r < sso.l);
    else t('phone: the gold button is on the first screen' + id, !!sso && sso.b < 844);
    if (lang === 'am') t('Amharic words' + id, /[\u1200-\u137f]/.test(await pg.textContent('#ep-sso-btn')));
    if (SHOTS) await pg.screenshot({ path: `${SHOTS}/login-${w}-${theme}-${lang}.png` });
    await o.ctx.close();
  }

  let o = await open({ w: 390, theme: 'light', lang: 'en' }); let pg = o.pg;
  await pg.click('#etelid-btn-hero', { timeout: 3000 }).catch(() => {}); await pg.waitForTimeout(200);
  t('empty boxes: nothing is sent, a message shows', o.calls.filter(c => c.ep_action === 'ep_login_etelid').length === 0 && await pg.isVisible('#l-err'));
  await pg.fill('#l-phone', '0911000001'); await pg.fill('#l-pin', 'secret-password'); await pg.click('#etelid-btn-hero', { timeout: 3000 }).catch(() => {}); await pg.waitForTimeout(700);
  const sent = o.calls.filter(c => c.ep_action === 'ep_login_etelid')[0];
  t('the sign-in sends the phone in +251 form', !!sent && sent.phone === '+251911000001' && sent.pin === 'secret-password');
  t('a wrong password shows the server message', /Wrong phone or password/.test(await pg.textContent('#l-err')) && await pg.isEnabled('#etelid-btn-hero'));
  await pg.click('#l-eye'); t('the eye shows the password', (await pg.getAttribute('#l-pin', 'type')) === 'text');
  await o.ctx.setOffline(true); await pg.evaluate(() => window.dispatchEvent(new Event('offline'))); await pg.waitForTimeout(200);
  t('no signal is said in words', await pg.isVisible('#si-off'));
  await o.ctx.setOffline(false); await pg.evaluate(() => window.dispatchEvent(new Event('online'))); await pg.waitForTimeout(200);
  t('... and goes away when the signal is back', !(await pg.isVisible('#si-off')));
  await pg.click('#ep-sso-btn', { timeout: 3000 }).catch(() => {}); await pg.waitForTimeout(600);
  t('the gold button goes to Etel-ID with our app name', o.nav.length === 1 && /app=etelpay&return=.*login\.html&state=/.test(decodeURIComponent(o.nav[0])));
  await o.ctx.close();

  o = await open({ w: 390, theme: 'light', lang: 'en', reply: { success: true, data: { token: 'tk', phone: '+251911000001' } } });
  await o.pg.fill('#l-phone', 'E1616'); await o.pg.fill('#l-pin', 'pw'); await o.pg.press('#l-pin', 'Enter'); await o.pg.waitForTimeout(900);
  t('an Etel Code signs in and opens the wallet', o.calls.some(c => c.phone === 'E1616') && /wallet/.test(o.pg.url()) && !/login/.test(o.pg.url()));
  await o.ctx.close();

  await b.close(); srv.close();
  console.log(pass + ' passed, ' + fails.length + ' failed'); fails.forEach(f => console.log('  FAIL ' + f)); process.exit(fails.length ? 1 : 0);
})();
