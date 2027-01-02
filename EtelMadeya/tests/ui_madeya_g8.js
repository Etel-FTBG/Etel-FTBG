// Etel Madeya G8: Admin. Real pages, real API, test database.
//   NODE_PATH=/opt/node22/lib/node_modules node EtelMadeya/tests/ui_madeya_g8.js [shots-folder]
// MADEYA_W=360 (or 390, 1440) runs one width only, so the three can run side by side. Database: see madeya_testkit.php.
const { chromium } = require('playwright'); const { spawn } = require('child_process'); const path = require('path');
let pass = 0; const fails = []; const t = (n, c, x) => { if (c) pass++; else fails.push(n + (x !== undefined ? ' -> ' + x : '')); };
const shots = process.argv[2];
const php = spawn('php', [path.join(__dirname, 'madeya_serve.php')], { stdio: ['pipe', 'pipe', 'inherit'], env: { ...process.env, MADEYA_TANK: '1' } });
const base = () => new Promise((ok, no) => { php.stdout.once('data', d => ok(String(d).trim())); php.once('exit', () => no(new Error('no server'))); });
(async () => {
  const B = await base(), b = await chromium.launch();
  // sample cars, once
  const s = await b.newContext(), sp = await s.newPage();
  await sp.goto(B + '/test_as.php?controller_id=1&controller_name=Test+Staff');
  await sp.evaluate(async () => {
    const api = async f => { const d = new FormData(); Object.keys(f).forEach(k => d.append(k, f[k])); return (await fetch('api/index.php', { method: 'POST', body: d })).json(); };
    await api({ action: 'set_fuel_available', liters: 100 });
    for (let i = 1; i <= 5; i++) await api({ action: 'register', plate_number: '1-SD-4000' + i, vehicle_type_id: 3 });
    const q = (await (await fetch('api/index.php?action=get_queue&queue_type=all')).json()).queue;
    await api({ action: 'serve_vehicle', queue_id: q[0].id, fuel_liters: 20 });
  });
  await s.close();
  const views = []; for (const w of process.env.MADEYA_W ? [+process.env.MADEYA_W] : [360, 390, 1440]) for (const theme of ['light', 'dark']) for (const lang of ['en', 'am']) views.push({ w, theme, lang });
  for (const v of views) {
    const N = `${v.w} ${v.theme} ${v.lang}`, file = `${v.w}-${v.theme}-${v.lang}`, am = v.lang === 'am', phone = v.w <= 900;
    const ctx = await b.newContext({ viewport: { width: v.w, height: phone ? 800 : 900 }, deviceScaleFactor: 2, serviceWorkers: 'block' });
    await ctx.addInitScript(([th, l]) => { if (!sessionStorage.getItem('set')) { localStorage.setItem('theme', th); localStorage.setItem('etel_lang', l); sessionStorage.setItem('set', '1'); } }, [v.theme, v.lang]);
    await ctx.route('**/*', r => r.request().url().startsWith(B) ? r.continue() : r.abort());
    const pg = await ctx.newPage(); pg.setDefaultTimeout(5000); const errs = []; pg.on('pageerror', e => errs.push(e.message)); pg.on('dialog', d => d.accept());
    const txt = q => pg.textContent(q);
    const shot = async name => { if (shots) await pg.screenshot({ path: path.join(shots, name + '-' + file + '.png'), fullPage: true }); };
    const go = async k => {
      if (await pg.isVisible(`.am-tab[data-tab="${k}"]`)) await pg.click(`.am-tab[data-tab="${k}"]`);
      else { await pg.click('#amMore'); await pg.click(`[data-more="${k}"]`); }
    };
    const fit = async (name, tab) => {
      const m = await pg.evaluate(tab => { const d = document.documentElement, small = [], cut = [], font = [];
        const vis = e => e.getClientRects().length && !e.closest('svg, iframe, .ov-scroll, details:not([open]) > :not(summary)');
        for (const e of document.querySelectorAll('.am-hdr *, .am-tab-nav *, ' + tab + ' *')) { if (!vis(e)) continue;
          const r = e.getBoundingClientRect(); if (r.right > d.clientWidth + 0.5 || r.left < -0.5) cut.push(e.className || e.tagName);
          if (![...e.childNodes].some(c => c.nodeType === 3 && c.textContent.trim())) continue;
          const s = getComputedStyle(e); if (parseFloat(s.fontSize) < 13) small.push((e.className || e.tagName) + ' ' + s.fontSize); if (!/^"?Outfit/.test(s.fontFamily)) font.push(e.className || e.tagName); }
        const low = [...document.querySelectorAll('.am-hdr button, .am-tab-nav button, ' + tab + ' button, ' + tab + ' summary, ' + tab + ' select, ' + tab + ' input:not([type=checkbox]):not([type=hidden]):not([type=file])')].filter(e => vis(e) && e.getBoundingClientRect().height < 43.9).map(e => (e.id || e.className) + ' "' + e.textContent.trim().slice(0, 20) + '" ' + e.getBoundingClientRect().height);
        return { wide: d.scrollWidth - d.clientWidth, cut: [...new Set(cut)].slice(0, 5), small: [...new Set(small)].slice(0, 5), font: [...new Set(font)].slice(0, 5), low: [...new Set(low)].slice(0, 5) }; }, tab);
      t(`${N}: ${name}: nothing wider than the screen`, m.wide <= 0 && !m.cut.length, m.wide + ' ' + m.cut.join());
      t(`${N}: ${name}: 13px or more, Outfit, 44px to tap`, !m.small.length && !m.font.length && !m.low.length, m.small.concat(m.font, m.low).join(' | '));
    };
    try {
      await pg.goto(B + '/test_as.php?admin_id=1&admin_name=Test+Admin'); await pg.goto(B + '/admin/index.php');
      await pg.waitForSelector('.ov-station'); await pg.evaluate(() => document.fonts.ready);
      t(N + ': words in the chosen language', /[ሀ-፿]/.test(await txt('#ovKpis')) === am);
      t(N + ': four numbers', (await pg.locator('#ovKpis > div').count()) === 4);
      const real = await pg.evaluate(async () => (await (await fetch(API + '?action=get_dashboard_stats')).json()).controllers[0].fuel.remaining);
      t(N + ': fuel left is the station tank', real > 0 && (await txt('.ov-station .ov-num')).trim() === real + ' L', await txt('#ovStations'));
      t(N + ': not enough fuel is shown first, red', (await pg.locator('.ov-alert').count()) === 1 && (await pg.locator('.ov-station .ov-chip.bad').count()) === 1);
      t(N + ': seven days', (await pg.locator('#ovWeek > div').count()) === 7);
      t(N + ': bottom tabs on a phone, all tabs on a computer', (await pg.isVisible('#amMore')) === phone && (await pg.isVisible('.am-tab[data-tab="reports"]')) === !phone);
      if (phone) t(N + ': the tabs are at the bottom', await pg.evaluate(() => Math.abs(document.querySelector('.am-tab-nav').getBoundingClientRect().bottom - innerHeight) < 2));
      await fit('overview', '#dashboardTab'); await shot('overview');
      await pg.click('#dashboardTab summary'); await fit('overview details', '#dashboardTab');
      for (const [k, wait] of [['controllers', '#controllersTableBody td[data-th]'], ['vehicles', '#vehiclesTableBody td[data-th]'], ['queue', '#queueMonitor *'], ['reports', '#dayClosings *'], ['settings', '#settingStationName']]) {
        await go(k); await pg.waitForSelector(wait, { state: 'attached' }); await pg.waitForTimeout(250); await fit(k, '#' + k + 'Tab'); await shot(k);
      }
      await go('dashboard'); await pg.click('.ov-alert'); await pg.waitForFunction(() => /embed=1/.test(document.getElementById('stationFrame').src));
      t(N + ': "Open" on the warning opens that station', await pg.isVisible('#stationFrame'));
      await pg.frameLocator('#stationFrame').locator('#tab-now .st-card').first().waitFor();
      await fit('station', '#stationTab'); await shot('station');
      await go('dashboard'); await pg.click('#ovStations ~ * , .ov-link'); await pg.waitForSelector('#modalContainer input');
      t(N + ': "Add" opens the new station window', true);
    } catch (e) { fails.push(N + ': stopped: ' + e.message.split('\n').slice(0, 3).join(' ') + ' @' + (e.stack.match(/ui_madeya_g8.js:(\d+)/) || [])[1]); }
    t(N + ': no script errors', errs.length === 0, errs.join(' | '));
    await ctx.close();
    if (fails.length > 20) break;
  }
  await b.close();
})().catch(e => fails.push('crash: ' + e.stack.split('\n').slice(0, 3).join(' '))).finally(() => { setTimeout(() => process.exit(), 500);
  php.stdin.end(); console.log(fails.length ? fails.join('\n') + '\n' + fails.length + ' FAILED, ' + pass + ' passed' : 'ALL PASS\n' + pass + ' checks passed'); process.exitCode = fails.length ? 1 : 0;
});
