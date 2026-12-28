#!/usr/bin/env python3
"""Seats per vehicle, set by the admin (Admin > Pricing). Code guard. Real proof: tests/vehicle_seats_test.php (run here when php is installed) and tests/ui_vehicle_seats.js (browser, by hand).
Fails on the old code: seats fixed in the rider script (Qute 3), no admin box, no seats in ride_get_vehicle_types, group limit fixed at 3 for Qute."""
import os, re, shutil, subprocess, sys
D = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..')
def rd(p):
    with open(os.path.join(D, p), encoding='utf-8') as f: return f.read()
bad = []
def need(c, m):
    if not c: bad.append(m)
lib_raw = open(os.path.join(D, 'api/lib/ride_vehicle_seats.php'), 'rb').read()
need(not re.search(rb'[^\x00-\x7f]', lib_raw) and len(lib_raw) < 30000, 'api/lib/ride_vehicle_seats.php: ASCII only and under 30KB')
lib = lib_raw.decode('ascii', 'replace')
for k in ("'qute' => 4", 'etel_vehicle_seats_map', 'etel_vehicle_seats_valid', 'etel_vehicle_seats_save', 'etel_vehicle_seats_attach', 'ALTER TABLE ride_fare_rules ADD COLUMN seats'):
    need(k in lib, 'ride_vehicle_seats.php must have ' + k)
adm = rd('api/controllers/AdminPricingController.php')
need('etel_vehicle_seats_attach' in adm and 'etel_vehicle_seats_valid' in adm and 'etel_vehicle_seats_save' in adm, 'AdminPricingController.php: the fare rules carry seats and a save accepts seats')
need("Passenger seats must be a whole number" in adm, 'AdminPricingController.php: a bad seats number is refused with a clear message')
need("'seats' => etel_vehicle_seats_map($pdo)" in rd('api/controllers/RideController.php'), 'ride_get_vehicle_types must return the seats of every vehicle type')
need('etel_vehicle_seats_of' in rd('api/lib/ride_group.php') and 'ride_group_admin_seat_cap' in rd('api/lib/ride_group.php'), 'ride_group_max_seats follows the vehicle seats and keeps the admin cap')
v = rd('js/ride-vehicle-list.js')
need('qute: 4' in v and 'qute: 3' not in v, 'ride-vehicle-list.js: the built-in Qute number is 4')
need('info.seats' in v and 'd.seats' in v, 'ride-vehicle-list.js must use the seats the server sends')
a = rd('js/admin-pricing-studio.js')
need("'seats'" in a and 'Passenger seats' in a and 'delete body.seats' in a, 'admin-pricing-studio.js: a Passenger seats box on every vehicle card; an empty box is not sent')
need('ride-vehicle-list.js?v=10' in rd('ride/index.html') and 'admin-pricing-studio.js?v=11' in rd('admin.html'), '?v= of ride-vehicle-list.js (10) and admin-pricing-studio.js (11)')
m = re.search(r"CACHE_NAME\s*=\s*'etel-v(\d+)'", rd('sw.js')); need(m and int(m.group(1)) >= 461, 'sw.js CACHE_NAME must be etel-v461 or higher')
if shutil.which('php'):
    r = subprocess.run(['php', os.path.join(D, 'tests/vehicle_seats_test.php')], capture_output=True, text=True)
    need(r.returncode == 0, 'tests/vehicle_seats_test.php failed: ' + (r.stdout + r.stderr).strip()[:300])
if bad:
    print('check_vehicle_seats: FAILED'); [print('  - ' + b) for b in bad]; sys.exit(1)
print('check_vehicle_seats: OK')
