// Etel Madeya G7: the staff Fuel and Reports screens. Real pages, real API, test database.
//   NODE_PATH=/opt/node22/lib/node_modules node EtelMadeya/tests/ui_madeya_g7.js [shots-folder]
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
    const pg = await ctx.newPage(); pg.setDefaultTimeout(6000); const errs = []; pg.on('pageerror', e => errs.push(e.message));
    const txt = s => pg.textContent(s);
    const api = f => pg.evaluate(async f => { const d = new FormData(); Object.keys(f).forEach(k => d.append(k, f[k])); return (await fetch(API, { method: 'POST', body: d })).json(); }, f);
    const stats = async () => pg.evaluate(async () => (await (await fetch(API + '&action=get_stats')).json()).stats);
    const has = (sel, s) => pg.waitForFunction(([sel, s]) => document.querySelector(sel) && document.querySelector(sel).textContent.includes(s), [sel, s]);
    const shot = async name => { if (shots) { await pg.evaluate(() => { const e = document.getElementById('notification'); if (e) e.style.display = 'none'; window.scrollTo(0, 0); }); await pg.screenshot({ path: path.join(shots, name + '-' + file + '.png'), fullPage: v.w < 500 }); } };
    const fit = async (name, tab) => {
      const m = await pg.evaluate(tab => { const d = document.documentElement, small = [], cut = [], font = [];
        for (const e of document.querySelectorAll(tab + ' *')) { if (!e.getClientRects().length || e.closest('svg')) continue;
          const r = e.getBoundingClientRect(); if (r.right > d.clientWidth + 0.5 || r.left < -0.5) cut.push(e.className || e.tagName);
          if (![...e.childNodes].some(c => c.nodeType === 3 && c.textContent.trim())) continue;
          const s = getComputedStyle(e); if (parseFloat(s.fontSize) < 13) small.push((e.className || e.tagName) + ' ' + s.fontSize); if (!/^"?Outfit/.test(s.fontFamily)) font.push(e.className || e.tagName); }
        const low = [...document.querySelectorAll(tab + ' button, ' + tab + ' input, ' + tab + ' a')].filter(e => e.getClientRects().length && e.getBoundingClientRect().height < 44).map(e => e.id || e.className);
        return { wide: d.scrollWidth - d.clientWidth, cut: [...new Set(cut)].slice(0, 5), small: [...new Set(small)].slice(0, 5), font: [...new Set(font)].slice(0, 5), low: [...new Set(low)].slice(0, 5) }; }, tab);
      t(`${N}: ${name}: nothing wider than the screen`, m.wide <= 0 && !m.cut.length, m.wide + ' ' + m.cut.join());
      t(`${N}: ${name}: 13px or more, Outfit, 44px to tap`, !m.small.length && !m.font.length && !m.low.length, m.small.concat(m.font, m.low).join(' | '));
    };
    try {
      await pg.goto(B + '/test_as.php?controller_id=1&controller_name=Test+Staff'); await pg.goto(B + '/controller.php');
      await pg.waitForSelector('#addCarBtn'); await pg.evaluate(() => document.fonts.ready);
      await pg.click('.st-tabs [data-tab="fuel"]'); await pg.waitForSelector('#fcStatus');
      t(N + ': words in the chosen language', /[ሀ-፿]/.test(await txt('#fuDel')) === am);
      if (n === 1) { t(N + ': no reading yet: no liter number and no tank picture', (await pg.locator('.fu-glass').count()) === 0 && !/\d/.test(await txt('#fcStatus')), await txt('#fcStatus')); await shot('fuel-empty'); }
      // a delivery
      await pg.click('#fuDel'); t(N + ': the liters box starts empty', (await pg.inputValue('#fcDelL')) === '');
      await pg.click('.st-sheet [type=submit]'); t(N + ': empty liters are not saved', (await pg.locator('.st-sheet').count()) === 1 && (await txt('.st-err')).length > 3);
      await pg.fill('#fcDelL', '1000'); await pg.fill('#fcSup', 'Test depot'); await shot('delivery'); await pg.click('.st-sheet [type=submit]');
      await pg.waitForSelector('.st-sheet', { state: 'detached' }); await pg.waitForFunction(() => { const r = document.querySelector('#fcList .fu-row'); return r && r.textContent.includes('Test depot'); }); await pg.waitForSelector('.fu-glass');
      t(N + ': the delivery is listed', (await txt('#fcList .fu-row')).includes('+1,000 L'));
      // a tank reading
      await pg.click('#fuRead'); await pg.fill('#fcInput', '900'); await pg.click('.st-sheet [type=submit]'); await has('#fcStatus', '900 L');
      t(N + ': the reading is what is left, 100% of it', (await stats()).fuel.remaining === 900 && (await txt('.fu-glass b')) === '100%');
      const cars = [1, 2, 3].map(i => '1-SD-' + (30000 + n * 10 + i));
      for (const c of cars) await api({ action: 'register', plate_number: c, vehicle_type_id: 3 });
      const q = (await pg.evaluate(async () => (await (await fetch(API + '&action=get_queue&queue_type=all')).json()).queue));
      for (const c of cars.slice(0, 2)) await api({ action: 'serve_vehicle', queue_id: q.find(x => x.plate_number === c).id, fuel_liters: 12.5 });
      await pg.evaluate(() => loadStats()); await has('#fcStatus', '875 L');
      t(N + ': end of day shows the counts', /\d/.test(await txt('#dayCard p')));
      await fit('fuel', '#tab-fuel'); await shot('fuel');
      // reports
      await pg.click('.st-tabs [data-tab="report"]'); await has('#reportTableBody', cars[0].slice(-5));
      t(N + ': served cars with their real liters', (await txt('#reportTableBody')).includes('12.5 L'));
      t(N + ': totals', (await pg.locator('#reportLiters > div').count()) === 3);
      t(N + ': the date is today on this phone', (await pg.inputValue('#reportDate')) === await pg.evaluate(() => { const d = new Date(); return new Date(d - d.getTimezoneOffset() * 6e4).toISOString().slice(0, 10); }));
      await fit('reports', '#tab-report'); await shot('reports');
      await pg.fill('#reportSearch', cars[1].slice(-5));
      t(N + ': search says the plate was already served', (await pg.isVisible('#reportMatchAlert')) && (await pg.locator('#reportTableBody .fu-row').count()) === 1);
      await pg.fill('#reportSearch', '99999'); t(N + ': no match is said', (await pg.locator('#reportTableBody .fu-row').count()) === 0 && !(await pg.isVisible('#reportMatchAlert')));
      await pg.fill('#reportSearch', '');
      await pg.fill('#reportDate', '2020-01-01'); await pg.waitForFunction(() => !document.querySelector('#reportTableBody .fu-row') && document.querySelector('#reportTableBody .st-note'));
      t(N + ': an empty day, and the print link follows the date', (await pg.getAttribute('#reportPrint', 'href')).endsWith('2020-01-01'));
      // no signal
      await pg.click('.st-tabs [data-tab="fuel"]'); await pg.waitForSelector('#fuDel'); await ctx.setOffline(true);
      await pg.click('#fuDel'); await pg.fill('#fcDelL', '5'); await pg.click('.st-sheet [type=submit]');
      await pg.waitForFunction(() => document.querySelector('.st-err').textContent.length > 3); t(N + ': no signal: the window stays and says so', (await pg.locator('.st-sheet').count()) === 1);
      await ctx.setOffline(false); await pg.click('.st-cancel');
      if (n === views.length) {
        await pg.click('#dayBtn'); await pg.click('.st-cancel'); t(N + ': closing can be cancelled', !(await stats()).day.closed);
        await pg.click('#dayBtn'); await shot('close'); await pg.click('.st-sheet [type=submit]'); await pg.waitForSelector('#dayBtn', { state: 'detached' });
        t(N + ': the day is closed', (await stats()).day.closed && (await pg.isVisible('#dayCard a')));
        await shot('closed');
      }
    } catch (e) { fails.push(N + ': stopped: ' + e.message.split('\n').slice(0, 3).join(' ') + ' @' + (e.stack.match(/ui_madeya_g7.js:(\d+)/) || [])[1]); }
    t(N + ': no script errors', errs.length === 0, errs.join(' | '));
    await ctx.close();
    if (fails.length > 20) break;
  }
  await b.close();
})().catch(e => fails.push('crash: ' + e.stack.split('\n').slice(0, 3).join(' '))).finally(() => {
  php.stdin.end(); console.log(fails.length ? fails.join('\n') + '\n' + fails.length + ' FAILED, ' + pass + ' passed' : 'ALL PASS\n' + pass + ' checks passed'); process.exitCode = fails.length ? 1 : 0;
});
