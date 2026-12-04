#!/usr/bin/env python3
"""Etel Madeya home page (4 Dec 2026): the big Madeya badge above "Welcome" in the turning gold ring (same ring as the ETEL Group page).
The badge picture exists and is a real image; the home page puts the ring block BEFORE the page title; index.php loads the css with a ?v= number;
the css has the 6-dot ring, a spin animation, and stops it for prefers-reduced-motion; the script that draws the page has a ?v= number."""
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
if body.count('--a:') != 6: bad.append('the ring needs 6 dots, found %d' % body.count('--a:'))
if 'assets/img/etel-madeya-badge.webp' not in body or ' alt="Etel Madeya' not in body: bad.append('the badge img needs its src and an alt text')
ix = rd('EtelMadeya/index.php')
if 'assets/img/etel-logo.png' in ix: bad.append('index.php (header and footer) must not use the old etel-logo.png any more')
if ix.count('src="assets/img/etel-madeya-badge.webp"') != 2: bad.append('index.php: the header AND the footer logo must use etel-madeya-badge.webp')
if not re.search(r'assets/css/madeya-hero-ring\.css\?v=\d+', ix): bad.append('index.php must load madeya-hero-ring.css with a ?v= number')
if not re.search(r'driver-app-r8\.js\?v=([3-9]|\d\d)', ix): bad.append('driver-app-r8.js ?v= must be 3 or higher')
css = rd('EtelMadeya/assets/css/madeya-hero-ring.css')
for must in ('.logo > .logo-img[src*="etel-madeya-badge"]', '.footer .logo > .logo-img', '@keyframes mad-ring-spin', 'animation: mad-ring-spin', 'prefers-reduced-motion', '.mad-hero-ring i::after'):
    if must not in css: bad.append('madeya-hero-ring.css must contain ' + must)
if bad:
    print('FAIL check_madeya_hero_ring:\n - ' + '\n - '.join(bad)); sys.exit(1)
print('ok check_madeya_hero_ring')
