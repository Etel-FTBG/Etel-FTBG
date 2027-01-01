// Admin > ETEL app > Native Courier. Mock API only; names and phone numbers are samples.
// Run the static server, then: node delivery/tests/ui_admin_etel_courier.js
const { chromium } = require('playwright');
const HOST = process.env.ETEL_HOST || 'http://127.0.0.1:8098';
const SHOTS = process.env.ETEL_SHOTS || '/tmp';
let pass = 0; const fails = []; const t = (name, condition, detail) => { if (condition) pass++; else fails.push(name + (detail ? ' -> ' + detail : '')); };

(async () => {
  const browser = await chromium.launch();
  for (const size of [{ name: 'desktop', w: 1280, h: 900 }, { name: '390', w: 390, h: 844 }, { name: '360', w: 360, h: 800 }]) {
    const context = await browser.newContext({ viewport: { width: size.w, height: size.h }, serviceWorkers: 'block', deviceScaleFactor: 2 });
    await context.addInitScript(() => {
      window.ETEL_CAPS = ['*'];
      localStorage.setItem('etel_token', 'sample-token');
      localStorage.setItem('etel_user', JSON.stringify({ id: 1, name: 'Sample owner', role: 'admin', phone: '0900000001' }));
    });
    const page = await context.newPage(); const errors = []; const saves = [];
    const state = { mode: 'off', min_version_code: 0, couriers: [] };
    page.on('pageerror', (error) => errors.push(error.message));
    await page.route('**/api/boot.php**', async (route) => {
      const body = JSON.parse(route.request().postData() || '{}');
      let data = {}; let success = true; let message = '';
      if (body.action === 'admin_get_my_capabilities') data = { capabilities: ['*'], role: 'admin' };
      else if (body.action === 'admin_hub_apps_get') data = { apps: [{ key: 'ride', title: 'ETEL Ride', group: 'Mobility', default_mode: 'on', mode: 'on', needs_url: 0, kind: 'app', url: '', default_url: '' }], host: 'ethelmarket.com' };
      else if (body.action === 'admin_native_courier_get') data = state;
      else if (body.action === 'admin_native_courier_save') {
        saves.push(body);
        if (body.add_phone === '0900000000') { success = false; message = 'No courier has this phone number.'; }
        else {
          if (body.mode) state.mode = body.mode;
          if (body.min_version_code !== undefined) state.min_version_code = Number(body.min_version_code);
          if (body.add_phone) state.couriers = [{ user_id: 90, name: 'Sample courier', phone: '0900000090' }];
          if (body.remove_id) state.couriers = [];
          data = state;
        }
      }
      await route.fulfill({ contentType: 'application/json', body: JSON.stringify(success ? { success: true, data } : { success: false, message }) });
    });
    await page.goto(HOST + '/delivery/admin.html', { waitUntil: 'load' });
    await page.waitForTimeout(1200);
    await page.evaluate(() => {
      const nav = document.querySelector('.nav-item[data-page="etelapp"]');
      if (nav) nav.classList.remove('etel-cap-hidden');
      window.switchPage('etelapp', nav);
    });
    await page.waitForTimeout(500);
    await page.click('[data-ha-tab="courier"]');
    await page.waitForTimeout(300);
    let text = await page.innerText('#panel-etelapp');
    t(size.name + ': starts Off and explains web-only Courier tools', (await page.getAttribute('[data-hc-mode=off]', 'aria-checked')) === 'true' && /Active deliveries, packages, payments and all other Courier tools stay on the web page/.test(text));
    t(size.name + ': an unset minimum keeps all phones off', /Not set: native Courier stays off on every phone/.test(text));
    await page.fill('[data-hc-code]', '22');
    await page.click('[data-hc-save-code]');
    await page.waitForTimeout(300);
    t(size.name + ': minimum APK is saved', saves.some((save) => String(save.min_version_code) === '22'));
    await page.click('[data-hc-mode=chosen]');
    await page.waitForTimeout(300);
    t(size.name + ': Chosen mode is saved', (await page.getAttribute('[data-hc-mode=chosen]', 'aria-checked')) === 'true');
    await page.fill('[data-hc-phone]', '0900000000');
    await page.click('[data-hc-add]');
    await page.waitForTimeout(300);
    t(size.name + ': a refused phone is shown and not added', /No courier has this phone number/.test(await page.locator('body').innerText()) && /Chosen couriers \(0\)/.test(await page.innerText('#panel-etelapp')));
    await page.fill('[data-hc-phone]', '0900000090');
    await page.click('[data-hc-add]');
    await page.waitForTimeout(300);
    text = await page.innerText('#panel-etelapp');
    t(size.name + ': chosen courier is visible as escaped text', /Chosen couriers \(1\)/.test(text) && /Sample courier/.test(text));
    await page.click('[data-hc-remove="90"]');
    await page.waitForTimeout(300);
    t(size.name + ': chosen courier can be removed', /Chosen couriers \(0\)/.test(await page.innerText('#panel-etelapp')));
    const beforeAll = saves.length;
    await page.click('[data-hc-mode=all]');
    await page.waitForTimeout(300);
    t(size.name + ': All asks before enabling', saves.length === beforeAll);
    await page.getByRole('button', { name: 'Open for all' }).last().click();
    await page.waitForTimeout(300);
    t(size.name + ': All can be confirmed', saves.length === beforeAll + 1 && saves[beforeAll].mode === 'all');
    await page.setViewportSize({ width: size.w, height: 2200 });
    await page.locator('.hc-card').first().screenshot({ path: SHOTS + '/etel-native-courier-admin-' + size.name + '.png' });
    await page.setViewportSize({ width: size.w, height: size.h });
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    t(size.name + ': no sideways page scroll', overflow <= 1, String(overflow));
    t(size.name + ': no JavaScript errors', errors.length === 0, errors.join(' | '));
    await context.close();
  }
  await browser.close();
  console.log('PASSED: ' + pass + ' FAILED: ' + fails.length);
  fails.forEach((failure) => console.log(' - ' + failure));
  process.exit(fails.length ? 1 : 0);
})();
