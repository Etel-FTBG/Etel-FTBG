"""Guards 'ask a driver to fix documents': actions routed in boot.php, only an admin can ask, the table is wiped on reset, the profile save marks
the request resubmitted, PHP files are ASCII and under 30KB, and both pages load their scripts. Plain checks on the source."""
import os
import re
import sys

root = os.path.abspath(os.path.join(__file__, '..', '..', '..', '..'))
read = lambda p: open(os.path.join(root, p), encoding='utf-8', errors='replace').read()
bad = []
ctl = read('delivery/api/controllers/RideDriverFixController.php')
boot = read('delivery/api/boot.php')
for a in ('admin_driver_ask_changes', 'admin_driver_fix_status', 'driver_get_fix_request', 'driver_fix_close'):
    if "case '%s':" % a not in ctl or "case '%s'" % a not in boot:
        bad.append(a + ' is not routed')
for f in ('delivery/api/controllers/RideDriverFixController.php', 'delivery/api/lib/driver_fix.php'):
    b = open(os.path.join(root, f), 'rb').read()
    if re.search(rb'[^\x00-\x7F]', b) or len(b) > 30000:
        bad.append(f + ' must be ASCII and under 30KB')
ask = ctl.split("case 'admin_driver_ask_changes'")[1].split("case 'admin_driver_fix_status'")[0]
if "$u['role'] !== 'admin'" not in ask or 'users.manage' not in ask:
    bad.append('only an admin with users.manage may ask a driver for changes')
if "'driver_fix_requests'" not in read('delivery/api/controllers/SystemResetController.php'):
    bad.append('driver_fix_requests is not in the reset wipe list')
if 'etel_fix_mark_resubmitted' not in read('delivery/api/controllers/RideController.php'):
    bad.append('driver_update_profile must mark an open request as resubmitted')
if 'driver-fix.js' not in read('delivery/driver/index.html'):
    bad.append('driver/index.html does not load driver-fix.js')
if re.search(r'on(click|change|submit)=', read('delivery/js/driver-fix.js')):
    bad.append('driver-fix.js must not use inline handlers')
if 'admin_driver_ask_changes' not in read('delivery/js/admin-ride-drivers.js'):
    bad.append('the admin Drivers page does not offer Ask for changes')
if bad:
    print('FAIL:\n  ' + '\n  '.join(bad)); sys.exit(1)
print('ok: driver fix requests wired')
