// ETEL Pay Y2: the new Home in a real browser (fake API, made-up sample data).
// NODE_PATH=/opt/node22/lib/node_modules node Etel.Pay/tests/ui_pay_y2.js [shots-folder]     ROOT=<other copy> proves it fails on old code.
const { chromium } = require('playwright'); const http = require('http'); const fs = require('fs'); const path = require('path');
const ROOT = process.env.ROOT || path.join(__dirname, '..', '..'); const SHOTS = process.argv[2];
let pass = 0; const fails = []; const t = (n, c) => { if (c) pass++; else if (!fails.includes(n)) fails.push(n); };
const MIME = { '.html': 'text/html', '.js': 'application/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.webp': 'image/webp', '.woff2': 'font/woff2' };
const srv = http.createServer((q, r) => { let p = decodeURIComponent(q.url.split('?')[0]).replace(/\.\./g, ''); if (/\/wallet\/[a-z-]+$/.test(p)) p += '.html'; fs.readFile(path.join(ROOT, p), (e, d) => { if (e) { r.statusCode = 404; return r.end('no'); } r.setHeader('Content-Type', MIME[path.extname(p)] || 'application/octet-stream'); r.end(d); }); });
const now = new Date(); const at = d => { const x = new Date(now - d * 86400000); const z = n => String(n).padStart(2, '0'); return `${x.getFullYear()}-${z(x.getMonth() + 1)}-${z(x.getDate())} 10:20:00`; };
const TX = [
  { id: 5, type: 'receive', amount: '500.00', currency: 'ETB', status: 'completed', sender_name: 'Abel <b>M</b>', created_at: at(0) },
  { id: 4, type: 'send', amount: '120.00', currency: 'ETB', status: 'completed', receiver_name: 'Sara T', created_at: at(1) },
  { id: 3, type: 'send', amount: '80.00', currency: 'ETB', status: 'pending', receiver_name: 'Shop One', created_at: at(3) },
  { id: 2, type: 'send', amount: '40.00', currency: 'ETB', status: 'reversed', receiver_name: 'Shop Two', created_at: at(4) },
  { id: 1, type: 'deposit', amount: '1000.00', currency: 'ETB', status: 'completed', created_at: at(9) },
];

(async () => {
  await new Promise(res => srv.listen(0, '127.0.0.1', res)); const HOST = 'http://127.0.0.1:' + srv.address().port;
  const b = await chromium.launch();
  async function open(o) {
    const ctx = await b.newContext({ viewport: { width: o.w, height: o.w < 500 ? 844 : 900 }, serviceWorkers: 'block' });
    await ctx.addInitScript(([theme, lang]) => { if (sessionStorage.getItem('seeded')) return; sessionStorage.setItem('seeded', '1');
      localStorage.setItem('ep_token', 'x'); localStorage.setItem('ep_phone', '+251911223344');
      localStorage.setItem('etelpay_theme', theme); localStorage.setItem('ep_lang', lang); localStorage.setItem('etel_lang', lang); }, [o.theme, o.lang]);
    const calls = [];
    await ctx.route(/v2_verify\.php/, async r => {
      if (r.request().method() !== 'POST') return r.fulfill({ contentType: 'application/json', body: '{"nonce":"n"}' });
      let body = {}; try { body = JSON.parse(r.request().postData() || '{}'); } catch (e) {}
      const a = body.ep_action; calls.push(a);
      if (o.slow) await new Promise(x => setTimeout(x, 4000));
      if (o.broken && /balance|history/.test(a)) return r.fulfill({ status: 500, body: 'oops' });
      let data = {};
      if (a === 'etel_pay_get_balance') data = { etb: o.amount || 2450, balance_etb: o.amount || 2450, usd: 0, balance_usd: 0, phone: '+251911223344', kyc_status: o.kyc || 'verified', status: 'active' };
      if (a === 'etel_pay_get_history') data = { transactions: o.empty ? [] : TX };
      if (a === 'ep_home_status') { if (o.old) return r.fulfill({ status: 404, contentType: 'application/json', body: '{"success":false,"data":{"message":"Unknown action"}}' }); data = { has_pin: o.pin !== false, level: 2 }; }
      if (a === 'ep_get_profile') data = { full_name: 'Hana Bekele', phone: '+251911223344', avatar_url: '' };
      if (a === 'ep_my_topups') data = { requests: o.topup ? [{ ref: 'R1', status: 'completed', amount: 100, updated_at: at(0) }] : [] };
      r.fulfill({ contentType: 'application/json', body: JSON.stringify({ success: true, data }) });
    });
    const pg = await ctx.newPage(); const errors = []; pg.on('pageerror', e => errors.push(e.message));
    await pg.goto(HOST + '/Etel.Pay/wallet/wallet.html', { waitUntil: 'load' }); await pg.waitForTimeout(o.slow ? 500 : 1500);
    return { pg, ctx, calls, errors };
  }
  const box = (pg, s) => pg.evaluate(sel => { const e = document.querySelector(sel); if (!e || getComputedStyle(e).display === 'none') return null; const r = e.getBoundingClientRect(); return r.width ? { l: r.left, r: r.right, t: r.top, b: r.bottom, w: r.width, h: r.height } : null; }, s);
  const text = async (pg, s) => (await pg.locator(s).count()) ? (await pg.textContent(s, { timeout: 2000 })).replace(/\s+/g, ' ').trim() : '';

  for (const w of [390, 1440]) for (const theme of ['light', 'dark']) for (const lang of ['en', 'am']) {
    const id = ` [${w} ${theme} ${lang}]`; const o = await open({ w, theme, lang, topup: true }); const pg = o.pg;
    t('no script error' + id, o.errors.length === 0);
    t('the balance' + id, (await text(pg, '#bal-amt')) === '2,450.00');
    t('PIN and verify level from the server' + id, /PIN|ፒን/.test(await text(pg, '#chip-pin')) && /2/.test(await text(pg, '#chip-ver')));
    t('the phone number is shortened on the card' + id, (await text(pg, '#bal-phone')) === '+251 91 *** 3344');
    t('hello with the first name' + id, (await text(pg, '#greet-name')).includes('Hana'));
    t('name stays ETEL Pay' + id, (await text(pg, '.bal-brand')).startsWith('ETEL Pay'));
    const rows = await pg.locator('#tx-list .tx').allTextContents();
    t('money in has +, money out has −' + id, rows.length === 5 && rows[0].includes('+500.00') && rows[1].includes('−120.00') && rows[4].includes('+1,000.00'));
    t('pending and reversed are said in words, without + or −' + id, rows.length === 5 && !/[+−]80\.00/.test(rows[2]) && !/[+−]40\.00/.test(rows[3]) && /Pending|በመጠባበቅ/.test(rows[2]) && /Reversed|ተመልሷል/.test(rows[3]));
    t('a name with tags is shown as plain text' + id, rows.length === 5 && rows[0].includes('<b>M</b>'));
    t('top-up notice still shows' + id, await pg.locator('#tu-alerts .tu-alert').count() === 1);
    t('no sideways scroll' + id, await pg.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1));
    t('touch targets 44px' + id, await pg.evaluate(() => (window.innerWidth > 1000 ? ['.act', '#bal-eye', '.ed-side nav a', '.svc a', '.ed-side #ep-theme-btn'] : ['.act', '#bal-eye', '.ep-nav a', '.svc a', '#avatar-btn']).every(s => { const l = document.querySelectorAll(s); return l.length && Array.from(l).every(e => { const r = e.getBoundingClientRect(); return r.width >= 43.5 && r.height >= 43.5; }); })));
    t('nothing under 13px' + id, await pg.evaluate(() => { const l = Array.from(document.querySelectorAll('.home *, .ep-nav *')).filter(e => e.childElementCount === 0 && e.textContent.trim() && e.getBoundingClientRect().width && !e.closest('#etel-lang-btn')); return l.length > 10 && l.every(e => parseFloat(getComputedStyle(e).fontSize) >= 13); }));
    t('no floating round buttons' + id, !(await box(pg, '#etel-help-fab')) && !(await box(pg, '#etelai-bubble')) && !!(await box(pg, '#ep-theme-btn')) === (w > 1000) && (w <= 1000 || !!(await box(pg, '.ed-side #ep-theme-btn'))) && !!(await box(pg, '#hd-apps #etel-apps-btn')));
    const nav = await box(pg, w > 1000 ? '.ed-side' : '.ep-nav'), card = await box(pg, '.bal');
    if (w > 1000) t('computer: menu on the left' + id, !!nav && !!card && nav.r <= card.l);
    else t('phone: menu at the bottom, card and actions on the first screen' + id, !!nav && nav.b >= 843 && !!(await box(pg, '.acts')) && (await box(pg, '.acts')).b < nav.t);
    if (SHOTS) await pg.screenshot({ path: `${SHOTS}/wallet-${w}-${theme}-${lang}.png` });
    await o.ctx.close();
  }

  let o = await open({ w: 390, theme: 'light', lang: 'en' });
  await o.pg.click('#bal-eye', { timeout: 3000 }).catch(() => {});
  t('the eye hides the amount (it is not in the page)', !(await o.pg.content()).includes('>2,450.00<') && (await text(o.pg, '#bal-amt')).includes('•'));
  await o.pg.reload(); await o.pg.waitForTimeout(1500);
  t('it stays hidden after a reload', (await text(o.pg, '#bal-amt')).includes('•'));
  await o.ctx.setOffline(true); await o.pg.evaluate(() => window.dispatchEvent(new Event('offline'))); await o.pg.waitForTimeout(200);
  t('no signal is said in words', await o.pg.isVisible('#off'));
  await o.ctx.close();

  o = await open({ w: 390, theme: 'light', lang: 'en', slow: true });
  t('loading: grey shapes, no made-up number', (await o.pg.locator('.skel').count()) > 2 && !/\d/.test(await text(o.pg, '#bal-amt')));
  await o.ctx.close();

  o = await open({ w: 390, theme: 'light', lang: 'en', broken: true });
  t('error: said in words with a try again button, no fake 0.00', await o.pg.isVisible('#bal-err') && await o.pg.isVisible('#tx-err') && !/0\.00/.test(await text(o.pg, '.bal')));
  await o.ctx.close();

  o = await open({ w: 390, theme: 'light', lang: 'en', empty: true, pin: false, kyc: 'unverified', amount: 1234567890.5 });
  t('empty: a short friendly line', /No payments yet/.test(await text(o.pg, '#tx-list')));
  t('no PIN yet: the card says so and links to set it', /Set your PIN/.test(await text(o.pg, '#chip-pin')) && (await o.pg.getAttribute('#chip-pin', 'href')) === 'safety.html');
  t('not verified: the card links to verify', /Not verified/.test(await text(o.pg, '#chip-ver')) && (await o.pg.getAttribute('#chip-ver', 'href')) === 'kyc');
  t('a very big balance stays inside the card', await o.pg.evaluate(() => { const a = document.querySelector('#bal-amt'), c = document.querySelector('.bal'); return !!a && !!c && a.getBoundingClientRect().right <= c.getBoundingClientRect().right - 8; }));
  await o.ctx.close();

  o = await open({ w: 390, theme: 'light', lang: 'en', old: true });
  t('with an older server the PIN chip is just not shown', !(await o.pg.isVisible('#chip-pin')) && o.errors.length === 0 && (await text(o.pg, '#bal-amt')) === '2,450.00');
  await o.ctx.close();

  await b.close(); srv.close();
  console.log(pass + ' passed, ' + fails.length + ' failed'); fails.forEach(f => console.log('  FAIL ' + f)); process.exit(fails.length ? 1 : 0);
})();
