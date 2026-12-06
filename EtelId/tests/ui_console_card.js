// Etel-ID console: the person card at the bottom of the side menu (desktop and phone). Needs Playwright (node). No WordPress: the frame is the real console markup, the API is a mock.
//   node EtelId/tests/ui_console_card.js
const { chromium } = require('playwright'); const fs = require('fs'); const path = require('path');
const ROOT = path.join(__dirname, '..');
let pass = 0; const fails = []; const t = (n, c, x) => { if (c) pass++; else fails.push(n + (x ? ' -> ' + x : '')); };
const tpl = fs.readFileSync(path.join(ROOT, 'templates/admin-console.php'), 'utf8');
const body = tpl.slice(tpl.indexOf('<div class="ec-shell">'), tpl.indexOf('<script src')).replace(/<\?php[\s\S]*?\?>/g, '#');
const css = fs.readFileSync(path.join(ROOT, 'public/css/etelid-console.css'), 'utf8');
const FRAME = '<html data-eid-theme="light"><head><meta name="viewport" content="width=device-width,initial-scale=1"><style>' + css + '</style></head>' + body + '</html>';
(async () => {
  const b = await chromium.launch();
  const cases = [
    { n: 'desktop super admin', w: 1280, h: 800, phone: false, cfg: { super: true, caps: ['*'], name: 'Hanna Wolde', id: 'EG-2026-00001', demo: false }, ini: 'HW', role: 'Super Admin', demo: false },
    { n: 'desktop demo', w: 1280, h: 800, phone: false, cfg: { super: false, caps: ['members.view'], name: 'Demo - Registrar', staff_role: 'Registrar', id: 'EG-2026-00009', demo: true }, ini: 'DR', role: 'Registrar', demo: true },
    { n: 'phone super admin', w: 390, h: 800, phone: true, cfg: { super: true, caps: ['*'], name: 'Hanna Wolde', id: 'EG-2026-00001', demo: false }, ini: 'HW', role: 'Super Admin', demo: false },
    { n: 'phone staff', w: 390, h: 800, phone: true, cfg: { super: false, caps: ['members.view', 'audit.view'], name: 'Selam Tesfaye Alemu', staff_role: 'Support Agent', id: 'EG-2026-00005', demo: false }, ini: 'SA', role: 'Support Agent', demo: false }
  ];
  for (const c of cases) {
    const ctx = await b.newContext({ viewport: { width: c.w, height: c.h } });
    const p = await ctx.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message));
    await p.route('http://t.test/wp-admin/admin-ajax.php', r => r.fulfill({ contentType: 'application/json', body: JSON.stringify({ success: true, data: { members: [], stats: {}, total: 0, page: 1, pages: 1, entries: [], unread: 0, critical: 0, items: [], counts: { unread: 0, critical: 0, tabs: {} }, tabs: {} } }) }));
    await p.route('http://t.test/frame', r => r.fulfill({ contentType: 'text/html', body: FRAME }));
    await p.route(/#|\.(png|webp|jpg)/, r => r.abort());
    await p.addInitScript(cfg => { window.EtelIDConsole = Object.assign({ ajax: 'http://t.test/wp-admin/admin-ajax.php', nonce: 'n', url: '/', portal: '/portal/', logout: '/logout/' }, cfg); window.__lang = 0; window.EtelLangs = { open: function () { window.__lang++; } }; }, c.cfg);
    await p.goto('http://t.test/frame');
    for (const f of ['staff', 'inbox', 'card', '']) await p.addScriptTag({ path: path.join(ROOT, 'public/js/etelid-console' + (f ? '-' + f : '') + '.js') });
    await p.waitForTimeout(600);
    if (c.phone) { { const cb = await p.locator('.pc-card').boundingBox(); t(c.n + ': the card is off screen while the menu is closed', cb && cb.x + cb.width <= 0, JSON.stringify(cb)); } await p.click('#ec-burger'); await p.waitForTimeout(500); }
    t(c.n + ': the card is shown in the side menu', await p.locator('.ec-side .pc-card').isVisible());
    t(c.n + ': avatar letters ' + c.ini, (await p.locator('.pc-av').first().innerText()) === c.ini, await p.locator('.pc-av').first().innerText());
    t(c.n + ': name and role are shown', (await p.locator('.pc-name').innerText()) === c.cfg.name && (await p.locator('.pc-role').innerText()) === c.role, await p.locator('.pc-card').innerText());
    t(c.n + ': DEMO tag ' + (c.demo ? 'is shown' : 'is NOT shown'), (await p.locator('.pc-demo').count()) === (c.demo ? 1 : 0));
    const bb = await p.locator('.ec-side .pc-card').boundingBox();
    t(c.n + ': the card sits at the bottom of the menu, fully on screen', bb && bb.y + bb.height <= c.h + 1 && bb.y + bb.height >= c.h - 40 && bb.y > c.h / 2, JSON.stringify(bb));
    await p.click('#pc-card'); await p.waitForTimeout(250);
    const items = await p.locator('#pc-menu .pc-item').allInnerTexts();
    t(c.n + ': the menu has My profile, Theme, Language, Sign out', items.length === 4 && /My profile/.test(items[0]) && /Theme/.test(items[1]) && /Language/.test(items[2]) && /Sign out/.test(items[3]), JSON.stringify(items));
    t(c.n + ': aria-expanded is true', (await p.getAttribute('#pc-card', 'aria-expanded')) === 'true');
    const mb = await p.locator('#pc-menu').boundingBox();
    t(c.n + ': the menu opens above the card and stays on screen', mb && mb.y >= 0 && mb.y + mb.height <= bb.y + 2, JSON.stringify(mb));
    t(c.n + ': Sign out points to the logout address', (await p.getAttribute('#pc-menu [data-pc=out]', 'href')) === '/logout/');
    await p.click('#pc-menu [data-pc=theme]'); await p.waitForTimeout(250);
    t(c.n + ': Theme switches to dark', (await p.getAttribute('html', 'data-eid-theme')) === 'dark');
    await p.click('#pc-card'); await p.click('#pc-menu [data-pc=lang]'); await p.waitForTimeout(250);
    t(c.n + ': Language opens the language list', (await p.evaluate(() => window.__lang)) === 1);
    t(c.n + ': Language closes the phone menu so the list is not hidden behind it', !c.phone || !(await p.evaluate(() => document.body.classList.contains('nav-open'))));
    if (c.phone) { await p.click('#ec-burger'); await p.waitForTimeout(500); }
    await p.click('#pc-card'); await p.click('#pc-menu [data-pc=profile]'); await p.waitForTimeout(250);
    t(c.n + ': My profile shows the Etel-ID and the portal link', (await p.locator('.pc-box').isVisible()) && /EG-2026/.test(await p.locator('.pc-box').innerText()) && (await p.getAttribute('.pc-box a.btn', 'href')) === '/portal/');
    await p.keyboard.press('Escape'); await p.waitForTimeout(250);
    t(c.n + ': Escape closes the profile', !(await p.locator('.pc-box').isVisible()));
    if (c.phone) t(c.n + ': ... but not the whole menu', await p.evaluate(() => document.body.classList.contains('nav-open')));
    await p.click('#pc-card'); await p.keyboard.press('Escape'); await p.waitForTimeout(250);
    t(c.n + ': Escape closes the card menu', !(await p.locator('#pc-menu').evaluate(e => e.classList.contains('open'))));
    t(c.n + ': no page errors', errs.length === 0, errs.join(' | '));
    await ctx.close();
  }
  await b.close();
  console.log(pass + ' passed, ' + fails.length + ' failed'); fails.forEach(f => console.log('FAIL ' + f)); process.exit(fails.length ? 1 : 0);
})();
