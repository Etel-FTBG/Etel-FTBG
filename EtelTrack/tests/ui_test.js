// EtelTrack browser test (headless Chromium). Map tiles are blocked (no internet in tests).
// Run: node EtelTrack/tests/ui_test.js [screenshotDir]
const { spawn } = require('child_process');
const fs = require('fs'), os = require('os'), path = require('path');
const { chromium } = require('playwright');
const root = path.join(__dirname, '..');
const shots = process.argv[2] || fs.mkdtempSync(path.join(os.tmpdir(), 'trk-shots-'));
fs.mkdirSync(shots, { recursive: true });
const dbFile = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'trk-')), 'u.sqlite');
const PORT = 8098, BASE = 'http://127.0.0.1:' + PORT, KEY = 'ui-setup-key-123456';
let fails = 0, passes = 0;
function check(n, c, x) { if (c) { passes++; console.log('  ok   ' + n); } else { fails++; console.log('  FAIL ' + n + (x ? ' -> ' + JSON.stringify(x) : '')); } }
const sleep = (ms) => new Promise(r => setTimeout(r, ms));

(async () => {
  const mock = spawn('php', ['-S', '127.0.0.1:8104', path.join(__dirname, 'mock_etelid.php')], { stdio: 'ignore' });
  const tg = spawn('php', ['-S', '127.0.0.1:8105', path.join(__dirname, 'mock_telegram.php')], { stdio: 'ignore' });
  const mailFile = path.join(path.dirname(dbFile), 'mail.jsonl');
  const srv = spawn('php', ['-S', '127.0.0.1:' + PORT, '-t', root], { env: Object.assign({}, process.env, { TRK_DRIVER: 'sqlite', TRK_SQLITE: dbFile, TRK_SETUP_KEY: KEY,
    TRK_TG_TOKEN: 'test-tg-token-0123456789', TRK_TG_BASE: 'http://127.0.0.1:8105/bot/', TRK_MAIL_FILE: mailFile,
    TRK_ETELID_KEY: 'test-etelid-key-0123456789abcd', TRK_TRACCAR_KEY: 'traccar-ui-key-0123456789abcd', TRK_ETELID_BASE: 'http://127.0.0.1:8104/service/' }), stdio: 'ignore' });
  for (let i = 0; i < 40; i++) { try { await fetch(BASE + '/api/boot.php?action=ping'); break; } catch (e) { await sleep(150); } }
  const browser = await chromium.launch();
  const errors = [];
  try {
    const ctx = await browser.newContext({ viewport: { width: 1440, height: 860 }, serviceWorkers: 'block', deviceScaleFactor: 1 });
    await ctx.route(/tile\.openstreetmap|arcgisonline/, r => r.abort());
    const page = await ctx.newPage();
    page.on('pageerror', e => errors.push('pageerror: ' + e.message + ' ' + String(e.stack).split('\n').slice(0,6).join(' / ')));
    page.on('console', m => { if (m.type() === 'error' && !/Failed to load resource|ERR_FAILED|net::/.test(m.text())) { errors.push('console: ' + m.text()); } });

    console.log('Setup page');
    await page.goto(BASE + '/setup.html');
    await page.fill('#key', KEY); await page.fill('#name', 'Hawassa Admin'); await page.fill('#email', 'admin@hawassa.gov.et'); await page.fill('#pass', 'a-long-password-1');
    await page.click('#go'); await page.waitForSelector('#done:not(.hidden)', { timeout: 5000 });
    check('setup page creates the admin', true);

    console.log('Login');
    await page.goto(BASE + '/index.html');
    await page.waitForSelector('#login:not(.hidden)');
    await page.screenshot({ path: shots + '/01-login.png' });
    await page.fill('#lg-email', 'admin@hawassa.gov.et'); await page.fill('#lg-pass', 'wrong-pass-123');
    await page.click('#lg-btn'); await page.waitForFunction(() => document.getElementById('lg-err').textContent.length > 0);
    check('wrong password shows a message', /not correct/.test(await page.textContent('#lg-err')));
    await page.fill('#lg-pass', 'a-long-password-1'); await page.click('#lg-btn');
    await page.waitForSelector('#app:not(.hidden)');
    check('signed in, app visible', await page.isVisible('#side'));
    check('light theme is the default', (await page.getAttribute('html', 'data-theme')) === 'light');

    console.log('Vehicles and demo');
    await page.click('[data-nav=vehicles]'); await page.waitForSelector('#vh-dstart');
    await page.screenshot({ path: shots + '/02-vehicles-empty.png' });
    await page.click('#vh-dstart'); await page.waitForSelector('#vh-dstop', { timeout: 8000 });
    check('demo fleet started, 12 rows', (await page.$$eval('#vh-tbl tbody tr', r => r.length)) === 12);
    check('demo banner is shown', await page.isVisible('#demo-bar'));

    console.log('Live map');
    await page.click('[data-nav=live]'); await page.waitForSelector('.vrow');
    await sleep(900);
    check('12 vehicles in the list', (await page.$$eval('.vrow', r => r.length)) === 12);
    check('12 markers on the map', (await page.$$eval('.vm', r => r.length)) === 12);
    check('KPI strip shows totals', /12/.test(await page.textContent('#lv-kpis')));
    await page.screenshot({ path: shots + '/03-live.png' });
    await page.click('.vrow >> nth=0'); await page.waitForSelector('#lv-drawer:not(.hidden)'); await page.waitForFunction(() => /km/.test(document.getElementById('lv-drawer').textContent) && !/\.\.\./.test(document.getElementById('lv-drawer').querySelector('.stats4').textContent));
    check('vehicle drawer shows details', /Replay/.test(await page.textContent('#lv-drawer')));
    await sleep(700);
    await page.screenshot({ path: shots + '/04-live-vehicle.png' });
    await page.fill('#lv-q', 'ambulance'); await sleep(200);
    check('search filters the list', (await page.$$eval('.vrow', r => r.length)) === 2);
    await page.fill('#lv-q', '');
    await page.click('#lv-chips [data-f=moving]');
    check('status chip filters', (await page.$$eval('.vrow', r => r.length)) > 0);

    console.log('Alerts');
    await page.click('[data-nav=alerts]'); await page.waitForSelector('.al-row');
    check('alerts listed', (await page.$$eval('.al-row', r => r.length)) >= 3);
    await page.screenshot({ path: shots + '/05-alerts.png' });
    const before = await page.$$eval('.al-row', r => r.length);
    await page.click('[data-ack] >> nth=0'); await sleep(600);
    check('acknowledging removes it from Open', (await page.$$eval('.al-row', r => r.length)) === before - 1);

    console.log('Replay');
    await page.goto(BASE + '/index.html#/replay?id=1'); await page.waitForSelector('#rp-v');
    await page.waitForFunction(() => document.getElementById('rp-v').value !== '', null, { timeout: 5000 });
    await page.waitForSelector('#rp-bar:not(.hidden)', { timeout: 8000 });
    check('replay loaded a route', /km/.test(await page.textContent('#rp-stats')));
    await page.click('#rp-play'); await sleep(900);
    const t1 = await page.textContent('#rp-t'); await sleep(900); const t2 = await page.textContent('#rp-t');
    check('playback moves forward', t1 !== t2, [t1, t2]);
    await page.click('#rp-play');
    await page.screenshot({ path: shots + '/06-replay.png' });

    console.log('Zones');
    await page.click('[data-nav=zones]'); await page.waitForSelector('#zn-c');
    check('demo zones are listed', (await page.$$eval('#zn-panel .card', r => r.length)) === 2);
    await page.click('#zn-c');
    await page.click('#zn-map', { position: { x: 600, y: 300 } });
    await page.fill('#zd-name', 'UI test zone'); await page.click('#zd-save');
    await page.waitForFunction(() => document.querySelectorAll('#zn-panel .card').length === 3, null, { timeout: 5000 });
    check('a new circle zone can be drawn and saved', true);
    await page.screenshot({ path: shots + '/07-zones.png' });

    console.log('Reports');
    await page.click('[data-nav=reports]'); await page.waitForSelector('#rp-tbl table', { timeout: 10000 });
    check('report table has 12 rows', (await page.$$eval('#rp-tbl tbody tr', r => r.length)) === 12);
    const dl = page.waitForEvent('download');
    await page.click('#rp-csv'); const d = await dl;
    const csvText = fs.readFileSync(await d.path(), 'utf8');
    check('CSV downloads with 13 lines', csvText.trim().split(/\r?\n/).length === 13, csvText.split('\n').length);
    await page.screenshot({ path: shots + '/08-reports.png' });

    console.log('Profiles');
    await page.click('[data-nav=drivers]'); await page.waitForSelector('#dl-tbl table');
    check('drivers list has 12 rows', (await page.$$eval('#dl-tbl tbody tr', r => r.length)) === 12);
    await page.waitForSelector('#dl-due .attn');
    check('papers that need attention are listed', (await page.textContent('#dl-due')).indexOf('Expired') >= 0);
    await page.waitForFunction(() => document.querySelectorAll('#dl-tbl td[data-sc]').length === 12);
    check('drivers list has a Score column', /Score/.test(await page.textContent('#dl-tbl thead')));
    await page.screenshot({ path: shots + '/08b-drivers.png' });
    await page.fill('#dl-q', 'meron');
    check('driver search filters the list', (await page.$$eval('#dl-tbl tbody tr', r => r.length)) === 1);
    await page.click('#dl-tbl tbody tr'); await page.waitForSelector('.prof-head h1');
    check('driver profile opens with name and licence', /Meron Haile/.test(await page.textContent('.prof-head h1')) && (await page.textContent('.prof-grid')).indexOf('HW-') >= 0);
    check('driver profile shows the vehicle and 7-day stats', (await page.textContent('.prof-grid')).indexOf('Last 7 days') >= 0 && (await page.$$('a[href^="#/vehicle?id="]')).length >= 1);
    await page.waitForSelector('#care-score .ring');
    check('driver profile shows the driving score', (await page.textContent('#care-score')).indexOf('Driving score') >= 0);
    await page.screenshot({ path: shots + '/08c-driver-profile.png' });
    await page.click('.prof-head a[href^="#/vehicle?id="]');
    await page.waitForFunction(() => /DEMO-/.test((document.querySelector('.prof-head h1') || {}).textContent || ''));   // wait for the NEW page, not the old one
    check('vehicle profile opens from the driver', /DEMO-/.test(await page.textContent('.prof-head h1')) && (await page.$$('.doc-row')).length >= 3);
    await page.screenshot({ path: shots + '/08d-vehicle-profile.png' });
    // Phase 4: score, trips and service reminders on the vehicle profile
    await page.waitForSelector('#care-score .card, #care-score .ring');
    check('vehicle profile shows the driving score card', (await page.textContent('#care-score')).indexOf('Driving score') >= 0);
    check('vehicle profile shows the trips card', (await page.textContent('#care-trips')).indexOf('Trips') >= 0);
    await page.waitForSelector('#mt-add');
    await page.click('#mt-add'); await page.fill('#mf-t', 'Oil change'); await page.fill('#mf-km', '5000'); await page.fill('#mf-d', '180'); await page.click('#mf-save');
    await page.waitForFunction(() => (document.querySelector('#care-maint') || {}).textContent.indexOf('Oil change') >= 0, null, { timeout: 5000 });
    check('a service reminder is added', true);
    await page.click('[data-md]'); await page.click('#cf-ok');
    await page.waitForFunction(() => document.querySelectorAll('#care-maint .doc-row').length === 1);
    check('a service reminder can be marked done', (await page.textContent('#care-maint')).indexOf('Oil change') >= 0);
    await page.click('#mt-odo'); await page.fill('#od-km', '12345'); await page.click('#od-save');
    await page.waitForFunction(() => (document.querySelector('#care-maint') || {}).textContent.indexOf('12,345') >= 0, null, { timeout: 5000 });
    check('the odometer can be set', true);
    await page.click('#care-score #sc-days button[data-d="30"]');
    await page.waitForFunction(() => /30 days/.test((document.querySelector('#care-score') || {}).textContent || ''));
    check('score can switch to 30 days', true);
    await page.screenshot({ path: shots + '/08e-vehicle-care.png', fullPage: true });
    await page.click('#dc-add'); await page.selectOption('#df-type', 'road_tax');
    await page.fill('#df-no', 'RT-77'); await page.fill('#df-ex', '2031-01-15'); await page.click('#df-save');
    await page.waitForFunction(() => document.body.textContent.indexOf('RT-77') >= 0, null, { timeout: 5000 });
    check('a new paper is added to the vehicle', true);
    await page.click('#vp-edit'); await page.fill('#ve-vin', 'testvin123'); await page.click('#ve-save');
    await page.waitForFunction(() => document.body.textContent.indexOf('TESTVIN123') >= 0, null, { timeout: 5000 });
    check('vehicle details can be edited', true);
    // Phase 5: sensors card and tracker ID
    check('vehicle profile has a sensors card', (await page.textContent('#care-sens')).indexOf('Sensors') >= 0);
    await page.click('#vp-edit'); await page.fill('#ve-imei', '358000000000042'); await page.fill('#ve-tmax', '8'); await page.click('#ve-save');
    await page.waitForFunction(() => document.body.textContent.indexOf('TESTVIN123') >= 0 && !document.querySelector('#modal'), null, { timeout: 5000 });
    await page.click('#vp-edit');
    check('tracker ID and temperature limit are kept', (await page.inputValue('#ve-imei')) === '358000000000042' && (await page.inputValue('#ve-tmax')) === '8');
    await page.click('[data-c2], [data-close2]');
    await page.screenshot({ path: shots + '/08f-vehicle-sensors.png', fullPage: true });
    await page.click('[data-nav=live]'); await page.waitForSelector('.vrow, .veh-row, #lv-list *', { timeout: 5000 });

    console.log('Team, audit, add vehicle');
    await page.click('[data-nav=vehicles]'); await page.waitForSelector('#vh-tc');
    await page.click('#vh-tc'); await page.waitForSelector('#modal .steps');
    check('other tracker brands help shows the link is on and the address', /Link is ON/.test(await page.textContent('#modal')) && (await page.inputValue('#modal input[readonly]')).indexOf('/api/traccar.php?key=YOUR_TRK_TRACCAR_KEY') > 0);
    await page.click('#modal [data-c2]');

    await page.click('[data-nav=team]'); await page.waitForSelector('#tm-tbl table');
    await page.screenshot({ path: shots + '/09-team.png' });
    await page.click('[data-nav=audit]'); await page.waitForSelector('#au-tbl table');
    check('audit log has rows', (await page.$$eval('#au-tbl tbody tr', r => r.length)) > 3);
    await page.click('[data-nav=vehicles]'); await page.waitForSelector('#vh-add');
    await page.click('#vh-add'); await page.fill('#vf-plate', 'et-4455'); await page.fill('#vf-label', 'Test pickup');
    await page.click('#vf-save'); await page.waitForSelector('.keybox');
    const keys = await page.$$eval('.keybox span', s => s.map(x => x.textContent));
    check('new vehicle shows tracker code and one-time key', /^TRK-\d{5}$/.test(keys[0]) && /^[a-f0-9]{24}$/.test(keys[1]), keys);
    await page.screenshot({ path: shots + '/10-vehicle-key.png' });
    await page.click('[data-close2]');

    console.log('Dark theme, Amharic, mobile');
    await page.click('#btn-theme'); await page.click('[data-nav=live]'); await page.waitForSelector('.vrow'); await sleep(600);
    check('dark theme switches', (await page.getAttribute('html', 'data-theme')) === 'dark');
    await page.screenshot({ path: shots + '/11-live-dark.png' });
    await page.click('#btn-theme');
    await page.setViewportSize({ width: 390, height: 780 }); await sleep(500);
    await page.screenshot({ path: shots + '/12-mobile-live.png' });
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 2);
    check('no sideways scroll on a phone', !overflow);
    await page.setViewportSize({ width: 1440, height: 860 });
    await page.evaluate(() => localStorage.setItem('trk_lang', 'am')); await page.reload(); await page.waitForSelector('.nav-i'); await sleep(500);
    check('Amharic menu shows', /ቀጥታ ካርታ/.test(await page.textContent('#side')));
    await page.screenshot({ path: shots + '/13-amharic.png' });
    await page.evaluate(() => localStorage.setItem('trk_lang', 'en')); await page.reload(); await page.waitForSelector('.nav-i');

    console.log('Sign out');
    await page.click('#nav-out'); await page.waitForSelector('#login:not(.hidden)');
    check('sign out returns to login', true);
    await page.goto(BASE + '/index.html'); await page.waitForSelector('#login:not(.hidden)');
    check('no session after sign out and reload', true);

    console.log('Sign in with EtelID');
    const adm = await (await fetch(BASE + '/api/boot.php?action=login', { method: 'POST', body: JSON.stringify({ email: 'admin@hawassa.gov.et', password: 'a-long-password-1' }) })).json();
    const post = (a, d) => fetch(BASE + '/api/boot.php?action=' + a, { method: 'POST', headers: { 'X-Track-Token': adm.data.token }, body: JSON.stringify(d) }).then(r => r.json());
    await post('user_save', { name: 'Abel Tesfaye', etel_id: 'ET-100', role: 'officer', agency_id: 0 });
    await post('user_save', { name: 'Beza Lemma', etel_id: 'ET-200', role: 'viewer', agency_id: 0 });
    await page.goto(BASE + '/index.html'); await page.waitForSelector('#login:not(.hidden)');
    await page.waitForSelector('#lg-mode:not(.hidden)');
    check('EtelID button shows when the server has it', /EtelID/.test(await page.textContent('#lg-mode')));
    await page.click('#lg-mode');
    check('the field changes to EtelID, phone or FIN', /EtelID, phone/.test(await page.textContent('#lg-id-label')) && (await page.getAttribute('#lg-email', 'type')) === 'text');
    await page.screenshot({ path: shots + '/14-login-etelid.png' });
    await page.fill('#lg-email', 'ET-100'); await page.fill('#lg-pass', 'bad-password-1'); await page.click('#lg-btn');
    await page.waitForFunction(() => document.getElementById('lg-err').textContent.length > 0);
    check('wrong EtelID password shows one clear message', /EtelID or password is not correct/.test(await page.textContent('#lg-err')));
    await page.fill('#lg-pass', 'good-pass-123'); await page.click('#lg-btn');
    await page.waitForSelector('#app:not(.hidden)', { timeout: 8000 });
    check('EtelID sign-in opens the app as the linked person', /Abel Tesfaye/.test(await page.textContent('#me-name')) && /officer/.test(await page.textContent('#me-role')));
    await page.screenshot({ path: shots + '/15-etelid-in.png' });
    await page.click('#nav-out'); await page.waitForSelector('#login:not(.hidden)');
    await page.waitForSelector('#lg-mode:not(.hidden)');
    check('the page remembers EtelID mode', /EtelID, phone/.test(await page.textContent('#lg-id-label')));
    await page.fill('#lg-email', 'ET-200'); await page.fill('#lg-pass', 'good-pass-123'); await page.click('#lg-btn');
    await page.waitForSelector('#lg-code-box:not(.hidden)', { timeout: 5000 });
    check('two-step: the code box appears', true);
    await page.fill('#lg-code', '123456'); await page.click('#lg-btn');
    await page.waitForSelector('#app:not(.hidden)', { timeout: 8000 });
    check('two-step: the right code signs in', /Beza Lemma/.test(await page.textContent('#me-name')));

    console.log('Notifications and PDF');
    await page.goto(BASE + '/index.html#/notify');
    await page.waitForSelector('#nt-save');
    check('a person without an email cannot switch email on', await page.isDisabled('#nt-mail'));
    check('the page says why', /no email address/.test(await page.textContent('#nt-body')));
    await page.click('#nav-out'); await page.waitForSelector('#login:not(.hidden)');
    await page.waitForSelector('#lg-mode:not(.hidden)'); await page.click('#lg-mode');
    await page.fill('#lg-email', 'admin@hawassa.gov.et'); await page.fill('#lg-pass', 'a-long-password-1'); await page.click('#lg-btn');
    await page.waitForSelector('#app:not(.hidden)', { timeout: 8000 });
    await fetch('http://127.0.0.1:8105/_reset');
    await page.goto(BASE + '/index.html#/notify');
    await page.waitForSelector('#nt-link');
    check('Notifications is in the menu', /Notifications/.test(await page.textContent('nav, #nav, .nav') || ''));
    await page.screenshot({ path: shots + '/16-notify.png' });
    await page.click('#nt-link');
    await page.waitForSelector('#nt-chk');
    const code = (await page.textContent('#nt-body b[style]')).trim();
    check('a connect code is shown', /^[A-F0-9]{8}$/.test(code), code);
    await page.screenshot({ path: shots + '/17-notify-code.png' });
    await page.click('#nt-chk'); await page.waitForFunction(() => /did not see/.test(document.getElementById('nt-err').textContent));
    check('before the message is sent it says so, kindly', true);
    await fetch('http://127.0.0.1:8105/_push?chat=4242&text=' + code);
    await page.click('#nt-chk'); await page.waitForSelector('#nt-unlink');
    check('Telegram shows connected', /Connected/.test(await page.textContent('#nt-body')));
    await page.check('#nt-mail');
    await page.click('#nt-test');
    await page.waitForFunction(() => /Test sent/.test(document.getElementById('nt-msg').textContent), null, { timeout: 8000 });
    check('test message: sent', true);
    await page.waitForSelector('#nt-body table.tbl');
    check('the list shows the messages as sent', (await page.$$eval('#nt-body table.tbl .pill', els => els.filter(e => e.textContent === 'sent').length)) >= 2);
    await page.screenshot({ path: shots + '/18-notify-done.png' });
    const [dl3] = await Promise.all([page.waitForEvent('download', { timeout: 8000 }), page.click('#nt-pdf')]);
    check('PDF downloads from Notifications', /\.pdf$/.test(dl3.suggestedFilename()), dl3.suggestedFilename());
    await page.goto(BASE + '/index.html#/reports'); await page.waitForSelector('#rp-pdf');
    const [dl2] = await Promise.all([page.waitForEvent('download', { timeout: 8000 }), page.click('#rp-pdf')]);
    check('PDF downloads from Reports', /\.pdf$/.test(dl2.suggestedFilename()), dl2.suggestedFilename());
    check('no page errors', errors.length === 0, errors);
  } catch (e) { fails++; console.log('ERROR ' + e.stack); if (errors.length) { console.log(errors); } }
  await browser.close(); srv.kill(); mock.kill(); tg.kill();
  console.log('\n' + passes + ' passed, ' + fails + ' failed. Screenshots: ' + shots);
  process.exit(fails ? 1 : 0);
})();
