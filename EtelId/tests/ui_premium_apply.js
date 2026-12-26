/* Browser test for the Premium v2 application form (run by hand, not in CI).
 *   BASE=http://localhost:8801 H=/path/to/rendered node EtelId/tests/ui_premium_apply.js
 * H holds after-apply.html (the new template, rendered with a WordPress-stub harness) and before-apply.html (the OLD template from main,
 * rendered the same way). The same scripted visit runs on both and the requests they send must be IDENTICAL (same actions, same fields):
 * the look changed, the behaviour did not. The server is mocked. Light/dark, English/Amharic, 390px/1440px. */
const { chromium } = require('playwright');
const fs = require('fs');
const BASE = process.env.BASE || 'http://localhost:8801', H = process.env.H;
const rd = f => fs.readFileSync(H + '/' + f, 'utf8');
let bad = 0;
function t(c, m) { console.log((c ? 'ok   ' : 'FAIL ') + m); if (!c) bad++; }
const small = () => { const out = []; const wk = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT); let n;
  while ((n = wk.nextNode())) { if (!n.nodeValue.trim()) continue; const e = n.parentElement; if (!e || /^(SCRIPT|STYLE|OPTION)$/.test(e.tagName) || e.closest('svg,#etel-lang-sheet,#eid-theme-fab')) continue; const q = e.getBoundingClientRect(); if (!q.width || !q.height || getComputedStyle(e).display === 'none') continue; if (parseFloat(getComputedStyle(e).fontSize) < 13) out.push(n.nodeValue.trim().slice(0, 14)); } return out; };
const REPLY = {
  etelid_check_duplicate_phone: { success: true, data: { taken: false } }, etelid_check_duplicate_email: { success: true, data: { taken: false } }, etelid_check_duplicate_name: { success: true, data: { duplicate: false, match_level: 0 } },
  etelid_quick_register: { success: true, data: { etel_id: 'E-2026-00009', temp_password: 'Tmp-4321', redirect: 'https://x/portal/' } },
  etelid_auth_register: { success: true, data: { etel_id: 'E-2026-00010', fin: '1234 5678 9012', temp_password: 'Tmp-8765', verify_url: 'https://x/verify/E-2026-00010' } },
};
async function visit(b, file, w, h, theme, lang, scenario) {
  const ctx = await b.newContext({ viewport: { width: w, height: h }, serviceWorkers: 'block' });
  await ctx.addInitScript(([th, l]) => { try { localStorage.setItem('theme', th); localStorage.setItem('etel_lang', l); } catch (e) {} }, [theme, lang]);
  const p = await ctx.newPage(); const posts = [];
  await p.route('**/__page.html', r => r.fulfill({ status: 200, contentType: 'text/html', body: rd(file) }));
  await p.route('**/admin-ajax.php', r => { const body = r.request().postData() || ''; const act = (body.match(/action=([a-z_]+)/) || [])[1]; posts.push(body); r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(REPLY[act] || { success: false, data: { message: 'mock' } }) }); });
  await p.route('**/face-api.min.js', r => r.fulfill({ status: 404, body: '' }));
  await p.route('**/face-models/**', r => r.fulfill({ status: 404, body: '' }));
  await p.goto(BASE + '/__page.html', { waitUntil: 'load' }); await p.waitForTimeout(500);
  const out = await scenario(p, posts);
  await ctx.close(); return out;
}
const quick = async (p, posts) => {
  await p.click('button[onclick="etelIDChooseMode(\'quick\')"]'); await p.waitForTimeout(150);
  await p.fill('#q-full_name', 'Hana Bekele Tadesse'); await p.fill('#q-phone', '0911223344'); await p.fill('#q-email', 'hana@example.et');
  await p.click('#qr-submit-btn'); await p.waitForTimeout(500);
  const review = await p.evaluate(() => document.getElementById('qr-review-summary').innerHTML);
  await p.click('#qr-confirm-btn'); await p.waitForTimeout(500);
  const ok = await p.evaluate(() => ({ id: document.getElementById('qr-res-etel-id').textContent, pw: document.getElementById('qr-res-temp-password').value, shown: document.getElementById('qr-success-state').getBoundingClientRect().width > 0 }));
  return { posts: posts.slice(), review, ok };
};
const full = async (p, posts) => {
  await p.click('button[onclick="etelIDChooseMode(\'full\')"]'); await p.waitForTimeout(150);
  await p.fill('#f-full_name', 'Hana Bekele Tadesse'); await p.fill('#f-dob', '1998-04-12'); await p.selectOption('#f-sex', 'Female'); await p.selectOption('#f-blood_type', 'O+');
  await p.fill('#f-nationality', '<i>Ethiopian</i>'); await p.fill('#f-phone', '0911223344'); await p.fill('#f-email', 'hana@example.et');
  await p.click('button[onclick="etelIDNext(1)"]'); await p.waitForTimeout(600);
  const s2 = await p.evaluate(() => document.getElementById('eid-step-2').getBoundingClientRect().width > 0);
  await p.selectOption('#f-region', { index: 1 }); await p.waitForTimeout(100);
  const zones = await p.evaluate(() => Array.from(document.querySelectorAll('#f-zone option')).map(o => o.value));
  await p.selectOption('#f-zone', { index: 1 }); await p.fill('#f-woreda', 'Bole');
  await p.click('button[onclick="etelIDNext(2)"]'); await p.waitForTimeout(400);
  await p.click('button[onclick="etelIDNext(3)"]'); await p.waitForTimeout(300);
  const review = await p.evaluate(() => document.getElementById('eid-review-summary').innerHTML);
  await p.click('#eid-submit-btn'); await p.waitForTimeout(500);
  const ok = await p.evaluate(() => ({ id: document.getElementById('res-etel-id').textContent, fin: document.getElementById('res-fin').textContent, pw: document.getElementById('res-temp-password').value, href: document.getElementById('res-verify-link').getAttribute('href'), shown: document.getElementById('eid-success-state').getBoundingClientRect().width > 0 }));
  return { posts: posts.slice(), review, ok, s2, zones };
};
(async () => {
  const b = await chromium.launch();
  /* 1. SAME REQUESTS, old page and new page */
  for (const [name, sc] of [['Quick Register', quick], ['Full Registration', full]]) {
    const o = await visit(b, 'before-apply.html', 390, 844, 'light', 'en', sc), n = await visit(b, 'after-apply.html', 390, 844, 'light', 'en', sc);
    t(o.posts.length > 1 && JSON.stringify(o.posts) === JSON.stringify(n.posts), `${name}: the new page sends EXACTLY the same ${n.posts.length} requests as the old page (same actions, same fields, same values)`);
    t(n.ok.shown && /E-2026/.test(n.ok.id) && /Tmp-/.test(n.ok.pw), `${name}: the success screen shows the Etel-ID and the temporary password`);
    if (name === 'Full Registration') t(n.s2 && n.zones.length > 1 && /E-2026-00010/.test(n.ok.id) && /1234 5678 9012/.test(n.ok.fin) && /verify\/E-2026-00010/.test(n.ok.href), 'Full Registration: step 2 zones fill from the region, the success screen shows the Etel-ID, the FIN and the card link');
    if (name === 'Full Registration') t(!/<i>Ethiopian/.test(n.review) && /&lt;i&gt;Ethiopian/.test(n.review) && /<i>Ethiopian/.test(o.review), 'Full Registration review: what was typed is shown as text, never as HTML (the old page put it in as raw HTML)');
  }
  /* 2. LOOK, on the new page only */
  for (const [w, h, vn] of [[390, 844, 'phone'], [1440, 900, 'desktop']])
    for (const theme of ['light', 'dark'])
      for (const lang of ['en', 'am']) {
        const tag = `${vn} ${theme} ${lang}: `;
        await visit(b, 'after-apply.html', w, h, theme, lang, async (p, posts) => {
          const m = await p.evaluate(() => { const cards = Array.from(document.querySelectorAll('.eid-ap-mode')).map(e => e.getBoundingClientRect().height); return { cards, vis: ['af-mode-quick', 'af-mode-full'].map(id => document.getElementById(id).getBoundingClientRect().width > 0), ox: document.documentElement.scrollWidth > document.documentElement.clientWidth + 1, fam: getComputedStyle(document.querySelector('.eid-auth-page')).fontFamily.slice(0, 20) }; });
          t(m.cards.length === 2 && m.cards.every(x => x >= 72) && !m.vis[0] && !m.vis[1] && !m.ox && /Outfit/.test(m.fam), tag + 'opens on the choice: two big 72px+ cards, nothing else open, no sideways scroll, Outfit font');
          t((await p.evaluate(small)).length === 0, tag + 'choice screen: text 13px+');
          const tiny = async () => p.evaluate(() => { const o = []; document.querySelectorAll('button,a,input:not([type=file]):not([type=hidden]),select,.af-pick').forEach(e => { const q = e.getBoundingClientRect(); if (q.width > 0 && q.height > 0 && q.height < 43.5 && !e.closest('#etel-lang-btn,#etel-lang-sheet,#eid-theme-fab,.eid-help-wrap,.eid-auth-switch,.eid-auth-card-footer')) o.push((e.id || e.className) + ' ' + Math.round(q.height)); }); return o; });
          await p.click('button[onclick="etelIDChooseMode(\'quick\')"]'); await p.waitForTimeout(150);
          t((await tiny()).length === 0 && (await p.evaluate(small)).length === 0, tag + 'Quick Register: every field and button 44px+, text 13px+ ' + JSON.stringify((await tiny()).slice(0, 3)));
          await p.click('#qr-submit-btn'); await p.waitForTimeout(150);
          t(await p.evaluate(() => document.getElementById('qr-form-error').classList.contains('show')), tag + 'Quick Register: empty submit shows the message');
          await p.click('button[onclick="etelIDChooseMode(null)"]'); await p.waitForTimeout(150);
          await p.click('button[onclick="etelIDChooseMode(\'full\')"]'); await p.waitForTimeout(150);
          const f1 = await tiny();
          t(f1.length === 0 && (await p.evaluate(small)).length === 0, tag + 'Full step 1: every field and button 44px+, text 13px+ ' + JSON.stringify(f1.slice(0, 3)));
          const st = await p.evaluate(() => Array.from(document.querySelectorAll('.af-step')).map(e => e.className));
          t(st.length === 4 && /active/.test(st[0]), tag + 'four step marks, the first is active');
          await p.click('button[onclick="etelIDNext(1)"]'); await p.waitForTimeout(200);
          t(await p.evaluate(() => document.getElementById('eid-form-error').classList.contains('show')), tag + 'Full step 1: empty Next shows the message');
          await p.fill('#f-full_name', 'Hana Bekele Tadesse'); await p.fill('#f-dob', '1998-04-12'); await p.fill('#f-phone', '0911223344');
          await p.click('button[onclick="etelIDNext(1)"]'); await p.waitForTimeout(500);
          const st2 = await p.evaluate(() => Array.from(document.querySelectorAll('.af-step')).map(e => e.className));
          t(/done/.test(st2[0]) && /active/.test(st2[1]), tag + 'step 1 is marked done, step 2 active');
          await p.selectOption('#f-region', { index: 1 }); await p.selectOption('#f-zone', { index: 1 });
          await p.click('button[onclick="etelIDNext(2)"]'); await p.waitForTimeout(300);
          const f3 = await tiny();
          t(f3.length === 0 && (await p.evaluate(small)).length === 0 && await p.evaluate(() => document.querySelectorAll('.af-pick').length === 7 && document.querySelectorAll('input.af-file[capture]').length === 4), tag + 'Full step 3: the 7 camera and gallery choices are 44px+, 4 of them open the camera ' + JSON.stringify(f3.slice(0, 3)));
          /* a photo goes into the round preview */
          const jpg = await p.evaluate(() => { const c = document.createElement('canvas'); c.width = 320; c.height = 240; const x = c.getContext('2d'); const d = x.createImageData(320, 240); for (let i = 0; i < d.data.length; i += 4) { const v = Math.floor(Math.random() * 255); d.data[i] = v; d.data[i + 1] = 255 - v; d.data[i + 2] = (v * 7) % 255; d.data[i + 3] = 255; } x.putImageData(d, 0, 0); return c.toDataURL('image/jpeg', 0.9).split(',')[1]; });
          await p.setInputFiles('#eid-photo-gallery', { name: 'p.jpg', mimeType: 'image/jpeg', buffer: Buffer.from(jpg, 'base64') }); await p.waitForTimeout(700);
          t(await p.evaluate(() => { const i = document.querySelector('#eid-photo-preview img.af-prev-photo'); return !!i && i.getBoundingClientRect().width > 0; }), tag + 'a chosen photo shows in the round preview');
          await p.setInputFiles('#eid-fayda-front-gallery', { name: 'f.jpg', mimeType: 'image/jpeg', buffer: Buffer.from(jpg, 'base64') }); await p.waitForTimeout(400);
          t(await p.evaluate(() => document.querySelectorAll('#eid-fayda-preview img.af-prev-fayda').length === 1), tag + 'a Fayda side shows as a small preview');
          await p.click('button[onclick="etelIDNext(3)"]'); await p.waitForTimeout(300);
          t(await p.evaluate(() => document.getElementById('eid-form-error').classList.contains('show') && document.getElementById('eid-step-3').getBoundingClientRect().width > 0), tag + 'only one Fayda side: stopped with the message (same rule as before)');
          t((await tiny()).length === 0 && (await p.evaluate(small)).length === 0, tag + 'step 3 with the message: sizes still fine');
          return {};
        });
      }
  await b.close(); process.exit(bad ? 1 : 0);
})();
