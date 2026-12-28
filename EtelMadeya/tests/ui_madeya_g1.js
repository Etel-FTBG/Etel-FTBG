// Etel Madeya G1: the new frame of the driver page (header, bottom tabs, first visit, Account), one plate drawing, no sideways scroll.
//   NODE_PATH=/opt/node22/lib/node_modules node EtelMadeya/tests/ui_madeya_g1.js [shots-folder]
// MADEYA_W=360 (or 390, 1440) runs one width only, so the three can run side by side. Database: see madeya_testkit.php.
const { chromium } = require('playwright'); const { spawn } = require('child_process'); const path = require('path');
let pass = 0; const fails = []; const t = (n, c, x) => { if (c) pass++; else fails.push(n + (x !== undefined ? ' -> ' + x : '')); };
const shots = process.argv[2];
const php = spawn('php', [path.join(__dirname, 'madeya_serve.php')], { stdio: ['pipe', 'pipe', 'inherit'] });
const base = () => new Promise((ok, no) => { php.stdout.once('data', d => ok(String(d).trim())); php.once('exit', () => no(new Error('no server'))); });
(async () => {
  const B = await base(), b = await chromium.launch(); let n = 0;
  const views = []; for (const w of process.env.MADEYA_W ? [+process.env.MADEYA_W] : [360, 390, 1440]) for (const theme of ['light', 'dark']) for (const lang of ['en', 'am']) views.push({ w, theme, lang });
  for (const v of views) {
    const N = `${v.w} ${v.theme} ${v.lang}`, file = `${v.w}-${v.theme}-${v.lang}`, am = v.lang === 'am';
    const ctx = await b.newContext({ viewport: { width: v.w, height: v.w < 500 ? 800 : 900 }, deviceScaleFactor: 2, serviceWorkers: 'block' });
    await ctx.addInitScript(([th, l]) => { if (!sessionStorage.getItem('set')) { localStorage.setItem('theme', th); localStorage.setItem('etel_lang', l); sessionStorage.setItem('set', '1'); } }, [v.theme, v.lang]);
    // the two shared Etel scripts of /delivery are served from the repo, as on the live site
    await ctx.route('**/*', r => {
      const u = r.request().url(), origin = new URL(B).origin;
      if (u.startsWith(origin + '/delivery/')) return r.fulfill({ path: path.join(__dirname, '..', '..', new URL(u).pathname) }).catch(() => r.abort());
      return u.startsWith(B) ? r.continue() : r.abort();
    });
    const pg = await ctx.newPage(); pg.setDefaultTimeout(7000); const errs = []; pg.on('pageerror', e => errs.push(e.message));
    await pg.goto(B + '/index.php', { waitUntil: 'load' }); await pg.waitForSelector('.mad-hero');
    await pg.evaluate(() => document.fonts.ready); await pg.waitForTimeout(200);
    const look = () => pg.evaluate(() => {
      const d = document.documentElement, small = [], font = [];
      for (const e of document.querySelectorAll('body *')) {
        if (!e.getClientRects().length || ![...e.childNodes].some(c => c.nodeType === 3 && c.textContent.trim())) continue;
        const s = getComputedStyle(e); if (s.visibility === 'hidden') continue;
        if (parseFloat(s.fontSize) < 13) small.push((e.className || e.tagName) + ' ' + s.fontSize);
        if (!/^"?Outfit/.test(s.fontFamily)) font.push((e.className || e.tagName) + ' ' + s.fontFamily.slice(0, 20));
      }
      const floating = [...document.querySelectorAll('body *')].filter(e => getComputedStyle(e).position === 'fixed' && e.getClientRects().length && !e.closest('.m-tabs')).map(e => e.id || e.className);
      return { wide: d.scrollWidth - d.clientWidth, small: [...new Set(small)].slice(0, 6), font: [...new Set(font)].slice(0, 6), floating };
    });
    const check = async (where, strict) => {
      const m = await look();
      t(`${N}: ${where}: nothing wider than the screen`, m.wide <= 0, m.wide);
      t(`${N}: ${where}: no floating buttons`, m.floating.length === 0, m.floating.join());
      if (strict) { t(`${N}: ${where}: text 13px or more`, m.small.length === 0, m.small.join(' | ')); t(`${N}: ${where}: Outfit font`, m.font.length === 0, m.font.join(' | ')); }
      if (shots) await pg.screenshot({ path: path.join(shots, where + '-' + file + '.png') });
    };
    t(N + ': the first visit starts at the very top', (await pg.evaluate(() => document.querySelector('.m-hero') ? Math.round(document.querySelector('.m-hero').getBoundingClientRect().top) : -1)) === 0);
    await check('home', true);
    t(N + ': Outfit is really loaded', await pg.evaluate(() => [...document.fonts].some(f => f.family.replace(/"/g, '') === 'Outfit' && f.status === 'loaded')));
    const home = await pg.textContent('#mainContent');
    t(N + ': first visit: check, sign in, three steps, staff', (await pg.locator('#mainContent .m-btn').count()) === 2 && (await pg.locator('.m-steps li').count()) === 3 && (await pg.locator('#mainContent a[href="controller.php"]').count()) === 1);
    t(N + ': language of the first visit', /[ሀ-፿]/.test(home) === am, home.slice(0, 60));
    const tabs = await pg.evaluate(() => [...document.querySelectorAll('.m-tabs .nav-link')].map(e => { const r = e.getBoundingClientRect(); return { h: r.height, b: Math.round(innerHeight - r.bottom), on: e.classList.contains('active') }; }));
    t(N + ': four tabs at the bottom, 44px or more', tabs.length === 4 && tabs.every(x => x.h >= 44 && x.b >= 0 && x.b < 12) && tabs[0].on, JSON.stringify(tabs));
    const tab = p => pg.click(`.m-tabs .nav-link[data-page="${p}"]`);
    await tab('account'); await pg.waitForSelector('#accountPage', { state: 'visible' });
    await check('account', true);
    t(N + ': Account replaces the page', !(await pg.isVisible('#mainContent')) && (await pg.isVisible('.m-top')));
    const rows = await pg.evaluate(() => [...document.querySelectorAll('#accountPage .m-row')].filter(e => e.getClientRects().length).map(e => e.getBoundingClientRect().height));
    t(N + ': account rows are easy to tap', rows.length >= 5 && rows.every(h => h >= 44), rows.join());
    t(N + ': one language choice in Account', await pg.evaluate(() => { const p = [...document.querySelectorAll('#etel-lang-btn, #langBtn')].filter(e => e.getClientRects().length); return p.length >= 1 && p.every(e => e.closest('#accountPage')); }));
    await pg.click('#accTheme'); const now = await pg.getAttribute('html', 'data-mp-theme');
    t(N + ': the theme switch works and keeps its words', now === (v.theme === 'light' ? 'dark' : 'light') && (await pg.textContent('#accTheme')).trim().length > 3, now);
    await pg.click('#accTheme');
    await pg.click('#accountPage [data-go="about"]'); await check('about', true);
    await tab('home'); await pg.click('#mainContent .m-btn.gold'); await pg.waitForSelector('#checkPlate');
    await check('check', false);
    await pg.fill('#checkPlate', '10002'); await pg.press('#checkPlate', 'Enter'); await pg.waitForSelector('#activeQueueSection table');
    await check('turn', false);
    const plate = await pg.evaluate(() => { const p = document.querySelector('#positionResult .plate'); if (!p) return null; const i = p.querySelector('i'), s = getComputedStyle(i); return { cat: i.textContent, rest: p.querySelector('span').textContent, bg: s.backgroundColor, w: p.scrollWidth - p.clientWidth }; });
    t(N + ': one plate drawing: color block, region and number', plate && plate.cat === '2' && plate.rest === 'SD 10002' && plate.bg === 'rgb(30, 79, 168)' && plate.w <= 1, JSON.stringify(plate));
    await tab('stations'); await pg.waitForSelector('.stn-card, #stnGrid *'); await check('stations', false);
    await pg.goto(B + '/test_as.php?driver_member[name]=Test+Driver&driver_member[phone]=09330000' + (10 + n)); await pg.goto(B + '/index.php');
    await tab('mine'); await pg.waitForSelector('#mineCats'); await check('mine', false);
    t(N + ': signed in: the first page offers My cars', await (async () => { await tab('home'); return (await pg.locator('#mainContent .m-btn.navy[data-go="mine"]').count()) === 1; })());
    t(N + ': no script errors', errs.length === 0, errs.join(' | ')); n++;
    await ctx.close();
  }
  await b.close();
})().catch(e => fails.push('crash: ' + e.stack.split('\n').slice(0, 3).join(' '))).finally(() => {
  php.stdin.end(); console.log(fails.length ? fails.join('\n') + '\n' + fails.length + ' FAILED, ' + pass + ' passed' : 'ALL PASS\n' + pass + ' checks passed'); process.exitCode = fails.length ? 1 : 0;
});
