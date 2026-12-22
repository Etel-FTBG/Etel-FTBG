"""G4 (Which app? L6): delivery/login.html + js/signin-apps.js + api/lib/user_apps.php, 20 Dec 2026. ASCII only in PHP.
Guards: the screen exists and is wired AFTER a successful sign-in only (no change to the sign-in call), it is asked only when the server
says so, the page it opens comes from a fixed list, Remember my choice is stored per account, the server list is read-only and additive."""
import os
import re

ROOT = __file__.rsplit('/delivery/tests/', 1)[0]
D = os.path.join(ROOT, 'delivery')
bad = []


def read(rel):
    p = os.path.join(D, rel)
    if not os.path.exists(p):
        bad.append('missing file: delivery/' + rel)
        return ''
    return open(p, encoding='utf-8', errors='replace').read()


def need(txt, needle, why):
    if needle not in txt:
        bad.append(why)


html, core, apps, css, i18n = read('login.html'), read('js/signin-core.js'), read('js/signin-apps.js'), read('css/signin.css'), read('js/signin-i18n.js')
lib, auth = read('api/lib/user_apps.php'), read('api/controllers/AuthController.php')

need(html, 'id="fv-apps"', 'login.html: the Which app view is missing')
need(html, 'id="si-remember"', 'login.html: Remember my choice is missing')
need(html, 'js/signin-apps.js', 'login.html: signin-apps.js is not loaded')
need(html, 'data-i18n="remember_choice"', 'login.html: Remember my choice is not translatable')
need(core, 'siAskApp(res.data, u)', 'signin-core.js: the Which app screen is not called after sign-in')
need(core, '!safeRedirectTarget()', 'signin-core.js: a ?redirect= sign-in must not be asked')
need(core, '_autoRole &&', 'signin-core.js: only the automatic sign-in may ask')
i = core.find('siAskApp(res.data, u)')
j = core.find('Auth.save(res.data)')
if i < 0 or j < 0 or i < j:
    bad.append('signin-core.js: the question must come AFTER Auth.save (a successful sign-in)')
need(core, "api(action, eidBody)", 'signin-core.js: the sign-in call changed')

need(apps, 'SI_APP_PAGES', 'signin-apps.js: no fixed list of pages')
need(apps, 'if (!SI_APP_PAGES[url]) return;', 'signin-apps.js: the page to open is not checked against the fixed list')
need(apps, 'data.ask_app', 'signin-apps.js: must ask only when the server says so')
need(apps, 'etel_app_choice', 'signin-apps.js: the choice is not remembered')
need(apps, 'String(c.uid) === String(uid)', 'signin-apps.js: the remembered choice must belong to this account')
need(apps, 'choose=1', 'signin-apps.js: no way to be asked again')
for bad_word in ('innerHTML', 'eval(', 'document.write'):
    if bad_word in apps:
        bad.append('signin-apps.js must not use ' + bad_word)
for m in re.finditer(r'font-size:(\d+)px', css[css.find('G4: Which app'):]):
    if int(m.group(1)) < 13:
        bad.append('signin.css: G4 text under 13px')

need(lib, 'function etel_user_apps', 'user_apps.php: the function is missing')
need(lib, "'admin'", 'user_apps.php: staff must be left out')
for w in ('INSERT', 'UPDATE', 'DELETE', 'ALTER', 'CREATE TABLE'):
    if w in lib.replace('UPDATE nothing', ''):
        bad.append('user_apps.php must be read only: found ' + w)
if any(ord(c) > 127 for c in lib):
    bad.append('user_apps.php: ASCII only')
need(auth, "etel_user_apps($pdo, $u)", 'AuthController: etelid_login does not return the app list')
need(auth, "'ask_app'", 'AuthController: ask_app is missing')

for key in ('remember_choice', 'apps_sub', 'apps_open', 'app_wait'):
    if i18n.count(key + ':') < 2:
        bad.append('signin-i18n.js: ' + key + ' must be in English and Amharic')

m = re.search(r"CACHE_NAME\s*=\s*'etel-v(\d+)'", read('sw.js'))
if not m or int(m.group(1)) < 442:
    bad.append('sw.js: CACHE_NAME must be etel-v442 or higher')
for name, low in (('css/signin.css', 5), ('js/signin-core.js', 5), ('js/signin-apps.js', 1), ('js/signin-i18n.js', 4)):
    mv = re.search(re.escape(name) + r'\?v=(\d+)', html)
    if not mv or int(mv.group(1)) < low:
        bad.append('login.html: bump %s to v%d or higher' % (name, low))

if bad:
    print('FAIL: %d problem(s)' % len(bad))
    for b in bad:
        print('  - ' + b)
    raise SystemExit(1)
print('OK: G4 Which app is wired')
