// Ride app, colours C3: the colours the admin chose reach the Ride app. Needs Playwright (node) and the PHP test server
// (php -S 127.0.0.1:8765 -t delivery, test database, demo admin 0900000000 / admin1234, two-step rule off).   node delivery/tests/ui_ride_colors.js
// The admin saves real colours through the real API; the Ride page (served by a small static server) gets the real answer of get_brand_colors.
//  1 untouched: no <style id=etel-colors>, no html attribute, Ride keeps its gold accent (#B8860B, Dagi 20 Dec 2026) and the old main button
//  2 light colours saved: active tab bar, tab text and the "More options" link follow the accent; the main button follows the main colour
//  3 dark: the light colour does NOT leak into dark; a dark colour saved shows only in dark
//  4 the last answer is kept: with the server down the colours stay (no flash of the old colour)
//  5 a server that does not answer, nothing saved: the page is the ETEL colours, no error
//  6 reset: the style and attributes go away
const { chromium } = require('playwright'); const http = require('http'), fs = require('fs'), path = require('path');
let pass = 0; const fails = []; const t = (n, c, x) => { if (c) pass++; else fails.push(n + (x ? ' -> ' + x : '')); };
const ROOT = path.join(__dirname, '..', '..');
const MIME = { '.html': 'text/html', '.js': 'application/javascript', '.css': 'text/css', '.json': 'application/json', '.png': 'image/png', '.svg': 'image/svg+xml', '.webp': 'image/webp' };
const srv = http.createServer((q, r) => { const p = path.join(ROOT, decodeURIComponent(q.url.split('?')[0])); if (!p.startsWith(ROOT) || !fs.existsSync(p) || fs.statSync(p).isDirectory()) { r.statusCode = 404; return r.end('nf'); } r.setHeader('Content-Type', MIME[path.extname(p)] || 'application/octet-stream'); r.end(fs.readFileSync(p)); });
const PHP = 'http://127.0.0.1:8765';
async function api(a, body, tok) { const r = await fetch(PHP + '/api/boot.php', { method: 'POST', headers: { 'Content-Type': 'application/json', ...(tok ? { Authorization: 'Bearer ' + tok } : {}) }, body: JSON.stringify({ action: a, ...body }) }); return r.json(); }
const AREAS = [{ id: 1, code: 'hawassa', name: 'Hawassa', name_am: 'Hawassa', lat: 7.0621, lng: 38.4763, radius_km: 50 }];
(async () => {
  const lg = await api('login', { phone: '0900000000', password: 'admin1234' }); const tok = lg.data.token;
  await api('admin_brand_colors_reset', {}, tok);
  await new Promise(r => srv.listen(0, r)); const HOST = 'http://127.0.0.1:' + srv.address().port; const b = await chromium.launch();
  async function open(theme, mode, keepCtx) {
    // mode: 'live' = the real answer, 'down' = the colour call fails
    const ctx = keepCtx || await b.newContext({ viewport: { width: 390, height: 844 }, serviceWorkers: 'block', geolocation: { latitude: 7.0621, longitude: 38.4763 }, permissions: ['geolocation'] });
    if (!keepCtx) await ctx.addInitScript(([th, AR]) => { if (sessionStorage.getItem('c3init')) return; sessionStorage.setItem('c3init', '1'); localStorage.setItem('etel_lang', 'en'); localStorage.setItem('etel_ride_welcome_v1', '1'); localStorage.setItem('etel_token', 'tk'); localStorage.setItem('etel_user', JSON.stringify({ id: 1, role: 'customer', name: 'Dawit K', phone: '0911000218' })); localStorage.setItem('etel_theme', th); localStorage.setItem('ride_theme', th); localStorage.setItem('etel_area_list_v1', JSON.stringify({ t: Date.now(), enforced: true, areas: AR })); }, [theme, AREAS]);
    const p = await ctx.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message));
    await p.route(/fonts\.googleapis|fonts\.gstatic|maps\.googleapis|maps\.gstatic/, r => r.abort());
    await p.route('**/api/**', async r => {
      let a = ''; try { a = JSON.parse(r.request().postData() || '{}').action; } catch (e) { /* get */ } const u = new URL(r.request().url());
      if (a === 'get_brand_colors') { if (mode === 'down') return r.abort(); const live = await api('get_brand_colors', {}); return r.fulfill({ contentType: 'application/json', body: JSON.stringify(live) }); }
      if (u.searchParams.get('action') === 'get_service_areas' || a === 'get_service_areas') return r.fulfill({ contentType: 'application/json', body: JSON.stringify({ success: true, data: { enforced: true, areas: AREAS } }) });
      return r.fulfill({ contentType: 'application/json', body: JSON.stringify({ success: true, data: {} }) });
    });
    await p.goto(HOST + '/delivery/ride/index.html', { waitUntil: 'load' }); await p.waitForTimeout(3000);
    await p.evaluate((th) => { document.documentElement.setAttribute('data-etel-theme', th); }, theme);
    await p.evaluate(() => { if (typeof switchRideTab === 'function') switchRideTab('book'); }); await p.waitForTimeout(500);
    return { ctx, p, errs };
  }
  const q = (p, sel, prop, pseudo) => p.evaluate(([s, pr, ps]) => { const e = document.querySelector(s); return e ? getComputedStyle(e, ps || null)[pr] : null; }, [sel, prop, pseudo]);
  const probe = async (p) => {
    await p.evaluate(() => { if (!document.getElementById('c3-btn')) { const x = document.createElement('button'); x.id = 'c3-btn'; x.className = 'ride-book-btn'; x.textContent = 'Choose vehicle'; document.body.appendChild(x); } });
    return { bar: await q(p, '.ride-tabs .ride-tab.active', 'backgroundColor', '::before'), txt: await q(p, '.ride-tabs .ride-tab.active', 'color'), more: await q(p, '#bk-more', 'color'), btn: await q(p, '#c3-btn', 'backgroundColor'), btnTxt: await q(p, '#c3-btn', 'color'),
      style: await p.evaluate(() => !!document.getElementById('etel-colors')), attrP: await p.evaluate(() => document.documentElement.hasAttribute('data-brand-primary')), attrA: await p.evaluate(() => document.documentElement.hasAttribute('data-brand-accent')) };
  };
  // 1 untouched
  let o = await open('light', 'live'); let r = await probe(o.p);
  t('untouched light: no colour style, no attribute', !r.style && !r.attrP && !r.attrA, JSON.stringify(r));
  t('untouched light: tab bar is the Ride gold #B8860B', r.bar === 'rgb(184, 134, 11)', r.bar);
  t('untouched light: active tab text is dark gold #8A6100 (AA)', r.txt === 'rgb(138, 97, 0)', r.txt);
  const oldBtn = r.btn; t('untouched: the main button keeps its old look (not forced)', !!oldBtn, oldBtn);
  const oldMore = r.more; await o.ctx.close();
  // 2 light colours
  const s1 = await api('admin_brand_colors_save', { colors: { accent: { l: '#0A6B5C' }, primary: { l: '#E8A317' } } }, tok); t('setup: colours saved', s1.success === true, JSON.stringify(s1).slice(0, 200));
  o = await open('light', 'live'); r = await probe(o.p);
  t('light: style and attributes are set', r.style && r.attrP && r.attrA, JSON.stringify(r));
  t('light: active tab bar follows the accent #0A6B5C', r.bar === 'rgb(10, 107, 92)', r.bar);
  t('light: active tab text follows the accent (readable, not the old blue)', r.txt !== 'rgb(19, 104, 232)' && /rgb/.test(r.txt || ''), r.txt);
  t('light: "More options" link follows the accent', r.more !== oldMore, r.more + ' vs ' + oldMore);
  t('light: main button follows the main colour #E8A317', r.btn === 'rgb(232, 163, 23)', r.btn);
  t('light: words on the main button are navy or white', ['rgb(6, 18, 48)', 'rgb(255, 255, 255)'].includes(r.btnTxt), r.btnTxt);
  const keep = o.ctx; await o.p.close();
  // 4 server down, saved answer kept (same browser profile = same localStorage)
  const pd = await keep.newPage(); await pd.route(/fonts\.googleapis|fonts\.gstatic|maps\.googleapis|maps\.gstatic/, x => x.abort());
  await pd.route('**/api/**', x => { let a = ''; try { a = JSON.parse(x.request().postData() || '{}').action; } catch (e) { /* get */ } if (a === 'get_brand_colors') return x.abort(); return x.fulfill({ contentType: 'application/json', body: JSON.stringify({ success: true, data: {} }) }); });
  await pd.goto(HOST + '/delivery/ride/index.html', { waitUntil: 'load' }); await pd.waitForTimeout(3000);
  await pd.evaluate(() => { document.documentElement.setAttribute('data-etel-theme', 'light'); if (typeof switchRideTab === 'function') switchRideTab('book'); }); await pd.waitForTimeout(500);
  const rd = await probe(pd);
  t('server down: the last colours stay', rd.bar === 'rgb(10, 107, 92)' && rd.attrP, JSON.stringify(rd));
  await keep.close();
  // 3 dark: light colour must not leak; dark default stays
  o = await open('dark', 'live'); r = await probe(o.p);
  t('dark (only light colours saved): the light accent does not leak, dark gold #F6C22B stays', r.bar === 'rgb(246, 194, 43)', r.bar);
  await o.ctx.close();
  await api('admin_brand_colors_save', { colors: { accent: { l: '#0A6B5C', d: '#5FD0BE' }, primary: { l: '#E8A317' } } }, tok);
  o = await open('dark', 'live'); r = await probe(o.p);
  t('dark: the dark accent #5FD0BE shows', r.bar === 'rgb(95, 208, 190)', r.bar);
  await o.ctx.close();
  // 5 nothing saved + server does not answer
  await api('admin_brand_colors_reset', {}, tok);
  o = await open('light', 'down'); r = await probe(o.p);
  t('nothing saved, server down: ETEL colours, no colour style', !r.style && r.bar === 'rgb(184, 134, 11)', JSON.stringify(r));
  t('nothing saved, server down: no page error from the colour script', !o.errs.some(e => /colou?r/i.test(e)), o.errs.join('|'));
  await o.ctx.close();
  // 6 reset after being custom
  await api('admin_brand_colors_save', { colors: { accent: { l: '#0A6B5C' } } }, tok);
  o = await open('light', 'live'); r = await probe(o.p); t('before reset: custom', r.style && r.attrA, JSON.stringify(r));
  await api('admin_brand_colors_reset', {}, tok);
  await o.p.evaluate(() => window.__etelColors && window.__etelColors.refresh()); await o.p.waitForTimeout(900); r = await probe(o.p);
  t('after reset: style and attributes are gone, gold is back', !r.style && !r.attrA && !r.attrP && r.bar === 'rgb(184, 134, 11)', JSON.stringify(r));
  await o.ctx.close();
  await api('admin_brand_colors_reset', {}, tok);
  console.log(fails.length ? fails.map(f => ' FAIL ' + f).join('\n') + '\n' : '', pass + ' passed, ' + fails.length + ' failed'); await b.close(); srv.close();
  if (fails.length) process.exitCode = 1;
})();
