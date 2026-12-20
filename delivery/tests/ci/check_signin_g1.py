"""G1 (sign-in card, screens L1-L3): delivery/login.html, 20 Dec 2026. ASCII only.
Guards: the new card structure (navy top, one gold word, +251 field, ONE gold Sign in, trust row), files under about 30KB,
dark mode that follows the phone (no moon button), and that the SIGN-IN LOGIC did not change (same API actions and fields, the
?role= / ?redirect= handling with its open-redirect whitelist, the manifest switch at the top of the page, ETEL_I18N)."""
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


html = read('login.html')
core = read('js/signin-core.js')
i18n = read('js/signin-i18n.js')
init = read('js/signin-init.js')
theme = read('js/signin-theme.js')
css = read('css/signin.css')

# --- file sizes (about 30KB)
for rel in ['login.html', 'css/signin.css', 'js/signin-core.js', 'js/signin-i18n.js', 'js/signin-init.js', 'js/signin-legacy.js', 'js/signin-theme.js', 'js/signin-field.js']:
    p = os.path.join(D, rel)
    if os.path.exists(p) and os.path.getsize(p) > 30 * 1024:
        bad.append('%s is %d bytes, keep it under about 30KB' % (rel, os.path.getsize(p)))

# --- structure of the new card
for needle, why in [
    ('class="si-top"', 'the navy top (logo, language, title)'),
    ('id="del-card-title"', 'the title element the script fills'),
    ('id="si-prefix"', 'the +251 and flag chip inside the phone field'),
    ('id="si-secure"', 'the trust row (Secure EtelID, Help)'),
    ('id="del-help-link"', 'the Help link in the trust row'),
    ('id="del-etelid-btn"', 'the ONE main button (same id as before)'),
    ('id="inp-phone"', 'the phone / EtelID field (same id as before)'),
    ('id="inp-pw"', 'the password field (same id as before)'),
    ('data-i18n="signin_btn"', 'the main button text key'),
    ('js/signin-theme.js', 'dark mode that follows the phone'),
    ('js/signin-field.js', 'the +251 chip rules'),
]:
    if needle not in html:
        bad.append('login.html lacks %s: %s' % (needle, why))
if 'del-hero-box' in html:
    bad.append('login.html still has the old "Recommended" box (del-hero-box): there is ONE sign-in button now')
if re.search(r'Sign in with EtelID', html):
    bad.append('login.html still says "Sign in with EtelID" on the button (it says "Sign in")')
if len(re.findall(r'class="del-auth-etelid"', html)) != 1:
    bad.append('login.html must have exactly ONE main (gold) button')
if 'dark-toggle' in html or 'ETEL_NO_THEME_FAB' not in html:
    bad.append('login.html: no moon button (ETEL_NO_THEME_FAB must stay)')
if 'si-gold' not in core:
    bad.append('js/signin-core.js: the title needs the one gold word (si-gold)')
if not re.search(r"signin_btn:\s*'Sign in'", i18n) or "signin_btn: 'ግባ'" not in i18n:
    bad.append('js/signin-i18n.js: signin_btn in English (Sign in) and Amharic')

# --- the main button text after a failed try goes back to "Sign in", never to the old label
if 'Sign in with EtelID</span>' in core:
    bad.append('js/signin-core.js: the button is reset to the old label "Sign in with EtelID"')

# --- theme file
if 'prefers-color-scheme' not in theme or 'dark-theme' not in theme:
    bad.append('js/signin-theme.js must follow prefers-color-scheme and set body.dark-theme')
if "getItem('theme')" not in theme:
    bad.append('js/signin-theme.js must still honour a saved theme choice')

# --- the sign-in logic did not change
for needle in ["'etelid_login'", "'admin_etelid_login'", "identifier: ident.replace(/\\s/g,'')", "password: pw", "role: _role", "app: _forceRideRedirect ? 'ride' : _role",
               "eidBody.app = 'auto'", "limited to the Ride system", "Etel2FA.ask", "totp_code", "Auth.save(res.data)", "function autoTarget", "function setRole", "function syncManifestForRole",
               "var allowed = ['ride/', 'customer.html', 'courier/', 'driver/', 'servicegiver.html', 'admin.html']",
               "if (r === 'admin') r = 'customer';", "function safeRedirectTarget"]:
    if needle not in core:
        bad.append('js/signin-core.js lost sign-in logic: ' + needle)
for needle in ["manifest-driver.json", "manifest-ride.json", "manifest-courier.json", "manifest-service.json", "manifest-admin.json", "manifest.php"]:
    if needle not in html:
        bad.append('login.html lost the manifest/icon switch: ' + needle)
if 'ETEL_I18N.register' not in i18n or 'ETEL_I18N.init()' not in i18n:
    bad.append('js/signin-i18n.js lost ETEL_I18N.register / init')
for needle in ["params.get('role')", "setRole(params.get('role'))", "switchMode('register')"]:
    if needle not in init:
        bad.append('js/signin-init.js lost: ' + needle)
for act in ["'login'", "'register'"]:   # G3: the dead local reset code was removed (the reset stays on the EtelID page)
    if act not in read('js/signin-legacy.js'):
        bad.append('js/signin-legacy.js lost the (inert) action ' + act)

# --- look
for needle in ['.si-top', '.si-gold', '#si-prefix', '#si-secure', '@media (prefers-color-scheme', ]:
    if needle not in css and needle != '@media (prefers-color-scheme':
        bad.append('css/signin.css lacks ' + needle)
if re.search(r'gradient\s*\(', css) or re.search(r'font-size\s*:\s*(?:[0-9]|1[0-2])(?:\.\d+)?px', css):
    bad.append('css/signin.css: gradient or text under 13px')

# --- cache numbers
m = re.search(r"CACHE_NAME\s*=\s*'etel-v(\d+)'", read('sw.js'))
if not m or int(m.group(1)) < 427:
    bad.append('delivery/sw.js CACHE_NAME must be etel-v427 or higher')
for f in ['signin.css', 'signin-core.js', 'signin-theme.js', 'signin-field.js', 'signin-init.js', 'signin-i18n.js']:
    if not re.search(r'(?:css|js)/%s\?v=\d+' % re.escape(f), html):
        bad.append('login.html: %s needs a ?v=N' % f)

if bad:
    print('FAIL check_signin_g1:')
    for b in bad:
        print(' -', b)
    raise SystemExit(1)
print('ok check_signin_g1')
