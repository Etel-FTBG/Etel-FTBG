"""Guards the ride.etel.et address fix: the helper exists, login.html uses it for every ride/ redirect, the pages that link to ride/ load it,
ride-nearby-cars.js defines hideNearbyCarMarkers and is loaded, and no inline handlers."""
import os
import re
import sys

root = os.path.abspath(os.path.join(__file__, '..', '..', '..', '..'))
read = lambda p: open(os.path.join(root, p), encoding='utf-8', errors='replace').read()
bad = []
login = read('delivery/login.html')
# G1: the sign-in code moved out of login.html into js/signin-*.js (code unchanged), so count the calls in all of them
logic = login + ''.join(read('delivery/js/' + f) for f in ('signin-core.js', 'signin-init.js', 'signin-legacy.js'))
if 'etel-ride-home.js' not in login or logic.count('etelRideHome(') < 4:
    bad.append('login.html must load etel-ride-home.js and pass every ride/ target through etelRideHome')
for f in ('admin.html', 'customer.html', 'servicegiver.html', 'index.html', 'ride/index.html', 'driver/index.html', 'courier/index.html', 'courier/courier-index.html'):
    if 'etel-ride-home.js?v=2' not in read('delivery/' + f):
        bad.append(f + ' links to ride/ or driver/ but does not load etel-ride-home.js v2')
for f in ('delivery/api/controllers/RideController.php', 'delivery/api/lib/ride_offer.php', 'delivery/api/lib/hub_apps.php', 'delivery/js/etel-apps.js'):
    if '/delivery/driver/' in read(f):
        bad.append(f + ' still points at /delivery/driver/ (the driver address is https://ride.etel.et/driver/)')
cars = read('delivery/js/ride-nearby-cars.js')
if 'hideNearbyCarMarkers' not in cars or 'ride-nearby-cars.js' not in read('delivery/ride/index.html'):
    bad.append('ride-nearby-cars.js must define hideNearbyCarMarkers and be loaded by ride/index.html')
for f in ('delivery/js/etel-ride-home.js', 'delivery/js/ride-nearby-cars.js'):
    if re.search(r'\bon(click|change|input)=', read(f)):
        bad.append(f + ' must not use inline handlers')
if bad:
    print('FAIL:\n  ' + '\n  '.join(bad)); sys.exit(1)
print('ok: ride address fix and nearby cars wired')
