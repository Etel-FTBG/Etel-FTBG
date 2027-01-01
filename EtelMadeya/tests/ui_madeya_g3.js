// Etel Madeya G3: stations map and one station. Real pages, real API, test database; the map pictures are blocked.
//   NODE_PATH=/opt/node22/lib/node_modules node EtelMadeya/tests/ui_madeya_g3.js [shots-folder]
// MADEYA_W=360 (or 390, 1440) runs one width only, so the three can run side by side. Database: see madeya_testkit.php.
const { chromium } = require('playwright'); const { spawn } = require('child_process'); const path = require('path');
let pass = 0; const fails = []; const t = (n, c, x) => { if (c) pass++; else fails.push(n + (x !== undefined ? ' -> ' + x : '')); };
const shots = process.argv[2];
const php = spawn('php', [path.join(__dirname, 'madeya_serve.php')], { stdio: ['pipe', 'pipe', 'inherit'], env: { ...process.env, MADEYA_STATIONS: '1' } });
const base = () => new Promise((ok, no) => { php.stdout.once('data', d => ok(String(d).trim())); php.once('exit', () => no(new Error('no server'))); });
(async () => {
  const B = await base(), b = await chromium.launch(), origin = new URL(B).origin;
  const views = []; for (const w of process.env.MADEYA_W ? [+process.env.MADEYA_W] : [360, 390, 1440]) for (const theme of ['light', 'dark']) for (const lang of ['en', 'am']) views.push({ w, theme, lang });
  let n = 0;
  for (const v of views) {
    const N = `${v.w} ${v.theme} ${v.lang}`, file = `${v.w}-${v.theme}-${v.lang}`, am = v.lang === 'am', located = n % 2 === 0; n++;
    const ctx = await b.newContext({ viewport: { width: v.w, height: v.w < 500 ? 800 : 900 }, deviceScaleFactor: 2, serviceWorkers: 'block', geolocation: { latitude: 7.055, longitude: 38.475 }, permissions: located ? ['geolocation'] : [] });
    await ctx.addInitScript(([th, l]) => { localStorage.setItem('theme', th); localStorage.setItem('etel_lang', l); }, [v.theme, v.lang]);
    await ctx.route('**/*', r => { const u = r.request().url();
      if (u.includes('/delivery/api/')) return r.abort();   // no Google key in the test: the page uses its own map
      if (u.startsWith(origin + '/delivery/')) return r.fulfill({ path: path.join(__dirname, '..', '..', new URL(u).pathname) }).catch(() => r.abort());
      return u.startsWith(B) ? r.continue() : r.abort(); });
    const pg = await ctx.newPage(); pg.setDefaultTimeout(6000); const errs = []; pg.on('pageerror', e => errs.push(e.message));
    const txt = s => pg.textContent(s), names = () => pg.$$eval('#stnGrid .h-stn b', a => a.map(e => e.textContent));
    const fit = async where => {
      const m = await pg.evaluate(() => { const d = document.documentElement, small = [], font = [], cut = [];
        for (const e of document.querySelectorAll('#mainContent *, .m-tabs *')) { if (!e.getClientRects().length || e.closest('.leaflet-container')) continue;
          const r = e.getBoundingClientRect(); if (r.right > d.clientWidth + 0.5 || r.left < -0.5) cut.push(e.className || e.tagName);
          if (![...e.childNodes].some(c => c.nodeType === 3 && c.textContent.trim())) continue;
          const s = getComputedStyle(e); if (parseFloat(s.fontSize) < 13) small.push((e.className || e.tagName) + ' ' + s.fontSize); if (!/^"?Outfit/.test(s.fontFamily)) font.push(e.className || e.tagName); }
        return { wide: d.scrollWidth - d.clientWidth, small: [...new Set(small)].slice(0, 5), font: [...new Set(font)].slice(0, 5), cut: [...new Set(cut)].slice(0, 5) }; });
      t(`${N}: ${where}: nothing wider than the screen`, m.wide <= 0 && !m.cut.length, m.wide + ' ' + m.cut.join());
      t(`${N}: ${where}: 13px or more, Outfit`, !m.small.length && !m.font.length, m.small.concat(m.font).join(' | '));
      if (shots) await pg.screenshot({ path: path.join(shots, where + '-' + file + '.png') });
    };
    try {
      await pg.goto(B + '/index.php'); await pg.waitForSelector('.m-hero');
      await pg.click('.m-tabs .nav-link[data-page="stations"]'); await pg.waitForSelector('#stnGrid .h-stn'); await pg.waitForSelector('.mad-pin');
      t(N + ': three stations, closed one last', (await names()).length === 3 && (await names())[2] === 'Shut Station', (await names()).join());
      t(N + ': the heading counts the open ones', /2/.test(await txt('#stnHead')), await txt('#stnHead'));
      t(N + ': a pin per station with the cars waiting', (await pg.locator('.mad-pin').count()) === 3 && (await pg.$$eval('.mad-pin', a => a.map(e => e.textContent.trim()).sort().join('|'))).includes('2'));
      t(N + ': closed pin is grey, unknown fuel is not green', (await pg.locator('.mad-pin.closed').count()) === 1 && (await pg.locator('.mad-pin.ok').count()) === 0);
      t(N + ': words in the chosen language', /[ሀ-፿]/.test(await txt('#stnChips')) === am, await txt('#stnChips'));
      const all = await txt('#stnGrid');
      if (located) { await pg.waitForFunction(() => /km/.test(document.getElementById('stnGrid').textContent)); t(N + ': distance when the phone place is allowed', true); }
      else t(N + ': no distance without the phone place', !/\bkm\b/.test(all), all.slice(0, 80));
      await fit('map');
      await pg.click('#stnChips [data-f="open"]'); t(N + ': "Open now" hides the closed one', (await names()).length === 2 && (await pg.locator('.mad-pin').count()) === 2);
      await pg.click('#stnChips [data-f="open"]');
      await pg.click('#stnChips [data-f="fuel"]'); t(N + ': "Has fuel": no reading, no station, and a way back', (await names()).length === 0 && (await pg.locator('#stnShowAll').count()) === 1);
      await pg.click('#stnShowAll'); t(N + ': show all', (await names()).length === 3);
      await pg.fill('#stnSearch', 'lake'); t(N + ': search by station or area', (await names()).join() === 'Lake Station', (await names()).join());
      await pg.fill('#stnSearch', '');
      await pg.locator('#stnGrid .h-stn', { hasText: 'Test Station One' }).click(); await pg.waitForSelector('#stnOne .o-name');
      const one = await txt('#stnOne');
      t(N + ': one station: name, hours, cars, types', one.includes('Test Station One') && one.includes('06:00 - 22:00') && (await pg.locator('#stnOne .o-type').count()) >= 1);
      t(N + ': no data: no wait box, no fuel card', (await pg.locator('#stnOne .o-wait').count()) === 0 && (await pg.locator('#stnOne .o-fuel').count()) === 0);
      t(N + ': today rule', (await pg.locator('#stnOne .o-rule').count()) === 1);
      t(N + ': the list and map are put away', !(await pg.isVisible('#stnGrid')) && !(await pg.isVisible('#stnMap')));
      await fit('one');
      await pg.click('#stnWay'); await pg.waitForSelector('#stnRoute .stn-route-in');
      t(N + ': "Show me the way" draws it on the map', (await pg.isVisible('#stnMap')) && (await txt('#stnRoute')).includes('Test Station One'));
      await pg.click('.m-tabs .nav-link[data-page="home"]'); await pg.click('.m-tabs .nav-link[data-page="stations"]'); await pg.waitForSelector('#stnGrid .h-stn'); await pg.waitForSelector('.mad-pin');
      await pg.locator('#stnGrid .h-stn', { hasText: 'Shut Station' }).click();
      t(N + ': closed station says so', (await pg.locator('#stnOne .o-closed').count()) === 1);
      await pg.click('#stnBack'); t(N + ': back to the map', await pg.isVisible('#stnGrid'));
      await ctx.setOffline(true); await pg.evaluate(() => window.madStationsRefresh()); await pg.waitForSelector('.stn-offline').catch(() => {});
      t(N + ': no signal: keeps the list and says so', (await pg.locator('.stn-offline').count()) === 1 && (await names()).length === 3);
      await ctx.setOffline(false);
      // from Home a station card opens that station
      await pg.goto(B + '/test_as.php?driver_member[name]=Test+Driver&driver_member[phone]=09330000' + (60 + n)); await pg.goto(B + '/index.php');
      await pg.locator('#homeStations .h-stn', { hasText: 'Lake Station' }).click(); await pg.waitForSelector('#stnOne .o-name');
      t(N + ': Home card opens that station', (await txt('#stnOne .o-name')) === 'Lake Station');
    } catch (e) { fails.push(N + ': stopped: ' + e.message.split('\n').slice(0, 3).join(' ') + ' @' + (e.stack.match(/ui_madeya_g3.js:(\d+)/) || [])[1]); }
    t(N + ': no script errors', errs.length === 0, errs.join(' | '));
    await ctx.close();
    if (fails.length > 20) break;
  }
  await b.close();
})().catch(e => fails.push('crash: ' + e.stack.split('\n').slice(0, 3).join(' '))).finally(() => {
  php.stdin.end(); console.log(fails.length ? fails.join('\n') + '\n' + fails.length + ' FAILED, ' + pass + ' passed' : 'ALL PASS\n' + pass + ' checks passed'); process.exitCode = fails.length ? 1 : 0;
});
