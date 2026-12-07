// Continue with EtelID on the Madeya admin sign-in page. Real page, fake API and fake EtelID.
//   NODE_PATH=/opt/node22/lib/node_modules node EtelMadeya/tests/ui_admin_sso.js
const { chromium } = require('playwright'); const http = require('http'); const fs = require('fs'); const path = require('path');
let pass = 0; const fails = []; const t = (n, c, x) => { if (c) pass++; else fails.push(n + (x ? ' -> ' + x : '')); };
const ROOT = path.join(__dirname, '..', '..');
const MIME = { '.html': 'text/html', '.php': 'text/html', '.js': 'application/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.webp': 'image/webp' };
const srv = http.createServer((q, r) => { const f = path.join(ROOT, decodeURIComponent(q.url.split('?')[0]).replace(/\.\./g, '')); fs.readFile(f, (e, d) => { if (e) { r.statusCode = 404; r.end(); return; } r.setHeader('Content-Type', (MIME[path.extname(f)] || 'application/octet-stream') + (f.endsWith('.php') ? '; charset=utf-8' : '')); r.end(f.endsWith('.php') ? d.toString('utf8').replace(/<\?php[\s\S]*?\?>/g, '') : d); }); });
const CODE = 'c'.repeat(64), ST = 'abcdefghijklmnopqrstuvwxyz012345';
(async () => {
  await new Promise(res => srv.listen(0, '127.0.0.1', res)); const HOST = 'http://127.0.0.1:' + srv.address().port; const b = await chromium.launch();
  async function open(hash, seed, resp) {
    const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, serviceWorkers: 'block' }); const pg = await ctx.newPage();
    const nav = [], calls = [];
    await pg.route('**/*', async r => {
      const u = r.request().url();
      if (u.indexOf('https://id.etel.et/') === 0) { nav.push(u); return r.fulfill({ status: 200, contentType: 'text/html', body: 'ok' }); }
      if (u.indexOf(HOST) !== 0) return r.abort();
      if (/api\.php/.test(u)) {
        let f = {}; if (r.request().method() === 'POST') (r.request().postData() || '').split(/--[-\w]+/).forEach(p => { const m = p.match(/name="([^"]+)"\r\n\r\n([\s\S]*?)\r\n$/); if (m) f[m[1]] = m[2]; });
        calls.push(f);
        const out = f.action === 'admin_etelid_sso' ? resp : { success: false, logged_in: false };
        return r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(out) });
      }
      return r.continue();
    });
    if (seed) await pg.addInitScript((s) => { if (!sessionStorage.getItem('seeded')) { sessionStorage.setItem('seeded', '1'); sessionStorage.setItem('etel_sso_state', s); } }, seed);
    await pg.goto(HOST + '/EtelMadeya/admin/index.php' + hash, { waitUntil: 'domcontentloaded' });
    await pg.waitForTimeout(900);
    return { pg, ctx, nav, calls };
  }
  const good = { success: true, admin: { full_name: 'Test Admin', role: 'admin' }, sso: true };
  let o = await open('', '', good);
  t('button is on the sign-in page', await o.pg.isVisible('#madeya-sso-btn'));
  await o.pg.click('#madeya-sso-btn'); await o.pg.waitForTimeout(500);
  t('goes to EtelID', o.nav.length === 1, JSON.stringify(o.nav));
  if (o.nav[0]) {
    const u = new URL(o.nav[0]);
    t('app name is madeya-admin', u.searchParams.get('app') === 'madeya-admin');
    t('return is this page exactly', u.searchParams.get('return') === HOST + '/EtelMadeya/admin/index.php', u.searchParams.get('return'));
    t('state is 32 random URL-safe characters', /^[A-Za-z0-9_-]{32}$/.test(u.searchParams.get('state') || ''));
  }
  await o.ctx.close();
  o = await open('#etelid_code=' + CODE + '&etelid_state=' + ST, ST, good);
  t('fragment wiped', await o.pg.evaluate(() => location.hash) === '');
  const c = o.calls.filter(x => x.action === 'admin_etelid_sso');
  t('server asked once with code and state only', c.length === 1 && c[0].code === CODE && c[0].state === ST && Object.keys(c[0]).sort().join() === 'action,code,state', JSON.stringify(c));
  t('admin panel shown', await o.pg.evaluate(() => getComputedStyle(document.getElementById('mainPanel')).display !== 'none'));
  t('state used once', await o.pg.evaluate(() => sessionStorage.getItem('etel_sso_state')) === null);
  await o.ctx.close();
  for (const [name, hash, seed] of [['wrong state', '#etelid_code=' + CODE + '&etelid_state=' + ST, 'Z'.repeat(32)], ['no saved state', '#etelid_code=' + CODE + '&etelid_state=' + ST, ''], ['rubbish code', '#etelid_code=zzz&etelid_state=' + ST, ST]]) {
    o = await open(hash, seed, good);
    t(name + ': server not asked', o.calls.filter(x => x.action === 'admin_etelid_sso').length === 0);
    t(name + ': error shown, panel hidden', /expired/i.test(await o.pg.textContent('#loginError')) && await o.pg.evaluate(() => getComputedStyle(document.getElementById('mainPanel')).display === 'none'));
    await o.ctx.close();
  }
  o = await open('#etelid_code=' + CODE + '&etelid_state=' + ST, ST, { success: false, message: 'This EtelID has no Madeya admin access.' });
  t('server refusal is shown and panel stays hidden', /no Madeya admin access/.test(await o.pg.textContent('#loginError')) && await o.pg.evaluate(() => getComputedStyle(document.getElementById('mainPanel')).display === 'none'));
  await o.ctx.close();
  await b.close(); srv.close();
  console.log(fails.length ? fails.join('\n') + '\n' + fails.length + ' FAILED' : 'ALL PASS\n' + pass + ' checks passed'); process.exit(fails.length ? 1 : 0);
})();
