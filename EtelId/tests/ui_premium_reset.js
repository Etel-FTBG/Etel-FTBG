/* Browser test for the Premium v2 Reset password page (run by hand, not in CI).
 *   BASE=http://localhost:8801 H=/path/to/rendered node EtelId/tests/ui_premium_reset.js
 * H holds after-reset.html (templates/reset-password.php rendered with a WordPress-stub harness). The server is mocked.
 * Light/dark, English/Amharic, 390px/1440px. */
const { chromium } = require('playwright');
const fs = require('fs');
const BASE = process.env.BASE || 'http://localhost:8801', H = process.env.H;
const html = fs.readFileSync(H + '/after-reset.html', 'utf8');
let bad = 0;
function t(c, m) { console.log((c ? 'ok   ' : 'FAIL ') + m); if (!c) bad++; }
const small = () => { const out = []; const wk = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT); let n;
  while ((n = wk.nextNode())) { if (!n.nodeValue.trim()) continue; const e = n.parentElement; if (!e || /^(SCRIPT|STYLE|OPTION)$/.test(e.tagName) || e.closest('svg,#etel-lang-sheet,#eid-theme-fab')) continue; const q = e.getBoundingClientRect(); if (!q.width || !q.height || getComputedStyle(e).display === 'none') continue; if (parseFloat(getComputedStyle(e).fontSize) < 13) out.push(n.nodeValue.trim().slice(0, 14)); } return out; };
(async () => {
  const b = await chromium.launch();
  for (const [w, h, vn] of [[390, 844, 'phone'], [1440, 900, 'desktop']])
    for (const theme of ['light', 'dark'])
      for (const lang of ['en', 'am']) {
        const tag = `${vn} ${theme} ${lang}: `;
        const open = async (replies) => {
          const ctx = await b.newContext({ viewport: { width: w, height: h }, serviceWorkers: 'block' });
          await ctx.addInitScript(([th, l]) => { try { localStorage.setItem('theme', th); localStorage.setItem('etel_lang', l); } catch (e) {} }, [theme, lang]);
          const p = await ctx.newPage(); const posts = [];
          await p.route('**/__page.html', r => r.fulfill({ status: 200, contentType: 'text/html', body: html }));
          await p.route('**/admin-ajax.php', r => { const body = r.request().postData() || ''; posts.push(body); const act = (body.match(/action=([a-z_]+)/) || [])[1]; r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(replies[act] || { success: false, data: { message: 'mock' } }) }); });
          await p.goto(BASE + '/__page.html', { waitUntil: 'load' }); await p.waitForTimeout(500);
          return [ctx, p, posts];
        };
        const [ctx, p, posts] = await open({ etelid_forgot_password: { success: true, data: { message: 'We sent a code to your email.' } }, etelid_reset_password: { success: true, data: {} } });
        const a0 = await p.evaluate(() => { const vis = id => document.getElementById(id).getBoundingClientRect().width > 0; return { s1: vis('rp-step-1'), s2: vis('rp-step-2'), ox: document.documentElement.scrollWidth > document.documentElement.clientWidth + 1, chips: document.querySelectorAll('.eid-rp-ch').length, wa: document.querySelector('input[value="whatsapp"]').disabled, sms: document.querySelector('input[value="sms"]').disabled, def: document.querySelector('input[name="rp-channel"]:checked').value, fam: getComputedStyle(document.body).fontFamily.slice(0, 20) }; });
        t(a0.s1 && !a0.s2 && !a0.ox && a0.chips === 5 && a0.wa && a0.def === 'auto', tag + 'step 1: 5 ways to get the code, whatsapp off, "any available" chosen, no sideways scroll');
        const tiny = await p.evaluate(() => { const o = []; document.querySelectorAll('button,a,input:not([type=radio]),.eid-rp-ch').forEach(e => { const q = e.getBoundingClientRect(); if (q.width > 0 && q.height > 0 && q.height < 43.5 && !e.hidden && !e.closest('#etel-lang-btn,#etel-lang-sheet,#eid-theme-fab,.eid-help-wrap')) o.push((e.id || e.className) + ' ' + Math.round(q.height)); }); return o; });
        t(tiny.length === 0, tag + 'every button, link, field and choice is 44px+ ' + JSON.stringify(tiny.slice(0, 3)));
        t((await p.evaluate(small)).length === 0, tag + 'step 1: text 13px+');
        await p.click('#rp-send-btn'); await p.waitForTimeout(150);
        t(await p.evaluate(() => document.getElementById('rp-err').classList.contains('show')) && posts.length === 0, tag + 'empty send: a message, nothing sent');
        await p.click('.eid-rp-ch:has(input[value="email"])'); await p.waitForTimeout(100);
        t(await p.evaluate(() => document.querySelector('input[value="email"]').checked && document.querySelectorAll('.eid-rp-ch.on').length === 1 && document.querySelector('.eid-rp-ch.on input').value === 'email'), tag + 'choosing Email marks only Email');
        await p.fill('#rp-identifier', 'EG-2026-00007'); await p.click('#rp-send-btn'); await p.waitForTimeout(300);
        const s1 = posts.filter(x => /etelid_forgot_password/.test(x))[0] || '';
        t(/nonce=n0nce/.test(s1) && /identifier=EG-2026-00007/.test(s1) && /channel=email/.test(s1) && !/member|user_id/.test(s1), tag + 'sends action, public nonce, identifier and channel only');
        const a1 = await p.evaluate(() => ({ s1: document.getElementById('rp-step-1').hidden, s2: !document.getElementById('rp-step-2').hidden, sub: document.getElementById('rp-step2-sub').textContent, d1: document.getElementById('rp-dot-1').className, d2: document.getElementById('rp-dot-2').className, rd: document.getElementById('rp-resend-btn').disabled, tm: document.getElementById('rp-resend-timer').textContent }));
        t(a1.s1 && a1.s2 && /We sent a code/.test(a1.sub) && /done/.test(a1.d1) && /active/.test(a1.d2) && a1.rd && +a1.tm <= 60 && +a1.tm >= 58, tag + 'goes to step 2 with the server message, resend waits 60s');
        t((await p.evaluate(small)).length === 0, tag + 'step 2: text 13px+');
        await p.fill('#rp-code', '12ab34'); t(await p.inputValue('#rp-code') === '1234', tag + 'the code field takes digits only');
        await p.fill('#rp-code', '123'); await p.click('#rp-reset-btn'); await p.waitForTimeout(100);
        t(await p.evaluate(() => /6-digit|\u1263\u1219|\u12A0\u129B/.test(document.getElementById('rp-err-text').textContent) || document.getElementById('rp-err').classList.contains('show')), tag + 'short code: a message');
        await p.fill('#rp-code', '123456'); await p.fill('#rp-new-password', 'abc'); await p.fill('#rp-confirm-password', 'abc'); await p.click('#rp-reset-btn'); await p.waitForTimeout(100);
        t(await p.evaluate(() => document.getElementById('rp-err').classList.contains('show')) && !posts.some(x => /etelid_reset_password/.test(x)), tag + 'short password: a message, nothing sent');
        await p.fill('#rp-new-password', 'abcdef'); await p.fill('#rp-confirm-password', 'abcdeg'); await p.click('#rp-reset-btn'); await p.waitForTimeout(100);
        t(!posts.some(x => /etelid_reset_password/.test(x)), tag + 'passwords that differ: nothing sent');
        const st = async pw => { await p.fill('#rp-new-password', pw); return p.evaluate(() => ({ c: document.getElementById('rp-strength-lbl').className, w: parseFloat(document.getElementById('rp-strength-fill').style.width) })); };
        const s_weak = await st('abcdef'), s_good = await st('Abcdefgh12'), s_strong = await st('Abcdefgh12!');
        t(/weak/.test(s_weak.c) && /good/.test(s_good.c) && /strong/.test(s_strong.c) && s_weak.w < s_good.w && s_good.w < s_strong.w, tag + 'strength meter: weak, good, strong');
        await p.click('[data-for="rp-new-password"]'); t(await p.evaluate(() => document.getElementById('rp-new-password').type === 'text'), tag + 'the eye shows the password');
        await p.click('[data-for="rp-new-password"]');
        await p.fill('#rp-new-password', 'Abcdefgh12!'); await p.fill('#rp-confirm-password', 'Abcdefgh12!'); await p.click('#rp-reset-btn'); await p.waitForTimeout(300);
        const s2 = posts.filter(x => /etelid_reset_password/.test(x))[0] || '';
        t(/nonce=n0nce/.test(s2) && /identifier=EG-2026-00007/.test(s2) && /code=123456/.test(s2) && /new_password=Abcdefgh12!?/.test(s2) && !/confirm/.test(s2), tag + 'sends action, nonce, identifier, code and new_password; the confirmation stays in the browser');
        const a2 = await p.evaluate(() => ({ done: !document.getElementById('rp-done').hidden, dots: document.querySelector('.eid-reg-dots').hidden, s2: document.getElementById('rp-step-2').hidden, href: document.querySelector('#rp-done a').getAttribute('href'), h: document.querySelector('#rp-done a').getBoundingClientRect().height }));
        t(a2.done && a2.dots && a2.s2 && /\/login\/$/.test(a2.href) && a2.h >= 44, tag + 'success: "Password updated" with a 44px button to sign in');
        await ctx.close();
        /* "wait" answer: success:true but nothing was sent -> stay on step 1 */
        { const [c2, p2] = await open({ etelid_forgot_password: { success: true, data: { wait_seconds: 120, message: 'Please wait 2 minutes.' } } });
          await p2.fill('#rp-identifier', '0911000000'); await p2.click('#rp-send-btn'); await p2.waitForTimeout(300);
          t(await p2.evaluate(() => !document.getElementById('rp-step-1').hidden && document.getElementById('rp-step-2').hidden && /wait 2 minutes/.test(document.getElementById('rp-err-text').textContent)), tag + 'a "please wait" answer stays on step 1 and shows the message');
          await c2.close(); }
        { const [c3, p3] = await open({ etelid_forgot_password: { success: false, data: { message: 'Too many tries.' } } });
          await p3.fill('#rp-identifier', '0911000000'); await p3.click('#rp-send-btn'); await p3.waitForTimeout(300);
          t(await p3.evaluate(() => /Too many tries/.test(document.getElementById('rp-err-text').textContent) && !document.getElementById('rp-send-btn').disabled), tag + 'a server error is shown and the button works again');
          await c3.close(); }
      }
  await b.close(); process.exit(bad ? 1 : 0);
})();
