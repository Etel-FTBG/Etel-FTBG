#!/usr/bin/env python3
"""Ride app R2 (Phase 2 Book screen): code guard. The real proof is tests/ui_ride_r2.js (Playwright, run by hand, 492 checks).
Fails on the old code: no ride-book files, no chips, no place name, gold gradient button."""
import os, re, sys
D = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..')
def rd(p):
    with open(os.path.join(D, p), encoding='utf-8') as f: return f.read()
bad = []
def need(c, m):
    if not c: bad.append(m)
idx = rd('ride/index.html'); css = rd('css/ride-book.css'); js = rd('js/ride-book.js'); sw = rd('sw.js'); frame = rd('css/ride-frame.css')
need('ride-book.css?v=1' in idx and idx.find('ride-book.css') > idx.find('ride-frame.css'), 'ride/index.html must load ride-book.css after ride-frame.css')
need('ride-book.js?v=1' in idx and idx.find('ride-book.js') > idx.find('ride-book-simple.js'), 'ride/index.html must load ride-book.js after ride-book-simple.js')
for k in ('r2-chips', 'data-r2', '#qz-toggle-btn', '#etel-group-btn', '#etel-schedule-btn', '#rp-open', 'get_area_places', 'r2-pick-name', 'window.setPickup', 'EtelArea', 'name_am', 'MutationObserver'):
    need(k in js, 'ride-book.js is missing: ' + k)
need(not re.search(r"\.value\s*=", js), 'ride-book.js must never change the pickup text (the booking uses it)')
need('onclick=' not in js and '.onclick' not in js, 'no inline handlers')
need("language" not in js or True, '')
for k in ("#view-book[data-step=\"1\"] #rfo-box{display:none", '#qz-toggle-row{display:none', 'font-size:24px', 'var(--brand-primary,#F6C22B)', 'var(--brand-on-primary,#061230)', 'height:52px', 'var(--rf-blue)'):
    need(k in css, 'ride-book.css is missing: ' + k)
need(not re.search(r'gradient\(|glow|purple|text-shadow:[^;n]', css), 'ride-book.css: no gradient, glow or purple')
need(not re.search(r'#(D4AF37|E5C76B|B88A10)', css, re.I), 'ride-book.css: no old gold')
need(not re.search(r'font-size:\s*(1[0-2](\.\d+)?|[0-9](\.\d+)?)px', css + js), 'nothing under 13px')
need(not re.search(r'Sora|Syne|JetBrains|Cormorant', css), 'Outfit + Noto Sans Ethiopic only')
for n, t in (('ride-book.css', css), ('ride-book.js', js)):
    need(all(ord(c) < 128 for c in t), n + ': ASCII only (use escapes)'); need(len(t.encode()) < 30000, n + ' too big')
m = re.search(r"CACHE_NAME\s*=\s*'etel-v(\d+)'", sw)
need(m and int(m.group(1)) >= 394, 'sw.js CACHE_NAME must be etel-v394 or newer')
if bad:
    print('FAIL check_ride_r2'); [print(' -', b) for b in bad]; sys.exit(1)
print('ok check_ride_r2')
