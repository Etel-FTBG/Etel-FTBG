#!/usr/bin/env python3
"""Courier app K4 (to the shop + pickup QR): code guard. The real proof is tests/ui_courier_k4.js (run by hand, Playwright).
Fails on the old code: no courier-k4 files, the gold button does not press the real Show Pickup QR button, the ask button does not press the real
Request Pickup Confirmation, no steps strip, no QR screen back button, rules not limited to phones."""
import os, re, sys
D = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..')
def rd(p):
    with open(os.path.join(D, p), encoding='utf-8') as f: return f.read()
bad = []
def need(c, m):
    if not c: bad.append(m)
css, js, sw = rd('css/courier-k4.css'), rd('js/courier-k4.js'), rd('sw.js')
for page in ('courier/index.html', 'courier/courier-index.html'):
    t = rd(page)
    need('courier-k4.css?v=1' in t and 'courier-k4.js?v=1' in t, page + ' must load courier-k4.css and courier-k4.js')
    need(t.index('courier-k3.js') < t.index('courier-k4.js'), page + ': courier-k4 must load after courier-k3')
for s in ('button[onclick^="showOrderQR("]', 'button[onclick^="requestPickupConfirmation("]', '.nav-btn-shop', 'showOrderQR', 'closeOrderQR', 'EtelOrderChat', '_activeOrders'):
    need(s in js, 'courier-k4.js: must use the real ' + s)
for s in ('k4-head', 'k4-gold', 'k4-qback', 'k4-qnote', 'k4-qask', 'k4-steps'):
    need(s in js, 'courier-k4.js: ' + s)
need("'role', 'dialog'" in js and 'Escape' in js, 'courier-k4.js: the QR screen is a dialog with Escape')
need('etel-icons.svg' in js, 'courier-k4.js: icons come from the sprite')
need('confirm(' not in js and 'onclick=' not in js, 'no confirm() and no inline handlers in the script')
need('@media (max-width: 899px)' in css, 'courier-k4.css: phones only')
need(css.count('html[data-k4]') > 20, 'courier-k4.css: rules start with html[data-k4]')
need(not re.search(r'gradient|glow', css), 'courier-k4.css: no gradient or glow')
for n, t in (('courier-k4.css', css), ('courier-k4.js', js)):
    need(all(ord(c) < 128 for c in t), n + ': ASCII only')
    need(len(t.encode()) < 30000, n + ' too big')
    need(not re.search(r'font-size:\s*(\d|1[0-2])(\.\d+)?px', t), n + ': nothing under 13px')
m = re.search(r"CACHE_NAME\s*=\s*'etel-v(\d+)'", sw)
need(m and int(m.group(1)) >= 424, 'sw.js CACHE_NAME must be etel-v424 or newer')
if bad:
    print('FAIL check_courier_k4'); [print(' -', b) for b in bad]; sys.exit(1)
print('ok check_courier_k4')
