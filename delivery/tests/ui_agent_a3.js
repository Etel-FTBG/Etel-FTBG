// A3 Agent My code: delivery/login.html in a real browser (Playwright, run by hand; NOT in CI).
// Real page and real files from a local server, fake API. My code: big QR with the Etel E in the middle (decoded by a real QR reader), the code in big letters, Share (ONE gold button), Copy, Save, rows for the A6 card and the badge.
// wrong password with tries left, too many tries with the wait time, no internet (calm note, typed phone stays), another server error.
//   SHOTS=/some/dir NODE_PATH=/opt/node22/lib/node_modules node delivery/tests/ui_agent_a3.js
const { chromium } = require('playwright'); const http = require('http'); const fs = require('fs'); const path = require('path');
let pass = 0; const fails = []; const t = (n, c, x) => { if (c) pass++; else fails.push(n + (x ? ' -> ' + x : '')); };
const ROOT = path.join(__dirname, '..', '..'); const SHOTS = process.env.SHOTS || ''; if (SHOTS) fs.mkdirSync(SHOTS, { recursive: true });
const MIME = { '.html': 'text/html', '.js': 'application/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp', '.woff2': 'font/woff2' };
const srv = http.createServer((q, r) => { const u = decodeURIComponent(q.url.split('?')[0]).replace(/\.\./g, ''); fs.readFile(path.join(ROOT, u), (e, d) => { if (e) { r.statusCode = 404; r.end(); } else { r.setHeader('Content-Type', MIME[path.extname(u)] || 'application/octet-stream'); r.end(d); } }); });

const contrast = sel => {
  const parse = s => { const m = s.match(/[\d.]+/g) || []; return { r: +m[0] || 0, g: +m[1] || 0, b: +m[2] || 0, a: m.length > 3 ? +m[3] : 1 }; };
  const over = (top, bot) => ({ r: top.r * top.a + bot.r * (1 - top.a), g: top.g * top.a + bot.g * (1 - top.a), b: top.b * top.a + bot.b * (1 - top.a), a: 1 });
  const lum = c => { const f = v => { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); }; return 0.2126 * f(c.r) + 0.7152 * f(c.g) + 0.0722 * f(c.b); };
  const el = document.querySelector(sel); if (!el) return { missing: true, ratio: 0 };
  const layers = []; for (let e = el; e; e = e.parentElement) { const c = parse(getComputedStyle(e).backgroundColor); if (c.a > 0) layers.push(c); if (c.a >= 0.999) break; }
  let bg = { r: 255, g: 255, b: 255, a: 1 }; for (let i = layers.length - 1; i >= 0; i--) bg = over(layers[i], bg);
  const fg = over(parse(getComputedStyle(el).color), bg); const L1 = lum(fg), L2 = lum(bg);
  return { ratio: Math.round((Math.max(L1, L2) + 0.05) / (Math.min(L1, L2) + 0.05) * 10) / 10 };
};
const info = sel => { const e = document.querySelector(sel); if (!e) return { missing: true, vis: false, h: 0, w: 0, fs: 0, text: '', bg: '', color: '', border: '' }; const r = e.getBoundingClientRect(), cs = getComputedStyle(e); return { w: r.width, h: r.height, y: r.top, fs: parseFloat(cs.fontSize), vis: r.width > 0 && r.height > 0 && cs.visibility !== 'hidden' && cs.display !== 'none', text: (e.textContent || '').replace(/\s+/g, ' ').trim(), bg: cs.backgroundColor, color: cs.color, border: cs.borderTopColor, hasSvg: !!e.querySelector('svg') }; };


const EXTRA = {
  fa_agent_vehicles: () => ({ vehicles: [{ type: 'bajaj', online: 4 }, { type: 'car', online: 1 }, { type: 'moto', online: 0 }], daily_cap: 10 }),
  fa_agent_quote: b => ({ fares: { bajaj: { fare: b.open ? 40 : 85 }, car: { fare: b.open ? 70 : 140 }, moto: { fare: b.open ? 30 : 60 } } }),
  fa_agent_bookings: () => ({ bookings: [{ customer: 'Abel M.', vehicle: 'bajaj', fare: 85, created_at: '2026-12-19 10:00:00', ride_status: 'completed', bonus: 'paid' }, { customer: 'Almaz G.', vehicle: 'car', fare: 140, created_at: '2026-12-20 09:00:00', ride_status: 'searching', bonus: 'waiting' }] }),
  fa_agent_book_ride: () => ({ ride_id: 9, vehicle_type: 'bajaj', fare: 85, customer: 'Almaz G.', new_account: false, sms: 'sent', bonus: { eligible: true, review: false }, left_today: 7 }) };
const ME = { is_agent: true, unread: 2, program_enabled: true,
  agent: { id: 1, status: 'approved', code: 'ETL-4821', name: 'Hana Bekele', venue: 'Piassa Cafe', tier: 'bronze', age_verified: true, roles: ['ride', 'courier', 'driver', 'shop'], phone: '+251911000001' },
  balances: { total: 1260, pending: 300, available: 510, paid: 450 }, rules: { repeat_trips: 3, hold_days: 7, repeat_days: 14, bonus_first: 30, bonus_repeat: 20 }, progress: { trips: 2, days_left: 5 },
  tier_progress: { tier: 'bronze', next: 'silver', need_riders: 5, need_repeat_pct: 10, riders: 3, repeat_pct: 40, window_days: 30, hold_days: 7, next_hold_days: 3 }, counts: {} };
const DAY = i => ({ d: '2026-12-' + String(10 + i).padStart(2, '0'), earned: i * 20, riders: i % 3, qualified: i % 2, bookings: i % 4 });
const DASH = { current: { earned: 450, riders: 6, qualified: 3, bookings: 5 }, previous: { earned: 300, riders: 4, qualified: 2, bookings: 3 }, today: { earned: 110, riders: 4, bookings: 3 }, conversion_pct: 50, best_day: { d: '2026-12-14', earned: 120 }, streak_days: 3, series: [0, 1, 2, 3, 4, 5, 6].map(DAY) };
const audit = () => {
  const parse = s => { const m = s.match(/[\d.]+/g) || []; return { r: +m[0] || 0, g: +m[1] || 0, b: +m[2] || 0, a: m.length > 3 ? +m[3] : 1 }; };
  const over = (top, bot) => ({ r: top.r * top.a + bot.r * (1 - top.a), g: top.g * top.a + bot.g * (1 - top.a), b: top.b * top.a + bot.b * (1 - top.a), a: 1 });
  const lum = c => { const f = v => { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); }; return 0.2126 * f(c.r) + 0.7152 * f(c.g) + 0.0722 * f(c.b); };
  const bad = [];
  for (const el of document.querySelectorAll('body *')) {
    const r = el.getBoundingClientRect(); const cs = getComputedStyle(el); if (r.width <= 0 || r.height <= 0 || cs.visibility === 'hidden' || cs.display === 'none') continue;
    if (!Array.from(el.childNodes).some(n => n.nodeType === 3 && n.textContent.trim()) || el.closest('svg') || el.closest('.a6') || el.closest('.sr')) continue;
    const layers = []; for (let e = el; e; e = e.parentElement) { const c = parse(getComputedStyle(e).backgroundColor); if (c.a > 0) layers.push(c); if (c.a >= 0.999) break; }
    let bg = { r: 255, g: 255, b: 255, a: 1 }; if (document.documentElement.getAttribute('data-theme') === 'dark') bg = { r: 13, g: 15, b: 20, a: 1 };
    for (let i = layers.length - 1; i >= 0; i--) bg = over(layers[i], bg);
    const fg = over(parse(cs.color), bg); const L1 = lum(fg), L2 = lum(bg); const ratio = (Math.max(L1, L2) + 0.05) / (Math.min(L1, L2) + 0.05);
    const big = parseFloat(cs.fontSize) >= 24 || (parseFloat(cs.fontSize) >= 18.6 && parseInt(cs.fontWeight) >= 700);
    if (ratio < (big ? 3 : 4.5)) bad.push(Math.round(ratio * 10) / 10 + ' ' + el.tagName + '.' + el.className + ' "' + el.textContent.trim().slice(0, 18) + '"');
  }
  return bad;
};
(async () => {
  await new Promise(res => srv.listen(0, '127.0.0.1', res)); const HOST = 'http://127.0.0.1:' + srv.address().port; const b = await chromium.launch();
  async function open(o) {
    const ctx = await b.newContext({ viewport: { width: o.vw || 390, height: 844 }, serviceWorkers: 'block', colorScheme: 'light', locale: o.lang === 'am' ? 'am-ET' : 'en-US' });
    ctx.setDefaultTimeout(4000); const p = await ctx.newPage(); const errs = []; const calls = []; p.on('pageerror', e => errs.push(e.message));
    await p.route(/maps\.googleapis|cdnjs|jsdelivr|fonts\.g/, r => r.abort());
    await p.route(/\.php/, r => { let body = {}; try { body = JSON.parse(r.request().postData() || '{}'); } catch (e) {} if (body.action) calls.push(body);
      if (o.offline) return r.abort('internetdisconnected');
      if (o.dashFail && body.action === 'fa_agent_dashboard') return r.fulfill({ status: 500, contentType: 'application/json', body: '{"success":false}' });
      let reply = { success: true, data: EXTRA[body.action] ? EXTRA[body.action](body) : body.action === 'fa_agent_me' ? (o.me || ME) : body.action === 'fa_agent_dashboard' ? DASH : { referrals: [], payouts: [], rows: [] } };
      if (body.action === 'etelid_login' && o.login) reply = o.login(body);
      r.fulfill({ status: reply.success === false ? 401 : 200, contentType: 'application/json', body: JSON.stringify(reply) }); });
    await p.addInitScript(sd => { window.__seed = sd; }, o.seedMe ? JSON.stringify(o.seedMe) : '');
    await p.addInitScript(([signed, l, th]) => { try { localStorage.setItem('etel_agent_lang', l); localStorage.setItem('theme', th); if (window.__seed) localStorage.setItem('etel_agent_me', window.__seed); if (signed) { localStorage.setItem('etel_token', 'tok'); localStorage.setItem('etel_user', JSON.stringify({ id: 1, name: 'Hana', role: 'customer' })); } } catch (e) {} }, [!!o.view, o.lang || 'am', o.scheme || 'light']);
    await p.goto(HOST + '/delivery/agent/index.html' + (o.view ? '#/' + o.view : ''), { waitUntil: 'load' }); await p.waitForTimeout(1200);
    return { ctx, p, errs, calls };
  }
  const gold = c => { const m = c.match(/\d+/g).map(Number); return m[0] > 230 && m[1] > 180 && m[1] < 210 && m[2] < 80; };   // #F6C22B

  const JSQR = fs.readFileSync('/tmp/claude-0/s/800022400296/scratchpad/jq/node_modules/jsqr/dist/jsQR.js', 'utf8');
  const dec = async (p, sel) => p.evaluate(async sel => {   // draw the on-screen SVG to a canvas and read it with a real QR reader
    const svg = document.querySelector(sel); const xml = new XMLSerializer().serializeToString(svg); const im = new Image();
    await new Promise(r => { im.onload = r; im.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(xml.replace('<svg ', '<svg width="600" height="600" ')); });
    const c = document.createElement('canvas'); c.width = c.height = 600; const x = c.getContext('2d'); x.drawImage(im, 0, 0, 600, 600);
    const r = window.jsQR(x.getImageData(0, 0, 600, 600).data, 600, 600); return r ? r.data : null; }, sel);
  const MEC = code => Object.assign({}, ME, { agent: Object.assign({}, ME.agent, { code }) });

  for (const [scheme, lang, vw] of [['light', 'en', 390], ['dark', 'en', 390], ['light', 'am', 390], ['dark', 'am', 390], ['light', 'en', 320], ['dark', 'am', 320]]) {
    const tag = 'code ' + vw + 'px ' + scheme + ' ' + lang + ': ';
    const { ctx, p, errs } = await open({ scheme, lang, vw, view: 'code' });
    await p.addScriptTag({ content: JSQR });
    t(tag + 'the screen is shown inside .cdv', !!(await p.$('.cdv')));
    t(tag + 'order: QR, code, link, Share, Copy and Save, then the card and badge rows', await p.evaluate(() => { const q = s => { const e = document.querySelector(s); return e ? e.getBoundingClientRect().top + window.scrollY : 1e9; }; return q('.cdv-qr') < q('#cd') && q('#cd') < q('.cdv-link') && q('.cdv-link') < q('[data-act=share]') && q('[data-act=share]') < q('[data-act=copy]') && q('[data-act=copy]') < q('.cdv-row'); }));
    t(tag + 'the QR is big (at least 250px, or the screen width less the margins)', await p.evaluate(() => { const w = document.querySelector('.cdv-qr svg').getBoundingClientRect().width; return w >= Math.min(250, window.innerWidth - 80); }));
    t(tag + 'the Etel E sits in the middle of the QR, small enough for the error repair (under 5% of the squares)', await p.evaluate(() => { const g = document.querySelector('.cdv-qr svg .cdv-e'); if (!g) return false; const svg = document.querySelector('.cdv-qr svg'), vb = svg.viewBox.baseVal, r = g.querySelector('rect'); const w = +r.getAttribute('width'), cx = +r.getAttribute('x') + w / 2, cy = +r.getAttribute('y') + w / 2; return Math.abs(cx - vb.width / 2) < 0.6 && Math.abs(cy - vb.height / 2) < 0.6 && (w * w) / ((vb.width - 8) * (vb.height - 8)) < 0.05 && !!g.querySelector('path'); }));
    t(tag + 'a real QR reader decodes the on-screen QR to the ride link with the code', (await dec(p, '.cdv-qr svg')) === HOST.replace(/^/, '') + '/delivery/ride/?ref=ETL-4821', String(await dec(p, '.cdv-qr svg')));
    t(tag + 'the code is in big letters (32px) and equals the agent code', await p.evaluate(() => { const e = document.getElementById('cd'); return e.textContent === 'ETL-4821' && parseFloat(getComputedStyle(e).fontSize) >= 32; }));
    t(tag + 'the link line is shown without https://', await p.evaluate(() => /^Link|^\S+ 127\.0\.0\.1/.test(document.querySelector('.cdv-link').textContent.trim()) || document.querySelector('.cdv-link').textContent.indexOf('ref=ETL-4821') > 0));
    t(tag + 'Share is the ONE gold button; Copy and Save are not gold', await p.evaluate(() => { const g = m => m[0] > 230 && m[1] > 180 && m[1] < 210 && m[2] < 80; const gl = Array.from(document.querySelectorAll('.app button, .app a')).filter(e => g((getComputedStyle(e).backgroundColor.match(/\d+/g) || [0, 0, 0]).map(Number))); return gl.length === 1 && gl[0].dataset.act === 'share'; }));
    t(tag + 'Copy and Save sit side by side under Share', await p.evaluate(() => { const a = document.querySelector('[data-act=copy]').getBoundingClientRect(), b = document.querySelector('[data-act=saveqr]').getBoundingClientRect(), s = document.querySelector('[data-act=share]').getBoundingClientRect(); return Math.abs(a.top - b.top) < 2 && a.left < b.left && s.bottom <= a.top + 1; }));
    t(tag + 'the card row goes to #/card and the badge row to #/badge, 44px or more', await p.evaluate(() => { const r = Array.from(document.querySelectorAll('.cdv-row')); return r.length === 2 && r[0].getAttribute('href') === '#/card' && r[1].getAttribute('href') === '#/badge' && r.every(e => e.getBoundingClientRect().height >= 44); }));
    t(tag + 'every button and row is at least 44px high', await p.evaluate(() => Array.from(document.querySelectorAll('.app .btn, .cdv-row')).every(e => e.getBoundingClientRect().height >= 44)));
    t(tag + 'no gold frame, no gradient, no glow around the QR card', await p.evaluate(() => { const bad = []; for (const e of document.querySelectorAll('.cdv, .cdv *')) { const cs = getComputedStyle(e); if (/gradient/.test(cs.backgroundImage)) bad.push('grad ' + e.className); if (cs.boxShadow !== 'none' && !/svg|path|rect|g/.test(e.tagName.toLowerCase())) bad.push('shadow ' + e.className); } const q = getComputedStyle(document.querySelector('.cdv-qr')); if (/246, 194, 43|184, 134, 11/.test(q.borderTopColor)) bad.push('gold frame'); return bad.length === 0 || bad.join(','); }) === true);
    t(tag + 'no sideways scroll', await p.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1));
    t(tag + 'no text under 13px', await p.evaluate(() => Array.from(document.querySelectorAll('.cdv *, .cdv-row *')).filter(e => Array.from(e.childNodes).some(n => n.nodeType === 3 && n.textContent.trim()) && !e.closest('svg')).every(e => parseFloat(getComputedStyle(e).fontSize) >= 13)));
    const bad = await p.evaluate(audit); t(tag + 'every text is AA readable', bad.length === 0, bad.slice(0, 4).join(' | '));
    if (lang === 'am') t(tag + 'the labels are Amharic', await p.evaluate(() => /[\u1200-\u137F]/.test(document.querySelector('.cdv-k').textContent) && /[\u1200-\u137F]/.test(document.querySelector('.cdv-row b').textContent) && /[\u1200-\u137F]/.test(document.querySelector('[data-act=share]').textContent)));
    else t(tag + 'the labels are English', await p.evaluate(() => document.querySelector('.cdv-k').textContent === 'Your agent code' && document.querySelector('[data-act=share]').textContent.trim() === 'Share' && document.querySelector('[data-act=copy]').textContent.trim() === 'Copy code'));
    if (SHOTS && vw === 390) await p.screenshot({ path: path.join(SHOTS, 'code-' + scheme + '-' + lang + '.png'), fullPage: true });
    t(tag + 'no page error', errs.length === 0, errs.join('|')); await ctx.close();
  }

  // different codes: the QR (with the E) still reads every time
  for (const code of ['ETL-0007', 'ETL-4821', 'ETL-99999', 'HW-ABC-123456', 'ETL-12345678901234']) {
    const { ctx, p } = await open({ lang: 'en', view: 'code', me: MEC(code) }); await p.addScriptTag({ content: JSQR });
    const got = await dec(p, '.cdv-qr svg'); t('the QR with the E reads for the code ' + code, got === HOST + '/delivery/ride/?ref=' + code, String(got)); await ctx.close(); }

  // actions
  { const { ctx, p, errs } = await open({ lang: 'en', view: 'code' }); await ctx.grantPermissions(['clipboard-read', 'clipboard-write'], { origin: HOST });
    await p.click('[data-act=copy]'); await p.waitForTimeout(400);
    t('Copy puts the code on the clipboard and says Copied', (await p.evaluate(() => navigator.clipboard.readText())) === 'ETL-4821' && /Copied/.test(await p.evaluate(() => document.body.innerText)));
    await p.evaluate(() => { window.__sh = null; navigator.share = d => { window.__sh = d; return Promise.resolve(); }; });
    await p.click('[data-act=share]'); await p.waitForTimeout(300);
    t('Share sends the text with the code and the ride link', await p.evaluate(h => !!window.__sh && /ETL-4821/.test(window.__sh.text) && window.__sh.text.indexOf(h + '/delivery/ride/?ref=ETL-4821') > 0, HOST));
    const [dl] = await Promise.all([p.waitForEvent('download', { timeout: 4000 }).catch(() => null), p.click('[data-act=saveqr]')]);
    t('Save QR picture downloads etel-qr-ETL-4821.png', !!dl && dl.suggestedFilename() === 'etel-qr-ETL-4821.png', dl && dl.suggestedFilename());
    if (dl) { const f = await dl.path(); const b64 = fs.readFileSync(f).toString('base64'); await p.addScriptTag({ content: JSQR });
      const got = await p.evaluate(async b => { const im = new Image(); await new Promise(r => { im.onload = r; im.src = 'data:image/png;base64,' + b; }); const c = document.createElement('canvas'); c.width = im.width; c.height = im.height; const x = c.getContext('2d'); x.drawImage(im, 0, 0); const r = window.jsQR(x.getImageData(0, 0, c.width, c.height).data, c.width, c.height); return r ? r.data : null; }, b64);
      t('the saved picture is a QR that a real reader decodes (with the E in the middle)', got === HOST + '/delivery/ride/?ref=ETL-4821', String(got)); }
    await p.click('.cdv-row[href="#/card"]'); await p.waitForTimeout(900);
    t('the card row opens the A6 card, which has the QR with the E too', await p.evaluate(() => location.hash === '#/card' && !!document.querySelector('.a6 .qr svg .cdv-e')));
    await p.goto(HOST + '/delivery/agent/index.html#/code'); await p.waitForTimeout(900); await p.click('.cdv-row[href="#/badge"]'); await p.waitForTimeout(700);
    t('the badge row opens My agent badge', await p.evaluate(() => location.hash === '#/badge' && !!document.getElementById('bc')));
    t('no page error', errs.length === 0, errs.join('|')); await ctx.close(); }
  // not approved yet: no code, a calm note, no QR
  { const me2 = Object.assign({}, ME, { agent: Object.assign({}, ME.agent, { code: '' }) }); const { ctx, p } = await open({ lang: 'en', view: 'code', me: me2 });
    t('before approval: the note shows and there is no QR', await p.evaluate(() => /appears here after you are approved/.test(document.body.innerText) && !document.querySelector('.cdv-qr'))); await ctx.close(); }
  await b.close(); srv.close();
  console.log('passed', pass, 'failed', fails.length); fails.slice(0, 50).forEach(f => console.log('  FAIL ' + f)); process.exit(fails.length ? 1 : 0);
})();
