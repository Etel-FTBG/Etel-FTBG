#!/usr/bin/env python3
"""Ride app R11 (Phase 2 picture 7: Change drop-off with a price warning, and a saved Home place): code guard. The real proof is tests/ui_ride_r11.js (Playwright, run by hand)
and tests/ride_change_dropoff_smoke.py (integration). Fails on the old code: no files, no route, nothing in the pages loads them."""
import os, re, sys
D = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..')
def rd(p):
    with open(os.path.join(D, p), encoding='utf-8') as f: return f.read()
bad = []
def need(c, m):
    if not c: bad.append(m)
idx = rd('ride/index.html'); boot = rd('api/boot.php'); sw = rd('sw.js'); ctl = rd('api/controllers/RideChangeDropController.php')
css = rd('css/ride-drop.css'); js = rd('js/ride-drop.js'); trip = rd('js/ride-trip.js')
need('ride-drop.css?v=1' in idx and idx.find('ride-drop.css') > idx.find('ride-lost.css'), 'ride/index.html must load ride-drop.css after ride-lost.css')
need('ride-drop.js?v=2' in idx and idx.find('ride-drop.js') > idx.find('ride-lost.js'), 'ride/index.html must load ride-drop.js after ride-lost.js')
need(re.search(r'ride-trip.js\?v=([2-9]|\d{2})', idx), 'ride/index.html must load ride-trip.js v2 or newer (Change drop-off link)')
need("case 'ride_change_dropoff':" in boot and 'RideChangeDropController.php' in boot, 'boot.php must route ride_change_dropoff')
for k in ('data-r11', 'ride_change_dropoff', 'etelChangeDrop', 'expect_fare', 'price_moved', 'customer_get_addresses', 'customer_add_address', 'customer_update_address', 'etel_ride_recent', 'AutocompleteService', 'etel:lang', "'dialog'", 'aria-modal', 'role="alert"', 'Escape', 'data-no-i18n'):
    need(k in js, 'ride-drop.js is missing: ' + k)
for k in ('html[data-r11', 'min-height:44px', 'var(--brand-primary', 'var(--brand-on-primary', 'var(--brand-accent', 'var(--rf-warnBg'):
    need(k in css, 'ride-drop.css is missing: ' + k)
for n, t in (('ride-drop.css', css), ('ride-drop.js', js)):
    need(not re.search(r'gradient\(|glow|purple|text-shadow:[^;n]', t), n + ': no gradient, glow or purple')
    need(not re.search(r'font(-size)?:\s*(\d+\s+)?(1[0-2](\.\d+)?|[0-9](\.\d+)?)px', t), n + ': nothing under 13px')
    need(not re.search(r'[\U0001F300-\U0001FAFF☀-➿]', t), n + ': no emoji')
    need(not re.search(r'Sora|Syne|JetBrains|Cormorant', t), n + ': Outfit + Noto Sans Ethiopic only')
    need(len(t.encode()) < 30000, n + ' too big')
need('onclick=' not in js and 'eval(' not in js, 'no inline handlers, no eval')
need(not re.search(r'commission|fee_pct|fee percent', js, re.I), 'never show a fee percent')
need('data-r5="drop"' in trip and 'etelChangeDrop' in trip, 'the trip card must have the Change drop-off link')
for k in ("'wrong_state'", "'open_meter'", "'agreed_price'", "'not_cash'", "'too_close'", "'price_moved'", 'etel_area_check_trip', 'rides_calc_fare', "rate_limit_check($pdo, 'chdrop:'", 'passenger_id=?', "status IN ('accepted','in_progress')", 'etel_push_send', 'expect_fare'):
    need(k in ctl, 'RideChangeDropController.php missing: ' + k)
need(all(ord(ch) < 128 for ch in ctl), 'RideChangeDropController.php must be ASCII only')
need(len(ctl.encode()) < 30000, 'RideChangeDropController.php too big')
m = re.search(r"CACHE_NAME\s*=\s*'etel-v(\d+)'", sw)
need(m and int(m.group(1)) >= 406, 'sw.js CACHE_NAME must be etel-v406 or newer')
if bad:
    print('FAIL check_ride_r11'); [print(' -', b) for b in bad]; sys.exit(1)
print('ok check_ride_r11')
