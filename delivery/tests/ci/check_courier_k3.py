#!/usr/bin/env python3
"""Courier app K3 (job offer sheet): code guard. The real proof is tests/ui_courier_k3.js (run by hand, Playwright).
Fails on the old code: no courier-k3 files, no offer dialog, Accept does not press the real old button, the food total could be shown as pay, rules not limited to phones."""
import os, re, sys
D = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..')
def rd(p):
    with open(os.path.join(D, p), encoding='utf-8') as f: return f.read()
bad = []
def need(c, m):
    if not c: bad.append(m)
css, js, sw = rd('css/courier-k3.css'), rd('js/courier-k3.js'), rd('sw.js')
for page in ('courier/index.html', 'courier/courier-index.html'):
    t = rd(page)
    need('courier-k3.css?v=2' in t and 'courier-k3.js?v=2' in t, page + ' must load courier-k3.css and courier-k3.js')
    need(t.index('courier-k2.js') < t.index('courier-k3.js'), page + ': courier-k3 must load after courier-k2')
for s in ('k3-sheet', 'k3-acc', 'k3-skip', 'k3-mute', 'k3-scrim'):
    need(s in js, 'courier-k3.js: ' + s)
need("'role', 'dialog'" in js and "'aria-modal'" in js and 'Escape' in js and "'Tab'" in js, 'courier-k3.js: the sheet is a dialog with Escape and a focus trap')
for sel in ('[data-pkg-act="accept"]', '.job-actions .btn-primary', '.job-actions .btn-secondary', 'muteJobRing'):
    need(sel in js, 'courier-k3.js: must press the real old button ' + sel)
need('.cjn-box' in js and 'a.cjn-go' in js, 'courier-k3.js: the real pickup and drop-off box (km, addresses, Navigate) from courier-job-nav.js must be in the sheet')
need('.cjn-go' in css and 'data-k3box' in css, 'courier-k3.css: style the trip box in the sheet')
need('delivery_fee' in js and 'fare_total' not in js, 'courier-k3.js: pay is the delivery fee only, never the order total')
need('confirm(' not in js and 'onclick=' not in js, 'no confirm() and no inline handlers')
need('@media (max-width: 899px)' in css, 'courier-k3.css: phones only')
need(css.count('html[data-k3]') > 10, 'courier-k3.css: rules start with html[data-k3]')
need(not re.search(r'gradient|glow', css), 'courier-k3.css: no gradient or glow')
for n, t in (('courier-k3.css', css), ('courier-k3.js', js)):
    need(all(ord(c) < 128 for c in t), n + ': ASCII only')
    need(len(t.encode()) < 30000, n + ' too big')
    need(not re.search(r'font-size:\s*(\d|1[0-2])(\.\d+)?px', t), n + ': nothing under 13px')
m = re.search(r"CACHE_NAME\s*=\s*'etel-v(\d+)'", sw)
need(m and int(m.group(1)) >= 437, 'sw.js CACHE_NAME must be etel-v437 or newer')
if bad:
    print('FAIL check_courier_k3'); [print(' -', b) for b in bad]; sys.exit(1)
print('ok check_courier_k3')
