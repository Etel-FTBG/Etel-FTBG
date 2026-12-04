// Gas About page shows the SAME contact details as the footer (admin settings), never the old placeholder.
// Uses the REAL EtelMadeya/assets/js/icons.js and driver-app-r8.js; index.php's hand-over line is rebuilt the same way with php.
//   node delivery/tests/ui_gas_about_contact.js     (needs playwright and php; not part of CI)
const { chromium } = require('playwright'); const fs = require('fs'); const path = require('path'); const { execSync } = require('child_process');
let pass = 0; const fails = []; const t = (n, c, x) => { if (c) pass++; else fails.push(n + (x ? ' -> ' + x : '')); };
const ROOT = path.join(__dirname, '..', '..'); const rd = (p) => fs.readFileSync(path.join(ROOT, p), 'utf8');
const ICONS = rd('EtelMadeya/assets/js/icons.js'); const APP = rd('EtelMadeya/assets/js/driver-app-r8.js');
// the exact hand-over line of index.php, run by php with chosen settings (including nasty characters)
const line = rd('EtelMadeya/index.php').split('\n').find(l => l.indexOf('window.MADEYA_SITE') >= 0).replace(/^\s*<script>|<\/script>\s*$/g, '');
const handOver = (SC) => execSync('php -r \'$SC=json_decode($argv[1],true); echo "<?php"; \' x; php -r \'$SC=json_decode($argv[1],true); ob_start(); eval("?>" . $argv[2]); echo ob_get_clean();\' \'' + JSON.stringify(SC).replace(/'/g, "'\\''") + '\' \'<script>' + line.replace(/'/g, "'\\''") + '</script>\'').toString().replace(/^<\?php/, '').replace(/<\/?script>/g, '');
const run = async (b, hand) => {
  const p = await (await b.newContext()).newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.setContent('<!doctype html><html><body><nav><a class="nav-link" data-page="about"></a></nav><div id="mainContent"></div></body></html>');
  if (hand) await p.addScriptTag({ content: hand });
  await p.addScriptTag({ content: ICONS.replace('const ICONS', 'window.ICONS') });
  await p.addScriptTag({ content: APP.replace(/^let currentLang/m, 'window.currentLang').replace('const SITE =', 'window.SITE =') + '\nwindow.navigate = navigate; window.escHtml = escHtml;' });
  await p.evaluate(() => navigate('about'));
  const txt = await p.evaluate(() => { const c = [...document.querySelectorAll('.card')].find(x => /Contact Us/.test(x.textContent)); return c ? c.textContent.replace(/\s+/g, ' ').trim() : ''; });
  const html = await p.evaluate(() => document.getElementById('mainContent').innerHTML);
  return { txt, html, errs };
};
(async () => {
  const b = await chromium.launch();
  let r = await run(b, handOver({ phone: '+251-911-22-33-44', email: 'gas@etel.et', address: 'Hawassa, Ethiopia' }));
  t('About shows the admin phone', r.txt.indexOf('+251-911-22-33-44') >= 0, r.txt);
  t('About shows the admin e-mail', r.txt.indexOf('gas@etel.et') >= 0, r.txt);
  t('About shows the admin address', r.txt.indexOf('Hawassa, Ethiopia') >= 0, r.txt);
  t('the old placeholder is gone', r.txt.indexOf('911-000-000') < 0 && r.txt.indexOf('etelmadeya.com') < 0, r.txt);
  r = await run(b, handOver({ phone: '1<img src=x onerror=alert(1)>', email: 'a"b@x.et', address: '</script><b>x</b>' }));
  t('hostile setting text is escaped, no tag made', r.html.indexOf('<img src=x') < 0 && r.html.indexOf('<b>x</b>') < 0, r.html.slice(0, 200));
  t('no page errors', r.errs.length === 0, r.errs.join('|'));
  r = await run(b, '');
  t('no hand-over: the config defaults show, not the placeholder', r.txt.indexOf('+251-467-34-64-41') >= 0 && r.txt.indexOf('911-000-000') < 0, r.txt);
  await b.close();
  console.log(pass + ' passed, ' + fails.length + ' failed'); fails.forEach(f => console.log(' FAIL ' + f)); process.exit(fails.length ? 1 : 0);
})();
