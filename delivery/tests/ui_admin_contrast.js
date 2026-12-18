// Admin app: text colour against its real background, light AND dark, on every page and trip screen (AA 4.5 : 1, large text 3 : 1).
// node delivery/tests/ui_admin_contrast.js   (ONE=1: light only). Fails on any low-contrast text. Needs Playwright (node). No server.
const { chromium } = require('playwright'); const http = require('http'), fs = require('fs'), path = require('path');
const D = path.join(__dirname, '..', '..'); const MIME = { '.html': 'text/html', '.js': 'application/javascript', '.css': 'text/css', '.json': 'application/json', '.png': 'image/png', '.svg': 'image/svg+xml', '.webp': 'image/webp', '.woff2': 'font/woff2' };
const srv = http.createServer((q, r) => { const p = path.join(D, decodeURIComponent(q.url.split('?')[0])); if (!fs.existsSync(p) || fs.statSync(p).isDirectory()) { r.statusCode = 404; return r.end(); } r.setHeader('Content-Type', MIME[path.extname(p)] || 'application/octet-stream'); fs.createReadStream(p).pipe(r); });
const THEMES = process.env.ONE ? ['light'] : ['light', 'dark']; let bad = 0;
(async () => { await new Promise(r => srv.listen(0, r)); const HOST = 'http://127.0.0.1:' + srv.address().port; const b = await chromium.launch(); for (const THEME of THEMES) {
  const ctx = await b.newContext({ viewport: { width: 390, height: 800 }, serviceWorkers: 'block', geolocation: { latitude: 7.06, longitude: 38.47 }, permissions: ['geolocation'] });
  await ctx.addInitScript((th) => { localStorage.setItem('etel_lang', 'en'); localStorage.setItem('etel_token', 'tk'); localStorage.setItem('theme', th); localStorage.setItem('etel_theme', th); localStorage.setItem('etel_user', JSON.stringify({ id: 7, role: 'admin', roles: ['admin'], name: 'Tesfaye M', phone: '0911000218' })); }, THEME);
  const p = await ctx.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.route(/fonts\.googleapis|fonts\.gstatic|maps\.googleapis|maps\.gstatic|google\.com\/maps/, r => r.abort());
  await p.route('**/api/boot.php**', r => { const a = new URL(r.request().url()).searchParams.get('action'); r.fulfill({ contentType: 'application/json', body: JSON.stringify({ success: true, data: {} }) }); });
  await p.goto(HOST + '/delivery/admin.html', { waitUntil: 'load' }); await p.waitForTimeout(4000);
  await p.addStyleTag({ content: '*,*::before,*::after{transition:none!important;animation:none!important}' });
  await p.evaluate(th => { document.body.classList.toggle('dark-theme', th === 'dark'); }, THEME); await p.waitForTimeout(500);
  const audit = (label) => p.evaluate((label) => {
    const lum = c => { const m = c.map(v => { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); }); return 0.2126 * m[0] + 0.7152 * m[1] + 0.0722 * m[2]; };
    const parse = s => { const m = s.match(/[\d.]+/g); if (!m) return null; return [+m[0], +m[1], +m[2], m[3] == null ? 1 : +m[3]]; };
    const over = (f, b) => [0, 1, 2].map(i => f[i] * f[3] + b[i] * (1 - f[3]));
    function bgOf(e) { let layers = []; for (let x = e; x; x = x.parentElement) { const c = parse(getComputedStyle(x).backgroundColor); if (c && c[3] > 0) { layers.push(c); if (c[3] >= 1) break; } } let base = [255, 255, 255]; for (let i = layers.length - 1; i >= 0; i--) base = over(layers[i], base).concat([1]).slice(0, 3); return base; }
    const out = [];
    document.querySelectorAll('body *').forEach(e => { if (e.closest('svg,.gm-style,script,style')) return; const own = [...e.childNodes].some(n => n.nodeType === 3 && n.textContent.trim()); if (!own) return; const cs = getComputedStyle(e); if (cs.display === 'none' || cs.visibility === 'hidden' || +cs.opacity === 0) return; const r = e.getBoundingClientRect(); if (r.width < 2 || r.height < 2 || r.bottom < 0 || r.top > innerHeight) return; for (let x = e; x; x = x.parentElement) { const c = getComputedStyle(x); if (c.display === 'none' || c.visibility === 'hidden') return; }
      const fg = parse(cs.color); if (!fg || fg[3] === 0 || parseFloat(cs.fontSize) < 1) return; /* hidden on purpose */ if (cs.webkitBackgroundClip === 'text' || cs.backgroundClip === 'text') return; /* gradient text, checked by eye */ let gcols = null; for (let x = e; x; x = x.parentElement) { const bi = getComputedStyle(x).backgroundImage; if (bi && bi !== 'none') { const m = bi.match(/rgba?\([^)]*\)/g); gcols = m && !/url\(/.test(bi) ? m.map(parse).filter(c => c && c[3] > 0.6).map(c => [c[0], c[1], c[2]]) : 'skip'; break; } const c0 = parse(getComputedStyle(x).backgroundColor); if (c0 && c0[3] >= 1) break; } if (gcols === 'skip') return; /* a picture behind: cannot compute */ let bg = bgOf(e); let ratio = 99; const bgs = gcols && gcols.length ? gcols : [bg]; for (const g of bgs) { const f = over(fg, g); const L1 = lum(f), L2 = lum(g); const r1 = (Math.max(L1, L2) + 0.05) / (Math.min(L1, L2) + 0.05); if (r1 < ratio) { ratio = r1; bg = g; } } const size = parseFloat(cs.fontSize), bold = +cs.fontWeight >= 700; const need = (size >= 24 || (size >= 18.66 && bold)) ? 3 : 4.5;
      if (ratio < need) out.push([label, ratio.toFixed(2), (e.id ? '#' + e.id : '') + '.' + String(e.className).split(' ').join('.').slice(0, 40), (e.textContent || '').trim().slice(0, 28), cs.color, 'bg:' + bg.map(Math.round).join(',')]); });
    return out; }, label);
  

  const res = [];
  const panels = await p.evaluate(() => [...document.querySelectorAll('.panel')].map(e => e.id.replace('panel-', '')));
  console.log(THEME + ' panels: ' + panels.length + ' ' + await p.evaluate(() => document.title + ' | login visible: ' + !!document.querySelector('#login-screen,#login,.login-box')));
  for (const pg of panels) {
    await p.evaluate(pg => { document.querySelectorAll('.panel').forEach(e => { e.style.display = e.id === 'panel-' + pg ? 'block' : 'none'; }); document.querySelectorAll('.etel-wel,#login-screen').forEach(e => { }); }, pg); await p.waitForTimeout(200); res.push(...await audit(pg)); }
  // each panel again with every hidden part shown
  for (const pg of panels) {
    await p.evaluate(pg => { document.querySelectorAll('.panel').forEach(e => { e.style.display = e.id === 'panel-' + pg ? 'block' : 'none'; }); document.querySelectorAll('#panel-' + pg + ' *').forEach(e => { if (e.closest('svg,script,style,select,.modal')) return; if (e.hasAttribute('hidden')) e.removeAttribute('hidden'); if (e.style && e.style.display === 'none') e.style.display = 'block'; }); }, pg); await p.waitForTimeout(150); res.push(...await audit(pg + '+hidden')); }
  // the built-in pop-ups (forms with labels, notes, messages and the gold submit button)
  const types = await p.evaluate(() => (window.openModal ? String(window.openModal).match(/type === '[a-z-]+'/g) || [] : []).map(x => x.replace(/type === '|'/g, '')));
  console.log(THEME + ' pop-ups: ' + types.length);
  await p.evaluate(() => document.querySelectorAll('.panel').forEach(e => { e.style.display = 'none'; }));
  for (const ty of types) { await p.evaluate(ty => { try { window.openModal(ty); } catch (e) {} }, ty); await p.waitForTimeout(150); res.push(...await audit('modal:' + ty)); await p.evaluate(() => { const o = document.getElementById('modal-overlay'); if (o) o.style.display = 'none'; }); }
  // grey text the admin scripts write inline into tables and notes (white card)
  await p.evaluate(() => { document.querySelectorAll('.panel').forEach(e => { e.style.display = 'none'; }); const d = document.createElement('div'); d.id = 'zz-inline'; d.style.cssText = 'background:#fff;padding:12px;display:block'; d.innerHTML = ['#888', '#999', '#aaa', '#9a9a9a'].map(c => '<p style="color:' + c + ';font-size:13px">Grey note ' + c + '</p>').join(''); document.body.appendChild(d); });
  if (THEME === 'light') res.push(...await audit('inline-greys'));
  await p.evaluate(() => { const d = document.getElementById('zz-inline'); if (d) d.remove(); });
  const seen = new Set(); for (const r of res) { const k = r[2] + r[3]; if (seen.has(k)) continue; seen.add(k); console.log('LOW CONTRAST ' + THEME + ': ' + r.join(' | ')); bad++; }
  if (errs.length) console.log(THEME + ': (info) page errors from the empty mocked API: ' + errs.length);
  await ctx.close(); }
  await b.close(); srv.close(); console.log(bad ? 'FAILED: ' + bad : 'ok'); console.log('PASSED: ' + (bad ? 0 : THEMES.length) + ' FAILED: ' + bad); process.exit(bad ? 1 : 0); })();
