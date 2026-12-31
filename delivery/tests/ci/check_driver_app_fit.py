#!/usr/bin/env python3
"""Driver app small screen fixes (31 Dec 2026): code guard. The real proof is tests/ui_driver_app_fit.js (run by hand, Playwright).
Fails on the old code: no driver-app-fit files, no "Go offline" in the menu, the test week card not read again after the driver list changes."""
import os, re, sys
D = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..')
def rd(p):
    p = os.path.join(D, p)
    if not os.path.exists(p): return ''
    with open(p, encoding='utf-8') as f: return f.read()
bad = []
def need(c, m):
    if not c: bad.append(m)
idx = rd('driver/index.html'); css = rd('css/driver-app-fit.css'); js = rd('js/driver-app-fit.js'); frame = rd('js/driver-frame.js'); adm = rd('js/admin-etel-driver.js')
need('driver-app-fit.css?v=2' in idx and 'driver-app-fit.js?v=2' in idx, 'driver/index.html must load driver-app-fit.css and .js')
need(all(idx.rfind('driver-app-fit.css') > idx.rfind(f) for f in ('driver-frame.css', 'driver-trip.css', 'driver-w0.css')), 'driver-app-fit.css must load after the files it corrects')
need(re.search(r'\.m3d-rot\s*\{\s*transform:\s*none !important', css), 'the vehicle on the map must not be turned')
need('html.etel-in-app body .drv-topbar' in css, 'inside the ETEL app the top edge must not be added twice')
need(re.search(r'body\.light-mode \.drv-topbar[^{]*body:not\(\.light-mode\) \.drv-topbar \{ background: transparent !important', css), 'no coloured band behind the header buttons, light and dark')
need('keyboardShortcuts: false' in js, 'the "Keyboard shortcuts" line on the map must be off on phones')
need("'d1-offline-go'" in frame and 'confirmGoOffline' in frame, 'the menu must have "Go offline": the header button is hidden on phones')
need(re.search(r'add_phone \|\| body\.remove_id\)\) window\.ETELDriverWeek\.load', adm), 'admin: read the test week again after the driver list changes')
for n, t in (('css', css), ('js', js)):
    need(t and all(ord(c) < 128 for c in t) and len(t) < 30000, 'driver-app-fit.%s: ASCII only, small' % n)
if bad:
    print('FAIL check_driver_app_fit'); [print(' -', b) for b in bad]; sys.exit(1)
print('ok check_driver_app_fit')
