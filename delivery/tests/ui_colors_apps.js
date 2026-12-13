// Brand colours C4: every app page loads the colours the admin chose. Needs Playwright (node) and the PHP test server
// (php -S 127.0.0.1:8765 -t delivery, test database, demo admin 0900000000 / admin1234, two-step rule off).   node delivery/tests/ui_colors_apps.js
//  1 nothing saved: no <style id=etel-colors> and no html attributes on Admin, Customer, Service Giver, Driver, Courier, Ride
//  2 colours saved: every page gets the style, html[data-brand-primary], html[data-brand-accent] and data-brand-mode
//  3 Admin (it reads the shared tokens): --primary, --blue-500 and --nav-bg become the saved colours; the dark body (body.dark-theme) gets NO light colour
//  4 a page with body.dark-theme and only a light colour saved stays on the old colour; a dark colour saved shows only there
//  5 the server answers nothing: the page opens with the old colours, no page error from the colour script
const { chromium } = require('playwright'); const http = require('http'), fs = require('fs'), path = require('path');
let pass = 0; const fails = []; const t = (n, c, x) => { if (c) pass++; else fails.push(n + (x ? ' -> ' + x : '')); };
const ROOT = path.join(__dirname, '..', '..');
const MIME = { '.html': 'text/html', '.js': 'application/javascript', '.css': 'text/css', '.json': 'application/json', '.png': 'image/png', '.svg': 'image/svg+xml', '.webp': 'image/webp' };
const srv = http.createServer((q, r) => { const p = path.join(ROOT, decodeURIComponent(q.url.split('?')[0])); if (!p.startsWith(ROOT) || !fs.existsSync(p) || fs.statSync(p).isDirectory()) { r.statusCode = 404; return r.end('nf'); } r.setHeader('Content-Type', MIME[path.extname(p)] || 'application/octet-stream'); r.end(fs.readFileSync(p)); });
const PHP = 'http://127.0.0.1:8765';
async function api(a, body, tok) { const r = await fetch(PHP + '/api/boot.php', { method: 'POST', headers: { 'Content-Type': 'application/json', ...(tok ? { Authorization: 'Bearer ' + tok } : {}) }, body: JSON.stringify({ action: a, ...body }) }); return r.json(); }
const PAGES = ['admin.html', 'customer.html', 'servicegiver.html', 'driver/index.html', 'courier/index.html', 'ride/index.html'];
(async () => {
  const lg = await api('login', { phone: '0900000000', password: 'admin1234' }); const tok = lg.data.token, user = lg.data.user;
  await api('admin_brand_colors_reset', {}, tok);
  await new Promise(r => srv.listen(0, r)); const HOST = 'http://127.0.0.1:' + srv.address().port; const b = await chromium.launch();
  async function open(page, mode, init) {
    const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, serviceWorkers: 'block' });
    await ctx.addInitScript(([tk, u]) => { try { localStorage.setItem('etel_token', tk); localStorage.setItem('etel_admin_token', tk); localStorage.setItem('etel_user', JSON.stringify(u)); localStorage.setItem('etel_ride_welcome_v1', '1'); } catch (e) { /* none */ } }, [tok, user]);
    const p = await ctx.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message));
    await p.route(/^https?:\/\/(?!127\.0\.0\.1)/, r => r.abort());
    await p.route('**/api/**', async r => { let a = ''; try { a = JSON.parse(r.request().postData() || '{}').action; } catch (e) { /* get */ }
      if (a === 'get_brand_colors') { if (mode === 'down') return r.abort(); return r.fulfill({ contentType: 'application/json', body: JSON.stringify(await api('get_brand_colors', {})) }); }
      return r.fulfill({ contentType: 'application/json', body: JSON.stringify({ success: true, data: {} }) }); });
    await p.goto(HOST + '/delivery/' + page, { waitUntil: 'domcontentloaded' }); await p.waitForTimeout(2500);
    if (init) await p.evaluate(init); await p.waitForTimeout(300);
    return { ctx, p, errs };
  }
  const st = p => p.evaluate(() => ({ style: !!document.getElementById('etel-colors'), pri: document.documentElement.hasAttribute('data-brand-primary'), acc: document.documentElement.hasAttribute('data-brand-accent'), mode: document.documentElement.getAttribute('data-brand-mode') }));
  // 1 untouched
  for (const pg of PAGES) { const o = await open(pg, 'live'); const s = await st(o.p); t(pg + ': nothing saved -> no style, no attributes', !s.style && !s.pri && !s.acc, JSON.stringify(s)); t(pg + ': mode attribute is set', s.mode === 'light', String(s.mode)); await o.ctx.close(); }
  // 2 + 3
  const sv = await api('admin_brand_colors_save', { colors: { primary: { l: '#E8A317' }, accent: { l: '#0A6B5C' }, nav: { l: '#10234F' } } }, tok); t('setup: saved', sv.success === true, JSON.stringify(sv).slice(0, 160));
  for (const pg of PAGES) { const o = await open(pg, 'live'); const s = await st(o.p); t(pg + ': saved colours -> style and attributes', s.style && s.pri && s.acc, JSON.stringify(s)); await o.ctx.close(); }
  let o = await open('admin.html', 'live');
  const tv = await o.p.evaluate(() => { const c = getComputedStyle(document.documentElement); return [c.getPropertyValue('--primary').trim().toUpperCase(), c.getPropertyValue('--blue-500').trim().toUpperCase(), c.getPropertyValue('--nav-bg').trim().toUpperCase(), c.getPropertyValue('--brand-primary').trim().toUpperCase()]; });
  t('Admin: --primary, --blue-500 and --nav-bg are the saved colours', tv[0] === '#E8A317' && tv[1] === '#0A6B5C' && tv[2] === '#10234F' && tv[3] === '#E8A317', JSON.stringify(tv));
  // 4 dark body must not get light colours; each way a page can say "dark"
  for (const [name, js] of [['body.dark-theme', () => { document.body.classList.add('dark-theme'); }], ['html[data-etel-theme=dark]', () => { document.documentElement.setAttribute('data-etel-theme', 'dark'); }], ['html[data-theme=dark]', () => { document.documentElement.setAttribute('data-theme', 'dark'); }]]) {
    await o.p.evaluate(js); await o.p.waitForTimeout(300);
    const d = await o.p.evaluate(() => ({ mode: document.documentElement.getAttribute('data-brand-mode'), acc: getComputedStyle(document.body).getPropertyValue('--brand-accent').trim() }));
    t('dark through ' + name + ': mode is dark and the light accent is NOT used', d.mode === 'dark' && d.acc === '', JSON.stringify(d));
    await o.p.evaluate(() => { document.body.classList.remove('dark-theme'); document.documentElement.removeAttribute('data-etel-theme'); document.documentElement.removeAttribute('data-theme'); }); await o.p.waitForTimeout(300);
    const l = await o.p.evaluate(() => getComputedStyle(document.body).getPropertyValue('--brand-accent').trim().toUpperCase()); t('back to light via ' + name + ': the light accent returns', l === '#0A6B5C', l);
  }
  await o.ctx.close();
  await api('admin_brand_colors_save', { colors: { primary: { l: '#E8A317' }, accent: { l: '#0A6B5C', d: '#5FD0BE' } } }, tok);
  o = await open('courier/index.html', 'live', () => { document.body.classList.add('dark-theme'); });
  const dk = await o.p.evaluate(() => getComputedStyle(document.body).getPropertyValue('--brand-accent').trim().toUpperCase()); t('Courier dark-theme: the dark accent #5FD0BE is used', dk === '#5FD0BE', dk); await o.ctx.close();
  // 5 server down, nothing saved
  await api('admin_brand_colors_reset', {}, tok);
  for (const pg of PAGES) { const o2 = await open(pg, 'down'); const s = await st(o2.p); t(pg + ': server down -> old colours, no colour error', !s.style && !o2.errs.some(e => /colou?r/i.test(e)), JSON.stringify(s) + o2.errs.join('|')); await o2.ctx.close(); }
  console.log(fails.length ? fails.map(f => ' FAIL ' + f).join('\n') + '\n' : '', pass + ' passed, ' + fails.length + ' failed'); await b.close(); srv.close();
  if (fails.length) process.exitCode = 1;
})();
