#!/usr/bin/env python3
"""The driver's money page shows the amount that the server settles, and the Message buttons open the chat window. Code guard.
Real proofs: tests/ui_driver_amount_chat.js and tests/ui_ride_w2.js (browser, by hand), tests/ride_trip_extra_smoke.py (server + database). Fails on the old code."""
import os, re, sys
D = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..')
def rd(p):
    with open(os.path.join(D, p), encoding='utf-8') as f: return f.read()
bad = []
def need(c, m):
    if not c: bad.append(m)
on = rd('js/driver-ontrip.js')
pay = on.split('function renderPay(r)')[1].split('function toTop')[0]
need('settled(r)' in pay and 'toCollect(r)' in pay and 'fareNow(' not in pay, 'driver-ontrip.js: renderPay uses settled() and toCollect(), not the price of the meter')
need('cash_due' in on and 'fare_final' in on.split('function settled(r)')[1][:200], 'driver-ontrip.js: cash_due and fare_final')
for f in ('js/driver-ontrip.js', 'js/driver-trip.js', 'js/ride-w2-more.js'):
    s = rd(f)
    need('window.RideChat' not in s and "typeof RideChat === 'object'" in s, f + ': RideChat is a const of the page, not a property of window')
arr = rd('api/controllers/RideController.php').split("case 'driver_arrived':")[1].split("case 'customer_confirm_arrival':")[0]
need('etel_trip_extra($pdo, $rid)' in arr, 'driver_arrived: the answer has cash_due')
css = rd('css/ride-chat-look.css')
need(all(ord(c) < 128 for c in css) and 'light-mode' in css and 'data-etel-theme="light"' in css, 'ride-chat-look.css: ASCII, both light themes')
for p in ('driver/index.html', 'ride/index.html'):
    need('ride-chat-look.css?v=' in rd(p), p + ' must load ride-chat-look.css')
m = re.search(r"CACHE_NAME\s*=\s*'etel-v(\d+)'", rd('sw.js')); need(m and int(m.group(1)) >= 481, 'sw.js CACHE_NAME must be etel-v481 or higher')
if bad:
    print('check_driver_amount_chat: FAILED'); [print('  - ' + b) for b in bad]; sys.exit(1)
print('check_driver_amount_chat: ok')
