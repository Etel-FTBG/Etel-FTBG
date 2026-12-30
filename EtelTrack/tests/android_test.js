// What the Android app (TWA) needs from the website. Run:  node EtelTrack/tests/android_test.js
const { spawn } = require('child_process');
const fs = require('fs'), path = require('path');
const root = path.join(__dirname, '..');
let fails = 0, passes = 0;
function check(n, c, x) { if (c) { passes++; console.log('  ok   ' + n); } else { fails++; console.log('  FAIL ' + n + (x !== undefined ? ' -> ' + JSON.stringify(x).slice(0, 300) : '')); } }
const sleep = (ms) => new Promise(r => setTimeout(r, ms));
const read = (f) => { try { return JSON.parse(fs.readFileSync(f, 'utf8')); } catch (e) { return null; } };

(async () => {
  const links = read(path.join(root, '.well-known', 'assetlinks.json'));
  const others = read(path.join(root, '..', '.well-known', 'assetlinks.json'));
  const t = links && links[0] && links[0].target;
  check('the link file names the app com.etel.track', links && links.length === 1 && links[0].relation[0] === 'delegate_permission/common.handle_all_urls' && t.namespace === 'android_app' && t.package_name === 'com.etel.track', links);
  check('signed with the same key as the other Etel apps', !!t && !!others && t.sha256_cert_fingerprints[0] === others[0].target.sha256_cert_fingerprints[0], t);
  const m = read(path.join(root, 'manifest.webmanifest'));
  check('the manifest has a fixed id, a name, a start page and full screen', m.id === '/index.html' && m.short_name === 'Etel Track' && /index\.html/.test(m.start_url) && m.display === 'standalone', m);
  for (const [size, purpose] of [[192, 'any'], [512, 'any'], [512, 'maskable']]) {
    const i = m.icons.find(x => x.sizes === size + 'x' + size && x.purpose === purpose);
    const b = i && fs.readFileSync(path.join(root, i.src));
    check('icon ' + size + ' ' + purpose + ' is a real picture of that size', !!b && b.readUInt32BE(16) === size && b.readUInt32BE(20) === size);
  }
  const srv = spawn('php', ['-S', '127.0.0.1:8360', '-t', root], { stdio: 'ignore' });
  await sleep(700);
  try {
    const r = await fetch('http://127.0.0.1:8360/.well-known/assetlinks.json');
    check('the link file is served as JSON', r.status === 200 && /json/.test(r.headers.get('content-type') || ''), r.status);
  } catch (e) { check('the link file is served as JSON', false, e.message); }
  srv.kill();
  check('the server rules do not block the link file', !/<Files[^>]*(well-known|json)|RewriteRule.*well-known/i.test(fs.readFileSync(path.join(root, '.htaccess'), 'utf8')));
  console.log('\n' + passes + ' passed, ' + fails + ' failed');
  process.exit(fails ? 1 : 0);
})();
