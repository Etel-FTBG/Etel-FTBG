/* Browser test: staff unfreeze in the Biometric Center. Run by hand.  BASE=http://localhost:8801 H=/path/to/rendered node EtelId/tests/ui_staff_unfreeze.js
 * H holds a1-admin.html (portal rendered for the admin with a WordPress stub). */
const { chromium } = require('playwright'); const fs = require('fs');
const BASE = process.env.BASE || 'http://localhost:8801', H = process.env.H; let bad = 0;
function t(c, m) { console.log((c ? 'ok   ' : 'FAIL ') + m); if (!c) bad++; }
const DET = (frozen) => ({ success: true, data: { member: { full_name: 'Hana Bekele', etel_id: 'EG-2026-00001', phone: '+251911000000' }, webauthn: { enrolled: false }, nfc_uid: 'A3:F1', nfc_frozen: frozen, log: [] } });
async function run(b, theme, lang, w, h, frozenSeq, unfreezeReply) {
  const ctx = await b.newContext({ viewport: { width: w, height: h }, serviceWorkers: 'block' });
  await ctx.addInitScript(([th, l]) => { try { localStorage.setItem('theme', th); localStorage.setItem('etel_lang', l); } catch (e) {} window.__confirms = 0; window.confirm = () => { window.__confirms++; return true; }; }, [theme, lang]);
  const p = await ctx.newPage(); const posts = [], errs = []; let gets = 0;
  p.on('pageerror', e => errs.push(String(e).slice(0, 100)));
  await p.route('**/__page.html', r => r.fulfill({ status: 200, contentType: 'text/html', body: fs.readFileSync(H + '/a1-admin.html', 'utf8') }));
  await p.route('**/admin-ajax.php', r => { const body = r.request().postData() || ''; posts.push(body); const act = (body.match(/action=([a-z_0-9]+)/) || [])[1]; let out = { success: true, data: {} };
    if (act === 'etelid_panel_biometric_search') out = { success: true, data: { members: [{ id: 1, full_name: 'Hana Bekele', etel_id: 'EG-2026-00001', phone: '+251911000000' }] } };
    if (act === 'etelid_panel_biometric_get') out = DET(frozenSeq[Math.min(gets++, frozenSeq.length - 1)]);
    if (act === 'etelid_panel_biometric_nfc_unfreeze') out = unfreezeReply;
    r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(out) }); });
  await p.goto(BASE + '/__page.html'); await p.waitForTimeout(600);
  await p.evaluate(() => openBiometricCenterModal()); await p.fill('#eap-bio-search', 'han'); await p.evaluate(() => eapBioSearch()); await p.waitForTimeout(400); await p.evaluate(() => eapBioLoad(1)); await p.waitForTimeout(500);
  return [ctx, p, posts, errs];
}
(async () => {
  const b = await chromium.launch();
  for (const [w, h, vn] of [[390, 844, 'phone'], [1440, 900, 'desktop']]) for (const theme of ['light', 'dark']) for (const lang of ['en', 'am']) {
    const tag = `${vn} ${theme} ${lang}: `;
    let [c, p, posts, e] = await run(b, theme, lang, w, h, [true, false], { success: true, data: { message: 'The card is active again.' } });
    const s = await p.evaluate(() => { const bt = document.getElementById('eap-bio-unfreeze'); return bt ? { h: Math.round(bt.getBoundingClientRect().height) } : null; });
    t(!!s && s.h >= 48, tag + 'a frozen card shows the Unfreeze button (48px)');
    await p.click('#eap-bio-unfreeze'); await p.waitForTimeout(700);
    const u = posts.filter(x => /biometric_nfc_unfreeze/.test(x));
    t(u.length === 1 && /member_id=1/.test(u[0]) && !/password/.test(u[0]), tag + 'it asks to confirm, then sends only the member id');
    t(await p.evaluate(() => window.__confirms === 1 && !document.getElementById('eap-bio-unfreeze')), tag + 'after success the card is active and the button is gone');
    t(e.length === 0, tag + 'no script error ' + JSON.stringify(e)); await c.close();
  }
  { let [c, p] = await run(b, 'light', 'en', 390, 844, [false], { success: true, data: {} }); t(await p.evaluate(() => !document.getElementById('eap-bio-unfreeze')), 'an active card shows no Unfreeze button'); await c.close(); }
  { let [c, p, posts] = await run(b, 'light', 'en', 390, 844, [true], { success: false, data: { message: 'Not authorized.' } }); await p.click('#eap-bio-unfreeze'); await p.waitForTimeout(500);
    t(await p.evaluate(() => /Not authorized/.test(document.getElementById('eap-bio-nfc-msg').textContent) && !document.getElementById('eap-bio-unfreeze').disabled), 'a refusal (for example no permission) is shown and the button works again'); await c.close(); }
  await b.close(); process.exit(bad ? 1 : 0);
})();
