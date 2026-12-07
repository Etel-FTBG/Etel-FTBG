// Run by hand: NODE_PATH=/opt/node22/lib/node_modules node EtelGebeya/tests/ui_sso.js
// Real admin.html + scripts, fake server. Checks the "Continue with EtelID" hand-off in the browser.
const { chromium } = require('playwright');
const fs = require('fs'), path = require('path');
let P = 0, F = 0; const t = (ok, n) => { if (ok) P++; else { F++; console.log('FAIL: ' + n); } };
const root = path.join(__dirname, '..');
const CODE = 'a'.repeat(64);

async function open(b, hash, seedState, calls, accept) {
  const ctx = await b.newContext({ viewport: { width: 1280, height: 800 } });
  const pg = await ctx.newPage();
  await pg.route('https://id.etel.et/**', (r) => { calls.push('NAV ' + r.request().url()); return r.fulfill({ contentType: 'text/html', body: '<html>EtelID</html>' }); });
  await pg.route('https://shop.etel.et/**', async (r) => {
    const u = new URL(r.request().url()); const p = u.pathname;
    if (p.endsWith('/api/admin.php')) {
      const a = u.searchParams.get('action'); calls.push(a + ' ' + (r.request().postData() || ''));
      if (a === 'admin_etelid_sso_redeem') return r.fulfill({ contentType: 'application/json', body: JSON.stringify(accept ? { ok: true, data: { token: 'tok1', admin: { full_name: 'Dagmawi', role: 'Super Admin' }, ident: 'EG-1' } } : { ok: false, error: 'Invalid or expired sign-in. Please try again.' }) });
      if (a === 'admin_get_my_capabilities') return r.fulfill({ contentType: 'application/json', body: JSON.stringify({ ok: true, data: { capabilities: ['*'], role: 'Super Admin', name: 'Dagmawi', demo: false, test_period: false } }) });
      return r.fulfill({ contentType: 'application/json', body: JSON.stringify({ ok: true, data: {} }) });
    }
    const local = path.join(root, p.replace(/^\//, '') || 'admin.html');
    if (p === '/admin.html' || p === '/') return r.fulfill({ contentType: 'text/html', body: fs.readFileSync(path.join(root, 'admin.html'), 'utf8') });
    if (fs.existsSync(local) && fs.statSync(local).isFile()) return r.fulfill({ contentType: local.endsWith('.js') ? 'text/javascript' : local.endsWith('.css') ? 'text/css' : 'application/octet-stream', body: fs.readFileSync(local) });
    return r.fulfill({ status: 404, body: '' });
  });
  if (seedState) await pg.addInitScript((s) => sessionStorage.setItem('eg_sso_state', s), seedState);
  await pg.goto('https://shop.etel.et/admin.html' + hash);
  await pg.waitForTimeout(700);
  return pg;
}

(async () => {
  const b = await chromium.launch();
  const ST = 'abcdefghijklmnopqrstuvwxyz012345';

  // 1) the button exists and sends the browser to EtelID with app, exact return address and a random state
  let calls = []; let pg = await open(b, '', '', calls, true);
  t(await pg.isVisible('#eg-sso-btn'), 'Continue with EtelID button is on the sign-in page');
  await pg.click('#eg-sso-btn'); await pg.waitForTimeout(500);
  const nav = calls.find(c => c.startsWith('NAV '));
  t(!!nav, 'button goes to EtelID');
  if (nav) {
    const u = new URL(nav.slice(4));
    t(u.origin + u.pathname === 'https://id.etel.et/wp-json/etelid/v1/sso/start', 'goes to the EtelID start address: ' + u.pathname);
    t(u.searchParams.get('app') === 'gebeya' && u.searchParams.get('return') === 'https://shop.etel.et/admin.html', 'app and exact return address are sent');
    const st = u.searchParams.get('state'); t(/^[A-Za-z0-9_-]{32}$/.test(st || ''), 'state is 32 random URL-safe characters: ' + st);
    t(!/password|token/i.test(u.search), 'nothing secret in the address');
  }
  await pg.context().close();

  // 2) coming back with a good code and the matching state: signed in, fragment wiped, state used once
  calls = []; pg = await open(b, '#etelid_code=' + CODE + '&etelid_state=' + ST, ST, calls, true);
  t(await pg.evaluate(() => location.hash) === '', 'code is wiped from the address bar');
  t(await pg.evaluate(() => document.getElementById('app').style.display) === 'flex', 'the app opens');
  t(await pg.evaluate(() => localStorage.getItem('eg_admin_token')) === 'tok1', 'session token saved');
  t(await pg.evaluate(() => sessionStorage.getItem('eg_sso_state')) === null, 'the state is used once');
  const post = calls.find(c => c.startsWith('admin_etelid_sso_redeem'));
  t(!!post && post.includes('code=' + CODE) && post.includes('state=' + ST) && !/password/i.test(post), 'server gets only code and state');
  await pg.context().close();

  // 3) a different state (someone else's code): refused before the server is even asked
  calls = []; pg = await open(b, '#etelid_code=' + CODE + '&etelid_state=' + ST, 'ZZZZZZZZZZZZZZZZZZZZZZZZZZZZZZZZ', calls, true);
  t(!calls.some(c => c.startsWith('admin_etelid_sso_redeem')), 'a code with the wrong state never reaches the server');
  t(/expired/i.test(await pg.textContent('#login-err')), 'person is told to try again');
  t(await pg.evaluate(() => localStorage.getItem('eg_admin_token')) === null, 'no session was made');
  await pg.context().close();

  // 4) no state saved in this tab (code opened in another browser): refused
  calls = []; pg = await open(b, '#etelid_code=' + CODE + '&etelid_state=' + ST, '', calls, true);
  t(!calls.some(c => c.startsWith('admin_etelid_sso_redeem')), 'a code with no saved state never reaches the server');
  await pg.context().close();

  // 5) the server says no: the message shows, nothing is saved
  calls = []; pg = await open(b, '#etelid_code=' + CODE + '&etelid_state=' + ST, ST, calls, false);
  t(/Invalid or expired/.test(await pg.textContent('#login-err')), 'server refusal is shown');
  t(await pg.evaluate(() => localStorage.getItem('eg_admin_token')) === null, 'no session after a refusal');
  await pg.context().close();

  // 6) a rubbish code is refused in the browser
  calls = []; pg = await open(b, '#etelid_code=abc&etelid_state=' + ST, ST, calls, true);
  t(!calls.some(c => c.startsWith('admin_etelid_sso_redeem')), 'a rubbish code is refused before the server');
  await b.close();
  console.log('passed ' + P + ', failed ' + F); process.exit(F ? 1 : 0);
})();
