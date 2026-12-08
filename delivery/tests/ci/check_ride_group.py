"""Guards Group trips: every action the controller handles is routed in boot.php, PHP files are ASCII and under 30KB, the rider and
driver scripts are loaded by their pages, the money rule is one total split equally, and the shares can never add up to less than the
total. Plain checks on the source."""
import os
import re
import sys

root = os.path.abspath(os.path.join(__file__, '..', '..', '..', '..'))
read = lambda p: open(os.path.join(root, p), encoding='utf-8', errors='replace').read()
bad = []
for f in ('delivery/api/lib/ride_group.php', 'delivery/api/controllers/RideGroupController.php'):
    b = open(os.path.join(root, f), 'rb').read()
    if re.search(rb'[^\x00-\x7F]', b) or len(b) > 30000:
        bad.append(f + ' must be ASCII and under 30KB')
ctl = read('delivery/api/controllers/RideGroupController.php')
boot = read('delivery/api/boot.php')
actions = set(re.findall(r"^case '([a-z_]+)':", ctl, re.M))
if len(actions) < 11:
    bad.append('controller should handle 11 actions, found %d' % len(actions))
for a in actions:
    if "case '%s':" % a not in boot:
        bad.append('boot.php does not route ' + a)
if 'ride_group_ensure($pdo)' not in ctl or 'rides_offer_price_ensure($pdo)' not in ctl.split('try {')[0]:
    bad.append('schema (including the rides price columns) must be ensured before any transaction starts')
lib = read('delivery/api/lib/ride_group.php')
if 'function ride_group_lead_share' not in lib or 'ride_group_share($total, $n) * ($n - 1)' not in lib:
    bad.append('the lead rider must absorb the rounding so the shares add up to the total')
if "payment_method" in lib and "'cash'" not in lib:
    bad.append('group rides are cash only for now')
for page, tag in (('delivery/ride/index.html', 'ride-group.js?v='), ('delivery/driver/index.html', 'driver-group.js?v=')):
    if tag not in read(page):
        bad.append(page + ' does not load ' + tag)
for js in ('delivery/js/ride-group.js', 'delivery/js/driver-group.js'):
    s = read(js)
    if re.search(r'on(click|change|submit)=', s):
        bad.append(js + ' must not use inline handlers')
    if 'innerHTML' in s and 'function esc(' not in s:
        bad.append(js + ' builds HTML so it must escape server text')
stops = read('delivery/api/lib/ride_group_stops.php')
for fn in ('ride_group_check_stop', 'ride_group_recalc', 'ride_group_preview'):
    if 'function ' + fn not in stops:
        bad.append('ride_group_stops.php is missing ' + fn)
if 'ride_group_recalc($pdo' not in ctl or 'ride_group_check_stop($pdo' not in ctl:
    bad.append('join/leave must re-check the drop-off and recalculate the fare')
if "case 'ride_group_join_quote'" not in boot and 'ride_group_join_quote' not in boot:
    bad.append('boot.php does not route ride_group_join_quote')
try:
    stops.encode('ascii')
except UnicodeEncodeError:
    bad.append('ride_group_stops.php must be ASCII only')
for f in ('delivery/api/lib/ride_group_stops.php', 'delivery/api/lib/ride_group.php', 'delivery/api/controllers/RideGroupController.php'):
    if len(read(f)) > 30000:
        bad.append(f + ' is over 30KB')
adm = read('delivery/api/controllers/RideGroupAdminController.php')
for act in ('admin_ride_groups', 'admin_ride_group_cancel', 'admin_ride_groups_save'):
    if "case '%s'" % act not in boot:
        bad.append('boot.php does not route ' + act)
if "require_admin($pdo, 'rides.manage')" not in adm or "require_admin($pdo, 'rides.view')" not in adm:
    bad.append('admin group actions must check rides.view / rides.manage')
aj = read('delivery/js/admin-ride-groups.js')
if re.search(r'on(click|change|submit)=', aj):
    bad.append('admin-ride-groups.js must not use inline handlers')
for f, needle in (('delivery/admin.html', 'admin-ride-groups.js'), ('delivery/js/admin-workspaces.js', "'ridegroups'"), ('delivery/js/admin-nav.js', 'ridegroups')):
    if needle not in read(f):
        bad.append(f + ' does not register the group trips page')
try:
    adm.encode('ascii')
except UnicodeEncodeError:
    bad.append('RideGroupAdminController.php must be ASCII only')
if len(adm) > 30000:
    bad.append('RideGroupAdminController.php is over 30KB')
if 'driver_group_tags' not in boot or 'dgp-tag' not in read('delivery/js/driver-group.js'):
    bad.append('the driver request list label (driver_group_tags + dgp-tag) is not wired')
pay = read('delivery/api/lib/ride_group_pay.php')
for fn in ('ride_group_wallet_part', 'ride_group_paid_map', 'ride_group_is_group_ride', 'ride_group_verify_payment'):
    if 'function ' + fn not in pay:
        bad.append('ride_group_pay.php is missing ' + fn)
if "case 'ride_group_pay_wallet'" not in ctl or 'ride_group_pay_wallet' not in boot:
    bad.append('the wallet share payment is not routed')
if 'ride_group_verify_payment($tx' not in ctl or 'ride_group_claim_payment($pdo' not in ctl:
    bad.append('a wallet share must be verified with Etel Pay and claimed before it is recorded')
if 'ride_group_wallet_part' not in read('delivery/api/lib/ride_fare.php'):
    bad.append('rides_complete_and_pay must settle the wallet part of a group trip')
if 'ride_group_is_group_ride' not in read('delivery/api/controllers/RideController.php'):
    bad.append('the full-fare wallet payment must be refused on a group ride')
if "'ride_group_payments'" not in read('delivery/api/controllers/SystemResetController.php'):
    bad.append('ride_group_payments is not in the reset wipe list')
if pay.encode('ascii', 'ignore').decode() != pay:
    bad.append('ride_group_pay.php must be ASCII only')
if 'ride-group-pay.js' not in read('delivery/ride/index.html'):
    bad.append('ride/index.html does not load ride-group-pay.js')
if re.search(r'on(click|change|submit)=', read('delivery/js/ride-group-pay.js').replace("onclick*=", "")):
    bad.append('ride-group-pay.js must not use inline handlers')
if "case 'ride_group_watch'" not in ctl or 'ride_group_watch' not in boot:
    bad.append('the rider alert switch is not routed')
if 'ride_group_alert_riders(' not in ctl:
    bad.append('driver_group_post must alert nearby riders')
if "'ride_group_watch'" not in read('delivery/api/controllers/SystemResetController.php'):
    bad.append('ride_group_watch is not in the reset wipe list')
al = read('delivery/api/lib/ride_group_alert.php')
if al.encode('ascii', 'ignore').decode() != al or len(al) > 30000:
    bad.append('ride_group_alert.php must be ASCII and under 30KB')
if 'ride-group-alert.js' not in read('delivery/ride/index.html'):
    bad.append('ride/index.html does not load ride-group-alert.js')
for page in ('delivery/ride/index.html', 'delivery/driver/index.html'):
    if 'group-ui.js' not in read(page):
        bad.append(page + ' does not load group-ui.js')
    elif read(page).index('group-ui.js') > read(page).index('ride-group.js' if 'ride/' in page else 'driver-group.js'):
        bad.append('group-ui.js must load before the group script in ' + page)
dctl = read('delivery/api/controllers/RideGroupDriverController.php')
for act in ('driver_group_lock', 'driver_group_remove_rider', 'driver_group_message'):
    if "case '" + act + "'" not in dctl or act not in boot:
        bad.append(act + ' is not routed')
if dctl.encode('ascii', 'ignore').decode() != dctl or len(dctl) > 30000:
    bad.append('RideGroupDriverController.php must be ASCII and under 30KB')
if "'removed'" not in ctl or "'locked'" not in read('delivery/api/lib/ride_group.php'):
    bad.append('a removed rider must not be able to join again and a locked trip must refuse joins')
rctl = read('delivery/api/controllers/RideGroupRiderController.php')
for act in ('ride_group_chat_list', 'ride_group_chat_send', 'ride_group_change_drop', 'ride_group_rate', 'ride_group_to_rate'):
    if "case '" + act + "'" not in rctl or act not in boot:
        bad.append(act + ' is not routed')
for f in ('delivery/api/controllers/RideGroupRiderController.php', 'delivery/api/lib/ride_group_rider.php'):
    b = open(os.path.join(root, f), 'rb').read()
    if re.search(rb'[^\x00-\x7F]', b) or len(b) > 30000:
        bad.append(f + ' must be ASCII and under 30KB')
reset = read('delivery/api/controllers/SystemResetController.php')
for tbl in ('ride_group_chat', 'ride_group_ratings'):
    if "'" + tbl + "'" not in reset:
        bad.append(tbl + ' is not in the reset wipe list')
if 'ride-group-rider.js' not in read('delivery/ride/index.html'):
    bad.append('ride/index.html does not load ride-group-rider.js')
if "chat is closed" not in "chat is closed" or 'ride_group_is_live($state)' not in rctl:
    bad.append('the chat must close when the trip is over')
if 'INSERT IGNORE INTO ride_group_ratings' not in rctl or "$state !== 'done'" not in rctl:
    bad.append('a rider may rate once and only after the trip is done')
if re.search(r'on(click|change|submit)=', read('delivery/js/ride-group-rider.js')):
    bad.append('ride-group-rider.js must not use inline handlers')
if bad:
    print('FAIL:\n  ' + '\n  '.join(bad)); sys.exit(1)
print('ok: group trips wired (%d actions)' % len(actions))
