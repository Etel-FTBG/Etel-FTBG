// Run by hand: NODE_PATH=/opt/node22/lib/node_modules node EtelGebeya/tests/ui_vendor_look.js [--old] [--shots DIR]
// Vendor panel look: the real CSS files + the real dashboard class names. Checks text contrast (4.5:1) in dark and light, big numbers never wrap.
const { chromium } = require('playwright');
const fs = require('fs'), path = require('path');
let P = 0, F = 0; const t = (ok, n) => { if (ok) P++; else { F++; console.log('FAIL: ' + n); } };
const css = f => fs.readFileSync(path.join(__dirname, '../public/assets/css/', f), 'utf8').replace(/^@import.*$/gm, '');
const old = process.argv.includes('--old');
const shots = process.argv.includes('--shots') ? process.argv[process.argv.indexOf('--shots') + 1] : '';
const dash = fs.readFileSync(path.join(__dirname, '../app/Views/vendor/dashboard.php'), 'utf8');
const dashCss = dash.match(/<style>([\s\S]*?)<\/style>/)[1];
const html = `<!doctype html><html data-theme="THEME"><head><meta charset="utf-8"><style>${css('admin.css')}</style><style>${css('etel-theme-light.css')}</style>${old ? '' : '<style>' + css('vendor-polish.css') + '</style>'}<style>${dashCss}</style></head>
<body style="background:#C8922A"><div style="width:900px;padding:20px">
<div class="vd-banner vd-banner-info" style="display:flex;align-items:center;gap:.65rem;flex-wrap:wrap;background:rgba(96,180,255,.08);border:1.5px solid rgba(96,180,255,.3);border-radius:14px;padding:.85rem 1.1rem;margin-bottom:1.25rem;font-size:.83rem;color:#fff"><i class="bi"></i><div style="flex:1"><strong>Set your pickup point.</strong> Put a pin on the map.</div><a href="#" class="vd-card-link">Set pickup point &rarr;</a></div>
<div class="vd-hero"><div class="vd-hero-left"><h1>Welcome back, EtelGebeya</h1><p>Here is what is happening with your store today</p><div class="vd-hero-store">EtelGebeya</div></div></div>
<div class="vd-stats" style="grid-template-columns:repeat(4,200px)"><div class="vd-stat gold"><div class="vd-stat-val">1</div><div class="vd-stat-label">TOTAL PRODUCTS</div></div>
<div class="vd-stat green"><div class="vd-stat-val" id="rev" style="font-size:1.8rem">Br 180,000</div><div class="vd-stat-label">TOTAL REVENUE</div><div class="vd-stat-sub">Confirmed orders only</div></div></div>
<div class="vd-card"><div class="vd-card-head"><div class="vd-card-title">Recent orders</div><a class="vd-card-link" href="#">View all</a></div><table class="vd-table"><tr><th>Order</th></tr><tr><td>#1</td></tr></table></div>
<aside class="dash-sidebar" style="position:static;width:260px;height:auto"><div class="sidebar-store-name" style="font-weight:800">EtelGebeya</div></aside></div></body></html>`;
const lum = ([r, g, b]) => { const f = v => { v /= 255; return v <= .03928 ? v / 12.92 : Math.pow((v + .055) / 1.055, 2.4); }; return .2126 * f(r) + .7152 * f(g) + .0722 * f(b); };
(async () => {
  const b = await chromium.launch();
  for (const theme of ['dark', 'light']) {
    const pg = await (await b.newContext({ viewport: { width: 960, height: 760 } })).newPage();
    await pg.setContent(html.replace('THEME', theme));
    const page = theme === 'dark' ? [200, 146, 42] : [255, 255, 255];
    const res = await pg.evaluate((page) => {
      const parse = c => { const m = c.match(/rgba?\(([^)]+)\)/); if (!m) return null; const p = m[1].split(',').map(Number); return [p[0], p[1], p[2], p.length > 3 ? p[3] : 1]; };
      const over = (top, under) => [0, 1, 2].map(i => Math.round(top[i] * top[3] + under[i] * (1 - top[3]))).concat([1]);
      function bgOf(el) {
        const chain = []; for (let e = el; e; e = e.parentElement) chain.push(e);
        let bg = page.concat([1]);
        for (let i = chain.length - 1; i >= 0; i--) {
          const cs = getComputedStyle(chain[i]); let c = parse(cs.backgroundColor);
          if ((!c || c[3] === 0) && cs.backgroundImage && cs.backgroundImage !== 'none') c = parse(cs.backgroundImage);
          if (c && c[3] > 0) bg = over(c, bg);
        }
        return bg;
      }
      const sel = ['.vd-hero-left h1', '.vd-hero-left p', '.vd-hero-store', '.vd-banner strong', '.vd-banner .vd-card-link', '.vd-stat-val', '.vd-stat-label', '.vd-stat-sub', '.vd-card-title', '.vd-table th', '.sidebar-store-name'];
      return sel.map(s => { const el = document.querySelector(s); return { s, fg: parse(getComputedStyle(el).color), bg: bgOf(el) }; });
    }, page);
    const L = a => lum(a.slice(0, 3));
    res.forEach(r => { const fg = r.fg[3] < 1 ? [0, 1, 2].map(i => Math.round(r.fg[i] * r.fg[3] + r.bg[i] * (1 - r.fg[3]))) : r.fg; const a = L(fg), c = L(r.bg), ratio = (Math.max(a, c) + .05) / (Math.min(a, c) + .05); t(ratio >= 4.5, theme + ' contrast ' + r.s + ' = ' + ratio.toFixed(1) + ' fg=' + fg + ' bg=' + r.bg); });
    const one = await pg.$eval('#rev', e => ({ h: e.getBoundingClientRect().height, lh: parseFloat(getComputedStyle(e).fontSize) * 1.3, fits: e.scrollWidth <= e.parentElement.clientWidth }));
    t(one.h < one.lh * 1.6, theme + ': "Br 180,000" stays on one line (height ' + Math.round(one.h) + ')');
    if (shots) await pg.screenshot({ path: shots + '/vendor-' + theme + (old ? '-old' : '') + '.png' });
  }
  await b.close();
  console.log('passed ' + P + ', failed ' + F); process.exit(F ? 1 : 0);
})();
