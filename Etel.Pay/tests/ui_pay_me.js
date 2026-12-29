// ETEL Pay: Me and Verify ID (all old buttons kept), photo, name, email, verify. Fake API, sample data.
// NODE_PATH=/opt/node22/lib/node_modules node Etel.Pay/tests/ui_pay_me.js [shots-folder]     ROOT=<other copy> proves it fails on old code.
const { chromium } = require('playwright'); const http = require('http'); const fs = require('fs'); const path = require('path');
const ROOT = process.env.ROOT || path.join(__dirname, '..', '..'); const SHOTS = process.argv[2];
let pass = 0; const fails = []; const t = (n, c) => { if (c) pass++; else if (!fails.includes(n)) fails.push(n); };
const MIME = { '.html': 'text/html', '.js': 'application/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.webp': 'image/webp', '.woff2': 'font/woff2' };
const srv = http.createServer((q, r) => { let p = decodeURIComponent(q.url.split('?')[0]).replace(/\.\./g, ''); if (/\/wallet\/[a-z-]+$/.test(p)) p += '.html'; fs.readFile(path.join(ROOT, p), (e, d) => { if (e) { r.statusCode = 404; return r.end('no'); } r.setHeader('Content-Type', MIME[path.extname(p)] || 'application/octet-stream'); r.end(d); }); });
const PNG = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAIAAAACCAIAAAD91JpzAAAAEElEQVR4nGP4z8AARAwQCgAf7gP9i18U1AAAAABJRU5ErkJggg==', 'base64');
(async () => {
  await new Promise(res => srv.listen(0, '127.0.0.1', res)); const HOST = 'http://127.0.0.1:' + srv.address().port; const W = HOST + '/Etel.Pay/wallet/';
  const b = await chromium.launch();
  async function open(o) {
    const ctx = await b.newContext({ viewport: { width: o.w || 390, height: (o.w || 390) < 500 ? 844 : 900 }, serviceWorkers: 'block' });
    await ctx.addInitScript(([theme, lang]) => { if (sessionStorage.getItem('seeded')) return; sessionStorage.setItem('seeded', '1'); window.confirm = () => true;
      localStorage.setItem('ep_token', 'x'); localStorage.setItem('ep_phone', '+251911223344'); localStorage.setItem('etelpay_theme', theme); localStorage.setItem('ep_lang', lang); localStorage.setItem('etel_lang', lang); }, [o.theme || 'light', o.lang || 'en']);
    const calls = [], outside = [];
    await ctx.route('**/*', r => { const u = r.request().url(); if (u.startsWith(HOST)) return r.continue(); outside.push(u); return r.abort(); });
    await ctx.route(/v2_verify\.php/, r => {
      if (r.request().method() !== 'POST') return r.fulfill({ contentType: 'application/json', body: '{"nonce":"n"}' });
      let body = {}; try { body = JSON.parse(r.request().postData() || '{}'); } catch (e) {}
      calls.push(body); const a = body.ep_action;
      const ok = data => r.fulfill({ contentType: 'application/json', body: JSON.stringify({ success: true, data }) });
      if (a === 'ep_get_profile') return ok({ full_name: 'Hana <b>B</b>', phone: '+251911223344', email: '', kyc_status: o.kyc || 'none', avatar_url: '' });
      if (a === 'etel_pay_get_balance') return ok({ etb: 2450, kyc_status: o.kyc || 'none', is_admin: !!o.admin });
      if (a === 'ep_my_analytics') return ok({ sent: { amount: 120 }, received: { amount: 500 } });
      if (a === 'ep_etelid_kyc_sync') return ok({ kyc_status: 'verified', full_name: 'Hana B', message: 'Verified with Etel-ID' });
      ok({});
    });
    const pg = await ctx.newPage(); const errors = []; pg.on('pageerror', e => errors.push(e.message));
    await pg.goto(W + (o.page || 'profile.html'), { waitUntil: 'load' }); await pg.waitForTimeout(1300);
    return { pg, ctx, calls, outside, errors, of: a => calls.filter(c => c.ep_action === a) };
  }
  const click = async (pg, s) => { try { await pg.click(s, { timeout: 2000 }); return true; } catch (e) { return false; } };
  const fill = async (pg, s, v) => { try { await pg.fill(s, v, { timeout: 2000 }); } catch (e) {} };
  const file = async (pg, s) => { try { await pg.setInputFiles(s, { name: 'a.png', mimeType: 'image/png', buffer: PNG }, { timeout: 2000 }); } catch (e) {} };
  const text = async (pg, s) => (await pg.locator(s).count()) ? (await pg.locator(s).first().textContent({ timeout: 2000 })).replace(/\s+/g, ' ').trim() : '';
  const vis = async (pg, s) => (await pg.locator(s).count()) > 0 && pg.locator(s).first().isVisible();
  const clean = async (o, id) => t('no script error, nothing from other sites, no sideways scroll, nothing under 13px' + id, o.errors.length === 0 && o.outside.length === 0 && await o.pg.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1 && Array.from(document.querySelectorAll('.send *')).filter(e => e.childElementCount === 0 && e.textContent.trim() && e.getBoundingClientRect().width && !e.closest('#etel-lang-btn')).every(e => parseFloat(getComputedStyle(e).fontSize) >= 13)));

  for (const w of [390, 1440]) for (const theme of ['light', 'dark']) for (const lang of ['en', 'am']) {
    const id = ` [${w} ${theme} ${lang}]`;
    let o = await open({ w, theme, lang }); let pg = o.pg;
    t('me: name as text, balance, 30 days in and out' + id, (await text(pg, '#p-name')) === 'Hana <b>B</b>' && /2,450\.00/.test(await text(pg, '#stat-bal')) && /120\.00/.test(await text(pg, '#stat-sent')) && /500\.00/.test(await text(pg, '#stat-recv')));
    t('me: every old row is still there' + id, (await pg.locator('.send #row-name, .send #row-email, .send #row-phone, .send a[href="safety.html"], .send a[href="kyc"], .send a[href="topup"], .send a[href="pay-links"], .send a[href="analytics"], .send #signout').count()) === 9);
    t('me: theme button reachable, no floating buttons' + id, await vis(pg, '#ep-theme-btn') && !(await vis(pg, '#etel-help-fab')));
    await clean(o, ' me' + id); if (SHOTS) await pg.screenshot({ path: `${SHOTS}/me-${w}-${theme}-${lang}.png` }); await o.ctx.close();
    o = await open({ w, theme, lang, page: 'kyc.html' }); pg = o.pg;
    t('verify: two ways' + id, await vis(pg, '#way-etelid') && await vis(pg, '#way-docs') && !(await vis(pg, '#done-box')));
    await clean(o, ' verify' + id); if (SHOTS) await pg.screenshot({ path: `${SHOTS}/verify-${w}-${theme}-${lang}.png` }); await o.ctx.close();
  }

  let o = await open({}); let pg = o.pg;
  t('me: no Admin rows for a member', !(await vis(pg, 'a[href="admin"]')));
  await file(pg, '#av-file'); await pg.waitForTimeout(700);
  const up = o.of('ep_upload_avatar');
  t('photo: sent once as a small JPEG to the action that exists', up.length === 1 && /^\/9j\//.test(up[0].avatar_b64) && up[0].avatar_b64.length < 600000);
  await click(pg, '#edit-name-row'); await fill(pg, '#edit-value', 'Hana Bekele'); await click(pg, '#edit-save'); await pg.waitForTimeout(400);
  t('name saved', o.of('ep_update_profile').some(c => c.full_name === 'Hana Bekele') && (await text(pg, '#p-name')) === 'Hana Bekele');
  await click(pg, '#edit-email-row'); await fill(pg, '#edit-value', 'nope'); await click(pg, '#edit-save');
  t('a wrong email is not sent', !o.of('ep_update_profile').some(c => c.email === 'nope'));
  await fill(pg, '#edit-value', 'h@example.com'); await click(pg, '#edit-save'); await pg.waitForTimeout(400);
  t('email saved', (await text(pg, '#row-email')) === 'h@example.com');
  await click(pg, '#signout'); await pg.waitForTimeout(1500);
  t('sign out goes to Sign in', /login/.test(pg.url())); await o.ctx.close();

  o = await open({ admin: true }); t('me: an admin sees Admin and Updater', await vis(o.pg, 'a[href="admin"]') && await vis(o.pg, 'a[href="updater"]')); await o.ctx.close();
  o = await open({ page: 'kyc.html', kyc: 'verified' }); t('verified: says so, promises no limits', await vis(o.pg, '#done-box') && !(await vis(o.pg, '#way-etelid')) && !/unlocked/i.test(await text(o.pg, '#done-box'))); await o.ctx.close();
  o = await open({ page: 'kyc.html' }); pg = o.pg;
  await click(pg, '#way-etelid'); await click(pg, '#eid-go'); await pg.waitForTimeout(500);
  t('verify with Etel-ID', o.of('ep_etelid_kyc_sync').length === 1 && /Verified with Etel-ID/.test(await text(pg, '#eid-result')));
  await click(pg, '#way-docs'); await click(pg, '#doc-go');
  t('documents: the front is required', o.of('ep_kyc_submit').length === 0);
  await file(pg, '#doc-front'); await pg.waitForTimeout(600); await click(pg, '#doc-go'); await pg.waitForTimeout(500);
  const k = o.of('ep_kyc_submit');
  t('documents sent once as a JPEG', k.length === 1 && k[0].doc_type === 'national_id' && /^\/9j\//.test(k[0].doc_front_b64)); await o.ctx.close();

  await b.close(); srv.close();
  console.log(pass + ' passed, ' + fails.length + ' failed'); fails.forEach(f => console.log('  FAIL ' + f)); process.exit(fails.length ? 1 : 0);
})();
