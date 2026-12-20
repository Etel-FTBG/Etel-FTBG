// G3 forgot password (small cleanup): delivery/login.html in a real browser (Playwright, run by hand; NOT in CI).
// The reset stays on the EtelID reset page. This checks: the dead local reset screen is gone, the link still opens the EtelID reset page
// in a new tab and the sign-in page stays, and the rest of the page (register view, errors, sign-in) still works.
//   NODE_PATH=/opt/node22/lib/node_modules node delivery/tests/ui_signin_g3.js
const { chromium } = require('playwright'); const http = require('http'); const fs = require('fs'); const path = require('path');
let pass = 0; const fails = []; const t = (n, c, x) => { if (c) pass++; else fails.push(n + (x ? ' -> ' + x : '')); };
const ROOT = path.join(__dirname, '..', '..');
const MIME = { '.html': 'text/html', '.js': 'application/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.webp': 'image/webp', '.woff2': 'font/woff2' };
const srv = http.createServer((q, r) => { const u = decodeURIComponent(q.url.split('?')[0]).replace(/\.\./g, ''); if (u.indexOf('/EtelId/reset-password') === 0) { r.setHeader('Content-Type', 'text/html'); return r.end('<title>EtelID reset</title><h1>EtelID reset page</h1>'); } fs.readFile(path.join(ROOT, u), (e, d) => { if (e) { r.statusCode = 404; r.end(); } else { r.setHeader('Content-Type', MIME[path.extname(u)] || 'application/octet-stream'); r.end(d); } }); });
(async () => {
  await new Promise(res => srv.listen(0, '127.0.0.1', res)); const HOST = 'http://127.0.0.1:' + srv.address().port; const b = await chromium.launch();
  for (const [scheme, locale, vw] of [['light', 'en-US', 390], ['dark', 'am-ET', 390], ['light', 'en-US', 320]]) {
    const tag = vw + 'px ' + scheme + ' ' + locale + ': ';
    const ctx = await b.newContext({ viewport: { width: vw, height: 844 }, serviceWorkers: 'block', colorScheme: scheme, locale }); ctx.setDefaultTimeout(4000);
    const p = await ctx.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message));
    await p.route(/maps\.googleapis|cdnjs|jsdelivr/, r => r.abort());
    await p.route(/\.php/, r => r.fulfill({ contentType: 'application/json', body: JSON.stringify({ success: false, message: 'Invalid credentials', tries_left: 3, wait_minutes: 15 }) }));
    await p.goto(HOST + '/delivery/login.html', { waitUntil: 'load' }); await p.waitForTimeout(900);
    t(tag + 'the old local reset screen is gone (no #fv-forgot, no reset fields)', await p.evaluate(() => !document.getElementById('fv-forgot') && !document.querySelector('[id^="frst-"]') && !document.getElementById('falert-forgot')));
    t(tag + 'the old reset functions are gone (showForgot, doForgotStep)', await p.evaluate(() => typeof showForgot === 'undefined' && typeof doForgotStep === 'undefined'));
    t(tag + 'no page text about "OTP via Telegram" or "Send OTP"', !/OTP|Telegram/.test(await p.evaluate(() => document.documentElement.innerHTML.replace(/<script[\s\S]*?<\/script>/g, ''))));
    const link = await p.evaluate(() => { const a = document.querySelector('.del-forgot-link'); if (!a) return null; const r = a.getBoundingClientRect(); return { href: a.getAttribute('href'), target: a.target, rel: a.rel, h: r.height, vis: r.width > 0 }; });
    t(tag + 'the Forgot password link is there, 44px high, to /EtelId/reset-password/, new tab, noopener', !!link && link.vis && link.h >= 43.5 && link.href === '/EtelId/reset-password/' && link.target === '_blank' && /noopener/.test(link.rel), JSON.stringify(link));
    const [pop] = await Promise.all([ctx.waitForEvent('page', { timeout: 4000 }).catch(() => null), p.click('.del-forgot-link')]);
    t(tag + 'tapping it opens the EtelID reset page in a new tab', !!pop && /\/EtelId\/reset-password\//.test(pop.url()), pop && pop.url());
    t(tag + 'the sign-in page stays open and unchanged behind it', /login\.html/.test(p.url()) && (await p.evaluate(() => getComputedStyle(document.getElementById('fv-login')).display)) === 'block');
    if (pop) await pop.close();
    // the other views and errors still work
    await p.evaluate(() => switchMode('register')); await p.waitForTimeout(200);
    t(tag + 'Create your EtelID still opens the register view alone', await p.evaluate(() => getComputedStyle(document.getElementById('fv-register')).display === 'block' && getComputedStyle(document.getElementById('fv-login')).display === 'none'));
    await p.evaluate(() => { showAlert('test line', 'err'); }); t(tag + 'showAlert still shows a line in the top box', await p.evaluate(() => /test line/.test(document.getElementById('falert').textContent) && document.getElementById('falert').classList.contains('on')));
    await p.evaluate(() => clearAlert()); t(tag + 'clearAlert still clears it', await p.evaluate(() => document.getElementById('falert').textContent === ''));
    await p.evaluate(() => switchMode('login')); await p.waitForTimeout(150);
    await p.fill('#inp-phone', '911000001'); await p.fill('#inp-pw', 'wrongpw'); await p.click('#del-etelid-btn'); await p.waitForTimeout(800);
    t(tag + 'a wrong password still shows the red line with the tries left (G2)', await p.evaluate(() => { const e = document.getElementById('si-pw-err'); return !e.hidden && /3|\u1200|\u1201|[\u1200-\u137F]/.test(e.textContent); }));
    t(tag + 'no page errors', errs.length === 0, errs.join('|')); await ctx.close();
  }
  await b.close(); srv.close(); console.log(pass + ' passed, ' + fails.length + ' failed'); fails.forEach(f => console.log(' FAIL ' + f)); process.exit(fails.length ? 1 : 0);
})();
