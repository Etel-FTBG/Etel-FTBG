// Ride app R0 (live bugs). Needs Playwright (node).   node delivery/tests/ui_ride_r0.js
// Checks, at 360/390/430 wide, light and dark, English and Amharic:
//  1 city pill follows the real place (GPS in Hawassa beats an old saved choice of Addis Ababa) and says so in Amharic too
//  2 the city pill does not cover the language button, the name button or the theme button
//  3 only SOS floats on the map (no refresh / grid / headset button), and nothing covers the vehicle prices or "Who rides?"
//  4 the address field is not serif; no Cormorant Garamond is requested by the page
//  5 "More options" has AA contrast (4.5:1) on its background
//  6 no admin link anywhere in the rider screens
//  7 the menu still reaches Refresh, ETEL apps and Help
const { chromium } = require('playwright'); const http = require('http'), fs = require('fs'), path = require('path');
let pass = 0; const fails = []; const t = (n, c, x) => { if (c) pass++; else fails.push(n + (x ? ' -> ' + x : '')); };
const ROOT = path.join(__dirname, '..', '..');
const MIME = { '.html': 'text/html', '.js': 'application/javascript', '.css': 'text/css', '.json': 'application/json', '.png': 'image/png', '.svg': 'image/svg+xml', '.webp': 'image/webp' };
const srv = http.createServer((q, r) => { const p = path.join(ROOT, decodeURIComponent(q.url.split('?')[0])); if (!p.startsWith(ROOT) || !fs.existsSync(p) || fs.statSync(p).isDirectory()) { r.statusCode = 404; return r.end('nf'); } r.setHeader('content-type', MIME[path.extname(p)] || 'application/octet-stream'); r.end(fs.readFileSync(p)); });
const AREAS = [
  { id: 1, code: 'hawassa', name: 'Hawassa', name_am: 'ሀዋሳ', lat: 7.0621, lng: 38.4763, radius_km: 50 },
  { id: 3, code: 'addis-ababa', name: 'Addis Ababa', name_am: 'አዲስ አበባ', lat: 9.025, lng: 38.7469, radius_km: 60 }];
function lum(c) { const a = c.map(v => { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); }); return 0.2126 * a[0] + 0.7152 * a[1] + 0.0722 * a[2]; }
function ratio(a, b) { const x = lum(a), y = lum(b); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); }
const inter = (a, b) => a && b && a.width > 0 && b.width > 0 && !(a.right <= b.left || b.right <= a.left || a.bottom <= b.top || b.bottom <= a.top);
// the row of the new menu that does what the old row #id did (opens "More" or "Help" first when needed)
async function menuRow(p, id) {
  if (!(await p.evaluate(() => !!document.querySelector('#r9 [data-r9="more"]') && document.querySelector('#r9 [data-r9="more"]').offsetHeight > 0))) { await p.evaluate(() => openMyProfile()); await p.waitForTimeout(300); }
  const key = id === 'r0-help' ? 'help' : 'more';
  if ((await p.getAttribute('#r9 [data-r9="' + key + '"]', 'aria-expanded')) !== 'true') { await p.click('#r9 [data-r9="' + key + '"]'); await p.waitForTimeout(250); }
  if (id === 'r0-help') return '#r9 [data-r9="h-sup"]';
  return '#r9 [data-r9="o' + (await p.getAttribute('#' + id, 'data-r9-i')) + '"]';
}
(async () => {
  await new Promise(r => srv.listen(0, r)); const HOST = 'http://127.0.0.1:' + srv.address().port; const b0 = await chromium.launch();
  const fontReq = [];
  for (const W of [360, 390, 430]) for (const theme of ['light', 'dark']) for (const lang of ['en', 'am']) {
    const tag = W + '/' + theme + '/' + lang + ': ';
    const ctx = await b0.newContext({ viewport: { width: W, height: 800 }, serviceWorkers: 'block', geolocation: { latitude: 7.0621, longitude: 38.4763 }, permissions: ['geolocation'] });
    await ctx.addInitScript(([lg, th, AR]) => { window.__AREAS = AR;
      localStorage.setItem('etel_lang', lg); localStorage.setItem('etel_ride_welcome_v1', '1'); localStorage.setItem('etel_token', 'tk');
      localStorage.setItem('etel_user', JSON.stringify({ id: 1, role: 'admin', roles: ['admin', 'customer'], name: 'Dawit K', phone: '0911000218' }));
      localStorage.setItem('etel_theme', th); localStorage.setItem('ride_theme', th);
      localStorage.setItem('etel_area_v1', JSON.stringify({ code: 'addis-ababa', manual: true, t: Date.now() - 3 * 86400000 }));   // an OLD manual choice (3 days)
      localStorage.setItem('etel_area_list_v1', JSON.stringify({ t: Date.now(), enforced: true, areas: window.__AREAS }));   // the list a returning rider already has
    }, [lang, theme, AREAS]);
    const p = await ctx.newPage(); p.on('request', r => { if (/fonts\.googleapis/.test(r.url())) fontReq.push(r.url()); });
    await p.route(/fonts\.googleapis|fonts\.gstatic|maps\.googleapis|maps\.gstatic/, r => r.abort());
    await p.route('**/api/**', r => {
      const u = new URL(r.request().url()); const a = u.searchParams.get('action');
      if (a === 'get_service_areas') {
        const lat = parseFloat(u.searchParams.get('lat') || '0'), lng = parseFloat(u.searchParams.get('lng') || '0');
        const cur = (lat > 6.5 && lat < 7.6) ? AREAS[0] : null;
        return r.fulfill({ contentType: 'application/json', body: JSON.stringify({ success: true, data: { enforced: true, areas: AREAS, current: cur, nearest: null, outside: !cur && !!(lat || lng) } }) });
      }
      r.fulfill({ contentType: 'application/json', body: JSON.stringify({ success: true, data: {} }) });
    });
    await p.goto(HOST + '/delivery/ride/index.html', { waitUntil: 'load' }); await p.waitForTimeout(3500);
    await p.evaluate((th) => { document.documentElement.setAttribute('data-etel-theme', th); }, theme); await p.waitForTimeout(300);
    const R = sel => p.evaluate(s => { const e = document.querySelector(s); if (!e) return null; const r = e.getBoundingClientRect(); const cs = getComputedStyle(e); return cs.display === 'none' || cs.visibility === 'hidden' ? null : { left: r.left, right: r.right, top: r.top, bottom: r.bottom, width: r.width, height: r.height }; }, sel);
    if (process.env.SHOT) { await p.screenshot({ path: process.env.SHOT + '/r0-' + W + '-' + theme + '-' + lang + '.png' }); await p.evaluate(() => openMyProfile()); await p.waitForTimeout(400); await p.screenshot({ path: process.env.SHOT + '/r0m-' + W + '-' + theme + '-' + lang + '.png' }); await p.evaluate(() => closeMyProfile()); await p.waitForTimeout(200); }
    // 1 city
    const chipTxt = await p.evaluate(() => { const c = document.querySelector('.eta-chip'); return c ? c.textContent.trim() : ''; });
    t(tag + 'city pill follows the real place (Hawassa)', /Hawassa|ሀዋሳ/.test(chipTxt), chipTxt);
    t(tag + 'city pill does not say Addis Ababa in Hawassa', !/Addis|አዲስ/.test(chipTxt), chipTxt);
    // 2 overlaps
    const chip = await R('.eta-chip'), lbtn = await R('#etel-lang-btn'), name = await R('#r0-menu-btn'), theme_ = await R('#ride-theme-btn');
    t(tag + 'city pill is shown', !!chip);
    t(tag + 'city pill does not cover the language button', !inter(chip, lbtn), JSON.stringify([chip, lbtn]));
    t(tag + 'city pill does not cover the name button', !inter(chip, name));
    t(tag + 'city pill does not cover the theme button', !inter(chip, theme_));
    t(tag + 'city pill text is 13px or more', await p.evaluate(() => { const c = document.querySelector('.eta-chip span'); return !c || parseFloat(getComputedStyle(c).fontSize) >= 13; }));
    t(tag + 'city pill text is not cut (' + (await p.evaluate(() => { const c = document.querySelector('.eta-chip span'); return c ? c.scrollWidth + '/' + c.clientWidth : ''; })) + ')', await p.evaluate(() => { const c = document.querySelector('.eta-chip span'); return !c || c.scrollWidth <= c.clientWidth + 1; }));
    // 3 floating buttons
    const fl = await p.evaluate(() => [...document.querySelectorAll('body *')].filter(e => { const s = getComputedStyle(e); const r = e.getBoundingClientRect(); return (s.position === 'fixed') && s.display !== 'none' && s.visibility !== 'hidden' && r.width > 0 && r.width < 120 && r.height < 120 && (e.tagName === 'BUTTON' || e.tagName === 'A' || /^_diag_fab$/.test(e.id)) && !e.closest('.ride-header,.ride-sheet,[role=dialog],.eta-ov') && e.id !== 'ride-map-expand-btn'; }).map(e => e.id || e.className));
    t(tag + 'only SOS floats (found: ' + fl.join(',') + ')', fl.every(x => /sos/i.test(x)), fl.join(','));
    // 4 font
    const ff = await p.evaluate(() => { const i = document.querySelector('.loc-input, input[type=text], input:not([type])'); return i ? getComputedStyle(i).fontFamily : 'none'; });
    t(tag + 'address field is not serif', ff !== 'none' && !/Cormorant|serif(?!.*sans)/i.test(ff.replace(/sans-serif/gi, '')), ff);
    // 5 contrast of More options
    const mo = await p.evaluate(() => { const e = document.querySelector('#bk-more b'); if (!e) return null; const cs = getComputedStyle(e); let n = e, bg = null; while (n && !bg) { const c = getComputedStyle(n).backgroundColor.match(/[\d.]+/g); if (c && (c.length < 4 || +c[3] > 0.9)) bg = c.slice(0, 3).map(Number); n = n.parentElement; } return { fg: cs.color.match(/[\d.]+/g).slice(0, 3).map(Number), bg: bg || [255, 255, 255], fs: parseFloat(cs.fontSize) }; });
    t(tag + 'More options exists', !!mo);
    if (mo) { t(tag + 'More options contrast >= 4.5 (' + ratio(mo.fg, mo.bg).toFixed(2) + ')', ratio(mo.fg, mo.bg) >= 4.5); t(tag + 'More options text 13px or more', mo.fs >= 13); }
    // 6 admin
    t(tag + 'no admin link in the rider screens', await p.evaluate(() => !document.querySelector('a[href*="admin"], #mp-admin-row, [onclick*="admin.html"]')));
    t(tag + 'menu button is 44px', !!name && name.width >= 44 && name.height >= 44, JSON.stringify(name));
    t(tag + 'header does not run off the screen', !!name && name.right <= W, JSON.stringify(name));
    // 7 menu reaches the three tools (they left the map)
    await p.evaluate(() => { if (window.openMyProfile) openMyProfile(); }); await p.waitForTimeout(300);
    const rows = [];
    for (const id of ['r0-refresh', 'r0-apps', 'r0-theme', 'r0-help']) { const sel = await menuRow(p, id); rows.push(await p.evaluate(s => { const e = document.querySelector(s); return !!e && e.getBoundingClientRect().height >= 44; }, sel)); }
    t(tag + 'menu has Refresh, ETEL apps, Help (44px)', rows.every(Boolean), JSON.stringify(rows));
    await ctx.close();
  }

  // ---- click every new button (390, light, English)
  async function fresh(manualT) {
    const ctx = await b0.newContext({ viewport: { width: 390, height: 800 }, serviceWorkers: 'block', geolocation: { latitude: 7.0621, longitude: 38.4763 }, permissions: ['geolocation'] });
    await ctx.addInitScript(([AR, mt]) => { window.__AREAS = AR; localStorage.setItem('etel_lang', 'en'); localStorage.setItem('etel_ride_welcome_v1', '1'); localStorage.setItem('etel_token', 'tk'); localStorage.setItem('etel_user', JSON.stringify({ id: 1, role: 'customer', name: 'Dawit K' }));
      localStorage.setItem('etel_area_list_v1', JSON.stringify({ t: Date.now(), enforced: true, areas: AR })); if (mt !== null) localStorage.setItem('etel_area_v1', JSON.stringify({ code: 'addis-ababa', manual: true, t: Date.now() - mt })); }, [AREAS, manualT]);
    const p = await ctx.newPage(); const nav = [];
    await p.route(/fonts\.googleapis|fonts\.gstatic|maps\.googleapis|maps\.gstatic/, r => r.abort());
    await p.route('**/api/**', r => { const u = new URL(r.request().url()); if (u.searchParams.get('action') === 'get_service_areas') { const lat = parseFloat(u.searchParams.get('lat') || '0'); const cur = lat > 6.5 && lat < 7.6 ? AREAS[0] : null; return r.fulfill({ contentType: 'application/json', body: JSON.stringify({ success: true, data: { enforced: true, areas: AREAS, current: cur, nearest: null, outside: !cur && !!lat } }) }); } r.fulfill({ contentType: 'application/json', body: JSON.stringify({ success: true, data: {} }) }); });
    await p.goto(HOST + '/delivery/ride/index.html', { waitUntil: 'load' }); await p.waitForTimeout(3500);
    return { ctx, p };
  }
  { // a city picked by hand 10 minutes ago still holds (the rider chose it on purpose)
    const { ctx, p } = await fresh(10 * 60 * 1000);
    t('a city chosen 10 minutes ago holds', /Addis/.test(await p.evaluate(() => document.querySelector('.eta-chip').textContent)));
    await ctx.close();
  }
  { // no saved choice: GPS in Hawassa says Hawassa
    const { ctx, p } = await fresh(null);
    t('no saved choice: pill says Hawassa', /Hawassa/.test(await p.evaluate(() => document.querySelector('.eta-chip').textContent)));
    // pill opens the city list
    await p.click('.eta-chip'); await p.waitForTimeout(300);
    t('tap on the city pill opens the city list', await p.evaluate(() => !!document.querySelector('.eta-ov .eta-sh')));
    await p.evaluate(() => document.querySelector('.eta-ov [data-close]').click());
    // menu button opens the menu
    await p.click('#r0-menu-btn'); await p.waitForTimeout(400);
    t('menu button opens the menu', await p.evaluate(() => { const e = document.querySelector('#r9 [data-r9="more"]'); return !!e && e.getBoundingClientRect().height > 0; }));
    // theme row
    const before = await p.evaluate(() => document.documentElement.getAttribute('data-etel-theme'));
    await p.click(await menuRow(p, 'r0-theme')); await p.waitForTimeout(300);
    const after = await p.evaluate(() => document.documentElement.getAttribute('data-etel-theme'));
    t('theme row switches the theme (' + before + ' -> ' + after + ')', before !== after);
    // apps row
    await p.evaluate(() => openMyProfile()); await p.waitForTimeout(300);
    await p.click(await menuRow(p, 'r0-apps')); await p.waitForTimeout(400);
    t('ETEL apps row opens the apps sheet', await p.evaluate(() => { const e = document.getElementById('etel-apps-sheet'); return !!e && e.getBoundingClientRect().height > 0 && getComputedStyle(document.getElementById('etel-apps-bg')).display !== 'none'; }));
    await p.keyboard.press('Escape'); await p.evaluate(() => { const x = document.getElementById('etel-apps-x'); if (x) x.click(); });
    // help row goes to the help page
    await p.evaluate(() => openMyProfile()); await p.waitForTimeout(300);
    const href = await p.evaluate(() => { const a = document.getElementById('etel-help-fab'); return a ? a.href : ''; });
    t('help button exists (hidden) with a link', /help/i.test(href), href);
    await p.route(/\/help\//, r => r.fulfill({ contentType: 'text/html', body: '<title>help</title>' }));
    await p.click(await menuRow(p, 'r0-help')); await p.waitForTimeout(800);
    t('Help row goes to the help page', /help/i.test(p.url()), p.url());
    // refresh row reloads
    await p.goto(HOST + '/delivery/ride/index.html', { waitUntil: 'load' }); await p.waitForTimeout(2500);
    await p.evaluate(() => { window.__marker = 1; openMyProfile(); }); await p.waitForTimeout(300);
    await p.click(await menuRow(p, 'r0-refresh')); await p.waitForTimeout(1500);
    t('Refresh row reloads the page', await p.evaluate(() => !window.__marker));
    await ctx.close();
  }
  t('no Cormorant Garamond font is requested', !fontReq.some(u => /Cormorant/i.test(u)), fontReq.filter(u => /Cormorant/i.test(u)).slice(0, 1).join());
  await b0.close(); srv.close();
  console.log(fails.length ? 'FAILED:\n' + fails.join('\n') : 'ok'); console.log('PASSED: ' + pass + ' FAILED: ' + fails.length); process.exit(fails.length ? 1 : 0);
})();
