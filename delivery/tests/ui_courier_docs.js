// Courier documents: the courier app form + fix banner (js/courier-docs.js, stand-in page) and the admin drawer panel (js/admin-courier-docs.js, real admin.html). Mocked API.
// NODE_PATH=/opt/node22/lib/node_modules node delivery/tests/ui_courier_docs.js
const { chromium } = require('playwright'); const http = require('http'); const fs = require('fs'); const path = require('path');
let pass = 0; const fails = []; const t = (n, c, x) => { if (c) pass++; else fails.push(n + (x ? ' -> ' + x : '')); };
const ROOT = path.join(__dirname, '..', '..');
const MIME = { '.html': 'text/html', '.js': 'application/javascript', '.css': 'text/css', '.json': 'application/json', '.png': 'image/png', '.svg': 'image/svg+xml' };
const PAGE = '<!doctype html><html><body><div>courier app</div><div id="cap-box"><button id="cap-again">Check again</button></div><script>window.Auth={isLoggedIn:function(){return true},getUser:function(){return{role:"courier"}},getToken:function(){return"tk"}};window.ETEL={api:"/delivery/api/boot.php"};</script><script src="/delivery/js/courier-docs.js"></script></body></html>';
const srv = http.createServer((q, r) => { const u = decodeURIComponent(q.url.split('?')[0]); if (u === '/cou') { r.setHeader('Content-Type', 'text/html'); return r.end(PAGE); }
  const p = path.join(ROOT, u); if (!p.startsWith(ROOT) || !fs.existsSync(p) || fs.statSync(p).isDirectory()) { r.statusCode = 404; return r.end(''); } r.setHeader('Content-Type', MIME[path.extname(p)] || 'application/octet-stream'); r.end(fs.readFileSync(p)); });
const LABELS = { id: 'ID kind, number and photo', selfie: 'selfie', licence: 'driving licence number and photo', emergency: 'emergency contact', plate: 'plate number', vehicle_photos: 'vehicle photos (front, side, back)', other: 'other (see the note)' };
(async () => {
  await new Promise(r => srv.listen(0, '127.0.0.1', r)); const HOST = 'http://127.0.0.1:' + srv.address().port; const b = await chromium.launch();
  /* ---- courier app ---- */
  for (const mode of [{ n: 'mobile', w: 390, h: 780 }, { n: 'desktop', w: 1280, h: 800 }]) {
    const ctx = await b.newContext({ viewport: { width: mode.w, height: mode.h }, serviceWorkers: 'block' }); const pg = await ctx.newPage(); const errs = []; pg.on('pageerror', e => errs.push(e.message));
    let saved = null, uploaded = [];
    const DOCS = { approval_status: 'pending', approval_note: null, vehicle_type: 'motorcycle', plate_number: '', text: { id_type: '', id_number: '', licence_number: '', emergency_name: '', emergency_phone: '', address: '' }, have: {},
      missing: ['id', 'selfie', 'licence', 'emergency', 'plate', 'vehicle_photos'], labels: LABELS, id_types: { national_id: 'National ID', passport: 'Passport' }, needs_plate: true, needs_licence: true, needs_vehicle_photos: true,
      fix: { id: 5, status: 'open', items: ['selfie', 'plate'], note: 'Selfie is <b>blurry</b>' } };
    await pg.route('**/api/boot.php**', r => { const body = JSON.parse(r.request().postData() || '{}'); let out = { success: true, data: {} };
      if (body.action === 'courier_docs_get') out = { success: true, data: DOCS };
      if (body.action === 'courier_docs_save') { saved = body; out = { success: true, data: { saved: true, missing: [], complete: true } }; DOCS.missing = []; DOCS.fix = null; }
      r.fulfill({ contentType: 'application/json', body: JSON.stringify(out) }); });
    await pg.route('**/api/upload.php', r => { uploaded.push(1); r.fulfill({ contentType: 'application/json', body: JSON.stringify({ success: true, data: { url: 'https://x/uploads/driver_documents/cid_1_1_abcdef12.jpg' } }) }); });
    await pg.goto(HOST + '/cou'); await pg.waitForTimeout(1200);
    t(mode.n + ': the form opens by itself once for a courier with documents missing', await pg.isVisible('#cdf'));
    const tx = await pg.innerText('#cdf');
    t(mode.n + ': it says what the admin asked, as plain text', /selfie/.test(tx) && /plate number/.test(tx) && /Selfie is <b>blurry<\/b>/.test(tx), tx.slice(0, 200));
    t(mode.n + ': the fields to fix are marked', (await pg.locator('#cdf .cdf-f.fx').count()) === 2);
    t(mode.n + ': licence and vehicle photo fields show for a motorcycle', /Licence number/.test(tx) && /Vehicle front/.test(tx));
    await pg.fill('#cdf [data-t="id_number"]', 'ET555'); await pg.fill('#cdf [data-t="plate_number"]', '1 SD 1');
    await pg.setInputFiles('#cdf [data-file="id_photo_url"]', { name: 'a.png', mimeType: 'image/png', buffer: Buffer.from('89504e470d0a1a0a', 'hex') }); await pg.waitForTimeout(500);
    t(mode.n + ': a picked photo is uploaded and shown as ready; typed text is kept', uploaded.length === 1 && /Ready to send/.test(await pg.innerText('#cdf')) && (await pg.inputValue('#cdf [data-t="id_number"]')) === 'ET555');
    await pg.click('#cdf [data-save]'); await pg.waitForTimeout(900);
    t(mode.n + ': Send saves the details and the photo link', saved && saved.id_number === 'ET555' && saved.plate_number === '1 SD 1' && /cid_1_1/.test(saved.id_photo_url || ''), JSON.stringify(saved));
    t(mode.n + ': the form closes and the banner goes after saving', !(await pg.isVisible('#cdf').catch(() => false)) && !(await pg.isVisible('#cdx').catch(() => false)));
    t(mode.n + ': the waiting card says all documents were sent', /All documents sent/.test(await pg.innerText('#cap-box')));
    t(mode.n + ': no script errors', errs.length === 0, errs.join('|'));
    await ctx.close();
  }
  /* ---- admin drawer ---- */
  const ROW = { id: 1, user_id: 11, courier_code: 'C-00001', name: 'New Courier', phone: '0911000001', status: 'offline', vehicle_type: 'motorcycle', vehicle_class: 'moto', plate_number: '', zone: 'Atote', rating: 0, total_deliveries: 0, active: 1, account_active: 1, approval_status: 'pending', today_deliveries: 0, live_jobs: 0, created_at: '2026-12-01 10:00:00' };
  const ctx = await b.newContext({ viewport: { width: 1300, height: 900 }, serviceWorkers: 'block' });
  await ctx.addInitScript(() => { window.ETEL_CAPS = ['*']; try { localStorage.setItem('etel_token', 't'); localStorage.setItem('etel_user', JSON.stringify({ id: 1, name: 'Owner', role: 'admin', phone: '0900000000' })); } catch (e) {} });
  const p = await ctx.newPage(); const errs = []; let ask = null, approved = 0; p.on('pageerror', e => { if (!/admin-home\.js/.test(e.stack || '')) errs.push(e.message); });
  await p.route('**/api/boot.php**', r => { let d = {}; try { d = JSON.parse(r.request().postData() || '{}'); } catch (e) {} const a = d.action; let data = {};
    if (a === 'admin_get_my_capabilities') data = { capabilities: ['*'], role: 'admin' };
    else if (a === 'admin_couriers_board') data = { couriers: [ROW], count: 1, summary: { total: 1, online: 0, busy: 0, offline: 1, pending: 1, suspended: 0, deliveries_today: 0, avg_rating: 0 }, vehicles: { classes: [], unmapped: [] }, vehicle_choices: [] };
    else if (a === 'admin_courier_detail') data = { ride_driver: null, account_role: 'courier', vehicle_class: 'moto', vehicle_choices: [], vehicles: { classes: [], unmapped: [] }, daily: [], zones: [], courier: Object.assign({}, ROW), details: null, id_types: {}, account_active: true, stats: { today: 0, d7: 0, d30: 0, cancelled_30d: 0, live: 0, avg_minutes: null, fees_30d: 0 }, recent: [] };
    else if (a === 'admin_courier_approval_mode') data = { require: true };
    else if (a === 'admin_courier_docs_status') data = { missing: ['id', 'selfie'], labels: LABELS, fix: null };
    else if (a === 'admin_courier_ask_changes') { ask = d; data = { asked: true, items: d.items }; }
    else if (a === 'admin_courier_set_approval') { approved++; data = { id: 11, approval_status: 'approved' }; }
    r.fulfill({ contentType: 'application/json', body: JSON.stringify({ success: true, data }) }); });
  await p.goto(HOST + '/delivery/admin.html', { waitUntil: 'load' }); await p.waitForTimeout(1200);
  await p.evaluate(() => { const n = document.querySelector('.nav-item[data-page="couriers"]'); if (n) n.classList.remove('etel-cap-hidden'); switchPage('couriers', n); }); await p.waitForTimeout(1500);
  await p.locator('#cou-pro [data-open="1"]').first().click(); await p.waitForTimeout(1200);
  const dt = await p.innerText('.ak-dr');
  t('admin: the drawer shows the Documents check with what is missing', /documents check/i.test(dt) && /Still missing/.test(dt) && /selfie/.test(dt), dt.replace(/\n+/g,' ').slice(0, 900));
  await p.click('[data-cdocs-ask]'); await p.waitForTimeout(300);
  t('admin: Ask for changes shows tick boxes with the missing items ticked', (await p.locator('[data-cditem]').count()) === 7 && (await p.locator('[data-cditem="id"]').isChecked()) && !(await p.locator('[data-cditem="plate"]').isChecked()));
  await p.fill('[data-cdnote]', 'Please retake'); await p.click('[data-cdsend]'); await p.waitForTimeout(600);
  t('admin: Send sends the user id, items and note', ask && ask.user_id === 11 && ask.items.indexOf('id') >= 0 && ask.note === 'Please retake', JSON.stringify(ask));
  t('admin: the panel then shows the courier is asked to fix', /Waiting for the courier to fix/.test(await p.innerText('[data-cdocs]')));
  await p.click('[data-approve="approved"]'); await p.waitForTimeout(500);
  t('admin: Approve with missing documents asks first and does not approve yet', approved === 0 && /documents are missing/i.test(await p.innerText('body')));
  const go = p.locator('.ak-modal button, .ak-cf button, button').filter({ hasText: /^Approve anyway$/ }); await go.first().click(); await p.waitForTimeout(800);
  await p.locator('button[data-yes]').first().click(); await p.waitForTimeout(800);   // the courier screen's own "Approve this courier?" question
  t('admin: Approve anyway, then the usual Approve question, approves', approved === 1, 'approved=' + approved);
  t('admin: no script errors', errs.length === 0, errs.join('|'));
  await b.close(); srv.close();
  console.log(pass + ' passed, ' + fails.length + ' failed'); fails.forEach(f => console.log('  FAIL ' + f)); process.exit(fails.length ? 1 : 0);
})();
