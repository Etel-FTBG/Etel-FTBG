#!/usr/bin/env python3
"""Ride app R6 (Phase 2 pictures 8 and 9: Pay + rate + tip, and the Receipt): code guard. The real proof is tests/ui_ride_r6.js (Playwright, run by hand).
Fails on the old code: no ride-pay files, nothing in the page loads them."""
import os, re, sys
D = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..')
def rd(p):
    with open(os.path.join(D, p), encoding='utf-8') as f: return f.read()
bad = []
def need(c, m):
    if not c: bad.append(m)
idx = rd('ride/index.html'); css = rd('css/ride-pay.css'); js = rd('js/ride-pay.js'); tip = rd('js/ride-tip.js'); rc = rd('js/ride-receipt.js'); sw = rd('sw.js')
need('ride-pay.css?v=1' in idx and idx.find('ride-pay.css') > idx.find('ride-trip.css'), 'ride/index.html must load ride-pay.css after ride-trip.css')
need('ride-pay.js?v=1' in idx and idx.find('ride-pay.js') > idx.find('ride-trip.js'), 'ride/index.html must load ride-pay.js after ride-trip.js')
need(re.search(r'ride-tip.js\?v=([3-9]|\d{2})', idx) and re.search(r'ride-receipt.js\?v=([6-9]|\d{2})', idx), 'ride-tip.js v3 and ride-receipt.js v6 or newer must be linked')
for k in ('data-r6', 'confirmPayment', 'openEtelPayWallet', 'showRoutePath', 'setStar', 'submitRating', 'skipRating', 'EtelRideTip', 'role="radiogroup"', 'role="status"', 'etel:lang', 'data-no-i18n'):
    need(k in js or k.replace('"', "'") in js, 'ride-pay.js is missing: ' + k)
for k in ('html[data-r6', 'min-height:44px', 'var(--brand-primary', 'var(--brand-on-primary', 'var(--brand-accent'):
    need(k in css, 'ride-pay.css is missing: ' + k)
need('window.EtelRideTip' in tip and 'pre' in tip, 'ride-tip.js must export EtelRideTip.open(rideId, amount)')
for k in ('showRideIssues', 'again', 'attachShadow', 'data-etel-theme'):
    need(k in rc, 'ride-receipt.js is missing: ' + k)
need(not re.search(r'gradient\(|glow|purple|text-shadow:[^;n]', css + rc.split('var CSS')[1].split('function build')[0]), 'no gradient, glow or purple')
need(not re.search(r'font(-size)?:\s*(\d+\s+)?(1[0-2](\.\d+)?|[0-9](\.\d+)?)px', css + js), 'nothing under 13px')
need(not re.search(r'Sora|Syne|JetBrains|Cormorant', css), 'Outfit + Noto Sans Ethiopic only')
need(not re.search(r'[\U0001F300-\U0001FAFF☀-➿]', css + js), 'no emoji')
need('onclick=' not in js and 'eval(' not in js, 'no inline handlers, no eval')
need(not re.search(r'commission|fee_pct|fee percent', js + rc, re.I), 'never show a fee percent')
for n, t in (('ride-pay.css', css), ('ride-pay.js', js), ('ride-receipt.js', rc), ('ride-tip.js', tip)):
    need(len(t.encode()) < 30000, n + ' too big')
m = re.search(r"CACHE_NAME\s*=\s*'etel-v(\d+)'", sw)
need(m and int(m.group(1)) >= 401, 'sw.js CACHE_NAME must be etel-v401 or newer')
if bad:
    print('FAIL check_ride_r6'); [print(' -', b) for b in bad]; sys.exit(1)
print('ok check_ride_r6')
