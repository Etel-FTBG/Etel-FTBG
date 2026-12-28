#!/usr/bin/env python3
"""Driver app D5 (Phase 2 On the trip + collect the fare): code guard. The real proof is tests/ui_driver_d5.js (run by hand, Playwright).
Fails on the old code: no driver-ontrip files, the old meter card the only trip screen, a fee percent, an emoji, text that the language walker cannot translate."""
import os, re, sys
D = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..')
def rd(p):
    with open(os.path.join(D, p), encoding='utf-8') as f: return f.read()
bad = []
def need(c, m):
    if not c: bad.append(m)
idx = rd('driver/index.html'); css = rd('css/driver-ontrip.css'); js = rd('js/driver-ontrip.js')
need('driver-ontrip.css' in idx and 'driver-ontrip.js' in idx, 'driver/index.html must load driver-ontrip.css and driver-ontrip.js')
need(idx.index('driver-ontrip.css') > idx.index('driver-trip.css'), 'driver-ontrip.css must load after driver-trip.css')
need('driver-ontrip.css?v=5' in idx and 'driver-ontrip.js?v=3' in idx, 'driver/index.html: ?v= of the new files')
need('max-width:899px' not in css and 'min-width:900px' in css, 'driver-ontrip.css: styled at every width, centred on wide screens')
for k in ('End trip', 'Price now', 'Open in Maps', 'Call', 'Message', 'Cancel', 'Collect', 'Trip done', 'You keep'):
    need("'%s'" % k in js, 'driver-ontrip.js: text missing: ' + k)
need('\\u' in js, 'driver-ontrip.js: Amharic draft (as \\u escapes) missing')
for call in ('arrivedRide', 'toggleWaitFee', 'navigateTo', 'cancelRide', 'RideChat', 'showRoutePath', 'driver_get_commission', 'meter-fare', 'meter-km', 'wait-status-text'):
    need(call in js, 'driver-ontrip.js must use ' + call)
need('onclick=' not in js and '.onclick' not in js, 'driver-ontrip.js: no inline handlers')
need('%' not in js, 'driver-ontrip.js: no fee percent (and no % operator)')
need("'Cash received'" in js and 'driver_cash_received' in js and 'data-a="cashin"' in js, 'driver-ontrip.js: a Cash received button on a cash trip that calls driver_cash_received (28 Dec 2026)')
need("setAttribute('data-no-i18n', '')" not in js, 'driver-ontrip.js: the sheet itself must stay translatable (Oromo, Tigrinya, Somali); only numbers get data-no-i18n')
for n in ('driver-home.js', 'driver-trip.js'):
    need("setAttribute('data-no-i18n', '')" not in rd('js/' + n), n + ': the sheet itself must stay translatable (Oromo, Tigrinya, Somali)')
need('data-d5' in css and 'active-ride-container' in css and 'dn-panel' in css, 'driver-ontrip.css: the old card and nav strip must be hidden by html[data-d5]')
need('position:sticky' in css, 'End trip must stay on screen (sticky)')
for n, t in (('driver-ontrip.css', css), ('driver-ontrip.js', js)):
    need(all(ord(c) < 128 for c in t), n + ': ASCII only')
    need(len(t.encode()) < 30000, n + ' too big')
    need(not re.search(r'font-size:\s*(\d|1[0-2])(\.\d+)?px', t), n + ': nothing under 13px')
need(not re.search(r'gradient|glow', css), 'driver-ontrip.css: no gradient or glow')
# light-theme contrast fixes (tests/ui_driver_contrast.js is the real proof)
cc = rd('css/driver-contrast.css')
need('driver-contrast.css?v=1' in idx and idx.index('driver-contrast.css') > idx.index('driver-ontrip.css'), 'driver/index.html must load driver-contrast.css after driver-ontrip.css')
need('light-mode' in cc and 'drv-note-bar' in cc, 'driver-contrast.css: light-mode fixes and the note bar')
need('drv-note-bar' in rd('js/driver-commission-note.js'), 'driver-commission-note.js: the launch bar needs the class drv-note-bar (white text on navy)')
need(all(ord(c) < 128 for c in cc) and not re.search(r'gradient|glow', cc), 'driver-contrast.css: ASCII, flat')
if bad:
    print('FAIL driver D5:'); [print(' -', b) for b in bad]; sys.exit(1)
print('ok driver D5')
