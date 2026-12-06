// Etel-ID console: the bell, the Notifications page, tabs, filters, read marks, role-aware. Needs Playwright (node). No WordPress: the page frame is a small fixture and the API is a mock.
//   node EtelId/tests/ui_console_inbox.js
const { chromium } = require('playwright'); const fs = require('fs'); const path = require('path');
const ROOT = path.join(__dirname, '..');
let pass = 0; const fails = []; const t = (n, c, x) => { if (c) pass++; else fails.push(n + (x ? ' -> ' + x : '')); };
const tpl = fs.readFileSync(path.join(ROOT, 'templates/admin-console.php'), 'utf8');
const nav = tpl.slice(tpl.indexOf('<nav class="ec-nav"'), tpl.indexOf('</nav>') + 6).replace(/<\?php[\s\S]*?\?>/g, '#');
const FRAME = '<body><div id="ec-side">' + nav + '</div><div class="ec-body"><header class="ec-top"><h1 id="ec-title"></h1><div id="ec-sub"></div><button id="ec-burger"></button><div id="ec-scrim"></div><button id="ec-theme"></button></header><main id="ec-view"></main></div><div id="ec-drawer-bg"><aside id="ec-drawer"></aside></div><div id="ec-toast"></div></body>';
const ALL = [
  { key: 'test:on', tab: 'security', severity: 'critical', title: 'Test period is ON', detail: 'Demo accounts can sign in.', time: '2026-12-06 12:00:00', view: 'staff' },
  { key: 'log:5', tab: 'security', severity: 'critical', title: 'Sign-in attempts blocked', detail: 'Login blocked', time: '2026-12-06 10:00:00', view: 'audit' },
  { key: 'kyc:3:2026-12-05', tab: 'identity', severity: 'important', title: 'Fayda ID photos waiting', detail: 'Abebe is waiting', time: '2026-12-05 11:00:00', view: 'members' },
  { key: 'new:2026-12-06', tab: 'identity', severity: 'info', title: '2 new Etel-IDs today', detail: 'Newly issued', time: '2026-12-06 23:00:00', view: 'members' }
];
(async () => {
  const b = await chromium.launch();
  const cases = [
    { n: 'super admin', cfg: { super: true, caps: ['*'] }, items: ALL },
    { n: 'registrar', cfg: { super: false, caps: ['members.view'] }, items: ALL.filter(i => i.key.indexOf('new:') === 0) }
  ];
  for (const c of cases) {
    const ctx = await b.newContext({ viewport: { width: 390, height: 844 } });
    const p = await ctx.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message));
    const read = {}; const calls = [];
    const view = (tab, sev, q) => c.items.map(i => Object.assign({ read: !!read[i.key] }, i)).filter(i => (tab === 'unread' ? !i.read : (tab === 'all' || i.tab === tab)) && (!sev || i.severity === sev) && (!q || (i.title + i.detail).toLowerCase().indexOf(q.toLowerCase()) >= 0));
    const counts = () => { const un = c.items.filter(i => !read[i.key]); const tabs = { all: c.items.length, unread: un.length, security: 0, identity: 0, checkin: 0 }; c.items.forEach(i => tabs[i.tab]++); return { unread: un.length, critical: un.filter(i => i.severity === 'critical').length, tabs }; };
    await p.route('http://t.test/frame', r => r.fulfill({ contentType: 'text/html', body: FRAME }));
    await p.route('http://t.test/wp-admin/admin-ajax.php', r => {
      const f = r.request().postData() || ''; const g = k => { const m = new RegExp('name="' + k + '"\\r\\n\\r\\n([^\\r]*)').exec(f); return m ? m[1] : ''; }; const a = g('action'); calls.push(a);
      let data = {};
      if (a === 'etelid_inbox') { const cn = counts(); data = g('count_only') === '1' ? { unread: cn.unread, critical: cn.critical } : { items: view(g('tab') || 'all', g('severity'), g('q')), counts: cn, tabs: { all: 'All', unread: 'Unread', security: 'Security', identity: 'Identity', checkin: 'Check-ins' } }; }
      if (a === 'etelid_inbox_mark') { if (g('all') === '1') c.items.forEach(i => { read[i.key] = true; }); else g('keys').split(',').forEach(k => { read[k] = true; }); const cn = counts(); data = { marked: 1, unread: cn.unread, critical: cn.critical }; }
      if (a.indexOf('members_list') > 0) data = { members: [], stats: {}, total: 0, page: 1, pages: 1 };
      if (a.indexOf('audit_list') > 0) data = { entries: [], total: 0, pages: 1 };
      r.fulfill({ contentType: 'application/json', body: JSON.stringify({ success: true, data }) });
    });
    await p.addInitScript(cfg => { window.EtelIDConsole = Object.assign({ ajax: 'http://t.test/wp-admin/admin-ajax.php', nonce: 'n', url: '/', name: 'T', id: 'EG-1' }, cfg); }, c.cfg);
    await p.goto('http://t.test/frame');
    await p.addScriptTag({ path: path.join(ROOT, 'public/js/etelid-console-staff.js') });
    await p.addScriptTag({ path: path.join(ROOT, 'public/js/etelid-console-inbox.js') });
    await p.addScriptTag({ path: path.join(ROOT, 'public/js/etelid-console.js') });
    await p.waitForTimeout(700);
    const n0 = c.items.length;
    t(c.n + ': the bell is in the top bar on a phone', await p.locator('#ec-bell').isVisible());
    t(c.n + ': the bell shows ' + n0 + ' unread', (await p.locator('#ec-bell .eb-n').innerText()) === String(n0), await p.locator('#ec-bell .eb-n').innerText());
    t(c.n + ': the bell is red only when something critical is unread', (await p.locator('#ec-bell').getAttribute('class')).indexOf('crit') >= 0 === c.items.some(i => i.severity === 'critical'));
    t(c.n + ': the menu has a Notifications page', await p.locator('#ec-nav a[data-view="notifications"]').count() === 1);
    await p.click('#ec-bell'); await p.waitForTimeout(500);
    t(c.n + ': the bell opens the Notifications page', /Notifications/.test(await p.locator('#ec-title').innerText()));
    t(c.n + ': it lists ' + n0 + ' items', (await p.locator('.nt-row').count()) === n0, await p.locator('.nt-row').count());
    if (c.cfg.super) {
      t('critical items are on top', (await p.locator('.nt-row').first().innerText()).indexOf('Test period is ON') >= 0);
      await p.click('[data-nt-tab="identity"]'); await p.waitForTimeout(300);
      t('the Identity tab shows 2 items', (await p.locator('.nt-row').count()) === 2);
      await p.click('[data-nt-tab="all"]'); await p.waitForTimeout(300);
      await p.selectOption('#nt-sev', 'critical'); await p.waitForTimeout(300);
      t('the critical filter shows 2 items', (await p.locator('.nt-row').count()) === 2);
      await p.selectOption('#nt-sev', ''); await p.waitForTimeout(300);
      await p.fill('#nt-q', 'fayda'); await p.waitForTimeout(600);
      t('search finds the Fayda item and keeps the box focused', (await p.locator('.nt-row').count()) === 1 && (await p.evaluate(() => document.activeElement && document.activeElement.id)) === 'nt-q');
      await p.fill('#nt-q', ''); await p.waitForTimeout(600);
      await p.click('.nt-row[data-nt-key="kyc:3:2026-12-05"]'); await p.waitForTimeout(600);
      t('tapping an item opens its page (Members)', /Members/.test(await p.locator('#ec-title').innerText()));
      t('... and marks it read (bell goes down by one)', (await p.locator('#ec-bell .eb-n').innerText()) === String(n0 - 1), await p.locator('#ec-bell .eb-n').innerText());
      await p.click('#ec-bell'); await p.waitForTimeout(500);
      await p.click('#nt-all'); await p.waitForTimeout(600);
      t('Mark all read clears the bell', !(await p.locator('#ec-bell').getAttribute('class')).includes('has'));
      t('read items lose the unread look', (await p.locator('.nt-row.unread').count()) === 0);
    } else {
      t('a registrar does not get security or Super Admin items', (await p.locator('.nt-row').allInnerTexts()).join(' ').indexOf('Test period') < 0);
    }
    t(c.n + ': no page errors', errs.length === 0, errs.join(' | '));
    await ctx.close();
  }
  await b.close();
  console.log(pass + ' passed, ' + fails.length + ' failed'); fails.forEach(f => console.log('FAIL ' + f)); process.exit(fails.length ? 1 : 0);
})();
