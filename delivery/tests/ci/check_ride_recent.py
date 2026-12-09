"""Guards the rider 'Recently visited' list: ride/index.html loads the script, no inline handlers, plus-code-only places are not kept, group-ui has no bare '...' route labels."""
import os
import re
import sys

root = os.path.abspath(os.path.join(__file__, '..', '..', '..', '..'))
read = lambda p: open(os.path.join(root, p), encoding='utf-8', errors='replace').read()
bad = []
if 'ride-recent-places.js' not in read('delivery/ride/index.html'):
    bad.append('ride/index.html does not load ride-recent-places.js')
js = read('delivery/js/ride-recent-places.js')
if re.search(r'\bon(click|change|input)=', js):
    bad.append('ride-recent-places.js must not use inline handlers')
if 'PLUS_ONLY' not in js:
    bad.append('plus-code-only places must not be kept')
if "esc(a || '...')" in read('delivery/js/group-ui.js'):
    bad.append("group-ui.js route() must not show a bare '...' pickup")
if '[data-vt-sig]' not in read('delivery/js/etel-refresh.js'):
    bad.append('etel-refresh.js must avoid the vehicle cards')
if bad:
    print('FAIL:\n  ' + '\n  '.join(bad)); sys.exit(1)
print('ok: ride recent places wired')
