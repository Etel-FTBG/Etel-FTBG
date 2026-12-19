#!/usr/bin/env python3
"""Driver D6 Money: code guard. Real proof: tests/ui_driver_money.js (browser, mocked API, by hand).
Fails on the old code: no new Money top, no rows, the old cards all stacked open."""
import os, re, sys
D = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..')
def rd(p):
    with open(os.path.join(D, p), encoding='utf-8') as f: return f.read()
bad = []
def need(c, m):
    if not c: bad.append(m)
js = rd('js/driver-money.js'); css = rd('css/driver-money.css'); idx = rd('driver/index.html'); sw = rd('sw.js')
need('driver-money.css?v=2' in idx and 'driver-money.js?v=1' in idx, 'driver/index.html must load driver-money.css and driver-money.js (pins css ?v=2, js ?v=1)')
need(idx.index('driver-money.css') < idx.index('driver-contrast.css'), 'driver-money.css must load before driver-contrast.css')
for k in ('driver_get_statement', 'openCashoutModal', 'etel-debt-note-money', 'drv-stmt-card', 'fuel-management-card', 'kpi-dashboard-card', 'etel-money-card', 'd6-hide', 'aria-expanded', 'role="img"'):
    need(k in js, 'driver-money.js must use ' + k)
need('\\u' in js, 'driver-money.js: Amharic draft (as \\u escapes) missing')
need('%' not in js, 'driver-money.js: no % (no fee percent, no modulo)')
need('onclick=' not in js and '.onclick' not in js, 'driver-money.js: no inline handlers')
for n, t in (('driver-money.js', js), ('driver-money.css', css)):
    need(all(ord(c) < 128 for c in t), n + ': ASCII only'); need(len(t.encode()) < 30000, n + ': too big')
need(not re.search(r'font-size:\s*(\d|1[0-2])(\.\d+)?px', css), 'driver-money.css: nothing under 13px')
need(not re.search(r'gradient|glow', css), 'driver-money.css: no gradient or glow')
need('light-mode' in css and 'd6-old' in css and 'd6-hide' in css, 'driver-money.css: light mode, old cards hidden')
m = re.search(r"CACHE_NAME\s*=\s*'etel-v(\d+)'", sw); need(m and int(m.group(1)) >= 417, 'sw.js CACHE_NAME must be etel-v417 or higher')
for s in ('Fuel log', 'Weekly statement', 'Cash out', 'Etel balance', 'Your performance'):
    need(s in rd('i18n/om.js'), 'i18n/om.js lacks "%s" (run tools/i18n/build_langs.py)' % s)
if bad:
    print('check_driver_money: FAILED'); [print('  - ' + b) for b in bad]; sys.exit(1)
print('check_driver_money: OK')
