// Run: node tests/playBuild.test.js (needs `npm ci`). The Google Play build (profile "production") must not update itself: Play forbids it.
// It has no permission to install apps and never asks our server for a new APK. The APK from our website works as before.
const ts = require('typescript'); const fs = require('fs'); const path = require('path'); const Module = require('module');
const root = path.join(__dirname, '..'); const rd = (f) => fs.readFileSync(path.join(root, f), 'utf8');
let pass = 0; const fails = []; const t = (n, c, x) => { if (c) pass++; else fails.push(n + (x ? ' -> ' + x : '')); };
const INSTALL = 'android.permission.REQUEST_INSTALL_PACKAGES';
function config(profile) {
  if (profile) process.env.EAS_BUILD_PROFILE = profile; else delete process.env.EAS_BUILD_PROFILE;
  delete require.cache[require.resolve('../app.config.js')];
  return require('../app.config.js').expo;
}
t('Play build: the install permission is removed', config('production').android.blockedPermissions.includes(INSTALL));
t('the website APK keeps it', !config('preview').android.blockedPermissions.includes(INSTALL));
t('the other blocked permissions stay', config('production').android.blockedPermissions.includes('android.permission.RECORD_AUDIO'));
t('nothing else differs between the two', JSON.stringify({ ...config('production'), android: 0 }) === JSON.stringify({ ...config('preview'), android: 0 }));

async function run(channel) {
  const js = ts.transpileModule(rd('src/updates/appUpdate.ts'), { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2019 } }).outputText;
  const m = new Module('u'); m.paths = Module._nodeModulePaths(__dirname); const req = m.require.bind(m);
  const stubs = { react: {}, 'react-native': { AppState: { addEventListener: () => ({ remove() {} }) } }, 'expo-updates': { channel }, '../hub/apps': { SITE_ORIGIN: 'https://x.test/delivery' },
    '../../modules/etel-installer': { installerSupported: true, installedVersionCode: () => 1, installedVersionName: () => '1', onDownloadProgress: () => ({ remove() {} }) } };
  m.require = (id) => (id in stubs ? stubs[id] : req(id)); m._compile(js, path.join(root, 'src/updates/appUpdate.ts'));
  const asked = []; global.fetch = async (u) => { asked.push(u); return { ok: false, json: async () => ({}) }; };
  await m.exports.checkAppUpdate(true); return asked;
}
(async () => {
  t('Play build never asks for a new APK', (await run('production')).length === 0);
  t('the website APK still does', (await run('preview')).some((u) => u.includes('/app/version.json')));
  t('an old build without a channel still does', (await run(null)).length === 1);
  if (fails.length) { console.log(fails.length + ' FAILED (' + pass + ' passed):\n- ' + fails.join('\n- ')); process.exit(1); }
  console.log('playBuild: ' + pass + ' checks passed');
})();
