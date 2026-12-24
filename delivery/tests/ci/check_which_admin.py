"""Which admin? (admin.etel.et, 22 Dec 2026): delivery/admin-choose.html, delivery/js/admin-choose.js, the ?sso=auto start in the other admin systems,
and the EtelID return addresses. ASCII only.
Guards: the four admins are FIXED addresses in one file (nothing from the server or the URL can add one), the chooser is shown only to a FULL admin on
admin.etel.et (or ?which=1), a staff role goes straight to its own panel, Remember is per account, ?sso=auto starts the EtelID hand-off once per minute
in Market, Gas and Pay, and EtelID has the staff and admin names registered. Behaviour: delivery/tests/ui_admin_choose.js (by hand)."""
import os
import re

ROOT = __file__.rsplit('/delivery/tests/', 1)[0]
bad = []


def read(rel):
    p = os.path.join(ROOT, rel)
    if not os.path.exists(p):
        bad.append('missing file: ' + rel)
        return ''
    return open(p, encoding='utf-8', errors='replace').read()


def need(txt, needle, why):
    if needle not in txt:
        bad.append(why)


ch, page, login, sso = read('delivery/js/admin-choose.js'), read('delivery/admin-choose.html'), read('delivery/admin-login.html'), read('delivery/js/admin-sso.js')
css = read('delivery/css/signin.css')

# --- the four fixed admins
urls = re.findall(r"url: '(https://[^']+)'", ch)
want = ['https://shop.etel.et/admin.html?sso=auto', 'https://gas.etel.et/admin/?sso=auto', 'https://pay.etel.et/wallet/login.html?sso=auto']
if urls != want:
    bad.append('admin-choose.js: the three outside admins must be exactly %s, found %s' % (want, urls))
for k in ('delivery', 'market', 'gas', 'pay'):
    need(ch, "key: '%s'" % k, 'admin-choose.js: admin %s is missing' % k)
for w in ('eval(', 'document.write', 'innerHTML'):
    if w in ch or w in page:
        bad.append('the chooser must not use ' + w)
need(ch, "location.hostname === 'admin.etel.et'", 'admin-choose.js: the screen is for admin.etel.et')
need(ch, 'which=1', 'admin-choose.js: ?which=1 (for testing on other names) is missing')
need(ch, 'choose=1', 'admin-choose.js: ?choose=1 (ask again) is missing')
need(ch, "r === 'admin'", 'admin-choose.js: the staff role admin (the owner) must count as a FULL admin')
need(ch, 'realRole(u)', 'admin-choose.js: a staff role must skip the screen')
need(ch, "LANDING[r] || 'rides'", 'admin-choose.js: a full admin with no staff role keeps the rides landing')
need(ch, 'String(c.uid) === String(u.id)', 'admin-choose.js: the remembered choice must belong to this account')
need(ch, 'urlOf(c.key, u)', 'admin-choose.js: a remembered key must be one of the four')

# --- the page
need(page, 'si-login si-staff', 'admin-choose.html: same look as the sign-in pages')
need(page, 'class="si-gold">admin?', 'admin-choose.html: one gold word in the title')
need(page, 'Remember my choice', 'admin-choose.html: Remember my choice is missing')
need(page, "location.replace('admin-login.html')", 'admin-choose.html: not signed in must go to the sign-in')
need(page, 'C.realRole(u)', 'admin-choose.html: a staff role must go straight to its own panel')
need(page, 'EtelAdminChoose', 'admin-choose.html: must use admin-choose.js')
need(page, 'ETEL_NO_THEME_FAB', 'admin-choose.html: no floating moon button')
if len(re.findall(r'class="del-auth-submit"', page)) != 1:
    bad.append('admin-choose.html: exactly ONE gold button')
need(css, '#_diag_fab', 'signin.css: the admin diagnostics button must be hidden over the sign-in pages')

# --- the sign-in pages send a full admin here
need(login, 'EtelAdminChoose.next(u)', 'admin-login.html: must ask admin-choose.js where to go next')
need(login, 'js/admin-choose.js?v=', 'admin-login.html: must load admin-choose.js')
if login.find('js/admin-choose.js') > login.find('async function doEtelIdLogin'):
    bad.append('admin-login.html: admin-choose.js must load before the sign-in script')
need(sso, 'EtelAdminChoose.next(u)', 'admin-sso.js: the EtelID sign-in must use the same rule')

# --- ?sso=auto in the three other admin systems
for f, app in (('EtelGebeya/admin-sso.js', 'gebeya'), ('EtelMadeya/assets/js/admin-sso.js', 'madeya-admin'), ('Etel.Pay/wallet/js/pay-sso.js', 'etelpay')):
    t = read(f)
    need(t, 'function autoStart()', f + ': the ?sso=auto start is missing')
    need(t, "sso=auto(&|$)", f + ': ?sso=auto is not recognised')
    need(t, "Date.now() - last < 60000", f + ': no loop guard (once a minute)')
    need(t, 'else autoStart()', f + ': autoStart must run only when there is no code to redeem')
    need(t, 'app=' + app, f + ': wrong app')
for f, v in (('EtelGebeya/admin.html', 'admin-sso.js?v=2'), ('EtelMadeya/admin/index.php', 'admin-sso.js?v=2'), ('Etel.Pay/wallet/login.html', 'pay-sso.js?v=2')):
    need(read(f), v, f + ': bump the script version to ' + v)
mp = re.search(r"CACHE\s*=\s*'etelpay-v(\d+)'", read('Etel.Pay/wallet/sw.js'))
if not mp or int(mp.group(1)) < 31:
    bad.append('Etel.Pay/wallet/sw.js: bump the cache to etelpay-v31 or higher')

# --- EtelID: the staff and admin names are registered
sph = read('EtelId/includes/class-etelid-sso.php')
for host in ('admin', 'staff'):
    for tail in ('/', '/admin-login', '/admin-login.html'):
        need(sph, "'https://%s.etel.et%s'" % (host, tail), 'class-etelid-sso.php: https://%s.etel.et%s is not registered' % (host, tail))
i = sph.find("'delivery-admin'")
j = sph.find("'madeya-admin'")
if not (0 <= i < sph.find('https://admin.etel.et/') < j):
    bad.append('class-etelid-sso.php: the new addresses must be under delivery-admin')
if any(ord(c) > 127 for c in sph[i:j]):
    bad.append('class-etelid-sso.php: ASCII only')

m = re.search(r"CACHE_NAME\s*=\s*'etel-v(\d+)'", read('delivery/sw.js'))
if not m or int(m.group(1)) < 445:
    bad.append('delivery/sw.js: CACHE_NAME must be etel-v445 or higher')

if bad:
    print('FAIL: %d problem(s)' % len(bad))
    for b in bad:
        print('  - ' + b)
    raise SystemExit(1)
print('OK: Which admin is wired')
