// G0 sign-in bugs: delivery/login.html and delivery/admin-login.html in a real browser (Playwright, run by hand; NOT in CI).
// Real pages and real files from a local server, fake API, nothing from the network. Covers light and dark, English and Amharic, 390px phone width
// (plus 320px for the narrowest phones). Checks, on what the person SEES:
//   no request to Google Fonts; fonts are Outfit / Noto only; no gradient anywhere (also ::before / ::after); no text under 13px;
//   no emoji; nothing floats over the page (no fixed buttons: Aa, Help, moon, AI); "Create EtelID Account" and the footer are not covered;
//   "Continue with EtelID" on admin-login is readable (AA 4.5:1); the main button is gold and at least 44px high; no page errors.
//   SHOTS=/some/dir NODE_PATH=/opt/node22/lib/node_modules node delivery/tests/ui_signin_g0.js
const { chromium } = require('playwright'); const http = require('http'); const fs = require('fs'); const path = require('path');
let pass = 0; const fails = []; const t = (n, c, x) => { if (c) pass++; else fails.push(n + (x ? ' -> ' + x : '')); };
const ROOT = path.join(__dirname, '..', '..');
const SHOTS = process.env.SHOTS || '';
if (SHOTS) fs.mkdirSync(SHOTS, { recursive: true });
const MIME = { '.html': 'text/html', '.js': 'application/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp', '.woff2': 'font/woff2' };
const srv = http.createServer((q, r) => { const u = decodeURIComponent(q.url.split('?')[0]).replace(/\.\./g, ''); fs.readFile(path.join(ROOT, u), (e, d) => { if (e) { r.statusCode = 404; r.end(); } else { r.setHeader('Content-Type', MIME[path.extname(u)] || 'application/octet-stream'); r.end(d); } }); });

// runs in the page: every problem it finds, as short strings
const audit = () => {
  const out = { grad: [], small: [], fixed: [], emoji: [], fonts: [] };
  const EMO = /[\u{1F000}-\u{1FAFF}\u{2600}-\u{27BF}\u{2B00}-\u{2BFF}\u{FE0F}]/u;
  const vis = el => { const r = el.getBoundingClientRect(); const cs = getComputedStyle(el); return r.width > 0 && r.height > 0 && cs.visibility !== 'hidden' && cs.display !== 'none' && cs.opacity !== '0'; };
  const all = Array.from(document.querySelectorAll('body, body *'));
  for (const el of all) {
    if (['SCRIPT', 'STYLE', 'NOSCRIPT', 'LINK', 'META'].includes(el.tagName)) continue;
    if (!vis(el)) continue;
    const id = el.tagName.toLowerCase() + (el.id ? '#' + el.id : '') + (el.className && typeof el.className === 'string' ? '.' + el.className.trim().split(/\s+/).join('.') : '');
    for (const ps of ['', '::before', '::after']) {
      const cs = getComputedStyle(el, ps || null);
      if (ps && (cs.content === 'none' || cs.content === 'normal')) continue;
      if (/gradient/.test(cs.backgroundImage) || /gradient/.test(cs.borderImageSource || '')) out.grad.push(id + ps);
      if (/gradient/.test(cs.webkitTextFillColor || '') ) out.grad.push(id + ps + ' text');
    }
    const cs = getComputedStyle(el);
    if (cs.position === 'fixed') out.fixed.push(id);
    // direct visible text of this element
    let own = ''; el.childNodes.forEach(n => { if (n.nodeType === 3) own += n.nodeValue; });
    own = own.trim();
    if (own) {
      const fs = parseFloat(cs.fontSize);
      if (fs < 12.99) out.small.push(id + ' ' + fs + 'px "' + own.slice(0, 20) + '"');
      if (EMO.test(own)) out.emoji.push(id + ' "' + own.slice(0, 20) + '"');
      const fam = cs.fontFamily.toLowerCase();
      if (/syne|cormorant|jetbrains|georgia|poppins|dm serif|monospace/.test(fam) || /(^|,)\s*"?serif"?\s*(,|$)/.test(fam)) out.fonts.push(id + ' ' + cs.fontFamily);
      if (!/outfit|noto sans ethiopic/.test(fam)) out.fonts.push(id + ' not Outfit/Noto: ' + cs.fontFamily);
    }
    if (el.tagName === 'INPUT' || el.tagName === 'BUTTON') { if (EMO.test(el.value || '') || EMO.test(el.placeholder || '')) out.emoji.push(id + ' value'); }
  }
  return out;
};
// contrast of an element's text on its effective background
const contrast = (sel) => {
  const parse = s => { const m = s.match(/[\d.]+/g) || []; return { r: +m[0] || 0, g: +m[1] || 0, b: +m[2] || 0, a: m.length > 3 ? +m[3] : 1 }; };
  const over = (top, bot) => ({ r: top.r * top.a + bot.r * (1 - top.a), g: top.g * top.a + bot.g * (1 - top.a), b: top.b * top.a + bot.b * (1 - top.a), a: 1 });
  const lum = c => { const f = v => { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); }; return 0.2126 * f(c.r) + 0.7152 * f(c.g) + 0.0722 * f(c.b); };
  const el = document.querySelector(sel); if (!el) return { missing: true };
  const layers = []; for (let e = el; e; e = e.parentElement) { const c = parse(getComputedStyle(e).backgroundColor); if (c.a > 0) layers.push(c); if (c.a >= 0.999) break; }
  let bg = { r: 255, g: 255, b: 255, a: 1 }; for (let i = layers.length - 1; i >= 0; i--) bg = over(layers[i], bg);
  const fg = over(parse(getComputedStyle(el).color), bg); const L1 = lum(fg), L2 = lum(bg);
  return { ratio: Math.round((Math.max(L1, L2) + 0.05) / (Math.min(L1, L2) + 0.05) * 10) / 10, bg: 'rgb(' + Math.round(bg.r) + ', ' + Math.round(bg.g) + ', ' + Math.round(bg.b) + ')' };
};

(async () => {
  await new Promise(res => srv.listen(0, '127.0.0.1', res)); const HOST = 'http://127.0.0.1:' + srv.address().port; const b = await chromium.launch();
  const PAGES = [
    { name: 'login', url: '/delivery/login.html', main: '#del-etelid-btn', second: 'button.del-auth-ghost', footer: '.del-auth-foot', create: "button.del-auth-ghost" },
    { name: 'admin-login', url: '/delivery/admin-login.html', main: '#del-etelid-btn', second: '#del-sso-btn', footer: '.del-auth-foot', create: null }
  ];
  for (const pg of PAGES) {
    for (const vw of [390, 320]) {
      for (const theme of ['light', 'dark']) {
        for (const lang of ['en', 'am']) {
          if (vw === 320 && (theme === 'dark' || lang === 'am') && pg.name === 'admin-login') continue;
          const tag = pg.name + ' ' + vw + 'px ' + theme + ' ' + lang + ': ';
          const ctx = await b.newContext({ viewport: { width: vw, height: 844 }, serviceWorkers: 'block', colorScheme: theme });
          await ctx.addInitScript(s => { try { for (const k in s) localStorage.setItem(k, s[k]); } catch (e) {} }, { theme: theme, etel_lang: lang, etel_city: 'hawassa' });
          const p = await ctx.newPage(); const errs = []; const reqs = [];
          p.on('pageerror', e => errs.push(e.message)); p.on('request', r => reqs.push(r.url()));
          await p.route(/maps\.googleapis|cdnjs|jsdelivr/, r => r.abort());
          await p.route(/\.php/, r => r.fulfill({ contentType: 'application/json', body: '{"success":true,"data":{}}' }));
          await p.goto(HOST + pg.url, { waitUntil: 'load' }); await p.waitForTimeout(1500);
          // close the "Choose your city" sheet if it opened
          await p.evaluate(() => { document.querySelectorAll('[id*="city"],[class*="city-sheet"],[class*="city-picker"]').forEach(e => { if (getComputedStyle(e).position === 'fixed') e.remove(); }); });
          const a = await p.evaluate(audit);
          t(tag + 'no request to Google Fonts or other font hosts', !reqs.some(u => /fonts\.(googleapis|gstatic)\.com/.test(u)), reqs.filter(u => /fonts\./.test(u)).join(' '));
          t(tag + 'no gradient on anything visible', a.grad.length === 0, a.grad.slice(0, 5).join(' | '));
          t(tag + 'no text under 13px', a.small.length === 0, a.small.slice(0, 5).join(' | '));
          t(tag + 'nothing floats over the page (no fixed element)', a.fixed.length === 0, a.fixed.join(' | '));
          t(tag + 'no emoji in visible text', a.emoji.length === 0, a.emoji.join(' | '));
          t(tag + 'fonts are Outfit / Noto Sans Ethiopic only', a.fonts.length === 0, a.fonts.slice(0, 4).join(' | '));
          t(tag + 'no horizontal scroll', await p.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1));
          const m = await p.evaluate(sel => { const e = document.querySelector(sel); if (!e) return null; const r = e.getBoundingClientRect(); const cs = getComputedStyle(e); return { h: r.height, w: r.width, bg: cs.backgroundColor, bgi: cs.backgroundImage }; }, pg.main);
          t(tag + 'the main button is gold (#F6C22B) and at least 44px high', m && m.h >= 43.5 && m.bg === 'rgb(246, 194, 43)' && m.bgi === 'none', JSON.stringify(m));
          const cm = await p.evaluate(contrast, pg.main); t(tag + 'main button text AA (4.5:1)', cm.ratio >= 4.5, JSON.stringify(cm));
          if (pg.name === 'admin-login') {
            const cs = await p.evaluate(contrast, '#del-sso-btn'); t(tag + '"Continue with EtelID" is readable (AA 4.5:1)', !cs.missing && cs.ratio >= 4.5, JSON.stringify(cs));
            const sb = await p.evaluate(() => { const e = document.getElementById('del-sso-btn'); if (!e) return null; const r = e.getBoundingClientRect(); const cs = getComputedStyle(e); return { h: r.height, bgc: cs.backgroundColor, bw: cs.borderTopWidth, txt: e.textContent.trim() }; });
            t(tag + '"Continue with EtelID" is a solid button of at least 44px (no transparent fill)', sb && sb.h >= 43.5 && sb.bgc !== 'rgba(0, 0, 0, 0)' && sb.bgc !== 'transparent', JSON.stringify(sb));
          }
          // the "Create EtelID Account" button and the footer are not covered by anything
          const cover = await p.evaluate(sel => { const e = document.querySelector(sel); if (!e) return { missing: true }; e.scrollIntoView({ block: 'center' }); const r = e.getBoundingClientRect(); const pts = [[.2, .5], [.5, .5], [.8, .5]]; return { bad: pts.filter(([fx, fy]) => { const el = document.elementFromPoint(r.left + r.width * fx, r.top + r.height * fy); return !(el && (e === el || e.contains(el))); }).length, w: r.width }; }, pg.footer);
          t(tag + 'the footer is not covered by anything', !cover.missing && cover.bad === 0, JSON.stringify(cover));
          if (pg.create) {
            const cc = await p.evaluate(() => { const e = Array.from(document.querySelectorAll('button')).find(x => /EtelID Account|የ?EtelID መለያ|መለያ/.test(x.textContent) && x.className.indexOf('del-auth-ghost') > -1); if (!e) return { missing: true }; e.scrollIntoView({ block: 'center' }); const r = e.getBoundingClientRect(); const pts = [[.1, .5], [.5, .5], [.9, .5]]; return { bad: pts.filter(([fx, fy]) => { const el = document.elementFromPoint(r.left + r.width * fx, r.top + r.height * fy); return !(el && (e === el || e.contains(el))); }).length, h: r.height }; });
            t(tag + '"Create EtelID Account" is not covered and is at least 44px high', !cc.missing && cc.bad === 0 && cc.h >= 43.5, JSON.stringify(cc));
          }
          if (SHOTS && vw === 390) await p.screenshot({ path: path.join(SHOTS, pg.name + '-' + theme + '-' + lang + '.png'), fullPage: true });
          // the language picker sits inside the card, at its right edge (not floating)
          const lp = await p.evaluate(() => { const b = document.getElementById('etel-lang-btn'), c = document.querySelector('.del-auth-card'); if (!b || !c) return null; const r = b.getBoundingClientRect(), cr = c.getBoundingClientRect(); return { right: cr.right - r.right, top: r.top - cr.top, pos: getComputedStyle(b).position }; });
          t(tag + 'the language button is inside the card, at the right, not floating', lp && lp.right >= 0 && lp.right <= 24 && lp.top >= 0 && lp.pos !== 'fixed', JSON.stringify(lp));
          if (pg.name === 'login') {
            const hid = await p.evaluate(() => ['fv-register', 'fv-forgot'].map(id => getComputedStyle(document.getElementById(id)).display));
            t(tag + 'only the sign-in view shows (register and forgot views are hidden)', hid[0] === 'none' && hid[1] === 'none', hid.join(','));
            // the other states: five role buttons ("Choose app") and the register view
            await p.evaluate(() => { const b = Array.from(document.querySelectorAll('#auto-switch button')).find(x => x); if (b) b.click(); else if (typeof showRoleTabs === 'function') showRoleTabs(); });
            await p.waitForTimeout(300);
            const a2 = await p.evaluate(audit);
            const tabs = await p.evaluate(() => Array.from(document.querySelectorAll('.del-rtab')).filter(e => e.getBoundingClientRect().height > 0).map(e => Math.round(e.getBoundingClientRect().height)));
            t(tag + 'role buttons: five, at least 44px high', tabs.length === 5 && tabs.every(h => h >= 44), JSON.stringify(tabs));
            t(tag + 'role buttons state: no gradient / small text / emoji / fixed / bad font', a2.grad.length + a2.small.length + a2.emoji.length + a2.fixed.length + a2.fonts.length === 0, JSON.stringify([a2.grad, a2.small, a2.emoji, a2.fixed, a2.fonts]).slice(0, 300));
            if (SHOTS && vw === 390) await p.screenshot({ path: path.join(SHOTS, pg.name + '-' + theme + '-' + lang + '-roles.png'), fullPage: true });
            await p.evaluate(() => switchMode('register')); await p.waitForTimeout(300);
            const a3 = await p.evaluate(audit);
            const shown = await p.evaluate(() => ['fv-login', 'fv-register'].map(id => getComputedStyle(document.getElementById(id)).display));
            t(tag + 'register view shows alone', shown[0] === 'none' && shown[1] === 'block', shown.join(','));
            t(tag + 'register view: no gradient / small text / emoji / fixed / bad font', a3.grad.length + a3.small.length + a3.emoji.length + a3.fixed.length + a3.fonts.length === 0, JSON.stringify([a3.grad, a3.small, a3.emoji, a3.fixed, a3.fonts]).slice(0, 300));
            if (SHOTS && vw === 390) await p.screenshot({ path: path.join(SHOTS, pg.name + '-' + theme + '-' + lang + '-register.png'), fullPage: true });
          }
          t(tag + 'no page errors', errs.length === 0, errs.join('|'));
          await ctx.close();
        }
      }
    }
  }
  // the sign-in buttons still call the same API action with the same fields, and the server's error shows in a readable box
  for (const [url, action] of [['/delivery/login.html', 'etelid_login'], ['/delivery/admin-login.html', 'admin_etelid_login']]) {
    for (const theme of ['light', 'dark']) {
      const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, serviceWorkers: 'block' });
      await ctx.addInitScript(s => { try { for (const k in s) localStorage.setItem(k, s[k]); } catch (e) {} }, { theme: theme, etel_city: 'hawassa' });
      const p = await ctx.newPage(); const calls = [];
      await p.route(/\.php/, r => { let body = {}; try { body = JSON.parse(r.request().postData() || '{}'); } catch (e) {} if (body.action) calls.push(body); r.fulfill({ contentType: 'application/json', body: JSON.stringify(body.action === action ? { success: false, message: 'Wrong password (test)' } : { success: true, data: {} }) }); });
      await p.goto(HOST + url, { waitUntil: 'load' }); await p.waitForTimeout(800);
      await p.fill('#inp-phone', '+251911000001'); await p.fill('#inp-pw', 'secret-pw'); await p.click('#del-etelid-btn'); await p.waitForTimeout(900);
      const call = calls.find(c => c.action === action);
      t(url + ' ' + theme + ': the main button sends ' + action + ' with the phone and the password', !!call && /911000001/.test(call.identifier || call.phone || '') && (call.password === 'secret-pw'), JSON.stringify(call));
      const al = await p.evaluate(contrast, '#falert'); const vis = await p.evaluate(() => { const a = document.getElementById('falert'); return a && getComputedStyle(a).display !== 'none' && /Wrong password/.test(a.textContent); });
      t(url + ' ' + theme + ': the server error shows in the alert box, readable (AA)', vis && al.ratio >= 4.5, JSON.stringify([vis, al]));
      t(url + ' ' + theme + ': the typed phone stays after the error', (await p.inputValue('#inp-phone')) === '+251911000001');
      await ctx.close();
    }
  }
  // the Help link in the login footer is a plain link, set for the app in use
  { const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, serviceWorkers: 'block' }); const p = await ctx.newPage();
    await p.route(/\.php/, r => r.fulfill({ contentType: 'application/json', body: '{"success":true,"data":{}}' }));
    for (const [qs, app] of [['', 'delivery'], ['?role=driver', 'driver'], ['?role=courier', 'courier'], ['?role=service_giver', 'service'], ['?redirect=ride/', 'ride']]) {
      await p.goto(HOST + '/delivery/login.html' + qs, { waitUntil: 'load' }); await p.waitForTimeout(500);
      const h = await p.evaluate(() => { const a = document.getElementById('del-help-link'); return a ? { href: a.getAttribute('href'), pos: getComputedStyle(a).position, h: a.getBoundingClientRect().height } : null; });
      t('Help link for ' + (qs || 'default') + ' goes to help/?app=' + app, h && h.href.indexOf('help/?app=' + app) > -1 && h.pos !== 'fixed' && h.h >= 43.5, JSON.stringify(h));
    }
    await ctx.close(); }
  await b.close(); srv.close(); console.log(pass + ' passed, ' + fails.length + ' failed'); fails.forEach(f => console.log(' FAIL ' + f)); process.exit(fails.length ? 1 : 0);
})();
