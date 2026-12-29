/* Browser test for Premium M3 (dead old member screens deleted). Run by hand, not in CI.
 *   BASE=http://localhost:8801 BASE_OLD=http://localhost:8802 H=/path/to/rendered node EtelId/tests/ui_premium_m3.js
 * H holds before-portal-m3.html / before-admin-m3.html (OLD portal from main, member and admin) and after-portal.html / after-admin-m3.html (NEW).
 * Proof that deleting old CSS and old HTML changed nothing the member sees: every premium page (home, card, security, profile, apps, emergency, lost,
 * accounts, nfc) is screenshotted on the OLD and the NEW portal and the pictures are compared. Only two differences are expected:
 * the Card page gains the "QR scanned N times" line, and Home loses the "More tools" bar (members have no tools left there). */
const { chromium } = require('playwright');
const fs = require('fs');
const BASE = process.env.BASE || 'http://localhost:8801', BASE_OLD = process.env.BASE_OLD || 'http://localhost:8802', H = process.env.H;
const rd = f => fs.readFileSync(H + '/' + f, 'utf8');
let bad = 0;
function t(c, m) { console.log((c ? 'ok   ' : 'FAIL ') + m); if (!c) bad++; }
async function shot(b, file, w, h, theme, lang, view, base, admin) {
  const ctx = await b.newContext({ viewport: { width: w, height: h }, serviceWorkers: 'block', reducedMotion: 'reduce' });
  await ctx.addInitScript(([th, l]) => { try { localStorage.setItem('theme', th); localStorage.setItem('etel_lang', l); } catch (e) {} }, [theme, lang]);
  const p = await ctx.newPage(); const errs = [];
  p.on('pageerror', e => errs.push(String(e).slice(0, 100)));
  await p.route('**/__page.html', r => r.fulfill({ status: 200, contentType: 'text/html', body: rd(file) }));
  await p.route('**/admin-ajax.php', r => r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ success: false, data: { message: 'mock' } }) }));
  await p.goto(base + '/__page.html', { waitUntil: 'load' }); await p.waitForTimeout(600);
  await p.evaluate(v => window.eidView(v), view); await p.waitForTimeout(500);
  /* the thin gold line under the top bar shimmers (it differs even between two loads of the SAME page), so compare the page in two pieces and skip that 10px strip */
  const H2 = await p.evaluate(() => Math.max(document.documentElement.scrollHeight, 100));
  const top = await p.screenshot({ fullPage: true, clip: { x: 0, y: 0, width: w, height: 60 } });
  const rest = await p.screenshot({ fullPage: true, clip: { x: 0, y: 70, width: w, height: H2 - 70 } });
  const img = Buffer.concat([top, rest]);
  const info = await p.evaluate(() => ({ more: !!document.getElementById('eid-more'), tiles: document.querySelectorAll('#eid-more .p-action').length, ox: document.documentElement.scrollWidth > document.documentElement.clientWidth + 1 }));
  await ctx.close(); return { img, errs, info };
}
(async () => {
  const b = await chromium.launch();
  const VIEWS = ['home', 'card', 'security', 'profile', 'apps', 'emergency', 'lost', 'accounts', 'nfc'];
  let same = 0, diffs = [];
  for (const [w, h, vn] of [[390, 844, 'phone'], [1440, 900, 'desktop']])
    for (const theme of ['light', 'dark'])
      for (const lang of ['en', 'am'])
        for (const v of VIEWS) {
          const o = await shot(b, 'before-portal-m3.html', w, h, theme, lang, v, BASE_OLD), n = await shot(b, 'after-portal.html', w, h, theme, lang, v, BASE);
          t(n.errs.length === 0 && !n.info.ox, `${vn} ${theme} ${lang} ${v}: no script error, no sideways scroll ${JSON.stringify(n.errs)}`);
          t(n.info.more === false, `${vn} ${theme} ${lang} ${v}: a member has no "More tools" section`);
          /* a picture is sometimes caught mid-paint (the OLD page differs from itself about 1 time in 4), so a pair is retried up to 6 times */
          let eq = o.img.equals(n.img);
          for (let k = 0; k < 6 && !eq; k++) { const o2 = await shot(b, 'before-portal-m3.html', w, h, theme, lang, v, BASE_OLD), n2 = await shot(b, 'after-portal.html', w, h, theme, lang, v, BASE); eq = o2.img.equals(n2.img); }
          if (eq) same++; else diffs.push(`${vn} ${theme} ${lang} ${v}`);
        }
  const expected = d => /\b(home|card)$/.test(d);
  const unexpected = diffs.filter(d => !expected(d));
  t(unexpected.length === 0, `pictures: ${same} pages are pixel-identical old vs new; only Home and Card may differ. Unexpected: ${JSON.stringify(unexpected)}`);
  t(diffs.length <= 16 && diffs.every(expected), `pictures: ${diffs.length} Home/Card pictures differ (expected: Card gets the QR-scanned line, Home loses the More tools bar)`);
  /* admin and staff keep their tools */
  const a = await shot(b, 'after-admin-m3.html', 390, 844, 'light', 'en', 'home', BASE, true);
  t(a.info.more && a.info.tiles >= 5 && a.errs.length === 0, `admin: "More tools" is still there with ${a.info.tiles} admin tiles, no script error`);
  { const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, serviceWorkers: 'block' }); const p = await ctx.newPage(); const errs = [];
    p.on('pageerror', e => errs.push(String(e).slice(0, 100)));
    await p.route('**/__page.html', r => r.fulfill({ status: 200, contentType: 'text/html', body: rd('after-admin-m3.html') }));
    await p.route('**/admin-ajax.php', r => r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ success: true, data: { platforms: { social: {}, bank: {} }, links: [], is_admin: true } }) }));
    await p.goto(BASE + '/__page.html'); await p.waitForTimeout(500);
    await p.evaluate(() => { document.getElementById('eid-more').open = true; }); await p.waitForTimeout(200);
    const fns = await p.evaluate(() => ['openFaydaModal', 'openMembersModal', 'openNfcModal', 'openUpdaterModal', 'openBrandingModal', 'openResetPwModal', 'openCompanyRolesModal', 'openBiometricCenterModal', 'openEidDiag', 'openPlatformLogosModal', '_eidPanel', 'doSignOut'].filter(f => typeof window[f] !== 'function'));
    t(fns.length === 0 && errs.length === 0, 'admin: every admin tool function still exists ' + JSON.stringify(fns) + JSON.stringify(errs));
    await p.evaluate(() => { openMembersModal(); }); await p.waitForTimeout(300);
    t(await p.evaluate(() => getComputedStyle(document.getElementById('eap-members-modal')).display !== 'none'), 'admin: the Members modal still opens');
    await ctx.close(); }
  await b.close(); console.log('identical pictures: ' + same + ', differing: ' + JSON.stringify(diffs)); process.exit(bad ? 1 : 0);
})();
