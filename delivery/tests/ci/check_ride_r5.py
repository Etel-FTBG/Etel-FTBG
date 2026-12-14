#!/usr/bin/env python3
"""Ride app R5 (Phase 2 pictures 6, 4, 7: Finding your driver / Driver on the way / On the trip): code guard. The real proof is tests/ui_ride_r5.js (Playwright, run by hand).
Fails on the old code: no ride-trip files, nothing in the page loads them."""
import os, re, sys
D = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..')
def rd(p):
    with open(os.path.join(D, p), encoding='utf-8') as f: return f.read()
bad = []
def need(c, m):
    if not c: bad.append(m)
idx = rd('ride/index.html'); css = rd('css/ride-trip.css'); js = rd('js/ride-trip.js'); sw = rd('sw.js')
need('ride-trip.css?v=1' in idx and idx.find('ride-trip.css') > idx.find('ride-nodriver.css'), 'ride/index.html must load ride-trip.css after ride-nodriver.css')
need(re.search(r'ride-trip.js\?v=[1-9]', idx) and idx.find('ride-trip.js') > idx.find('ride-nodriver.js'), 'ride/index.html must load ride-trip.js after ride-nodriver.js')
for k in ('data-r5', 'r5-s', 'r5-a', 'showCancelReasons', 'callDriver', 'RideChat', 'etel-share-trip-btn', 'EtelSafety', 'showRideIssues', 'showRoutePath', 'openDriverModal', 'etel-pin-card', 'MutationObserver', 'etel:lang', 'progressbar', 'role="status"'):
    need(k in js or k.replace('"', "'") in js, 'ride-trip.js is missing: ' + k)
for k in ('html[data-r5', 'var(--rf-blue', 'var(--rf-t', 'min-height:44px', 'min-height:60px', '#etel-pin-card'):
    need(k in css, 'ride-trip.css is missing: ' + k)
need(not re.search(r'gradient\(|glow|purple|text-shadow:[^;n]', css), 'ride-trip.css: no gradient, glow or purple')
need(not re.search(r'font(-size)?:\s*(\d+\s+)?(1[0-2](\.\d+)?|[0-9](\.\d+)?)px', css + js), 'nothing under 13px')
need(not re.search(r'Sora|Syne|JetBrains|Cormorant', css), 'Outfit + Noto Sans Ethiopic only')
need(not re.search(r'[\U0001F300-\U0001FAFF☀-➿]', css + js), 'no emoji')
need('onclick=' not in js and 'eval(' not in js, 'no inline handlers, no eval')
for n, t in (('ride-trip.css', css), ('ride-trip.js', js)):
    need(len(t.encode()) < 30000, n + ' too big')
m = re.search(r"CACHE_NAME\s*=\s*'etel-v(\d+)'", sw)
need(m and int(m.group(1)) >= 399, 'sw.js CACHE_NAME must be etel-v399 or newer')
if bad:
    print('FAIL check_ride_r5'); [print(' -', b) for b in bad]; sys.exit(1)
print('ok check_ride_r5')
