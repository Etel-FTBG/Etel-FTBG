// ETEL Pay Y6: History (month totals, filters, days, Pending, receipt, report). Fake API, sample data.
// NODE_PATH=/opt/node22/lib/node_modules node Etel.Pay/tests/ui_pay_y6.js [shots-folder]     ROOT=<other copy> proves it fails on old code.
const { chromium } = require('playwright'); const http = require('http'); const fs = require('fs'); const path = require('path');
const ROOT = process.env.ROOT || path.join(__dirname, '..', '..'); const SHOTS = process.argv[2];
let pass = 0; const fails = []; const t = (n, c) => { if (c) pass++; else if (!fails.includes(n)) fails.push(n); };
const MIME = { '.html': 'text/html', '.js': 'application/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.webp': 'image/webp', '.woff2': 'font/woff2' };
const srv = http.createServer((q, r) => { let p = decodeURIComponent(q.url.split('?')[0]).replace(/\.\./g, ''); if (/\/wallet\/[a-z-]+$/.test(p)) p += '.html'; fs.readFile(path.join(ROOT, p), (e, d) => { if (e) { r.statusCode = 404; return r.end('no'); } r.setHeader('Content-Type', MIME[path.extname(p)] || 'application/octet-stream'); r.end(d); }); });
const two = n => String(n).padStart(2, '0');
const stamp = (days, hm) => { const d = new Date(); d.setDate(d.getDate() - days); return `${d.getFullYear()}-${two(d.getMonth() + 1)}-${two(d.getDate())} ${hm}:00`; };
const thisMonth = stamp(0, '10:00').slice(0, 7);
const row = (ref, type, amount, at, o = {}) => Object.assign({ tx_ref: ref, type, amount: String(amount), currency: 'ETB', status: 'completed', created_at: at, note: '', sender_ep_id: 2, receiver_ep_id: 1, sender_phone: '+251911000002', sender_name: 'Abel <b>M</b>', receiver_phone: '+251911223344', receiver_name: 'Hana' }, o);
const out = { sender_ep_id: 1, receiver_ep_id: 3, sender_phone: '+251911223344', sender_name: 'Hana', receiver_phone: '+251911000003', receiver_name: 'Sara' };
const MAIN = [
  row('R1', 'receive', 500, stamp(0, '10:20'), { note: 'Lunch <i>x</i>' }),
  row('S1', 'send', 120, stamp(0, '09:10'), out),
  row('E1', 'send', 80, stamp(0, '08:00'), { ...out, status: 'pending' }),
  row('D1', 'receive', 1000, stamp(0, '07:00'), { sender_ep_id: null, sender_phone: null, sender_name: null, note: 'Top-up: TU1' }),
  row('OLD', 'receive', 999, '2020-01-05 12:00:00')
];
(async () => {
  await new Promise(res => srv.listen(0, '127.0.0.1', res)); const HOST = 'http://127.0.0.1:' + srv.address().port; const W = HOST + '/Etel.Pay/wallet/';
  const b = await chromium.launch();
  async function open(o) {
    const ctx = await b.newContext({ viewport: { width: o.w || 390, height: (o.w || 390) < 500 ? 844 : 900 }, serviceWorkers: 'block' });
    await ctx.addInitScript(([theme, lang]) => { window.__shared = []; navigator.share = d => { window.__shared.push(d); return Promise.resolve(); }; window.print = () => { window.__printed = 1; };
      localStorage.setItem('ep_token', 'x'); localStorage.setItem('ep_phone', '+251911223344'); localStorage.setItem('etelpay_theme', theme); localStorage.setItem('ep_lang', lang); localStorage.setItem('etel_lang', lang); }, [o.theme || 'light', o.lang || 'en']);
    const calls = [], outside = [];
    await ctx.route('**/*', r => { const u = r.request().url(); if (u.startsWith(HOST)) return r.continue(); outside.push(u); return r.abort(); });
    await ctx.route(/v2_verify\.php/, r => {
      if (r.request().method() !== 'POST') return r.fulfill({ contentType: 'application/json', body: '{"nonce":"n"}' });
      let body = {}; try { body = JSON.parse(r.request().postData() || '{}'); } catch (e) {}
      calls.push(body); const a = body.ep_action;
      const ok = data => r.fulfill({ contentType: 'application/json', body: JSON.stringify({ success: true, data }) });
      if (a === 'etel_pay_get_history') { if (o.down) return r.fulfill({ status: 500, contentType: 'application/json', body: '{"success":false}' }); const all = o.rows || MAIN; return ok({ transactions: all.slice(body.offset || 0, (body.offset || 0) + Math.min(100, body.limit || 20)) }); }
      if (a === 'ep_my_topups') return ok({ requests: o.rows ? [] : [{ ref: 'TU9', amount: '300.00', method: 'telebirr', status: 'processing', created_at: stamp(0, '09:40') }, { ref: 'TU0', amount: '50.00', method: 'telebirr', status: 'failed', created_at: stamp(0, '06:00') }] });
      if (a === 'ep_dispute_open') return ok({});
      ok({});
    });
    const pg = await ctx.newPage(); const errors = []; pg.on('pageerror', e => errors.push(e.message));
    await pg.goto(W + 'history.html', { waitUntil: 'load' }); await pg.waitForTimeout(1300);
    return { pg, ctx, calls, outside, errors, of: a => calls.filter(c => c.ep_action === a) };
  }
  const click = async (pg, s) => { try { await pg.click(s, { timeout: 2000 }); return true; } catch (e) { return false; } };
  const fill = async (pg, s, v) => { try { await pg.fill(s, v, { timeout: 2000 }); } catch (e) {} };
  const text = async (pg, s) => (await pg.locator(s).count()) ? (await pg.locator(s).first().textContent({ timeout: 2000 })).replace(/\s+/g, ' ').trim() : '';
  const count = (pg, s) => pg.locator(s).count();
  const vis = async (pg, s) => (await count(pg, s)) > 0 && pg.locator(s).first().isVisible();

  for (const w of [390, 1440]) for (const theme of ['light', 'dark']) for (const lang of ['en', 'am']) {
    const id = ` [${w} ${theme} ${lang}]`;
    const o = await open({ w, theme, lang }); const pg = o.pg;
    t('month totals count only finished money of this month' + id, (await text(pg, '#sum-in')) === '+1,500.00' && (await text(pg, '#sum-out')) === '−120.00');
    t('rows grouped by day' + id, (await count(pg, '#list .day')) === 2 && (await count(pg, '#list .tx')) === 6);
    t('Pending chip counts the held send and the waiting top-up' + id, /\(2\)/.test(await text(pg, '#f-pending')));
    t('no script error, nothing from other sites, no sideways scroll, nothing under 13px' + id, o.errors.length === 0 && o.outside.length === 0 && await pg.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1 && Array.from(document.querySelectorAll('.send *')).filter(e => e.childElementCount === 0 && e.textContent.trim() && e.getBoundingClientRect().width && !e.closest('#etel-lang-btn')).every(e => parseFloat(getComputedStyle(e).fontSize) >= 13)));
    if (SHOTS) await pg.screenshot({ path: `${SHOTS}/history-${w}-${theme}-${lang}.png` });
    await click(pg, '#list .tx >> nth=0'); await pg.waitForTimeout(200);
    t('tap a row: the receipt opens' + id, await vis(pg, '#receipt'));
    if (SHOTS) await pg.screenshot({ path: `${SHOTS}/receipt-${w}-${theme}-${lang}.png` });
    await o.ctx.close();
  }

  let o = await open({}); let pg = o.pg;
  const all = await text(pg, '#list');
  t('a top-up says Money added, not Received', /Money added/.test(all));
  t('server words stay plain text', /Abel <b>M<\/b>/.test(all) && (await count(pg, '#list b b')) === 0);
  await click(pg, '#f-in'); t('In filter', (await count(pg, '#list .tx')) === 3 && !/Sara/.test(await text(pg, '#list')));
  await click(pg, '#f-out'); t('Out filter: finished money only, like the totals', (await count(pg, '#list .tx')) === 1);
  await click(pg, '#f-pending'); t('Pending filter shows only what is waiting', (await count(pg, '#list .tx')) === 2 && /Waiting for check/.test(await text(pg, '#list')));
  await click(pg, '#f-all'); await click(pg, '#search-btn'); await fill(pg, '#search', 'sara'); await pg.waitForTimeout(200);
  t('search by name', (await count(pg, '#list .tx')) === 2);
  await fill(pg, '#search', ''); await click(pg, '#list .tx >> nth=0'); await pg.waitForTimeout(200);
  const rc = await text(pg, '#receipt');
  t('receipt: amount, who, reference, note, words', /\+500\.00 ETB/.test(rc) && /Abel <b>M<\/b>/.test(rc) && /R1/.test(rc) && /Lunch <i>x<\/i>/.test(rc) && /Five Hundred ETB/.test(rc));
  await click(pg, '#r-share'); t('receipt: share', /R1/.test(await pg.evaluate(() => (window.__shared[0] || {}).text || '')));
  await click(pg, '#r-print'); t('receipt: print', await pg.evaluate(() => window.__printed === 1));
  await click(pg, '#r-report'); await fill(pg, '#r-reason', 'abc'); await click(pg, '#r-send');
  t('report: a too short reason is not sent', o.of('ep_dispute_open').length === 0);
  await fill(pg, '#r-reason', 'Wrong amount taken'); await click(pg, '#r-send'); await pg.waitForTimeout(400);
  const d = o.of('ep_dispute_open');
  t('report: sent once with the reference and reason', d.length === 1 && d[0].tx_ref === 'R1' && d[0].reason === 'Wrong amount taken');
  await click(pg, '#r-close'); t('receipt closes', !(await vis(pg, '#receipt')));
  await click(pg, '#list .tx:has-text("300.00")'); await pg.waitForTimeout(200);
  t('a waiting top-up has no Report button', await vis(pg, '#receipt') && !(await vis(pg, '#r-report')));
  await o.ctx.close();

  const many = Array.from({ length: 150 }, (_, i) => row('M' + i, 'receive', 1, `${thisMonth}-01 10:00:00`));
  o = await open({ rows: many }); pg = o.pg;
  t('a busy month is added up completely', (await text(pg, '#sum-in')) === '+150.00' && (await count(pg, '#list .tx')) === 30);
  await click(pg, '#more'); t('Show more', (await count(pg, '#list .tx')) === 60); await o.ctx.close();
  o = await open({ rows: [] }); t('empty: says so, zero totals', await vis(o.pg, '#list .empty') && (await text(o.pg, '#sum-in')) === '+0.00'); await o.ctx.close();
  o = await open({ down: true }); t('server down: an error with Try again, no made-up totals', await vis(o.pg, '#list-err') && (await text(o.pg, '#sum-in')) === '—'); await o.ctx.close();

  await b.close(); srv.close();
  console.log(pass + ' passed, ' + fails.length + ' failed'); fails.forEach(f => console.log('  FAIL ' + f)); process.exit(fails.length ? 1 : 0);
})();
