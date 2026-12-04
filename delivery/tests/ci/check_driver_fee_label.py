#!/usr/bin/env python3
"""Driver app: the "Platform fee" label shows the live rate (4 Dec 2026, audit phase 2).
The driver page must not hard-code "(5%)": the label is "Platform fee" plus an empty <span id="kpi-fee-pct">, filled by the additive
script js/driver-fee-label.js from driver_get_commission. The plain key "Platform fee" must exist in the four dictionaries (am, om, so, ti),
and the page must load the new script and the bumped language script so phones get both."""
import os, re, sys
R = os.path.join(os.path.dirname(__file__), '..', '..', '..')
def rd(p): return open(os.path.join(R, p), encoding='utf-8').read()
bad = []
h = rd('delivery/driver/index.html')
if 'Platform fee (5%)' in h: bad.append('driver/index.html still hard-codes "Platform fee (5%)"')
if not re.search(r'Platform fee<span id="kpi-fee-pct"></span>', h): bad.append('driver/index.html: label must be "Platform fee" + <span id="kpi-fee-pct">')
if 'js/driver-fee-label.js' not in h: bad.append('driver/index.html does not load js/driver-fee-label.js')
if 'etel-langs.js?v=14' not in h: bad.append('driver/index.html must load etel-langs.js?v=14 (new dictionary key)')
s = rd('delivery/js/driver-fee-label.js')
if 'driver_get_commission' not in s or 'kpi-fee-pct' not in s: bad.append('driver-fee-label.js must read driver_get_commission and fill kpi-fee-pct')
if re.search(r'[^\x00-\x7f]', s): bad.append('driver-fee-label.js must be ASCII only')
m = re.search(r"i18n/' \+ cur \+ '\.js\?v=(\d+)'", rd('delivery/js/etel-langs.js'))
if not m or int(m.group(1)) < 11: bad.append('etel-langs.js must ask for the dictionaries with ?v=11 or later')
for lang in ('am', 'om', 'so', 'ti'):
    d = rd('delivery/i18n/%s.js' % lang)
    if not re.search(r'^"Platform fee":"[^"]+",$', d, re.M): bad.append('i18n/%s.js has no "Platform fee" key' % lang)
if bad:
    print('FAIL check_driver_fee_label:\n - ' + '\n - '.join(bad)); sys.exit(1)
print('ok check_driver_fee_label')
