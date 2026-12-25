#!/usr/bin/env python3
"""Ride address search: near the rider first, and the REAL place name in front (Google Maps style). Code guard. Real proof: tests/ui_ride_place_search.js (browser, fake map objects).
Fails on the old code: no ride-place-search.js, the setters wrapped only once (lost when another script replaced them), no nearest-place name lookup."""
import os, re, sys
D = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..')
def rd(p):
    with open(os.path.join(D, p), encoding='utf-8') as f: return f.read()
bad = []
def need(c, m):
    if not c: bad.append(m)
idx = rd('ride/index.html'); s = rd('js/ride-place-search.js'); a = rd('js/ride-address-fix.js'); pp = rd('js/etel-pin-pick.js'); dr = rd('js/ride-drop.js')
need('ride-address-fix.js?v=4' in idx and 'ride-place-search.js?v=1' in idx, 'ride/index.html must load ride-address-fix.js?v=4 and ride-place-search.js?v=1')
need(idx.index('ride-place-search.js') > idx.index('ride-address-fix.js'), 'ride-place-search.js must load after ride-address-fix.js')
need('etel-pin-pick.js?v=2' in idx and 'ride-drop.js?v=2' in idx, 'ride/index.html: etel-pin-pick.js?v=2 and ride-drop.js?v=2')
for k in ('setOptions', 'strictBounds', 'bounds', 'place_changed', 'address_components', '__etelShortCode'):
    need(k in s, 'ride-place-search.js must use ' + k)
need('strictBounds: false' in s, 'ride-place-search.js: the bias must be soft (strictBounds false)')
for k in ('nearbySearch', 'setTimeout(keep', '__etelPlaceLabel', 'POI_TYPES', 'inside'):
    need(k in a, 'ride-address-fix.js must have ' + k)
need("wrap('setPickup'" in a and "wrap('setDropoff'" in a, "ride-address-fix.js must keep wrap('setPickup' ...) and wrap('setDropoff' ...)")
need('__etelPlaceLabel' in pp, 'etel-pin-pick.js must ask window.__etelPlaceLabel for the real place name')
need('locationBias' in dr and '__etelPlaceSearchBias' in dr, 'ride-drop.js: the change-drop-off search must look near the rider')
for n, t in (('ride-place-search.js', s), ('ride-address-fix.js', a)):
    need(not re.search(r'\bon(click|change|submit)=', t), n + ': no inline handlers')
    need(len(t.encode()) < 30000, n + ': under 30KB')
m = re.search(r"CACHE_NAME\s*=\s*'etel-v(\d+)'", rd('sw.js')); need(m and int(m.group(1)) >= 455, 'sw.js CACHE_NAME must be etel-v455 or higher')
if bad:
    print('check_ride_place_search: FAILED'); [print('  - ' + b) for b in bad]; sys.exit(1)
print('check_ride_place_search: OK')
