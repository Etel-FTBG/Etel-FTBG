"""G3 (forgot password, small cleanup): delivery/login.html, 20 Dec 2026. ASCII only.
Dagi chose: the reset stays on the EtelID reset page. So the old LOCAL reset screen inside login.html (3 steps on Delivery's own
reset_request / reset_verify / reset_password) is dead code and goes. Guards: it is gone from the page and the scripts, the
"Forgot password?" link still opens the EtelID reset page, the SERVER actions are untouched, and the sign-in logic did not change."""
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


html, core, legacy, init = read('login.html'), read('js/signin-core.js'), read('js/signin-legacy.js'), read('js/signin-init.js')

# --- the dead local reset screen is gone
for needle in ['fv-forgot', 'frst-', 'doForgotStep', 'falert-forgot', 'showForgot']:
    for name, txt in (('login.html', html), ('js/signin-core.js', core), ('js/signin-legacy.js', legacy), ('js/signin-init.js', init)):
        if needle in txt:
            bad.append('%s still has the dead local reset screen (%s)' % (name, needle))
for needle in ['reset_request', 'reset_verify', 'reset_password']:
    if needle in legacy or needle in core:
        bad.append('js/signin-*.js still calls the local %s action' % needle)

# --- the link to the EtelID reset page stays (same address, safe new tab)
m = re.search(r'<a class="del-forgot-link"[^>]*>', html)
if not m:
    bad.append('login.html: the "Forgot password?" link is missing')
else:
    tag = m.group(0)
    if 'href="/EtelId/reset-password/"' not in tag:
        bad.append('login.html: "Forgot password?" must open /EtelId/reset-password/')
    if 'rel="noopener"' not in tag or 'data-i18n="forgot_password"' not in tag:
        bad.append('login.html: the link keeps rel="noopener" and its translation key')

# --- the SERVER actions are NOT touched (other apps and tests use them)
srv = read('api/boot.php') + read('api/controllers/AuthController.php')
for act in ["'reset_request'", "'reset_verify'", "'reset_password'"]:
    if act not in srv:
        bad.append('server action %s must stay (G3 only removes the page code)' % act)

# --- the page and the scripts still do their other jobs
for needle in ['function switchMode', 'function clearAlert', 'function showAlert', 'function doEtelIdLogin', 'function _activeAlertId']:
    if needle not in core:
        bad.append('js/signin-core.js lost ' + needle)
for needle in ['async function doLogin', 'async function doRegister']:
    if needle not in legacy:
        bad.append('js/signin-legacy.js lost ' + needle)
for needle in ["'etelid_login'", "identifier: ident.replace(/\\s/g,'')", "Etel2FA.ask", "totp_code", "Auth.save(res.data)", "if (r === 'admin') r = 'customer';"]:
    if needle not in core:
        bad.append('js/signin-core.js lost sign-in logic: ' + needle)
for f in ['login.html', 'js/signin-core.js', 'js/signin-legacy.js']:
    p = os.path.join(D, f)
    if os.path.exists(p) and os.path.getsize(p) > 30 * 1024:
        bad.append('%s is over about 30KB' % f)

# --- cache numbers
m = re.search(r"CACHE_NAME\s*=\s*'etel-v(\d+)'", read('sw.js'))
if not m or int(m.group(1)) < 431:
    bad.append('delivery/sw.js CACHE_NAME must be etel-v431 or higher')
for f, n in [('signin-core.js', 4), ('signin-legacy.js', 2)]:
    mm = re.search(r'js/%s\?v=(\d+)' % re.escape(f), html)
    if not mm or int(mm.group(1)) < n:
        bad.append('login.html: %s needs ?v=%d or higher' % (f, n))

if bad:
    print('FAIL check_signin_g3:')
    for b in bad:
        print(' -', b)
    raise SystemExit(1)
print('ok check_signin_g3')
