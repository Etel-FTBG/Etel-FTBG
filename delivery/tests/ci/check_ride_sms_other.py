#!/usr/bin/env python3
"""Ride for someone else, SMS to the person who rides: code guard. The proof is tests/ride_sms_other_test.php (text) and
tests/ride_sms_other_smoke.py (database, run by run_integration.sh). Fails on the old code: no lib, no hook in either accept path."""
import os, re, sys
D = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..')
def rd(p):
    with open(os.path.join(D, p), encoding='utf-8') as f: return f.read()
bad = []
def need(c, m):
    if not c: bad.append(m)
lib = rd('api/lib/ride_sms_other.php'); rc = rd('api/controllers/RideController.php')
need(all(ord(c) < 128 for c in lib), 'ride_sms_other.php must be ASCII only')
need(len(lib.encode()) < 30000, 'ride_sms_other.php too big')
for k in ('etel_ride_other_sms_text', 'etel_ride_other_sms_send', 'etel_ride_other_sms_later', 'etel_sms_send', 'etel_ride_pin', 'INSERT IGNORE INTO ride_other_sms', 'INTERVAL 24 HOUR', 'fastcgi_finish_request'):
    need(k in lib, 'ride_sms_other.php is missing: ' + k)
need("etel_ride_pin_is_exempt" in lib and "Street hail" in lib, 'no PIN for exempt trips and street hails')
need(rc.count('etel_ride_other_sms_later(') >= 2, 'RideController must send the text after BOTH accept paths (driver_accept_ride and the rider accepting a price offer)')
need(not re.search(r"error_log\([^)]*(for_phone|\$text)", lib), 'never log the phone or the text')
if bad:
    print('FAIL check_ride_sms_other'); [print(' -', b) for b in bad]; sys.exit(1)
print('ok check_ride_sms_other')
