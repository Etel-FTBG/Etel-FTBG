// Etel Madeya G0b: Check Position (which car, VIP and waiting lists), My Cars, no alert promises. Real pages, real API, test database.
//   NODE_PATH=/opt/node22/lib/node_modules node EtelMadeya/tests/ui_madeya_g0b.js [shots-folder]
// MADEYA_W=360 (or 390, 1440) runs one width only, so the three can run side by side. Database: see madeya_testkit.php.
const { chromium } = require('playwright'); const { spawn } = require('child_process'); const path = require('path');
let pass = 0; const fails = []; const t = (n, c, x) => { if (c) pass++; else fails.push(n + (x !== undefined ? ' -> ' + x : '')); };
const shots = process.argv[2];
const php = spawn('php', [path.join(__dirname, 'madeya_serve.php')], { stdio: ['pipe', 'pipe', 'inherit'] });
const base = () => new Promise((ok, no) => { php.stdout.once('data', d => ok(String(d).trim())); php.once('exit', () => no(new Error('no server'))); });
(async () => {
  const B = await base(), b = await chromium.launch(); let n = 0;
  // Test cars: the server starts with 1-SD-10001 and 2-SD-10002. Add a second region and a VIP car.
  const staff = await b.newContext(); const sp = await staff.newPage(); await sp.goto(B + '/test_as.php?controller_id=1&controller_name=Test+Staff');
  const call = f => sp.evaluate(async ([u, f]) => { const d = new FormData(); Object.keys(f).forEach(k => d.append(k, f[k])); return (await fetch(u + '/api/index.php', { method: 'POST', body: d })).json(); }, [B, f]);
  await call({ action: 'register', plate_number: '1-AA-10001', vehicle_type_id: 3 });
  const v = await call({ action: 'register', plate_number: '1-SD-20001', vehicle_type_id: 3 });
  await call({ action: 'move_to_vip', queue_id: v.data.id });
  const views = []; for (const w of process.env.MADEYA_W ? [+process.env.MADEYA_W] : [360, 390, 1440]) for (const theme of ['light', 'dark']) for (const lang of ['en', 'am']) views.push({ w, theme, lang });
  for (const x of views) {
    const N = `${x.w} ${x.theme} ${x.lang}`, file = `${x.w}-${x.theme}-${x.lang}`, am = x.lang === 'am';
    const ctx = await b.newContext({ viewport: { width: x.w, height: x.w < 500 ? 800 : 900 }, deviceScaleFactor: 2, serviceWorkers: 'block' });
    await ctx.addInitScript(([th, l]) => { localStorage.setItem('theme', th); localStorage.setItem('etel_lang', l); }, [x.theme, x.lang]);
    await ctx.route('**/*', r => r.request().url().indexOf(B) === 0 ? r.continue() : r.abort());
    const pg = await ctx.newPage(); pg.setDefaultTimeout(7000); const errs = []; pg.on('pageerror', e => errs.push(e.message));
    await pg.goto(B + '/index.php', { waitUntil: 'load' }); await pg.waitForSelector('.mad-hero');
    const words = await pg.textContent('body');
    t(N + ': no promise of alerts on Home', !/Get notified|ማሳወቂያ ይደርስዎታል/.test(words));
    t(N + ': visitors have no Admin link', (await pg.locator('a[href^="admin"]').count()) === 0);
    await pg.evaluate(() => navigate('about')); t(N + ': no promise of alerts on About', !/notifications/i.test(await pg.textContent('#mainContent')));
    await pg.evaluate(() => navigate('check'));
    // inside the screen: the old header is still too wide on phones (fixed in step G1), so this measures the new blocks
    const inside = sel => pg.evaluate(s => [...document.querySelectorAll(s)].every(e => { const r = e.getBoundingClientRect(); return r.left >= 0 && r.right <= Math.max(document.documentElement.clientWidth, 0) + 0.5 && e.scrollWidth <= e.clientWidth + 1; }), sel);
    await pg.fill('#checkPlate', '10001'); await pg.press('#checkPlate', 'Enter');
    const asked = await pg.waitForSelector('.which-btn', { timeout: 4000 }).then(() => true, () => false);
    t(N + ': two cars with the number: asks which one', asked);
    if (asked) {
      t(N + ': two choices with plate and station', (await pg.locator('.which-btn').count()) === 2 && (await pg.textContent('.which-car')).includes('Test Station One'));
      t(N + ': language', /[ሀ-፿]/.test(await pg.textContent('.which-car h2')) === am, await pg.textContent('.which-car h2'));
      const m = await pg.evaluate(() => [...document.querySelectorAll('.which-btn')].map(e => [e.offsetHeight, parseFloat(getComputedStyle(e.querySelector('small')).fontSize)]));
      t(N + ': big buttons, readable text', m.every(a => a[0] >= 60 && a[1] >= 13), JSON.stringify(m));
      t(N + ': the choice fits the screen', await inside('.which-btn'));
      if (shots) { await pg.locator('.which-car').scrollIntoViewIfNeeded(); await pg.screenshot({ path: path.join(shots, 'which-' + file + '.png') }); }
      await pg.locator('.which-btn').nth(1).click(); await pg.waitForSelector('.position-number');
      t(N + ': the chosen car is shown', (await pg.textContent('.vehicle-info')).includes('AA'));
      await pg.evaluate(() => window.madTurnRefresh()); await pg.click('#queueToggle'); await pg.waitForSelector('#activeQueueSection tr.me');
      t(N + ': refresh keeps the chosen car', (await pg.textContent('.vehicle-info')).includes('AA') && (await pg.locator('.which-btn').count()) === 0);
      t(N + ': list shows the real place', (await pg.textContent('#activeQueueSection tr.me td')).trim() === '#' + parseInt(await pg.textContent('.position-number'), 10));
      await pg.click('#turnBack'); await pg.waitForSelector('#checkPlate', { state: 'visible' });
    }
    await pg.fill('#checkPlate', '20001'); await pg.press('#checkPlate', 'Enter');
    await pg.waitForSelector('#activeQueueSection table', { timeout: 4000 }).catch(() => {});
    const card = await pg.textContent('#positionResult');
    t(N + ': VIP car: its list, no number', (await pg.locator('.position-number').count()) === 0 && (am ? card.includes('በቪአይፒ') : card.includes('VIP list')), card.slice(0, 80));
    t(N + ': VIP list shows the car without a number column', (await pg.locator('#activeQueueSection tr.me').count()) === 1 && !(await pg.textContent('#activeQueueSection thead')).includes('#'));
    t(N + ': VIP answer fits the screen', await inside('.position-result, .position-result .list-title'));
    if (shots) { await pg.locator('.position-result').scrollIntoViewIfNeeded(); await pg.screenshot({ path: path.join(shots, 'vip-' + file + '.png') }); }
    // My Cars
    await ctx.addCookies([]); await pg.goto(B + '/test_as.php?driver_member[name]=Test+Driver&driver_member[phone]=09330000' + (10 + n)); await pg.goto(B + '/index.php');
    await pg.evaluate(() => navigate('mine'));
    const opened = await pg.waitForSelector('#mineCats', { timeout: 4000 }).then(() => true, () => false);
    t(N + ': My Cars opens', opened, await pg.textContent('#mainContent'));
    if (opened) {
      await pg.click('#mineCats .pcat[data-c="1"]'); await pg.click('#mineRegs .preg[data-c="AA"]'); await pg.fill('#minePlate', '10001');
      await pg.waitForSelector('#mineType option[value="3"]', { state: 'attached' }); await pg.selectOption('#mineType', '3'); await pg.click('.mine-add .btn-primary');
      await pg.waitForSelector('.mine-card', { timeout: 4000 }).catch(() => {});
      t(N + ': the car is saved with its place', /^\d+(st|nd|rd|th|ኛ)$/.test((await pg.textContent('.mine-card .mine-place')).trim()), await pg.textContent('#mainContent'));
      if (shots) { await pg.locator('.mine-card').scrollIntoViewIfNeeded(); await pg.screenshot({ path: path.join(shots, 'mine-' + file + '.png') }); }
      await pg.click('.mine-card .mine-actions .btn-primary'); await pg.waitForSelector('.position-number', { timeout: 4000 }).catch(() => {});
      t(N + ': "Check position" goes to this car at once', (await pg.locator('.which-btn').count()) === 0 && (await pg.textContent('#positionResult')).includes('AA'));
      pg.on('dialog', d => d.accept()); await pg.evaluate(() => navigate('mine')); await pg.click('.mine-del'); await pg.waitForSelector('.mine-card', { state: 'detached' });
    }
    t(N + ': no script errors', errs.length === 0, errs.join(' | ')); n++;
    await ctx.close();
  }
  await b.close();
})().catch(e => fails.push('crash: ' + e.stack)).finally(() => {
  php.stdin.end(); console.log(fails.length ? fails.join('\n') + '\n' + fails.length + ' FAILED, ' + pass + ' passed' : 'ALL PASS\n' + pass + ' checks passed'); process.exitCode = fails.length ? 1 : 0;
});
