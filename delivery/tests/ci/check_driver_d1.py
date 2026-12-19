#!/usr/bin/env python3
"""Driver app D1 (Phase 2 frame): code guard. The real proof is tests/ui_driver_d1.js (run by hand, Playwright).
Fails on the old code: no driver-frame files, a tab called "Pull" / "Requests" / "Earnings", the floating buttons not hidden, SOS always on."""
import os, re, sys
D = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..')
def rd(p):
    with open(os.path.join(D, p), encoding='utf-8') as f: return f.read()
bad = []
def need(c, m):
    if not c: bad.append(m)
idx = rd('driver/index.html'); css = rd('css/driver-frame.css'); js = rd('js/driver-frame.js'); pull = rd('js/driver-pull.js'); sw = rd('sw.js'); i18n = rd('js/driver-i18n.js')
need('driver-frame.css' in idx and 'driver-frame.js' in idx, 'driver/index.html must load driver-frame.css and driver-frame.js')
need(idx.index('driver-frame.css') > idx.index('driver-d0.css'), 'driver-frame.css must load after driver-d0.css')
need('data-chip-in=".drv-topbar"' in idx and 'etel-area.js?v=8' in idx, 'etel-area.js v8 must put the city pill in .drv-topbar')
need("tab: 'Offers'" in pull and "tab: 'Pull'" not in pull, 'driver-pull.js: the tab is called Offers')
need('data-i18n="nav_requests">Home<' in idx and 'data-i18n="nav_money">Money<' in idx, 'driver/index.html: tabs are Home and Money')
for sel in ('#etel-refresh-btn', '#etel-apps-btn', '#etel-help-fab', '#drv-map-expand-btn', '#theme-toggle-btn'):
    need(sel in css, 'driver-frame.css must hide ' + sel)
need('data-d1-trip' in css and 'data-d1-trip' in js and 'DRV.activeRide' in js, 'SOS must show only during a trip')
for i in ('d1-refresh', 'd1-apps', 'd1-theme', 'd1-map', 'd1-help', 'd1-exit'):
    need("'%s'" % i in js, 'menu row %s missing' % i)
for k in ('Refresh the app', 'ETEL apps', 'Dark or light screen', 'Full map', 'Help and support', 'Offers', 'Home', 'Money'):
    need("'%s'" % k in i18n, 'driver-i18n.js: Amharic draft missing for ' + k)
need('onclick=' not in js and '.onclick' not in js, 'driver-frame.js: no inline handlers')
for n, t in (('driver-frame.css', css), ('driver-frame.js', js)):
    need(all(ord(c) < 128 for c in t), n + ': ASCII only')
    need(len(t.encode()) < 30000, n + ' too big')
    need(not re.search(r'font-size:\s*(\d|1[0-2])(\.\d+)?px', t), n + ': nothing under 13px')
need(not re.search(r'gradient|glow', css), 'driver-frame.css: no gradient or glow')
need('driver-frame.css?v=3' in idx and 'driver-frame.js?v=1' in idx and 'driver-pull.js?v=3' in idx and 'driver-i18n.js?v=11' in idx, 'driver/index.html: ?v= of the changed files')
m = re.search(r"CACHE_NAME\s*=\s*'etel-v(\d+)'", sw)
need(m and int(m.group(1)) >= 407, 'sw.js CACHE_NAME must be etel-v407 or newer')
if bad:
    print('FAIL check_driver_d1'); [print(' -', b) for b in bad]; sys.exit(1)
print('ok check_driver_d1')
