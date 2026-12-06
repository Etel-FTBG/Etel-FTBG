// Etel-ID console: menu by role, DEMO and Test period bars, the Staff & demo team page. Needs Playwright (node). No WordPress: the page frame is a small fixture and the API is a mock.
//   node EtelId/tests/ui_console_staff.js
const { chromium } = require('playwright'); const fs = require('fs'); const path = require('path');
const ROOT = path.join(__dirname, '..');
let pass = 0; const fails = []; const t = (n, c, x) => { if (c) pass++; else fails.push(n + (x ? ' -> ' + x : '')); };
const tpl = fs.readFileSync(path.join(ROOT, 'templates/admin-console.php'), 'utf8');
const nav = tpl.slice(tpl.indexOf('<nav class="ec-nav"'), tpl.indexOf('</nav>') + 6).replace(/<\?php[\s\S]*?\?>/g, '#');
const FRAME = '<body><div id="ec-side">' + nav + '</div><div class="ec-body"><h1 id="ec-title"></h1><div id="ec-sub"></div><button id="ec-burger"></button><div id="ec-scrim"></div><button id="ec-theme"></button><main id="ec-view"></main></div><div id="ec-drawer-bg"><aside id="ec-drawer"></aside></div><div id="ec-toast"></div></body>';
(async () => {
  const b = await chromium.launch();
  const cases = [
    { n: 'super admin', cfg: { super: true, caps: ['*'], test_on: false, demo: false }, show: ['members', 'issue', 'fayda', 'roles', 'print', 'biometric', 'checkin', 'audit', 'password', 'staff', 'settings', 'updater', 'qr', 'tools'], hide: [] },
    { n: 'registrar', cfg: { super: false, caps: ['members.view', 'members.issue', 'members.manage', 'cards.print'], test_on: false, demo: false, staff_role: 'Registrar' }, show: ['members', 'issue', 'print', 'qr'], hide: ['staff', 'settings', 'updater', 'tools', 'password', 'audit', 'fayda', 'biometric', 'checkin', 'roles'] },
    { n: 'support agent', cfg: { super: false, caps: ['members.view', 'password.reset', 'audit.view'], test_on: false, demo: false, staff_role: 'Support Agent' }, show: ['members', 'password', 'audit'], hide: ['issue', 'staff', 'settings', 'updater', 'print', 'qr'] },
    { n: 'demo reporting user', cfg: { super: false, caps: ['members.view', 'audit.view'], test_on: true, demo: true, staff_role: 'Reporting User' }, show: ['members', 'audit'], hide: ['issue', 'staff', 'password', 'settings'], demoBar: true }
  ];
  let state;
  for (const c of cases) {
    const ctx = await b.newContext({ viewport: { width: 1280, height: 900 } });
    const p = await ctx.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message));
    state = { test_on: false, calls: [], demo: [] };
    await p.route('http://t.test/wp-admin/admin-ajax.php', r => {
      const f = r.request().postData() || ''; const m = /name="action"\r\n\r\n([^\r]+)/.exec(f); const a = m ? m[1] : '';
      state.calls.push(a); let data = {};
      if (a === 'etelid_staff_overview') data = { roles: [{ name: 'Registrar', note: 'Issues IDs', caps: ['members.view'] }, { name: 'Support Agent', note: 'Passwords', caps: ['password.reset'] }], staff: state.demo.map((d, i) => ({ member_id: i + 1, role: d.role, demo: true, active: true, etel_id: 'EG-1', name: d.name, phone: d.phone })), caps: { 'members.view': 'See members', 'password.reset': 'Reset password' }, test_on: state.test_on, demo_locked: ['password.reset'], audit: [] };
      if (a === 'etelid_staff_demo_create') { state.demo = [{ role: 'Registrar', name: 'Demo - Registrar', phone: '0900200001' }, { role: 'Support Agent', name: 'Demo - Support Agent', phone: '0900200002' }]; data = { made: state.demo.map(d => ({ role: d.role, name: d.name, phone: d.phone, password: 'Abcd2345Efgh6789' })), message: '2 demo accounts made.' }; }
      if (a === 'etelid_staff_test') { state.test_on = /name="on"\r\n\r\n1/.test(f); data = { test_on: state.test_on, message: 'ok' }; }
      if (a.indexOf('members_list') > 0) data = { members: [], stats: {}, total: 0, page: 1, pages: 1 };
      if (a.indexOf('audit_list') > 0) data = { entries: [], total: 0, pages: 1 };
      r.fulfill({ contentType: 'application/json', body: JSON.stringify({ success: true, data }) });
    });
    await p.addInitScript(cfg => { window.EtelIDConsole = Object.assign({ ajax: 'http://t.test/wp-admin/admin-ajax.php', nonce: 'n', url: '/', name: 'T', id: 'EG-1' }, cfg); }, c.cfg);
    await p.route('http://t.test/frame', r => r.fulfill({ contentType: 'text/html', body: FRAME }));
    await p.goto('http://t.test/frame');
    await p.addScriptTag({ path: path.join(ROOT, 'public/js/etelid-console-staff.js') });
    await p.addScriptTag({ path: path.join(ROOT, 'public/js/etelid-console.js') });
    await p.waitForTimeout(500);
    for (const v of c.show) t(c.n + ': menu shows ' + v, await p.locator('#ec-nav a[data-view="' + v + '"]').isVisible());
    for (const v of c.hide) t(c.n + ': menu hides ' + v, !(await p.locator('#ec-nav a[data-view="' + v + '"]').isVisible()));
    t(c.n + ': DEMO bar ' + (c.demoBar ? 'shown' : 'not shown'), (await p.locator('#ec-demo-bar').count()) === (c.demoBar ? 1 : 0));
    if (c.cfg.super) {
      await p.click('#ec-nav a[data-view="staff"]'); await p.waitForTimeout(500);
      t('staff page opens with the Test period, demo team and roles', /Test period/.test(await p.locator('#ec-view').innerText()) && /Create demo team/.test(await p.locator('#ec-view').innerText()));
      t('Test period is OFF at first and no red bar', (await p.locator('#ec-test-bar').count()) === 0);
      await p.click('[data-st-demo]'); await p.waitForTimeout(500);
      const txt = await p.locator('#ec-view').innerText();
      t('one tap makes the demo team and shows the passwords once', /Demo passwords - copy now/.test(txt) && /Abcd2345Efgh6789/.test(txt) && /0900200002/.test(txt));
      t('the demo list shows both accounts', (await p.locator('[data-st-newpw]').count()) === 2);
      await p.click('[data-st-test="1"]'); await p.waitForTimeout(500);
      t('switching the Test period ON shows the red bar', (await p.locator('#ec-test-bar').count()) === 1 && /TEST PERIOD IS ON/.test(await p.locator('#ec-test-bar').innerText()));
      await p.click('[data-st-test="0"]'); await p.waitForTimeout(500);
      t('switching it OFF removes the red bar', (await p.locator('#ec-test-bar').count()) === 0);
      t('the roles can be opened and have checkboxes', (await p.locator('details input[data-cap]').count()) >= 2);
    } else {
      t(c.n + ': never asks the Staff page API', state.calls.indexOf('etelid_staff_overview') < 0);
    }
    t(c.n + ': no page errors', errs.length === 0, errs.join(' | '));
    await ctx.close();
  }
  await b.close();
  console.log(pass + ' passed, ' + fails.length + ' failed'); fails.forEach(f => console.log('FAIL ' + f)); process.exit(fails.length ? 1 : 0);
})();
