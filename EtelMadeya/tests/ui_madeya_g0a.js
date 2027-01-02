// Etel Madeya G0a: the staff page asks before it adds a car with the same region and number. Real pages, real API, test database.
// MADEYA_W=360 (or 390, 1440) runs one width only, so the three can run side by side.
//   NODE_PATH=/opt/node22/lib/node_modules node EtelMadeya/tests/ui_madeya_g0a.js [shots-folder]     (database: see madeya_testkit.php)
const { chromium } = require('playwright'); const { spawn } = require('child_process'); const path = require('path');
let pass = 0; const fails = []; const t = (n, c, x) => { if (c) pass++; else fails.push(n + (x !== undefined ? ' -> ' + x : '')); };
const shots = process.argv[2];
const php = spawn('php', [path.join(__dirname, 'madeya_serve.php')], { stdio: ['pipe', 'pipe', 'inherit'] });
const base = () => new Promise((ok, no) => { php.stdout.once('data', d => ok(String(d).trim())); php.once('exit', () => no(new Error('no server'))); });
(async () => {
  const B = await base(), b = await chromium.launch(); let n = 0;
  const views = []; for (const w of process.env.MADEYA_W ? [+process.env.MADEYA_W] : [360, 390, 1440]) for (const theme of ['light', 'dark']) for (const lang of ['en', 'am']) views.push({ w, theme, lang });
  for (const v of views) {
    const N = `${v.w} ${v.theme} ${v.lang}`, file = `${v.w}-${v.theme}-${v.lang}`;
    const ctx = await b.newContext({ viewport: { width: v.w, height: v.w < 500 ? 800 : 900 }, deviceScaleFactor: 2, serviceWorkers: 'block' });
    await ctx.addInitScript(([th, l]) => { localStorage.setItem('theme', th); localStorage.setItem('etel_lang', l); }, [v.theme, v.lang]);
    await ctx.route('**/*', r => r.request().url().indexOf(B) === 0 ? r.continue() : r.abort());
    const pg = await ctx.newPage(); const errs = []; pg.on('pageerror', e => errs.push(e.message)); pg.on('dialog', d => d.accept());
    await pg.goto(B + '/test_as.php?controller_id=1&controller_name=Test+Staff'); await pg.goto(B + '/controller.php', { waitUntil: 'load' });
    await pg.waitForSelector('#vtypeGrid button', { state: 'attached' }); await pg.click('#addCarBtn');   // G5: Add a car opens from Now
    const wide = () => pg.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    const wide0 = await wide(); t(N + ': the page is not wider than the screen', wide0 <= 0, wide0);
    const fill = async (cat, digits) => {
      await pg.click(`#regCats .pcat[data-c="${cat}"]`); await pg.click('#regRegs .preg[data-c="SD"]'); await pg.fill('#regPlate', digits);
      await pg.evaluate(() => { const g = document.querySelectorAll('#vtypeGrid button')[2]; if (g) g.click(); }); await pg.click('#mcRegBtn');
    };
    const count = async p => (await pg.evaluate(async () => (await (await fetch(API + '&action=get_queue&queue_type=all')).json()).queue.map(q => q.plate_number))).filter(x => x === p).length;
    const cat = n % 2 ? 3 : 5, mine = cat + '-SD-10001';
    await fill(cat, '10001');
    const seen = await pg.waitForSelector('.cf-box', { timeout: 4000 }).then(() => true, () => false);
    t(N + ': the question is shown', seen);
    if (seen) {
      const m = await pg.evaluate(() => {
        const x = document.querySelector('.cf-box'), r = x.getBoundingClientRect(), px = e => parseFloat(getComputedStyle(e).fontSize);
        const small = [...x.querySelectorAll('p,small,span,b,button')].filter(e => e.textContent.trim() && px(e) < 13).map(e => e.className || e.tagName);
        return { l: r.left, r: innerWidth - r.right, t: r.top, b: innerHeight - r.bottom, yes: x.querySelector('.cf-yes').offsetHeight, no: x.querySelector('.cf-no').offsetHeight, small, inner: [...x.querySelectorAll('.cf-body,.cf-act,.cf-head')].some(e => e.scrollWidth > e.clientWidth), focusNo: document.activeElement.className, text: x.textContent };
      });
      t(N + ': the box is inside the screen', m.l >= 0 && m.r >= 0 && m.t >= 0 && m.b >= 0 && !m.inner, JSON.stringify(m));
      t(N + ': the question makes nothing wider', (await wide()) <= wide0);
      t(N + ': text is 13px or more', m.small.length === 0, m.small.join());
      t(N + ': big buttons', m.yes >= 60 && m.no >= 44, m.yes + '/' + m.no);
      t(N + ': starts on the safe button', m.focusNo === 'cf-no');
      t(N + ': shows the station', m.text.includes('Test Station One'));
      t(N + ': language', /[\u1200-\u137f]/.test(m.text.replace('Test Station One', '')) === (v.lang === 'am'));
      if (shots) await pg.screenshot({ path: path.join(shots, 'one-' + file + '.png') });
      await pg.keyboard.press('Escape'); await pg.waitForSelector('.cf-box', { state: 'detached' });
      t(N + ': "no" adds nothing', (await count(mine)) === 0);
      await pg.click('#mcRegBtn'); await pg.waitForSelector('.cf-yes'); await pg.click('.cf-yes');
      await pg.waitForFunction(() => /Registered/.test(document.getElementById('mcFbMsg').textContent), null, { timeout: 4000 }).catch(() => {});
      t(N + ': "yes" adds the car once', (await count(mine)) === 1, await pg.textContent('#mcFbMsg'));
      await pg.click('#mcRegBtn'); await fill(cat, '10001');
      t(N + ': the same plate still gets the red warning', await pg.waitForSelector('.wt-box', { timeout: 4000 }).then(() => true, () => false)); await pg.click('.wt-btn');

      // file import: one clean car, two to look at; tick only one of them
      await pg.click('#tab-register [data-tab=duplicates]'); const c = 20000 + n * 2;
      await pg.setInputFiles('#impFileInput', { name: 'cars.txt', mimeType: 'text/plain', buffer: Buffer.from(`3-SD-10002\n1-SD-${c}\n2-SD-10003\n1-SD-10001`) });
      await pg.waitForSelector('#impControls', { state: 'visible' });
      await pg.selectOption('#impVehicleType', { index: 3 }); await pg.click('.imp-check-btn'); await pg.waitForSelector('#impResults', { state: 'visible' });
      t(N + ': the check marks the cars to look at', (await pg.locator('.imp-badge-ask').count()) === 2 && (await pg.textContent('#impClean')) === '3', await pg.textContent('#impDupBody'));
      await pg.click('#impImportBtn'); await pg.waitForSelector('.cf-tick');
      t(N + ': nothing is ticked at the start', (await pg.locator('.cf-tick').count()) === 2 && (await pg.locator('.cf-tick input:checked').count()) === 0);
      if (shots) await pg.screenshot({ path: path.join(shots, 'list-' + file + '.png') });
      await pg.locator('.cf-tick').first().click(); await pg.click('.cf-yes');
      await pg.waitForSelector('#impImportFb.ok', { timeout: 4000 }).catch(() => {});
      t(N + ': only the ticked car and the clean car are added', (await count('3-SD-10002')) === 1 && (await count('2-SD-10003')) === 0 && (await count('1-SD-' + c)) === 1);

      // put the test back
      await pg.evaluate(async ps => { const q = (await (await fetch(API + '&action=get_queue&queue_type=all')).json()).queue; for (const x of q) if (ps.includes(x.plate_number)) { const f = new FormData(); f.append('action', 'remove_from_queue'); f.append('queue_id', x.id); await fetch(API, { method: 'POST', body: f }); } }, [mine, '3-SD-10002']);
      if (n === 0) {
        await pg.click('.st-tabs [data-tab=now]'); await pg.click('#addCarBtn'); await ctx.clearCookies(); await fill(1, '77777');
        await pg.waitForFunction(() => document.getElementById('mcFbMsg').textContent.includes('sign'), null, { timeout: 4000 }).catch(() => {});
        t('signed out: the page says so', /sign in again/.test(await pg.textContent('#mcFbMsg')), await pg.textContent('#mcFbMsg'));
      }
    }
    t(N + ': no script errors', errs.length === 0, errs.join(' | ')); n++;
    await ctx.close();
  }
  await b.close();
})().catch(e => fails.push('crash: ' + e.stack)).finally(() => {
  php.stdin.end(); console.log(fails.length ? fails.join('\n') + '\n' + fails.length + ' FAILED, ' + pass + ' passed' : 'ALL PASS\n' + pass + ' checks passed'); process.exitCode = fails.length ? 1 : 0;
});
