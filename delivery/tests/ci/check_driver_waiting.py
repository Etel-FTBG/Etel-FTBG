"""Guards the driver waiting-for-approval screen: the script is loaded before driver-fix.js, has no inline handlers, ASCII-free is not required for JS
but the PHP controller must stay ASCII and under 30KB, a waiting driver may use vehicle pictures, and driver-fix.js hands Fix now to the router."""
import os
import re
import sys

root = os.path.abspath(os.path.join(__file__, '..', '..', '..', '..'))
read = lambda p: open(os.path.join(root, p), encoding='utf-8', errors='replace').read()
bad = []
html = read('delivery/driver/index.html')
if 'driver-waiting.js' not in html:
    bad.append('driver/index.html does not load driver-waiting.js')
elif html.index('driver-waiting.js') > html.index('driver-fix.js'):
    bad.append('driver-waiting.js must load before driver-fix.js')
w = read('delivery/js/driver-waiting.js')
if re.search(r'\bon(click|change|submit)=', w):
    bad.append('driver-waiting.js must not use inline handlers')
if len(w.encode('utf-8')) > 30000:
    bad.append('driver-waiting.js is over 30KB')
if 'etelDriverWaitFix' not in read('delivery/js/driver-fix.js'):
    bad.append('driver-fix.js must call etelDriverWaitFix')
c = open(os.path.join(root, 'delivery/api/controllers/VehiclePhotosController.php'), 'rb').read()
if re.search(rb'[^\x00-\x7F]', c) or len(c) > 30000:
    bad.append('VehiclePhotosController.php must be ASCII and under 30KB')
cs = c.decode('ascii', 'replace')
if 'etel_vp_role' not in cs or 'etel_fix_mark_resubmitted' not in cs:
    bad.append('vehicle_photos_save must accept a waiting driver and mark the fix request resubmitted')
if bad:
    print('FAIL:\n  ' + '\n  '.join(bad)); sys.exit(1)
print('ok: driver waiting screen wired')
