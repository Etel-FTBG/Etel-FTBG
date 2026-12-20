"""G2 (sign-in problems said clearly, screen L5): delivery/login.html, 20 Dec 2026. ASCII only.
Guards: a red line under the password field (wrong password with tries left, wait time), a calm "No internet" note, the small server
helper that sends tries_left (no limit changed), the texts in English and Amharic, files under about 30KB, and that the SIGN-IN LOGIC
did not change (same actions, same fields, same redirect list)."""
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


html, core, i18n, css = read('login.html'), read('js/signin-core.js'), read('js/signin-i18n.js'), read('css/signin.css')
lib, ctl = read('api/lib/login_tries.php'), read('api/controllers/AuthController.php')
prob = read('js/signin-problems.js')

for rel in ['login.html', 'css/signin.css', 'js/signin-core.js', 'js/signin-i18n.js', 'js/signin-problems.js', 'api/lib/login_tries.php']:
    p = os.path.join(D, rel)
    if os.path.exists(p) and os.path.getsize(p) > 30 * 1024:
        bad.append('%s is %d bytes, keep it under about 30KB' % (rel, os.path.getsize(p)))

# --- page structure
for needle, why in [('id="si-pw-err"', 'the red line under the password field'), ('role="alert"', 'screen readers hear the problem'),
                    ('js/signin-problems.js', 'the problem texts and rules')]:
    if needle not in html:
        bad.append('login.html lacks %s: %s' % (needle, why))
m = re.search(r'src="js/signin-problems\.js\?v=\d+"', html)
if not m:
    bad.append('login.html: signin-problems.js needs a ?v=N')
if not re.search(r'css/signin\.css\?v=([3-9]|\d\d)', html):
    bad.append('login.html: signin.css needs ?v=3 or higher')

# --- the rules
for needle in ['function siShowProblem', 'tries_left', 'wait_minutes', 'Cannot reach server', 'navigator.onLine', 'si-err']:
    if needle not in prob:
        bad.append('js/signin-problems.js lacks ' + needle)
if 'siShowProblem(' not in core:
    bad.append('js/signin-core.js: doEtelIdLogin must show problems through siShowProblem')
if 'Server connection error. Please try again.' in core and 'siShowProblem' not in core:
    bad.append('js/signin-core.js: the connection error is still the old plain line')
for key in ['err_bad_login', 'tries_left_n', 'tries_left_one', 'locked_wait', 'no_internet_title', 'no_internet_body', 'try_again', 'server_busy']:
    en = re.search(r"\b%s:\s*'[^']+'" % key, i18n)
    n_am = len(re.findall(r"\b%s:\s*'[^']*[\u1200-\u137f][^']*'" % key, i18n))
    if not en:
        bad.append('js/signin-i18n.js: %s in English' % key)
    if n_am < 1:
        bad.append('js/signin-i18n.js: %s in Amharic' % key)

# --- the look
for needle in ['.si-errt', '.si-err', '.del-falert.warn']:
    if needle not in css:
        bad.append('css/signin.css lacks ' + needle)
if re.search(r'gradient\s*\(', css) or re.search(r'font-size\s*:\s*(?:[0-9]|1[0-2])(?:\.\d+)?px', css):
    bad.append('css/signin.css: gradient or text under 13px')

# --- the server helper: only an extra number in the answer, the limits are not touched
for needle in ['function etel_login_tries_info', "'tries_left'", "'wait_minutes'", 'login_attempts']:
    if needle not in lib:
        bad.append('api/lib/login_tries.php lacks ' + needle)
if "login_tries.php" not in ctl or 'etel_login_tries_info(' not in ctl:
    bad.append('AuthController.php: etelid_login must send tries_left through api/lib/login_tries.php')
boot = read('api/boot.php')
if 'function rate_limit_check($pdo, $identifier, $max_attempts = 5, $window_seconds = 600, $lockout_seconds = 900)' not in boot:
    bad.append('api/boot.php: the sign-in limits (5 tries, 10 minutes, 15 minutes wait) must not change in G2')
if re.search(r'[^\x00-\x7f]', lib):
    bad.append('api/lib/login_tries.php must be ASCII only')

# --- the sign-in logic did not change
for needle in ["'etelid_login'", "'admin_etelid_login'", "identifier: ident.replace(/\\s/g,'')", "password: pw", "role: _role", "app: _forceRideRedirect ? 'ride' : _role",
               "eidBody.app = 'auto'", "limited to the Ride system", "Etel2FA.ask", "totp_code", "Auth.save(res.data)",
               "var allowed = ['ride/', 'customer.html', 'courier/', 'driver/', 'servicegiver.html', 'admin.html']", "if (r === 'admin') r = 'customer';"]:
    if needle not in core:
        bad.append('js/signin-core.js lost sign-in logic: ' + needle)

# --- cache number
m = re.search(r"CACHE_NAME\s*=\s*'etel-v(\d+)'", read('sw.js'))
if not m or int(m.group(1)) < 429:
    bad.append('delivery/sw.js CACHE_NAME must be etel-v429 or higher')

if bad:
    print('FAIL check_signin_g2:')
    for b in bad:
        print(' -', b)
    raise SystemExit(1)
print('ok check_signin_g2')
