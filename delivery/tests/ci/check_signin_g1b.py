"""G1b (sign-in card on a wide screen): delivery/css/signin.css, 20 Dec 2026. ASCII only.
Live bug: at 821px and wider the G0 rule made .del-auth-page a row, so the login card stuck to the left. The login page
(body.si-login) must stay a centred column at every width, and (G5, 21 Dec 2026) the staff page uses the same column look (body.si-login si-staff)."""
import os
import re

ROOT = __file__.rsplit('/delivery/tests/', 1)[0]
D = os.path.join(ROOT, 'delivery')
bad = []
css = open(os.path.join(D, 'css', 'signin.css'), encoding='utf-8', errors='replace').read()
html = open(os.path.join(D, 'login.html'), encoding='utf-8', errors='replace').read()
admin = open(os.path.join(D, 'admin-login.html'), encoding='utf-8', errors='replace').read()

# a rule AFTER the 821px media block that keeps the login page a column
idx = css.find('@media (min-width:821px)')
end = css.find('\n}', idx) if idx > -1 else -1
after = css[end:] if end > -1 else ''
if not re.search(r'body\.si-login\s+\.del-auth-page\s*\{[^}]*flex-direction\s*:\s*column', after):
    bad.append('css/signin.css: after the 821px block, body.si-login .del-auth-page must be flex-direction:column (the card stays in the middle on a wide screen)')
if not re.search(r'<body[^>]*class="[^"]*\bsi-login\b', html):
    bad.append('login.html: <body> needs class si-login')
if not re.search(r'<body[^>]*class="[^"]*\bsi-login\b[^"]*\bsi-staff\b', admin):
    bad.append('admin-login.html: <body> needs class si-login si-staff (G5: the staff page has the same look)')
if 'del-auth-left' in admin or 'del-staff-tab' in admin:
    bad.append('admin-login.html: the old side panel and the five role buttons are gone (G5)')
m = re.search(r'css/signin\.css\?v=(\d+)', html)
if not m or int(m.group(1)) < 4:
    bad.append('login.html: signin.css needs ?v=4 or higher')
m = re.search(r"CACHE_NAME\s*=\s*'etel-v(\d+)'", open(os.path.join(D, 'sw.js'), encoding='utf-8').read())
if not m or int(m.group(1)) < 432:
    bad.append('delivery/sw.js CACHE_NAME must be etel-v432 or higher')
if re.search(r'gradient\s*\(', css) or re.search(r'font-size\s*:\s*(?:[0-9]|1[0-2])(?:\.\d+)?px', css):
    bad.append('css/signin.css: gradient or text under 13px')
if bad:
    print('FAIL check_signin_g1b:')
    for b in bad:
        print(' -', b)
    raise SystemExit(1)
print('ok check_signin_g1b')
