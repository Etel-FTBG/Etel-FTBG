// EtelGroup main page and admin page must load their files whether they are opened at the site root (/ and /admin.html) or inside the folder
// (/EtelGroup/index.html, /EtelGroup/admin.html). Needs Playwright (node) and `php -S 127.0.0.1:8790 -t .` from the repo root.
//   node delivery/tests/ui_etelgroup_paths.js
const { chromium } = require('playwright'); const fs = require('fs'); const path = require('path');
let pass = 0; const fails = []; const t = (n, c, x) => { if (c) pass++; else fails.push(n + (x ? ' -> ' + x : '')); };
const ROOT = path.join(__dirname, '../..');
(async () => {
  const b = await chromium.launch();
  const cases = [['http://eg.test/', 'EtelGroup/index.html'], ['http://eg.test/EtelGroup/index.html', 'EtelGroup/index.html'], ['http://eg.test/admin.html', 'EtelGroup/admin.html'], ['http://eg.test/EtelGroup/admin.html', 'EtelGroup/admin.html']];
  for (const [url, file] of cases) {
    const p = await (await b.newContext()).newPage(); const missing = [], apis = [];
    await p.route('http://eg.test/**', async r => {
      const u = new URL(r.request().url()); let rel = u.pathname.replace(/^\//, '');
      if (url.endsWith('/') && rel === '') rel = file; else if (rel === 'admin.html' && file.endsWith('admin.html') && !url.includes('/EtelGroup/')) rel = file;
      if (/api\//.test(rel)) { apis.push(u.pathname); return r.fulfill({ status: 200, contentType: 'application/json', body: '{"success":true,"data":[]}' }); }
      const fp = path.join(ROOT, rel);
      if (fs.existsSync(fp) && fs.statSync(fp).isFile()) return r.fulfill({ status: 200, body: fs.readFileSync(fp), contentType: /\.html$/.test(fp) ? 'text/html' : /\.css$/.test(fp) ? 'text/css' : /\.js$/.test(fp) ? 'application/javascript' : 'application/octet-stream' });
      missing.push(u.pathname); r.fulfill({ status: 404, body: 'no' });
    });
    await p.route(/^https?:\/\/(?!eg\.test)/, r => r.abort());
    await p.goto(url, { waitUntil: 'load' }).catch(() => {}); await p.waitForTimeout(1500);
    const real = missing.filter(m => !/favicon|\/EtelId\/|\/delivery\/apk|\/etel\.madeya|\/delivery\/(css|js)\/|\/delivery\/img|\/delivery\/assets|\/assets\//.test(m));
    t(url + ': no missing EtelGroup files', !real.some(m => /^\/(EtelGroup|delivery\/admin)/.test(m) || /EtelGroup\/EtelGroup/.test(m)), real.join(' | '));
    t(url + ': no doubled /EtelGroup/EtelGroup path', !missing.concat(apis).some(m => /EtelGroup\/EtelGroup/.test(m)), missing.concat(apis).join(' | '));
    t(url + ': API calls go to /EtelGroup/api/', apis.length === 0 || apis.every(a => /^\/EtelGroup\/api\//.test(a)), apis.join(' | '));
    await p.close();
  }
  await b.close();
  console.log(fails.length ? 'FAILED:\n' + fails.join('\n') : 'ok'); console.log('PASSED: ' + pass + ' FAILED: ' + fails.length); process.exit(fails.length ? 1 : 0);
})();
