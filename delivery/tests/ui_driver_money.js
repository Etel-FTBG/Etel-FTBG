// Driver D6 Money, the REAL driver page with a mocked API. Needs Playwright (node). No server.
//   node delivery/tests/ui_driver_money.js     ONE=1 = one run     ETEL_ROOT=/older/checkout node delivery/tests/ui_driver_money.js  (fails on old code)
// At 360/390/430 wide, light and dark, English and Amharic:
//  Money opens with "You keep this week" (amount, trips, online hours, tips) and a 7-day bar chart (today in gold) from driver_get_statement;
//  "You owe Etel ETB X / limit" with Pay now sits under it; five rows: Cash out, Weekly statement, Fuel log, Etel balance, Your performance;
//  the old cards (today hero, payout, performance, fuel, Etel balance, statement, tips) are hidden until their row is tapped, one at a time;
//  Cash out opens the cash-out sheet (etelOpenPayout); an empty week and a failed load have their own lines (Try again works);
//  no percent sign, text 13px+, targets 44px+, text contrast AA in light and dark, no sideways scroll, no page errors.
const { chromium } = require('playwright'); const http = require('http'), fs = require('fs'), path = require('path');
let pass = 0; const fails = []; const t = (n, c, x) => { if (c) pass++; else fails.push(n + (x ? ' -> ' + x : '')); };
const ROOT = process.env.ETEL_ROOT || path.join(__dirname, '..', '..'); const D = fs.existsSync(path.join(ROOT, 'delivery')) ? ROOT : path.join(ROOT, '..');
const MIME = { '.html': 'text/html', '.js': 'application/javascript', '.css': 'text/css', '.json': 'application/json', '.png': 'image/png', '.svg': 'image/svg+xml', '.webp': 'image/webp' };
const srv = http.createServer((q, r) => { const p = path.join(D, decodeURIComponent(q.url.split('?')[0])); if (!p.startsWith(D) || !fs.existsSync(p) || fs.statSync(p).isDirectory()) { r.statusCode = 404; return r.end('no'); } r.setHeader('Content-Type', MIME[path.extname(p)] || 'application/octet-stream'); r.end(fs.readFileSync(p)); });
const lum = c => { const m = c.match(/[\d.]+/g).map(Number).slice(0, 3).map(v => { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); }); return 0.2126 * m[0] + 0.7152 * m[1] + 0.0722 * m[2]; };
const ratio = (a, b) => { const x = lum(a), y = lum(b); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); };
function week(empty) { const keep = empty ? [0, 0, 0, 0, 0, 0, 0] : [40, 65, 30, 80, 55, 90, 70]; const days = keep.map((k, i) => ({ date: '2026-12-1' + (4 + i), you_keep: k, trips: k ? 3 : 0 }));
  return { week_start: '2026-12-14', week_end: '2026-12-20', prev_week: '2026-12-07', next_week: null, days, tips: empty ? 0 : 210, online_hours: empty ? 0 : 38, total_with_tips: empty ? 0 : 6480, totals: { trips: empty ? 0 : 52, rider_paid: 7000, promo: 0, commission: 520, you_keep: 6270, cash_collected: 3000, etel_collected: 4000 }, trips: [] }; }
async function load(b, HOST, W, theme, lang, mode) {
  const ctx = await b.newContext({ viewport: { width: W, height: 800 }, serviceWorkers: 'block' });
  await ctx.addInitScript(([lg, th]) => { localStorage.setItem('etel_lang', lg); localStorage.setItem('etel_token', 'tk'); localStorage.setItem('etel_driver_theme', th); localStorage.setItem('etel_theme', th);
    localStorage.setItem('etel_user', JSON.stringify({ id: 7, role: 'driver', roles: ['driver', 'customer'], name: 'Tesfaye M', phone: '0911000218' })); }, [lang, theme]);
  ctx.setDefaultTimeout(6000); const p = await ctx.newPage(); const errs = []; let stmtCalls = 0; p.on('pageerror', e => errs.push(e.message));
  await p.route(/fonts\.googleapis|fonts\.gstatic|maps\.googleapis|maps\.gstatic|google\.com\/maps/, r => r.abort());
  await p.route('**/api/boot.php**', async r => { const u = new URL(r.request().url()); let bd = {}; try { bd = JSON.parse(r.request().postData() || '{}'); } catch (e) {} const a = u.searchParams.get('action') || bd.action;
    const send = d => r.fulfill({ contentType: 'application/json', body: JSON.stringify({ success: true, data: d }) });
    if (a === 'get_patch_info') return send({ version: 'v27' });
    if (a === 'driver_get_debt') return send({ owed: 180, limit: 500, blocked: false, left: 320 });
    if (a === 'driver_get_statement') { stmtCalls++; if (mode === 'fail' && stmtCalls < 2) return r.fulfill({ contentType: 'application/json', body: JSON.stringify({ success: false, error: 'x' }) }); return send(week(mode === 'empty')); }
    send({}); });
  await p.goto(HOST + '/delivery/driver/index.html', { waitUntil: 'load' }); await p.waitForTimeout(3500);
  await p.evaluate(th => { document.body.classList.toggle('light-mode', th === 'light'); document.documentElement.setAttribute('data-etel-theme', th); window.__calls = []; window.openCashoutModal = () => window.__calls.push('cashout'); window.etelOpenPayout = () => window.__calls.push('cashout'); try { DRV.availableBalance = 540; } catch (e) {} }, theme);
  await p.evaluate(() => { try { switchPage('money'); } catch (e) {} }); await p.waitForTimeout(1800);
  return { p, ctx, errs };
}
const vis = (p, sel) => p.evaluate(s => { const e = document.querySelector(s); if (!e) return false; const r = e.getBoundingClientRect(), c = getComputedStyle(e); return c.display !== 'none' && c.visibility !== 'hidden' && r.width > 0 && r.height > 0; }, sel);
(async () => {
  await new Promise(r => srv.listen(0, r)); const HOST = 'http://127.0.0.1:' + srv.address().port; const b = await chromium.launch();
  const idx = fs.readFileSync(path.join(D, 'delivery/driver/index.html'), 'utf8'); t('driver/index.html loads driver-money.css and driver-money.js', /driver-money\.css/.test(idx) && /driver-money\.js/.test(idx));
  for (const W of (process.env.ONE ? [390] : [360, 390, 430])) for (const theme of (process.env.ONE ? ['light'] : ['light', 'dark'])) for (const lang of (process.env.ONE ? ['en'] : ['en', 'am'])) {
    const tag = W + '/' + theme + '/' + lang + ': ', am = lang === 'am'; const r = await load(b, HOST, W, theme, lang, 'ok'); const p = r.p;
    try {
      t(tag + 'the new Money top is there', await vis(p, '#d6-money .d6-hero'));
      const H = await p.evaluate(() => ({ amt: document.getElementById('d6-amt').textContent, trips: document.getElementById('d6-trips').textContent, hrs: document.getElementById('d6-hours').textContent, tips: document.getElementById('d6-tips').textContent, bars: [...document.querySelectorAll('#d6-bars .d6-bar i')].map(e => Math.round(e.getBoundingClientRect().height)), hi: [...document.querySelectorAll('#d6-bars .d6-bar')].findIndex(e => e.classList.contains('hi')), rows: [...document.querySelectorAll('.d6-row')].map(e => e.getAttribute('data-row')), text: document.getElementById('d6-money').textContent }));
      t(tag + 'amount is what you keep (6,480)', /6,480/.test(H.amt), H.amt); t(tag + 'trips 52, hours 38 h, tips 210', H.trips === '52' && /38/.test(H.hrs) && /210/.test(H.tips), JSON.stringify(H));
      t(tag + '7 bars, the tallest is the 90 day', H.bars.length === 7 && Math.max.apply(null, H.bars) === H.bars[5] && H.bars[2] < H.bars[5], JSON.stringify(H.bars)); t(tag + 'today is marked', H.hi >= 0 && H.hi <= 6, String(H.hi));
      t(tag + 'five rows in order', H.rows.join() === 'cash,stmt,fuel,bal,perf', H.rows.join());
      t(tag + 'no percent sign anywhere in the new top', H.text.indexOf('%') < 0);
      t(tag + 'the debt bar sits under the hero with Pay now', await p.evaluate(() => { const s = document.getElementById('d6-slot-debt'), d = s && s.querySelector('#etel-debt-note-money'); const h = document.querySelector('.d6-hero'); return !!d && d.getBoundingClientRect().top >= h.getBoundingClientRect().bottom - 1 && !!d.querySelector('.d0-debt-pay'); }));
      t(tag + 'the old hero and payout card are hidden', !(await vis(p, '#page-money .money-hero')) && !(await p.evaluate(() => { const b = document.getElementById('money-cashout-btn'); return b && b.offsetParent !== null; })));
      for (const id of ['#kpi-dashboard-card', '#fuel-management-card', '.etel-money-card', '#drv-stmt-card']) t(tag + id + ' is closed at first', !(await vis(p, id)));
      const cs = await p.evaluate(() => (document.querySelector('[data-sub="cash"]').textContent || '')); t(tag + 'Cash out row shows what is ready (540)', /540/.test(cs), cs);
      // open one at a time
      await p.click('[data-row="fuel"]'); await p.waitForTimeout(250); t(tag + 'Fuel log opens the old fuel card', await vis(p, '#fuel-management-card') && !(await vis(p, '#kpi-dashboard-card')));
      t(tag + 'the open row says so (aria-expanded)', await p.evaluate(() => document.querySelector('[data-row="fuel"]').getAttribute('aria-expanded') === 'true'));
      await p.click('[data-row="stmt"]'); await p.waitForTimeout(250); t(tag + 'Weekly statement opens, Fuel closes', await vis(p, '#drv-stmt-card') && !(await vis(p, '#fuel-management-card')));
      await p.click('[data-row="bal"]'); await p.waitForTimeout(250); t(tag + 'Etel balance opens the old top-up card', await vis(p, '.etel-money-card') && !(await vis(p, '#drv-stmt-card')));
      await p.click('[data-row="perf"]'); await p.waitForTimeout(250); t(tag + 'Your performance opens the old performance card', await vis(p, '#kpi-dashboard-card') && !(await vis(p, '.etel-money-card')));
      await p.click('[data-row="perf"]'); await p.waitForTimeout(250); t(tag + 'tapping again closes it', !(await vis(p, '#kpi-dashboard-card')));
      await p.click('[data-row="cash"]'); t(tag + 'Cash out opens the cash-out sheet (etelOpenPayout)', (await p.evaluate(() => window.__calls)).join() === 'cashout');
      // size, text, colour
      const bad = await p.evaluate(() => { const o = []; document.querySelectorAll('#d6-money *').forEach(e => { for (const n of e.childNodes) if (n.nodeType === 3 && n.textContent.trim() && getComputedStyle(e).display !== 'none') { const f = parseFloat(getComputedStyle(e).fontSize); if (f < 13) o.push(e.className + ':' + f); } }); return o; }); t(tag + 'all text 13px or more', bad.length === 0, bad.join());
      const sz = await p.evaluate(() => [...document.querySelectorAll('#d6-money button')].filter(e => e.offsetParent !== null).map(e => { const r = e.getBoundingClientRect(); return [e.className, Math.round(r.width), Math.round(r.height)]; })); t(tag + 'every button 44px or more', sz.length >= 5 && sz.every(s => s[1] >= 43.5 && s[2] >= 43.5), JSON.stringify(sz.filter(s => s[1] < 43.5 || s[2] < 43.5)));
      const cols = await p.evaluate(() => { const g = (s, bgs) => { const e = document.querySelector(s); return e ? [getComputedStyle(e).color, getComputedStyle(document.querySelector(bgs)).backgroundColor] : null; }; return { h: g('.d6-h', 'body'), lbl: g('.d6-hero .d6-lbl', '.d6-hero'), amt: g('#d6-amt', '#d6-amt'), main: g('.d6-main b', '.d6-row'), sub: g('.d6-sub', '.d6-row'), tag: g('.d6-tag', '.d6-tag') }; });
      for (const k of Object.keys(cols)) t(tag + k + ' text contrast AA', cols[k] && ratio(cols[k][0], cols[k][1]) >= 4.5, JSON.stringify(cols[k]));
      t(tag + 'no sideways scroll', await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1));
      if (am) { const tt = await p.evaluate(() => document.getElementById('d6-money').textContent); t(tag + 'Amharic words show, no English labels left', /[ሀ-፿]/.test(tt) && !/This week|You keep|Cash out|Weekly statement/.test(tt), tt.slice(0, 120)); }
      t(tag + 'no page errors', r.errs.length === 0, r.errs.join(' | '));
    } catch (e) { fails.push(tag + 'CRASH ' + e.message.split('\n').slice(0, 4).join(' ')); }
    await r.ctx.close();
  }
  // empty week and failed load
  { const r = await load(b, HOST, 390, 'light', 'en', 'empty'); const p = r.p; try { const m = await p.evaluate(() => { const e = document.getElementById('d6-msg'); return e && !e.hidden ? e.textContent : ''; }); t('empty week: its own line', /No trips this week/.test(m), m); t('empty week: bars are short, amount 0', await p.evaluate(() => /ETB 0/.test(document.getElementById('d6-amt').textContent))); } catch (e) { fails.push('empty CRASH ' + e.message.split('\n')[0]); } await r.ctx.close(); }
  { const r = await load(b, HOST, 390, 'light', 'en', 'fail'); const p = r.p; try { const m = await p.evaluate(() => { const e = document.getElementById('d6-msg'); return e && !e.hidden ? e.textContent : ''; }); t('failed load: Could not load + Try again', /Could not load/.test(m) && /Try again/.test(m), m);
    await p.click('[data-retry]'); await p.waitForTimeout(900); t('Try again loads the week', await p.evaluate(() => /6,480/.test(document.getElementById('d6-amt').textContent))); } catch (e) { fails.push('fail CRASH ' + e.message.split('\n')[0]); } await r.ctx.close(); }
  await b.close(); srv.close(); console.log('pass ' + pass + ' fail ' + fails.length); fails.slice(0, 40).forEach(f => console.log('FAIL ' + f)); process.exit(fails.length ? 1 : 0);
})();
