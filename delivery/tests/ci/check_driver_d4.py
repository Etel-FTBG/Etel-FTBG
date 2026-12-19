#!/usr/bin/env python3
"""Driver app D4 (Phase 2 To pickup + trip PIN): code guard. The real proof is tests/ui_driver_d4.js (run by hand, Playwright).
Fails on the old code: no driver-trip files, the old active-ride card still the only pickup screen, no PIN pad, a fee percent, an emoji."""
import os, re, sys
D = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..')
def rd(p):
    with open(os.path.join(D, p), encoding='utf-8') as f: return f.read()
bad = []
def need(c, m):
    if not c: bad.append(m)
idx = rd('driver/index.html'); css = rd('css/driver-trip.css'); js = rd('js/driver-trip.js')
need('driver-trip.css' in idx and 'driver-trip.js' in idx, 'driver/index.html must load driver-trip.css and driver-trip.js')
need(idx.index('driver-trip.css') > idx.index('driver-request.css'), 'driver-trip.css must load after driver-request.css')
need('driver-trip.css?v=7' in idx and 'driver-trip.js?v=2' in idx, 'driver/index.html: ?v= of the new files')
need('max-width:899px' not in css and 'min-width:900px' in css, 'driver-trip.css: styled at every width, centred on wide screens')
for k in ('I have arrived', 'Start trip', 'Open in Maps', 'Call', 'Message', 'Cancel'):
    need("'%s'" % k in js or '"%s"' % k in js, 'driver-trip.js: text missing: ' + k)
need('\\u' in js, 'driver-trip.js: Amharic draft (as \\u escapes) missing')
for call in ('driver_start_ride', 'pin_wrong', 'pin_locked', 'navigateTo', 'cancelRide', 'RideChat', 'startRide', 'localStorage', 'tel:'):
    need(call in js, 'driver-trip.js must use ' + call)
need('onclick=' not in js and '.onclick' not in js, 'driver-trip.js: no inline handlers')
need('%' not in js, 'driver-trip.js: no fee percent (and no % operator)')
need('data-d4' in css and 'active-ride-container' in css and 'dn-panel' in css, 'driver-trip.css: the old card and nav strip must be hidden by html[data-d4]')
need('#drv-main' in css and 'z-index' in css, 'driver-trip.css: the PIN page must be lifted above the map')
for n, t in (('driver-trip.css', css), ('driver-trip.js', js)):
    need(all(ord(c) < 128 for c in t), n + ': ASCII only')
    need(len(t.encode()) < 30000, n + ' too big')
    need(not re.search(r'font-size:\s*(\d|1[0-2])(\.\d+)?px', t), n + ': nothing under 13px')
need(not re.search(r'gradient|glow', css), 'driver-trip.css: no gradient or glow')
if bad:
    print('FAIL driver D4:'); [print(' -', b) for b in bad]; sys.exit(1)
print('ok driver D4')
