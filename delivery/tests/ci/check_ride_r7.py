#!/usr/bin/env python3
"""Ride app R7 (Phase 2 picture 10: History): code guard. The real proof is tests/ui_ride_r7.js (Playwright, run by hand).
Fails on the old code: no ride-history files, nothing in the page loads them."""
import os, re, sys
D = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..')
def rd(p):
    with open(os.path.join(D, p), encoding='utf-8') as f: return f.read()
bad = []
def need(c, m):
    if not c: bad.append(m)
idx = rd('ride/index.html'); css = rd('css/ride-history.css'); js = rd('js/ride-history.js'); sw = rd('sw.js')
need('ride-history.css?v=1' in idx and idx.find('ride-history.css') > idx.find('ride-pay.css'), 'ride/index.html must load ride-history.css after ride-pay.css')
need('ride-history.js?v=1' in idx and idx.find('ride-history.js') > idx.find('ride-pay.js'), 'ride/index.html must load ride-history.js after ride-pay.js')
for k in ('data-r7', '_rideHistoryCache', 'EtelReceipt', 'showRideDetail', 'switchRideTab', 'setDropoff', 'etel_ride_recent', 'Africa/Addis_Ababa', 'role="radio"', 'role="status"', 'etel:lang', 'data-no-i18n'):
    need(k in js or k.replace('"', "'") in js, 'ride-history.js is missing: ' + k)
for k in ('html[data-r7', 'min-height:44px', 'var(--brand-primary', 'var(--brand-on-primary', 'var(--brand-good-text'):
    need(k in css, 'ride-history.css is missing: ' + k)
need(not re.search(r'gradient\(|glow|purple|text-shadow:[^;n]', css), 'no gradient, glow or purple')
need(not re.search(r'font(-size)?:\s*(\d+\s+)?(1[0-2](\.\d+)?|[0-9](\.\d+)?)px', css + js), 'nothing under 13px')
need(not re.search(r'Sora|Syne|JetBrains|Cormorant', css), 'Outfit + Noto Sans Ethiopic only')
need(not re.search(r'[\U0001F300-\U0001FAFF☀-➿]', css + js), 'no emoji')
need('onclick=' not in js and 'eval(' not in js, 'no inline handlers, no eval')
need(not re.search(r'commission|fee_pct|fee percent', js, re.I), 'never show a fee percent')
for n, t in (('ride-history.css', css), ('ride-history.js', js)):
    need(len(t.encode()) < 30000, n + ' too big')
m = re.search(r"CACHE_NAME\s*=\s*'etel-v(\d+)'", sw)
need(m and int(m.group(1)) >= 402, 'sw.js CACHE_NAME must be etel-v402 or newer')
if bad:
    print('FAIL check_ride_r7'); [print(' -', b) for b in bad]; sys.exit(1)
print('ok check_ride_r7')
