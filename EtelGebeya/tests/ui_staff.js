// Run by hand: NODE_PATH=/opt/node22/lib/node_modules node EtelGebeya/tests/ui_staff.js
const { chromium } = require('playwright');
const fs = require('fs'), path = require('path');
let P = 0, F = 0; const t = (ok, n) => { if (ok) P++; else { F++; console.log('FAIL: ' + n); } };
(async () => {
  const js = fs.readFileSync(path.join(__dirname, '..', 'admin-staff.js'), 'utf8');
  const b = await chromium.launch(); const pg = await b.newPage();
  const html = '<body><div id="panel-staff"><div id="staff-root"></div></div></body>';
  await pg.setContent(html);
  await pg.evaluate(() => {
    window.state = { test: false, demo: false, made: false, calls: [] };
    window.api = async (a, p, m) => {
      state.calls.push([a, JSON.stringify(p), m]);
      if (a === 'admin_get_my_capabilities') return { ok: true, data: { capabilities: ['*'], role: 'Super Admin', demo: state.demo, test_period: state.test } };
      if (a === 'staff_overview') return { ok: true, data: { test_period: state.test, demo: state.made ? [{ id: 7, key: 'support_agent', role: 'Support Agent', phone: '0900300006' }] : [], roles: [{ key: 'k', role: 'Support Agent', caps: ['support.view'] }], locked: ['owner.only'], audit: [] } };
      if (a === 'staff_test_period') { state.test = p.on === '1'; return { ok: true, data: {} }; }
      if (a === 'staff_demo_create') { state.made = true; return { ok: true, data: { made: [{ role: 'Support Agent', phone: '0900300006', password: 'Secret123Pass' }] } }; }
      if (a === 'staff_end_test') return { ok: p.confirm === 'END TEST', error: 'Type END TEST', data: {} };
      return { ok: true, data: {} };
    };
  });
  await pg.addScriptTag({ content: js });
  await pg.evaluate(() => loadStaffPanel());
  await pg.waitForSelector('#staff-toggle');
  let txt = await pg.textContent('#staff-root');
  t(/Test period is OFF/.test(txt), 'shows OFF');
  t(/No demo accounts yet/.test(txt), 'empty demo list');
  t(!/Secret123Pass/.test(txt), 'no password before create');
  await pg.click('#staff-create'); await pg.waitForSelector('code');
  txt = await pg.textContent('#staff-root');
  t(/Secret123Pass/.test(txt) && /0900300006/.test(txt), 'password shown once after create');
  await pg.click('#staff-toggle'); await pg.waitForFunction(() => /Test period is ON/.test(document.getElementById('staff-root').textContent));
  t(true, 'toggle ON');
  await pg.waitForSelector('#eg-staff-bar');
  t(await pg.getAttribute('#eg-staff-bar', 'data-kind') === 'test' && /TEST PERIOD IS ON/.test(await pg.textContent('#eg-staff-bar')), 'red test bar while ON');
  const dlg = []; pg.on('dialog', d => { dlg.push(d.message()); d.accept(); });
  await pg.fill('#staff-confirm', 'nope'); await pg.click('#staff-end'); await pg.waitForTimeout(200);
  t(dlg.length === 1, 'wrong confirm text refused');
  await pg.evaluate(() => { state.demo = true; state.test = true; return egRefreshStaffBar(); });
  await pg.waitForTimeout(100);
  t(await pg.getAttribute('#eg-staff-bar', 'data-kind') === 'demo' && /DEMO account/.test(await pg.textContent('#eg-staff-bar')), 'gold demo bar for demo account');
  await pg.evaluate(() => { state.demo = false; state.test = false; return egRefreshStaffBar(); });
  await pg.waitForTimeout(100);
  t(await pg.$('#eg-staff-bar') === null, 'no bar when OFF');
  await b.close();
  console.log('passed ' + P + ', failed ' + F); process.exit(F ? 1 : 0);
})();
