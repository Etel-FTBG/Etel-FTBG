/* Browser test for the Premium v2 second verification page (run by hand, not in CI).
 *   BASE=http://localhost:8801 H=/path/to/rendered node EtelId/tests/ui_premium_pass2.js
 * H holds after-pass2.html (not yet verified) and after-pass2-done.html (already verified), rendered from the real template
 * with a WordPress-stub harness. The server is mocked. Light/dark, English/Amharic, 390px/1440px. */
const { chromium } = require('playwright');
const fs = require('fs');
const BASE = process.env.BASE || 'http://localhost:8801', H = process.env.H;
const rd = f => fs.readFileSync(H + '/' + f, 'utf8');
let bad = 0;
function t(c, m) { console.log((c ? 'ok   ' : 'FAIL ') + m); if (!c) bad++; }
const PNG = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==', 'base64');
const small = () => { const out = []; const wk = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT); let n;
  while ((n = wk.nextNode())) { if (!n.nodeValue.trim()) continue; const e = n.parentElement; if (!e || /^(SCRIPT|STYLE|OPTION)$/.test(e.tagName) || e.closest('svg,#etel-lang-sheet,#eid-theme-fab')) continue; const q = e.getBoundingClientRect(); if (!q.width || !q.height || getComputedStyle(e).display === 'none') continue; if (parseFloat(getComputedStyle(e).fontSize) < 13) out.push(n.nodeValue.trim().slice(0, 14)); } return out; };
(async () => {
  const b = await chromium.launch();
  for (const [w, h, vn] of [[390, 844, 'phone'], [1440, 900, 'desktop']])
    for (const theme of ['light', 'dark'])
      for (const lang of ['en', 'am']) {
        const tag = `${vn} ${theme} ${lang}: `;
        const mk = async (file, reply) => {
          const ctx = await b.newContext({ viewport: { width: w, height: h }, serviceWorkers: 'block' });
          await ctx.addInitScript(([th, l]) => { try { localStorage.setItem('theme', th); localStorage.setItem('etel_lang', l); } catch (e) {} }, [theme, lang]);
          const p = await ctx.newPage(); const posts = [];
          await p.route('**/__page.html', r => r.fulfill({ status: 200, contentType: 'text/html', body: rd(file) }));
          await p.route('**/admin-ajax.php', r => { const req = r.request(); posts.push({ ct: req.headers()['content-type'] || '', body: req.postData() || '' }); r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(reply || { success: false, data: { message: 'mock' } }) }); });
          p.on('dialog', d => d.dismiss());
          await p.goto(BASE + '/__page.html', { waitUntil: 'load' }); await p.waitForTimeout(500);
          return [ctx, p, posts];
        };
        /* done state */
        { const [ctx, p] = await mk('after-pass2-done.html');
          const r = await p.evaluate(() => ({ txt: document.body.innerText, form: !!document.getElementById('p2-submit'), ox: document.documentElement.scrollWidth > document.documentElement.clientWidth + 1, btn: document.querySelector('.eid-p2-done .eid-step-next').getBoundingClientRect().height }));
          t(!r.form && /Sample Member/.test(r.txt) && r.btn >= 44 && !r.ox, tag + 'already verified: confirmation with the name, a 44px button back to the portal, no form');
          t((await p.evaluate(small)).length === 0, tag + 'done: text 13px+'); await ctx.close(); }
        /* form state */
        const [ctx, p, posts] = await mk('after-pass2.html', { success: true, data: {} });
        const a0 = await p.evaluate(() => { const vis = id => { const e = document.getElementById(id); return !!e && e.getBoundingClientRect().width > 0; }; const hero = document.querySelector('.eid-p2-hero'); const cs = getComputedStyle(document.querySelector('.eid-auth-page'));
          return { s1: vis('p2-step-1'), s2: vis('p2-step-2'), start: vis('p2-start'), cap: vis('p2-capture'), up: vis('p2-upload'), retake: vis('p2-retake'), dots: document.querySelectorAll('.eid-reg-dot').length, ox: document.documentElement.scrollWidth > document.documentElement.clientWidth + 1, bg: cs.backgroundColor, fam: cs.fontFamily.slice(0, 20) }; });
        t(a0.s1 && !a0.s2 && a0.start && !a0.cap && a0.up && !a0.retake && a0.dots === 2 && !a0.ox, tag + 'opens on step 1 (face photo): camera and upload buttons, 2 step dots, no sideways scroll');
        t(/Outfit/.test(a0.fam), tag + 'font is Outfit');
        const tiny = await p.evaluate(() => { const o = []; document.querySelectorAll('button,a,input,select').forEach(e => { const q = e.getBoundingClientRect(); if (q.width > 0 && q.height > 0 && q.height < 43.5 && !e.hidden && e.type !== 'file' && !e.closest('#etel-lang-btn,#etel-lang-sheet,#eid-theme-fab')) o.push((e.id || e.className) + ' ' + Math.round(q.height)); }); return o; });
        t(tiny.length === 0, tag + 'every button and field is 44px+ (the shared language switch is excluded) ' + JSON.stringify(tiny.slice(0, 3)));
        t((await p.evaluate(small)).length === 0, tag + 'step 1: text 13px+');
        /* continue without a photo */
        await p.click('#p2-next'); await p.waitForTimeout(150);
        t(await p.evaluate(() => document.getElementById('p2-err-face').classList.contains('show') && document.getElementById('p2-step-2').hidden), tag + 'Continue with no photo: a message under the photo, stays on step 1');
        /* upload a selfie */
        await p.setInputFiles('#p2-file', { name: 's.png', mimeType: 'image/png', buffer: PNG }); await p.waitForTimeout(400);
        const a1 = await p.evaluate(() => ({ img: !!document.querySelector('#p2-cam-box img'), retake: document.getElementById('p2-retake').getBoundingClientRect().width > 0, up: document.getElementById('p2-upload').getBoundingClientRect().width > 0, filled: document.getElementById('p2-cam-box').classList.contains('filled') }));
        t(a1.img && a1.retake && !a1.up && a1.filled, tag + 'photo shows in the round frame, with Retake');
        await p.click('#p2-retake'); await p.waitForTimeout(150);
        t(await p.evaluate(() => !document.querySelector('#p2-cam-box img') && document.getElementById('p2-start').getBoundingClientRect().width > 0), tag + 'Retake clears the photo');
        await p.setInputFiles('#p2-file', { name: 's.png', mimeType: 'image/png', buffer: PNG }); await p.waitForTimeout(400);
        await p.click('#p2-next'); await p.waitForTimeout(150);
        const a2 = await p.evaluate(() => ({ s1: document.getElementById('p2-step-1').hidden, s2: !document.getElementById('p2-step-2').hidden, d1: document.getElementById('p2-dot-1').className, d2: document.getElementById('p2-dot-2').className }));
        t(a2.s1 && a2.s2 && /done/.test(a2.d1) && /active/.test(a2.d2), tag + 'Continue goes to step 2 and marks step 1 done');
        t((await p.evaluate(small)).length === 0, tag + 'step 2: text 13px+');
        const tiny2 = await p.evaluate(() => { const o = []; document.querySelectorAll('#p2-step-2 button,#p2-step-2 input,#p2-step-2 select').forEach(e => { const q = e.getBoundingClientRect(); if (q.width > 0 && q.height < 43.5) o.push((e.id) + ' ' + Math.round(q.height)); }); return o; });
        t(tiny2.length === 0, tag + 'step 2: fields and buttons 44px+ ' + JSON.stringify(tiny2));
        /* validation, per field */
        await p.click('#p2-submit'); await p.waitForTimeout(150);
        t(await p.evaluate(() => ['occupation', 'income_range', 'source_of_funds', 'next_of_kin_name', 'next_of_kin_phone'].every(id => document.getElementById('p2-err-' + id).classList.contains('show') && document.getElementById(id).classList.contains('has-error'))) && posts.length === 0, tag + 'empty submit: a message under every field, nothing sent');
        /* fill and submit */
        await p.fill('#occupation', 'Driver'); await p.selectOption('#income_range', { index: 2 }); await p.selectOption('#source_of_funds', 'Savings'); await p.fill('#next_of_kin_name', 'Abel Bekele'); await p.fill('#next_of_kin_phone', '0911000000');
        await p.click('#p2-submit'); await p.waitForTimeout(300);
        const sent = posts.filter(x => /etelid_pass2_submit/.test(x.body) || /etelid_pass2_submit/.test(x.ct))[0];
        t(!!sent, tag + 'Submit calls etelid_pass2_submit');
        const raw = sent ? sent.body : '';
        t(['nonce', 'face_image', 'occupation', 'income_range', 'source_of_funds', 'next_of_kin_name', 'next_of_kin_phone'].every(k => raw.indexOf('name="' + k + '"') >= 0) && /Driver/.test(raw) && /Savings/.test(raw) && /Abel Bekele/.test(raw) && /data:image/.test(raw), tag + 'sends the nonce, the photo and all 5 fields');
        t(!/name="(member|member_id|user|id|kyc_level)"/.test(raw), tag + 'sends no member id and no level');
        t(await p.evaluate(() => document.getElementById('p2-ok').classList.contains('show')), tag + 'success shows a confirmation message');
        await ctx.close();
        /* server says no: message shown, button comes back */
        { const [c2, p2, ps] = await mk('after-pass2.html', { success: false, data: { message: 'Photo is too dark.' } });
          await p2.setInputFiles('#p2-file', { name: 's.png', mimeType: 'image/png', buffer: PNG }); await p2.waitForTimeout(300); await p2.click('#p2-next');
          await p2.fill('#occupation', 'Driver'); await p2.selectOption('#income_range', { index: 1 }); await p2.selectOption('#source_of_funds', { index: 1 }); await p2.fill('#next_of_kin_name', 'A B'); await p2.fill('#next_of_kin_phone', '0911');
          await p2.click('#p2-submit'); await p2.waitForTimeout(300);
          t(await p2.evaluate(() => /too dark/.test(document.getElementById('p2-err-text').textContent) && document.getElementById('p2-err').classList.contains('show') && !document.getElementById('p2-submit').disabled), tag + 'a server error is shown and the button works again');
          await p2.click('#p2-back'); await p2.waitForTimeout(150);
          t(await p2.evaluate(() => !document.getElementById('p2-step-1').hidden && !!document.querySelector('#p2-cam-box img')), tag + 'Back keeps the chosen photo');
          await c2.close(); }
      }
  await b.close(); process.exit(bad ? 1 : 0);
})();
