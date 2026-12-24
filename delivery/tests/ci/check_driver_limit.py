#!/usr/bin/env python3
"""Driver D9 Over the cash limit: code guard. Real proof: tests/ui_driver_limit.js (browser, mocked API, by hand).
Fails on the old code: no limit card, only the plain debt bar with a small Pay now."""
import os, re, sys
D = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..')
def rd(p):
    with open(os.path.join(D, p), encoding='utf-8') as f: return f.read()
bad = []
def need(c, m):
    if not c: bad.append(m)
js = rd('js/driver-limit.js'); css = rd('css/driver-limit.css'); idx = rd('driver/index.html'); sw = rd('sw.js'); tu = rd('js/driver-topup.js'); dn = rd('js/driver-debt-note.js')
need('driver-limit.css?v=1' in idx and 'driver-limit.js?v=1' in idx, 'driver/index.html must load driver-limit.css and driver-limit.js (pins ?v=1)')
need(idx.index('driver-limit.css') < idx.index('driver-contrast.css'), 'driver-limit.css must load before driver-contrast.css')
need('driver-topup.js?v=2' in idx and 'driver-debt-note.js?v=3' in idx, 'driver/index.html must load driver-topup.js?v=2 and driver-debt-note.js?v=3')
for k in ('etel:debt', 'etel:debt-check', 'driver_topup_ways', 'openEtelMoneyTopup', 'role', 'radiogroup', 'aria-checked', 'd9-blocked', 'data-no-i18n', 'd2-slot-debt', 'd6-slot-debt'):
    need(k in js, 'driver-limit.js must use ' + k)
need('\\u' in js, 'driver-limit.js: Amharic draft (as \\u escapes) missing')
need('%' not in js, 'driver-limit.js: no % (no fee percent, no modulo)')
need('onclick=' not in js and '.onclick' not in js, 'driver-limit.js: no inline handlers')
need('etel:debt-check' in dn, 'driver-debt-note.js must listen for etel:debt-check')
need('function openTopUp(pre)' in tu and 'pre.way' in tu and 'pre.amount' in tu, 'driver-topup.js: openTopUp must take { way, amount }')
for n, t in (('driver-limit.js', js), ('driver-limit.css', css)):
    need(all(ord(c) < 128 for c in t), n + ': ASCII only'); need(len(t.encode()) < 30000, n + ': too big')
need(not re.search(r'font-size:\s*(\d|1[0-2])(\.\d+)?px', css), 'driver-limit.css: nothing under 13px')
need(not re.search(r'gradient|glow', css), 'driver-limit.css: no gradient or glow')
need('light-mode' in css and 'd9-blocked' in css and 'etel-debt-note' in css, 'driver-limit.css: light mode, plain bar hidden while blocked')
m = re.search(r"CACHE_NAME\s*=\s*'etel-v(\d+)'", sw); need(m and int(m.group(1)) >= 446, 'sw.js CACHE_NAME must be etel-v446 or higher')
for s in ('Cash trips are paused', 'Pay with', 'Trips paid in the app still come.', 'Mobile money'):
    need(s in rd('i18n/om.js'), 'i18n/om.js lacks "%s" (run tools/i18n/build_langs.py)' % s)
if bad:
    print('check_driver_limit: FAILED'); [print('  - ' + b) for b in bad]; sys.exit(1)
print('check_driver_limit: OK')
