/* Browser test: "Open Camera" on a computer (js/etel-webcam.js). Run by hand.  BASE=http://localhost:8801 H=/path node EtelId/tests/ui_webcam.js
 * H holds cam-auth.html (templates/auth-page.php) and cam-apply.html (templates/apply-form.php), each rendered with a small WordPress stub (scratch folder).
 * Uses Chromium's FAKE camera. Desktop: the camera window opens, "Take photo" fills the page's own preview, no file picker opens. Refused camera: a clear message and
 * "Choose a photo" opens the file picker. Phone (iPhone browser): the file picker / native camera input is used as before and the window never shows.
 * Light + dark, English + Amharic, 390px + 1440px. */
const { chromium } = require('playwright'); const fs = require('fs');
const BASE = process.env.BASE || 'http://localhost:8801', H = process.env.H; let bad = 0;
function t(c, m) { console.log((c ? 'ok   ' : 'FAIL ') + m); if (!c) bad++; }
const IPHONE = 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1';
async function page(b, file, o) {
  const ctx = await b.newContext(Object.assign({ viewport: { width: o.w, height: o.h }, serviceWorkers: 'block', permissions: o.deny ? [] : ['camera'] }, o.phone ? { userAgent: IPHONE, hasTouch: true, isMobile: true } : {}));
  await ctx.addInitScript(([th, l]) => { try { localStorage.setItem('theme', th); localStorage.setItem('etel_lang', l); } catch (e) {} }, [o.theme, o.lang]);
  const p = await ctx.newPage(); const errs = []; p.on('pageerror', e => { errs.push(String(e).slice(0, 120)); if (process.env.DBG) console.log('PAGEERR', String(e).slice(0, 200)); });
  p.__chooser = 0; p.on('filechooser', fc => { p.__chooser++; fc.setFiles([]).catch(() => {}); });
  await p.route('**/__p.html', r => r.fulfill({ status: 200, contentType: 'text/html', body: fs.readFileSync(H + '/' + file, 'utf8') }));
  await p.route('**/admin-ajax.php', r => r.fulfill({ status: 200, contentType: 'application/json', body: '{"success":false,"data":{"message":"x"}}' }));
  await p.goto(BASE + '/__p.html'); await p.waitForFunction(() => typeof window.setRegStep === 'function' || !!document.getElementById('eid-photo-front'), null, { timeout: 15000 }).catch(() => {}); await p.waitForTimeout(500);
  return [ctx, p, errs];
}
const dlgVisible = p => p.evaluate(() => { const d = document.querySelector('.etel-wc'); return !!d && !d.hidden && getComputedStyle(d).display !== 'none'; });
(async () => {
  const b = await chromium.launch({ args: ['--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream'] });
  for (const [w, h, vn] of [[390, 844, 'narrow'], [1440, 900, 'desktop']]) for (const theme of ['light', 'dark']) for (const lang of ['en', 'am']) {
    const tag = `${vn} ${theme} ${lang}: `;
    /* ---- create account, step 3 ---- */
    let [ctx, p, errs] = await page(b, 'cam-auth.html', { w, h, theme, lang });
    if (process.env.DBG) console.log('DBG title', await p.title(), await p.evaluate(() => typeof setRegStep), await p.evaluate(() => document.scripts.length));
    await p.click('#switch-to-signup button'); await p.waitForTimeout(250); await p.evaluate(() => setRegStep(3)); await p.waitForTimeout(300);
    await p.click('#cam-btns-photo .eid-cam-btn'); await p.waitForTimeout(900);
    t(await dlgVisible(p) && p.__chooser === 0, tag + 'Open Camera opens the camera window and NO file picker');
    const ui = await p.evaluate(() => { const d = document.querySelector('.etel-wc'); const q = d.querySelector('.etel-wc-box').getBoundingClientRect(); return { role: d.getAttribute('role'), modal: d.getAttribute('aria-modal'), inW: q.left >= 0 && q.right <= innerWidth + 1 && q.bottom <= innerHeight + 1, h: [...d.querySelectorAll('button')].filter(x => !x.hidden).map(x => Math.round(x.getBoundingClientRect().height)), take: !document.getElementById('etel-wc-take').disabled, vid: document.querySelector('.etel-wc-video').videoWidth, guide: !d.querySelector('.etel-wc-guide').hidden, mir: document.querySelector('.etel-wc-video').classList.contains('mirror'), msg: document.getElementById('etel-wc-msg').textContent, focus: document.activeElement && document.activeElement.id };
    });
    t(ui.role === 'dialog' && ui.modal === 'true' && ui.inW && ui.h.every(x => x >= 44), tag + 'it is a dialog inside the screen, buttons 44px+ ' + JSON.stringify(ui.h));
    t(ui.take && ui.vid > 0 && !ui.guide && ui.mir && ui.focus === 'etel-wc-take', tag + 'the camera is live, selfie has no frame and is mirrored, focus is on Take photo');
    if (lang === 'am') t(/[\u1200-\u137F]/.test(ui.msg) && /[\u1200-\u137F]/.test(await p.innerText('#etel-wc-take')), tag + 'the window speaks Amharic (' + ui.msg + ')');
    else t(/Take photo/.test(await p.innerText('#etel-wc-take')) && /Look at the camera/.test(ui.msg), tag + 'English text');
    await p.click('#etel-wc-take'); await p.waitForTimeout(700);
    const got = await p.evaluate(() => ({ img: (_capturedImg.photo || '').slice(0, 22), filled: document.getElementById('cam-box-photo').classList.contains('filled'), retake: document.getElementById('cam-retake-photo').style.display, tracks: !document.querySelector('.etel-wc-video').srcObject }));
    t(got.img === 'data:image/jpeg;base64' && got.filled && got.retake === 'block' && got.tracks && !(await dlgVisible(p)), tag + 'Take photo fills the page\'s own preview (same code), shows Retake, closes the window and switches the camera off');
    /* Fayda front: guide frame + crop to the card shape */
    await p.click('#cam-btns-fayda-front .eid-cam-btn'); await p.waitForTimeout(900);
    t(await p.evaluate(() => !document.querySelector('.etel-wc-guide').hidden && !document.querySelector('.etel-wc-video').classList.contains('mirror')), tag + 'ID card: frame shown, not mirrored');
    await p.click('#etel-wc-take'); await p.waitForTimeout(700);
    const ratio = await p.evaluate(() => new Promise(res => { const i = new Image(); i.onload = () => res(i.width / i.height); i.src = _capturedImg['fayda-front']; }));
    t(Math.abs(ratio - 1.586) < 0.02, tag + 'the ID photo is cut to the card shape by the page\'s own code (' + ratio.toFixed(3) + ')');
    /* Escape closes + switches off */
    await p.click('#cam-btns-fayda-back .eid-cam-btn'); await p.waitForTimeout(800); await p.keyboard.press('Escape'); await p.waitForTimeout(200);
    t(!(await dlgVisible(p)) && await p.evaluate(() => !document.querySelector('.etel-wc-video').srcObject) && !(await p.evaluate(() => _capturedImg['fayda-back'])), tag + 'Escape closes it, the camera is off and nothing was captured');
    /* the gallery upload is untouched */
    const before = p.__chooser; await p.click('button[onclick*="cam-file-fayda-back"].eid-cam-btn-ghost'); await p.waitForTimeout(400);
    t(p.__chooser === before + 1 && !(await dlgVisible(p)), tag + '"Or upload a photo" still opens the normal file picker');
    t(errs.length === 0, tag + 'no script error ' + JSON.stringify(errs)); await ctx.close();
    if (vn === 'narrow' || lang === 'am') continue;
    /* ---- camera refused: message + Choose a photo ---- */
    [ctx, p, errs] = await page(b, 'cam-auth.html', { w, h, theme, lang, deny: true });
    await p.addInitScript(() => {}); await p.evaluate(() => { navigator.mediaDevices.getUserMedia = () => Promise.reject(Object.assign(new Error('x'), { name: 'NotAllowedError' })); });
    await p.click('#switch-to-signup button'); await p.waitForTimeout(250); await p.evaluate(() => setRegStep(3));
    await p.click('#cam-btns-photo .eid-cam-btn'); await p.waitForTimeout(700);
    const m = await p.innerText('#etel-wc-msg');
    t(await dlgVisible(p) && /camera is blocked/i.test(m) && await p.evaluate(() => document.getElementById('etel-wc-take').disabled) && p.__chooser === 0, tag + 'refused camera: clear message, Take photo off, no file picker yet');
    await p.click('#etel-wc-pick'); await p.waitForTimeout(500);
    t(p.__chooser === 1 && !(await dlgVisible(p)), tag + '"Choose a photo" then opens the normal file picker');
    await p.evaluate(() => { navigator.mediaDevices.getUserMedia = () => Promise.reject(Object.assign(new Error('x'), { name: 'NotFoundError' })); });
    await p.click('#cam-btns-photo .eid-cam-btn'); await p.waitForTimeout(600);
    t(/No camera was found/.test(await p.innerText('#etel-wc-msg')), tag + 'no camera on the computer: says so'); await p.click('#etel-wc-cancel');
    /* ---- the SERVER switches the camera off (Permissions-Policy camera=()) ---- */
    await p.evaluate(() => { window.__gum = 0; const o = navigator.mediaDevices.getUserMedia.bind(navigator.mediaDevices); navigator.mediaDevices.getUserMedia = c => { window.__gum++; return o(c); }; Object.defineProperty(document, 'permissionsPolicy', { configurable: true, get: () => ({ allowsFeature: f => f !== 'camera' }) }); });
    await p.click('#cam-btns-photo .eid-cam-btn'); await p.waitForTimeout(500);
    t(/turned off for this page by the website settings/.test(await p.innerText('#etel-wc-msg')) && !/Allow the camera/.test(await p.innerText('#etel-wc-msg')) && await p.evaluate(() => window.__gum === 0), tag + 'server policy blocks the camera: says so (not "allow it in your browser") and never asks for the camera'); await p.click('#etel-wc-cancel');
    t(errs.length === 0, tag + 'no script error (refused) ' + JSON.stringify(errs)); await ctx.close();
    /* ---- application form ---- */
    [ctx, p, errs] = await page(b, 'cam-apply.html', { w, h, theme, lang });
    await p.evaluate(() => { const c = document.querySelector('#eid-photo-front'); if (c) c.scrollIntoView(); });
    await p.evaluate(() => document.getElementById('eid-photo-front').click()); await p.waitForTimeout(900);
    t(await dlgVisible(p) && p.__chooser === 0, tag + 'application form: "Take Selfie" opens the camera window');
    await p.click('#etel-wc-take'); await p.waitForTimeout(800);
    t(!(await dlgVisible(p)) && await p.evaluate(() => { const pv = document.getElementById('eid-photo-preview'); return !!pv && !!pv.querySelector('img'); }), tag + 'application form: the page\'s own preview shows the photo');
    t(errs.length === 0, tag + 'no script error (apply) ' + JSON.stringify(errs)); await ctx.close();
  }
  /* ---- a phone is never touched ---- */
  for (const file of ['cam-auth.html', 'cam-apply.html']) {
    const [ctx, p, errs] = await page(b, file, { w: 390, h: 844, theme: 'light', lang: 'en', phone: true });
    if (file === 'cam-auth.html') { await p.click('#switch-to-signup button'); await p.waitForTimeout(250); await p.evaluate(() => setRegStep(3)); await p.click('#cam-btns-photo .eid-cam-btn'); }
    else await p.evaluate(() => document.getElementById('eid-photo-front').click());
    await p.waitForTimeout(700);
    t(!(await dlgVisible(p)) && p.__chooser === 1 && (await p.evaluate(() => !document.querySelector('.etel-wc'))), 'phone (' + file + '): the native camera input opens as before and the camera window is never built');
    t(errs.length === 0, 'phone: no script error ' + JSON.stringify(errs)); await ctx.close();
  }
  await b.close(); process.exit(bad ? 1 : 0);
})();
