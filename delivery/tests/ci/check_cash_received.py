#!/usr/bin/env python3
"""Driver "Cash received" (28 Dec 2026): the driver finishes a CASH trip himself after End trip. Code guard. Real proofs: tests/driver_cash_received_smoke.py (real server + database,
run by the integration job) and tests/ui_driver_d5.js (browser, by hand).
Fails on the old code: no driver_cash_received action, no button, a cash trip finished only by the rider's confirm or the 30-minute sweeper."""
import os, re, sys
D = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..')
def rd(p):
    with open(os.path.join(D, p), encoding='utf-8') as f: return f.read()
bad = []
def need(c, m):
    if not c: bad.append(m)
raw = open(os.path.join(D, 'api/lib/ride_cash_received.php'), 'rb').read()
need(not re.search(rb'[^\x00-\x7f]', raw) and len(raw) < 30000, 'api/lib/ride_cash_received.php: ASCII only and under 30KB')
lib = raw.decode('ascii', 'replace')
for k in ('rides_complete_and_pay', 'rides_flag_fare_review', "'arrived'", "$pm !== 'cash'", 'driver_cash_received', 'ride_group_is_group_ride', 'WHERE id = ? AND driver_id = ?'):
    need(k in lib, 'ride_cash_received.php must have ' + k)
need("case 'driver_cash_received':" in rd('api/controllers/RideController.php') and 'rides_require_onboarded' in rd('api/controllers/RideController.php').split("case 'driver_cash_received':")[1][:400], 'RideController.php: the action, for an onboarded driver')
need("case 'driver_cash_received':" in rd('api/boot.php'), 'boot.php must route driver_cash_received to RideController')
js = rd('js/driver-ontrip.js'); css = rd('css/driver-ontrip.css')
for k in ("'Cash received'", 'driver_cash_received', 'data-a="cashin"', 'id="d5-cashin"', 'id="d5-msg"', 'role="status"', 'cashErr', 'checkActiveRide'):
    need(k in js, 'driver-ontrip.js must have ' + k)
need('%' not in js, 'driver-ontrip.js: no percent character')
need('.d5-msg' in css, 'driver-ontrip.css: the message line')
idx = rd('driver/index.html')
need('driver-ontrip.css?v=5' in idx and 'driver-ontrip.js?v=3' in idx, 'driver/index.html: driver-ontrip.css?v=5 and driver-ontrip.js?v=3')
m = re.search(r"CACHE_NAME\s*=\s*'etel-v(\d+)'", rd('sw.js')); need(m and int(m.group(1)) >= 463, 'sw.js CACHE_NAME must be etel-v463 or higher')
for k in ('Cash received', 'Trip finished'):
    need(k in rd('i18n/om.js'), 'i18n/om.js lacks "%s" (run tools/i18n/build_langs.py)' % k)
if bad:
    print('check_cash_received: FAILED'); [print('  - ' + b) for b in bad]; sys.exit(1)
print('check_cash_received: OK')
