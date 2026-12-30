// The "Set a new password" screen and the two old first-visit banners, built from the real files with stubs. Needs Playwright and php.
//   node EtelId/tests/ui_premium_mustchange.js        (SHOTS=/dir for pictures)
const { chromium } = require('playwright'); const fs = require('fs'), path = require('path'), cp = require('child_process');
const E = path.join(__dirname, '..'); let pass = 0; const fails = []; const t = (n, c, x) => { if (c) pass++; else fails.push(n + (x ? ' -> ' + x : '')); };
const stub = `define('ABSPATH','/');define('ETELID_URL','https://x.test/');define('ETELID_PATH','${E}/');function esc_url($s){return $s;}function esc_attr($s){return htmlspecialchars($s,ENT_QUOTES);}function esc_html($s){return htmlspecialchars($s,ENT_QUOTES);}function home_url($p){return 'https://x.test'.$p;}class EtelID_UI{static function icon($n){return '<svg class="eid-ic"><use href="https://x.test/public/images/etel-icons.svg#i-'.$n.'"/></svg>';}}$etelid_must_change=(bool)$argv[1];$ajax='https://x.test/ajax';$nonce='n0';include ETELID_PATH.'templates/portal/mustchange.php';`;
const part = must => cp.execFileSync('php', ['-r', stub, '--', must ? '1' : '0']).toString();
const banners = '<div id="etelid-pv-banner" style="margin:12px;padding:14px;background:rgba(52,152,219,.13)"><div style="color:#FFFEF8"><strong style="color:#7FC4F5">Verify your phone number.</strong> Confirm that <b>09xx</b> is yours.</div><button type="button" style="color:#1A0E00">Send code by SMS</button></div><div id="etelid-limited-banner" style="margin:12px;padding:14px"><div style="color:#FFFEF8"><strong style="color:#F5B041">Your Etel-ID is limited to Ride.</strong> Add your photo.</div><a href="#" style="color:#1A0E00">Add now</a></div>';
const doc = (theme, must) => '<!doctype html><html data-eid-theme="' + theme + '"><head><meta name="viewport" content="width=device-width,initial-scale=1"><style>body{margin:0;background:' + (theme === 'dark' ? '#0D0F14' : '#f4efe0') + ';font-family:sans-serif}</style></head><body>' + banners + part(must) + '</body></html>';
const lum = c => { const a = c.map(v => { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); }); return 0.2126 * a[0] + 0.7152 * a[1] + 0.0722 * a[2]; };
const ratio = (a, b) => { const x = lum(a), y = lum(b); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); };
const readable = () => { const rgb = s => s.match(/[\d.]+/g).map(Number); const out = []; document.querySelectorAll('body *').forEach(e => { const own = [...e.childNodes].some(n => n.nodeType === 3 && n.nodeValue.trim()); const r = e.getBoundingClientRect(); if (!own || !r.width || !r.height) return; let n = e, bg = null; while (n && !bg) { const c = rgb(getComputedStyle(n).backgroundColor); if (c.length < 4 || c[3] > 0.9) bg = c.slice(0, 3); n = n.parentElement; } out.push({ s: e.textContent.trim().slice(0, 25), fg: rgb(getComputedStyle(e).color).slice(0, 3), bg: bg || [255, 255, 255], fs: parseFloat(getComputedStyle(e).fontSize) }); }); return out; };
(async () => {
  const b = await chromium.launch();
  for (const W of [360, 390]) for (const theme of ['light', 'dark']) {
    const tag = W + '/' + theme + ': '; const ctx = await b.newContext({ viewport: { width: W, height: 720 } }); const p = await ctx.newPage(); const errs = [], posts = []; let reply = { success: false, data: { message: 'Current password is incorrect.' } };
    p.on('pageerror', e => errs.push(e.message));
    await p.route('https://x.test/**', r => { const u = new URL(r.request().url()); if (u.pathname === '/ajax') { posts.push(r.request().postData() || ''); return r.fulfill({ contentType: 'application/json', body: JSON.stringify(reply) }); } const f = path.join(E, u.pathname); if (u.pathname === '/page') return r.fulfill({ contentType: 'text/html', body: doc(theme, u.search !== '?done') }); if (fs.existsSync(f)) return r.fulfill({ path: f }); r.fulfill({ status: 404, body: '' }); });
    await p.goto('https://x.test/page?done'); let bad = (await p.evaluate(readable)).filter(x => ratio(x.fg, x.bg) < 4.5 || x.fs < 13);
    t(tag + 'banners: every text readable, 13px+', !bad.length, bad.map(x => x.s).join('|'));
    if (process.env.SHOTS) await p.screenshot({ path: process.env.SHOTS + '/banners-' + W + '-' + theme + '.png' });
    await p.goto('https://x.test/page'); await p.waitForTimeout(300);
    for (const id of ['mcp-old', 'mcp-new', 'mcp-confirm']) { await p.fill('#' + id, 'Sample-Pass1'); const eye = '[data-eye="' + id + '"]'; await p.click(eye); const on = await p.getAttribute('#' + id, 'type'); await p.click(eye); t(tag + id + ': Show makes the typing visible, again hides it', on === 'text' && (await p.getAttribute('#' + id, 'type')) === 'password'); await p.fill('#' + id, ''); }
    bad = (await p.$$eval('#etelid-mcp-overlay button, #etelid-mcp-overlay input', l => l.filter(e => e.getBoundingClientRect().height < 44).map(e => e.id || e.textContent))); t(tag + 'buttons and fields 44px+', !bad.length, bad.join());
    await p.click('#mcp-submit'); t(tag + 'empty: a message, nothing sent', /temporary/.test(await p.textContent('#mcp-msg')) && !posts.length);
    await p.fill('#mcp-old', 'TempPass-1'); await p.fill('#mcp-new', 'abc'); t(tag + 'short password: the rule is not ticked', !(await p.evaluate(() => document.querySelector('[data-rule=len]').classList.contains('met'))));
    await p.fill('#mcp-new', 'abcdefgh'); await p.fill('#mcp-confirm', 'abcdefgX'); t(tag + 'different: says so while typing', /do not match/.test(await p.textContent('#mcp-msg')));
    await p.fill('#mcp-confirm', 'abcdefgh'); t(tag + 'same: says match and ticks 8 characters', /match\./.test(await p.textContent('#mcp-msg')) && await p.evaluate(() => document.querySelector('[data-rule=len]').classList.contains('met')));
    await p.press('#mcp-confirm', 'Enter'); await p.waitForTimeout(300);
    t(tag + 'Enter sends; the server error shows', posts.length === 1 && /old_password/.test(posts[0]) && /n0/.test(posts[0]) && /incorrect/.test(await p.textContent('#mcp-msg')));
    bad = (await p.evaluate(readable)).filter(x => ratio(x.fg, x.bg) < 4.5 || x.fs < 13); t(tag + 'every text readable, 13px+', !bad.length, bad.map(x => x.s + ' ' + x.fg + ' on ' + x.bg).join('|'));
    t(tag + 'nothing wider than the screen', await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1));
    if (process.env.SHOTS) { await p.click('[data-eye="mcp-new"]'); await p.screenshot({ path: process.env.SHOTS + '/mc-' + W + '-' + theme + '.png', fullPage: true }); }
    reply = { success: true, data: {} }; await p.click('#mcp-submit'); await p.waitForTimeout(300); t(tag + 'success closes the screen', !(await p.$('#etelid-mcp-overlay')));
    await p.goto('https://x.test/page'); await p.waitForTimeout(200); await p.route('https://x.test/login/', r => r.fulfill({ contentType: 'text/html', body: 'login' })); await p.click('#mcp-signout'); await p.waitForTimeout(500);
    t(tag + 'Sign out goes to sign-in', /action"\s*\r?\n\r?\netelid_auth_logout|etelid_auth_logout/.test(posts[posts.length - 1]) && /login/.test(p.url()), p.url());
    t(tag + 'no page errors', !errs.length, errs.join('|')); await ctx.close();
  }
  await b.close(); console.log(pass + ' passed, ' + fails.length + ' failed'); fails.forEach(f => console.log('FAIL ' + f)); process.exit(fails.length ? 1 : 0);
})();
