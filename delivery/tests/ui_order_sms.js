// Admin > Settings > Devices & alerts > "Order messages by SMS" (js/admin-order-sms.js) and the customer's "Order updates by SMS" switch (js/customer-sms-switch.js).
// Real admin.html and customer.html, mocked API. By hand, not in CI.   node delivery/tests/ui_order_sms.js   (needs Playwright)
const { chromium } = require('playwright'); const http = require('http'); const fs = require('fs'); const path = require('path');
let pass = 0; const fails = []; const t = (n, c, x) => { if (c) pass++; else fails.push(n + (x ? ' -> ' + x : '')); };
const ROOT = path.join(__dirname, '..', '..');
const MIME = { '.html': 'text/html', '.js': 'application/javascript', '.css': 'text/css', '.json': 'application/json', '.png': 'image/png', '.svg': 'image/svg+xml', '.webp': 'image/webp' };
const srv = http.createServer((q, r) => { let p = path.join(ROOT, decodeURIComponent(q.url.split('?')[0])); if (!p.startsWith(ROOT) || !fs.existsSync(p) || fs.statSync(p).isDirectory()) { r.statusCode = 404; return r.end(); } r.setHeader('Content-Type', MIME[path.extname(p)] || 'application/octet-stream'); fs.createReadStream(p).pipe(r); });
const ALL = { preparing: 'The shop is preparing the order', courier_assigned: 'A courier is on the way to the shop', on_the_way: 'The order is on the way', delivered: 'The order was delivered', cancelled: 'The order was cancelled' };
(async () => {
  await new Promise(r => srv.listen(0, r)); const HOST = 'http://127.0.0.1:' + srv.address().port; const b = await chromium.launch();
  const ORDER = { p: 'osms', box: 'order-sms-box', get: 'admin_get_order_sms', save: 'admin_save_order_sms', name: 'order', events: ALL, def: ['on_the_way', 'delivered', 'cancelled'], tick: 'preparing', untick: 'cancelled', expect: 'preparing,on_the_way,delivered' };
  const RIDE = { p: 'rsms', box: 'ride-sms-box', get: 'admin_get_ride_sms', save: 'admin_save_ride_sms', name: 'ride', events: { accepted: 'A driver accepted the ride', started: 'The trip started', finished: 'The trip is complete', cancelled: 'The driver cancelled the ride' }, def: ['accepted', 'cancelled'], tick: 'finished', untick: 'cancelled', expect: 'accepted,finished' };
  for (const mode of [{ n: 'desktop', w: 1300, h: 900, th: 'dark' }, { n: 'phone', w: 390, h: 844, th: 'light' }]) {
    const n = mode.n; const ST = { osms: { on: false, events: ORDER.def.slice(), cap: 10 }, rsms: { on: false, events: RIDE.def.slice(), cap: 10 } }; let PROVIDER = 'smsethiopia'; const calls = []; let FAIL = false;
    const payload = (B) => Object.assign({}, ST[B.p], { all_events: B.events, provider: PROVIDER, sent_7d: 12, failed_7d: 1 });
    const ctx = await b.newContext({ viewport: { width: mode.w, height: mode.h }, serviceWorkers: 'block', colorScheme: mode.th });
    await ctx.addInitScript(() => { window.ETEL_CAPS = ['*']; try { localStorage.setItem('etel_token', 't'); localStorage.setItem('etel_user', JSON.stringify({ id: 1, name: 'Owner', role: 'admin' })); } catch (e) {} });
    const p = await ctx.newPage(); const errs = [];
    p.on('pageerror', e => { if (!/admin-home\.js/.test(e.stack || '')) errs.push(e.message); });
    await p.route('**/api/boot.php**', r => { let d = {}; try { d = JSON.parse(r.request().postData() || '{}'); } catch (e) {} const a = d.action; let data = {}, ok = true, msg = '';
      const B = [ORDER, RIDE].find(x => x.get === a || x.save === a);
      if (a === 'admin_get_my_capabilities') data = { capabilities: ['*'], role: 'admin' };
      else if (B && a === B.get) data = payload(B);
      else if (B && a === B.save) { calls.push(Object.assign({ box: B.p }, d)); if (FAIL) { ok = false; msg = 'You are not allowed to change this.'; } else { ST[B.p] = { on: !!Number(d.on), events: d.events, cap: Math.max(1, Math.min(50, Number(d.cap))) }; data = payload(B); } }
      else if (a === 'admin_live_ops') data = { now: {}, speed: {} };
      r.fulfill({ contentType: 'application/json', body: JSON.stringify(ok ? { success: true, data } : { success: false, message: msg }) }); });
    await p.goto(HOST + '/delivery/admin.html', { waitUntil: 'load' }); await p.waitForTimeout(2300);
    await p.evaluate(() => { const nv = document.querySelector('.nav-item[data-page="settings"]'); switchPage('settings', nv); }); await p.waitForTimeout(600);
    await p.evaluate(() => { const b = document.querySelector('[data-seg="sxtab"][data-val="devices"]'); if (b) b.click(); }); await p.waitForTimeout(900);
    for (const B of [ORDER, RIDE]) {
      const q = B.p, nn = n + ' ' + B.name + ': ', BOX = '#' + B.box;
      t(nn + 'the box is inside Settings > Devices & alerts and shows', await p.evaluate((bx) => { const g = document.querySelector(bx); if (!g || !g.closest('[data-grp="devices"]')) return false; const r = g.getBoundingClientRect(); return r.width > 0 && r.height > 0; }, BOX));
      await p.locator(BOX).scrollIntoViewIfNeeded(); await p.waitForTimeout(500);
      const T = await p.innerText(BOX);
      t(nn + 'it says it is OFF until turned on, and costs SMS credit', /OFF until you turn it on/.test(T) && /costs SMS credit/.test(T));
      t(nn + 'the switch is off, the events are listed and the defaults are ticked', !(await p.isChecked('#' + q + '-on')) && (await p.locator('#' + q + '-events input').count()) === Object.keys(B.events).length && (await p.locator('#' + q + '-events input:checked').count()) === B.def.length);
      t(nn + 'the cap is 10 and the status line names SMS Ethiopia and the 7-day counts', (await p.inputValue('#' + q + '-cap')) === '10' && /Off\./.test(await p.innerText('#' + q + '-msg')) && /SMS Ethiopia/.test(await p.innerText('#' + q + '-msg')) && /12 sent, 1 failed/.test(await p.innerText('#' + q + '-msg')));
      t(nn + 'the cost note explains English 160 and Amharic 70 letters', /160 letters/.test(T) && /70 letters/.test(T) && /draft/.test(T));
      await p.check('#' + q + '-on'); await p.check('#' + q + '-events input[value="' + B.tick + '"]'); await p.uncheck('#' + q + '-events input[value="' + B.untick + '"]'); await p.fill('#' + q + '-cap', '5');
      const before = calls.length; await p.click('#' + q + '-save'); await p.waitForTimeout(500);
      t(nn + 'Save sends on=1, the ticked events and the cap to ITS OWN action', calls.length === before + 1 && calls[before].box === q && String(calls[before].on) === '1' && calls[before].events.join() === B.expect && String(calls[before].cap) === '5', JSON.stringify(calls[before]));
      t(nn + 'after saving it says Saved and On, and shows what the server kept', /Saved\./.test(await p.innerText('#' + q + '-msg')) && /On\./.test(await p.innerText('#' + q + '-msg')) && (await p.isChecked('#' + q + '-on')) && (await p.inputValue('#' + q + '-cap')) === '5');
      PROVIDER = ''; await p.click('#' + q + '-save'); await p.waitForTimeout(500);
      t(nn + 'with no SMS service set up it says nothing can be sent (in red)', /No SMS service is set up/.test(await p.innerText('#' + q + '-msg')) && await p.evaluate((id) => document.getElementById(id).style.color !== '', q + '-msg'));
      PROVIDER = 'smsethiopia'; FAIL = true; await p.click('#' + q + '-save'); await p.waitForTimeout(500); FAIL = false;
      t(nn + 'a refusal from the server is shown in words', /not allowed to change this/.test(await p.innerText('#' + q + '-msg')));
      const small = await p.evaluate((bx) => { const bad = []; document.querySelectorAll(bx + ' button, ' + bx + ' input[type=number]').forEach(e => { const r = e.getBoundingClientRect(); if (r.width && r.height < 36) bad.push((e.id || e.tagName) + ' ' + Math.round(r.height)); }); return bad; }, BOX);
      t(nn + 'buttons and fields are big enough to tap', small.length === 0, JSON.stringify(small));
      if (process.env.SHOTS) await p.locator(BOX).screenshot({ path: path.join(process.env.SHOTS, B.name + '-admin-' + n + '.png') }).catch(() => {});
    }
    t(n + ': the two boxes do not share settings (saving rides did not change orders)', ST.osms.events.join() === ORDER.expect && ST.rsms.events.join() === RIDE.expect);
    t(n + ': no sideways scroll, no script error', await p.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth + 1) && errs.length === 0, JSON.stringify(errs));
    await ctx.close();
  }
  /* customer settings: the SMS switch */
  for (const mode of [{ n: 'phone', w: 390, h: 844 }]) {
    const calls = []; let SETTINGS = { notif_order_updates: true, notif_promotions: true, language: 'en' };
    const ctx = await b.newContext({ viewport: { width: mode.w, height: mode.h }, serviceWorkers: 'block' });
    await ctx.addInitScript(() => { try { localStorage.setItem('etel_token', 't'); localStorage.setItem('etel_user', JSON.stringify({ id: 5, name: 'Test', role: 'customer' })); } catch (e) {} });
    const p = await ctx.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message));
    await p.route('**/api/boot.php**', r => { let d = {}; try { d = JSON.parse(r.request().postData() || '{}'); } catch (e) {} const a = d.action; let data = {};
      if (a === 'customer_get_settings') data = SETTINGS; else if (a === 'customer_update_settings') { calls.push(d); SETTINGS = Object.assign({}, SETTINGS, d); data = SETTINGS; }
      r.fulfill({ contentType: 'application/json', body: JSON.stringify({ success: true, data }) }); });
    await p.goto(HOST + '/delivery/customer.html', { waitUntil: 'load' }); await p.waitForTimeout(1800);
    await p.evaluate(() => loadSettingsView()).catch(() => {}); await p.waitForTimeout(900);
    const has = await p.locator('#set-notif-sms').count(); if (process.env.DBG) console.log('DBG', await p.evaluate(() => [document.querySelectorAll('#set-notif-orders').length, !!(document.getElementById('set-notif-orders') || {}).checked]));
    t('customer: the "Order updates by SMS" switch is there, on by default', has === 1 && await p.isChecked('#set-notif-sms', { timeout: 2000 }) && /Order updates by SMS/.test(await p.evaluate(() => document.getElementById('settings-content').textContent)));
    t('customer: the old "Order updates" switch is still there and unchanged (its own saved value)', (await p.locator('#set-notif-orders').count()) === 1 && (await p.locator('#set-notif-orders').getAttribute('data-args-change')).indexOf('notif_order_updates') >= 0);
    if (has) { await p.evaluate(() => { const c = document.getElementById('set-notif-sms'); c.checked = false; c.dispatchEvent(new Event('change', { bubbles: true })); }); await p.waitForTimeout(500); }
    t('customer: switching it off saves notif_order_sms = false and nothing else', calls.length >= 1 && calls[calls.length - 1].action === 'customer_update_settings' && calls[calls.length - 1].notif_order_sms === false && !('notif_order_updates' in calls[calls.length - 1]), JSON.stringify(calls));
    if (process.env.SHOTS) await p.locator('#settings-content > div').first().screenshot({ path: path.join(process.env.SHOTS, 'customer-phone.png') }).catch(() => {});
    t('customer: no script error', errs.filter(e => /set-notif|notif_order_sms|loadSettingsView/.test(e)).length === 0, JSON.stringify(errs.slice(0, 2)));
    await ctx.close();
  }
  /* the Ride app: the SMS switch in Settings */
  {
    const calls = []; let SETTINGS = { notif_order_updates: true, notif_promotions: true, language: 'en' };
    const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, serviceWorkers: 'block' });
    await ctx.addInitScript(() => { try { localStorage.setItem('etel_token', 't'); localStorage.setItem('etel_user', JSON.stringify({ id: 5, name: 'Test', role: 'customer' })); } catch (e) {} });
    const p = await ctx.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message));
    await p.route('**/api/boot.php**', r => { let d = {}; try { d = JSON.parse(r.request().postData() || '{}'); } catch (e) {} const a = d.action; let data = {};
      if (a === 'customer_get_settings') data = SETTINGS; else if (a === 'customer_update_settings') { calls.push(d); SETTINGS = Object.assign({}, SETTINGS, d); data = SETTINGS; }
      r.fulfill({ contentType: 'application/json', body: JSON.stringify({ success: true, data }) }); });
    await p.goto(HOST + '/delivery/ride/index.html', { waitUntil: 'load' }); await p.waitForTimeout(1800);
    const opened = await p.evaluate(() => { try { if (typeof window.openRideSettings === 'function') { window.openRideSettings(); return 'openRideSettings'; } } catch (e) { return String(e); } return 'missing'; });
    await p.waitForTimeout(900);
    const has = await p.locator('#w2-notif button[data-n="notif_ride_sms"]').count();
    t('ride app: the "Ride updates by SMS" switch is in Settings, on by default', has === 1 && (await p.getAttribute('#w2-notif button[data-n="notif_ride_sms"]', 'aria-checked')) === 'true', opened);
    t('ride app: the old "Ride updates" and "Offers" switches are still there', (await p.locator('#w2-notif button[data-n="notif_order_updates"]').count()) === 1 && (await p.locator('#w2-notif button[data-n="notif_promotions"]').count()) === 1);
    if (has) { await p.evaluate(() => document.querySelector('#w2-notif button[data-n="notif_ride_sms"]').click()); await p.waitForTimeout(500); }
    t('ride app: switching it off saves notif_ride_sms = false and nothing else', calls.length >= 1 && calls[calls.length - 1].notif_ride_sms === false && !('notif_order_updates' in calls[calls.length - 1]), JSON.stringify(calls));
    t('ride app: no script error', errs.length === 0, JSON.stringify(errs.slice(0, 2)));
    await ctx.close();
  }
  await b.close(); srv.close();
  console.log(pass + ' ok, ' + fails.length + ' failed'); fails.forEach(f => console.log('FAIL ' + f)); process.exit(fails.length ? 1 : 0);
})();
