#!/usr/bin/env python3
"""Rider app light-theme colour contrast: code guard. Real proof: tests/ui_ride_contrast.js (browser, every view, pop-up and the side menu, light and dark).
Fails on the old code: the issue / address / favourite / support / settings pop-ups stayed dark boxes with dark text in light."""
import os, re, sys
D = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..')
def rd(p):
    with open(os.path.join(D, p), encoding='utf-8') as f: return f.read()
bad = []
def need(c, m):
    if not c: bad.append(m)
css = rd('css/ride-contrast.css'); idx = rd('ride/index.html'); sw = rd('sw.js')
need('ride-contrast.css?v=1' in idx, 'ride/index.html must load ride-contrast.css')
need(idx.index('ride-contrast.css') > idx.index('ride-light.css'), 'ride-contrast.css must load after ride-light.css')
for m in ('ride-issues-modal', 'ride-addresses-modal', 'ride-address-form-modal', 'ride-referral-modal', 'ride-settings-modal', 'ride-favorites-modal', 'ride-favorite-form-modal', 'ride-messages-modal', 'ride-support-form-modal'):
    need('#' + m in css, 'ride-contrast.css must restyle #' + m + ' in light')
need('data-etel-theme="light"' in css, 'ride-contrast.css: light rules')
need(not re.search(r'font-size:\s*(\d|1[0-2])(\.\d+)?px', css), 'ride-contrast.css: nothing under 13px')
need(not re.search(r'linear-gradient|radial-gradient|glow', css), 'ride-contrast.css: flat colours only')
need(all(ord(c) < 128 for c in css), 'ride-contrast.css: ASCII only')
m = re.search(r"CACHE_NAME\s*=\s*'etel-v(\d+)'", sw); need(m and int(m.group(1)) >= 415, 'sw.js CACHE_NAME must be etel-v415 or higher')
if bad:
    print('check_ride_contrast: FAILED'); [print('  - ' + b) for b in bad]; sys.exit(1)
print('check_ride_contrast: OK')
