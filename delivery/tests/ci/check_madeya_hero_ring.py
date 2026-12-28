#!/usr/bin/env python3
"""Etel Madeya home page, approved new look (26 Dec 2026, picture M10): the big Madeya badge on the navy first-visit block above the
page title (the turning ring of 4 Dec is gone). The badge is a real picture, the header uses it too, and the script has a ?v= number."""
import os, re, sys
R = os.path.join(os.path.dirname(__file__), '..', '..', '..')
rd = lambda p: open(os.path.join(R, p), encoding='utf-8').read()
bad = []
img = os.path.join(R, 'EtelMadeya/assets/img/etel-madeya-badge.webp')
if not os.path.exists(img) or os.path.getsize(img) < 20000: bad.append('EtelMadeya/assets/img/etel-madeya-badge.webp is missing or too small')
elif open(img, 'rb').read(4) != b'RIFF': bad.append('the badge is not a webp file')
js = rd('EtelMadeya/assets/js/driver-app-r8.js')
m = re.search(r'function getHomePage\(\) \{(.*?)\n\}\n', js, re.S)
body = m.group(1) if m else ''
if not body: bad.append('getHomePage() not found')
a, t = body.find('mad-hero'), body.find('page-title')
if a < 0 or t < 0 or a > t: bad.append('the ring block (mad-hero) must come before the page title in getHomePage()')
if 'assets/img/etel-madeya-badge.webp' not in body or ' alt="Etel-Madeya' not in body: bad.append('the badge img needs its src and an alt text')
ix = rd('EtelMadeya/index.php')
if 'assets/img/etel-logo.png' in ix + rd('EtelMadeya/includes/driver_frame.php'): bad.append('the driver page must not use the old etel-logo.png any more')
if 'src="assets/img/etel-madeya-badge.webp"' not in rd('EtelMadeya/includes/driver_frame.php'): bad.append('the header logo must use etel-madeya-badge.webp')
if not re.search(r'assets/css/madeya-frame-r1\.css\?v=\d+', ix): bad.append('index.php must load madeya-frame-r1.css with a ?v= number')
if not re.search(r'driver-app-r8\.js\?v=([5-9]|\d\d)', ix): bad.append('driver-app-r8.js ?v= must be 5 or higher')
if bad:
    print('FAIL check_madeya_hero_ring:\n - ' + '\n - '.join(bad)); sys.exit(1)
print('ok check_madeya_hero_ring')
