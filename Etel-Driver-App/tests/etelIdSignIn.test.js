// Run: node tests/etelIdSignIn.test.js (needs `npm ci`). The Etel-ID tile signs in by itself, and app sign-out ends the Etel-ID page too.
const ts = require('typescript'); const fs = require('fs'); const path = require('path'); const Module = require('module');
const root = path.join(__dirname, '..'); const rd = (f) => (fs.existsSync(path.join(root, f)) ? fs.readFileSync(path.join(root, f), 'utf8') : '');
let pass = 0; const fails = []; const t = (n, c, x) => { if (c) pass++; else fails.push(n + (x ? ' -> ' + x : '')); };
function load(rel, stubs = {}) {
  if (!rd(rel)) return {};
  const js = ts.transpileModule(rd(rel), { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2019 } }).outputText;
  const m = new Module(rel); m.paths = Module._nodeModulePaths(__dirname); const req = m.require.bind(m);
  m.require = (id) => (id in stubs ? stubs[id] : req(id)); m._compile(js, path.join(root, rel)); return m.exports;
}
const S = load('src/hub/etelIdSignIn.ts');
const API = 'https://ethelmarket.com/EtelId/wp-json/etelid/v1/app';
const CODE = 'a'.repeat(64);
(async () => {
  const calls = []; let answer = { ok: true, code: CODE }; let down = false;
  const f = async (url, init = {}) => { calls.push({ url, init }); if (down) throw new Error('no net'); return { ok: true, json: async () => answer }; };
  const open = S.etelIdSource || (async () => undefined);
  const src = await open('tok', f);
  t('asks for a one-time code with the app\'s own EtelID session, over https, in the body', calls[0] && calls[0].url === API + '/start' && calls[0].init.method === 'POST' && JSON.parse(calls[0].init.body).token === 'tok' && !calls[0].url.includes('tok'));
  t('the page opens the code by POST: nothing secret in the address', src && src.uri === API + '/open' && src.method === 'POST' && src.body === 'code=' + CODE, JSON.stringify(src));
  t('no session key: the normal page', (await open(null, f)) === null && calls.length === 1);
  answer = { code: 'bad_session', message: 'no' }; t('server says no: the normal page', (await open('tok', f)) === null);
  answer = { ok: true, code: '<script>' }; t('a strange code is not used', (await open('tok', f)) === null);
  const ID = 'https://id.etel.et/wp-json/etelid/v1/app/open';
  answer = { ok: true, code: CODE, open: ID }; const s2 = await open('tok', f);
  t('the server says where to open the code (id.etel.et is the official address)', s2 && s2.uri === ID, s2 && s2.uri);
  answer = { ok: true, code: CODE, open: 'https://evil.example/open' }; const s3 = await open('tok', f);
  t('never an address outside ETEL', s3 && s3.uri === API + '/open', s3 && s3.uri);
  down = true; t('no network: the normal page, no crash', (await open('tok', f)) === null);

  const end = S.endEtelId || (async () => {});
  down = false; calls.length = 0; await end('tok', f);
  t('sign-out ends the app session on EtelID', calls[0] && calls[0].url === API + '/end' && JSON.parse(calls[0].init.body).token === 'tok');
  t('and signs the Etel-ID page out (works before the server upload too)', calls[1] && calls[1].url === 'https://ethelmarket.com/EtelId/logout/' && calls[1].init.credentials === 'include');
  t('and the page on id.etel.et too: its cookie is separate', calls[2] && calls[2].url === 'https://id.etel.et/logout/' && calls[2].init.credentials === 'include');
  calls.length = 0; down = true; await end(null, f);
  t('never stops the sign-out', calls.length === 2);

  const sess = rd('src/hub/session.ts'); const host = rd('src/components/WebHost.tsx');
  t('hub sign-out calls it before it forgets the session', sess.indexOf('endEtelId(') > 0 && sess.indexOf('endEtelId(') < sess.indexOf('current = null;\n  emit'));
  t('only the Etel-ID front page is signed in this way, not Privacy or Forgot password', /appKey === 'id' && !url/.test(host) && /etelIdSource\(getSession\(\)\?\.ssoToken/.test(host));
  t('the Etel-ID site still does not get the Delivery sign-in of the app', /syncPrefs: false \}\), \/\//.test(rd('src/hub/apps.ts')));
  if (fails.length) { console.log(fails.length + ' FAILED (' + pass + ' passed):\n- ' + fails.join('\n- ')); process.exit(1); }
  console.log('etelIdSignIn: ' + pass + ' checks passed');
})();
