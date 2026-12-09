"""Guards the short-name fix: driver, courier and ride pages load js/etel-host-base.js before the release loader (it moves /driver/api and /driver/js
requests to /api and /js when the address has no /delivery/), the file covers fetch/XHR/EventSource/sendBeacon, has no inline handlers, and the
bundled address code in the sources strips the app folder."""
import os
import re
import sys

root = os.path.abspath(os.path.join(__file__, '..', '..', '..', '..'))
read = lambda p: open(os.path.join(root, p), encoding='utf-8', errors='replace').read()
bad = []
for f in ('driver/index.html', 'courier/index.html', 'ride/index.html'):
    h = read('delivery/' + f)
    i = h.find('etel-host-base.js'); k = h.find('release-loader.js')
    if i < 0 or (k >= 0 and i > k):
        bad.append(f + ' must load etel-host-base.js before the release loader')
js = read('delivery/js/etel-host-base.js')
for w in ('window.fetch', 'XMLHttpRequest', 'EventSource', 'sendBeacon'):
    if w not in js:
        bad.append('etel-host-base.js must cover ' + w)
if re.search(r'\bon(click|change|input)=', js):
    bad.append('etel-host-base.js must not use inline handlers')
for f in ('js/core.js', 'js/etel-ui.js', 'js/driver-rate-rider.js', 'js/release-loader.js'):
    if '(driver|ride|courier)' not in read('delivery/' + f):
        bad.append(f + ' address fallback must strip the driver/ride/courier folder')
if '/delivery/assets/images/splash' in read('delivery/driver/index.html'):
    bad.append('driver/index.html splash image must be a relative address')
if bad:
    print('FAIL:\n  ' + '\n  '.join(bad)); sys.exit(1)
print('ok: host base fix wired')
