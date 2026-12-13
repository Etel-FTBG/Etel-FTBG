#!/usr/bin/env python3
"""Ride "Notify me when a driver is free": code guard. Real proof: tests/ride_notify_test.php, tests/ride_notify_smoke.py, tests/ui_ride_r4.js.
Fails on the old code: no lib, no actions, no table in the reset list."""
import os, re, sys
D = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..')
def rd(p):
    with open(os.path.join(D, p), encoding='utf-8') as f: return f.read()
bad = []
def need(c, m):
    if not c: bad.append(m)
lib = rd('api/lib/ride_notify.php'); rc = rd('api/controllers/RideController.php'); boot = rd('api/boot.php'); rs = rd('api/controllers/SystemResetController.php')
js = rd('js/ride-nodriver.js'); ri = rd('tests/ci/run_integration.sh')
need(not re.search(r'[^\x00-\x7F]', lib), 'api/lib/ride_notify.php must be ASCII only')
need(len(lib.encode()) < 30000, 'ride_notify.php too big')
for k in ('CREATE TABLE IF NOT EXISTS ride_notify_me', "status='open'", 'rowCount()', 'etel_push_send', 'register_shutdown_function', 'expires_at'):
    need(k in lib, 'ride_notify.php is missing: ' + k)
for a in ('ride_notify_me', 'ride_notify_cancel', 'ride_notify_status'):
    need("case '%s'" % a in rc, 'RideController must handle ' + a)
    need("case '%s'" % a in boot, 'boot.php must route ' + a)
need("etel_ride_notify_later(" in rc, 'driver_go_online must start the notify run')
need("'ride_notify_me'" in rs, 'ride_notify_me must be in the reset list')
need('ride_notify_smoke.py' in ri, 'run_integration.sh must run ride_notify_smoke.py')
for k in ('EtelNotifyPush', 'ride_notify_me', 'ride_notify_cancel', 'ride_notify_status', 'r4-notify', 'r4-wait', 'save_push_subscription', 'get_vapid_public_key'):
    need(k in js, 'ride-nodriver.js is missing: ' + k)
if bad:
    print('FAIL check_ride_notify'); [print(' -', b) for b in bad]; sys.exit(1)
print('ok check_ride_notify')
