"""G5 (staff sign-in L7 + the 6-box code screen L4): delivery/admin-login.html, js/etel-2fa.js, js/admin-sso.js, 21 Dec 2026. ASCII only.
Guards: the staff page has the same look as every sign-in (si-login si-staff, navy top, Staff - Admin badge, ONE gold button), the five role buttons
and the side panel are gone, the sign-in logic did not change (admin_etelid_login, the plain login fallback, the two-step loop, the admin-only guard,
the landing comes from the account's real staff role), no self sign-up, and the two-step code is ONE 6-box screen (Etel2FA.ask unchanged for callers)."""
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


html, sso, tfa, css, login = read('admin-login.html'), read('js/admin-sso.js'), read('js/etel-2fa.js'), read('css/signin.css'), read('login.html')

# --- the page
if not re.search(r'<body[^>]*class="[^"]*\bsi-login\b[^"]*\bsi-staff\b', html):
    bad.append('admin-login.html: <body> needs class si-login si-staff')
for gone in ('del-staff-tab', 'staff-role-tabs', 'staff-landing-caption', 'setStaffPreview', 'STAFF_LANDING_PREVIEW', '_staffPreview', 'del-auth-left', 'del-auth-feats', 'del-auth-orb'):
    if gone in html or gone in sso:
        bad.append('the old staff look is still there: ' + gone)
need(html, 'si-badge', 'admin-login.html: the Staff - Admin badge is missing')
need(html, 'Staff &middot; Admin', 'admin-login.html: the badge must say Staff - Admin')
need(html, 'class="si-gold">sign-in', 'admin-login.html: the title must end with one gold word')
need(html, 'Ask the Super Admin to add you', 'admin-login.html: the no-account line is missing')
need(html, 'id="si-sso-slot"', 'admin-login.html: the EtelID button slot is missing')
need(html, 'class="si-or"', 'admin-login.html: the "or" line is missing')
need(html, 'Two-step sign-in for staff', 'admin-login.html: the two-step trust line is missing')
need(html, 'id="si-prefix"', 'admin-login.html: the +251 chip is missing')
if len(re.findall(r'class="del-auth-etelid"', html)) != 1:
    bad.append('admin-login.html: exactly ONE main (gold) button')
if re.search(r'register|Create (an )?(EtelID|account)|Sign up', html, re.I):
    bad.append('admin-login.html: no self sign-up on the staff page')
need(html, 'signin-theme.js', 'admin-login.html: the page must follow the phone (signin-theme.js)')
need(html, 'ETEL_NO_THEME_FAB', 'admin-login.html: no floating moon button')

# --- logic unchanged
need(html, "api('admin_etelid_login', loginBody)", 'admin-login.html: the sign-in call changed')
need(html, "role: 'admin'", 'admin-login.html: role admin is missing')
need(html, "api('login', plainBody)", 'admin-login.html: the plain phone + password fallback is gone')
need(html, 'No EtelID account found', 'admin-login.html: the fallback condition is gone')
need(html, 'res.requires_2fa && window.Etel2FA', 'admin-login.html: the two-step loop is gone')
need(html, "u.role !== 'admin'", 'admin-login.html: the admin-only guard is gone')
need(html, "ident.replace(/\\s/g, '')", 'admin-login.html: the number must be sent without spaces')
need(html, 'EtelAdminChoose.next(u)', 'admin-login.html: where to go next must come from js/admin-choose.js')
ch = read('js/admin-choose.js')
need(ch, "dispatcher: 'rides', finance: 'pricing', 'traffic officer': 'rides', manager: 'dashboard'", 'admin-choose.js: the landing map is missing')
need(ch, "LANDING[r] || 'rides'", 'admin-choose.js: a full admin with no staff role keeps the old rides landing (Dagi, 22 Dec 2026)')
need(sso, 'EtelAdminChoose.next(u)', 'admin-sso.js: must use the same where-next rule as the password sign-in')
need(sso, "createElementNS", 'admin-sso.js: the button icon is made without innerHTML')
need(sso, 'si-sso-slot', 'admin-sso.js: the button must go into the slot')

# --- the 6-box code screen
need(tfa, 'window.Etel2FA = { ask: ask }', 'etel-2fa.js: Etel2FA.ask must stay')
need(tfa, 'one-time-code', 'etel-2fa.js: the first box must take the phone autofill')
need(tfa, 'i < 6', 'etel-2fa.js: six boxes')
need(tfa, 'etel-2fa-code', 'etel-2fa.js: the backup code field keeps its id')
need(tfa, 'Use a backup code instead', 'etel-2fa.js: the backup code way is missing')
need(tfa, 'getData("text")', 'etel-2fa.js: paste must fill the boxes')
need(tfa, 'Backspace', 'etel-2fa.js: Backspace must go back')
need(tfa, '#F6C22B', 'etel-2fa.js: the gold button')
need(tfa, '#061230', 'etel-2fa.js: the navy top')
for w in ('gradient', 'innerHTML = el', 'eval(', 'document.write'):
    if w in tfa.replace('el.innerHTML =', 'EL_HTML'):
        bad.append('etel-2fa.js must not use ' + w)
if 'linear-gradient' in tfa:
    bad.append('etel-2fa.js: no gradient')
for m in re.finditer(r'font:\d+ (\d+(?:\.\d+)?)px', tfa):
    if float(m.group(1)) < 13:
        bad.append('etel-2fa.js: text under 13px')
for m in re.finditer(r'font:(?:\d{3} )?(\d+(?:\.\d+)?)px', tfa):
    if float(m.group(1)) < 13:
        bad.append('etel-2fa.js: text under 13px')

# --- css and versions
need(css, 'body.si-staff', 'signin.css: the staff rules are missing')
if 'gradient' in css[css.find('G5:'):].lower():
    bad.append('signin.css: no gradient in the G5 part')
for page, name in ((html, 'admin-login.html'), (login, 'login.html')):
    mv = re.search(r'js/etel-2fa\.js\?v=(\d+)', page)
    if not mv or int(mv.group(1)) < 2:
        bad.append(name + ': etel-2fa.js needs ?v=2 or higher')
mv = re.search(r'css/signin\.css\?v=(\d+)', html)
if not mv or int(mv.group(1)) < 6:
    bad.append('admin-login.html: signin.css needs ?v=6 or higher')
mv = re.search(r'js/admin-sso\.js\?v=(\d+)', html)
if not mv or int(mv.group(1)) < 3:
    bad.append('admin-login.html: admin-sso.js needs ?v=3 or higher')
m = re.search(r"CACHE_NAME\s*=\s*'etel-v(\d+)'", read('sw.js'))
if not m or int(m.group(1)) < 443:
    bad.append('sw.js: CACHE_NAME must be etel-v443 or higher')

if bad:
    print('FAIL: %d problem(s)' % len(bad))
    for b in bad:
        print('  - ' + b)
    raise SystemExit(1)
print('OK: G5 staff sign-in and the 6-box code screen are wired')
