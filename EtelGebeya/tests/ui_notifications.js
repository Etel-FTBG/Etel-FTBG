// Run by hand: NODE_PATH=/opt/node22/lib/node_modules node EtelGebeya/tests/ui_notifications.js
const { chromium } = require('playwright');
const fs = require('fs'), path = require('path');
let P = 0, F = 0; const t = (ok, n) => { if (ok) P++; else { F++; console.log('FAIL: ' + n); } };
(async () => {
  const js = fs.readFileSync(path.join(__dirname, '..', 'admin-notifications.js'), 'utf8');
  const b = await chromium.launch(); const pg = await b.newPage();
  await pg.setContent('<body><span style="position:relative"><button id="eg-bell" onclick="egBellToggle()">bell<span id="eg-bell-n" style="display:none"></span></button><div id="eg-bell-box" style="display:none"></div></span><div class="nav-item" data-panel="disputes"></div><div id="notif-root"></div></body>');
  await pg.evaluate(() => {
    window.sw = []; window.switchPanel = (p) => sw.push(p);
    window.S = { items: [
      { key: 'disputes_open', level: 'critical', count: 2, page: 'disputes', text: '2 open dispute(s) need an answer', unread: true },
      { key: 'reviews_pending', level: 'normal', count: 3, page: 'reviews', text: '3 review(s) to moderate', unread: true } ] };
    window.api = async (a, p) => {
      if (a === 'notifications_mark') S.items.forEach(i => { if (p.key === 'all' || i.key === p.key) i.unread = false; });
      const u = S.items.filter(i => i.unread);
      return { ok: true, data: { items: S.items, unread: u.length, critical_unread: u.filter(i => i.level === 'critical').length } };
    };
  });
  await pg.addScriptTag({ content: js });
  await pg.waitForFunction(() => document.getElementById('eg-bell-n').style.display === 'block');
  t(await pg.textContent('#eg-bell-n') === '2', 'badge shows 2');
  t((await pg.$eval('#eg-bell-n', e => e.style.background)).length > 0, 'badge colour set');
  await pg.click('#eg-bell');
  await pg.waitForSelector('#eg-bell-box [data-nkey]');
  t(await pg.isVisible('#eg-bell-box'), 'dropdown opens');
  const txt = await pg.textContent('#eg-bell-box');
  t(/2 open dispute/.test(txt) && /3 review/.test(txt), 'items listed');
  t((await pg.$$eval('#eg-bell-box [data-nkey]', e => e.map(x => x.dataset.nkey)))[0] === 'disputes_open', 'critical first');
  await pg.click('[data-nkey="disputes_open"]');
  await pg.waitForTimeout(200);
  t(await pg.evaluate(() => sw[0]) === 'disputes', 'click opens its page');
  t(await pg.textContent('#eg-bell-n') === '1', 'badge drops to 1');
  t(!(await pg.isVisible('#eg-bell-box')), 'dropdown closes');
  await pg.click('#eg-bell'); await pg.waitForSelector('[data-nall]');
  await pg.click('#eg-bell-box [data-nall]'); await pg.waitForTimeout(200);
  t(await pg.$eval('#eg-bell-n', e => e.style.display) === 'none', 'mark all hides badge');
  await pg.evaluate(() => { S.items = []; return loadNotifPanel(); });
  await pg.waitForTimeout(150);
  t(/Nothing needs your attention/.test(await pg.textContent('#notif-root')), 'empty page message');
  await b.close();
  console.log('passed ' + P + ', failed ' + F); process.exit(F ? 1 : 0);
})();
