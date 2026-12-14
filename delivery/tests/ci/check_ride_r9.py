#!/usr/bin/env python3
"""Ride app R9 (Phase 2 picture 14: Menu and account): code guard. The real proof is tests/ui_ride_r9.js (Playwright, run by hand).
Fails on the old code: no menu files, nothing in the page loads them."""
import os, re, sys
D = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..')
def rd(p):
    with open(os.path.join(D, p), encoding='utf-8') as f: return f.read()
bad = []
def need(c, m):
    if not c: bad.append(m)
idx = rd('ride/index.html'); sw = rd('sw.js'); css = rd('css/ride-menu.css'); js = rd('js/ride-menu.js')
need('ride-menu.css?v=1' in idx and idx.find('ride-menu.css') > idx.find('ride-hail.css'), 'ride/index.html must load ride-menu.css after ride-hail.css')
need('ride-menu.js?v=1' in idx and idx.find('ride-menu.js') > idx.find('ride-hail.js'), 'ride/index.html must load ride-menu.js after ride-hail.js')
for k in ('data-r9', 'closeMyProfile', 'openRideAddresses', 'data-etel-safety-open', 'rp-profile-row', 'openRideReferral', 'openRideSettings', 'r0-help', 'etel:lang', 'aria-expanded', 'data-no-i18n', 'Escape', '.mp-logout'):
    need(k in js, 'ride-menu.js is missing: ' + k)
for k in ('html[data-r9', 'min-height:44px', 'var(--brand-accent', 'my-profile-modal'):
    need(k in css, 'ride-menu.css is missing: ' + k)
for n, t in (('ride-menu.css', css), ('ride-menu.js', js)):
    need(not re.search(r'gradient\(|glow|purple|text-shadow:[^;n]', t), n + ': no gradient, glow or purple')
    need(not re.search(r'font(-size)?:\s*(\d+\s+)?(1[0-2](\.\d+)?|[0-9](\.\d+)?)px', t), n + ': nothing under 13px')
    need(not re.search(r'[\U0001F300-\U0001FAFF☀-➿]', t), n + ': no emoji')
    need(not re.search(r'Sora|Syne|JetBrains|Cormorant', t), n + ': Outfit + Noto Sans Ethiopic only')
    need(len(t.encode()) < 30000, n + ' too big')
need('onclick=' not in js and 'eval(' not in js, 'no inline handlers, no eval')
need(not re.search(r'commission|fee_pct|fee percent', js, re.I), 'never show a fee percent')
m = re.search(r"CACHE_NAME\s*=\s*'etel-v(\d+)'", sw)
need(m and int(m.group(1)) >= 404, 'sw.js CACHE_NAME must be etel-v404 or newer')
if bad:
    print('FAIL check_ride_r9'); [print(' -', b) for b in bad]; sys.exit(1)
print('ok check_ride_r9')
