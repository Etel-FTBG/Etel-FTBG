// Etel Madeya G2: driver Home, Check and My turn; refreshes by itself; no data = no number. Real pages, real API, test database.
//   NODE_PATH=/opt/node22/lib/node_modules node EtelMadeya/tests/ui_madeya_g2.js [shots-folder]
// MADEYA_W=360 (or 390, 1440) runs one width only, so the three can run side by side. Database: see madeya_testkit.php.
const { chromium } = require('playwright'); const { spawn } = require('child_process'); const path = require('path');
let pass = 0; const fails = []; const t = (n, c, x) => { if (c) pass++; else fails.push(n + (x !== undefined ? ' -> ' + x : '')); };
const shots = process.argv[2];
const php = spawn('php', [path.join(__dirname, 'madeya_serve.php')], { stdio: ['pipe', 'pipe', 'inherit'] });
const base = () => new Promise((ok, no) => { php.stdout.once('data', d => ok(String(d).trim())); php.once('exit', () => no(new Error('no server'))); });
(async () => {
  const B = await base(), b = await chromium.launch(); let n = 0;
  const staff = await b.newContext(); const sp = await staff.newPage(); await sp.goto(B + '/test_as.php?controller_id=1&controller_name=Test+Staff');
  const call = f => sp.evaluate(async ([u, f]) => { const d = new FormData(); Object.keys(f).forEach(k => d.append(k, f[k])); return (await fetch(u + '/api/index.php', { method: 'POST', body: d })).json(); }, [B, f]);
  const add = async p => (await call({ action: 'register', plate_number: p, vehicle_type_id: 3 })).data.id;
  const views = []; for (const w of process.env.MADEYA_W ? [+process.env.MADEYA_W] : [360, 390, 1440]) for (const theme of ['light', 'dark']) for (const lang of ['en', 'am']) views.push({ w, theme, lang });
  for (const v of views) {
    const N = `${v.w} ${v.theme} ${v.lang}`, file = `${v.w}-${v.theme}-${v.lang}`, am = v.lang === 'am';
    const ahead = '1-SD-' + (30001 + n * 2), mine = '1-SD-' + (30002 + n * 2);
    const aheadId = await add(ahead), mineId = await add(mine);
    const ctx = await b.newContext({ viewport: { width: v.w, height: v.w < 500 ? 800 : 900 }, deviceScaleFactor: 2, serviceWorkers: 'block' });
    await ctx.addInitScript(([th, l]) => { localStorage.setItem('theme', th); localStorage.setItem('etel_lang', l); }, [v.theme, v.lang]);
    await ctx.route('**/*', r => { const u = r.request().url(), o = new URL(B).origin;
      if (u.startsWith(o + '/delivery/')) return r.fulfill({ path: path.join(__dirname, '..', '..', new URL(u).pathname) }).catch(() => r.abort());
      return u.startsWith(B) ? r.continue() : r.abort(); });
    const pg = await ctx.newPage(); pg.setDefaultTimeout(6000); const errs = []; pg.on('pageerror', e => errs.push(e.message));
    await pg.clock.install();
    const txt = s => pg.textContent(s);
    const fit = async (where) => {
      const m = await pg.evaluate(() => { const d = document.documentElement, small = [], font = [];
        for (const e of document.querySelectorAll('#mainContent *, .m-tabs *')) { if (!e.getClientRects().length || ![...e.childNodes].some(c => c.nodeType === 3 && c.textContent.trim())) continue;
          const s = getComputedStyle(e); if (parseFloat(s.fontSize) < 13) small.push((e.className || e.tagName) + ' ' + s.fontSize); if (!/^"?Outfit/.test(s.fontFamily)) font.push(e.className || e.tagName); }
        const cut = [...document.querySelectorAll('#mainContent *')].filter(e => e.getClientRects().length && (e.getBoundingClientRect().right > d.clientWidth + 0.5 || e.getBoundingClientRect().left < -0.5)).map(e => e.className || e.tagName);
        return { wide: d.scrollWidth - d.clientWidth, small: [...new Set(small)].slice(0, 5), font: [...new Set(font)].slice(0, 5), cut: cut.slice(0, 5) }; });
      t(`${N}: ${where}: nothing wider than the screen`, m.wide <= 0 && m.cut.length === 0, m.wide + ' ' + m.cut.join());
      t(`${N}: ${where}: 13px or more, Outfit`, !m.small.length && !m.font.length, m.small.concat(m.font).join(' | '));
      if (shots) await pg.screenshot({ path: path.join(shots, where + '-' + file + '.png') });
    };
    try {
      // a visitor: search, then My turn
      await pg.goto(B + '/index.php'); await pg.waitForSelector('.m-hero');
      await pg.click('.m-tabs .nav-link[data-page="home"]'); await pg.click('#mainContent .m-btn.gold');
      await pg.waitForSelector('#checkPlate'); await fit('search');
      await pg.fill('#checkPlate', String(30002 + n * 2)); await pg.press('#checkPlate', 'Enter');
      await pg.waitForSelector('.turn-ring .position-number');
      const place = () => pg.textContent('.position-number').then(s => parseInt(s, 10));
      const p0 = await place(); t(N + ': big place number', p0 >= 2 && (am ? /ኛ/.test(await txt('.position-number')) : /(st|nd|rd|th)$/.test((await txt('.position-number')).trim())), await txt('.position-number'));
      t(N + ': says how many cars before me', (await txt('.turn-ring')).includes(String(p0 - 1)), await txt('.turn-ring'));
      t(N + ': My turn words in the chosen language', /[ሀ-፿]/.test(await txt('.turn-ring')) === am);
      t(N + ': car, token and station', (await txt('.vehicle-info')).includes('SD ' + (30002 + n * 2)) && (await txt('.vehicle-info')).includes('Test Station One'));
      if (n === 0) t(N + ': no serving data: no time is shown', (await pg.locator('.turn-eta').count()) === 0);
      await fit('turn');
      // it refreshes by itself
      await call({ action: 'serve_vehicle', queue_id: aheadId, fuel_liters: 8 });
      await pg.clock.runFor(31000);
      await pg.waitForFunction(p => parseInt(document.querySelector('.position-number').textContent, 10) === p, p0 - 1).catch(() => {});
      t(N + ': the place updates by itself', (await place()) === p0 - 1, await txt('.position-number'));
      await pg.click('#queueToggle'); await pg.waitForSelector('#activeQueueSection tr.me');
      t(N + ': the whole queue with my car marked', (await txt('#activeQueueSection tr.me td')).trim() === '#' + (p0 - 1));
      await fit('queue');
      await ctx.setOffline(true); await pg.evaluate(() => window.madTurnRefresh());
      await pg.waitForSelector('.turn-offline').catch(() => {});
      t(N + ': no signal: keeps the last answer and says so', (await pg.locator('.turn-offline').count()) === 1 && (await place()) === p0 - 1);
      await ctx.setOffline(false); await pg.evaluate(() => window.madTurnRefresh()); await pg.waitForSelector('.turn-offline', { state: 'detached' });
      await call({ action: 'remove_from_queue', queue_id: mineId }); await pg.evaluate(() => window.madTurnRefresh());
      await pg.waitForSelector('.turn-gone').catch(() => {});
      t(N + ': the car left the queue: says so, no old number', (await pg.locator('.turn-gone').count()) === 1 && (await pg.locator('.position-number').count()) === 0);
      await pg.waitForSelector('#checkPlate', { state: 'visible' });   // the search box is back
      await pg.fill('#checkPlate', '99999'); await pg.press('#checkPlate', 'Enter'); await pg.waitForSelector('.turn-gone');
      t(N + ': unknown number: empty state', (await pg.locator('.position-number').count()) === 0);

      // signed in, no car yet
      const again = await add(mine);
      await pg.goto(B + '/test_as.php?driver_member[name]=Test+Driver&driver_member[phone]=09330000' + (30 + n)); await pg.goto(B + '/index.php');
      await pg.waitForSelector('.home-search'); await pg.waitForSelector('#homeCar .h-card');
      t(N + ': no saved car: offers to save one', (await pg.locator('#homeCar [data-go="mine"]').count()) >= 1);
      await pg.evaluate(async p => { const d = new FormData(); d.append('action', 'driver_add_vehicle'); d.append('plate_number', p); d.append('vehicle_type_id', '3'); await fetch(API, { method: 'POST', body: d }); }, mine);
      await pg.reload(); await pg.waitForSelector('#homeCar .h-place');
      t(N + ': my car and its place', (await txt('#homeCar')).includes('SD ' + (30002 + n * 2)) && parseInt(await txt('#homeCar .h-place'), 10) >= 1);
      await pg.waitForSelector('#homeStations .h-stn');
      const st = await txt('#homeStations');
      t(N + ': open station with cars, no invented distance', st.includes('Test Station One') && !/\bkm\b/.test(st), st.slice(0, 90));
      t(N + ': home in the chosen language', /[ሀ-፿]/.test(await txt('.home-hero h1')) === am);
      await fit('home');
      await pg.click('#homeCar .h-car'); await pg.waitForSelector('.turn-ring .position-number');
      t(N + ': tapping my car opens My turn', (await txt('.vehicle-info')).includes('SD ' + (30002 + n * 2)));
      await pg.click('.m-tabs .nav-link[data-page="home"]'); await pg.waitForSelector('#homeCar .h-place');
      await pg.fill('#homePlate', String(30002 + n * 2)); await pg.press('#homePlate', 'Enter'); await pg.waitForSelector('.turn-ring .position-number');
      t(N + ': the search on Home opens My turn', true);
      await pg.evaluate(async () => { const r = await (await fetch(API + '&action=driver_my_vehicles')).json(); for (const x of r.vehicles) { const d = new FormData(); d.append('action', 'driver_remove_vehicle'); d.append('id', x.id); await fetch(API, { method: 'POST', body: d }); } });
      await call({ action: 'remove_from_queue', queue_id: again });
    } catch (e) { fails.push(N + ': stopped: ' + e.message.split('\n').slice(0, 4).join(' ') + ' @' + (e.stack.match(/ui_madeya_g2.js:(\d+)/) || [])[1]); await call({ action: 'remove_from_queue', queue_id: mineId }); }
    t(N + ': no script errors', errs.length === 0, errs.join(' | ')); n++;
    await ctx.close();
    if (fails.length > 25) break;
  }
  await b.close();
})().catch(e => fails.push('crash: ' + e.stack.split('\n').slice(0, 3).join(' '))).finally(() => {
  php.stdin.end(); console.log(fails.length ? fails.join('\n') + '\n' + fails.length + ' FAILED, ' + pass + ' passed' : 'ALL PASS\n' + pass + ' checks passed'); process.exitCode = fails.length ? 1 : 0;
});
