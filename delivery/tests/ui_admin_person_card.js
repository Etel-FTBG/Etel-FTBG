// Admin > person card at the bottom of the side menu. Needs Playwright (node). No database: the API is a mock.
//   (cd <repo root> && python3 -m http.server 8098 &)   then   node delivery/tests/ui_admin_person_card.js
const { chromium } = require('playwright');
const HOST = process.env.ETEL_HOST || 'http://127.0.0.1:8098'; const SHOTS = process.env.ETEL_SHOTS || '/tmp';
// Errors inside admin-home.js are not ours: this mock sends it no data for its own page.
let pass = 0; const fails = []; const t = (n, c, x) => { if (c) pass++; else fails.push(n + (x ? ' -> ' + x : '')); };
(async () => {
  const b = await chromium.launch();
  const cases = [
    { n: 'desktop owner', w: 1360, h: 900, phone: false, me: { name: 'Hanna Wolde', staff_role: '', demo: false, caps: ['*'] }, ini: 'HW', role: 'Super Admin', demo: false },
    { n: 'desktop demo', w: 1360, h: 900, phone: false, me: { name: 'Demo - Finance Officer', staff_role: 'Finance Officer', demo: true, caps: ['finance.view', 'orders.view'] }, ini: 'DO', role: 'Finance Officer', demo: true },
    { n: 'mobile owner', w: 390, h: 844, phone: true, me: { name: 'Hanna Wolde', staff_role: '', demo: false, caps: ['*'] }, ini: 'HW', role: 'Super Admin', demo: false },
    { n: 'mobile demo', w: 390, h: 844, phone: true, me: { name: 'Demo - Finance Officer', staff_role: 'Finance Officer', demo: true, caps: ['finance.view', 'orders.view'] }, ini: 'DO', role: 'Finance Officer', demo: true }
  ];
  for (const c of cases) {
    const ctx = await b.newContext({ viewport: { width: c.w, height: c.h }, serviceWorkers: 'block' });
    await ctx.addInitScript(me => { try { localStorage.setItem('etel_token', 't'); localStorage.setItem('etel_user', JSON.stringify({ id: 1, name: me.name, role: 'admin', phone: '0900000000' })); localStorage.setItem('theme', 'light'); } catch (e) {} }, c.me);
    const p = await ctx.newPage(); const errs = [];
    p.on('pageerror', e => { if (!/admin-home\.js/.test(e.stack || '')) errs.push(e.message); });
    await p.route('**/api/boot.php**', r => {
      let d = {}; try { d = JSON.parse(r.request().postData() || '{}'); } catch (e) {}
      const data = d.action === 'admin_get_my_capabilities' ? { capabilities: c.me.caps, staff_role: c.me.staff_role || null, demo: c.me.demo, name: c.me.name } : {};
      r.fulfill({ contentType: 'application/json', body: JSON.stringify({ success: true, data }) });
    });
    await p.goto(HOST + '/delivery/admin.html', { waitUntil: 'load' }); await p.waitForTimeout(2000);
    await p.evaluate(() => { window.__out = 0; window.__lang = 0; window.doLogout = () => { window.__out++; }; if (window.EtelLangs) window.EtelLangs.open = () => { window.__lang++; }; });
    if (c.phone) {
      t(c.n + ': the card is NOT in the top strip on a phone', !(await p.locator('.sidebar > .pc-wrap').isVisible()));
      await p.click('[data-aws-pages]'); await p.waitForTimeout(700);
    }
    const wrap = c.phone ? p.locator('.aws-sheet .pc-wrap') : p.locator('.sidebar > .pc-wrap');
    t(c.n + ': the card is shown in the menu', await wrap.isVisible());
    const card = wrap.locator('.pc-card');
    t(c.n + ': avatar letters ' + c.ini, (await wrap.locator('.pc-av').innerText()) === c.ini, await wrap.locator('.pc-av').innerText());
    t(c.n + ': name and role are shown', (await wrap.locator('.pc-name').innerText()).indexOf(c.me.name) === 0 && (await wrap.locator('.pc-role').innerText()) === c.role, await wrap.innerText());
    t(c.n + ': DEMO tag ' + (c.demo ? 'is shown' : 'is NOT shown'), (await wrap.locator('.pc-demo').count()) === (c.demo ? 1 : 0));
    // the card sits at the bottom of the menu, inside the screen
    const bb = await wrap.boundingBox();
    t(c.n + ': the card is at the bottom, fully on screen', bb && bb.y + bb.height <= c.h + 1 && bb.y + bb.height >= c.h - 140 && bb.y > c.h / 2, JSON.stringify(bb));
    // menu
    await card.click(); await p.waitForTimeout(250);
    const items = await wrap.locator('.pc-item').allInnerTexts();
    t(c.n + ': tapping opens My profile, Theme, Language, Sign out', items.length === 4 && /My profile/.test(items[0]) && /Theme/.test(items[1]) && /Language/.test(items[2]) && /Sign out/.test(items[3]), JSON.stringify(items));
    t(c.n + ': aria-expanded is true', (await card.getAttribute('aria-expanded')) === 'true');
    await p.screenshot({ path: SHOTS + '/pcard-' + c.n.replace(' ', '-') + '.png' });
    // Theme
    await wrap.locator('[data-pc=theme]').click(); await p.waitForTimeout(400);
    t(c.n + ': Theme switches to dark', await p.evaluate(() => document.body.classList.contains('dark-theme')));
    await wrap.locator('.pc-card').click(); await p.waitForTimeout(200);
    t(c.n + ': the Theme line now says Dark', /Dark/.test(await wrap.locator('[data-pc=theme]').innerText()));
    await wrap.locator('[data-pc=theme]').click(); await p.waitForTimeout(300);
    t(c.n + ': Theme switches back to light', !(await p.evaluate(() => document.body.classList.contains('dark-theme'))));
    // Language
    await wrap.locator('.pc-card').click(); await wrap.locator('[data-pc=lang]').click(); await p.waitForTimeout(200);
    t(c.n + ': Language opens the language picker', (await p.evaluate(() => window.__lang)) === 1);
    // Profile
    await wrap.locator('.pc-card').click(); await wrap.locator('[data-pc=profile]').click(); await p.waitForTimeout(250);
    const dlg = p.locator('[data-pc-dialog]');
    t(c.n + ': My profile opens with the name, phone and role', (await dlg.isVisible()) && /0900000000/.test(await dlg.innerText()) && (await dlg.innerText()).indexOf(c.me.name) >= 0 && (await dlg.innerText()).indexOf(c.role) >= 0, await dlg.innerText());
    t(c.n + ': the profile ' + (c.demo ? 'says Demo' : 'has no Demo line'), /Demo \(test period\)/.test(await dlg.innerText()) === c.demo);
    await p.keyboard.press('Escape'); await p.waitForTimeout(200);
    t(c.n + ': Escape closes the profile', (await p.locator('[data-pc-dialog]').count()) === 0);
    // Escape closes the menu; outside click closes the menu
    await wrap.locator('.pc-card').click(); await p.keyboard.press('Escape'); await p.waitForTimeout(150);
    t(c.n + ': Escape closes the menu', await wrap.locator('.pc-menu').isHidden());
    // Sign out
    await wrap.locator('.pc-card').click(); await wrap.locator('[data-pc=out]').click(); await p.waitForTimeout(200);
    t(c.n + ': Sign out calls the sign-out of the admin page once', (await p.evaluate(() => window.__out)) === 1);
    t(c.n + ': no password, token or hash anywhere in the card', !/token|password|hash/i.test(await wrap.innerHTML()));
    t(c.n + ': no script errors', errs.length === 0, errs.join(' | '));
    await ctx.close();
  }
  await b.close();
  console.log(pass + ' passed' + (fails.length ? ', ' + fails.length + ' FAILED:\n  - ' + fails.join('\n  - ') : ''));
  process.exit(fails.length ? 1 : 0);
})();
