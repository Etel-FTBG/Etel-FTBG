/* Browser test for Premium I1: sign in + create account (run by hand, not in CI).
 *   BASE=http://localhost:8801 AUTH_HTML=/path/auth.html node EtelId/tests/ui_premium_i1.js
 * BASE serves the repo root (php -S). AUTH_HTML is templates/auth-page.php rendered with a small WordPress-stub
 * harness (scratch folder, never committed). Server calls are mocked. Light + dark, English + Amharic, 390px + 1440px. */
const { chromium } = require('playwright');
const fs = require('fs');
const BASE = process.env.BASE || 'http://localhost:8801';
const html = fs.readFileSync(process.env.AUTH_HTML, 'utf8');
let bad = 0;
function t(c, m) { console.log((c ? 'ok   ' : 'FAIL ') + m); if (!c) bad++; }

async function open(b, w, h, theme, lang, extra) {
  const ctx = await b.newContext({ viewport: { width: w, height: h }, serviceWorkers: 'block' });
  await ctx.addInitScript(([th, l, ex]) => { try { localStorage.setItem('theme', th); localStorage.setItem('etel_lang', l); if (ex && ex.flag) localStorage.setItem('etelid_has_passkey', '1'); } catch (e) {}
    if (ex && ex.stub) { window.PublicKeyCredential = function () {}; window.PublicKeyCredential.isUserVerifyingPlatformAuthenticatorAvailable = function () { return Promise.resolve(true); }; } }, [theme, lang, extra || {}]);
  const p = await ctx.newPage();
  await p.route('**/__page.html', r => r.fulfill({ status: 200, contentType: 'text/html', body: html }));
  await p.route('**/admin-ajax.php', r => {
    const body = r.request().postData() || '';
    let res = { success: false, data: { message: 'x' } };
    if (/etelid_check_duplicate_phone/.test(body)) res = { success: true, data: { taken: false } };
    if (/etelid_auth_login/.test(body)) res = { success: false, data: { message: 'Wrong phone or password (mock).' } };
    r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(res) });
  });
  await p.goto(BASE + '/__page.html', { waitUntil: 'load' });
  await p.waitForTimeout(500);
  return [ctx, p];
}

(async () => {
  const b = await chromium.launch();
  for (const [w, h, vn] of [[390, 844, 'phone'], [1440, 900, 'desktop']])
    for (const theme of ['light', 'dark'])
      for (const lang of ['en', 'am']) {
        const tag = `${vn} ${theme} ${lang}: `;
        const [ctx, p] = await open(b, w, h, theme, lang);
        const look = async (mode) => p.evaluate(() => {
          const o = {};
          const vis = e => { const r = e.getBoundingClientRect(); const cs = getComputedStyle(e); return r.width > 0 && r.height > 0 && cs.display !== 'none' && cs.visibility !== 'hidden'; };
          o.coins = document.querySelectorAll('img[src*="etel-master-coin"]').length;
          o.mode = document.getElementById('eid-auth-page').getAttribute('data-mode');
          const gold = Array.from(document.querySelectorAll('.eid-auth-submit,.eid-step-next')).filter(vis)[0];
          o.btn = gold ? getComputedStyle(gold).backgroundColor : '';
          o.btnH = gold ? gold.getBoundingClientRect().height : 0;
          o.btnGrad = gold ? getComputedStyle(gold).backgroundImage : '';
          const inp = Array.from(document.querySelectorAll('.eid-af-input,.eid-af-select')).filter(vis);
          o.inputsMin = inp.length ? Math.min.apply(null, inp.map(e => e.getBoundingClientRect().height)) : 99;
          const small = [], tiny = [];
          const wk = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT); let n;
          while ((n = wk.nextNode())) {
            if (!n.nodeValue.trim()) continue; const el = n.parentElement;
            if (!el || /^(SCRIPT|STYLE|OPTION)$/.test(el.tagName) || el.closest('#eid-theme-fab,#etel-lang-sheet,svg') || !vis(el)) continue;
            if (parseFloat(getComputedStyle(el).fontSize) < 13) small.push(el.tagName + ' ' + n.nodeValue.trim().slice(0, 20));
          }
          o.small = small;
          document.querySelectorAll('button,a,input:not([type=hidden]):not([type=file]),select').forEach(e => {
            if (!vis(e) || e.closest('#eid-theme-fab,#etel-lang-sheet,#etel-lang-btn')) return;
            const r = e.getBoundingClientRect(); const lab = e.closest('label');
            const h = lab ? Math.max(r.height, lab.getBoundingClientRect().height) : r.height;
            if (h < 43.5) tiny.push(e.tagName + '#' + (e.id || e.className) + ' ' + Math.round(h));
          });
          o.tiny = tiny;
          o.overflowX = document.documentElement.scrollWidth > document.documentElement.clientWidth + 1;
          o.fab = !!document.getElementById('etel-help-fab') || !!document.getElementById('etelai-bubble');
          o.bio = (function () { const e = document.getElementById('bio-login-btn'); return !!e && vis(e); })();
          o.font = getComputedStyle(document.querySelector('.eid-af-input')).fontFamily;
          return o;
        });
        let o = await look();
        t(o.mode === 'login', tag + 'opens in sign-in mode');
        t(o.coins === 1, tag + 'one master coin');
        t(o.btn === 'rgb(246, 194, 43)' && o.btnGrad === 'none', tag + 'main button is flat gold ' + o.btn);
        t(o.btnH >= 50, tag + 'main button 50px or more (' + o.btnH + ')');
        t(o.inputsMin >= 47.5, tag + 'inputs 48px or more (' + o.inputsMin + ')');
        t(o.small.length === 0, tag + 'no text under 13px ' + JSON.stringify(o.small.slice(0, 3)));
        t(o.tiny.length === 0, tag + 'touch targets 44px ' + JSON.stringify(o.tiny.slice(0, 3)));
        t(!o.overflowX, tag + 'no sideways scroll');
        t(!o.fab, tag + 'no floating help or assistant button');
        t(!o.bio, tag + 'fingerprint button hidden when no passkey is known');
        t(/Outfit|Noto/.test(o.font), tag + 'font is Outfit (' + o.font.split(',')[0] + ')');
        /* wrong sign-in shows the message and the button comes back */
        await p.fill('#login-phone', '0911000000'); await p.fill('#login-password', 'wrongpass');
        await p.click('#login-btn'); await p.waitForTimeout(400);
        const err = await p.evaluate(() => ({ show: document.getElementById('auth-notice-err').classList.contains('show'), txt: document.getElementById('auth-notice-err-text').textContent, lbl: document.getElementById('login-btn').textContent.trim(), dis: document.getElementById('login-btn').disabled }));
        t(err.show && /mock/.test(err.txt) && !err.dis && (err.lbl === 'Sign In' || (lang === 'am' && err.lbl.length > 0 && !/Signing/.test(err.lbl))), tag + 'wrong sign-in: message shown, button back to "Sign In"');
        /* create account flow */
        await p.click('#switch-to-signup button'); await p.waitForTimeout(200);
        o = await look();
        t(o.mode === 'signup' && o.coins === 1, tag + 'Create one opens create account, still one coin');
        t(o.small.length === 0 && !o.overflowX, tag + 'create account: no small text, no sideways scroll');
        await p.click('#reg-step-1 .eid-step-next'); await p.waitForTimeout(200);
        t(await p.evaluate(() => document.querySelectorAll('#reg-step-1 .eid-af-err.show').length >= 1), tag + 'empty step 1 shows field errors');
        await p.fill('#reg-phone', '0911223344'); await p.fill('#reg-password', 'Abcdef1!x'); await p.fill('#reg-password-confirm', 'Abcdef1!x');
        await p.click('#reg-step-1 .eid-step-next'); await p.waitForTimeout(400);
        t(await p.evaluate(() => getComputedStyle(document.getElementById('reg-step-2')).display !== 'none' && document.getElementById('dot-2').classList.contains('active') && document.getElementById('dot-1').classList.contains('done')), tag + 'step 2 opens, step bar moves');
        o = await look(); t(o.small.length === 0 && !o.overflowX && o.inputsMin >= 47.5, tag + 'step 2: sizes ok');
        await p.click('#reg-step-2 .eid-step-back'); await p.waitForTimeout(150);
        t(await p.evaluate(() => getComputedStyle(document.getElementById('reg-step-1')).display !== 'none'), tag + 'Back returns to step 1');
        await p.evaluate(() => setRegStep(3)); o = await look();
        t(o.small.length === 0 && !o.overflowX, tag + 'step 3 (photo + Fayda): sizes ok');
        await p.evaluate(() => setRegStep(1));
        await p.click('#reg-step-1 .eid-step-back'); await p.waitForTimeout(200);
        t(await p.evaluate(() => document.getElementById('eid-auth-page').getAttribute('data-mode') === 'login'), tag + 'Back on step 1 returns to sign in');
        await ctx.close();
      }
  /* passkey button */
  for (const [flag, stub, want] of [[true, true, true], [false, true, false], [true, false, false]]) {
    const [ctx, p] = await open(b, 390, 844, 'light', 'en', { flag, stub });
    const vis = await p.evaluate(() => { const e = document.getElementById('bio-login-btn'); return getComputedStyle(e).display !== 'none'; });
    t(vis === want, `fingerprint button: flag=${flag}, device can do passkeys=${stub} -> ${want ? 'shown' : 'hidden'}`);
    await ctx.close();
  }
  await b.close();
  process.exit(bad ? 1 : 0);
})();
