/* Browser test for Premium A2 (Updater, Fayda register, Diagnostics dialogs). Run by hand, not in CI.
 *   BASE=http://localhost:8801 BASE_OLD=http://localhost:8802 H=/path/to/rendered node EtelId/tests/ui_premium_a2.js
 * H holds a2-admin.html (NEW portal, admin), before-admin-a2.html (OLD portal from main) and the small files fx.png, fx.zip, fx1.php, fx2.css.
 * 1. The same scripted use of the three dialogs on the OLD and the NEW portal must send IDENTICAL requests (uploads included).
 * 2. The three dialogs are readable (WCAG AA contrast measured on real colours), big enough to tap, no sideways scroll, flat, in
 *    light/dark, English/Amharic, phone/desktop, in their main states. */
const { chromium } = require('playwright');
const fs = require('fs');
const BASE = process.env.BASE || 'http://localhost:8801', BASE_OLD = process.env.BASE_OLD || 'http://localhost:8802', H = process.env.H;
const rd = f => fs.readFileSync(H + '/' + f, 'utf8');
let bad = 0;
function t(c, m) { console.log((c ? 'ok   ' : 'FAIL ') + m); if (!c) bad++; }
const REPLY = {
  etelid_portal_patch: { success: true, data: { message: 'Deployed 2 files.', version: '3.11.0', applied: ['includes/class-etelid-foo.php', 'public/css/a.css'], failed: [] } },
  etelid_portal_patch_multi: { success: true, data: { message: 'Deployed 2 files.' } },
  etelid_fayda_vision_extract: { success: true, data: { full_name: 'Hana Bekele', full_name_am: '', dob: '1998-04-12', sex: 'Female', nationality: 'Ethiopian', fayda_fin: '1234567890123456', region: '', zone: 'Hawassa', woreda: 'Tabor', phone: '0911000000' } },
  etelid_fayda_quick_register: { success: true, data: { etel_id: 'EG-2026-00099', phone: '0911000000', temp_password: 'Abc12345', notify: { auto_sent: false, whatsapp_link: 'https://wa.me/251911000000', telegram_link: 'https://t.me/x' } } },
  etelid_auth_change_password: { success: false, data: { message: 'Wrong password.' } },
};
async function open(b, file, w, h, theme, lang, base, rep) {
  const ctx = await b.newContext({ viewport: { width: w, height: h }, serviceWorkers: 'block' });
  await ctx.addInitScript(([th, l]) => { try { localStorage.setItem('theme', th); localStorage.setItem('etel_lang', l); } catch (e) {} }, [theme, lang]);
  const p = await ctx.newPage(); const reqs = [], errs = [];
  p.on('pageerror', e => errs.push(String(e).slice(0, 120)));
  const R = Object.assign({}, REPLY, rep || {});
  await p.route('**/__page.html', r => r.fulfill({ status: 200, contentType: 'text/html', body: rd(file) }));
  await p.route('**/admin-ajax.php', r => { const rq = r.request(); const hdr = rq.headers()['content-type'] || ''; let body = rq.postData() || ''; const bm = hdr.match(/boundary=(.+)$/); if (bm) body = body.split(bm[1]).join('BOUNDARY'); reqs.push('AJAX ' + body); const act = (body.match(/name="action"\r\n\r\n([a-z_0-9]+)/) || body.match(/action=([a-z_0-9]+)/) || [])[1]; r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(R[act] || { success: true, data: {} }) }); });
  await p.route('**/wp-json/**', r => { const u = new URL(r.request().url()); reqs.push('REST ' + u.pathname + ' ' + (r.request().headers()['x-wp-nonce'] ? 'nonce' : '-')); r.fulfill({ status: u.pathname.indexOf('/service/resolve') >= 0 ? 403 : 200, contentType: 'application/json', body: '{"code":"x"}' }); });
  await p.goto(base + '/__page.html', { waitUntil: 'load' }); await p.waitForTimeout(700);
  return [ctx, p, reqs, errs];
}
const W = (p, ms) => p.waitForTimeout(ms || 400);
const FX = n => H + '/' + n;
const FLOWS = {
  'Updater: multiple files (choose 2, deploy)': async p => { await p.evaluate(() => openUpdaterModal()); await W(p, 200); await p.evaluate(() => updSwitchTab('multi')); await p.setInputFiles('#updm-file-input', [FX('fx1.php'), FX('fx2.css')]); await W(p, 300); await p.fill('.updm-path-input >> nth=0', 'includes/class-etelid-fx1.php'); await p.evaluate(() => updmApply()); await W(p, 500); },
  'Updater: ZIP (choose, deploy)': async p => { await p.evaluate(() => openUpdaterModal()); await W(p, 200); await p.setInputFiles('#upd-file-input', FX('fx.zip')); await W(p, 300); await p.evaluate(() => updApply()); await W(p, 900); },
  'Fayda register (2 photos, extract, create)': async p => { await p.evaluate(() => openFaydaModal()); await W(p, 200); await p.setInputFiles('#pf-front-file', FX('fx.png')); await p.setInputFiles('#pf-back-file', FX('fx.png')); await W(p, 400); await p.click('#pf-extract-btn'); await W(p, 600); await p.fill('#pf_email', 'h@example.com'); await p.click('input[name=pf_notify_channel][value=whatsapp]'); await p.click('#pf-submit-btn'); await W(p, 600); },
  'Diagnostics (open, run all)': async p => { await p.evaluate(() => openEidDiag()); await W(p, 500); await p.evaluate(() => eidDiagAll()); await W(p, 1500); },
};
/* the audit used by A1 (contrast, small text, small targets) */
const audit = (sel) => {
  const root = document.querySelector(sel); const out = { low: [], tiny: [], small: [], ox: false };
  const cv = document.createElement('canvas').getContext('2d');
  const rgba = c => { cv.clearRect(0, 0, 1, 1); cv.fillStyle = '#000'; cv.fillStyle = c; cv.fillRect(0, 0, 1, 1); const d = cv.getImageData(0, 0, 1, 1).data; return [d[0], d[1], d[2], d[3] / 255]; };
  const bgOf = el => { let layers = []; for (let e = el; e; e = e.parentElement) { const c = rgba(getComputedStyle(e).backgroundColor); if (c[3] > 0) { layers.push(c); if (c[3] >= 1) break; } } let base = [255, 255, 255]; for (let i = layers.length - 1; i >= 0; i--) { const c = layers[i]; base = [0, 1, 2].map(k => c[k] * c[3] + base[k] * (1 - c[3])); } return base; };
  const lum = c => { const f = v => { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); }; return 0.2126 * f(c[0]) + 0.7152 * f(c[1]) + 0.0722 * f(c[2]); };
  const wk = document.createTreeWalker(root, NodeFilter.SHOW_TEXT); let n;
  while ((n = wk.nextNode())) {
    if (!n.nodeValue.trim()) continue; const e = n.parentElement; if (!e || e.closest('svg,script,style,option,[hidden]')) continue;
    const q = e.getBoundingClientRect(); if (!q.width || !q.height) continue; const cs = getComputedStyle(e); if (cs.visibility === 'hidden' || cs.display === 'none') continue;
    const fs = parseFloat(cs.fontSize); if (fs < 13) out.small.push(n.nodeValue.trim().slice(0, 16) + ' ' + fs);
    const fg = rgba(cs.color); const bg = bgOf(e); const fgm = [0, 1, 2].map(k => fg[k] * fg[3] + bg[k] * (1 - fg[3]));
    const L1 = lum(fgm), L2 = lum(bg); const ratio = (Math.max(L1, L2) + 0.05) / (Math.min(L1, L2) + 0.05);
    if (ratio < 4.5) out.low.push(n.nodeValue.trim().slice(0, 18) + ' ' + ratio.toFixed(2));
  }
  root.querySelectorAll('button,input:not([type=hidden]):not([type=file]):not([type=radio]),select,textarea,a.eap-link').forEach(e => { const q = e.getBoundingClientRect(); const cs = getComputedStyle(e); if (q.width > 0 && q.height > 0 && cs.visibility !== 'hidden' && q.height < 43.5) out.tiny.push((e.id || e.className || e.tagName) + ' ' + Math.round(q.height)); });
  out.ox = document.documentElement.scrollWidth > document.documentElement.clientWidth + 1 || root.scrollWidth > root.clientWidth + 1;
  return out;
};
const STATES = {
  'Updater: ZIP tab with a file and the result': ['eid-updater-modal', async p => { await p.evaluate(() => openUpdaterModal()); await W(p, 200); await p.setInputFiles('#upd-file-input', FX('fx.zip')); await W(p, 200); await p.evaluate(() => { window.location.reload = function () {}; updApply(); }); await W(p, 1200); }],
  'Updater: multiple files tab with a result': ['eid-updater-modal', async p => { await p.evaluate(() => openUpdaterModal()); await W(p, 200); await p.evaluate(() => updSwitchTab('multi')); await p.setInputFiles('#updm-file-input', [FX('fx1.php'), FX('fx2.css')]); await W(p, 300); await p.fill('.updm-path-input >> nth=0', 'includes/class-etelid-fx1.php'); await p.evaluate(() => updmApply()); await W(p, 500); }],
  'Fayda register: empty': ['eid-fayda-modal', async p => { await p.evaluate(() => openFaydaModal()); await W(p, 300); }],
  'Fayda register: photos, fields filled, created': ['eid-fayda-modal', async p => { await p.evaluate(() => openFaydaModal()); await W(p, 200); await p.setInputFiles('#pf-front-file', FX('fx.png')); await p.setInputFiles('#pf-back-file', FX('fx.png')); await W(p, 400); await p.click('#pf-extract-btn'); await W(p, 600); await p.click('#pf-submit-btn'); await W(p, 600); }],
  'Diagnostics: all checks run': ['eid-diag-modal', async p => { await p.evaluate(() => openEidDiag()); await W(p, 400); await p.evaluate(() => eidDiagAll()); await W(p, 1500); }],
};
(async () => {
  const b = await chromium.launch();
  /* 1. SAME REQUESTS */
  for (const k of Object.keys(FLOWS)) {
    const [c1, p1, q1] = await open(b, 'before-admin-a2.html', 390, 844, 'light', 'en', BASE_OLD); await FLOWS[k](p1); await c1.close();
    const [c2, p2, q2, e2] = await open(b, 'a2-admin.html', 390, 844, 'light', 'en', BASE); await FLOWS[k](p2); await c2.close();
    const only = a => a.filter(x => !/^AJAX .*\bnonce\b.*etelid_(links|nfc)/.test(x));
    t(q1.length >= 1 && JSON.stringify(q1) === JSON.stringify(q2) && e2.length === 0, `${k}: the new dialog sends EXACTLY the same ${q2.length} request(s) as the old one (uploads included) ${e2.length ? JSON.stringify(e2) : ''}`);
  }
  /* 2. look */
  for (const [w, h, vn] of [[390, 844, 'phone'], [1440, 900, 'desktop']]) for (const theme of ['light', 'dark']) for (const lang of ['en', 'am']) for (const name of Object.keys(STATES)) {
    const [id, drive] = STATES[name]; const tag = `${vn} ${theme} ${lang} ${name}: `;
    const [c, p, , e] = await open(b, 'a2-admin.html', w, h, theme, lang, BASE); await drive(p);
    const s = await p.evaluate(i => { const m = document.getElementById(i), box = m.querySelector('.eap-box'), q = box.getBoundingClientRect(); const x = m.querySelector('.eap-close').getBoundingClientRect(); return { vis: getComputedStyle(m).display === 'flex', role: m.getAttribute('role'), inW: q.left >= -1 && q.right <= innerWidth + 1, inH: q.top >= -1 && q.bottom <= innerHeight + 1, flat: getComputedStyle(box).backgroundImage === 'none', xs: Math.round(x.width) + 'x' + Math.round(x.height), w: Math.round(q.width) }; }, id);
    s.top = await p.evaluate(i => { const m = document.getElementById(i), q = m.querySelector('.eap-box').getBoundingClientRect(); const e = document.elementFromPoint(innerWidth / 2, Math.max(q.top + 8, 2)); return !!e && m.contains(e); }, id);
    t(s.top && s.vis && s.role === 'dialog' && s.inW && s.inH && s.flat && s.xs === '44x44', tag + 'opens as a dialog on top of everything (not under the page banner), inside the screen, flat, 44x44 close button ' + JSON.stringify(s));
    const a = await p.evaluate(audit, '#' + id);
    t(a.low.length === 0 && a.small.length === 0 && a.tiny.length === 0 && !a.ox, tag + 'contrast AA, text 13px+, targets 44px+, no sideways scroll ' + JSON.stringify([a.low.slice(0, 3), a.small.slice(0, 3), a.tiny.slice(0, 3)]));
    await p.keyboard.press('Escape'); await W(p, 150);
    t(await p.evaluate(i => getComputedStyle(document.getElementById(i)).display === 'none', id) && e.length === 0, tag + 'Escape closes it, no script error ' + JSON.stringify(e));
    await c.close();
  }
  /* 3. safety: server text is shown as text; Fayda errors; Updater with failed files */
  { const [c, p] = await open(b, 'a2-admin.html', 390, 844, 'light', 'en', BASE, { etelid_portal_patch: { success: true, data: { message: '<img src=x onerror=window.__x=1>Done', applied: ['<b>a.php</b>'], failed: ['b.php'] } }, etelid_fayda_quick_register: { success: false, data: { message: '<img src=x onerror=window.__y=1>Phone already used' } } });
    await p.evaluate(() => { window.location.reload = function () {}; openUpdaterModal(); }); await p.setInputFiles('#upd-file-input', FX('fx.zip')); await p.evaluate(() => updApply()); await W(p, 1200);
    t(await p.evaluate(() => !document.querySelector('#eid-updater-modal img') && window.__x === undefined && document.querySelectorAll('#upd-files-list .eap-filerow').length === 2 && document.getElementById('upd-result').classList.contains('warn') && /<img/.test(document.getElementById('upd-result').textContent)), 'updater: a message with HTML from the server is shown as plain text; one file applied, one failed; the result is the yellow "warn" kind');
    await p.evaluate(() => { document.getElementById('eid-updater-modal').style.display = 'none'; openFaydaModal(); }); await p.setInputFiles('#pf-front-file', FX('fx.png')); await p.setInputFiles('#pf-back-file', FX('fx.png')); await W(p, 300); await p.fill('#pf_full_name', 'A'); await p.fill('#pf_dob', '1990-01-01'); await p.fill('#pf_phone', '0911'); await p.click('#pf-submit-btn'); await W(p, 600);
    t(await p.evaluate(() => !document.querySelector('#eid-fayda-modal img[src="x"]') && window.__y === undefined && document.getElementById('pf-result').classList.contains('err') && /Phone already used/.test(document.getElementById('pf-result').textContent) && !document.getElementById('pf-submit-btn').disabled), 'fayda: an error from the server is plain text, the result is red and the button works again'); await c.close(); }
  await b.close(); process.exit(bad ? 1 : 0);
})();
