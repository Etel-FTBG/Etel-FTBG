// Run: node tests/adminOpen.test.js (needs `npm ci`). ETEL Admin opens with a fingerprint instead of a password (owner's choice, 1 Jan 2027).
const ts = require('typescript'); const fs = require('fs'); const path = require('path'); const Module = require('module');
const root = path.join(__dirname, '..'); const rd = (f) => { try { return fs.readFileSync(path.join(root, f), 'utf8'); } catch { return ''; } };
let pass = 0; const fails = []; const t = (n, c, x) => { if (c) pass++; else fails.push(n + (x ? ' -> ' + x : '')); };
function load(rel) {
  const src = rd(rel); if (!src) return {};
  const js = ts.transpileModule(src, { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2019 } }).outputText;
  const m = new Module(rel); m.paths = Module._nodeModulePaths(__dirname); m.require = () => ({}); m._compile(js, path.join(root, rel)); return m.exports;
}
const A = load('src/hub/adminOpen.ts');
const open = A.prepareAdmin || (async () => ({})); const seed = A.seedJs || (() => '');
const deps = (o) => ({ canLock: async () => true, unlock: async () => true, session: async () => ({ token: 'ADM', user: { id: 1, role: 'admin' } }), site: 'https://x/delivery', now: () => 42, ...o });
(async () => {
  let calls = 0;
  const ok = await open(deps({}));
  t('fingerprint then a fresh sign-in and the "Which admin?" way in', ok.url === 'https://x/delivery/admin-login.html?which=1&source=app&s=42' && ok.seed.token === 'ADM', JSON.stringify(ok));
  const none = await open(deps({ canLock: async () => false, session: async () => { calls++; return {}; } }));
  t('a phone with no screen lock: the page asks for the password as before', none.seed === null && none.url === undefined && calls === 0);
  const cancel = await open(deps({ unlock: async () => false, session: async () => { calls++; return {}; } }));
  t('cancelled fingerprint: no sign-in is asked for', cancel.seed === null && calls === 0);
  const off = await open(deps({ session: async () => { throw new Error('offline'); } }));
  t('server says no or no internet: the page asks for the password', off.seed === null);
  // the script that puts the sign-in into the Admin page's own storage, once
  const data = {}; const ls = { getItem: (k) => (k in data ? data[k] : null), setItem: (k, v) => { data[k] = String(v); }, removeItem: (k) => { delete data[k]; } };
  const run = (code) => new Function('localStorage', code)(ls);
  run(seed(ok.seed));
  t('the Admin page gets it under its own names only', data.etel_token__admin === 'ADM' && /"role":"admin"/.test(data.etel_user__admin) && !('etel_token' in data));
  delete data.etel_token__admin; run(seed(ok.seed));
  t('signing out on the page is not undone by the next page', !('etel_token__admin' in data));
  t('nothing to add when there is no sign-in', seed(null) === '');
  t('the screen uses it', /prepareAdmin\(/.test(rd('src/screens/WebAppScreen.tsx')));
  t('the page gets the script after the app sign-in script', /sessionJs\(getSession\(\)\)[^\n]*seedJs\(/.test(rd('src/components/WebHost.tsx')));
  if (fails.length) { console.log(fails.length + ' FAILED (' + pass + ' passed):\n- ' + fails.join('\n- ')); process.exit(1); }
  console.log('adminOpen: ' + pass + ' checks passed');
})();
