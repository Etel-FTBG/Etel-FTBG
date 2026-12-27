// Sign-in signpost pages (delivery/driver/login.html, delivery/courier/login.html) on a SHORT name whose front door is the app folder, like driver.etel.et.
// The server rules of docs/ETET_NAMES5.md are copied here: /login -> delivery/driver/login.html (the app folder is looked up first), /login.html -> 302 /login.
// Real bug (27 Dec 2026): driver.etel.et/login?redirect=driver/&role=driver stayed on "Opening sign in..." for ever (the page sent the phone to /login.html, which came back to /login).
//   node delivery/tests/ui_host_login_short.js      ETEL_ROOT=/older/checkout node delivery/tests/ui_host_login_short.js   (fails on the old code)
const http = require('http'), fs = require('fs'), path = require('path'); const { chromium } = require('playwright');
const root = process.env.ETEL_ROOT || path.resolve(__dirname, '..', '..');
let pass = 0; const fails = []; const t = (n, c, x) => { if (c) pass++; else fails.push(n + (x ? ' -> ' + x : '')); };
function mk(app) {
  let hits = 0;
  const srv = http.createServer((q, r) => {
    const u = q.url.split('?')[0], qs = q.url.indexOf('?') >= 0 ? q.url.slice(q.url.indexOf('?')) : ''; hits++; if (hits > 40) { r.writeHead(508); return r.end('loop'); }
    const send = f => { r.writeHead(200, { 'content-type': 'text/html' }); r.end(fs.readFileSync(f)); };
    const A = path.join(root, 'delivery', app), D = path.join(root, 'delivery');
    if (/^\/([^.\/]+)\.html$/.test(u) && fs.existsSync(path.join(A, u.slice(1)))) { r.writeHead(302, { location: u.replace('.html', '') + qs }); return r.end(); }   // rule 2
    if (/^\/[^.\/]+$/.test(u) && fs.existsSync(path.join(A, u.slice(1) + '.html'))) return send(path.join(A, u.slice(1) + '.html'));                              // rule 5: the app folder first
    if (/^\/[^.\/]+$/.test(u) && fs.existsSync(path.join(D, u.slice(1) + '.html'))) return send(path.join(D, u.slice(1) + '.html'));                              // rule 6
    const f = path.join(root, u); if (fs.existsSync(f) && fs.statSync(f).isFile()) return send(f);                                                                // a real file by its full path
    r.writeHead(404); r.end('404');
  });
  srv.hits = () => hits; return srv;
}
(async () => {
  const b = await chromium.launch();
  for (const app of ['driver', 'courier']) {
    const srv = mk(app); await new Promise(r => srv.listen(0, r)); const port = srv.address().port, base = 'http://127.0.0.1:' + port;
    const navs = [];
    const pg = await b.newPage(); pg.on('request', r => { if (r.isNavigationRequest()) navs.push(new URL(r.url())); });
    await pg.goto(base + '/login?redirect=' + app + '/&role=' + app).catch(() => {}); await pg.waitForTimeout(1500);
    const last = navs[navs.length - 1];
    t(app + ' short name: /login ends on the REAL sign-in page /delivery/login.html (no loop)', last && last.pathname === '/delivery/login.html', last && last.pathname + last.search);
    t(app + ' short name: the query (redirect and role) is kept', last && last.search.indexOf('redirect=' + app + '/') >= 0 && last.search.indexOf('role=' + app) >= 0, last && last.search);
    t(app + ' short name: it takes at most 3 page loads, not 40 (' + navs.length + ')', navs.length <= 3, navs.map(n => n.pathname).join(' > '));
    // the loop guard: the page shows again with _s=1: it stops and keeps a working link
    navs.length = 0; await pg.goto(base + '/login?redirect=' + app + '/&role=' + app + '&_s=1').catch(() => {}); await pg.waitForTimeout(800);
    const href = await pg.evaluate(() => { const a = document.getElementById('go'); return a && a.getAttribute('href'); }).catch(() => null);
    t(app + ' loop guard: the page stays (one load) and its link points at /delivery/login.html', navs.length === 1 && /^\/delivery\/login\.html\?/.test(href || ''), JSON.stringify([navs.length, href]));
    // the long address keeps working
    navs.length = 0; await pg.goto(base + '/delivery/' + app + '/login.html?redirect=' + app + '/&role=' + app).catch(() => {}); await pg.waitForTimeout(800);
    const l2 = navs[navs.length - 1]; t(app + ' long address /delivery/' + app + '/login.html still goes to /delivery/login.html', l2 && l2.pathname === '/delivery/login.html', l2 && l2.pathname);
    await pg.close(); srv.close();
  }
  await b.close();
  console.log('PASS ' + pass + ' / FAIL ' + fails.length); fails.forEach(f => console.log('FAIL: ' + f)); process.exit(fails.length ? 1 : 0);
})();
