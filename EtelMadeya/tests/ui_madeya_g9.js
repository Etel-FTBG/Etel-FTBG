// Etel Madeya G9: "tell me when 3 cars are left", Install, and the Admin SMS card. Real pages, real API, test database.
//   NODE_PATH=/opt/node22/lib/node_modules node EtelMadeya/tests/ui_madeya_g9.js [shots-folder]
// The phone's alert service is pretended; no real message is sent. MADEYA_W=360 (or 390, 1440) runs one width only.
const { chromium } = require('playwright'); const { spawn } = require('child_process'); const path = require('path'); const os = require('os');
let pass = 0; const fails = []; const t = (n, c, x) => { if (c) pass++; else fails.push(n + (x !== undefined ? ' -> ' + x : '')); };
const shots = process.argv[2];
const php = spawn('php', [path.join(__dirname, 'madeya_serve.php')], { stdio: ['pipe', 'pipe', 'inherit'], env: { ...process.env, MADEYA_ALERT_LOG: path.join(os.tmpdir(), 'madeya_ui_g9.log') } });
const base = () => new Promise((ok, no) => { php.stdout.once('data', d => ok(String(d).trim())); php.once('exit', () => no(new Error('no server'))); });
(async () => {
  const B = await base(), b = await chromium.launch();
  const s = await b.newContext(), sp = await s.newPage();
  await sp.goto(B + '/test_as.php?controller_id=1&controller_name=Test+Staff&admin_id=1&admin_name=Boss');
  const key = await sp.evaluate(async () => {
    const api = async (u, f) => { const d = new FormData(); Object.keys(f).forEach(k => d.append(k, f[k])); return (await fetch(u, { method: 'POST', body: d })).json(); };
    for (let i = 1; i <= 9; i++) await api('api/index.php', { action: 'register', plate_number: '1-SD-5000' + i, vehicle_type_id: 3 });
    await api('admin/api.php', { action: 'save_alert_config', sms_on: 1, sms_key: 'TEST-KEY', limit: 500 });
    return (await (await fetch('api/index.php?action=alert_status')).json()).key;
  });
  t('the server made its alert key', (key || '').length > 80);
  const views = []; for (const w of process.env.MADEYA_W ? [+process.env.MADEYA_W] : [360, 390, 1440]) for (const theme of ['light', 'dark']) for (const lang of ['en', 'am']) views.push({ w, theme, lang });
  let n = 0;
  for (const v of views) {
    const N = `${v.w} ${v.theme} ${v.lang}`, file = `${v.w}-${v.theme}-${v.lang}`, am = v.lang === 'am'; n++;
    const signed = n % 2 === 0 || v.lang === 'en';
    const ctx = await b.newContext({ viewport: { width: v.w, height: v.w < 500 ? 800 : 900 }, deviceScaleFactor: 2 });
    await ctx.addInitScript(([th, l]) => {
      if (!sessionStorage.getItem('set')) { localStorage.setItem('theme', th); localStorage.setItem('etel_lang', l); sessionStorage.setItem('set', '1'); }
      window.__perm = 'granted';
      if (window.Notification) Notification.requestPermission = async () => window.__perm;
      if (window.PushManager) {
        let have = null;
        PushManager.prototype.getSubscription = async () => have;
        PushManager.prototype.subscribe = async () => (have = { toJSON: () => ({ endpoint: 'https://fcm.googleapis.com/fcm/send/ui-' + th + l + innerWidth, keys: { p256dh: 'BPk', auth: 'abc' } }) });
      }
    }, [v.theme, v.lang]);
    await ctx.route('**/*', r => r.request().url().startsWith(B) ? r.continue() : r.abort());
    const pg = await ctx.newPage(); pg.setDefaultTimeout(6000); const errs = []; pg.on('pageerror', e => errs.push(e.message));
    const txt = q => pg.textContent(q);
    const turn = async plate => { await pg.evaluate(p => { navigate('check'); checkPlateNow(p); }, plate); await pg.waitForSelector('.vehicle-info'); };
    const shot = async name => { if (shots) await pg.screenshot({ path: path.join(shots, name + '-' + file + '.png'), fullPage: true }); };
    const fit = async (name, sel) => {
      const m = await pg.evaluate(sel => { const d = document.documentElement, small = [], cut = [];
        for (const e of document.querySelectorAll(sel + ', ' + sel + ' *')) { if (!e.getClientRects().length || e.closest('svg')) continue;
          const r = e.getBoundingClientRect(); if (r.right > d.clientWidth + 0.5 || r.left < -0.5) cut.push(e.className || e.tagName);
          if ([...e.childNodes].some(c => c.nodeType === 3 && c.textContent.trim()) && parseFloat(getComputedStyle(e).fontSize) < 13) small.push(e.className || e.tagName); }
        const low = [...document.querySelectorAll(sel + ' button')].filter(e => e.getClientRects().length && e.getBoundingClientRect().height < 43.9).map(e => e.textContent);
        return { wide: d.scrollWidth - d.clientWidth, cut, small, low }; }, sel);
      t(`${N}: ${name}: fits, 13px or more, 44px to tap`, m.wide <= 0 && !m.cut.length && !m.small.length && !m.low.length, JSON.stringify(m));
    };
    try {
      if (signed) await pg.goto(B + '/test_as.php?driver_member%5Bname%5D=Driver&driver_member%5Bphone%5D=09110' + (10000 + n + v.w));
      await pg.goto(B + '/index.php'); await pg.evaluate(() => document.fonts.ready);
      await turn('1-SD-50009'); await pg.waitForSelector('#madAlert');
      t(N + ': the card is on "My turn", in the chosen language', /[ሀ-፿]/.test(await txt('#madAlert > b')) === am);
      t(N + ': phone alert and SMS', (await pg.locator('#madAlert [data-al="push"]').count()) === 1 && (await pg.locator('#madAlert [data-al="' + (signed ? 'sms' : 'signin') + '"]').count()) === 1);
      await fit('card', '#madAlert'); await shot('alert');
      await pg.evaluate(() => { window.__perm = 'denied'; });
      await pg.click('#madAlert [data-al="push"]'); await pg.waitForSelector('#madAlert .al-msg');
      t(N + ': blocked alerts are said in words', (await txt('#madAlert .al-msg')).length > 10 && (await pg.locator('#madAlert [data-al="stop-push"]').count()) === 0);
      await pg.evaluate(() => { window.__perm = 'granted'; });
      await pg.click('#madAlert [data-al="push"]'); await pg.waitForSelector('#madAlert [data-al="stop-push"]');
      t(N + ': phone alert is on', (await pg.locator('#madAlert .al-msg').count()) === 0);
      if (signed) { await pg.click('#madAlert [data-al="sms"]'); await pg.waitForSelector('#madAlert [data-al="stop-sms"]'); t(N + ': SMS is on', true); }
      await shot('alert-on');
      await pg.evaluate(() => madTurnRefresh()); await pg.waitForTimeout(700);
      t(N + ': it stays on after the page refreshes itself, one card only', (await pg.locator('#madAlert').count()) === 1 && (await pg.locator('#madAlert [data-al="stop-push"]').count()) === 1);
      await pg.click('#madAlert [data-al="stop-push"]'); await pg.waitForSelector('#madAlert [data-al="push"]');
      if (signed) { await pg.click('#madAlert [data-al="stop-sms"]'); await pg.waitForSelector('#madAlert [data-al="sms"]'); }
      t(N + ': it can be stopped', true);
      await turn('1-SD-50002'); await pg.waitForTimeout(400);
      t(N + ': no card when the turn is near', (await pg.locator('#madAlert').count()) === 0);
      await pg.evaluate(() => navigate('account'));
      t(N + ': no install row until the phone offers it', !(await pg.isVisible('#accInstall')));
      await pg.evaluate(() => { const e = new Event('beforeinstallprompt'); e.prompt = () => { window.__asked = true; }; window.dispatchEvent(e); });
      await fit('account', '#accountPage'); await pg.click('#accInstall');
      t(N + ': "Install the app" asks the phone', await pg.evaluate(() => window.__asked === true));
      t(N + ': the service worker runs', await pg.evaluate(async () => !!(await navigator.serviceWorker.ready).active));
      if (n === 1) {
        await sp.goto(B + '/admin/index.php'); await sp.waitForSelector('.ov-station');
        await sp.evaluate(() => showTab('settings')); await sp.waitForFunction(() => /saved/.test(document.getElementById('alKeyState').textContent));
        t('admin: SMS card shows the state, never the key', (await sp.inputValue('#alKey')) === '' && await sp.isChecked('#alSmsOn'));
        await sp.fill('#alPhone', '0911000000'); await sp.click('#alTest'); await sp.waitForFunction(() => /Test SMS sent/.test(document.getElementById('notification').textContent));
        t('admin: test SMS', true);
        await sp.fill('#alLimit', '50'); await sp.click('#alSave'); await sp.waitForFunction(() => /Saved/.test(document.getElementById('notification').textContent));
        t('admin: saving keeps the key', await sp.evaluate(async () => (await (await fetch('api.php?action=get_alert_config')).json()).has_key));
      }
    } catch (e) { fails.push(N + ': stopped: ' + e.message.split('\n').slice(0, 3).join(' ') + ' @' + (e.stack.match(/ui_madeya_g9.js:(\d+)/) || [])[1]); }
    t(N + ': no script errors', errs.length === 0, errs.join(' | '));
    await ctx.close();
    if (fails.length > 15) break;
  }
  await b.close();
})().catch(e => fails.push('crash: ' + e.stack.split('\n').slice(0, 3).join(' '))).finally(() => {
  php.stdin.end(); console.log(fails.length ? fails.join('\n') + '\n' + fails.length + ' FAILED, ' + pass + ' passed' : 'ALL PASS\n' + pass + ' checks passed'); process.exitCode = fails.length ? 1 : 0; setTimeout(() => process.exit(), 500);
});
