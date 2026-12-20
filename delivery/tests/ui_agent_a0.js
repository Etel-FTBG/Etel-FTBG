// A0 Agent app bugs (delivery/agent/): fonts (Outfit + Noto Sans Ethiopic only), no gradients, no text under 13px. Real page and files, fake API.
// Run by hand (NOT in CI):  SHOTS=/some/dir NODE_PATH=/opt/node22/lib/node_modules node delivery/tests/ui_agent_a0.js
const { chromium } = require('playwright'); const http = require('http'); const fs = require('fs'); const path = require('path');
let pass = 0; const fails = []; const t = (n, c, x) => { if (c) pass++; else fails.push(n + (x ? ' -> ' + x : '')); };
const ROOT = path.join(__dirname, '..', '..'); const SHOTS = process.env.SHOTS || ''; if (SHOTS) fs.mkdirSync(SHOTS, { recursive: true });
const MIME = { '.html': 'text/html', '.js': 'application/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.webp': 'image/webp', '.woff2': 'font/woff2', '.webmanifest': 'application/json' };
const srv = http.createServer((q, r) => { const u = decodeURIComponent(q.url.split('?')[0]).replace(/\.\./g, ''); fs.readFile(path.join(ROOT, u), (e, d) => { if (e) { r.statusCode = 404; r.end(''); } else { r.setHeader('Content-Type', MIME[path.extname(u)] || 'application/octet-stream'); r.end(d); } }); });
const DAY = i => ({ d: '2026-12-' + String(10 + i).padStart(2, '0'), earned: i * 20, riders: i % 3, qualified: i % 2, bookings: i % 4 });
const DASH = { current: { earned: 450, riders: 6, qualified: 3, bookings: 5 }, previous: { earned: 300, riders: 4, qualified: 2, bookings: 3 }, today: { earned: 110, riders: 4, bookings: 3 }, conversion_pct: 50,
  best_day: { d: '2026-12-14', earned: 120 }, streak_days: 3, series: [0, 1, 2, 3, 4, 5, 6].map(DAY) };
const ME = { is_agent: true, unread: 2, program_enabled: true,
  agent: { id: 1, status: 'approved', code: 'ETL-4821', name: 'Hana Bekele', venue: 'Piassa Cafe', tier: 'bronze', age_verified: true, roles: ['ride', 'courier', 'driver', 'shop'], phone: '+251911000001' },
  balances: { total: 1260, pending: 300, available: 510, paid: 450 }, rules: { repeat_trips: 3, hold_days: 7, repeat_days: 14, bonus_first: 30, bonus_repeat: 20 }, progress: { trips: 2, days_left: 5 },
  tier_progress: { tier: 'bronze', next: 'silver', need_riders: 5, need_repeat_pct: 10, riders: 3, repeat_pct: 40, window_days: 30, hold_days: 7, next_hold_days: 3 }, counts: {} };
(async () => {
  await new Promise(res => srv.listen(0, '127.0.0.1', res)); const HOST = 'http://127.0.0.1:' + srv.address().port; const b = await chromium.launch();
  const audit = () => {
    const out = { fonts: [], small: [], grad: [], n: 0 };
    const vis = e => { const r = e.getBoundingClientRect(); const cs = getComputedStyle(e); return r.width > 0 && r.height > 0 && cs.visibility !== 'hidden' && cs.display !== 'none' && parseFloat(cs.opacity) > 0; };
    for (const e of document.querySelectorAll('body *')) {
      if (!vis(e)) continue; const cs = getComputedStyle(e);
      if (/gradient/.test(cs.backgroundImage) || /gradient/.test(getComputedStyle(e, '::before').backgroundImage) || /gradient/.test(getComputedStyle(e, '::after').backgroundImage)) out.grad.push(e.tagName + '.' + e.className);
      const own = Array.from(e.childNodes).some(n => n.nodeType === 3 && n.textContent.trim());
      if (!own || e.closest('svg') || e.closest('.a6')) continue;
      out.n++;
      const first = cs.fontFamily.split(',')[0].replace(/["']/g, '').trim();
      if (first !== 'Outfit' && !/^(Outfit|Noto Sans Ethiopic)$/.test(first)) out.fonts.push(e.tagName + '.' + e.className + ' ' + cs.fontFamily.slice(0, 40));
      if (/Cormorant|Syne|Georgia|serif/i.test(cs.fontFamily.replace(/sans-serif/ig, ''))) out.fonts.push('BAD ' + e.tagName + '.' + e.className + ' ' + cs.fontFamily.slice(0, 40));
      if (parseFloat(cs.fontSize) < 13) out.small.push(e.tagName + '.' + e.className + ' ' + cs.fontSize + ' "' + e.textContent.trim().slice(0, 20) + '"');
    }
    return out;
  };
  const VIEWS = ['login', 'home', 'numbers', 'book', 'code', 'badge', 'refs', 'pay', 'me', 'rules', 'support'];
  for (const scheme of ['dark', 'light']) for (const lang of ['am', 'en']) for (const view of VIEWS) {
    const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, serviceWorkers: 'block', colorScheme: scheme, locale: lang === 'am' ? 'am-ET' : 'en-US' });
    ctx.setDefaultTimeout(4000); const p = await ctx.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message));
    await p.route(/maps\.googleapis|cdnjs|jsdelivr|fonts\.g/, r => r.abort());
    await p.route(/\.php/, r => { let body = {}; try { body = JSON.parse(r.request().postData() || '{}'); } catch (e) {}
      r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ success: true, data: body.action === 'fa_agent_me' ? ME : body.action === 'fa_agent_dashboard' ? DASH : body.action === 'fa_agent_vehicles' ? { vehicles: [{ type: 'bajaj', online: 4 }, { type: 'car', online: 1 }], daily_cap: 10 } : body.action === 'fa_agent_quote' ? { fares: { bajaj: { fare: 85 }, car: { fare: 140 } } } : body.action === 'fa_agent_bookings' ? { bookings: [] } : { referrals: [], payouts: [], rows: [] } }) }); });
    await p.addInitScript(([signed, l, th]) => { try { localStorage.setItem('etel_agent_lang', l); localStorage.setItem('theme', th); if (signed) { localStorage.setItem('etel_token', 'tok'); localStorage.setItem('etel_user', JSON.stringify({ id: 1, name: 'Hana', role: 'customer' })); } } catch (e) {} }, [view !== 'login', lang, scheme]);
    await p.goto(HOST + '/delivery/agent/index.html' + (view === 'login' ? '' : '#/' + view), { waitUntil: 'load' }); await p.waitForTimeout(1300);
    const tag = scheme + ' ' + lang + ' ' + view + ': ';
    const a = await p.evaluate(audit);
    t(tag + 'something is drawn', a.n > 3, a.n);
    t(tag + 'every text is Outfit (or Noto Sans Ethiopic), no serif', a.fonts.length === 0, a.fonts.slice(0, 3).join(' | '));
    t(tag + 'no text under 13px', a.small.length === 0, a.small.slice(0, 3).join(' | '));
    t(tag + 'no gradient anywhere', a.grad.length === 0, a.grad.slice(0, 3).join(' | '));
    t(tag + 'no page error', errs.length === 0, errs.slice(0, 2).join(' | '));
    if (view === 'login') t(tag + 'the Outfit font file is loaded', await p.evaluate(async () => { await document.fonts.ready; return document.fonts.check('16px Outfit'); }));
    if (SHOTS && lang === 'am' && (view === 'login' || view === 'home' || view === 'code')) await p.screenshot({ path: path.join(SHOTS, 'a0-' + scheme + '-' + view + '.png') });
    await ctx.close();
  }
  await b.close(); srv.close();
  console.log('passed', pass, 'failed', fails.length); fails.slice(0, 40).forEach(f => console.log('  FAIL ' + f)); process.exit(fails.length ? 1 : 0);
})();
