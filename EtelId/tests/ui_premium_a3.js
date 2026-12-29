/* Browser test for the admin-dialog stylesheet fix (run by hand, not in CI).
 *   NODE_PATH=/opt/node22/lib/node_modules node EtelId/tests/ui_premium_a3.js        ETEL_ROOT=/older/checkout node EtelId/tests/ui_premium_a3.js  (fails on the old code)
 * Takes the stylesheets that the HEAD of templates/portal.php loads (what an ordinary member's page gets), builds a page with every admin dialog (.eap-modal) the
 * templates hold, and checks that none of them shows: phone 360/390 and desktop 1440, light and dark. */
const { chromium } = require('playwright'); const http = require('http'), fs = require('fs'), path = require('path');
let pass = 0; const fails = []; const t = (n, c, x) => { if (c) pass++; else fails.push(n + (x ? ' -> ' + x : '')); };
const ROOT = process.env.ETEL_ROOT || path.join(__dirname, '..', '..'); const E = fs.existsSync(path.join(ROOT, 'EtelId')) ? path.join(ROOT, 'EtelId') : ROOT;
const MIME = { '.css': 'text/css', '.js': 'application/javascript', '.html': 'text/html', '.woff2': 'font/woff2', '.svg': 'image/svg+xml' };
const portal = fs.readFileSync(path.join(E, 'templates/portal.php'), 'utf8');
const head = portal.slice(0, portal.indexOf('</head>'));
const css = [...new Set([...head.matchAll(/public\/css\/([a-z0-9-]+\.css)/g)].map(m => m[1]))];
let src = portal; for (const f of fs.readdirSync(path.join(E, 'templates/portal'))) src += fs.readFileSync(path.join(E, 'templates/portal', f), 'utf8');
const ids = [...new Set([...src.matchAll(/id="(eap-[a-z0-9-]+)" class="eap-modal"/g)].map(m => m[1]))];
const srv = http.createServer((q, r) => { const u = decodeURIComponent(q.url.split('?')[0]);
  if (u === '/page.html') { r.setHeader('content-type', 'text/html'); return r.end('<!doctype html><html><head><meta name="viewport" content="width=device-width,initial-scale=1">' + css.map(c => '<link rel="stylesheet" href="/public/css/' + c + '">').join('') + '</head><body><main>Portal</main>' +
    ids.map(i => '<div id="' + i + '" class="eap-modal"><div class="eap-box"><div class="eap-head"><div class="eap-title">Admin dialog</div><button class="eap-close">x</button></div><div class="eap-body"><input class="eap-input"></div></div></div>').join('') + '</body></html>'); }
  const p = path.join(E, u); if (!p.startsWith(E) || !fs.existsSync(p) || fs.statSync(p).isDirectory()) { r.statusCode = 404; return r.end(); } r.setHeader('content-type', MIME[path.extname(p)] || 'application/octet-stream'); r.end(fs.readFileSync(p)); });
(async () => {
  await new Promise(r => srv.listen(0, r)); const HOST = 'http://127.0.0.1:' + srv.address().port; const b = await chromium.launch();
  t('the head of portal.php loads stylesheets and the templates hold admin dialogs', css.length > 3 && ids.length >= 10, css.length + ' css, ' + ids.length + ' dialogs');
  for (const W of [360, 390, 1440]) for (const theme of ['light', 'dark']) {
    const ctx = await b.newContext({ viewport: { width: W, height: 800 }, serviceWorkers: 'block' }); const p = await ctx.newPage();
    await ctx.addInitScript(th => { try { localStorage.setItem('theme', th); } catch (e) {} }, theme);
    await p.goto(HOST + '/page.html', { waitUntil: 'load' }); await p.waitForTimeout(400);
    await p.evaluate(th => document.documentElement.setAttribute('data-eid-theme', th), theme);
    const r = await p.evaluate(ids => ids.map(i => { const e = document.getElementById(i), cs = getComputedStyle(e), q = e.getBoundingClientRect(); return [i, cs.display, q.height]; }), ids);
    const shown = r.filter(x => x[1] !== 'none' || x[2] > 0);
    t(W + '/' + theme + ': no admin dialog shows for an ordinary member (all ' + ids.length + ' hidden)', shown.length === 0, JSON.stringify(shown.slice(0, 4)));
    const h = await p.evaluate(() => document.querySelector('main').getBoundingClientRect().height);
    t(W + '/' + theme + ': the page itself is not pushed down by dialog text', h < 100, String(h));
    await ctx.close();
  }
  await b.close(); srv.close();
  console.log(pass + ' pass, ' + fails.length + ' fail'); fails.forEach(f => console.log('FAIL ' + f)); process.exit(fails.length ? 1 : 0);
})();
