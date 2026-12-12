// Audit I1: pretend to be an OLD phone: a regular expression built with \p{...} and the u flag throws. The four files that use
// one (etel-display-settings, photo-match, etel-a11y, admin-search-pro) must still load and work with their fallback.
// (A /literal/ with \p{...} cannot be faked here; tests/ci/check_old_phone_regex.py fails on that.)
// Needs Playwright (node).   node delivery/tests/ui_old_phone_regex.js
const { chromium } = require('playwright'); const http = require('http'); const fs = require('fs'); const path = require('path'); const vm = require('vm');
let pass = 0; const fails = []; const t = (n, c, x) => { if (c) pass++; else fails.push(n + (x ? ' -> ' + x : '')); };
const ROOT = path.join(__dirname, '..', '..');
const MIME = { '.html': 'text/html', '.js': 'application/javascript', '.css': 'text/css', '.json': 'application/json', '.png': 'image/png', '.svg': 'image/svg+xml' };
const srv = http.createServer((q, r) => { let p = path.join(ROOT, decodeURIComponent(q.url.split('?')[0])); if (!p.startsWith(ROOT) || !fs.existsSync(p) || fs.statSync(p).isDirectory()) { r.statusCode = 404; return r.end(''); } r.setHeader('Content-Type', MIME[path.extname(p)] || 'application/octet-stream'); r.end(fs.readFileSync(p)); });

// The same trick, as text, for the browser and for node.
const OLD_ENGINE = `(function () { var N = RegExp; function P(p, f) { var src = (p && p.source !== undefined) ? p.source : String(p);
  if (/\\\\[pP]\\{/.test(src) && /u/.test(f || '')) throw new SyntaxError('Invalid regular expression: old engine'); return new N(p, f); }
  P.prototype = N.prototype; RegExp = P; })();`;

// An old engine cannot even PARSE a file that has a /literal/ with \p{...}: nothing in that file runs.
const LITERAL = /(?<!\\)\\[pP]\{/;
function oldEngineParses(src) { return !src.split('\n').some(l => !/^\s*(\/\/|\*|\/\*)/.test(l) && LITERAL.test(l)); }

// A. photo-match in node: same answer on a new and on an "old" engine, Amharic kept.
function loadPhotoMatch(old) {
  const ctx = vm.createContext({ module: { exports: {} }, console }); ctx.window = ctx; ctx.self = ctx; ctx.globalThis = ctx;
  if (old) vm.runInContext(OLD_ENGINE, ctx);
  vm.runInContext(fs.readFileSync(path.join(ROOT, 'delivery', 'js', 'photo-match.js'), 'utf8'), ctx);
  return ctx.module.exports && ctx.module.exports.words ? ctx.module.exports : ctx.EtelPhotoMatch;
}
(async () => {
  const sample = 'Kebede-Alemu 12 አበበ (copy)';
  t('photo-match.js can be parsed by an old engine', oldEngineParses(fs.readFileSync(path.join(ROOT, 'delivery', 'js', 'photo-match.js'), 'utf8')));
  const nw = loadPhotoMatch(false), od = loadPhotoMatch(true);
  t('photo-match loads on an old engine', !!(od && od.words));
  const a = JSON.stringify(nw.words(sample)), b = JSON.stringify(od.words(sample));
  t('photo-match words: the old engine fallback gives the same words (Amharic kept)', a === b && /አበበ/.test(b), a + ' vs ' + b);

  await new Promise(r => srv.listen(0, r)); const HOST = 'http://127.0.0.1:' + srv.address().port; const b0 = await chromium.launch();
  for (const pg of ['login.html', 'customer.html', 'admin.html']) {
    const ctx = await b0.newContext({ viewport: { width: 390, height: 844 }, serviceWorkers: 'block' });
    await ctx.addInitScript(OLD_ENGINE);
    await ctx.addInitScript(() => { window.ETEL_CAPS = ['*']; try { localStorage.setItem('etel_lang', 'en'); } catch (e) {} });
    const p = await ctx.newPage(); const errs = []; const parseFails = [];
    p.on('pageerror', e => errs.push(e.message));
    await p.route(/\/delivery\/.*\.js(\?.*)?$/, r => { const u = new URL(r.request().url()); const f = path.join(ROOT, decodeURIComponent(u.pathname));
      let src = ''; try { src = fs.readFileSync(f, 'utf8'); } catch (e) { return r.continue(); }
      if (!oldEngineParses(src)) { parseFails.push(path.basename(f)); return r.fulfill({ contentType: 'application/javascript', body: 'old engine: SyntaxError )(' }); }
      return r.continue(); });
    await p.route('**/api/**', r => r.fulfill({ contentType: 'application/json', body: JSON.stringify({ success: false, message: 'test' }) }));
    await p.goto(HOST + '/delivery/' + pg, { waitUntil: 'load' }); await p.waitForTimeout(1800);
    const rx = errs.filter(e => /regular expression|old engine|Invalid escape|\\p/i.test(e));
    t(pg + ': no regular-expression error on an old engine', rx.length === 0, rx.join(' | '));
    t(pg + ': every script can be parsed by an old engine', parseFails.length === 0, parseFails.join(', '));
    t(pg + ': the display settings script ran', await p.evaluate(() => typeof window.EtelDisplay === 'object'));
    await ctx.close();
  }
  await b0.close(); srv.close();
  console.log(fails.length ? 'FAILED:\n' + fails.join('\n') : 'ok'); console.log('PASSED: ' + pass + ' FAILED: ' + fails.length); process.exit(fails.length ? 1 : 0);
})();
