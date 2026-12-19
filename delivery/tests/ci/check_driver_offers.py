#!/usr/bin/env python3
"""Driver D7 Offers: code guard. Real proof: tests/ui_driver_offers.js (browser, mocked API, by hand).
Fails on the old code: no new Offers list, no detail sheet, the old Pull list with emoji and gradients."""
import os, re, sys
D = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..')
def rd(p):
    with open(os.path.join(D, p), encoding='utf-8') as f: return f.read()
bad = []
def need(c, m):
    if not c: bad.append(m)
js = rd('js/driver-offers.js'); css = rd('css/driver-offers.css'); idx = rd('driver/index.html'); sw = rd('sw.js'); pull = rd('js/driver-pull.js')
need('driver-offers.css?v=1' in idx and 'driver-offers.js?v=1' in idx, 'driver/index.html must load driver-offers.css and driver-offers.js (pins ?v=1)')
need(idx.index('driver-offers.css') < idx.index('driver-contrast.css'), 'driver-offers.css must load before driver-contrast.css')
need('driver-pull.js?v=3' in idx, 'driver/index.html must load driver-pull.js?v=3')
for k in ('etel:pull', 'driver_group_mine', 'acceptRide', "'dialog'", "aria-modal", 'Escape', 'data-no-i18n', 'EtelPullRefresh', 'd7-old', "switchPage('requests')"):
    need(k in js, 'driver-offers.js must use ' + k)
need("etel:pull" in pull and 'EtelPullRefresh' in pull, 'driver-pull.js must send the etel:pull event and set EtelPullRefresh')
need('\\u' in js, 'driver-offers.js: Amharic draft (as \\u escapes) missing')
need('%' not in js, 'driver-offers.js: no % (no fee percent, no modulo)')
need('onclick=' not in js and '.onclick' not in js, 'driver-offers.js: no inline handlers')
for n, t in (('driver-offers.js', js), ('driver-offers.css', css)):
    need(all(ord(c) < 128 for c in t), n + ': ASCII only'); need(len(t.encode()) < 30000, n + ': too big')
need(not re.search(r'font-size:\s*(\d|1[0-2])(\.\d+)?px', css), 'driver-offers.css: nothing under 13px')
need(not re.search(r'gradient|glow', css), 'driver-offers.css: no gradient or glow')
need('light-mode' in css and 'd7-old' in css and 'min-width:900px' in css, 'driver-offers.css: light mode, old list hidden, desktop rule')
m = re.search(r"CACHE_NAME\s*=\s*'etel-v(\d+)'", sw); need(m and int(m.group(1)) >= 419, 'sw.js CACHE_NAME must be etel-v419 or higher')
for s in ('Special trips', 'Group trips', 'Take this trip', 'Waiting far from you'):
    need(s in rd('i18n/om.js'), 'i18n/om.js lacks "%s" (run tools/i18n/build_langs.py)' % s)
if bad:
    print('check_driver_offers: FAILED'); [print('  - ' + b) for b in bad]; sys.exit(1)
print('check_driver_offers: OK')
