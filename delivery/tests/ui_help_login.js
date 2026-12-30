// Help page sign-in screen (delivery/help/, the .lg-* look): styled, usable and not broken. Real page, mocked API. By hand, not in CI.
//   node delivery/tests/ui_help_login.js      (needs Playwright)
// The Help page used to be unstyled (the .lg-* rules had been removed from ../agent/app.css); they are in help.css now.
const { chromium } = require('playwright'); const http = require('http'); const fs = require('fs'); const path = require('path');
let pass = 0; const fails = []; const t = (c, n, x) => { if (c) pass++; else fails.push(n + (x ? ' -> ' + x : '')); };
const ROOT = process.env.ROOT_DIR || path.join(__dirname, '..', '..');
const MIME = { '.html': 'text/html', '.js': 'application/javascript', '.css': 'text/css', '.json': 'application/json', '.png': 'image/png', '.svg': 'image/svg+xml', '.webp': 'image/webp', '.woff2': 'font/woff2' };
const srv = http.createServer((q, r) => { let p = path.join(ROOT, decodeURIComponent(q.url.split('?')[0])); if (fs.existsSync(p) && fs.statSync(p).isDirectory()) p = path.join(p, 'index.html'); if (!p.startsWith(ROOT) || !fs.existsSync(p)) { r.statusCode = 404; return r.end(); } r.setHeader('Content-Type', MIME[path.extname(p)] || 'application/octet-stream'); fs.createReadStream(p).pipe(r); });
(async () => {
  await new Promise(r => srv.listen(0, r)); const HOST = 'http://127.0.0.1:' + srv.address().port; const b = await chromium.launch();
  for (const [w, h, vn] of [[390, 844, 'phone'], [1366, 760, 'desktop']]) for (const theme of ['light', 'dark']) for (const lang of ['en', 'am']) {
    const tag = `${vn} ${theme} ${lang}: `;
    const ctx = await b.newContext({ viewport: { width: w, height: h }, serviceWorkers: 'block' });
    await ctx.addInitScript(([th, l]) => { try { localStorage.setItem('theme', th); localStorage.setItem('etel_lang', l); localStorage.setItem('lang', l); } catch (e) {} }, [theme, lang]);
    const p = await ctx.newPage(); const errs = []; p.on('pageerror', e => errs.push(String(e).slice(0, 100)));
    await p.route('**/api/boot.php**', r => r.fulfill({ contentType: 'application/json', body: JSON.stringify({ success: false, message: 'x' }) }));
    await p.goto(HOST + '/delivery/help/?app=id#/new', { waitUntil: 'load' }); await p.waitForTimeout(1500);
    const d = await p.evaluate(() => {
      const q = s => document.querySelector(s), r = e => e ? e.getBoundingClientRect() : { width: 0, height: 0, left: 0, right: 0 };
      const cs = (s, k) => { const e = q(s); return e ? getComputedStyle(e)[k] : ''; };
      const logo = q('.lg-logo'), card = q('.lg-card'), go = q('.lg-go'), inp = q('.lg-in2'), wrap = q('.lg-w');
      const small = []; document.querySelectorAll('button, input, a.lg-link, a.lg-alt').forEach(e => { const b = e.getBoundingClientRect(); if (b.width > 0 && b.height > 0 && b.height < 43.5) small.push((e.className || e.tagName) + ' ' + Math.round(b.height)); });
      return { has: !!card && !!go && !!inp, logoW: Math.round(r(logo).width), logoOk: logo && logo.complete && logo.naturalWidth > 0, cardRadius: cs('.lg-card', 'borderRadius'), cardPad: cs('.lg-card', 'paddingTop'), wrapDisplay: cs('.lg-w', 'display'),
        goW: Math.round(r(go).width), cardW: Math.round(r(card).width), goH: Math.round(r(go).height), inH: Math.round(r(inp).height), bg: cs('.lg-bg', 'backgroundColor'), small, ox: document.documentElement.scrollWidth > document.documentElement.clientWidth + 1,
        inCard: r(inp).left >= r(card).left - 1 && r(inp).right <= r(card).right + 1, fontMin: Math.min(...[...document.querySelectorAll('.lg-card *')].filter(e => e.childElementCount === 0 && (e.textContent || '').trim()).map(e => parseFloat(getComputedStyle(e).fontSize))) };
    });
    if (process.env.DBG) console.log('DBG', tag, JSON.stringify(d).slice(0, 300));
    t(d.has, tag + 'the sign-in card, field and Sign in button are there');
    t(d.logoOk && d.logoW > 100 && d.logoW <= 200, tag + 'the logo is a sensible size (' + d.logoW + 'px), not the full-width picture');
    t(d.cardRadius !== '0px' && d.cardPad !== '0px' && d.wrapDisplay === 'flex', tag + 'the card is a rounded card with padding and the field is a flex row (styled) ' + d.cardRadius + ' ' + d.cardPad + ' ' + d.wrapDisplay);
    t(d.goW >= d.cardW - 70 && d.goH >= 44 && d.inH >= 44, tag + 'the Sign in button is wide and the field is tall enough (button ' + d.goW + 'x' + d.goH + ', field ' + d.inH + 'px)');
    t(d.inCard && !d.ox, tag + 'nothing runs outside the card, no sideways scroll');
    t(d.small.length === 0, tag + 'every button, link and field is 44px+ ' + JSON.stringify(d.small.slice(0, 3)));
    t(d.fontMin >= 13, tag + 'no text under 13px (' + d.fontMin + ')');
    t(theme === 'dark' ? /rgb\((10|11|12), ?(7|8|9)/.test(d.bg) || d.bg !== 'rgba(0, 0, 0, 0)' : d.bg !== 'rgba(0, 0, 0, 0)', tag + 'the page has its own background colour ' + d.bg);
    t(errs.length === 0, tag + 'no script error ' + JSON.stringify(errs));
    if (process.env.SHOTS && lang === 'en' && vn === 'phone') await p.screenshot({ path: path.join(process.env.SHOTS, 'help-' + theme + '.png') });
    await ctx.close();
  }
  await b.close(); srv.close();
  console.log(pass + ' ok, ' + fails.length + ' failed'); fails.forEach(f => console.log('FAIL ' + f)); process.exit(fails.length ? 1 : 0);
})();
