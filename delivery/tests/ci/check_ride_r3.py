#!/usr/bin/env python3
"""Ride app R3 (Phase 2 Choose vehicle, Offer your price, Ride for someone else): code guard.
The real proof is tests/ui_ride_r3.js (Playwright, run by hand). Fails on the old code: no ride-choose files, no sheet,
no segmented 'For me / For someone else', no one gold Request button."""
import os, re, sys
D = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..')
def rd(p):
    with open(os.path.join(D, p), encoding='utf-8') as f: return f.read()
bad = []
def need(c, m):
    if not c: bad.append(m)
idx = rd('ride/index.html'); css = rd('css/ride-choose.css'); js = rd('js/ride-choose.js'); sh = rd('js/ride-sheet.js')
fo = rd('js/ride-for-other.js'); op = rd('js/ride-offer-price.js'); vl = rd('js/ride-vehicle-list.js'); sw = rd('sw.js')
need('ride-choose.css?v=1' in idx and idx.find('ride-choose.css') > idx.find('ride-book.css'), 'ride/index.html must load ride-choose.css after ride-book.css')
need('ride-choose.js?v=3' in idx and idx.find('ride-choose.js') > idx.find('ride-book.js'), 'ride/index.html must load ride-choose.js after ride-book.js')
need('ride-sheet.js?v=1' in idx and idx.find('ride-sheet.js') < idx.find('ride-offer-price.js'), 'ride-sheet.js must load before ride-offer-price.js')
for k in ('ride-for-other.js?v=3', 'ride-offer-price.js?v=2', 'ride-vehicle-list.js?v=10', 'ride-i18n.js?v=15'):
    need(k in idx, 'ride/index.html must load ' + k)
for k in ('r3-request', 'r3-back', 'r3-route', 'r3-more', 'r3-pay', 'window.bookRide', 'etel:lang', 'MutationObserver', 'data-fare'):
    need(k in js, 'ride-choose.js is missing: ' + k)
for k in ('EtelSheet', 'aria-modal', 'Escape', 'es-scrim'):
    need(k in sh, 'ride-sheet.js is missing: ' + k)
for k in ('rfo-seg', 'EtelSheet', 'for_name', 'for_phone', 'role', 'radiogroup'):
    need(k in fo, 'ride-for-other.js is missing: ' + k)
for k in ('EtelOffer', 'rop-minus', 'rop-plus', 'ofr-retry', 'offer_fare', 'etel:offer'):
    need(k in op, 'ride-offer-price.js is missing: ' + k)
need('data-fare' in vl and 'vt-when' in vl and 'vt-price' in vl, 'ride-vehicle-list.js must draw vt-price, vt-when and data-fare')
for k in ('var(--brand-primary,#F6C22B)', 'var(--brand-on-primary,#061230)', 'var(--rf-blue)', 'height:52px', 'min-height:44px'):
    need(k in css, 'ride-choose.css is missing: ' + k)
need(not re.search(r'gradient\(|glow|purple|text-shadow:[^;n]', css), 'ride-choose.css: no gradient, glow or purple')
need(not re.search(r'#(D4AF37|E5C76B|B88A10)', css, re.I), 'ride-choose.css: no old gold')
need(not re.search(r'font-size:\s*(1[0-2](\.\d+)?|[0-9](\.\d+)?)px', css + js + sh + fo + op), 'nothing under 13px')
need(not re.search(r'Sora|Syne|JetBrains|Cormorant', css), 'Outfit + Noto Sans Ethiopic only')
for n, t in (('ride-choose.css', css), ('ride-choose.js', js), ('ride-sheet.js', sh), ('ride-for-other.js', fo), ('ride-offer-price.js', op)):
    need(len(t.encode()) < 30000, n + ' too big')
need(not re.search(r'[\U0001F300-\U0001FAFF☀-➿]', css + js + sh + fo + op), 'no emoji')
need('onclick=' not in js + sh + fo + op, 'no inline handlers')
m = re.search(r"CACHE_NAME\s*=\s*'etel-v(\d+)'", sw)
need(m and int(m.group(1)) >= 395, 'sw.js CACHE_NAME must be etel-v395 or newer')
if bad:
    print('FAIL check_ride_r3'); [print(' -', b) for b in bad]; sys.exit(1)
print('ok check_ride_r3')
