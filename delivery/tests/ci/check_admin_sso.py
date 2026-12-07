"""Guards the Delivery admin "Continue with EtelID" hand-off: routed, takes only a code and a state (no password), the code is swapped
by the server with the service key, the SAME admin checks run as the password sign-in (one shared function), and the page script
is ASCII, random-state, fragment-wiping. Plain checks on the source."""
import re
import sys

root = __file__.rsplit('/tests/', 1)[0]
read = lambda p: open(root + '/' + p, encoding='utf-8').read()
boot, ctl = read('api/boot.php'), read('api/controllers/AuthController.php')
fin, brg, js, html = read('api/lib/admin_etelid_finish.php'), read('api/etelid_bridge.php'), read('js/admin-sso.js'), read('admin-login.html')
bad = []
if "case 'admin_etelid_sso'" not in boot:
    bad.append('admin_etelid_sso is not routed in boot.php')
m = re.search(r"case 'admin_etelid_sso': \{.*?\n\}\n", ctl, re.S)
case = m.group(0) if m else ''
if not case:
    bad.append('admin_etelid_sso case not found')
else:
    if re.search(r"\$body\['(password|pw|identifier|phone)'\]", case):
        bad.append('the hand-off must not read a password, identifier or phone')
    if '[a-f0-9]{64}' not in case or '[A-Za-z0-9_-]{16,64}' not in case:
        bad.append('code and state shape must be checked before EtelID is asked')
    if 'etelid_bridge_sso_redeem' not in case or 'etel_admin_etelid_finish' not in case:
        bad.append('hand-off must swap the code on the server and then run the shared admin sign-in checks')
    if 'rate_limit_check' not in case or 'rate_limit_fail' not in case:
        bad.append('hand-off must be rate limited')
if ctl.count('etel_admin_etelid_finish($pdo, $member, $auth, $body)') != 2:
    bad.append('password sign-in and hand-off must both use etel_admin_etelid_finish')
for needle in ('etelid_bridge_check_role_state', 'etel_assert_account_enabled', 'etel_staff_login_refusal', 'is_etelgroup_managed', "'admin'"):
    if needle not in fin:
        bad.append('shared admin sign-in lost a check: ' + needle)
if "service_call('sso_redeem'" not in brg:
    bad.append('bridge must call the EtelID sso_redeem route with the service key')
if "'delivery-admin'" not in ctl:
    bad.append('hand-off must use the delivery-admin app name (not ride: limited accounts may use ride)')
for needle in ('crypto.getRandomValues', 'sessionStorage', 'history.replaceState', 'https://id.etel.et/wp-json/etelid/v1/sso/start', 'app=delivery-admin'):
    if needle not in js:
        bad.append('admin-sso.js is missing: ' + needle)
if re.search(r'inp-pw|inp-phone|\.value|password\s*:|eval\(|document\.write|innerHTML', js):
    bad.append('admin-sso.js must not touch a password, read inputs, or use eval / document.write / innerHTML')
if 'js/admin-sso.js?v=' not in html:
    bad.append('admin-login.html must load admin-sso.js with a cache number')
for name, src in (('admin-sso.js', js), ('admin_etelid_finish.php', fin)):
    if re.search(r'[^\x00-\x7F]', src) or len(src) > 30000:
        bad.append(name + ' must be ASCII only and under 30KB')
if bad:
    print('check_admin_sso FAILED:')
    for b in bad:
        print(' -', b)
    sys.exit(1)
print('check_admin_sso ok')
