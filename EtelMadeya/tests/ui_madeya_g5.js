// Etel Madeya G5: the staff page, Now and Queue. Real pages, real API, test database.
//   NODE_PATH=/opt/node22/lib/node_modules node EtelMadeya/tests/ui_madeya_g5.js [shots-folder]
// MADEYA_W=360 (or 390, 1440) runs one width only, so the three can run side by side. Database: see madeya_testkit.php.
const { chromium } = require('playwright'); const { spawn } = require('child_process'); const path = require('path');
let pass = 0; const fails = []; const t = (n, c, x) => { if (c) pass++; else fails.push(n + (x !== undefined ? ' -> ' + x : '')); };
const shots = process.argv[2];
const php = spawn('php', [path.join(__dirname, 'madeya_serve.php')], { stdio: ['pipe', 'pipe', 'inherit'], env: { ...process.env, MADEYA_TANK: '1' } });
const base = () => new Promise((ok, no) => { php.stdout.once('data', d => ok(String(d).trim())); php.once('exit', () => no(new Error('no server'))); });
(async () => {
  const B = await base(), b = await chromium.launch();
  const views = []; for (const w of process.env.MADEYA_W ? [+process.env.MADEYA_W] : [360, 390, 1440]) for (const theme of ['light', 'dark']) for (const lang of ['en', 'am']) views.push({ w, theme, lang });
  let n = 0;
  for (const v of views) {
    const N = `${v.w} ${v.theme} ${v.lang}`, file = `${v.w}-${v.theme}-${v.lang}`, am = v.lang === 'am'; n++;
    const ctx = await b.newContext({ viewport: { width: v.w, height: v.w < 500 ? 800 : 900 }, deviceScaleFactor: 2, serviceWorkers: 'block' });
    await ctx.addInitScript(([th, l]) => { if (!sessionStorage.getItem('set')) { localStorage.setItem('theme', th); localStorage.setItem('etel_lang', l); sessionStorage.setItem('set', '1'); } }, [v.theme, v.lang]);
    await ctx.route('**/*', r => r.request().url().startsWith(B) ? r.continue() : r.abort());
    const pg = await ctx.newPage(); pg.setDefaultTimeout(6000); const errs = []; pg.on('pageerror', e => errs.push(e.message)); pg.on('dialog', d => d.accept());
    const txt = s => pg.textContent(s);
    const api = f => pg.evaluate(async f => { const d = new FormData(); Object.keys(f).forEach(k => d.append(k, f[k])); return (await fetch(API, { method: 'POST', body: d })).json(); }, f);
    const list = async () => (await pg.evaluate(async () => (await (await fetch(API + '&action=get_queue&queue_type=all')).json()).queue));
    const where = async p => ((await list()).find(x => x.plate_number === p) || {}).queue_type || 'gone';
    const next = () => txt('.st-next .plate');
    const idle = () => pg.waitForSelector('.st-next [data-a="give"]:not([disabled])');
    const fit = async (name, strict) => {
      const m = await pg.evaluate(() => { const d = document.documentElement, small = [], font = [], cut = [];
        for (const e of document.querySelectorAll('#mainPanel *, .st-tabs *')) { if (!e.getClientRects().length) continue;
          const r = e.getBoundingClientRect(); if (r.right > d.clientWidth + 0.5 || r.left < -0.5) cut.push(e.className || e.tagName);
          if (![...e.childNodes].some(c => c.nodeType === 3 && c.textContent.trim())) continue;
          const s = getComputedStyle(e); if (parseFloat(s.fontSize) < 13) small.push((e.className || e.tagName) + ' ' + s.fontSize); if (!/^"?Outfit/.test(s.fontFamily)) font.push(e.className || e.tagName); }
        const low = [...document.querySelectorAll('#mainPanel .mc-hdr button, #tab-now button, #tab-queue button, #tab-queue input, #tab-queue select, .st-tabs button')].filter(e => e.getClientRects().length && e.getBoundingClientRect().height < 44).map(e => e.className || e.id);
        const floating = [...document.querySelectorAll('body *')].filter(e => getComputedStyle(e).position === 'fixed' && e.getClientRects().length && !e.closest('.st-tabs')).map(e => e.id || e.className);
        return { wide: d.scrollWidth - d.clientWidth, small: [...new Set(small)].slice(0, 5), font: [...new Set(font)].slice(0, 5), cut: [...new Set(cut)].slice(0, 5), low: [...new Set(low)].slice(0, 5), floating }; });
      t(`${N}: ${name}: nothing wider than the screen`, m.wide <= 0 && (!strict || !m.cut.length), m.wide + ' ' + m.cut.join());
      if (strict) {
        t(`${N}: ${name}: 13px or more, Outfit, 44px to tap`, !m.small.length && !m.font.length && !m.low.length, m.small.concat(m.font, m.low).join(' | '));
        t(`${N}: ${name}: nothing floats over the page`, m.floating.filter(x => x !== 'notification' && !String(x).includes('mc-toast')).length === 0, m.floating.join());
      }
      if (shots) { await pg.evaluate(() => { const e = document.getElementById('notification'); if (e) e.style.display = 'none'; }); await pg.screenshot({ path: path.join(shots, name + '-' + file + '.png') }); }
    };
    try {
      await pg.goto(B + '/test_as.php?controller_id=1&controller_name=Test+Staff'); await pg.goto(B + '/controller.php');
      await pg.waitForSelector('#tab-now .st-card'); await pg.evaluate(() => document.fonts.ready);
      // start clean: only this view's cars
      for (const x of await list()) await api({ action: 'remove_from_queue', queue_id: x.id });
      const cars = [1, 2, 3, 4, 5].map(i => '1-SD-' + (50000 + n * 10 + i));
      for (const c of cars) await api({ action: 'register', plate_number: c, vehicle_type_id: 3 });
      await api({ action: 'set_fuel_available', liters: 3000 });
      await pg.reload(); await idle();
      const p = i => 'SD ' + cars[i].slice(-5);
      t(N + ': Now shows the first car', (await next()).includes(p(0)), await next());
      t(N + ': its words in the chosen language', /[ሀ-፿]/.test(await txt('.st-next [data-a="give"]')) === am);
      t(N + ': waiting, served and liters left', (await pg.locator('.st-kpis > div').count()) === 3 && (await txt('.st-kpis')).includes('5'));
      t(N + ': the next three places', (await pg.locator('.st-line').count()) === 3);
      t(N + ': a big main button', (await pg.locator('.st-next [data-a="give"]').boundingBox()).height >= 60);
      await fit('now', true);
      await pg.click('.st-next [data-a="give"]');
      t(N + ': one tap only asks again', (await pg.locator('.st-next .armed').count()) === 1 && (await where(cars[0])) === 'normal');
      await pg.click('.st-next [data-a="give"]'); await pg.waitForFunction(x => document.querySelector('.st-next .plate').textContent.includes(x), p(1));
      t(N + ': the second tap gives the fuel', (await where(cars[0])) === 'gone');
      await idle(); await pg.waitForSelector('#notification', { state: 'visible' });
      const msg = await pg.evaluate(() => { const m = document.getElementById('notification').getBoundingClientRect(), b = document.querySelector('.st-next [data-a="give"]').getBoundingClientRect();
        return { h: Math.round(m.height), free: !!document.elementFromPoint(b.x + b.width / 2, b.y + b.height / 2).closest('[data-a="give"]') }; });
      t(N + ': the message is small and the buttons stay free', msg.h < 120 && msg.free, JSON.stringify(msg));
      await idle(); await pg.click('.st-next [data-a="other"]'); await pg.waitForSelector('#stLiters');
      t(N + ': the liters box starts empty', (await pg.inputValue('#stLiters')) === '');
      if (shots) await pg.screenshot({ path: path.join(shots, 'liters-' + file + '.png') });
      await pg.click('.st-sheet button[type=submit]'); t(N + ': empty liters are not saved', (await pg.locator('.st-sheet').count()) === 1 && (await where(cars[1])) === 'normal');
      await pg.fill('#stLiters', '17.5'); await pg.click('.st-sheet button[type=submit]'); await pg.waitForFunction(x => document.querySelector('.st-next .plate').textContent.includes(x), p(2));
      const rep = await pg.evaluate(async () => (await (await fetch(API + '&action=get_report')).json()).report);
      t(N + ': the real liters are recorded', rep.some(r => r.plate_number === cars[1] && +r.fuel_amount_liters === 17.5));
      await idle(); await pg.click('.st-next [data-a="gone"]'); await pg.click('.st-next [data-a="gone"]'); await pg.waitForFunction(x => document.querySelector('.st-next .plate').textContent.includes(x), p(3));
      t(N + ': "Not here" goes to the waiting list', (await where(cars[2])) === 'waiting');
      // a type without a tank size: "Fuel given" asks for the liters
      const bj = '3-SD-' + (70000 + n); await api({ action: 'register', plate_number: bj, vehicle_type_id: 1 });
      await pg.click('.st-tabs [data-tab="queue"]'); await pg.fill('#stSearch', String(70000 + n)); await pg.waitForSelector('.st-item');
      await pg.click('.st-head'); await pg.click('.st-acts [data-a="give"]'); await pg.click('.st-acts [data-a="give"]'); await pg.waitForSelector('#stLiters');
      t(N + ': no tank size: asks for the liters', (await where(bj)) === 'normal' && (await txt('.st-err')).length > 3);
      await pg.click('.st-cancel'); await pg.fill('#stSearch', ''); await pg.click('.st-head'); await api({ action: 'remove_from_queue', queue_id: (await list()).find(x => x.plate_number === bj).id });
      await pg.evaluate(() => MadStaff.load()); await pg.click('.st-tabs [data-tab="now"]'); await idle();
      // Queue
      await pg.click('.st-tabs [data-tab="queue"]'); await pg.waitForSelector('.st-item');
      t(N + ': queue: two cars, waiting list one', (await pg.locator('.st-item').count()) === 2 && (await txt('#stSeg [data-a="seg-waiting"] b')) === '1');
      await pg.click('#stSeg [data-a="seg-waiting"]'); await pg.click('.st-head'); await pg.waitForSelector('.st-acts');
      t(N + ': a waiting car can get fuel or VIP', (await pg.locator('.st-acts [data-a="give"]').count()) === 1 && (await pg.locator('.st-acts [data-a="vip"]').count()) === 1 && (await pg.locator('.st-acts [data-a="gone"]').count()) === 0);
      await pg.click('.st-acts [data-a="vip"]'); await pg.waitForFunction(() => document.querySelector('#stSeg [data-a="seg-vip"] b').textContent === '1');
      t(N + ': moved to VIP', (await where(cars[2])) === 'vip');
      await pg.click('#stSeg [data-a="seg-normal"]'); await pg.fill('#stSearch', cars[4].slice(-5));
      t(N + ': search by plate', (await pg.locator('.st-item').count()) === 1 && (await txt('.st-item')).includes(p(4)));
      await pg.click('.st-head'); await fit('queue', true);
      await pg.click('.st-acts [data-a="remove"]'); await pg.waitForFunction(() => !document.querySelector('.st-item'));
      t(N + ': remove asks and removes', (await where(cars[4])) === 'gone');
      await pg.fill('#stSearch', '');
      // Now: the VIP note; Add a car
      await pg.click('.st-tabs [data-tab="now"]'); await idle();
      t(N + ': VIP cars are pointed out, the order stays', (await pg.locator('.st-link').count()) === 1 && (await next()).includes(p(3)));
      await pg.click('#addCarBtn'); await pg.waitForSelector('#vtypeGrid button', { state: 'visible' });
      await pg.click('#regCats .pcat[data-c="2"]'); await pg.click('#regRegs .preg[data-c="SD"]'); await pg.fill('#regPlate', String(60000 + n)); await pg.click('#vtypeGrid button[data-id="3"]');   // G6: the type is tapped, never guessed
      await pg.click('#mcRegBtn'); await pg.waitForFunction(() => /Registered/.test(document.getElementById('mcFbMsg').textContent));
      t(N + ': Add a car still works', (await where('2-SD-' + (60000 + n))) === 'normal'); await fit('add', false);
      await pg.click('#tab-register .st-back button');   // G6: Add a car has its own bottom bar
      await pg.click('.st-tabs [data-tab="fuel"]'); await pg.waitForSelector('#fuelCard #fcStatus'); t(N + ': Fuel tab', await pg.isVisible('#dayCard')); await fit('fuel', false);
      await pg.click('.st-tabs [data-tab="report"]'); await pg.waitForFunction(x => document.getElementById('reportTableBody').textContent.includes(x), p(0).slice(-5)).catch(() => {}); t(N + ': Reports tab', (await txt('#reportTableBody')).includes(p(0).slice(-5))); t(N + ': the tab in use is marked', (await pg.locator('.st-tabs .mc-tab.active').count()) === 1 && (await pg.getAttribute('.st-tabs .mc-tab.active', 'data-tab')) === 'report'); await fit('report', false);
      await pg.click('.st-tabs [data-tab="now"]'); await idle();
      // no signal
      await ctx.setOffline(true); await pg.evaluate(() => MadStaff.load()); await pg.waitForSelector('#stBanner:not([hidden])');
      t(N + ': no signal: says so and turns the buttons off', await pg.isDisabled('.st-next [data-a="give"]'));
      await ctx.setOffline(false); await pg.evaluate(() => MadStaff.load()); await idle();
      // the language button
      await pg.click('#stLang'); t(N + ': language button', /[ሀ-፿]/.test(await txt('.st-next [data-a="give"]')) !== am); await pg.click('#stLang');
      // the admin's Station Console shows this page in a frame
      await pg.goto(B + '/controller.php?embed=1'); await idle();
      t(N + ': Station Console: Now and the tabs work without the header', !(await pg.isVisible('.mc-hdr')) && (await pg.isVisible('.st-tabs')));
      if (n === views.length) {
        await api({ action: 'close_day' }); await pg.reload(); await pg.waitForSelector('#stDay.bad', { state: 'attached' }); await pg.waitForFunction(() => !document.querySelector('#tab-now [data-a="give"]'));
        t(N + ': closed day: no fuel button, no new car', (await pg.locator('#tab-now [data-a="give"]').count()) === 0 && (await pg.locator('#addCarBtn').count()) === 0);
      }
    } catch (e) { fails.push(N + ': stopped: ' + e.message.split('\n').slice(0, 3).join(' ') + ' @' + (e.stack.match(/ui_madeya_g5.js:(\d+)/) || [])[1]); }
    t(N + ': no script errors', errs.length === 0, errs.join(' | '));
    await ctx.close();
    if (fails.length > 20) break;
  }
  await b.close();
})().catch(e => fails.push('crash: ' + e.stack.split('\n').slice(0, 3).join(' '))).finally(() => {
  php.stdin.end(); console.log(fails.length ? fails.join('\n') + '\n' + fails.length + ' FAILED, ' + pass + ' passed' : 'ALL PASS\n' + pass + ' checks passed'); process.exitCode = fails.length ? 1 : 0;
});
