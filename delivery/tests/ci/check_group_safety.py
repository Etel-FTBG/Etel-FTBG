"""Guards group trip safety: actions routed in boot.php, admin-only actions need rides.manage / rides.view, blocked users and the price limit are checked
before a group is made, the SOS needs a member or the driver, new tables are wiped on reset, PHP is ASCII and under 30KB, apps load the SOS script."""
import os
import re
import sys

root = os.path.abspath(os.path.join(__file__, '..', '..', '..', '..'))
read = lambda p: open(os.path.join(root, p), encoding='utf-8', errors='replace').read()
bad = []
ctl = read('delivery/api/controllers/RideGroupSafetyController.php')
boot = read('delivery/api/boot.php')
for a in ('ride_group_sos', 'admin_ride_group_limits_save', 'admin_ride_group_blocks', 'admin_ride_group_block', 'admin_ride_group_unblock', 'admin_ride_group_sos_resolve'):
    if "case '%s':" % a not in ctl or "case '%s'" % a not in boot:
        bad.append(a + ' is not routed')
for f in ('delivery/api/controllers/RideGroupSafetyController.php', 'delivery/api/lib/ride_group_safety.php', 'delivery/api/controllers/RideGroupController.php', 'delivery/api/controllers/RideGroupAdminController.php'):
    b = open(os.path.join(root, f), 'rb').read()
    if re.search(rb'[^\x00-\x7F]', b) or len(b) > 30000:
        bad.append(f + ' must be ASCII and under 30KB')
for a, cap in (('admin_ride_group_limits_save', 'rides.manage'), ('admin_ride_group_block', 'rides.manage'), ('admin_ride_group_unblock', 'rides.manage'), ('admin_ride_group_sos_resolve', 'rides.manage'), ('admin_ride_group_blocks', 'rides.view')):
    part = ctl.split("case '%s':" % a)[1].split("case '", 1)[0]
    if "require_admin($pdo, '%s')" % cap not in part:
        bad.append(a + ' must need ' + cap)
sos = ctl.split("case 'ride_group_sos':")[1].split("case '", 1)[0]
if 'not your group trip' not in sos or "'driver_coming', 'on_trip'" not in sos:
    bad.append('SOS must be for a member or the driver, only while the trip is on the way')
gc = read('delivery/api/controllers/RideGroupController.php')
if "ride_group_assert_not_blocked" not in gc or gc.count('ride_group_assert_total_ok') < 3:
    bad.append('create, join, post and quote must check blocks and the price limit')
if 'ride_group_admin_seat_cap' not in read('delivery/api/lib/ride_group.php'):
    bad.append('ride_group_max_seats must apply the admin seat cap')
reset = read('delivery/api/controllers/SystemResetController.php')
for tname in ('ride_group_blocks', 'ride_group_sos'):
    if "'%s'" % tname not in reset:
        bad.append(tname + ' is not in the reset wipe list')
if 'group-sos.js' not in read('delivery/ride/index.html') or 'group-sos.js' not in read('delivery/driver/index.html'):
    bad.append('the rider and driver apps must load group-sos.js')
for f in ('delivery/js/group-sos.js', 'delivery/js/admin-ride-groups.js'):
    if re.search(r'on(click|change|submit)=', read(f)):
        bad.append(f + ' must not use inline handlers')
if bad:
    print('FAIL:\n  ' + '\n  '.join(bad)); sys.exit(1)
print('ok: group trip safety wired')
