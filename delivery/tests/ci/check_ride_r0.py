#!/usr/bin/env python3
"""Ride app R0 (Phase 2 live bugs): code guard. The real proof is tests/ui_ride_r0.js (run by hand, Playwright).
Fails on the old code: no ride-r0 files, serif font, gold "More options", admin row in the rider page,
a city pill that floats, a saved city that never expires."""
import os, re, sys
D = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..')
def rd(p):
    with open(os.path.join(D, p), encoding='utf-8') as f: return f.read()
bad = []
def need(c, m):
    if not c: bad.append(m)
idx = rd('ride/index.html'); bun = rd('css/ride-bundle.css'); css = rd('css/ride-r0.css'); js = rd('js/ride-r0.js')
bks = rd('js/ride-book-simple.js'); area = rd('js/etel-area.js'); sw = rd('sw.js'); i18n = rd('js/ride-i18n.js')
need('ride-r0.css' in idx and 'ride-r0.js' in idx, 'ride/index.html must load ride-r0.css and ride-r0.js')
need('mp-admin-row' not in idx and "admin.html" not in idx, 'the rider page must not link to the admin page')
need('Cormorant' not in bun, 'ride-bundle.css must not load or use Cormorant Garamond')
need("--g-fb:'Cormorant" not in bun and "--g-fb:'Outfit'" in bun, 'ride-bundle.css --g-fb must be Outfit')
need('#E5C76B' not in bks.split("s.textContent")[1].split("document.head")[0], 'More options must not be pale gold')
need('data-chip-in=".ride-logo-wrap' in idx, 'etel-area.js must put the city pill inside the ride header')
need('MANUAL_MS' in area, 'etel-area.js: a hand-picked city must expire (GPS wins after that)')
for sel in ('#etel-refresh-btn', '#etel-apps-btn', '#etel-help-fab'):
    need(sel in css, 'ride-r0.css must hide ' + sel)
for i in ('r0-refresh', 'r0-apps', 'r0-theme', 'r0-help'):
    need('id="%s"' % i in idx and i in js, 'menu row %s missing' % i)
need('onclick=' not in js and '.onclick' not in js, 'ride-r0.js: no inline handlers')
for n, t in (('ride-r0.css', css), ('ride-r0.js', js)):
    need(all(ord(c) < 128 for c in t), n + ': ASCII only (use escapes)')
    need(len(t.encode()) < 30000, n + ' too big')
    need(not re.search(r'font-size:\s*(1[0-2](\.\d+)?|[0-9](\.\d+)?)px', t), n + ': nothing under 13px')
need(not re.search(r'gradient|box-shadow:[^;]*rgba\([^)]*,\s*\.[3-9]', css), 'ride-r0.css: no gradient or glow')
for k in ('Refresh the app', 'ETEL apps', 'Dark or light screen', 'Help and support'):
    need('"%s"' % k in i18n, 'ride-i18n.js: Amharic draft missing for ' + k)
for f, v in (('ride-r0.css', '?v=1'), ('ride-r0.js', '?v=1'), ('ride-book-simple.js', '?v=3'), ('etel-area.js', '?v=8'), ('ride-bundle.css', '?v=1.5'), ('ride-i18n.js', '?v=14')):
    need(f + v in idx, 'ride/index.html: %s must be %s' % (f, v))
m = re.search(r"CACHE_NAME\s*=\s*'etel-v(\d+)'", sw)
need(m and int(m.group(1)) >= 389, 'sw.js CACHE_NAME must be etel-v389 or newer')
if bad:
    print('FAIL check_ride_r0'); [print(' -', b) for b in bad]; sys.exit(1)
print('ok check_ride_r0')
