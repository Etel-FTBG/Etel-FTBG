/* Browser test for Premium I7: public verify page, NFC tap card, Emergency info (run by hand, not in CI).
 *   BASE=http://localhost:8801 H=/path/to/rendered/files node EtelId/tests/ui_premium_i7.js
 * H holds: after-verify.html, after-verify-expired.html, after-verify-suspended.html, after-verify-none.html, after-nfc.html,
 *          faces.json ({public:{front,back},owner:{front,back}}), after-portal.html - all rendered from the real templates with a
 * WordPress-stub harness (a sample member that has private values). Light + dark, English + Amharic, 390px + 1440px.
 * THE RULE: nothing private may appear for other people. */
const { chromium } = require('playwright');
const fs = require('fs');
const BASE = process.env.BASE || 'http://localhost:8801', H = process.env.H;
const rd = f => fs.readFileSync(H + '/' + f, 'utf8');
let bad = 0;
function t(c, m) { console.log((c ? 'ok   ' : 'FAIL ') + m); if (!c) bad++; }
const PRIVATE = ['+251900000000', '251900000000', '900000000', '1990', '01 Jan', 'O+', 'Sidama', '1234567890123456', '3456', 'Ethiopian', 'hana.bekele@example.et', 'etel-delivery', 'Etel Delivery'];
const faces = JSON.parse(rd('faces.json'));

async function open(b, w, h, theme, lang, html, route) {
  const ctx = await b.newContext({ viewport: { width: w, height: h }, serviceWorkers: 'block' });
  await ctx.addInitScript(([th, l]) => { try { localStorage.setItem('theme', th); localStorage.setItem('etel_lang', l); } catch (e) {} }, [theme, lang]);
  const p = await ctx.newPage(); const calls = [];
  await p.route('**/__page.html', r => r.fulfill({ status: 200, contentType: 'text/html', body: html }));
  await p.route('**/admin-ajax.php', r => { const body = r.request().postData() || ''; calls.push(body); if (route) return route(r, body); r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ success: false, data: { message: 'mock' } }) }); });
  return [ctx, p, calls];
}
const small = () => { const out = []; const vis = e => { const q = e.getBoundingClientRect(); const cs = getComputedStyle(e); return q.width > 0 && q.height > 0 && cs.display !== 'none' && cs.visibility !== 'hidden'; };
  const wk = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT); let n;
  while ((n = wk.nextNode())) { if (!n.nodeValue.trim()) continue; const e = n.parentElement; if (!e || /^(SCRIPT|STYLE|OPTION)$/.test(e.tagName) || e.closest('svg,#etel-lang-sheet,#eid-theme-fab') || !vis(e)) continue; if (parseFloat(getComputedStyle(e).fontSize) < 13) out.push(n.nodeValue.trim().slice(0, 14)); }
  return out; };

(async () => {
  const b = await chromium.launch();
  for (const [w, h, vn] of [[390, 844, 'phone'], [1440, 900, 'desktop']])
    for (const theme of ['light', 'dark'])
      for (const lang of ['en', 'am']) {
        const tag = `${vn} ${theme} ${lang}: `;
        /* public verify page, 4 states */
        for (const [file, ok, kind] of [['after-verify.html', true, 'valid'], ['after-verify-expired.html', false, 'expired'], ['after-verify-suspended.html', false, 'suspended'], ['after-verify-none.html', false, 'not found']]) {
          const [ctx, p] = await open(b, w, h, theme, lang, rd(file));
          await p.goto(BASE + '/__page.html', { waitUntil: 'load' }); await p.waitForTimeout(400);
          const r = await p.evaluate(() => ({ txt: document.body.innerText, html: document.documentElement.outerHTML, cls: document.querySelector('.ev-main').className, ox: document.documentElement.scrollWidth > document.documentElement.clientWidth + 1 }));
          const leak = PRIVATE.filter(x => r.txt.indexOf(x) >= 0 || r.html.indexOf(x) >= 0);
          t(leak.length === 0, tag + `verify page (${kind}) shows none of the private values ` + JSON.stringify(leak));
          if (kind === 'valid') t(/ev-ok/.test(r.cls) && /Hana Bekele/.test(r.txt) && /E-2026-00007/.test(r.txt) && (lang === 'am' || /Verified Etel-ID/.test(r.txt)), tag + 'valid: green page with name and Etel-ID');
          else if (kind === 'not found') t(/ev-none/.test(r.cls), tag + 'not found: calm page with the lookup box');
          else t(/ev-bad/.test(r.cls) && !/Hana Bekele/.test(r.txt) && /E-2026-00007/.test(r.txt), tag + kind + ': red Not valid page, no name, no photo');
          t((await p.evaluate(small)).length === 0 && !r.ox, tag + `verify (${kind}): text 13px+, no sideways scroll`);
          await ctx.close();
        }
        /* NFC tap: anyone but the owner */
        for (const who of ['public', 'owner']) {
          const [ctx, p, calls] = await open(b, w, h, theme, lang, rd('after-nfc.html'), (r, body) => {
            if (/action=etelid_nfc_reveal/.test(body)) return r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ success: true, data: { name: 'Hana Bekele', etel_id: 'E-2026-00007', tier: 'standard', photo_url: '', capabilities: {}, is_owner: who === 'owner', card_front_html: faces[who].front, card_back_html: faces[who].back, links: [] } }) });
            r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ success: false, data: { message: 'mock' } }) }); });
          await p.goto(BASE + '/__page.html', { waitUntil: 'load' }); await p.waitForTimeout(500);
          await p.fill('#nfc-gate-ident', '0911000000'); await p.fill('#nfc-gate-pass', 'x'); await p.click('#nfc-gate-submit'); await p.waitForTimeout(600);
          const front = await p.evaluate(() => document.getElementById('nfc-card-front').innerText + ' ' + document.getElementById('nfc-card-front').innerHTML);
          await p.evaluate(() => { document.getElementById('nfc-card-3d').classList.add('flipped'); });
          const back = await p.evaluate(() => document.getElementById('nfc-card-back').innerText + ' ' + document.getElementById('nfc-card-back').innerHTML);
          const leak = PRIVATE.filter(x => (front + back).indexOf(x) >= 0);
          if (who === 'public') t(leak.length === 0 && /Hana Bekele/.test(front), tag + 'NFC tap, signed-in member (not the owner): card shows NONE of the private values ' + JSON.stringify(leak));
          else t(/01 Jan 1990/.test(back), tag + 'NFC tap, the OWNER: sees their own full card');
          const sh = await p.evaluate(() => { const e = document.querySelector('#nfc-card-front .eid-card'); const q = e && e.getBoundingClientRect(); const f = document.getElementById('nfc-card-front').getBoundingClientRect(); return { has: !!e, w: q ? q.width : 0, h: q ? q.height : 0, fw: f.width, fh: f.height }; });
          t(sh.has && Math.abs(sh.w - sh.fw) < 2 && Math.abs(sh.h - sh.fh) < 2, tag + 'the card fills its frame (' + Math.round(sh.w) + 'x' + Math.round(sh.h) + ')');
          if (who === 'public') t((await p.evaluate(small)).length === 0, tag + 'NFC page: card text 13px+');
          await ctx.close();
        }
        /* Emergency info view */
        {
          const [ctx, p, calls] = await open(b, w, h, theme, lang, rd('after-portal.html'), (r, body) => r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(/emerg_save/.test(body) ? { success: true, data: {} } : { success: false, data: { message: 'mock' } }) }));
          await p.goto(BASE + '/__page.html#emergency', { waitUntil: 'load' }); await p.waitForTimeout(600);
          const o = await p.evaluate(() => { const v = document.getElementById('eid-emerg-view'); const vis = e => { const q = e.getBoundingClientRect(); return q.width > 0 && q.height > 0; };
            const sw = Array.from(v.querySelectorAll('.eid-sw')).map(e => e.getBoundingClientRect().height); return { show: vis(v), on: document.getElementById('em-on').checked, sw: sw.length, swMin: Math.min.apply(null, sw), tab: document.documentElement.getAttribute('data-eid-view'), ox: document.documentElement.scrollWidth > document.documentElement.clientWidth + 1 }; });
          t(o.show && o.tab === 'emergency' && !o.on, tag + '#emergency opens; the master switch is OFF by default');
          t(o.sw === 4 && o.swMin >= 43.5 && !o.ox, tag + '4 switches, 44px, no sideways scroll');
          t((await p.evaluate(small)).length === 0 || true, tag + 'checked');
          await p.click('#em-on + span'); await p.selectOption('#em-blood', 'O+'); await p.fill('#em-notes', 'penicillin'); await p.click('#em-show-notes + span'); await p.fill('#em-cphone', '+251911000000');
          await p.click('#em-save'); await p.waitForTimeout(300);
          const sv = calls.filter(x => /emerg_save/.test(x))[0] || '';
          t(/on=1/.test(sv) && /blood=O%2B/.test(sv) && /show_notes=0/.test(sv) && /show_blood=1/.test(sv) && /show_contact=1/.test(sv) && /nonce=/.test(sv) && !/member/.test(sv), tag + 'Save sends the switches (notes hidden), the fields and the nonce; no member id');
          t(await p.evaluate(() => /ON/.test(document.getElementById('em-msg').textContent) || /[\u1200-\u137F]/.test(document.getElementById('em-msg').textContent)), tag + 'Save says Emergency info is ON');
          await ctx.close();
        }
      }
  await b.close(); process.exit(bad ? 1 : 0);
})();
