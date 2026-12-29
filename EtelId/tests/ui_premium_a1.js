/* Browser test for Premium A1 (Admin tools page + premium look of the admin dialogs). Run by hand, not in CI.
 *   BASE=http://localhost:8801 H=/path/to/rendered node EtelId/tests/ui_premium_a1.js
 * H holds a1-member.html, a1-staff.html and a1-admin.html (portal rendered for a member, a staff member and the admin with a WordPress stub).
 * Checks who sees what, that every tool row opens its dialog, and that the ten restyled dialogs are readable (WCAG AA contrast measured on
 * the real pixels' colours), big enough to tap, and keyboard friendly, in light and dark, English and Amharic, phone and desktop. */
const { chromium } = require('playwright');
const fs = require('fs');
const BASE = process.env.BASE || 'http://localhost:8801', BASE_OLD = process.env.BASE_OLD || 'http://localhost:8802', H = process.env.H;
const rd = f => fs.readFileSync(H + '/' + f, 'utf8');
let bad = 0;
function t(c, m) { console.log((c ? 'ok   ' : 'FAIL ') + m); if (!c) bad++; }
const M1 = { id: 1, etel_id: 'EG-2026-00001', name: 'Hana Bekele', full_name: 'Hana Bekele', phone: '+251911000000', email: 'hana@example.com', company: 'Etel', status: 'active', fayda_fin: '1234567890', kyc_level: 2, role: 'driver', rating: 4.8, total_deliveries: 12, kyc_status: 'verified', balance_etb: 50 };
const M2 = Object.assign({}, M1, { id: 2, name: 'Abel Tesfaye', full_name: 'Abel Tesfaye', etel_id: 'EG-2026-00002', status: 'suspended', kyc_level: 1, role: 'courier', kyc_status: 'pending' });
const MEMBER = Object.assign({}, M1, { primary_company: 'Etel', department: 'Ops', notes: '', pass2_status: 'pending', pass2_submitted_at: '2026-12-01', occupation: 'Driver', income_range: '5-10k', next_of_kin_name: 'A', next_of_kin_phone: '+2519', fayda_front_image: 'data:image/gif;base64,R0lGODlhAQABAAAAACw=', fayda_back_image: 'data:image/gif;base64,R0lGODlhAQABAAAAACw=' });
const IMG = 'data:image/svg+xml,' + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="60" height="60"><rect width="60" height="60" fill="#888"/></svg>');
const R = {
  etelid_panel_members_list: { success: true, data: { members: [M1, M2], page: 1, pages: 2, total: 20 } },
  etelid_panel_members_get: { success: true, data: { member: MEMBER } },
  etelid_panel_company_roles_list: { success: true, data: { known_slugs: ['delivery', 'pay'], links: [{ id: 1, role_at: 'admin', full_name: 'Hana Bekele', etel_id: 'EG-2026-00001', phone: '+251911000000', company_slug: 'delivery', role: 'admin', linked_at: '2026-12-01' }, { id: 2, role_at: 'Member', full_name: 'Abel Tesfaye', etel_id: 'EG-2026-00002', phone: '+251922000000', company_slug: 'pay', role: 'Member', linked_at: '2026-12-02' }] } },
  etelid_panel_pages_list: { success: true, data: { pages: [{ id: 1, title: 'About us', status: 'publish', modified: '2026-12-01' }, { id: 2, title: 'Draft page', status: 'draft', modified: '2026-12-02' }] } },
  etelid_panel_pages_get: { success: true, data: { page: { id: 1, title: 'About us', content: 'Hello', status: 'publish' } } },
  etelid_panel_media_list: { success: true, data: { media: [{ id: 1, thumb: IMG }, { id: 2, thumb: IMG }] } },
  etelid_panel_menus_list: { success: true, data: { menus: [{ id: 1, name: 'Main', count: 2 }] } },
  etelid_panel_menu_items: { success: true, data: { items: [{ id: 5, title: 'Home', url: '/' }, { id: 6, title: 'About', url: '/about' }] } },
  etelid_panel_branding_get: { success: true, data: { site_title: 'Etel', tagline: 'Group', org_name: 'Etel Group', org_website: 'etel.et', org_email: 'a@etel.et', gold_accent: '#D4AF37', custom_css: '' } },
  etelid_panel_biometric_search: { success: true, data: { members: [{ id: 1, full_name: 'Hana Bekele', etel_id: 'EG-2026-00001', phone: '+251911000000' }] } },
  etelid_panel_biometric_get: { success: true, data: { member: { full_name: 'Hana Bekele', etel_id: 'EG-2026-00001', phone: '+251911000000' }, webauthn: { enrolled: true, enrolled_by: 'self' }, nfc_uid: 'A3:F1:04', log: [{ method: 'webauthn', result: 'success', created_at: '2026-12-01' }, { method: 'nfc', result: 'failed', created_at: '2026-12-02' }] } },
  etelid_panel_reset_password: { success: true, data: { message: 'Password updated.' } },
  etelid_panel_company_roles_set: { success: true, data: { message: 'Saved.' } },
  etelid_panel_platform_logos: { success: true, data: {} },
  etelid_links_admin_logos_list: { success: true, data: { platforms: { social: { instagram: { label: 'Instagram', mono: 'IG', color: '#c13584' } }, bank: { cbe: { label: 'CBE', mono: 'CB' } } } } },
};
async function open(b, file, w, h, theme, lang, base) {
  const ctx = await b.newContext({ viewport: { width: w, height: h }, serviceWorkers: 'block' });
  await ctx.addInitScript(([th, l]) => { try { localStorage.setItem('theme', th); localStorage.setItem('etel_lang', l); } catch (e) {} window.confirm = () => true; }, [theme, lang]);
  const p = await ctx.newPage(); const posts = [], errs = [];
  p.on('pageerror', e => errs.push(String(e).slice(0, 120)));
  await p.route('**/__page.html', r => r.fulfill({ status: 200, contentType: 'text/html', body: rd(file) }));
  await p.route('**/admin-ajax.php', r => { const body = r.request().postData() || ''; posts.push(body); const act = (body.match(/action=([a-z_0-9]+)/) || [])[1]; r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(R[act] || { success: true, data: {} }) }); });
  await p.goto((base || BASE) + '/__page.html', { waitUntil: 'load' }); await p.waitForTimeout(700);
  return [ctx, p, posts, errs];
}
const W = (p, ms) => p.waitForTimeout(ms || 400);
/* measured inside the page: contrast of every visible text, tap sizes, text sizes */
const audit = (sel) => {
  const root = document.querySelector(sel); const out = { low: [], tiny: [], small: [], ox: false };
  const cv = document.createElement('canvas').getContext('2d');
  const rgba = c => { cv.clearRect(0, 0, 1, 1); cv.fillStyle = '#000'; cv.fillStyle = c; cv.fillRect(0, 0, 1, 1); const d = cv.getImageData(0, 0, 1, 1).data; return [d[0], d[1], d[2], d[3] / 255]; };
  const bgOf = el => { let layers = []; for (let e = el; e; e = e.parentElement) { const c = rgba(getComputedStyle(e).backgroundColor); if (c[3] > 0) { layers.push(c); if (c[3] >= 1) break; } } let base = [255, 255, 255]; if (layers.length && layers[layers.length - 1][3] < 1) base = [255, 255, 255]; for (let i = layers.length - 1; i >= 0; i--) { const c = layers[i]; base = [0, 1, 2].map(k => c[k] * c[3] + base[k] * (1 - c[3])); } return base; };
  const lum = c => { const f = v => { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); }; return 0.2126 * f(c[0]) + 0.7152 * f(c[1]) + 0.0722 * f(c[2]); };
  const wk = document.createTreeWalker(root, NodeFilter.SHOW_TEXT); let n;
  while ((n = wk.nextNode())) {
    if (!n.nodeValue.trim()) continue; const e = n.parentElement; if (!e || e.closest('svg,script,style,option')) continue;
    const q = e.getBoundingClientRect(); if (!q.width || !q.height) continue; const cs = getComputedStyle(e); if (cs.visibility === 'hidden' || cs.display === 'none') continue;
    const fs = parseFloat(cs.fontSize); if (fs < 13) out.small.push(n.nodeValue.trim().slice(0, 16) + ' ' + fs);
    const fg = rgba(cs.color); const bg = bgOf(e); const fgm = [0, 1, 2].map(k => fg[k] * fg[3] + bg[k] * (1 - fg[3]));
    const L1 = lum(fgm), L2 = lum(bg); const ratio = (Math.max(L1, L2) + 0.05) / (Math.min(L1, L2) + 0.05);
    const need = (fs >= 24 || (fs >= 18.66 && parseInt(cs.fontWeight, 10) >= 700)) ? 3 : 4.5;
    if (ratio < need) out.low.push(n.nodeValue.trim().slice(0, 18) + ' ' + ratio.toFixed(2));
  }
  root.querySelectorAll('button,input:not([type=hidden]):not([type=file]),select,textarea,a.eap-btn-ghost,a.eap-btn-gold').forEach(e => { const q = e.getBoundingClientRect(); const cs = getComputedStyle(e); if (q.width > 0 && q.height > 0 && cs.visibility !== 'hidden' && q.height < 43.5) out.tiny.push((e.id || e.className || e.tagName) + ' ' + Math.round(q.height)); });
  out.ox = document.documentElement.scrollWidth > document.documentElement.clientWidth + 1 || root.scrollWidth > root.clientWidth + 1;
  return out;
};
const DIALOGS = [
  ['Members', 'eap-members-modal', async p => { await p.evaluate(() => openMembersModal()); await W(p, 600); await p.click('#eap-mem-list .eap-row >> nth=0'); await W(p, 600); }],
  ['Biometric Center', 'eap-biometric-modal', async p => { await p.evaluate(() => openBiometricCenterModal()); await W(p); await p.fill('#eap-bio-search', 'han'); await p.click('#eap-biometric-modal .eap-btn-gold >> nth=0'); await W(p); await p.click('#eap-bio-search-results .eap-panel >> nth=0'); await W(p, 500); }],
  ['Platform Logos', 'eap-platform-logos-modal', async p => { await p.evaluate(() => openPlatformLogosModal()); await W(p, 500); }],
  ['Company Roles', 'eap-company-roles-modal', async p => { await p.evaluate(() => openCompanyRolesModal()); await W(p, 600); }],
  ['Pages', 'eap-pages-modal', async p => { await p.evaluate(() => openPagesModal(null, 'list')); await W(p, 600); }],
  ['Media', 'eap-media-modal', async p => { await p.evaluate(() => openMediaModal()); await W(p, 600); }],
  ['Menus', 'eap-menus-modal', async p => { await p.evaluate(() => openMenusModal()); await W(p, 700); }],
  ['Theme', 'eap-branding-modal', async p => { await p.evaluate(() => openBrandingModal()); await W(p, 600); }],
  ['Reset Password', 'eap-resetpw-modal', async p => { await p.evaluate(() => openResetPwModal()); await W(p); await p.fill('#eap-rp-search', 'han'); await p.click('#eap-resetpw-modal .eap-btn-ghost >> nth=0'); await W(p); await p.click('#eap-rp-results .eap-row >> nth=0'); await W(p, 300); }],
  ['Write NFC card', 'eap-nfc-modal', async p => { await p.evaluate(() => openNfcModal()); await W(p); await p.fill('#eap-nfc-search', 'han'); await p.click('#eap-nfc-modal .eap-btn-ghost >> nth=0'); await W(p, 500); await p.click('#eap-nfc-results .eap-row >> nth=0'); await W(p, 300); }],
];
(async () => {
  const b = await chromium.launch();
  /* 1. who sees what */
  { const [c, p, , e] = await open(b, 'a1-member.html', 390, 844, 'light', 'en');
    t(await p.evaluate(() => !document.getElementById('eid-admin-view') && !document.querySelector('a[href="#admin"]') && !document.getElementById('eid-more')), 'member: no Admin tools page, no row on Home, no More tools'); t(e.length === 0, 'member: no script error'); await c.close(); }
  { const [c, p, , e] = await open(b, 'a1-staff.html', 390, 844, 'light', 'en');
    t(await p.evaluate(() => !!document.querySelector('a[href="#admin"]')), 'staff: Home has the Admin tools row');
    await p.evaluate(() => window.eidView('admin')); await W(p, 300);
    t(await p.evaluate(() => document.querySelectorAll('#eid-admin-view a.eid-ad-row').length === 1 && document.querySelectorAll('#eid-admin-view button.eid-ad-row').length === 0 && /\/console\//.test(document.querySelector('a.eid-ad-row').getAttribute('href'))), 'staff: only the Etel-ID Console row, no tools'); t(e.length === 0, 'staff: no script error'); await c.close(); }
  { const [c, p, , e] = await open(b, 'a1-admin.html', 390, 844, 'light', 'en');
    t(await p.evaluate(() => !!document.querySelector('a[href="#admin"]')), 'admin: Home has the Admin tools row');
    await p.click('a[href="#admin"]'); await W(p, 300);
    t(await p.evaluate(() => location.hash === '#admin' && document.documentElement.getAttribute('data-eid-view') === 'admin' && getComputedStyle(document.getElementById('eid-home')).display === 'none'), 'admin: the row opens #admin and hides Home');
    t(await p.evaluate(() => document.querySelectorAll('#eid-admin-view a.eid-ad-row').length === 5 && document.querySelectorAll('#eid-admin-view button.eid-ad-row').length === 14), 'admin: 5 console rows and 14 tool rows (same as the old tiles)'); t(e.length === 0, 'admin: no script error'); await c.close(); }
  /* 2. every tool row opens its dialog */
  { const [c, p, , e] = await open(b, 'a1-admin.html', 390, 844, 'light', 'en');
    const MAP = [['openFaydaModal', '', 'eid-fayda-modal', () => closeFaydaModal()], ['openMembersModal', '', 'eap-members-modal'], ['openNfcModal', '', 'eap-nfc-modal'], ['openResetPwModal', '', 'eap-resetpw-modal'], ['openCompanyRolesModal', '', 'eap-company-roles-modal'], ['openBiometricCenterModal', '', 'eap-biometric-modal'], ['openUpdaterModal', '', 'eid-updater-modal', () => closeUpdaterModal()], ['openBrandingModal', '', 'eap-branding-modal'], ['openPagesModal', 'list', 'eap-pages-modal'], ['openPagesModal', 'new', 'eap-pages-modal'], ['openMenusModal', '', 'eap-menus-modal'], ['openMediaModal', '', 'eap-media-modal'], ['openEidDiag', '', 'eid-diag-modal', () => closeEidDiag()]];
    for (const [fn, arg, id, closer] of MAP) {
      await p.evaluate(() => window.eidView('admin')); await W(p, 150);
      await p.click(`#eid-admin-view button[data-fn="${fn}"][data-arg="${arg}"]`); await W(p, 400);
      t(await p.evaluate(i => getComputedStyle(document.getElementById(i)).display !== 'none', id), `tool row ${fn}${arg ? '(' + arg + ')' : ''} opens ${id}`);
      if (closer) await p.evaluate(closer); else { await p.keyboard.press('Escape'); await W(p, 150); t(await p.evaluate(i => getComputedStyle(document.getElementById(i)).display === 'none', id), `Escape closes ${id}`); }
      await W(p, 100);
    }
    t(e.length === 0, 'all rows: no script error ' + JSON.stringify(e)); await c.close(); }
  /* 3. the admin page itself */
  for (const [w, h, vn] of [[390, 844, 'phone'], [1440, 900, 'desktop']]) for (const theme of ['light', 'dark']) for (const lang of ['en', 'am']) {
    const tag = `${vn} ${theme} ${lang}: `; const [c, p, , e] = await open(b, 'a1-admin.html', w, h, theme, lang);
    await p.evaluate(() => window.eidView('admin')); await W(p, 500);
    const a = await p.evaluate(audit, '#eid-admin-view');
    t(a.low.length === 0 && a.small.length === 0 && a.tiny.length === 0 && !a.ox, tag + 'Admin tools page: contrast AA, text 13px+, rows 44px+, no sideways scroll ' + JSON.stringify([a.low.slice(0, 3), a.small.slice(0, 3), a.tiny.slice(0, 3)]));
    t(e.length === 0, tag + 'Admin tools page: no script error'); await c.close(); }
  /* 4. the ten restyled dialogs */
  for (const [w, h, vn] of [[390, 844, 'phone'], [1440, 900, 'desktop']]) for (const theme of ['light', 'dark']) for (const lang of ['en', 'am']) {
    for (const [name, id, drive] of DIALOGS) {
      const tag = `${vn} ${theme} ${lang} ${name}: `; const [c, p, , e] = await open(b, 'a1-admin.html', w, h, theme, lang);
      await drive(p);
      const s = await p.evaluate(i => { const m = document.getElementById(i), box = m.querySelector('.eap-box'), q = box.getBoundingClientRect(); const x = m.querySelector('.eap-close').getBoundingClientRect(); return { vis: getComputedStyle(m).display === 'flex', role: m.getAttribute('role'), modal: m.getAttribute('aria-modal'), lab: !!m.getAttribute('aria-labelledby') && !!document.getElementById(m.getAttribute('aria-labelledby')), inW: q.left >= -1 && q.right <= innerWidth + 1, inH: q.top >= -1 && q.bottom <= innerHeight + 1, w: Math.round(q.width), xs: Math.round(x.width) + 'x' + Math.round(x.height), flat: getComputedStyle(box).backgroundImage === 'none', fam: getComputedStyle(box).fontFamily.slice(0, 20) }; }, id);
      t(s.vis && s.role === 'dialog' && s.modal === 'true' && s.lab && s.inW && s.inH && s.flat && /Outfit/.test(s.fam), tag + 'opens as a labelled dialog inside the screen, flat (no gradient), Outfit ' + JSON.stringify(s));
      t(s.xs === '44x44' && (vn === 'phone' ? s.w >= 380 : s.w <= 1181), tag + 'close button 44x44; ' + (vn === 'phone' ? 'full-width sheet' : 'centred, at most 1180px') + ' (' + s.w + 'px)');
      const a = await p.evaluate(audit, '#' + id);
      t(a.low.length === 0, tag + 'every text passes contrast AA ' + JSON.stringify(a.low.slice(0, 4)));
      t(a.small.length === 0 && a.tiny.length === 0 && !a.ox, tag + 'text 13px+, buttons and fields 44px+, no sideways scroll ' + JSON.stringify([a.small.slice(0, 3), a.tiny.slice(0, 4)]));
      await p.keyboard.press('Escape'); await W(p, 200);
      t(await p.evaluate(i => getComputedStyle(document.getElementById(i)).display === 'none', id), tag + 'Escape closes it');
      t(e.length === 0, tag + 'no script error ' + JSON.stringify(e)); await c.close();
    }
  }
  /* 5. keyboard: focus goes into each dialog when it opens, and back to the button that opened it when it closes */
  for (const [name, id] of DIALOGS.map(d => [d[0], d[1]])) {
    const fnName = { 'eap-members-modal': 'openMembersModal', 'eap-biometric-modal': 'openBiometricCenterModal', 'eap-platform-logos-modal': 'openPlatformLogosModal', 'eap-company-roles-modal': 'openCompanyRolesModal', 'eap-pages-modal': 'openPagesModal', 'eap-media-modal': 'openMediaModal', 'eap-menus-modal': 'openMenusModal', 'eap-branding-modal': 'openBrandingModal', 'eap-resetpw-modal': 'openResetPwModal', 'eap-nfc-modal': 'openNfcModal' }[id];
    const [c, p] = await open(b, 'a1-admin.html', 390, 844, 'light', 'en');
    await p.evaluate(() => window.eidView('admin')); await W(p, 150);
    const sel = id === 'eap-platform-logos-modal' ? null : `#eid-admin-view button[data-fn="${fnName}"]`;
    if (sel) await p.focus(sel);
    await p.evaluate(([f, mid]) => { document.querySelector('#eid-admin-view button[data-fn="' + f + '"]') ? 0 : 0; window[f](null, 'list'); }, [fnName, id]); await W(p, 300);
    t(await p.evaluate(i => document.getElementById(i).contains(document.activeElement), id), `${name}: focus moves into the dialog when it opens`);
    await p.keyboard.press('Escape'); await W(p, 200);
    if (sel) t(await p.evaluate(f => document.activeElement && document.activeElement.getAttribute('data-fn') === f, fnName), `${name}: focus goes back to the button that opened it`);
    await c.close();
  }
  /* 6. SAME REQUESTS: the same scripted use of the dialogs on the OLD portal (main, before-admin-a1.html) and on this one. The JS logic must not have changed. */
  if (fs.existsSync(H + '/before-admin-a1.html')) {
    const FLOWS = {
      'Members (open, other tab, open one member)': async p => { await p.evaluate(() => openMembersModal()); await W(p, 500); await p.evaluate(() => eapMemSwitch('pay')); await W(p, 400); await p.evaluate(() => eapMemSwitch('etelid')); await W(p, 400); await p.evaluate(() => eapMemOpenDetail(1)); await W(p, 500); },
      'Reset password (find, pick, set)': async p => { await p.evaluate(() => openResetPwModal()); await W(p, 200); await p.fill('#eap-rp-search', 'han'); await p.evaluate(() => eapRpSearch()); await W(p, 400); await p.evaluate(() => eapRpPick(1, 'Hana')); await p.fill('#eap-rp-pass', 'newpass1'); await p.fill('#eap-rp-confirm', 'newpass1'); await p.evaluate(() => eapRpSubmit()); await W(p, 400); },
      'Company roles (open, save one)': async p => { await p.evaluate(() => openCompanyRolesModal()); await W(p, 500); await p.fill('#eap-cr-identifier', 'EG-2026-00001'); await p.fill('#eap-cr-slug', 'delivery'); await p.selectOption('#eap-cr-role', 'admin'); await p.evaluate(() => eapCrSet()); await W(p, 500); },
      'Pages (list, open one, save)': async p => { await p.evaluate(() => openPagesModal(null, 'list')); await W(p, 500); await p.evaluate(() => eapPageEdit(1)); await W(p, 500); await p.evaluate(() => eapPageSave()); await W(p, 500); },
      'Theme (open, save)': async p => { await p.evaluate(() => openBrandingModal()); await W(p, 500); await p.evaluate(() => eapBrandingSave()); await W(p, 500); },
      'Menus (open, save)': async p => { await p.evaluate(() => openMenusModal()); await W(p, 700); await p.evaluate(() => eapMenuSave()); await W(p, 500); },
      'Media (open)': async p => { await p.evaluate(() => openMediaModal()); await W(p, 500); },
      'Biometric center (search, open one)': async p => { await p.evaluate(() => openBiometricCenterModal()); await W(p, 200); await p.fill('#eap-bio-search', 'han'); await p.evaluate(() => eapBioSearch()); await W(p, 400); await p.evaluate(() => eapBioLoad(1)); await W(p, 500); },
      'NFC card (search)': async p => { await p.evaluate(() => openNfcModal()); await W(p, 200); await p.fill('#eap-nfc-search', 'han'); await p.evaluate(() => eapNfcSearch()); await W(p, 500); },
    };
    for (const k of Object.keys(FLOWS)) {
      const [c1, p1, q1] = await open(b, 'before-admin-a1.html', 390, 844, 'light', 'en', BASE_OLD); await FLOWS[k](p1); await c1.close();
      const [c2, p2, q2, e2] = await open(b, 'a1-admin.html', 390, 844, 'light', 'en'); await FLOWS[k](p2); await c2.close();
      t(q1.length >= 1 && JSON.stringify(q1) === JSON.stringify(q2) && e2.length === 0, `${k}: the new dialog sends EXACTLY the same ${q2.length} request(s) as the old one`);
    }
  }
  await b.close(); process.exit(bad ? 1 : 0);
})();
