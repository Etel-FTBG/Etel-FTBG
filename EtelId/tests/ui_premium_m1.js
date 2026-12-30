/* Browser test for Premium M1 (member security sheets: change password, two-step, passkey). Run by hand, not in CI.
 *   BASE=http://localhost:8801 H=/path/to/rendered node EtelId/tests/ui_premium_m1.js
 * H holds before-portal-m1.html (the OLD portal from main) and after-portal.html (the NEW portal), both rendered with a WordPress-stub harness.
 * BASE serves this branch; BASE_OLD serves a checkout of main (git worktree) so the old page loads its OWN old scripts (php -S localhost:8802 -t <worktree>).
 * The same scripted visits run on both: the requests they send must be IDENTICAL. Then the new sheets are checked for look and keyboard:
 * light/dark, English/Amharic, 390px/1440px. */
const { chromium } = require('playwright');
const fs = require('fs');
const BASE = process.env.BASE || 'http://localhost:8801', BASE_OLD = process.env.BASE_OLD || 'http://localhost:8802', H = process.env.H;
const rd = f => fs.readFileSync(H + '/' + f, 'utf8');
let bad = 0;
function t(c, m) { console.log((c ? 'ok   ' : 'FAIL ') + m); if (!c) bad++; }
const small = (sel) => { const out = []; const wk = document.createTreeWalker(document.querySelector(sel), NodeFilter.SHOW_TEXT); let n; while ((n = wk.nextNode())) { if (!n.nodeValue.trim()) continue; const e = n.parentElement; if (!e || e.closest('svg,pre')) continue; const q = e.getBoundingClientRect(); if (!q.width || !q.height || getComputedStyle(e).display === 'none') continue; if (parseFloat(getComputedStyle(e).fontSize) < 13) out.push(n.nodeValue.trim().slice(0, 14)); } return out; };
const B64 = s => Buffer.from(s).toString('base64').replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const REPLY = {
  etelid_auth_change_password: { success: true, data: {} },
  etelid_2fa_status: { success: true, data: { enabled: false, backup_left: 8 } },
  etelid_2fa_begin: { success: true, data: { uri: 'otpauth://totp/Etel:me?secret=ABCDEFGHIJKLMNOP&issuer=Etel', secret: 'ABCDEFGHIJKLMNOP' } },
  etelid_2fa_enable: { success: true, data: { backup_codes: ['11111111', '22222222', '33333333', '44444444', '55555555', '66666666', '77777777', '88888888'] } },
  etelid_2fa_backup_codes: { success: true, data: { backup_codes: ['AAAAAAAA', 'BBBBBBBB', 'CCCCCCCC', 'DDDDDDDD', 'EEEEEEEE', 'FFFFFFFF', 'GGGGGGGG', 'HHHHHHHH'] } },
  etelid_2fa_disable: { success: true, data: {} },
  etelid_webauthn_devices: { success: true, data: { max: 5, devices: [{ id: 'cred-1', label: 'My phone', created_at: '2026-12-01' }, { id: 'cred-2', label: 'Laptop', last_used_at: '2026-12-20' }] } },
  etelid_webauthn_remove: { success: true, data: { message: 'Device removed.' } },
  etelid_webauthn_register_options: { success: true, data: { challenge: B64('challenge-bytes'), rp: { name: 'Etel', id: 'localhost' }, user: { id: B64('uid1'), name: 'hana', displayName: 'Hana' }, pubKeyCredParams: [{ type: 'public-key', alg: -7 }], authenticatorSelection: { userVerification: 'required' }, attestation: 'none', timeout: 60000, excludeCredentials: [] } },
  etelid_webauthn_register_verify: { success: true, data: { message: 'Device registered.' } },
};
async function open(b, file, w, h, theme, lang, reply) {
  const ctx = await b.newContext({ viewport: { width: w, height: h }, serviceWorkers: 'block' });
  await ctx.addInitScript(([th, l]) => { try { localStorage.setItem('theme', th); localStorage.setItem('etel_lang', l); } catch (e) {}
    window.PublicKeyCredential = function () {}; window.PublicKeyCredential.isUserVerifyingPlatformAuthenticatorAvailable = function () { return Promise.resolve(true); };
    var u8 = function (s) { var a = new Uint8Array(s.length); for (var i = 0; i < s.length; i++) a[i] = s.charCodeAt(i); return a.buffer; };
    try { Object.defineProperty(navigator, 'credentials', { value: { create: function () { return Promise.resolve({ id: 'newcred', type: 'public-key', rawId: u8('raw'), response: { clientDataJSON: u8('cdj'), attestationObject: u8('att') } }); } }, configurable: true }); } catch (e) {} }, [theme, lang]);
  const p = await ctx.newPage(); const posts = []; const errs = []; let dialog = 0;
  p.on('pageerror', e => errs.push(String(e).slice(0, 100))); p.on('dialog', d => { dialog++; d.accept(); });
  await p.route('**/__page.html', r => r.fulfill({ status: 200, contentType: 'text/html', body: rd(file) }));
  await p.route('**/admin-ajax.php', r => { const body = r.request().postData() || ''; posts.push(body); const act = (body.match(/action=([a-z_0-9]+)/) || [])[1]; r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify((reply && reply[act]) || REPLY[act] || { success: false, data: { message: 'mock' } }) }); });
  await p.goto((file.indexOf('before') === 0 ? BASE_OLD : BASE) + '/__page.html#security', { waitUntil: 'load' }); await p.waitForTimeout(600);
  return [ctx, p, posts, errs, () => dialog];
}
/* scenario steps, written once for the old page (old) and the new page (new) */
const S = {
  pw: { old: async p => { await p.click('.eid-sec-row[onclick="eidChangePw()"]'); await p.waitForTimeout(300); await p.fill('#pw-old', 'oldpass1'); await p.fill('#pw-new', 'newpass22'); await p.fill('#pw-cfm', 'newpass22'); await p.click('button[onclick="doChangePw()"]'); await p.waitForTimeout(500); },
        new: async p => { await p.click('.eid-sec-row[onclick="eidChangePw()"]'); await p.waitForTimeout(300); await p.fill('#pw-old', 'oldpass1'); await p.fill('#pw-new', 'newpass22'); await p.fill('#pw-cfm', 'newpass22'); await p.click('#eid-sh-pw-go'); await p.waitForTimeout(500); } },
  tfa: { old: async p => { await p.click('.eid-sec-row[onclick="openTwoFaModal(event)"]'); await p.waitForTimeout(400); await p.fill('#eap-2fa-pw', 'mypass1'); await p.click('button[onclick="eapTwoFaBegin()"]'); await p.waitForTimeout(400); await p.fill('#eap-2fa-code', '123456'); await p.click('button[onclick="eapTwoFaEnable()"]'); await p.waitForTimeout(400); await p.click('button[onclick="eapTwoFaCodesDone()"]'); await p.waitForTimeout(200); await p.fill('#eap-2fa-manage-code', '654321'); await p.click('button[onclick="eapTwoFaNewCodes()"]'); await p.waitForTimeout(400); await p.click('button[onclick="eapTwoFaCodesDone()"]'); await p.waitForTimeout(200); await p.click('button[onclick="eapTwoFaDisable()"]'); await p.waitForTimeout(400); },
         new: async p => { await p.click('.eid-sec-row[onclick="openTwoFaModal(event)"]'); await p.waitForTimeout(400); await p.fill('#sh-2fa-pw', 'mypass1'); await p.click('#sh-2fa-begin'); await p.waitForTimeout(400); await p.fill('#sh-2fa-code', '123456'); await p.click('#sh-2fa-enable'); await p.waitForTimeout(400); await p.click('#sh-2fa-saved'); await p.waitForTimeout(200); await p.fill('#sh-2fa-manage-code', '654321'); await p.click('#sh-2fa-newcodes'); await p.waitForTimeout(400); await p.click('#sh-2fa-saved'); await p.waitForTimeout(200); await p.click('#sh-2fa-disable'); await p.click('#sh-2fa-disable'); await p.waitForTimeout(400); } },
  bio: { old: async p => { await p.click('.eid-sec-row[onclick="openBioRegisterModal(event)"]'); await p.waitForTimeout(500); await p.click('#eap-bio-devices button >> nth=0'); await p.waitForTimeout(400); await p.click('#eap-bio-register-btn'); await p.waitForTimeout(700); },
         new: async p => { await p.click('.eid-sec-row[onclick="openBioRegisterModal(event)"]'); await p.waitForTimeout(500); await p.click('#sh-bio-devices button >> nth=0'); await p.click('#sh-bio-devices button >> nth=0'); await p.waitForTimeout(400); await p.click('#sh-bio-register-btn'); await p.waitForTimeout(700); } },
};
(async () => {
  const b = await chromium.launch();
  /* 1. SAME REQUESTS, old page and new page */
  for (const k of ['pw', 'tfa', 'bio']) {
    const [c1, p1, q1, e1] = await open(b, 'before-portal-m1.html', 390, 844, 'light', 'en'); await S[k].old(p1); await c1.close();
    const [c2, p2, q2, e2] = await open(b, 'after-portal.html', 390, 844, 'light', 'en'); await S[k].new(p2); await c2.close();
    const label = { pw: 'change password', tfa: 'two-step (status, set-up, turn on, new backup codes, turn off)', bio: 'passkey (devices, remove a device, register)' }[k];
    t(q1.length >= 1 && JSON.stringify(q1) === JSON.stringify(q2), `${label}: the new sheet sends EXACTLY the same ${q2.length} request(s) as the old modal (same actions, same fields, same order)`);
    t(e2.length === 0, `${label}: no script error on the new page ` + JSON.stringify(e2));
  }
  /* 2. the new sheets: look and keyboard */
  for (const [w, h, vn] of [[390, 844, 'phone'], [1440, 900, 'desktop']])
    for (const theme of ['light', 'dark'])
      for (const lang of ['en', 'am']) {
        const tag = `${vn} ${theme} ${lang}: `;
        for (const [name, rowSel, sheet] of [['password', '.eid-sec-row[onclick="eidChangePw()"]', '#eid-sh-pw'], ['two-step', '.eid-sec-row[onclick="openTwoFaModal(event)"]', '#eid-sh-2fa'], ['passkey', '.eid-sec-row[onclick="openBioRegisterModal(event)"]', '#eid-sh-bio']]) {
          const [ctx, p, posts, errs] = await open(b, 'after-portal.html', w, h, theme, lang);
          await p.click(rowSel); await p.waitForTimeout(600);
          const r = await p.evaluate((sel) => { const s = document.querySelector(sel), box = s.querySelector('.eid-sheet-box'), q = box.getBoundingClientRect();
            const cx = innerWidth / 2, cy = Math.min(innerHeight - 5, q.top + 30); const top = document.elementFromPoint(cx, cy);
            const tiny = []; s.querySelectorAll('button,input').forEach(e => { const b = e.getBoundingClientRect(); if (b.width > 0 && b.height > 0 && b.height < 43.5 && !e.closest('[hidden]')) tiny.push((e.id || e.className) + ' ' + Math.round(b.height)); });
            return { vis: !s.hidden && q.width > 0, role: s.getAttribute('role'), modal: s.getAttribute('aria-modal'), onTop: !!top && s.contains(top), inView: q.bottom <= innerHeight + 1 && q.top >= -1, w: q.width, bodyLock: document.body.style.overflow === 'hidden', focusIn: s.contains(document.activeElement), tiny, ox: document.documentElement.scrollWidth > document.documentElement.clientWidth + 1, fam: getComputedStyle(box).fontFamily.slice(0, 20), parentIsBody: s.parentElement.parentElement === document.body }; }, sheet);
          t(r.vis && r.role === 'dialog' && r.modal === 'true' && r.onTop && r.inView && r.bodyLock && r.focusIn && r.parentIsBody && /Outfit/.test(r.fam), tag + `${name}: opens as a dialog on top of everything, inside the screen, page scroll locked, focus moved into it`);
          t(r.tiny.length === 0 && (await p.evaluate(small, sheet)).length === 0 && !r.ox, tag + `${name}: every field and button 44px+, text 13px+, no sideways scroll ` + JSON.stringify(r.tiny.slice(0, 3)));
          t(vn === 'phone' ? r.w >= 380 : r.w <= 481, tag + `${name}: ${vn === 'phone' ? 'full-width bottom sheet' : 'centred dialog, at most 480px'} (${Math.round(r.w)}px)`);
          await p.keyboard.press('Escape'); await p.waitForTimeout(200);
          t(await p.evaluate(sel => document.querySelector(sel).hidden && document.body.style.overflow === '', sheet), tag + `${name}: Escape closes it and unlocks the page`);
          t(await p.evaluate(sel => document.activeElement && document.activeElement.classList.contains('eid-sec-row'), sheet), tag + `${name}: focus goes back to the row that opened it`);
          await p.click(rowSel); await p.waitForTimeout(300); await p.mouse.click(5, 5); await p.waitForTimeout(200);
          t(await p.evaluate(sel => document.querySelector(sel).hidden, sheet), tag + `${name}: a tap on the dark background closes it`);
          t(errs.length === 0, tag + `${name}: no script error`);
          await ctx.close();
        }
      }
  /* 3. messages and the two-tap buttons */
  { const [ctx, p, posts, , dlg] = await open(b, 'after-portal.html', 390, 844, 'light', 'en', { etelid_2fa_status: { success: true, data: { enabled: true, backup_left: 5 } }, etelid_2fa_disable: { success: false, data: { message: 'That code is not right.' } }, etelid_auth_change_password: { success: false, data: { message: 'Old password <b>wrong</b>.' } } });
    await p.click('.eid-sec-row[onclick="eidChangePw()"]'); await p.waitForTimeout(200); const base = posts.length; await p.click('#eid-sh-pw-go'); await p.waitForTimeout(150);
    t(await p.evaluate(() => /fill in all fields/.test(document.getElementById('eid-sh-pw-msg').textContent)) && posts.length === base, 'password: empty submit shows a message and sends nothing');
    await p.fill('#pw-old', 'a'); await p.fill('#pw-new', '123'); await p.fill('#pw-cfm', '123'); await p.click('#eid-sh-pw-go'); await p.waitForTimeout(100);
    t(await p.evaluate(() => /at least 8/.test(document.getElementById('eid-sh-pw-msg').textContent)) && posts.length === base, 'password: a short password shows the rule and sends nothing');
    await p.fill('#pw-new', '12345678'); await p.fill('#pw-cfm', '123456789'); await p.click('#eid-sh-pw-go'); await p.waitForTimeout(100);
    t(await p.evaluate(() => /do not match/.test(document.getElementById('eid-sh-pw-msg').textContent)) && posts.length === base, 'password: different passwords show a message and send nothing');
    await p.fill('#pw-cfm', '12345678'); await p.click('#eid-sh-pw-go'); await p.waitForTimeout(300);
    t(await p.evaluate(() => { const m = document.getElementById('eid-sh-pw-msg'); return /wrong/.test(m.textContent) && !m.querySelector('b') && m.classList.contains('err') && !document.getElementById('eid-sh-pw-go').disabled; }), 'password: a server error is shown as plain text and the button works again');
    await p.click('#eid-sh-pw .eid-sheet-x'); await p.waitForTimeout(100);
    await p.click('.eid-sec-row[onclick="openTwoFaModal(event)"]'); await p.waitForTimeout(400);
    t(await p.evaluate(() => !document.getElementById('sh-2fa-on').hidden && /5 of 8/.test(document.getElementById('sh-2fa-left').textContent)), 'two-step: when it is already on, the "on" screen shows with the backup codes left');
    await p.click('#sh-2fa-disable'); await p.waitForTimeout(100);
    t(await p.evaluate(() => /Tap again/.test(document.getElementById('sh-2fa-disable').textContent) && document.getElementById('sh-2fa-disable').classList.contains('armed')) && !posts.some(x => /2fa_disable/.test(x)) && dlg() === 0, 'two-step: the first tap on "Turn off" only asks "Tap again" (no pop-up, nothing sent)');
    await p.click('#sh-2fa-disable'); await p.waitForTimeout(300);
    t(posts.some(x => /etelid_2fa_disable/.test(x)) && await p.evaluate(() => /not right/.test(document.getElementById('eid-sh-2fa-msg').textContent)), 'two-step: the second tap sends it; a wrong code shows the server message'); await ctx.close(); }
  await b.close(); process.exit(bad ? 1 : 0);
})();
