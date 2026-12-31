// Admin > ETEL app > Native Driver. Needs Playwright (node). No database: the API is a mock. Names and numbers are samples.
//   (cd <repo root> && python3 -m http.server 8098 &)   then   node delivery/tests/ui_admin_etel_driver.js
const { chromium } = require('playwright');
const HOST = process.env.ETEL_HOST || 'http://127.0.0.1:8098'; const SHOTS = process.env.ETEL_SHOTS || '/tmp';
let pass = 0; const fails = []; const t = (n, c, x) => { if (c) pass++; else fails.push(n + (x ? ' -> ' + x : '')); };
const D = (o) => Object.assign({ user_id: 7, name: 'Sample <b>Driver</b>', test: true, trips: 6, km: 41.2, gap_km: 0.4, points: 2210, late_points: 96, alerts: 14, app_alerts: 14, opened: 9, no_answer: 2, holes: 5, hole_km: 1, put_back: 11, phone_got: 2305, phone_kept: 2290, phone_older: 14, phone_used: 2221 }, o);
const NONE = { gap_km: null, points: null, late_points: null, alerts: null, app_alerts: null, opened: null, no_answer: null, holes: null, hole_km: null, put_back: null, phone_got: null, phone_kept: null, phone_older: null, phone_used: null };
const WEEK = { counting_since: '2026-12-31', late_seconds: 60, hole_seconds: 15, weeks: [
  { week: '2027-01-04', drivers: [D(), D({ user_id: 8, name: 'Other Driver', test: false, trips: 3, km: 0, gap_km: 0, points: 0 })] },
  { week: '2026-12-28', drivers: [D({ trips: 5, km: 32.6, gap_km: 2.1, points: 0, late_points: 0, app_alerts: 0, opened: 0 })] },
  { week: '2026-12-21', drivers: [D(Object.assign({ trips: 4, km: 24.1 }, NONE))] }, { week: '2026-12-14', drivers: [] },
  { week: '2026-12-07', drivers: [D(Object.assign({ trips: 1, km: 4.8 }, NONE))] }] };
(async () => {
  const b = await chromium.launch();
  for (const mode of [{ n: 'desktop-light', w: 1360, h: 900, th: 'light' }, { n: '390-light', w: 390, h: 844, th: 'light' }, { n: '360-dark', w: 360, h: 800, th: 'dark' }]) {
    const ctx = await b.newContext({ viewport: { width: mode.w, height: mode.h }, serviceWorkers: 'block', deviceScaleFactor: 2 });
    await ctx.addInitScript(th => { window.ETEL_CAPS = ['*']; try { localStorage.setItem('etel_token', 't'); localStorage.setItem('etel_user', JSON.stringify({ id: 1, name: 'Owner', role: 'admin', phone: '0900000000' })); localStorage.setItem('theme', th); } catch (e) {} }, mode.th);
    const p = await ctx.newPage(); const errs = []; const saves = []; let weekReads = 0;
    const phone = (o) => Object.assign({ user_id: 7, name: 'Sample <b>Driver</b>', chosen: true, screen: 'native', screen_ago_s: 90, seen_ago_s: 40, seen_at: '2026-12-31 14:00:00', apk: 22, code_date: '2026-12-31', alerts: true, waiting: 0, pos_ago_s: 45 }, o);
    const st = { mode: 'off', app_gps_mode: 'off', min_version_code: 0, drivers: [], phones: [phone(), phone({ user_id: 8, name: 'Second Driver', chosen: false, screen: 'web', apk: 21, alerts: false, waiting: 37, pos_ago_s: 7500, seen_ago_s: 7400 }), phone({ user_id: 9, name: 'Silent Driver', screen: null, screen_ago_s: null, seen_ago_s: null, seen_at: null, apk: null, code_date: null, alerts: null, waiting: null, pos_ago_s: null })] };
    p.on('pageerror', e => { if (!/admin-home\.js/.test(e.stack || '')) errs.push(e.message); });
    await p.route('**/api/boot.php**', r => {
      let d = {}; try { d = JSON.parse(r.request().postData() || '{}'); } catch (e) {} const a = d.action; let data = {}; let success = true; let message = '';
      if (a === 'admin_get_my_capabilities') data = { capabilities: ['*'], role: 'admin' };
      else if (a === 'admin_hub_apps_get') data = { apps: [{ key: 'ride', title: 'ETEL Ride', group: 'Mobility', default_mode: 'on', mode: 'on', needs_url: 0, kind: 'app', url: '', default_url: '' }], host: 'ethelmarket.com' };
      else if (a === 'admin_native_driver_get') data = st;
      else if (a === 'admin_driver_week_report') { data = WEEK; weekReads++; }
      else if (a === 'admin_native_driver_save') {
        saves.push(d);
        if (d.add_phone === '0999999999') { success = false; message = 'No driver has this phone number.'; }
        else {
          if (d.app_gps_mode) st.app_gps_mode = d.app_gps_mode; if (d.mode) st.mode = d.mode; if (d.min_version_code !== undefined) st.min_version_code = Number(d.min_version_code);
          if (d.add_phone) st.drivers = [{ user_id: 7, name: 'Sample <b>Driver</b>', phone: '0900000007' }];
          if (d.remove_id) st.drivers = [];
          data = st;
        }
      }
      r.fulfill({ contentType: 'application/json', body: JSON.stringify(success ? { success: true, data } : { success: false, message }) });
    });
    await p.goto(HOST + '/delivery/admin.html', { waitUntil: 'load' }); await p.waitForTimeout(1500);
    await p.evaluate(() => { const n = document.querySelector('.nav-item[data-page="etelapp"]'); if (n) n.classList.remove('etel-cap-hidden'); switchPage('etelapp', n); }); await p.waitForTimeout(1200);
    await p.click('[data-ha-tab="driver"]'); await p.waitForTimeout(900);
    let txt = await p.innerText('#panel-etelapp');
    t(mode.n + ': off at the start, and it says no phone opens it yet', (await p.getAttribute('[data-hd-mode=off]', 'aria-checked')) === 'true' && /Not set yet/.test(txt));
    const ph = await p.$$eval('.hp-drv', els => els.map(e => e.innerText.replace(/\s+/g, ' ')));
    t(mode.n + ': each driver and the phone: which Driver, app, position, alerts, points waiting', ph.length === 3 && /Native Driver/.test(ph[0]) && /APK 22/.test(ph[0]) && /Alerts yes/i.test(ph[0]) && /0 points waiting/i.test(ph[0]) && /just now|1 min ago/.test(ph[0]) && /Web Driver/.test(ph[1]) && /APK 21/.test(ph[1]) && /Alerts no/i.test(ph[1]) && /37 points waiting/.test(ph[1]) && /2 h ago/.test(ph[1]), JSON.stringify(ph));
    t(mode.n + ': a silent driver says so, no made up numbers', /No report yet/.test(ph[2] || '') && !/APK|NaN|null|undefined|Alerts/.test(ph[2] || ''), ph[2]);
    await p.setViewportSize({ width: mode.w, height: 2200 }); await p.mouse.move(1, 1); await p.waitForTimeout(1500);
    await p.locator('.hd-card:has(.hp-drv)').screenshot({ path: SHOTS + '/n5-admin-' + mode.n + '.png' });
    await p.setViewportSize({ width: mode.w, height: mode.h });
    await p.click('[data-hd-mode=chosen]'); await p.waitForTimeout(500);
    t(mode.n + ': Chosen drivers is saved', saves.length === 1 && saves[0].mode === 'chosen' && (await p.getAttribute('[data-hd-mode=chosen]', 'aria-checked')) === 'true');
    await p.fill('[data-hd-code]', '42'); await p.click('[data-hd-save-code]'); await p.waitForTimeout(500);
    t(mode.n + ': the APK number is saved', String((saves[1] || {}).min_version_code) === '42');
    await p.fill('[data-hd-phone]', '0999999999'); await p.click('[data-hd-add]'); await p.waitForTimeout(500);
    t(mode.n + ': a refusal keeps the typed number', (await p.inputValue('[data-hd-phone]')) === '0999999999');
    const wr = weekReads; await p.fill('[data-hd-phone]', '0900000007'); await p.click('[data-hd-add]'); await p.waitForTimeout(500);
    t(mode.n + ': the test week card is read again after a driver is added', weekReads === wr + 1, weekReads - wr);
    txt = await p.innerText('#panel-etelapp');
    t(mode.n + ': the driver is listed, the name is shown as text', /Sample <b>Driver<\/b>/.test(txt) && /Chosen drivers \(1\)/i.test(txt), txt);
    const n = saves.length; await p.click('[data-hd-mode=all]'); await p.waitForTimeout(500);
    t(mode.n + ': All drivers asks first', saves.length === n);
    await p.getByRole('button', { name: 'Open for all' }).last().click(); await p.waitForTimeout(600);
    t(mode.n + ': then it is saved', saves.length === n + 1 && saves[n].mode === 'all');
    await p.click('[data-hd-mode=chosen]'); await p.waitForTimeout(500);
    t(mode.n + ': App GPS is off at the start', (await p.getAttribute('[data-hd-gps=off]', 'aria-checked')) === 'true');
    const g = saves.length; await p.click('[data-hd-gps=all]'); await p.waitForTimeout(400); t(mode.n + ': App GPS for all asks first', saves.length === g); await p.keyboard.press('Escape'); await p.waitForTimeout(400);
    await p.click('[data-hd-gps=chosen]'); await p.waitForTimeout(500);
    t(mode.n + ': App GPS is saved alone, the native Driver switch does not move', saves.length === g + 1 && saves[g].app_gps_mode === 'chosen' && saves[g].mode === undefined && (await p.getAttribute('[data-hd-gps=chosen]', 'aria-checked')) === 'true' && (await p.getAttribute('[data-hd-mode=chosen]', 'aria-checked')) === 'true');
    const overflow = await p.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth); t(mode.n + ': no sideways page scroll', overflow <= 1, String(overflow));
    await p.waitForTimeout(2500); await p.screenshot({ path: SHOTS + '/n1c-admin-' + mode.n + '.png' });
    let w = await p.innerText('.hd-card:has(.hw-week)');
    t(mode.n + ': the test week shows the chosen driver by week, newest first', /This week, 4 Jan to 10 Jan/i.test(w) && /Last week, 28 Dec to 3 Jan/i.test(w) && !/Other Driver/.test(w) && /Sample <b>Driver<\/b>/.test(w), w.slice(0, 400));
    const cells = await p.$$eval('.hw-week', els => els.map(e => [...e.querySelectorAll('dd')].map(d => d.textContent)));
    t(mode.n + ': the numbers, with the share joined by a straight line', cells[0].join('|') === '6|41.2|0.4 (1.0%)|2210|96|5|1.0|11|2305|2221|14|14|14|9|2', cells[0].join('|'));
    t(mode.n + ': a week that was not counted shows a dash, not 0', cells[2].join('|') === '4|24.1|-|-|-|-|-|-|-|-|-|-', cells[2].join('|'));
    await p.setViewportSize({ width: mode.w, height: 2600 }); await p.mouse.move(1, 1); await p.waitForTimeout(1800);
    await p.locator('.hd-card:has(.hw-week)').screenshot({ path: SHOTS + '/n1d-admin-' + mode.n + '.png' });
    await p.setViewportSize({ width: mode.w, height: mode.h });
    await p.click('[data-hw-all="1"]'); await p.waitForTimeout(200); w = await p.innerText('.hd-card:has(.hw-week)');
    t(mode.n + ': All drivers shows the others too, also with 0 km', /Other Driver/.test(w) && !/NaN|Infinity/.test(w));
    await p.click('[data-hw-more]'); await p.waitForTimeout(200); t(mode.n + ': older weeks open', (await p.$$('.hw-week')).length === 5);
    await p.click('[data-hd-remove="7"]'); await p.waitForTimeout(500);
    t(mode.n + ': the driver can be removed', /Chosen drivers \(0\)/i.test(await p.innerText('#panel-etelapp')));
    const bad = errs.filter(e => !/favicon|manifest|Failed to load resource|Google Maps/.test(e)); t(mode.n + ': no JS errors', bad.length === 0, bad.join(' | '));
    await ctx.close();
  }
  await b.close(); console.log('PASSED: ' + pass + ' FAILED: ' + fails.length); fails.forEach(f => console.log(' - ' + f)); process.exit(fails.length ? 1 : 0);
})();
