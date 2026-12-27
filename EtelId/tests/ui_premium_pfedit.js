/* Browser test for the Premium v2 Edit profile page (run by hand, not in CI).
 *   BASE=http://localhost:8801 H=/path/to/rendered node EtelId/tests/ui_premium_pfedit.js
 * H holds after-pfu.html (new template), before-pfu.html (OLD template from main) and after-pfu-lim.html (a Ride-only account), all rendered
 * with a WordPress-stub harness. The same scripted visit runs on the old and the new page and the requests must be IDENTICAL.
 * Light/dark, English/Amharic, 390px/1440px. */
const { chromium } = require('playwright');
const fs = require('fs');
const BASE = process.env.BASE || 'http://localhost:8801', H = process.env.H;
const rd = f => fs.readFileSync(H + '/' + f, 'utf8');
let bad = 0;
function t(c, m) { console.log((c ? 'ok   ' : 'FAIL ') + m); if (!c) bad++; }
const small = () => { const out = []; const wk = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT); let n;
  while ((n = wk.nextNode())) { if (!n.nodeValue.trim()) continue; const e = n.parentElement; if (!e || /^(SCRIPT|STYLE|OPTION)$/.test(e.tagName) || e.closest('svg,#etel-lang-sheet,#eid-theme-fab')) continue; const q = e.getBoundingClientRect(); if (!q.width || !q.height || getComputedStyle(e).display === 'none') continue; if (parseFloat(getComputedStyle(e).fontSize) < 13) out.push(n.nodeValue.trim().slice(0, 14)); } return out; };
async function open(b, file, w, h, theme, lang, reply) {
  const ctx = await b.newContext({ viewport: { width: w, height: h }, serviceWorkers: 'block' });
  await ctx.addInitScript(([th, l]) => { try { localStorage.setItem('theme', th); localStorage.setItem('etel_lang', l); } catch (e) {} }, [theme, lang]);
  const p = await ctx.newPage(); const posts = []; let dialog = false;
  p.on('dialog', d => { dialog = true; d.dismiss(); });
  await p.route('**/__page.html', r => r.fulfill({ status: 200, contentType: 'text/html', body: rd(file) }));
  await p.route('**/admin-ajax.php', r => { posts.push(r.request().postData() || ''); r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(reply || { success: true, data: { message: 'Profile updated successfully!' } }) }); });
  await p.route('**/portal/**', r => r.fulfill({ status: 200, contentType: 'text/html', body: '<html></html>' }));
  await p.goto(BASE + '/__page.html', { waitUntil: 'load' }); await p.waitForTimeout(500);
  return [ctx, p, posts, () => dialog];
}
const jpgOf = p => p.evaluate(() => { const c = document.createElement('canvas'); c.width = 500; c.height = 400; const x = c.getContext('2d'); x.fillStyle = '#c33'; x.fillRect(0, 0, 500, 400); x.fillStyle = '#39c'; x.fillRect(100, 80, 300, 240); return c.toDataURL('image/jpeg', 0.9).split(',')[1]; });
const save = async (p, posts) => {
  const jpg = await jpgOf(p);
  await p.setInputFiles('#pf-photo-file', { name: 'p.jpg', mimeType: 'image/jpeg', buffer: Buffer.from(jpg, 'base64') }); await p.waitForTimeout(600);
  await p.fill('[name=full_name]', 'Hana Bekele Tadesse'); await p.fill('[name=nationality]', 'Ethiopian'); await p.selectOption('[name=blood_type]', 'A+'); await p.fill('[name=woreda]', 'Bole');
  const hidden0 = await p.evaluate(() => { const w = document.getElementById('pf-curpw-wrap'); return w.getBoundingClientRect().width === 0; });
  await p.fill('[name=email]', 'new@example.et'); await p.waitForTimeout(100);
  const shown = await p.evaluate(() => document.getElementById('pf-curpw-wrap').getBoundingClientRect().width > 0);
  await p.fill('[name=current_password]', 'secret-pass'); await p.click('#pf-submit-btn'); await p.waitForTimeout(500);
  return { posts: posts.slice(), hidden0, shown, name: await p.evaluate(() => document.getElementById('pf-display-name').textContent) };
};
const fayda = async (p, posts) => {
  await p.evaluate(() => { if (window.fidToggle) window.fidToggle(); else document.getElementById('fid-toggle').click(); }); await p.waitForTimeout(150);
  const jpg = await jpgOf(p);
  const dis0 = await p.evaluate(() => document.getElementById('fid-submit').disabled);
  await p.setInputFiles('#fid-front', { name: 'f.jpg', mimeType: 'image/jpeg', buffer: Buffer.from(jpg, 'base64') }); await p.waitForTimeout(300);
  const dis1 = await p.evaluate(() => document.getElementById('fid-submit').disabled);
  await p.setInputFiles('#fid-back', { name: 'b.jpg', mimeType: 'image/jpeg', buffer: Buffer.from(jpg, 'base64') }); await p.waitForTimeout(300);
  const dis2 = await p.evaluate(() => document.getElementById('fid-submit').disabled);
  await p.click('#fid-submit'); await p.waitForTimeout(300);
  return { posts: posts.slice(), dis: [dis0, dis1, dis2], previews: await p.evaluate(() => document.querySelectorAll('#fid-preview img').length) };
};
(async () => {
  const b = await chromium.launch();
  /* 1. SAME REQUESTS, old page and new page */
  { const [c1, p1, q1] = await open(b, 'before-pfu.html', 390, 844, 'light', 'en'); const o = await save(p1, q1); await c1.close();
    const [c2, p2, q2] = await open(b, 'after-pfu.html', 390, 844, 'light', 'en'); const n = await save(p2, q2); await c2.close();
    t(o.posts.length === 1 && JSON.stringify(o.posts) === JSON.stringify(n.posts), 'Save: the new page sends EXACTLY the same request as the old page (all fields, the new photo, the email and the current password)');
    t(/action=etelid_profile_update&nonce=n0nce/.test(n.posts[0]) && /current_password=secret-pass/.test(n.posts[0]) && /photo_url=data%3Aimage%2Fjpeg/.test(n.posts[0]), 'Save: it is the profile update call, with the nonce, the photo and the current password');
    t(o.hidden0 && n.hidden0 && o.shown && n.shown, 'the current-password box is hidden until the email is changed, then shows (old and new)');
    t(/Hana Bekele Tadesse/.test(n.name), 'after a good save the name at the top updates'); }
  { const [c1, p1, q1] = await open(b, 'before-pfu.html', 390, 844, 'light', 'en'); const o = await fayda(p1, q1); await c1.close();
    const [c2, p2, q2] = await open(b, 'after-pfu.html', 390, 844, 'light', 'en'); const n = await fayda(p2, q2); await c2.close();
    t(o.posts.length === 1 && JSON.stringify(o.posts) === JSON.stringify(n.posts), 'Fayda ID: the new page sends EXACTLY the same request as the old page');
    t(/action=etelid_fayda_id_submit&nonce=n0nce/.test(n.posts[0]) && /front_image=/.test(n.posts[0]) && /back_image=/.test(n.posts[0]), 'Fayda ID: the right call, with the auth nonce, front_image and back_image');
    t(JSON.stringify(n.dis) === JSON.stringify([true, true, false]) && n.previews === 2, 'Fayda ID: Submit stays off until BOTH sides are chosen, and both show a preview (same as the old page)'); }
  /* 2. messages */
  { const [c, p, q, dlg] = await open(b, 'after-pfu.html', 390, 844, 'light', 'en', { success: false, data: { message: 'Email <b>already</b> used.' } });
    await p.click('#pf-submit-btn'); await p.waitForTimeout(400);
    t(await p.evaluate(() => { const e = document.getElementById('pf-err'); return e.classList.contains('show') && /already/.test(e.textContent) && !e.querySelector('b') && !document.getElementById('pf-submit-btn').disabled; }), 'a server error is shown as plain text (no HTML), and Save works again');
    await p.setInputFiles('#pf-photo-file', { name: 'x.txt', mimeType: 'text/plain', buffer: Buffer.from('hello') }); await p.waitForTimeout(200);
    t(await p.evaluate(() => document.getElementById('pf-photo-err').classList.contains('show')) && !dlg(), 'a file that is not an image: a message on the page, no pop-up'); await c.close(); }
  /* 3. look */
  for (const [w, h, vn] of [[390, 844, 'phone'], [1440, 900, 'desktop']])
    for (const theme of ['light', 'dark'])
      for (const lang of ['en', 'am'])
        for (const file of ['after-pfu.html', 'after-pfu-lim.html']) {
          const tag = `${vn} ${theme} ${lang} ${file === 'after-pfu.html' ? '' : '(Ride-only) '}: `;
          const [c, p] = await open(b, file, w, h, theme, lang);
          const tiny = await p.evaluate(() => { const o = []; document.querySelectorAll('button,a,input:not([type=file]):not([type=hidden]),select,.eid-pf-pick').forEach(e => { const q = e.getBoundingClientRect(); if (q.width > 0 && q.height > 0 && q.height < 43.5 && !e.closest('#etel-lang-btn,#etel-lang-sheet,#eid-theme-fab,.eid-help-wrap')) o.push((e.id || e.className) + ' ' + Math.round(q.height)); }); return o; });
          const r = await p.evaluate(() => ({ ox: document.documentElement.scrollWidth > document.documentElement.clientWidth + 1, fam: getComputedStyle(document.querySelector('.eid-auth-page')).fontFamily.slice(0, 20), lim: !!document.getElementById('limited-card'), fid: !!document.getElementById('fid-banner'), up: document.getElementById('fid-upload') ? document.getElementById('fid-upload').getBoundingClientRect().width : -1 }));
          t(tiny.length === 0 && !r.ox && /Outfit/.test(r.fam) && r.fid && r.up === 0, tag + 'every field and button 44px+, no sideways scroll, Outfit font, Fayda box closed ' + JSON.stringify(tiny.slice(0, 3)));
          t((await p.evaluate(small)).length === 0, tag + 'text 13px+');
          if (file === 'after-pfu-lim.html') t(r.lim && await p.evaluate(() => document.querySelectorAll('.eid-lim-row').length === 3), tag + 'the Ride-only notice lists the 3 items');
          else {
            await p.click('#fid-toggle'); await p.waitForTimeout(100);
            t(await p.evaluate(() => document.getElementById('fid-upload').getBoundingClientRect().width > 0), tag + 'the Fayda ID banner opens its upload box');
            t((await p.evaluate(small)).length === 0, tag + 'Fayda box open: text 13px+');
          }
          await c.close();
        }
  await b.close(); process.exit(bad ? 1 : 0);
})();
