#!/usr/bin/env python3
"""Ride + admin-chosen colours (Phase 2, colours C3): code guard. The real proof is tests/ui_ride_colors.js (Playwright, run by hand, 17 checks).
Fails on the old code: no js/etel-colors.js, Ride does not load it, Ride blue is hard-coded."""
import os, re, sys
D = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..')
def rd(p):
    with open(os.path.join(D, p), encoding='utf-8') as f: return f.read()
bad = []
def need(c, m):
    if not c: bad.append(m)
js = rd('js/etel-colors.js'); css = rd('css/ride-colors.css'); frame = rd('css/ride-frame.css'); idx = rd('ride/index.html'); bk = rd('js/ride-book-simple.js'); sw = rd('sw.js')
need('src="../js/etel-colors.js?v=' in idx, 'ride/index.html must load etel-colors.js')
need(0 < idx.find('etel-colors.js') < idx.find('ride-bundle.css'), 'etel-colors.js must load in the head, before the css (no flash of the old colour)')
need('ride-colors.css' in idx and idx.find('ride-colors.css') > idx.find('ride-frame.css'), 'ride-colors.css must load after ride-frame.css')
for k in ('get_brand_colors', 'etel_brand_colors_v1', 'data-brand-primary', 'data-brand-accent', 'catch', 'visibilitychange', 'no-store'):
    need(k in js, 'etel-colors.js is missing: ' + k)
need("^--[a-z0-9-]+$" in js and '#[0-9A-Fa-f]{6}' in js, 'etel-colors.js must accept only --names and #RRGGBB values')
need('localStorage' in js and 'try' in js, 'etel-colors.js must survive a missing localStorage')
for n, t in (('etel-colors.js', js), ('ride-colors.css', css)):
    need(all(ord(c) < 128 for c in t), n + ': ASCII only'); need(len(t.encode()) < 30000, n + ' too big')
for k in ('--rf-blue:var(--brand-accent,#1F7BFF)', '--rf-blue:var(--brand-accent,#4D94FF)', 'var(--brand-accent-text,#1368E8)', 'var(--brand-accent-text,#7DB1FF)'):
    need(k in frame, 'ride-frame.css must use the admin colour with the old colour as fallback: ' + k)
need('var(--brand-accent-text,#0B4FB3)' in bk and 'var(--brand-accent-text,#8DB8FF)' in bk, 'ride-book-simple.js: More options must use the admin colour with fallback')
need('html[data-brand-primary]' in css and '--brand-on-primary' in css, 'ride-colors.css: the main button must follow --brand-primary with its on-colour')
need(not re.search(r'gradient\(', css), 'ride-colors.css: no gradient')
m = re.search(r"CACHE_NAME\s*=\s*'etel-v(\d+)'", sw)
need(m and int(m.group(1)) >= 392, 'sw.js CACHE_NAME must be etel-v392 or newer')
for f, v in (('etel-colors.js', '?v=2'), ('ride-colors.css', '?v=1'), ('ride-frame.css', '?v=2'), ('ride-book-simple.js', '?v=4')):
    need(f + v in idx, 'ride/index.html: %s must be %s' % (f, v))
if bad:
    print('FAIL check_ride_colors'); [print(' - ' + b) for b in bad]; sys.exit(1)
print('OK check_ride_colors')
