// The Driver app opened the way ride.etel.et serves it: page at /driver/, files at /js, /css, /api (no /delivery/ in the address).
// Needs Playwright (node) and the PHP server from delivery/ on 127.0.0.1:8765.   node delivery/tests/ui_driver_ride_host.js
const { chromium } = require('playwright');
let pass = 0; const fails = []; const t = (n, c, x) => { if (c) pass++; else fails.push(n + (x ? ' -> ' + x : '')); };
(async () => {
  const b = await chromium.launch(); const ctx = await b.newContext(); const p = await ctx.newPage();
  const bad = [], errs = [], apis = [];
  const reg = await (await fetch('http://127.0.0.1:8765/api/boot.php', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ action: 'register', name: 'Host Drv', phone: '+251959' + String(Date.now()).slice(-6), password: 'testpass123', role: 'courier' }) })).json();
  const D = reg.data || {};
  await ctx.addInitScript(d => { localStorage.setItem('etel_token', d.token); localStorage.setItem('etel_user', JSON.stringify(d.user || { role: 'courier' })); }, D);
  p.on('pageerror', e => errs.push(e.message));
  await p.route('https://ride.etel.et/**', async r => {
    const u = new URL(r.request().url()); if (/google|gstatic/.test(u.host)) return r.abort();
    try {
      const lp = u.pathname.replace(/^\/delivery\//, '/');   // the real host also serves the long /delivery/... addresses
      const res = await fetch('http://127.0.0.1:8765' + lp + u.search, { method: r.request().method(), headers: { 'content-type': 'application/json', authorization: r.request().headers()['authorization'] || '' }, body: r.request().method() === 'POST' ? r.request().postData() : undefined });
      const body = Buffer.from(await res.arrayBuffer());
      if (res.status >= 400 && !/^\/EtelGroup\//.test(u.pathname)) bad.push(res.status + ' ' + u.pathname);
      if (/api\/boot\.php/.test(u.pathname)) apis.push(u.pathname + ':' + res.status);
      r.fulfill({ status: res.status, headers: { 'content-type': res.headers.get('content-type') || 'text/plain' }, body });
    } catch (e) { bad.push('ERR ' + u.pathname); r.abort(); }
  });
  await p.route(/^https?:\/\/(?!ride\.etel\.et|127\.0\.0\.1)/, r => r.abort());
  await p.goto('https://ride.etel.et/driver/', { waitUntil: 'load' }); await p.waitForTimeout(5000);
  const r = await p.evaluate(() => ({ drv: typeof window.DRV, slide: !!document.querySelector('#go-online-slider,.go-online-slider,[id*=slide]'), bundle: typeof window.openReg }));
  t('the driver bundle loaded (DRV and openReg exist)', r.drv === 'object' && r.bundle === 'function', JSON.stringify(r));
  const v = await p.evaluate(() => ({ s: !!document.querySelector('#slide-online-wrap') }));
  t('the go-online slider is on the page', v.s, JSON.stringify(v));
  t('no file under /driver/js or /driver/api was asked for', !bad.some(x => /\/driver\/(js|api|css)/.test(x)) && !apis.some(x => /^\/driver\//.test(x)), bad.join(' | ') + ' ' + apis.join(','));
  t('the API was reached (no 404)', apis.length > 0 && !apis.some(x => /:404$/.test(x)), apis.join(','));
  t('no 404 for the app files', !bad.some(x => /releases|\.js|\.css/.test(x)), bad.join(' | '));
  console.log('bad requests:', bad.join(' | ') || 'none'); console.log('page errors:', errs.slice(0, 5).join(' | ') || 'none');
  await b.close();
  console.log(fails.length ? 'FAILED:\n' + fails.join('\n') : 'ok'); console.log('PASSED: ' + pass + ' FAILED: ' + fails.length); process.exit(fails.length ? 1 : 0);
})();
