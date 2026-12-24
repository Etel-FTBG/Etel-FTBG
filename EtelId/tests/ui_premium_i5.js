/* Browser test for Premium I5: Profile and privacy (run by hand, not in CI).
 *   BASE=http://localhost:8801 PORTAL_HTML=/path/portal.html node EtelId/tests/ui_premium_i5.js
 * PORTAL_HTML = templates/portal.php rendered with a WordPress-stub harness (sample member). Light + dark, English + Amharic, 390px + 1440px. */
const { chromium } = require('playwright');
const fs = require('fs');
const BASE = process.env.BASE || 'http://localhost:8801';
const html = fs.readFileSync(process.env.PORTAL_HTML, 'utf8');
let bad = 0;
function t(c, m) { console.log((c ? 'ok   ' : 'FAIL ') + m); if (!c) bad++; }
(async () => {
  const b = await chromium.launch();
  for (const [w, h, vn] of [[390, 844, 'phone'], [1440, 900, 'desktop']])
    for (const theme of ['light', 'dark'])
      for (const lang of ['en', 'am']) {
        const tag = `${vn} ${theme} ${lang}: `;
        const ctx = await b.newContext({ viewport: { width: w, height: h }, serviceWorkers: 'block' });
        await ctx.addInitScript(([th, l]) => { try { localStorage.setItem('theme', th); localStorage.setItem('etel_lang', l); } catch (e) {} }, [theme, lang]);
        const p = await ctx.newPage(); const calls = [];
        await p.route('**/__page.html', r => r.fulfill({ status: 200, contentType: 'text/html', body: html }));
        await p.route('**/admin-ajax.php', r => { calls.push(r.request().postData() || ''); r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ success: false, data: { message: 'mock' } }) }); });
        await p.goto(BASE + '/__page.html#profile', { waitUntil: 'load' }); await p.waitForTimeout(600);
        const o = await p.evaluate(() => {
          const vis = e => { if (!e) return false; const q = e.getBoundingClientRect(); return q.width > 0 && q.height > 0 && getComputedStyle(e).display !== 'none'; };
          const v = document.getElementById('eid-profile-view'); const r = {};
          r.view = document.documentElement.getAttribute('data-eid-view'); r.show = vis(v); r.home = vis(document.getElementById('eid-home'));
          r.tab = (document.querySelector('.eid-home-tabs a.on') || { getAttribute: () => '' }).getAttribute('data-view');
          r.rows = v.querySelectorAll('.eid-pf-row').length; r.txt = v.innerText;
          r.chips = Array.from(v.querySelectorAll('[data-key="dob"] .eid-chip')).map(x => x.textContent.trim()); r.emailChips = Array.from(v.querySelectorAll('[data-key="email"] .eid-chip')).map(x => x.textContent.trim());
          r.next = vis(v.querySelector('.eid-pf-next'));
          const small = []; const wk = document.createTreeWalker(v, NodeFilter.SHOW_TEXT); let n;
          while ((n = wk.nextNode())) { if (!n.nodeValue.trim()) continue; const e = n.parentElement; if (!vis(e) || e.closest('svg')) continue; if (parseFloat(getComputedStyle(e).fontSize) < 13) small.push(n.nodeValue.trim().slice(0, 14)); }
          r.small = small;
          const tiny = []; v.querySelectorAll('button,a,summary').forEach(e => { if (vis(e) && e.getBoundingClientRect().height < 43.5) tiny.push(e.className + e.tagName); }); r.tiny = tiny;
          r.overflowX = document.documentElement.scrollWidth > document.documentElement.clientWidth + 1;
          r.edit = (v.querySelector('.eid-sec-go') || {}).getAttribute ? v.querySelector('.eid-sec-go').getAttribute('href') : '';
          return r;
        });
        t(o.view === 'profile' && o.show && !o.home && o.tab === 'profile', tag + '#profile opens the Profile (Home hidden, tab active)');
        t(o.rows === 13, tag + 'one row per detail (13)');
        t(o.chips.length === 3 && (lang === 'am' || /year only/.test(o.chips[0])) && o.emailChips.length === 1, tag + 'birth date: 3 chips (public page year only, apps, NFC); email: 1 chip');
        t(!/hana\.bekele@example/.test(o.txt) && /\*\*\*@example\.et/.test(o.txt), tag + 'email is shown partly hidden');
        t(!/1234567890123456/.test(o.txt) && /\*{4} 3456/.test(o.txt), tag + 'FIN is shown partly hidden');
        t(!/\+2519/.test(o.txt) && /\*\* \*\*\* /.test(o.txt), tag + 'phone is shown partly hidden');
        t(o.next, tag + 'level 1: "Finish your verification" card shown');
        t(o.small.length === 0 && o.tiny.length === 0 && !o.overflowX, tag + 'text 13px+, 44px targets, no sideways scroll ' + JSON.stringify(o.small.concat(o.tiny).slice(0, 3)));
        t(/\/profile\/$/.test(o.edit), tag + 'Edit my details opens the existing profile page');
        if (lang === 'am') t(/[\u1200-\u137F]/.test(o.txt) && /ይፋዊ ገጽ/.test(o.txt), tag + 'Amharic chips and labels appear (draft)');
        t(calls.filter(x => /action=etelid_(profile|devices|webauthn_register|2fa)/.test(x)).length === 0, tag + 'opening the Profile sends no save or change request');
        await p.click('.eid-pf-legend > summary'); await p.waitForTimeout(100);
        t(await p.evaluate(() => document.querySelector('.eid-pf-legend').open && document.querySelectorAll('.eid-pf-legend p').length === 5), tag + '"Who can see what?" opens with 5 lines');
        await p.click('[data-key="emergency"] .eid-pf-edit'); await p.waitForTimeout(200);
        t(await p.evaluate(() => document.documentElement.getAttribute('data-eid-view') === 'home' && document.getElementById('eid-more').open), tag + 'Emergency "Manage" opens More tools');
        await ctx.close();
      }
  await b.close(); process.exit(bad ? 1 : 0);
})();
