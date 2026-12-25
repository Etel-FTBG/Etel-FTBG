#!/usr/bin/env python3
"""Offers pop-up for the Ride and the Driver apps. Code guard. Real proof: tests/ui_offer_alert.js (browser, mocked API, by hand).
Fails on the old code: no pop-up files, the rider's offers only listed on the Searching screen, the driver's rider-offer only a small tag."""
import os, re, sys
D = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..')
def rd(p):
    with open(os.path.join(D, p), encoding='utf-8') as f: return f.read()
bad = []
def need(c, m):
    if not c: bad.append(m)
ride = rd('ride/index.html'); drv = rd('driver/index.html')
for n, h in (('ride', ride), ('driver', drv)):
    need('etel-offer-alert.css?v=1' in h and 'etel-offer-alert.js?v=1' in h, n + '/index.html must load etel-offer-alert.css?v=1 and etel-offer-alert.js?v=1')
    need(h.index('etel-offer-alert.js') < h.index(('ride' if n == 'ride' else 'driver') + '-offer-alert.js'), n + ': etel-offer-alert.js must load before its page part')
need('ride-offer-alert.js?v=1' in ride, 'ride/index.html must load ride-offer-alert.js?v=1')
need('driver-offer-alert.js?v=1' in drv, 'driver/index.html must load driver-offer-alert.js?v=1')
need('driver-counter.js?v=2' in drv and 'driver-request.css?v=4' in drv, 'driver/index.html: driver-counter.js?v=2 and driver-request.css?v=4')
s = rd('js/etel-offer-alert.js'); r = rd('js/ride-offer-alert.js'); d = rd('js/driver-offer-alert.js'); css = rd('css/etel-offer-alert.css')
for n, t in (('etel-offer-alert.js', s), ('ride-offer-alert.js', r), ('driver-offer-alert.js', d)):
    need('%' not in t, n + ': no percent character (the driver CI rule)')
    need(not re.search(r'\bon(click|change|submit)=', t) and 'style="' not in t, n + ': no inline handlers or inline styles')
    need(len(t.encode()) < 30000, n + ': under 30KB')
    need(not re.search('[\u2600-\u27bf\U0001F300-\U0001FAFF]', t), n + ': no emoji')
for k in ('alertdialog', 'aria-live', 'Notification', 'vibrate', 'createOscillator', 'sessionStorage', 'Escape', 'data-eoa="view"', 'data-eoa="later"'):
    need(k in s, 'etel-offer-alert.js must have ' + k)
need('ride_counter_list' in r and 'EtelOfferAlert' in r and 'switchRideTab' in r, 'ride-offer-alert.js: ride_counter_list, EtelOfferAlert, switchRideTab')
need('etel:stream' in d and 'rider_offer' in d and 'switchPage' in d and 'EtelOfferAlert' in d, 'driver-offer-alert.js: etel:stream, rider_offer, switchPage, EtelOfferAlert')
need('"light"' in css and '"dark"' in css and 'html body #eoa' in css and not re.search(r'gradient|glow', css), 'etel-offer-alert.css: light and dark, strong selectors, no gradient or glow')
need(not re.search(r'font-size:\s*(\d|1[0-2])(\.\d+)?px', css), 'etel-offer-alert.css: nothing under 13px')
need(all(ord(c) < 128 for c in css), 'etel-offer-alert.css: ASCII only')
need(not re.search(r'[^\x00-\x7f]', s + r + d), 'the offer scripts must keep non-ASCII as \\u escapes')
m = re.search(r"CACHE_NAME\s*=\s*'etel-v(\d+)'", rd('sw.js')); need(m and int(m.group(1)) >= 456, 'sw.js CACHE_NAME must be etel-v456 or higher')
for k in ('View offers', 'A rider offered a price', 'The rider raised the offer', 'A driver offered you a price'):
    need(k in rd('i18n/om.js'), 'i18n/om.js lacks "%s" (run tools/i18n/build_langs.py)' % k)
if bad:
    print('check_offer_alert: FAILED'); [print('  - ' + b) for b in bad]; sys.exit(1)
print('check_offer_alert: OK')
