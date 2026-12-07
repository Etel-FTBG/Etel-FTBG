// Run by hand: NODE_PATH=/opt/node22/lib/node_modules node EtelGebeya/tests/ui_card.js
const { chromium } = require('playwright');
const fs = require('fs'), path = require('path');
let P = 0, F = 0; const t = (ok, n) => { if (ok) P++; else { F++; console.log('FAIL: ' + n); } };
(async () => {
  const js = fs.readFileSync(path.join(__dirname, '..', 'admin-card.js'), 'utf8');
  const b = await chromium.launch(); const pg = await b.newPage({ viewport: { width: 1200, height: 500 } });
  await pg.setContent('<body style="margin:0"><div class="sidebar" style="width:220px;height:500px;overflow:auto;display:flex;flex-direction:column;background:#111;color:#fff"><div style="height:900px">menu</div></div><button data-etel-display-open onclick="window.disp=1">d</button></body>');
  await pg.evaluate(() => {
    window.lo = 0; window.doLogout = () => { window.lo++; };
    window.EtelLangs = { open: () => { window.lang = 1; } };
    window.api = async () => ({ ok: true, data: window.ME });
    window.ME = { name: 'Abebe Kebede', role: 'Support Agent', demo: true, phone_hint: '...0006', etel_id: null };
  });
  await pg.addScriptTag({ content: js });
  await pg.evaluate(() => egInitCard());
  await pg.waitForSelector('#eg-card');
  t(await pg.textContent('.eg-av') === 'AK', 'avatar letters');
  t(/Abebe Kebede/.test(await pg.textContent('.eg-who')) && /Support Agent/.test(await pg.textContent('.eg-who')), 'name and role');
  t(await pg.isVisible('.eg-demo'), 'DEMO tag for demo account');
  const box = await pg.$eval('#eg-card', e => { const r = e.getBoundingClientRect(); return r.bottom; });
  t(box <= 500 && box > 440, 'card stays at the bottom of a long menu (sticky)');
  t(await pg.isHidden('#eg-card-menu'), 'menu closed at first');
  await pg.click('#eg-card-btn');
  t(await pg.isVisible('#eg-card-menu'), 'menu opens');
  const labels = await pg.$$eval('#eg-card-menu button', e => e.map(x => x.textContent));
  t(JSON.stringify(labels) === JSON.stringify(['My profile', 'Display size', 'Language', 'Sign out']), 'menu items: ' + labels);
  await pg.click('text=My profile');
  const prof = await pg.textContent('#eg-card-prof');
  t(/Support Agent/.test(prof) && /0006/.test(prof) && /Demo account/.test(prof), 'profile text');
  await pg.click('text=Language'); t(await pg.evaluate(() => window.lang) === 1, 'Language opens picker');
  await pg.click('#eg-card-btn'); await pg.click('text=Display size'); t(await pg.evaluate(() => window.disp) === 1, 'Display size opens');
  await pg.click('#eg-card-btn'); await pg.keyboard.press('Escape'); t(await pg.isHidden('#eg-card-menu'), 'Escape closes');
  await pg.click('#eg-card-btn'); await pg.mouse.click(900, 100); t(await pg.isHidden('#eg-card-menu'), 'outside click closes');
  await pg.click('#eg-card-btn'); await pg.click('text=Sign out'); t(await pg.evaluate(() => window.lo) === 1, 'Sign out calls doLogout');
  // Super Admin without a name, and a second build does not double the card
  await pg.evaluate(() => { window.ME = { name: null, role: null, demo: false }; return egInitCard(); });
  await pg.waitForTimeout(100);
  t(await pg.$$eval('#eg-card', e => e.length) === 1, 'one card after rebuild');
  t(/Super Admin/.test(await pg.textContent('.eg-who')) && !(await pg.$('.eg-demo')), 'Super Admin, no DEMO tag');
  await pg.setViewportSize({ width: 400, height: 500 });
  t(!(await pg.isVisible('.eg-who')) && await pg.isVisible('.eg-av'), 'phone: avatar only');
  await b.close();
  console.log('passed ' + P + ', failed ' + F); process.exit(F ? 1 : 0);
})();
