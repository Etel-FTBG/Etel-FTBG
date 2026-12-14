#!/usr/bin/env python3
"""Driver app: NO fee percent anywhere (Dagi, 14 Dec 2026; this guard replaces the 4 Dec "live rate" one).
The Earnings card says "Etel share" and "You keep" (no number); js/driver-fee-label.js only keeps the old span <span id="kpi-fee-pct"> empty and
never reads the commission rate. The tests/ci/check_driver_d0.py guard covers the rest of the driver app."""
import os, re, sys
R = os.path.join(os.path.dirname(__file__), '..', '..', '..')
def rd(p): return open(os.path.join(R, p), encoding='utf-8').read()
bad = []
h = rd('delivery/driver/index.html')
if re.search(r'Platform fee|Net earnings|\(5%\)|\(95%\)', h): bad.append('driver/index.html still shows a fee percent or "Platform fee"')
if not re.search(r'Etel share<span id="kpi-fee-pct"></span>', h): bad.append('driver/index.html: label must be "Etel share" + <span id="kpi-fee-pct">')
if 'js/driver-fee-label.js' not in h: bad.append('driver/index.html does not load js/driver-fee-label.js')
s = rd('delivery/js/driver-fee-label.js')
if 'driver_get_commission' in s or '%' in s: bad.append('driver-fee-label.js must not read the rate or write a percent')
if re.search(r'[^\x00-\x7f]', s): bad.append('driver-fee-label.js must be ASCII only')
if bad:
    print('FAIL check_driver_fee_label:\n - ' + '\n - '.join(bad)); sys.exit(1)
print('ok check_driver_fee_label')
