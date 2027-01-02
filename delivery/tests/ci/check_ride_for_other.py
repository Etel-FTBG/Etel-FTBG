"""Guards "book for someone else": the helper and script exist, book_ride saves the person, the driver trip card, the offers list and the
pull offers apply it, the Book tab loads the script, and there are no inline handlers."""
import os
import re
import sys

root = os.path.abspath(os.path.join(__file__, '..', '..', '..', '..'))
read = lambda p: open(os.path.join(root, p), encoding='utf-8', errors='replace').read()
bad = []
rc = read('delivery/api/controllers/RideController.php') + read('delivery/api/lib/ride_book.php')   # book_ride's rules live in the shared file
if 'rides_for_other_save($pdo, $new_ride_id, $body)' not in rc:
    bad.append('book_ride must call rides_for_other_save after the insert')
if 'rides_for_other_apply($r, true)' not in rc:
    bad.append('driver_get_nearby_requests must show the person who rides')
if 'rides_for_other_apply' not in read('delivery/api/lib/ride_fare.php'):
    bad.append('rides_get_active_for_driver must apply rides_for_other_apply')
if 'for_name' not in read('delivery/api/lib/ride_pull.php'):
    bad.append('ride_pull.php offers must show the person who rides')
if 'ride-for-other.js' not in read('delivery/ride/index.html'):
    bad.append('ride/index.html must load ride-for-other.js')
js = read('delivery/js/ride-for-other.js')
if re.search(r'\bon(click|change|input)=', js):
    bad.append('ride-for-other.js must not use inline handlers')
if 'for_name' not in js or '!important' not in read('delivery/css/ride-choose.css'):
    bad.append('ride-for-other.js must send for_name and force its colours')
if bad:
    print('FAIL:\n  ' + '\n  '.join(bad)); sys.exit(1)
print('ok: book for someone else wired')
