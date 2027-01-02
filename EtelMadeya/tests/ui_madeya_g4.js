// Etel Madeya G4: My cars and fuel history. Real pages, real API, test database.
//   NODE_PATH=/opt/node22/lib/node_modules node EtelMadeya/tests/ui_madeya_g4.js [shots-folder]
// MADEYA_W=360 (or 390, 1440) runs one width only, so the three can run side by side. Database: see madeya_testkit.php.
const { chromium } = require('playwright'); const { spawn } = require('child_process'); const path = require('path');
let pass = 0; const fails = []; const t = (n, c, x) => { if (c) pass++; else fails.push(n + (x !== undefined ? ' -> ' + x : '')); };
const shots = process.argv[2];
const php = spawn('php', [path.join(__dirname, 'madeya_serve.php')], { stdio: ['pipe', 'pipe', 'inherit'] });
const base = () => new Promise((ok, no) => { php.stdout.once('data', d => ok(String(d).trim())); php.once('exit', () => no(new Error('no server'))); });
(async () => {
  const B = await base(), b = await chromium.launch(), origin = new URL(B).origin;
  // Staff: a car in the queue, one that was served today, one served without liters written down.
  const staff = await b.newContext(); const sp = await staff.newPage(); await sp.goto(B + '/test_as.php?controller_id=1&controller_name=Test+Staff');
  const call = f => sp.evaluate(async ([u, f]) => { const d = new FormData(); Object.keys(f).forEach(k => d.append(k, f[k])); return (await fetch(u + '/api/index.php', { method: 'POST', body: d })).json(); }, [B, f]);
  const views = []; for (const w of process.env.MADEYA_W ? [+process.env.MADEYA_W] : [360, 390, 1440]) for (const theme of ['light', 'dark']) for (const lang of ['en', 'am']) views.push({ w, theme, lang });
  let n = 0;
  for (const v of views) {
    const N = `${v.w} ${v.theme} ${v.lang}`, file = `${v.w}-${v.theme}-${v.lang}`, am = v.lang === 'am'; n++;
    const q = '1-SD-' + (41000 + n), done = '2-SD-' + (42000 + n);
    await call({ action: 'register', plate_number: q, vehicle_type_id: 3 });
    const d = await call({ action: 'register', plate_number: done, vehicle_type_id: 3 });
    await call({ action: 'serve_vehicle', queue_id: d.data.id, fuel_liters: 8 });
    const ctx = await b.newContext({ viewport: { width: v.w, height: v.w < 500 ? 800 : 900 }, deviceScaleFactor: 2, serviceWorkers: 'block' });
    await ctx.addInitScript(([th, l]) => { localStorage.setItem('theme', th); localStorage.setItem('etel_lang', l); }, [v.theme, v.lang]);
    await ctx.route('**/*', r => { const u = r.request().url();
      if (u.startsWith(origin + '/delivery/')) return r.fulfill({ path: path.join(__dirname, '..', '..', new URL(u).pathname) }).catch(() => r.abort());
      return u.startsWith(B) ? r.continue() : r.abort(); });
    const pg = await ctx.newPage(); pg.setDefaultTimeout(6000); const errs = []; pg.on('pageerror', e => errs.push(e.message)); let asked = 0; pg.on('dialog', x => { asked++; x.accept(); });
    const txt = s => pg.textContent(s), am_ = async s => /[ሀ-፿]/.test(await txt(s));
    const fit = async where => {
      const m = await pg.evaluate(() => { const d = document.documentElement, small = [], font = [], cut = [];
        for (const e of document.querySelectorAll('#mainContent *, .m-tabs *')) { if (!e.getClientRects().length) continue;
          const r = e.getBoundingClientRect(); if (r.right > d.clientWidth + 0.5 || r.left < -0.5) cut.push(e.className || e.tagName);
          if (![...e.childNodes].some(c => c.nodeType === 3 && c.textContent.trim())) continue;
          const s = getComputedStyle(e); if (parseFloat(s.fontSize) < 13) small.push((e.className || e.tagName) + ' ' + s.fontSize); if (!/^"?Outfit/.test(s.fontFamily)) font.push(e.className || e.tagName); }
        const low = [...document.querySelectorAll('#mineRoot button, #mineRoot select, #mineRoot input')].filter(e => e.getClientRects().length && e.getBoundingClientRect().height < 44).map(e => e.className || e.id);
        return { wide: d.scrollWidth - d.clientWidth, small: [...new Set(small)].slice(0, 5), font: [...new Set(font)].slice(0, 5), cut: [...new Set(cut)].slice(0, 5), low: [...new Set(low)].slice(0, 5) }; });
      t(`${N}: ${where}: nothing wider than the screen`, m.wide <= 0 && !m.cut.length, m.wide + ' ' + m.cut.join());
      t(`${N}: ${where}: 13px or more, Outfit, 44px to tap`, !m.small.length && !m.font.length && !m.low.length, m.small.concat(m.font, m.low).join(' | '));
      if (shots) await pg.evaluate(() => { const e = document.getElementById('notification'); if (e) e.style.display = 'none'; });
      if (shots) await pg.screenshot({ path: path.join(shots, where + '-' + file + '.png') });
    };
    const add = async (cat, digits, nick) => {
      if (!(await pg.isVisible('#mineForm'))) await pg.click('#mineAddBtn');
      await pg.click(`#mineCats .pcat[data-c="${cat}"]`); await pg.click('#mineRegs .preg[data-c="SD"]'); await pg.fill('#minePlate', digits);
      await pg.waitForSelector('#mineType option[value="3"]', { state: 'attached' }); await pg.selectOption('#mineType', '3'); await pg.fill('#mineNick', nick);
      const before = await pg.locator('.mine-card').count(); await pg.click('#mineForm .btn-primary'); await pg.waitForFunction(x => document.querySelectorAll('.mine-card').length === x + 1, before);
    };
    try {
      await pg.goto(B + '/index.php'); await pg.waitForSelector('.m-hero'); await pg.click('.m-tabs .nav-link[data-page="mine"]');
      await pg.waitForSelector('.mad-lock'); t(N + ': signed out: asks to sign in', true);
      await pg.goto(B + '/test_as.php?driver_member[name]=Test+Driver&driver_member[phone]=09330000' + (70 + n)); await pg.goto(B + '/index.php');
      await pg.click('.m-tabs .nav-link[data-page="mine"]'); await pg.waitForSelector('#mineForm');
      t(N + ': no car yet: the form is open', await pg.isVisible('#mineForm'));
      await add(1, String(41000 + n), 'My taxi');
      await pg.click('#mineAddBtn'); await pg.click('#mineCats .pcat[data-c="2"]'); await pg.click('#mineRegs .preg[data-c="SD"]'); await pg.fill('#minePlate', String(42000 + n));
      t(N + ': the plate is drawn while typing', (await txt('#minePreview .plate')).includes('SD ' + (42000 + n)) && (await txt('#minePreview .plate i')) === '2');
      await fit('form'); await add(2, String(42000 + n), '');
      t(N + ': the form closes after saving', !(await pg.isVisible('#mineForm')));
      const first = pg.locator('.mine-card').nth(0), second = pg.locator('.mine-card').nth(1);
      t(N + ': in queue: chip, place, station, "My turn"', (await first.locator('.chip.go').count()) === 1 && /(st|nd|rd|th|ኛ)/.test(await first.locator('.mine-place').textContent()) && (await first.textContent()).includes('Test Station One') && (await first.locator('.btn-primary').count()) === 1);
      t(N + ': fuelled today: wait chip, date and a bar', (await second.locator('.chip.bl').count()) === 1 && (await second.locator('.mine-bar').count()) === 1, await second.textContent());
      t(N + ': its words in the chosen language', /[ሀ-፿]/.test(await second.locator('.chip.bl').textContent()) === am);
      await pg.waitForSelector('#mineMonth .o-kpis');
      t(N + ': this month: fills, liters written down, cars', (await txt('#mineMonth')).includes('8 L') && (await pg.locator('#mineMonth .o-kpis > div').count()) === 3, await txt('#mineMonth'));
      t(N + ': history row', (await pg.locator('#mineHist .mine-row').count()) === 1 && (await txt('#mineHist')).includes('8 L'));
      t(N + ': words in the chosen language', (await am_('#mineRoot h1')) === am);
      await fit('mine');
      await first.locator('.mine-hbtn').click(); await pg.waitForSelector('#mineShowAll');
      t(N + ': history of one car', (await pg.locator('#mineHist .mine-row').count()) === 0);
      await pg.click('#mineShowAll'); await pg.waitForSelector('#mineHist .mine-row');
      await first.locator('.btn-primary').click(); await pg.waitForSelector('.turn-ring .position-number');
      t(N + ': "My turn" opens this car', (await txt('.vehicle-info')).includes('SD ' + (41000 + n)));
      await pg.click('.m-tabs .nav-link[data-page="mine"]'); await pg.waitForSelector('.mine-card');
      await pg.locator('.mine-card').nth(1).locator('.mine-del').click(); await pg.waitForFunction(() => document.querySelectorAll('.mine-card').length === 1);
      t(N + ': remove asks first', asked === 1);
      for (let i = 1; i <= 4; i++) await add(3, String(43000 + n * 10 + i), '');
      t(N + ': five cars: no add button', (await pg.locator('#mineAddBtn').count()) === 0 && (await pg.locator('.mine-card').count()) === 5);
      await ctx.setOffline(true); await pg.evaluate(() => initMinePage()); await pg.waitForSelector('#mineRetry').catch(() => {});
      t(N + ': no signal: says so, with a try again', (await pg.locator('#mineRetry').count()) === 1); await ctx.setOffline(false);
      await pg.click('#mineRetry'); await pg.waitForSelector('.mine-card');
      await pg.evaluate(async () => { const r = await (await fetch(API + '&action=driver_my_vehicles')).json(); for (const x of r.vehicles) { const f = new FormData(); f.append('action', 'driver_remove_vehicle'); f.append('id', x.id); await fetch(API, { method: 'POST', body: f }); } });
    } catch (e) { fails.push(N + ': stopped: ' + e.message.split('\n').slice(0, 3).join(' ') + ' @' + (e.stack.match(/ui_madeya_g4.js:(\d+)/) || [])[1]); }
    t(N + ': no script errors', errs.length === 0, errs.join(' | '));
    await ctx.close();
    if (fails.length > 20) break;
  }
  await b.close();
})().catch(e => fails.push('crash: ' + e.stack.split('\n').slice(0, 3).join(' '))).finally(() => {
  php.stdin.end(); console.log(fails.length ? fails.join('\n') + '\n' + fails.length + ' FAILED, ' + pass + ' passed' : 'ALL PASS\n' + pass + ' checks passed'); process.exitCode = fails.length ? 1 : 0;
});
