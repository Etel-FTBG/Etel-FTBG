#!/usr/bin/env python3
"""Map pin screen (rider + driver): code guard. Real proof: tests/ui_pin_pick.js (browser, mocked Google Maps, by hand).
Fails on the old code: no shared pin screen, no rider button, no driver link."""
import os, re, sys
D = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..')
def rd(p):
    with open(os.path.join(D, p), encoding='utf-8') as f: return f.read()
bad = []
def need(c, m):
    if not c: bad.append(m)
core = rd('js/etel-pin-pick.js'); css = rd('css/etel-pin-pick.css'); rj = rd('js/ride-pin-pick.js'); rc = rd('css/ride-pin-pick.css'); dj = rd('js/driver-pin-pick.js')
ride = rd('ride/index.html'); drv = rd('driver/index.html'); sw = rd('sw.js')
for k in ('EtelPinPick', 'AutocompleteService', 'Geocoder', 'dragstart', 'idle', 'componentRestrictions', 'Escape', 'aria-modal', 'outside'):
    need(k in core, 'etel-pin-pick.js must use ' + k)
need('\\u' in core and '\\u' in rj and '\\u' in dj, 'Amharic drafts (as \\u escapes) missing')
for n, t in (('etel-pin-pick.js', core), ('ride-pin-pick.js', rj), ('driver-pin-pick.js', dj), ('etel-pin-pick.css', css), ('ride-pin-pick.css', rc)):
    need(all(ord(c) < 128 for c in t), n + ': ASCII only')
    need(len(t.encode()) < 30000, n + ': too big')
    need('%' not in t or n.endswith('.css'), n + ': no % in JS')
need(not re.search(r'font-size:\s*(\d|1[0-2])(\.\d+)?px', css), 'etel-pin-pick.css: nothing under 13px')
need(not re.search(r'gradient|glow|#(f00|ff0000|e53935)\b', css, re.I), 'etel-pin-pick.css: no gradient, glow or red')
need('light-mode' in css and 'data-etel-theme' in css, 'etel-pin-pick.css: light and dark for both apps')
need('onclick=' not in core + rj + dj, 'no inline handlers')
need('window.setPickup' in rj and 'window.setDropoff' in rj, 'ride-pin-pick.js must call setPickup / setDropoff')
need('navigateTo' in dj, 'driver-pin-pick.js must call navigateTo')
need('etel-pin-pick.css' in ride and 'etel-pin-pick.js' in ride and 'ride-pin-pick.js' in ride and 'ride-pin-pick.css' in ride, 'ride/index.html must load the pin files')
need('etel-pin-pick.css' in drv and 'etel-pin-pick.js' in drv and 'driver-pin-pick.js' in drv, 'driver/index.html must load the pin files')
m = re.search(r"CACHE_NAME\s*=\s*'etel-v(\d+)'", sw); need(m and int(m.group(1)) >= 414, 'sw.js CACHE_NAME must be etel-v414 or higher')
for s in ('Search a place', 'Finding the address...', 'Navigate here', 'Find a place', 'Satellite view'):
    need(s in rd('i18n/om.js'), 'i18n/om.js lacks "%s" (run tools/i18n/build_langs.py)' % s)
if bad:
    print('check_pin_pick: FAILED'); [print('  - ' + b) for b in bad]; sys.exit(1)
print('check_pin_pick: OK')
