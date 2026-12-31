// Run: node tests/n1bSetup.test.js (needs `npm ci`). Firebase file only when set, the new version, the alert error codes.
const fs = require('fs'); const path = require('path');
const { load, checker, root } = require('./helpers/loadTs');
const t = checker();
const read = (p) => fs.readFileSync(path.join(root, p), 'utf8');
const config = () => { delete require.cache[require.resolve(path.join(root, 'app.config.js'))]; return require(path.join(root, 'app.config.js')).expo; };

delete process.env.GOOGLE_SERVICES_JSON;
t.ok('no Firebase file set: nothing is added', !('googleServicesFile' in config().android));
process.env.GOOGLE_SERVICES_JSON = '/tmp/pretend/google-services.json';
t.ok('set: the build uses that file', config().android.googleServicesFile === '/tmp/pretend/google-services.json');
delete process.env.GOOGLE_SERVICES_JSON;
const base = JSON.parse(read('app.base.json')).expo;
t.ok('new version for the one new APK, runtimeVersion stays 1', base.version === '1.8.0' && base.runtimeVersion === '1', base.version);
t.ok('the Firebase file is never committed', /google-services\.json/.test(read('.gitignore')) && !fs.existsSync(path.join(root, 'google-services.json')));
const wf = read('../.github/workflows/build-android-apk.yml');
t.ok('the GitHub APK build takes the Firebase file from the secret', /secrets\.GOOGLE_SERVICES_JSON/.test(wf) && /GOOGLE_SERVICES_JSON=\$RUNNER_TEMP/.test(wf));


const E = load('src/notifications/pushError.ts');
t.ok('missing Firebase file', E.pushErrorCode('token', new Error('Default FirebaseApp is not initialized in this process')) === 'no_firebase');
t.ok('no network', E.pushErrorCode('token', new TypeError('Network request failed')) === 'network');
t.ok('Expo has no FCM key', E.pushErrorCode('token', new Error('Unable to retrieve the FCM server key for the recipient\'s app. InvalidCredentials')) === 'fcm_key');
t.ok('not allowed, channel, save', E.pushErrorCode('permission') === 'not_allowed' && E.pushErrorCode('channel', new Error('x')) === 'channel' && E.pushErrorCode('save', new Error('x')) === 'save');
t.ok('anything else gives a short code and none of the error text', E.pushErrorCode('token', new Error('secret ExponentPushToken[abc] 0911000000')) === 'token_other');
t.ok('the note carries no user id and only the code', /uid: 0/.test(read('src/notifications/pushReport.ts')));
t.end();
