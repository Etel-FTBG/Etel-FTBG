#!/usr/bin/env python3
"""Ride app R4 (Phase 2 "No driver near you", picture 3): code guard. The real proof is tests/ui_ride_r4.js (Playwright, run by hand).
Fails on the old code: no ride-nodriver files, nothing in the page loads them."""
import os, re, sys
D = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..')
def rd(p):
    with open(os.path.join(D, p), encoding='utf-8') as f: return f.read()
bad = []
def need(c, m):
    if not c: bad.append(m)
idx = rd('ride/index.html'); css = rd('css/ride-nodriver.css'); js = rd('js/ride-nodriver.js'); vl = rd('js/ride-vehicle-list.js'); sw = rd('sw.js')
need('ride-nodriver.css?v=2' in idx and idx.find('ride-nodriver.css') > idx.find('ride-choose.css'), 'ride/index.html must load ride-nodriver.css after ride-choose.css')
need('ride-nodriver.js?v=2' in idx and idx.find('ride-nodriver.js') > idx.find('ride-choose.js'), 'ride/index.html must load ride-nodriver.js after ride-choose.js')
need('ride-vehicle-list.js?v=10' in idx, 'ride/index.html must load ride-vehicle-list.js?v=10')
for k in ('vtype-chip-disabled', 'data-r4', 'r4-none', 'r4-again', 'r4-msg', 'EtelVehicleInfo', 'MutationObserver', 'role', 'etel:lang'):
    need(k in js, 'ride-nodriver.js is missing: ' + k)
need('EtelVehicleInfo' in vl and 'driver_availability' in vl, 'ride-vehicle-list.js must offer EtelVehicleInfo.check (reads driver_availability)')
for k in ('html[data-r4="none"]', 'var(--brand-primary,#F6C22B)', 'var(--brand-on-primary,#061230)', 'height:52px', 'min-height:44px', '#etel-schedule-btn', '#r3-request' if False else '#r3-bar'):
    need(k in css, 'ride-nodriver.css is missing: ' + k)
need(not re.search(r'gradient\(|glow|purple|text-shadow:[^;n]', css), 'ride-nodriver.css: no gradient, glow or purple')
need(not re.search(r'font-size:\s*(1[0-2](\.\d+)?|[0-9](\.\d+)?)px', css + js), 'nothing under 13px')
need(not re.search(r'Sora|Syne|JetBrains|Cormorant', css), 'Outfit + Noto Sans Ethiopic only')
need(not re.search(r'[\U0001F300-\U0001FAFF☀-➿]', css + js), 'no emoji')
need('onclick=' not in js, 'no inline handlers')
for n, t in (('ride-nodriver.css', css), ('ride-nodriver.js', js)):
    need(len(t.encode()) < 30000, n + ' too big')
m = re.search(r"CACHE_NAME\s*=\s*'etel-v(\d+)'", sw)
need(m and int(m.group(1)) >= 398, 'sw.js CACHE_NAME must be etel-v398 or newer')
if bad:
    print('FAIL check_ride_r4'); [print(' -', b) for b in bad]; sys.exit(1)
print('ok check_ride_r4')
