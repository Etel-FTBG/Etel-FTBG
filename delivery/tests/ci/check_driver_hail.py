#!/usr/bin/env python3
"""Driver D10b: the Street Hail pop-up, the driver code card and its full screen view. Code guard. Real proof: tests/ui_driver_hail.js (browser, mocked API, by hand).
Fails on the old code: the old dark box with inline colours and a made-up price line, a driver code card that Home wiped empty (data-k), no full screen view."""
import os, re, sys
D = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..')
def rd(p):
    with open(os.path.join(D, p), encoding='utf-8') as f: return f.read()
bad = []
def need(c, m):
    if not c: bad.append(m)
js = rd('js/driver-hail.js'); css = rd('css/driver-hail.css'); hc = rd('js/driver-hail-code.js'); idx = rd('driver/index.html'); sw = rd('sw.js')
need('driver-hail.css?v=1' in idx and 'driver-hail.js?v=1' in idx, 'driver/index.html must load driver-hail.css and driver-hail.js (pins ?v=1)')
need(idx.index('driver-hail.css') < idx.index('driver-contrast.css'), 'driver-hail.css must load before driver-contrast.css')
need('driver-hail-code.js?v=2' in idx, 'driver/index.html must load driver-hail-code.js?v=2')
for k in ('driver_hail_customer', 'openHailModal', 'closeHailModal', 'renderActiveRide', 'switchDriverTab', 'aria-modal', 'Escape', 'BarcodeDetector', 'cameraAccessMessage', 'DRV', 'currentLat', 'Network error', 'aria-pressed', 'data-no-i18n'):
    need(k in js, 'driver-hail.js must use ' + k)
need(not re.search(r'ETB\s*120|30/km', js), 'driver-hail.js: no made-up price (the server prices the trip from the distance and the vehicle type)')
need('\\u' in js, 'driver-hail.js: Amharic draft (as \\u escapes) missing')
need('%' not in js, 'driver-hail.js: no % (no fee percent, no modulo)')
need('onclick=' not in js and '.onclick' not in js, 'driver-hail.js: no inline handlers')
need("data-k'" not in hc and 'data-hckey' in hc, 'driver-hail-code.js: the cache attribute must not be data-k (Home treats data-k as a label and wipes the card)')
for k in ('hc-full', 'openFull', 'closeFull', 'aria-modal', 'Escape', 'wakeLock', 'hc-qrbtn', 'full:'):
    need(k in hc, 'driver-hail-code.js must have ' + k)
for n, t in (('driver-hail.js', js), ('driver-hail.css', css)):
    need(all(ord(c) < 128 for c in t), n + ': ASCII only'); need(len(t.encode()) < 30000, n + ': too big')
need(not re.search(r'font-size:\s*(\d|1[0-2])(\.\d+)?px', css), 'driver-hail.css: nothing under 13px')
need(not re.search(r'gradient|glow', css), 'driver-hail.css: no gradient or glow')
need('light-mode' in css and 'hail-btn-full' in css and 'hc-full' in css and 'd10b-hail' in css, 'driver-hail.css: light mode, the Home button, the full screen view and the pop-up')
m = re.search(r"CACHE_NAME\s*=\s*'etel-v(\d+)'", sw); need(m and int(m.group(1)) >= 448, 'sw.js CACHE_NAME must be etel-v448 or higher')
for s in ('Link customer', 'Scan EtelID QR instead', 'Agreed distance', 'Waiting for GPS location. Try again in a moment.'):
    need(s in rd('i18n/om.js'), 'i18n/om.js lacks "%s" (run tools/i18n/build_langs.py)' % s)
if bad:
    print('check_driver_hail: FAILED'); [print('  - ' + b) for b in bad]; sys.exit(1)
print('check_driver_hail: OK')
