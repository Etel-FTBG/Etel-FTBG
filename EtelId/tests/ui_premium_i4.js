/* Browser test for Premium I4: Security center (run by hand, not in CI).
 *   BASE=http://localhost:8801 PORTAL_HTML=/path/portal.html node EtelId/tests/ui_premium_i4.js
 * PORTAL_HTML = templates/portal.php rendered with a WordPress-stub harness (3 sample devices). Server calls are mocked.
 * Light + dark, English + Amharic, 390px phone + 1440px desktop. */
const { chromium } = require('playwright');
const fs = require('fs');
const BASE = process.env.BASE || 'http://localhost:8801';
const html = fs.readFileSync(process.env.PORTAL_HTML, 'utf8');
let bad = 0;
function t(c, m) { console.log((c ? 'ok   ' : 'FAIL ') + m); if (!c) bad++; }

async function open(b, w, h, theme, lang, hash, reduce, mode) {
  const ctx = await b.newContext({ viewport: { width: w, height: h }, serviceWorkers: 'block', reducedMotion: reduce ? 'reduce' : 'no-preference' });
  await ctx.addInitScript(([th, l]) => { try { localStorage.setItem('theme', th); localStorage.setItem('etel_lang', l); } catch (e) {} }, [theme, lang]);
  const p = await ctx.newPage(); const calls = [];
  await p.route('**/__page.html', r => r.fulfill({ status: 200, contentType: 'text/html', body: html }));
  await p.route('**/admin-ajax.php', r => { const body = r.request().postData() || ''; calls.push(body);
    const ok = mode !== 'fail'; r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(ok ? { success: true, data: { message: 'ok', count: 2 } } : { success: false, data: { message: 'Could not sign that device out. It may already be signed out.' } }) }); });
  await p.goto(BASE + '/__page.html' + (hash || ''), { waitUntil: 'load' });
  await p.waitForTimeout(600);
  return [ctx, p, calls];
}

(async () => {
  const b = await chromium.launch();
  for (const [w, h, vn] of [[390, 844, 'phone'], [1440, 900, 'desktop']])
    for (const theme of ['light', 'dark'])
      for (const lang of ['en', 'am']) {
        const tag = `${vn} ${theme} ${lang}: `;
        let [ctx, p, calls] = await open(b, w, h, theme, lang, '#security');
        const o = await p.evaluate(() => {
          const vis = e => { if (!e) return false; const q = e.getBoundingClientRect(); return q.width > 0 && q.height > 0 && getComputedStyle(e).display !== 'none'; };
          const r = {}; const v = document.getElementById('eid-security-view');
          r.view = document.documentElement.getAttribute('data-eid-view'); r.show = vis(v); r.home = vis(document.getElementById('eid-home'));
          r.tabOn = (document.querySelector('.eid-home-tabs a.on') || { getAttribute: () => '' }).getAttribute('data-view');
          r.pct = (v.querySelector('svg text') || {}).textContent; r.rows = v.querySelectorAll('.eid-sec-rows .eid-sec-row').length; r.devs = v.querySelectorAll('.eid-sec-dev').length;
          r.curPill = !!v.querySelector('.eid-sec-dev[data-current] .eid-pill') && !v.querySelector('.eid-sec-dev[data-current] .eid-sec-out');
          r.outs = v.querySelectorAll('.eid-sec-dev:not([data-current]) .eid-sec-out').length;
          const small = []; const wk = document.createTreeWalker(v, NodeFilter.SHOW_TEXT); let n;
          while ((n = wk.nextNode())) { if (!n.nodeValue.trim()) continue; const e = n.parentElement; if (!vis(e) || e.closest('svg')) continue; if (parseFloat(getComputedStyle(e).fontSize) < 13) small.push(n.nodeValue.trim().slice(0, 16)); }
          r.small = small;
          const tiny = []; v.querySelectorAll('button,a').forEach(e => { if (vis(e) && e.getBoundingClientRect().height < 43.5) tiny.push(e.className); }); r.tiny = tiny;
          r.overflowX = document.documentElement.scrollWidth > document.documentElement.clientWidth + 1;
          r.txt = v.innerText; r.gold = (function () { const e = v.querySelector('.eid-sec-go'); return e ? getComputedStyle(e).backgroundColor : ''; })();
          return r;
        });
        t(o.view === 'security' && o.show && !o.home, tag + '#security opens the Security center (Home hidden)');
        t(o.tabOn === 'security', tag + 'Security tab is active');
        t(/^\d+%$/.test(o.pct) && o.rows === 4 && o.devs === 3, tag + 'shield with percent, 4 protection rows, 3 devices (' + o.pct + ')');
        t(o.curPill && o.outs === 2, tag + 'this device has no Sign out; the 2 others do');
        t(o.small.length === 0 && o.tiny.length === 0 && !o.overflowX, tag + 'text 13px+, 44px targets, no sideways scroll ' + JSON.stringify(o.small.concat(o.tiny).slice(0, 3)));
        t(o.gold === 'rgb(246, 194, 43)', tag + 'next step is the gold button');
        t(!/\b\d{1,3}\.\d{1,3}\.\d{1,3}\.\d{1,3}\b/.test(o.txt) && !/[0-9a-f]{32,}/i.test(o.txt), tag + 'no IP address and no token on the page');
        if (lang === 'am') t(/[\u1200-\u137F]/.test(o.txt), tag + 'Amharic words appear (draft)');
        /* sign out one device */
        await p.click('.eid-sec-dev:not([data-current]) .eid-sec-out >> nth=0'); await p.waitForTimeout(300);
        const s1 = await p.evaluate(() => ({ devs: document.querySelectorAll('.eid-sec-dev').length, all: getComputedStyle(document.getElementById('eid-sec-all')).display }));
        t(s1.devs === 2 && s1.all !== 'none', tag + 'Sign out removes that device row');
        const dv = calls.filter(x => /etelid_devices/.test(x));
        t(dv.length === 1 && /action=etelid_devices_revoke&/.test(dv[0]) && /nonce=/.test(dv[0]) && /id=7/.test(dv[0]) && !/member/.test(dv[0]), tag + 'request: action, nonce and device id only (no member id)');
        await p.click('#eid-sec-all'); await p.waitForTimeout(300);
        const s2 = await p.evaluate(() => ({ devs: document.querySelectorAll('.eid-sec-dev').length, cur: document.querySelectorAll('.eid-sec-dev[data-current]').length, all: getComputedStyle(document.getElementById('eid-sec-all')).display }));
        t(s2.devs === 1 && s2.cur === 1 && s2.all === 'none', tag + 'Sign out all others keeps only this device and hides the button');
        t(/action=etelid_devices_revoke_others/.test(calls.filter(x => /etelid_devices/.test(x))[1] || ''), tag + 'others request uses the others action');
        await ctx.close();
        /* a failed sign out keeps the row and says why */
        [ctx, p, calls] = await open(b, w, h, theme, lang, '#security', false, 'fail');
        await p.click('.eid-sec-dev:not([data-current]) .eid-sec-out >> nth=0'); await p.waitForTimeout(300);
        t(await p.evaluate(() => document.querySelectorAll('.eid-sec-dev').length === 3 && document.getElementById('eid-sec-msg').textContent.length > 5), tag + 'failed sign out: row stays and a message says why');
        /* rows open the existing set-up */
        await p.evaluate(() => { window.__c = []; window.openTwoFaModal = function () { window.__c.push('2fa'); }; window.openBioRegisterModal = function () { window.__c.push('bio'); }; });
        await p.click('.eid-sec-go'); await p.click('.eid-sec-rows .eid-sec-row >> nth=3');
        t(await p.evaluate(() => window.__c.join() === '2fa,bio'), tag + 'gold button opens two-step set-up; passkey row opens passkey set-up');
        await p.click('.eid-sec-rows .eid-sec-row >> nth=0'); await p.waitForTimeout(200);
        t(await p.evaluate(() => document.documentElement.getAttribute('data-eid-view') === 'home' && document.getElementById('eid-more').open && document.getElementById('p-pw-panel').classList.contains('open')), tag + 'Password row opens the change-password panel');
        await ctx.close();
        /* from Home */
        [ctx, p] = await open(b, w, h, theme, lang, '');
        await p.click('.eid-home-score-tx'); await p.waitForTimeout(150);
        t(await p.evaluate(() => document.documentElement.getAttribute('data-eid-view') === 'security'), tag + 'the Home score card opens the Security center');
        await ctx.close();
      }
  const [ctx, p] = await open(b, 390, 844, 'light', 'en', '#security', true);
  t(await p.evaluate(() => getComputedStyle(document.querySelector('.eid-sec-ring')).animationName === 'none'), 'reduced motion: the ring does not animate');
  await ctx.close(); await b.close();
  process.exit(bad ? 1 : 0);
})();
