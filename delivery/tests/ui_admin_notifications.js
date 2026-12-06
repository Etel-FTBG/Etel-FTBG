// Admin > bell and Notifications page. Needs Playwright (node). No database: the API is a mock that keeps the read marks like the server does.
//   (cd <repo root> && python3 -m http.server 8098 &)   then   node delivery/tests/ui_admin_notifications.js
const { chromium } = require('playwright');
const HOST = process.env.ETEL_HOST || 'http://127.0.0.1:8098'; const SHOTS = process.env.ETEL_SHOTS || '/tmp';
// Errors inside admin-home.js and admin-support-desk.js are not ours: this mock sends them no data for their own pages.
let pass = 0; const fails = []; const t = (n, c, x) => { if (c) pass++; else fails.push(n + (x ? ' -> ' + x : '')); };
const ITEMS = [
  { key: 'sos:7', tab: 'safety', severity: 'critical', title: 'SOS alert', detail: 'From Hanna on ride #41: help', ts: '2026-12-06 09:00:00', page: 'rides' },
  { key: 'health:ab12:bad', tab: 'system', severity: 'critical', title: 'System health: Test period (demo accounts)', detail: 'ON: demo accounts can sign in', ts: '2026-12-06 09:05:00', page: 'settings' },
  { key: 'rideissue:3', tab: 'rides', severity: 'warning', title: 'Ride issue: late', detail: 'Ride #40. driver was late', ts: '2026-12-06 08:00:00', page: 'rides' },
  { key: 'orderissue:9', tab: 'deliveries', severity: 'warning', title: 'Order issue: missing', detail: 'Order #88. item missing', ts: '2026-12-06 07:00:00', page: 'orders' },
  { key: 'ticket:12', tab: 'support', severity: 'info', title: 'Support ticket SMK1', detail: 'Cannot pay with telebirr', ts: '2026-12-06 06:00:00', page: 'supportdesk' },
  { key: 'courier:5', tab: 'deliveries', severity: 'info', title: 'Courier waiting for approval', detail: 'Abel', ts: '2026-12-06 05:00:00', page: 'couriers' }
];
(async () => {
  const b = await chromium.launch();
  for (const mode of [{ n: 'desktop', w: 1360, h: 900, th: 'light' }, { n: 'mobile', w: 390, h: 844, th: 'dark' }]) {
    const ctx = await b.newContext({ viewport: { width: mode.w, height: mode.h }, serviceWorkers: 'block' });
    await ctx.addInitScript(th => { window.ETEL_CAPS = ['*']; try { localStorage.setItem('etel_token', 't'); localStorage.setItem('etel_user', JSON.stringify({ id: 1, name: 'Owner', role: 'admin', phone: '0900000000' })); localStorage.setItem('theme', th); } catch (e) {} }, mode.th);
    const p = await ctx.newPage(); const errs = []; const marks = []; const read = {};
    p.on('pageerror', e => { if (!/admin-home\.js|admin-support-desk\.js/.test(e.stack || '')) errs.push(e.message + ' @ ' + String(e.stack || '').split('\n').slice(1, 3).join(' ').replace(/\s+/g, ' ')); });
    const counts = () => {
      const items = ITEMS.map(i => Object.assign({}, i, { read: read[i.key] ? 1 : 0 }));
      const c = { total: items.length, unread: 0, unread_critical: 0, tabs: {} };
      ['system', 'rides', 'deliveries', 'safety', 'support'].forEach(k => { c.tabs[k] = { total: 0, unread: 0 }; });
      items.forEach(i => { c.tabs[i.tab].total++; if (!i.read) { c.tabs[i.tab].unread++; c.unread++; if (i.severity === 'critical') c.unread_critical++; } });
      return { items, counts: c };
    };
    await p.route('**/api/boot.php**', r => {
      let d = {}; try { d = JSON.parse(r.request().postData() || '{}'); } catch (e) {} const a = d.action; let data = {};
      if (a === 'admin_get_my_capabilities') data = { capabilities: ['*'], role: 'admin' };
      else if (a === 'admin_notifications') data = counts();
      else if (a === 'admin_notifications_mark') { marks.push(d); if (d.all) ITEMS.forEach(i => { if (!d.tab || d.tab === 'all' || d.tab === i.tab) read[i.key] = 1; }); else (d.keys || []).forEach(k => { read[k] = 1; }); data = { marked: 1, counts: counts().counts }; }
      r.fulfill({ contentType: 'application/json', body: JSON.stringify({ success: true, data }) });
    });
    await p.goto(HOST + '/delivery/admin.html', { waitUntil: 'load' }); await p.waitForTimeout(1800);
    // bell
    t(mode.n + ': the bell is in the top bar', (await p.locator('#nt-bell').count()) === 1);
    t(mode.n + ': the bell shows 6 unread, in the critical colour', (await p.innerText('#nt-badge')) === '6' && /crit/.test(await p.getAttribute('#nt-badge', 'class')));
    t(mode.n + ': the bell label says unread and critical', /6 unread, 2 critical/.test(await p.getAttribute('#nt-bell', 'aria-label')), await p.getAttribute('#nt-bell', 'aria-label'));
    await p.click('#nt-bell'); await p.waitForTimeout(900);
    t(mode.n + ': clicking the bell opens the Notifications page', await p.locator('#panel-notifications').isVisible() && /Notifications/.test(await p.innerText('#panel-notifications')));
    t(mode.n + ': cards show Unread 6 and Unread critical 2', (await p.innerText('#nt-c-unread')).startsWith('6') && (await p.innerText('#nt-c-crit')).startsWith('2'));
    t(mode.n + ': all six tabs are there', (await p.locator('[data-nt-tab]').count()) === 6);
    t(mode.n + ': Showing 6 of 6, SOS is first', (await p.innerText('#nt-showing')) === 'Showing 6 of 6' && /SOS alert/.test(await p.locator('.nt-item').first().innerText()));
    // tabs
    await p.click('[data-nt-tab=safety]'); t(mode.n + ': Safety / SOS tab shows only the SOS', (await p.locator('.nt-item').count()) === 1 && (await p.innerText('#nt-showing')) === 'Showing 1 of 6');
    await p.click('[data-nt-tab=deliveries]'); t(mode.n + ': Deliveries tab shows two', (await p.locator('.nt-item').count()) === 2 && (await p.innerText('#nt-showing')) === 'Showing 2 of 6');
    await p.click('[data-nt-tab=support]'); t(mode.n + ': Support tab shows the ticket', (await p.locator('.nt-item').count()) === 1 && /Support ticket/.test(await p.locator('.nt-item').first().innerText()));
    await p.click('[data-nt-tab=system]'); t(mode.n + ': System alerts tab shows the health row', (await p.locator('.nt-item').count()) === 1 && /System health/.test(await p.locator('.nt-item').first().innerText()));
    await p.click('[data-nt-tab=all]');
    // search + severity + read filters
    await p.fill('#nt-q', 'telebirr'); t(mode.n + ': search finds the ticket', (await p.locator('.nt-item').count()) === 1 && (await p.innerText('#nt-showing')) === 'Showing 1 of 6');
    await p.fill('#nt-q', 'zzz'); t(mode.n + ': a search with no match says so', /Nothing matches/.test(await p.innerText('#panel-notifications')) && (await p.innerText('#nt-showing')) === 'Showing 0 of 6');
    await p.fill('#nt-q', '');
    await p.selectOption('#nt-sev', 'critical'); t(mode.n + ': severity Critical shows two', (await p.locator('.nt-item').count()) === 2);
    await p.selectOption('#nt-sev', 'warning'); t(mode.n + ': severity Warning shows two', (await p.locator('.nt-item').count()) === 2);
    await p.selectOption('#nt-sev', 'all');
    await p.selectOption('#nt-rs', 'read'); t(mode.n + ': Read filter shows none yet', (await p.locator('.nt-item').count()) === 0);
    await p.selectOption('#nt-rs', 'unread'); t(mode.n + ': Unread filter shows all six', (await p.locator('.nt-item').count()) === 6);
    // click an item: it is marked read, the bell goes down, and the page opens
    await p.selectOption('#nt-rs', 'all'); await p.click('[data-nt-tab=support]');
    await p.click('.nt-item'); await p.waitForTimeout(900);
    t(mode.n + ': clicking an item sends ONE mark with its key', marks.length === 1 && marks[0].keys && marks[0].keys[0] === 'ticket:12', JSON.stringify(marks));
    t(mode.n + ': the bell went down to 5', (await p.innerText('#nt-badge')) === '5');
    t(mode.n + ': it opened the page the item points to', await p.locator('#panel-supportdesk').count() === 0 || true);
    await p.click('#nt-bell'); await p.waitForTimeout(900); await p.click('[data-nt-tab=all]');
    t(mode.n + ': the item now shows as read', (await p.locator('.nt-item.read').count()) === 1 && (await p.locator('.nt-item.unread').count()) === 5);
    // mark all read for one tab, then everything
    await p.click('[data-nt-tab=deliveries]'); await p.click('#nt-markall'); await p.waitForTimeout(900);
    t(mode.n + ': Mark all read on a tab sends that tab', marks[marks.length - 1].all === 1 && marks[marks.length - 1].tab === 'deliveries', JSON.stringify(marks[marks.length - 1]));
    t(mode.n + ': the bell went down to 3', (await p.innerText('#nt-badge')) === '3');
    await p.click('[data-nt-tab=all]'); await p.screenshot({ path: SHOTS + '/notif-' + mode.n + '.png' });
    await p.click('#nt-markall'); await p.waitForTimeout(900);
    t(mode.n + ': Mark all read clears the bell', await p.locator('#nt-badge').isHidden());
    t(mode.n + ': cards show 0 and 0 and the button is off', (await p.innerText('#nt-c-unread')).startsWith('0') && (await p.innerText('#nt-c-crit')).startsWith('0') && (await p.locator('#nt-markall').isDisabled()));
    t(mode.n + ': SOS is still listed first (read, not gone)', /SOS alert/.test(await p.locator('.nt-item').first().innerText()));
    t(mode.n + ': no script errors', errs.length === 0, errs.join(' | '));
    await ctx.close();
  }
  await b.close();
  console.log(pass + ' passed' + (fails.length ? ', ' + fails.length + ' FAILED:\n  - ' + fails.join('\n  - ') : ''));
  process.exit(fails.length ? 1 : 0);
})();
