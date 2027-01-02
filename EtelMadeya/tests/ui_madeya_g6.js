// Etel Madeya G6: the staff "Add a car" screen. Real pages, real API, test database.
//   NODE_PATH=/opt/node22/lib/node_modules node EtelMadeya/tests/ui_madeya_g6.js [shots-folder]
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
    const list = async () => (await pg.evaluate(async () => (await (await fetch(API + '&action=get_queue&queue_type=all')).json()).queue));
    const answer = k => pg.waitForSelector('#adAnswer.' + k);
    const key = async s => { for (const c of s) await pg.click(`#adKeys [data-k="${c}"]`); };
    const shot = async name => { if (shots) { await pg.evaluate(() => window.scrollTo(0, 0)); await pg.screenshot({ path: path.join(shots, name + '-' + file + '.png') }); } };
    const fit = async name => {
      const m = await pg.evaluate(() => { const d = document.documentElement, small = [], cut = [], font = [];
        for (const e of document.querySelectorAll('#tab-register *')) { if (!e.getClientRects().length || e.closest('.st-more, .mc-fb, svg')) continue;
          if (e.tagName !== 'INPUT' && e.scrollWidth > e.clientWidth + 1 && e.closest('#vtypeGrid button')) cut.push('type ' + e.textContent);
          const r = e.getBoundingClientRect(); if (r.right > d.clientWidth + 0.5 || r.left < -0.5) cut.push(e.className || e.tagName);
          if (e.scrollWidth > e.clientWidth + 1 && e.tagName === 'BUTTON') cut.push('text ' + e.textContent);
          if (![...e.childNodes].some(c => c.nodeType === 3 && c.textContent.trim())) continue;
          const s = getComputedStyle(e); if (parseFloat(s.fontSize) < 13) small.push((e.className || e.tagName) + ' ' + s.fontSize); if (!/^"?Outfit/.test(s.fontFamily)) font.push(e.className || e.tagName); }
        const low = [...document.querySelectorAll('#tab-register button, #tab-register input, #tab-register summary')].filter(e => e.getClientRects().length && (e.getBoundingClientRect().height < 44 || e.getBoundingClientRect().width < 44)).map(e => e.className || e.id || e.textContent);
        return { wide: d.scrollWidth - d.clientWidth, cut: [...new Set(cut)].slice(0, 5), small: [...new Set(small)].slice(0, 5), font: [...new Set(font)].slice(0, 5), low: [...new Set(low)].slice(0, 5) }; });
      t(`${N}: ${name}: nothing wider than the screen`, m.wide <= 0 && !m.cut.length, m.wide + ' ' + m.cut.join());
      t(`${N}: ${name}: 13px or more, Outfit, 44px to tap`, !m.small.length && !m.font.length && !m.low.length, m.small.concat(m.font, m.low).join(' | '));
    };
    try {
      await pg.goto(B + '/test_as.php?controller_id=1&controller_name=Test+Staff'); await pg.goto(B + '/controller.php');
      await pg.waitForSelector('#addCarBtn'); await pg.evaluate(() => document.fonts.ready); await pg.click('#addCarBtn');
      await pg.waitForSelector('#vtypeGrid button');
      const num = String(20000 + n * 7), car = '1-SD-' + num;
      t(N + ': words in the chosen language', /[ሀ-፿]/.test(await txt('#mcRegBtn')) === am);
      t(N + ': no vehicle type is chosen for the staff', (await pg.locator('#vtypeGrid button.sel').count()) === 0);
      await pg.click('#mcRegBtn'); t(N + ': nothing chosen: says what is missing', await pg.isVisible('#mcFb.err'));
      await pg.click('#regCats .pcat[data-c="1"]'); await pg.click('#regRegs .preg[data-c="SD"]'); await key(num);
      t(N + ': the plate is drawn while typing', (await txt('#adCat')) === '1' && (await txt('#adReg')) === 'SD' && (await pg.inputValue('#regPlate')) === num);
      await pg.click('#adKeys [data-k="del"]'); t(N + ': delete key', (await pg.inputValue('#regPlate')) === num.slice(0, -1)); await key(num.slice(-1));
      await pg.click('#mcRegBtn'); t(N + ': no type: not added', (await list()).every(x => x.plate_number !== car));
      await pg.click('#vtypeGrid button[data-id="3"]'); await answer('ok');
      t(N + ': "can fuel today" before saving, and nothing is added yet', (await txt('#adAnswer')).length > 10 && (await list()).every(x => x.plate_number !== car));
      await fit('add'); await shot('add');
      const seen = s => pg.evaluate(s => { const r = document.querySelector(s).getBoundingClientRect(); return r.top >= 0 && r.bottom <= innerHeight + 0.5; }, s);
      await pg.evaluate(() => window.scrollTo(0, 0));
      const barTop = await pg.evaluate(() => document.querySelector('.ad-bar').getBoundingClientRect().top);
      t(N + ': plate and all keys are seen together', (await seen('#adPlate')) && (await pg.evaluate(() => document.querySelector('#adKeys').getBoundingClientRect().bottom)) <= barTop);
      t(N + ': the answer and Add are always on screen', (await seen('#adAnswer')) && (await seen('#mcRegBtn')) && !(await pg.isVisible('.st-tabs')));
      await pg.click('#regRegs .pmore'); t(N + ': all 15 regions under "More"', (await pg.locator('#regRegs .preg').count()) === 15);
      await pg.click('#regRegs .preg[data-c="DD"]'); t(N + ': the chosen region stays in view', (await pg.locator('#regRegs .preg[data-c="DD"].sel').count()) === 1 && (await pg.locator('#regRegs .preg').count()) === 4);
      await pg.click('#regRegs .pmore'); await pg.click('#regRegs .preg[data-c="SD"]'); await answer('ok');
      await pg.click('#mcRegBtn'); await pg.waitForFunction(() => /Registered/.test(document.getElementById('mcFbMsg').textContent));
      t(N + ': added to the queue', (await list()).filter(x => x.plate_number === car).length === 1);
      t(N + ': the form is empty for the next car', (await pg.inputValue('#regPlate')) === '' && (await pg.locator('#vtypeGrid button.sel').count()) === 0);
      // the same car again: a clear "no" before saving
      await key(num); await pg.click('#vtypeGrid button[data-id="3"]'); await answer('bad');
      t(N + ': already in the queue is said before saving', (await txt('#adAnswer b')).length > 3);
      await shot('refused');
      await pg.click('#mcRegBtn'); await pg.waitForSelector('#wrongTypeAlert'); t(N + ': adding is still refused by the server', (await list()).filter(x => x.plate_number === car).length === 1); await pg.click('#wrongTypeAlert .wt-btn');
      // same number, other colour: look at the car and confirm
      await pg.click('#regCats .pcat[data-c="2"]'); await answer('warn');
      await pg.click('#mcRegBtn'); await pg.waitForSelector('.cf-no'); await pg.click('.cf-no'); t(N + ': twin plate: "no" adds nothing', (await list()).every(x => x.plate_number !== '2-SD-' + num));
      await pg.click('#mcRegBtn'); await pg.waitForSelector('.cf-yes'); await pg.click('.cf-yes'); await pg.waitForFunction(() => /Registered/.test(document.getElementById('mcFbMsg').textContent));
      t(N + ': twin plate: confirmed and added', (await list()).some(x => x.plate_number === '2-SD-' + num));
      // an answer for an older number is never shown for the new one
      await ctx.setOffline(true); await key('4'); await pg.click('#vtypeGrid button[data-id="3"]'); await pg.waitForSelector('#adAnswer.warn');
      t(N + ': no connection: says it could not check', (await txt('#adAnswer')).length > 5 && !(await pg.isVisible('#adAnswer.ok')));
      await ctx.setOffline(false); await key('5'); await answer('ok');
      await pg.click('#adKeys [data-k="del"]'); await pg.click('#adKeys [data-k="del"]'); t(N + ': empty number: no answer', await pg.isVisible('#adAnswer.hint'));
      await pg.click('#tab-register .st-back button'); t(N + ': back brings the tabs again', await pg.isVisible('.st-tabs')); await pg.click('#addCarBtn');
      // the VIP form keeps its own plate buttons
      await pg.click('#tab-register .st-more button'); await pg.waitForSelector('#vipCats .pcat'); t(N + ': Add a VIP car still has its buttons', (await pg.locator('#vipRegs .preg').count()) === 15);
    } catch (e) { fails.push(N + ': stopped: ' + e.message.split('\n').slice(0, 3).join(' ') + ' @' + (e.stack.match(/ui_madeya_g6.js:(\d+)/) || [])[1]); }
    t(N + ': no script errors', errs.length === 0, errs.join(' | '));
    await ctx.close();
    if (fails.length > 20) break;
  }
  await b.close();
})().catch(e => fails.push('crash: ' + e.stack.split('\n').slice(0, 3).join(' '))).finally(() => {
  php.stdin.end(); console.log(fails.length ? fails.join('\n') + '\n' + fails.length + ' FAILED, ' + pass + ' passed' : 'ALL PASS\n' + pass + ' checks passed'); process.exitCode = fails.length ? 1 : 0;
});
